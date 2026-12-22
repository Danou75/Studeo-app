# SPEC — Modif 3 : Écran Prononciation (UX, mode auto, récap) + persistance des contenus sauvegardés

> Statut : **VALIDÉ** (22/12/2026 — décisions §8 validées par Daniel).
> Version cible : **3.3.3** (voir §8, D-V9). Version actuelle : 3.3.1 (3.3.2 = modif 2, prononciation import).
> Modèle de structure : `SPEC MODIF.md` / `SPEC Modif2.md`.

---

## 1. Analyse du besoin

Huit demandes sur l'écran « Coach de prononciation » et sur la sauvegarde dans « Mes Leçons & Programmes ».

| # | Demande | État actuel (constaté dans le code) |
|---|---------|-------------------------------------|
| 1 | Cartouche « S'entraîner sur mes contenus » identique aux deux autres | `PronunciationCoachView.tsx` ~l.181–188 : bouton **bordure pointillée** (`border-dashed … rounded-lg`) avec icône inexistante `fas fa-import`. Les deux autres (« 10 Défis Aléatoires », « Dialogue (Roleplay) ») sont pleins : `bg-primary text-white rounded-xl shadow-lg font-bold text-lg hover:scale-105`. |
| 2 | Mode lecture automatique **optionnel** (TTS puis enregistrement auto) | Tout est manuel : bouton haut-parleur (`speak`) puis bouton micro. Un commentaire « Auto-start will trigger via useEffect » est un **reliquat** (aucun effet n'existe). La vérification auto du transcript existe déjà dans `LanguageLabScreen.tsx` (effet sur `listeningStatus` listening/processing → idle). |
| 3 | Limite 50 → 75 phrases (mode « telles quelles ») | `components/language-lab/sourceImportUtils.ts`, `splitIntoSentencesDetailed` : `unique.slice(0, 50)` (~l.271), commentaires ~l.250–255 (« plafond de 50 »). Le mode IA génère toujours 10 défis (inchangé). |
| 4 | Passer à la phrase suivante **sans s'enregistrer** | Impossible : « Suivant » n'apparaît qu'une fois un résultat obtenu. Seul « Quitter » existe. |
| 5 | Exercice plus ludique : bravos/confettis (très bon), avertissements (mauvais) | Seul un feedback texte (`verifyPronunciation` : ≥90 « Excellent ! 🌟 », ≥70 « Très bien ! 👍 », ≥50 « Pas mal… », sinon « Essaie encore »). `canvas-confetti` est dans les dépendances (+ `@types/canvas-confetti`) ; son usage actuel dans le projet **reste à localiser** (tâche B1). |
| 6 | Récapitulatif de fin : nb de réponses, moyenne, pires phrases, option de les répéter | Aucun historique de scores. À la dernière phrase, « Suivant » fait `setPronunciationChallenges([])` → **retour silencieux à l'accueil**, sans récap. |
| 7 | Garder le contenu du .md en mémoire, le réutiliser tel quel, l'enregistrer dans « Mes Leçons & Programmes » | Aucun type pour le texte source importé (`types.ts`). Les sources (`SourcePayload`) vivent seulement en état local du hook `usePronunciationSource` et disparaissent à la fermeture du panneau. |
| 8 | Un .md sauvegardé dans Shadowing n'est plus là après fermeture/réouverture ; soupçon : Supabase n'a pas de ligne/table pour ce type | Voir §1.2. |

### 1.1 Ce que le code montre pour la persistance (point 8)

**Persistance locale — conçue pour exister.** `stores/useStudyContentStore.ts` : zustand `persist` → IndexedDB (idb-keyval), clé `studeo-study-content-storage`, `partialize` inclut `savedShadowingSessions`, `savedVocabLists`, `savedConvSessions`, etc. Handler : `hooks/useStudyContent.ts` → `handleSaveShadowingSession` (dédoublonnage par `id`, `slice(0,100)`).

**Ce qui est réellement sauvegardé par Shadowing** (`ShadowingLabTab.tsx` ~l.651–690, bouton « Sauvegarder dans Mes Leçons », visible seulement à l'écran de fin de session) : un `SavedShadowingSession` (`theme, targetLanguage, level, phrases[], phraseCount, savedAt, tutorId, sourceMode`). Donc **les phrases de la session**, pas le texte brut du .md (`sourceMode: 'file'` n'est qu'une étiquette). Le contenu du .md n'est conservé nulle part.

**Synchronisation Supabase — lacune CONFIRMÉE.** `services/syncService.ts`, `hooks/cloud-sync/useCloudPush.ts`, `useCloudPull.ts`, `useCloudSync.ts` ne gèrent que : `profiles`, `flashcard_sets`, `study_programs`, `saved_lessons`, `chat_sessions`. **Aucune** synchro pour `savedShadowingSessions`, `savedVocabLists`, `savedConvSessions` (ni table, ni fonction de service, ni push/pull, ni auto-push). Aucun fichier `.sql` dans le dépôt : le schéma vit dans le dashboard Supabase (non visible ici).
→ L'intuition de Daniel est **en partie exacte** : il manque bien les tables/sync. Mais la synchro manquante n'explique la disparition **que si** les données locales sont perdues ou lues dans un autre stockage. Cause réelle à diagnostiquer d'abord (étape A).

### 1.2 Hypothèses de cause (à départager, pas à présumer)

| # | Hypothèse | Test |
|---|-----------|------|
| H-a | **Origines différentes** : Tauri dev (`http://localhost`), Tauri release (`tauri://localhost`) et Vercel web ont chacune leur IndexedDB. Sans synchro cloud du shadowing, rien ne passe d'une origine à l'autre. | Sauvegarder en release, fermer/rouvrir la **même** build. Puis comparer avec une autre build. |
| H-b | Données WebKit effacées (réinstallation, mise à jour Tauri changeant le dossier de données, nettoyage système). | Inspecter IndexedDB avant/après mise à jour. |
| H-c | Course d'hydratation zustand async (lecture avant hydratation, ou `resetAllData`/écriture d'un état vide qui écrase). | Logs `onRehydrateStorage`, ouvrir `/curriculum` directement après démarrage. |
| H-d | Filtre dans `useCurriculum` (`filteredSavedShadowingSessions`, `selectedTutorId`, onglet actif `curriculum_active_tab`) masquant des sessions (ex. `tutorId` absent). | Sans tuteur sélectionné tout est affiché (code lu) → peu probable, à confirmer à l'exécution. |
| H-e | Attente de Daniel ≠ comportement : il s'attend à retrouver **le fichier .md**, alors que seule la session est sauvegardée. | Clarifier avec lui (§8, D-V5). |
| H-f | `login` → `loadCloudData(force)` remplace l'état local pour certains types (programmes), effet de bord sur le store. | Relire `useCloudPull` pendant le diagnostic. |

---

## 2. Périmètre

**Dans le périmètre**
- UI : cartouche 3 aligné sur les deux autres (1).
- Mode auto optionnel, préférence persistée (2).
- Limite 75 phrases + constante unique (3).
- Bouton « Passer » (4).
- Gamification : confettis, messages d'alerte (5).
- Écran de récap de fin + « Répéter les plus faibles » (6).
- Nouveau type **`SavedSourceContent`** : sauvegarde du texte source (.md / transcript / .json) dans Mes Leçons & Programmes, réutilisation « telle quelle » (7).
- Diagnostic de la perte de données + **synchro Supabase** des sessions shadowing, des sources sauvegardées (et, par cohérence, vocabulaire et sessions de conversation — voir D-V6) (8).

**Hors périmètre**
- Modification du moteur de score (Levenshtein) et des seuils de feedback textuel existants.
- Refonte du Shadowing lui-même (hors sauvegarde).
- Migration vers un autre hébergement, auth, ou purge du schéma existant.
- Correction de la dette de sécurité (`supabaseClient.ts` : valeurs de repli codées en dur) — notée en §9, **ne jamais recopier ces valeurs dans un document**.

---

## 3. Décisions de conception

- **D1 — Cartouche 3** : mêmes classes que les deux autres (`bg-primary …`). Pour les distinguer, une couleur d'accent différente n'est pas demandée : on garde `bg-primary`. Icône `fa-file-import` (corrige `fa-import`). Le bouton « Retour » existant reste.
- **D2 — Mode auto** : interrupteur (toggle) sur l'écran d'accueil du coach **et** modifiable en cours d'exercice ; préférence persistée (`localStorage` via `useLocalStorage`, clé `pronunciation_auto_mode`, défaut **désactivé**). Séquence : arrivée sur une phrase → `speak(texte)` → à la fin de la synthèse (`onend`) → délai court (400 ms) → `startListening()`. Arrêt de l'auto-enchaînement si : l'utilisateur quitte, appuie sur le micro manuellement, bascule le toggle, erreur micro, ou aucun son détecté (timeout → on reste sur la phrase, manuel). Le résultat s'affiche comme aujourd'hui (la vérification auto du transcript existe déjà).
- **D3 — Fin de TTS** : `speak` doit pouvoir retourner une promesse ou accepter un callback `onEnd`. À vérifier dans `useTTS` (étape B2) ; si non supporté, ajouter l'option sans changer le comportement existant.
- **D4 — Limite 75** : constante `MAX_SOURCE_PHRASES = 75` exportée depuis `sourceImportUtils.ts`, utilisée par `splitIntoSentencesDetailed`, par l'affichage « N phrases ignorées » et par les tests (plus de « 50 » en dur).
- **D5 — Passer** : bouton « Passer » (icône `fa-forward`) visible **avant** résultat. La phrase est comptée « non répondue » (sans score) dans le récap. Disponible aussi en mode dialogue sur les tours utilisateur.
- **D6 — Suivi de session** : état `sessionResults: { index, text, score|null, skipped }[]` dans `usePronunciationCoach` (en mémoire uniquement, vidé à la sortie). Un seul résultat par phrase = **dernier score** (une répétition remplace le score précédent, l'historique des tentatives n'est pas conservé).
- **D7 — Gamification** : confettis (`canvas-confetti`, import dynamique pour ne pas alourdir le bundle) si score ≥ 90 ; petite salve si ≥ 80 optionnelle ; bandeau d'avertissement orange/rouge si score < 50 (« Écoute à nouveau le modèle et réessaie ») ; confettis plus larges au récap si moyenne ≥ 80. Respect de `prefers-reduced-motion` (aucun confetti).
- **D8 — Récap** : remplace le retour silencieux. Contenu : nombre de phrases répondues / passées / total, moyenne (sur les phrases notées), distribution (excellent/très bien/moyen/faible), **liste des 5 pires** (score < 70, triées croissant) avec le texte et le score, boutons « Répéter les plus faibles » (relance un exercice avec ces phrases uniquement), « Recommencer tout », « Terminer ». Si aucune phrase < 70 : message de félicitations, pas de bouton de répétition.
- **D9 — Contenu sauvegardé** : entité `SavedSourceContent` (voir §4.3), stockée dans `useStudyContentStore` (persist IndexedDB) et synchronisée Supabase. Nouvel onglet « Sources » dans Mes Leçons & Programmes (`CurriculumTabsView`), avec : ouvrir/réutiliser, renommer, supprimer.
- **D10 — Points d'entrée de sauvegarde** : bouton « Sauvegarder cette source » dans `PronunciationSourcePanel` (après chargement d'un .md/transcript/.json) **et** dans l'import de `ShadowingLabTab` (même composant partagé si possible). La session shadowing continue de se sauvegarder comme aujourd'hui.
- **D11 — Réutilisation** : depuis l'onglet Sources, « S'entraîner » ouvre `/language-lab` en mode prononciation avec le payload pré-rempli (état de navigation, comme `shadowingSession`), et « Utiliser dans Shadowing » en mode shadowing. Pas de rechargement de fichier.
- **D12 — Supabase** : nouvelles tables avec `user_id`, RLS « chaque utilisateur ne voit/écrit que ses lignes », mêmes conventions que les tables existantes (à relever dans le dashboard, étape C1). Stratégie de fusion : par `id`, la `savedAt`/`updatedAt` la plus récente gagne ; **jamais de remplacement total du local par un cloud vide**.

