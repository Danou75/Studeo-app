#!/usr/bin/env bash
# =============================================================================
# deploy-update.sh — Script de publication d'une mise à jour Studeo (macOS arm64)
# =============================================================================
#
# Usage :
#   ./scripts/deploy-update.sh 3.3.1 ["Notes de version"]
#
# Ce script :
#   1. Met à jour les versions dans tauri.conf.json + Cargo.toml + public/version.json
#   2. Build l'application Tauri (macOS .app.tar.gz + .dmg)
#   3. Vérifie et lit la signature minisign (.app.tar.gz.sig)
#   4. Crée la release GitHub v<version> et téléverse .app.tar.gz + .dmg
#   5. Met à jour releases/latest.json (darwin-aarch64 uniquement)
#   6. Commit (dont Cargo.lock) + push sur main
#
# Prérequis :
#   - Rust + Cargo installés (rustup)
#   - TAURI_PRIVATE_KEY (défaut: ~/.tauri/studeo.key) et TAURI_KEY_PASSWORD
#   - gh CLI authentifié OU credentials GitHub configurés dans git
# =============================================================================

set -euo pipefail

VERSION="${1:-}"
if [ -z "$VERSION" ]; then
  echo "❌ Usage: $0 <version> [notes] (ex: 3.3.1)"
  exit 1
fi

RELEASE_NOTES="${2:-Shadowing : bouton Tout écouter sur les récapitulatifs (+ correctif audio Safari)}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

TAURI_CONF="$ROOT_DIR/src-tauri/tauri.conf.json"
CARGO_TOML="$ROOT_DIR/src-tauri/Cargo.toml"
CARGO_LOCK="$ROOT_DIR/src-tauri/Cargo.lock"
VERSION_JSON="$ROOT_DIR/public/version.json"
LATEST_JSON="$ROOT_DIR/releases/latest.json"

# ── Variables de signature ─────────────────────────────────────────────────
export TAURI_PRIVATE_KEY="${TAURI_PRIVATE_KEY:-$HOME/.tauri/studeo.key}"
export TAURI_KEY_PASSWORD="${TAURI_KEY_PASSWORD:-}"

if [ ! -f "$TAURI_PRIVATE_KEY" ]; then
  echo "❌ Clé privée Tauri introuvable : $TAURI_PRIVATE_KEY"
  exit 1
fi

echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║  📦 STUDEO DEPLOY v$VERSION"
echo "╚══════════════════════════════════════════════════════╝"
echo ""

# ── 1. Mise à jour des versions ───────────────────────────────────────────
echo "📝 [1/6] Mise à jour des versions..."

# tauri.conf.json
sed -i '' "s/\"version\": \"[0-9]*\.[0-9]*\.[0-9]*\"/\"version\": \"$VERSION\"/" "$TAURI_CONF"

# Cargo.toml (package version — premier champ version uniquement, compatible BSD/macOS)
node -e '
  const fs = require("fs");
  const [file, ver] = process.argv.slice(1);
  const content = fs.readFileSync(file, "utf8");
  fs.writeFileSync(file, content.replace(/^version = "[0-9]+\.[0-9]+\.[0-9]+"/m, `version = "${ver}"`));
' "$CARGO_TOML" "$VERSION"

# public/version.json
cat > "$VERSION_JSON" <<EOF
{
  "version": "$VERSION"
}
EOF

echo "   ✅ Versions mises à jour → v$VERSION"

# ── 2. Build Vite ─────────────────────────────────────────────────────────
echo ""
echo "🏗️  [2/6] Build Vite (frontend)..."
npm run build
echo "   ✅ Frontend buildé"

# ── 3. Build Tauri ────────────────────────────────────────────────────────
echo ""
echo "🦀 [3/6] Build Tauri (desktop app)..."
# Nettoyer d'éventuels montages DMG ou fichiers temporaires bloquants
hdiutil detach /Volumes/StudeoApp -force 2>/dev/null || true
rm -f "$ROOT_DIR/src-tauri/target/release/bundle/macos/rw."*.dmg
rm -f "$ROOT_DIR/src-tauri/target/release/bundle/macos/"*.app.tar.gz*

npx tauri build
echo "   ✅ Application buildée"

# ── 4. Vérification des artefacts et de la signature ──────────────────────
echo ""
echo "🔏 [4/6] Vérification des artefacts et de la signature..."

SIG_FILE=$(find "$ROOT_DIR/src-tauri/target/release/bundle" -name "*.app.tar.gz.sig" 2>/dev/null | head -1)
BUNDLE_FILE=$(find "$ROOT_DIR/src-tauri/target/release/bundle" -name "*.app.tar.gz" 2>/dev/null | head -1)
DMG_FILE=$(find "$ROOT_DIR/src-tauri/target/release/bundle" -name "*_${VERSION}_*.dmg" 2>/dev/null | head -1)

if [ -z "$SIG_FILE" ] || [ ! -f "$SIG_FILE" ]; then
  echo "❌ Fichier .sig introuvable pour la version $VERSION dans src-tauri/target/release/bundle."
  echo "   Vérifiez TAURI_PRIVATE_KEY et TAURI_KEY_PASSWORD."
  exit 1
fi

if [ -z "$BUNDLE_FILE" ] || [ ! -f "$BUNDLE_FILE" ]; then
  echo "❌ Archive .app.tar.gz introuvable pour la version $VERSION."
  exit 1