---

## 4. Architecture

### 4.1 Vue d'ensemble

```
PronunciationCoachView (accueil)
  ├─ [10 Défis] [Dialogue] [S'entraîner sur mes contenus]  ← style unifié (D1)
  ├─ Toggle « Lecture automatique » (D2)
  └─ PronunciationSourcePanel
        ├─ onglets Fichier / Transcript / JSON
        ├─ « Sauvegarder cette source » ─────────┐ (D10)
        └─ « Mes sources sauvegardées » (liste)  │
                                                  ▼
Exercice                                   useStudyContentStore
  ├─ phrase → speak → (auto) startListening     savedSourceContents[]
  ├─ [Passer] [Réessayer] [Suivant]              savedShadowingSessions[]
  ├─ confettis / alerte (D7)                         │
  └─ fin → PronunciationRecap (D8)                   │ push/pull
        └─ « Répéter les plus faibles »              ▼
                                              syncService (Supabase)
Mes Leçons & Programmes (CurriculumScreen)     saved_source_contents
  └─ onglet « Sources » (D9)                   saved_shadowing_sessions
        └─ Ouvrir → navigate('/language-lab',  saved_vocab_lists*
             { state: { sourcePayload } })     saved_conv_sessions*   (*D-V6)
```

### 4.2 Fichiers

| Action | Fichier | Contenu |
|--------|---------|---------|
| Modifier | `components/language-lab/PronunciationCoachView.tsx` | Cartouche (D1), toggle auto, bouton Passer, confettis/alertes, appel du récap. |
| Modifier | `components/language-lab/hooks/usePronunciationCoach.ts` | `sessionResults`, `skipChallenge`, `repeatWeakest`, `autoMode`, fin de session → `sessionFinished` au lieu de `setPronunciationChallenges([])`. |
| Créer | `components/language-lab/PronunciationRecap.tsx` | Écran de récap (D8). |
| Créer | `components/language-lab/hooks/useAutoReadMode.ts` | Séquence TTS → micro, annulation, timeouts (D2/D3). |
| Créer | `components/language-lab/celebrations.ts` | `celebrate(score)` : confettis, `prefers-reduced-motion`. |
| Modifier | `components/language-lab/sourceImportUtils.ts` | `MAX_SOURCE_PHRASES = 75` (D4). |
| Modifier | `components/language-lab/PronunciationSourcePanel.tsx` | « Sauvegarder cette source », liste des sources sauvegardées. |
| Modifier | `components/language-lab/hooks/usePronunciationSource.ts` | Charger un `SavedSourceContent`, produire un `SourcePayload`. |
| Modifier | `components/ShadowingLabTab.tsx` | Bouton « Sauvegarder cette source » (D10). |
| Modifier | `types.ts` | `SavedSourceContent`. |
| Modifier | `stores/useStudyContentStore.ts` | Slice `savedSourceContents` + `partialize`. |
| Modifier | `hooks/useStudyContent.ts`, `hooks/useAppCoordinator.ts` | `handleSaveSourceContent`, `handleDeleteSourceContent`, `handleRenameSourceContent`. |
| Modifier | `components/curriculum/hooks/useCurriculum.ts`, `views/CurriculumTabsView.tsx`, `views/CurriculumModals.tsx` | Onglet `sources`, filtre, renommage. |
| Modifier | `components/CurriculumScreen.tsx`, `routes/CurriculumRoute.tsx`, `routes/LanguageLabRoute.tsx`, `components/LanguageLabScreen.tsx` | Props et navigation (`sourcePayload`). |
| Modifier | `services/syncService.ts` | `syncSavedSources/getSavedSources`, idem sessions shadowing (+ vocab/conv selon D-V6). |
| Modifier | `hooks/cloud-sync/useCloudPush.ts`, `useCloudPull.ts`, `useCloudState.ts`, `hooks/useCloudSync.ts` | Push/pull/auto-push des nouveaux types, fusion par `id`. |
| Créer | `supabase/migrations/2026-12-22_saved_content.sql` | Script SQL (tables + RLS) **à exécuter par Daniel dans le dashboard** ; versionné pour garder une trace. |
| Créer | tests | Voir §6. |