fi

if [ -z "$DMG_FILE" ] || [ ! -f "$DMG_FILE" ]; then
  echo "❌ Image disque .dmg introuvable pour la version $VERSION."
  exit 1
fi

SIGNATURE=$(cat "$SIG_FILE")
if [ -z "$SIGNATURE" ]; then
  echo "❌ Le fichier de signature $SIG_FILE est vide."
  exit 1
fi

BUNDLE_NAME=$(basename "$BUNDLE_FILE")
DMG_NAME=$(basename "$DMG_FILE")
BUNDLE_URL="https://github.com/Danou75/Studeo-app/releases/download/v$VERSION/$BUNDLE_NAME"

echo "   ✅ Signature : $SIG_FILE"
echo "   ✅ Bundle    : $BUNDLE_NAME"
echo "   ✅ DMG       : $DMG_NAME"

# ── 5. Création de la release GitHub et upload des assets ─────────────────
echo ""
echo "📦 [5/6] Publication de la release GitHub v$VERSION..."

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  gh release create "v$VERSION" "$BUNDLE_FILE" "$DMG_FILE" \
    --title "Studeo v$VERSION" \
    --notes "$RELEASE_NOTES" \
    --target main
else
  GH_TOKEN=$(printf "protocol=https\nhost=github.com\n\n" | git credential fill | sed -n 's/^password=//p' | head -1)
  if [ -z "$GH_TOKEN" ]; then
    echo "❌ Ni gh CLI authentifié ni credential GitHub disponible."
    exit 1
  fi

  RELEASE_PAYLOAD=$(node -e '
    const [tag, title, notes] = process.argv.slice(1);
    process.stdout.write(JSON.stringify({
      tag_name: tag,
      target_commitish: "main",
      name: title,
      body: notes,
      draft: false,
      prerelease: false
    }));
  ' "v$VERSION" "Studeo v$VERSION" "$RELEASE_NOTES")

  CREATE_RES=$(curl -sS -w "\n%{http_code}" -X POST \
    -H "Authorization: Bearer $GH_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    -H "Content-Type: application/json" \
    -d "$RELEASE_PAYLOAD" \
    "https://api.github.com/repos/Danou75/Studeo-app/releases")

  HTTP_CODE=$(printf "%s" "$CREATE_RES" | tail -n 1)
  BODY=$(printf "%s" "$CREATE_RES" | sed '$d')

  if [ "$HTTP_CODE" -lt 200 ] || [ "$HTTP_CODE" -ge 300 ]; then
    echo "❌ Échec création release GitHub (HTTP $HTTP_CODE) : $BODY"
    exit 1
  fi

  UPLOAD_URL=$(printf "%s" "$BODY" | node -e '
    const fs = require("fs");
    const data = JSON.parse(fs.readFileSync(0, "utf8"));
    process.stdout.write(data.upload_url.replace(/\{.*\}/, ""));
  ')

  for ASSET_PATH in "$BUNDLE_FILE" "$DMG_FILE"; do
    ASSET_NAME=$(basename "$ASSET_PATH")
    echo "   ⬆️  Upload $ASSET_NAME..."
    UP_CODE=$(curl -sS -o /tmp/gh_upload_res.json -w "%{http_code}" -X POST \
      -H "Authorization: Bearer $GH_TOKEN" \
      -H "Accept: application/vnd.github+json" \
      -H "Content-Type: application/octet-stream" \
      --data-binary "@$ASSET_PATH" \
      "${UPLOAD_URL}?name=${ASSET_NAME}")
    if [ "$UP_CODE" -lt 200 ] || [ "$UP_CODE" -ge 300 ]; then
      echo "❌ Échec upload $ASSET_NAME (HTTP $UP_CODE)"
      cat /tmp/gh_upload_res.json
      rm -f /tmp/gh_upload_res.json
      exit 1
    fi
    rm -f /tmp/gh_upload_res.json
  done
fi

echo "   ✅ Release GitHub v$VERSION publiée avec ses assets"

# ── 6. Mise à jour de releases/latest.json + Commit & push ────────────────
echo ""
echo "📋 [6/6] Mise à jour de releases/latest.json et push sur main..."

PUB_DATE=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
ESCAPED_NOTES=$(node -e 'process.stdout.write(JSON.stringify(process.argv[1]))' "$RELEASE_NOTES")

cat > "$LATEST_JSON" <<EOF
{
  "version": "$VERSION",
  "notes": $ESCAPED_NOTES,
  "pub_date": "$PUB_DATE",
  "platforms": {
    "darwin-aarch64": {
      "signature": "$SIGNATURE",
      "url": "$BUNDLE_URL"
    }
  }
}
EOF

echo "   ✅ releases/latest.json mis à jour"

git add "$TAURI_CONF" "$CARGO_TOML" "$VERSION_JSON" "$LATEST_JSON"
if [ -f "$CARGO_LOCK" ]; then
  git add "$CARGO_LOCK"
fi
git commit -m "chore: release v$VERSION"
git push origin main

echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║  ✅ STUDEO v$VERSION DÉPLOYÉ AVEC SUCCÈS !"
echo "╠══════════════════════════════════════════════════════╣"
echo "║  Endpoint updater actif :"
echo "║  → https://raw.githubusercontent.com/Danou75/"
echo "║    Studeo-app/main/releases/latest.json"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