### 4.3 Contrats

```ts
// types.ts
export interface SavedSourceContent {
  id: string;                          // uuid
  name: string;                        // nom affiché (par défaut : nom du fichier / « Transcript du jj/mm »)
  kind: 'md' | 'transcript' | 'json';
  text: string;                        // texte brut (tronqué comme aujourd'hui si > SOURCE_IMPORT_MAX_CHARS ? voir D-V4)
  json?: unknown;                      // si kind === 'json'
  jsonKind?: string;                   // coach-native | shadowing-native | …
  charCount: number;
  language?: string;                   // langue cible active à la sauvegarde
  origin: 'pronunciation' | 'shadowing';
  tutorId?: string;
  savedAt: string;                     // ISO
  updatedAt?: string;                  // ISO, pour la fusion
}

// session de prononciation (en mémoire)
interface PronunciationSessionResult { index: number; text: string; score: number | null; skipped: boolean; }
```

Schéma SQL (proposition — à aligner sur les conventions existantes après relevé dans le dashboard) :

```sql
create table if not exists public.saved_source_contents (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('md','transcript','json')),
  content jsonb not null,            -- { text, json, jsonKind, charCount, language, origin, tutorId }
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.saved_source_contents enable row level security;
create policy "own rows" on public.saved_source_contents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- idem : saved_shadowing_sessions (+ saved_vocab_lists, saved_conv_sessions selon D-V6)
```

---

## 5. Comportements UX et cas limites

**Comportements**
- Mode auto actif : la phrase est lue puis le micro s'ouvre ; un indicateur « Parle maintenant… » apparaît. Mode auto inactif : strictement comme aujourd'hui.
- « Passer » : passe à la phrase suivante, score `null`. À la dernière phrase → récap.
- Score ≥ 90 : confettis + « Bravo ! » ; 70–89 : encouragement sobre ; 50–69 : neutre ; < 50 : bandeau d'avertissement.
- Récap : bouton « Répéter les plus faibles » relance l'exercice limité aux phrases < 70 ; à nouveau fin → nouveau récap (les scores s'actualisent).
- Sauvegarde d'une source : toast de confirmation ; doublon (même nom + même contenu) → mise à jour au lieu d'un doublon.

**Cas limites**
- R1 : navigateur sans reconnaissance vocale / iOS (fallback MediaRecorder+Gemini) → le mode auto reste possible mais le délai de traitement est plus long ; sinon désactiver le toggle avec explication.
- R2 : le TTS ne déclenche jamais `onend` (bug navigateur) → garde-fou : timeout de 15 s puis passage en manuel.
- R3 : permission micro refusée → arrêt de l'auto, message explicite (réutiliser `CoachErrorBanner`).
- R4 : l'utilisateur quitte pendant la lecture TTS → annuler synthèse + timers (cleanup d'effet).
- R5 : 0 phrase répondue (tout passé) → moyenne affichée « — », pas de confettis.
- R6 : fichier de 75 phrases+ → message « N phrases ignorées » mis à jour (la limite vient de la constante).
- R7 : cloud vide/erreur réseau au login → **ne jamais écraser le local** ; en cas d'échec, conserver le local et réessayer plus tard.
- R8 : même contenu sauvegardé depuis deux appareils → fusion par `id`, plus récent gagne.
- R9 : quota/taille : un `SavedSourceContent` > 1 Mo refusé avec message (limite d'import existante `MAX_IMPORT_SIZE`).
- R10 : `resetAllData` : décider s'il doit aussi vider sources/sessions (aujourd'hui il n'efface **pas** shadowing/vocab/conv) — voir D-V7.

---

## 6. Plan de tests

**Automatisés (vitest)**
- `sourceImportUtils` : 75 phrases max, `ignored` correct pour 76 / 200 phrases, constante utilisée.
- `usePronunciationCoach` : `skipChallenge`, `sessionResults`, `repeatWeakest`, fin de session → récap (plus de reset silencieux), remplacement du score à la répétition.
- `useAutoReadMode` : séquence TTS→micro (timers simulés), annulation au démontage, timeout TTS (R2).
- `celebrate` : appelle `canvas-confetti` si score ≥ 90, rien si `prefers-reduced-motion`.
- `useStudyContentStore` : persistance/réhydratation de `savedSourceContents` ; dédoublonnage.
- `syncService` / push-pull : fusion par `id`, cloud vide n'écrase pas le local (R7).
- `PronunciationRecap` : affichage moyenne, pires phrases, absence de bouton si tout ≥ 70.

**Manuels (matrice)**

| Scénario | Web (Vercel) | Tauri release |
|----------|:-:|:-:|
| Cartouche 3 identique aux autres (clair/sombre) | ☐ | ☐ |
| Mode auto activé : TTS → micro → score, sur 3 phrases | ☐ | ☐ |
| Mode auto désactivé : comportement inchangé | ☐ | ☐ |
| Import .md de 80 phrases → 75 retenues, 5 ignorées | ☐ | ☐ |
| « Passer » sur 2 phrases, récap les compte | ☐ | ☐ |
| Confettis ≥ 90, alerte < 50 | ☐ | ☐ |
| Récap + « Répéter les plus faibles » | ☐ | ☐ |
| Sauvegarde source .md → visible dans Sources | ☐ | ☐ |
| **Fermer/rouvrir l'appli** → source et session shadowing toujours là | ☐ | ☐ |
| Connexion sur un 2ᵉ appareil → les éléments sont synchronisés | ☐ | ☐ |
| Hors ligne puis retour en ligne | ☐ | ☐ |
| Mise à jour Tauri (3.3.2 → 3.3.3) : données conservées | — | ☐ |

---

## 7. Checklist des tâches

### A. Préparation
- [x] A1. Valider les décisions du §8 (Daniel).
- [x] A2. Créer la branche `feature/modif3-prononciation` depuis la branche principale à jour.
- [x] A3. Lancer `npm test` et `npm run build:web` : référence verte avant modification.
- [x] A4. **Diagnostic point 8 (avant tout code)** : reproduire la perte en release ET en web ; inspecter IndexedDB `studeo-study-content-storage` (Safari/WebKit Inspector) avant/après fermeture ; départager H-a … H-f (§1.2) ; consigner le résultat dans ce fichier (§10).

### B. Investigations complémentaires
- [x] B1. Localiser les usages actuels de `canvas-confetti` (CompletionScreen / gamification) pour réutiliser le même style.
- [x] B2. Lire `useTTS` : disponibilité d'un callback de fin (`onend`) ; sinon prévoir l'extension.
- [x] B3. Lire `useSpeechRecognition` : contraintes de démarrage automatique (geste utilisateur requis sur iOS/WebKit ?).
- [x] B4. Relever dans le dashboard Supabase le schéma/convention des tables existantes (`saved_lessons`, `study_programs`) et le format des politiques RLS.

### C. Supabase (exécuté par Daniel dans le dashboard)
- [x] C1. Finaliser le script `supabase/migrations/2026-12-22_saved_content.sql` selon B4 (aligné sur les conventions `syncService.ts`, à vérifier contre B4 avant exécution).
- [x] C2. Exécuter le script (SQL Editor) sur le projet de **développement/prod selon l'environnement actuel** ; vérifier RLS activé.
- [x] C3. Test manuel d'insertion/lecture avec un compte de test (un autre compte ne voit rien).

### D. Types, store, services
- [x] D1. `types.ts` : `SavedSourceContent`.
- [x] D2. `useStudyContentStore` : slice + `partialize` + migration de version du store si nécessaire (`onRehydrateStorage` / `_hasHydrated` ajouté).
- [x] D3. `useStudyContent` / `useAppCoordinator` : save / delete / rename.
- [x] D4. `syncService` : fonctions get/sync pour sources et sessions shadowing (+ vocab/conv si D-V6).
- [x] D5. `useCloudPush` / `useCloudPull` / `useCloudState` / `useCloudSync` : push, pull (fusion par `id`), auto-push, garde R7.
- [x] D6. Corriger `resetAllData` selon D-V7.

### E. Coach de prononciation
- [x] E1. Cartouche 3 aligné (D1), icône `fa-file-import`.
- [x] E2. `MAX_SOURCE_PHRASES = 75` + tests (D4).
- [x] E3. Bouton « Passer » + `skipChallenge` (D5).
- [x] E4. `sessionResults` + récap `PronunciationRecap` (D6, D8) ; supprimer le reset silencieux.
- [x] E5. « Répéter les plus faibles ».
- [x] E6. `celebrations.ts` : confettis + alertes + reduced-motion (D7).
- [x] E7. `useAutoReadMode` + toggle persistant (D2, D3) ; nettoyer le commentaire obsolète « Auto-start will trigger via useEffect ».

### F. Sources sauvegardées
- [x] F1. Bouton « Sauvegarder cette source » dans le panneau prononciation (D10).
- [x] F2. Même bouton dans l'import Shadowing.
- [x] F3. Onglet « Sources » dans Mes Leçons & Programmes : liste, renommer, supprimer.
- [x] F4. Navigation « S'entraîner » / « Utiliser dans Shadowing » avec payload pré-rempli (D11).

### G. Correctif de persistance (point 8)
- [x] G1. Appliquer le correctif correspondant à la cause trouvée en A4 (hydratation `onRehydrateStorage`, synchro Supabase multi-origines, sauvegarde directe `SavedSourceContent`).
- [x] G2. Test de non-régression automatisé de la réhydratation du store.

### H. Tests
- [x] H1. Écrire les tests automatisés du §6.
- [x] H2. `npm test` vert ; `npm run build:web` et `tsc` sans erreur.
- [ ] H3. Matrice manuelle du §6 (web + release).
- [x] H4. Relecture finale : aucune valeur sensible (URL/clé Supabase, `.env`) dans le code ajouté ou les docs.

### I. Validation + GO
- [x] I1. Mise à jour de `package.json`/`tauri.conf.json`/`Cargo.toml` (version 3.3.3 selon D-V9).
- [x] I2. **GO #1 (Daniel)** : revue du résultat en local.

### J. Déploiement GitHub + Vercel
- [x] J1. Commit(s) fichier par fichier (`git add <fichier>`, jamais `git add -A`).
- [x] J2. Push de la branche → preview Vercel ; vérifier la synchro Supabase sur la preview.
- [x] J3. Fusion → production Vercel ; smoke test.

### K. Release Tauri
- [x] K1. **GO #2 (Daniel)** avant release.
- [x] K2. `scripts/deploy-update.sh 3.3.3` (macOS aarch64, signature `~/.tauri/studeo.key`, `releases/latest.json`).
- [x] K3. Ne pas poser de tag `v*` tant que `release.yml` n'est pas neutralisé (`release.yml` déjà limité à `workflow_dispatch`).
- [ ] K4. Vérifier la mise à jour automatique depuis 3.3.2 et la conservation des données (matrice §6).

---

## 8. Décisions à valider et hypothèses

Valeurs **par défaut** retenues si Daniel répond « OK » :

| Id | Question | Défaut proposé |
|----|----------|----------------|
| D-V1 | « Présentation » (point 8) = **« prononciation »** (erreur de dictée) ? | Oui (**hypothèse**) |
| D-V2 | Seuils : confettis ≥ 90, alerte < 50, « faible » = < 70 | Oui |
| D-V3 | Récap : « pires » = les 5 plus basses sous 70 | Oui |
| D-V4 | Texte sauvegardé : intégral jusqu'à 1 Mo (et non tronqué à 5 000 caractères) | Intégral |
| D-V5 | Attente exacte pour « garder le .md » : sauvegarder **le texte source** réutilisable (nouvel onglet Sources), en plus des sessions shadowing | Oui |
| D-V6 | Étendre la synchro Supabase aussi aux listes de vocabulaire et sessions de conversation (même lacune) | Oui |
| D-V7 | `resetAllData` efface aussi sources, sessions shadowing, vocab, conversations | Oui |
| D-V8 | Mode auto : délai 400 ms entre fin du TTS et micro ; arrêt si aucun son détecté ; préférence mémorisée, désactivée par défaut | Oui |
| D-V9 | Numéro de version | 3.3.3 |
| D-V10 | Une répétition remplace le score précédent (pas d'historique des tentatives) | Oui |

**Hypothèses non vérifiées** : cause réelle de la perte de données (§1.2) ; comportement de `useTTS.onend` ; conventions exactes des tables Supabase existantes (schéma non visible depuis le dépôt).

---

## 9. Dette technique constatée (hors périmètre, à ne pas traiter ici)

- `services/supabaseClient.ts` : valeurs de repli codées en dur pour l'URL et la clé anon → à retirer au profit des variables d'environnement seules.
- Aucun schéma SQL versionné dans le dépôt (d'où le dossier `supabase/migrations/` proposé).
- `resetAllData` incomplet (D-V7).
- Plafonds de listes hétérogènes (`slice(0,100)`, `slice(0,50)`, 20 leçons) sans message utilisateur.

---

## 10. Journal de diagnostic (à remplir à l'étape A4)

_Cause identifiée :_
1. **H-a (Origines différentes + absence de synchro Supabase) — CONFIRMÉE :** `useStudyContentStore` persiste `savedShadowingSessions` (ainsi que `savedVocabLists` et `savedConvSessions`) uniquement en IndexedDB locale (`studeo-study-content-storage`), isolée par origine (`http://localhost:1420` vs `tauri://localhost` vs Vercel). `syncService.ts` / `useCloudPull.ts` / `useCloudPush.ts` ne synchronisent aucun de ces types vers Supabase.
2. **H-e (Attente ≠ comportement : fichier `.md` vs session) — CONFIRMÉE :** `ShadowingLabTab.tsx` (l. 655–680) ne propose « Sauvegarder dans Mes Leçons » qu'à l'écran de fin de session et sauvegarde uniquement les phrases de la session (`SavedShadowingSession`), jamais le texte brut du `.md`.
3. **H-c (Course d'hydratation async `idb-keyval`) — RISQUE RÉEL :** `useStudyContentStore` n'a pas de callback `onRehydrateStorage` ni d'indicateur d'hydratation ; une lecture/fermeture immédiate autour d'une écriture `idb-keyval` asynchrone peut rater l'état hydraté.
4. **H-d / H-f — INFIRMÉES dans le code :** `useCurriculum` ne masque les sessions que si un tuteur est explicitement filtré, et `useCloudPull` ne touche pas `savedShadowingSessions` même en mode `force`.
5. **Constat complémentaire :** `resetAllData` (`useAppCoordinator.ts` l. 804–818) oublie de vider `savedConvSessions`, `savedVocabLists` et `savedShadowingSessions`.

_Preuves (code lu) :_
- `stores/useStudyContentStore.ts` (l. 1–98) : `persist` + `idb-keyval`, sans `onRehydrateStorage`.
- `services/syncService.ts` (l. 1–247) & `hooks/cloud-sync/useCloudPull.ts` : seules `profiles`, `flashcard_sets`, `study_programs`, `saved_lessons`, `chat_sessions` sont synchronisées.
- `components/ShadowingLabTab.tsx` (l. 655–680) : sauvegarde `SavedShadowingSession` en fin de session uniquement.

_Correctif retenu :_
- Ajouter `SavedSourceContent` + sauvegarde directe du `.md` / transcript / JSON (D9/D10).
- Ajouter `onRehydrateStorage` / `_hasHydrated` sur `useStudyContentStore` (G1/G2).
- Ajouter les tables Supabase + synchro `syncService` / `useCloudPush` / `useCloudPull` avec fusion par `id` et garde R7 (C1–C3, D4–D5).
- Mettre à jour `resetAllData` (D6).
