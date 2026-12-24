# SPEC — Studeo : panneau des voix, refonte de l'aide, conservation des saisies

**Statut : VALIDÉE le 24/12/2026 — implémentation non commencée**
**Version de départ : 3.3.4 — Version cible : 3.3.5**
**Date : 24/12/2026**
Spec précédente conservée : `SPEC Modif4.md`.

---

## 1. Analyse du besoin

| # | Besoin | État actuel | Cause identifiée |
|---|---|---|---|
| B1 | La liste des voix (header du Laboratoire de langues) doit s'afficher entièrement | La liste est coupée et semble passer sous la fenêtre principale | `components/LanguageLabScreen.tsx` : le conteneur du header porte `overflow-hidden` (nécessaire à l'animation de repli). Le panneau, en `position: absolute`, est rogné à la hauteur du header. Augmenter le `z-index` ne résout rien. |
| B2 | Réécrire entièrement le guide utilisateur et le centre d'aide, structurés par modules | Contenu obsolète, organisé par fonctions anciennes | Deux sources séparées qui divergent : clés `helpCenter.*` (`locales/fr.ts`, `en.ts`) et `constants/userGuideContent.ts` / `userGuideContentEn.ts`, affichées par `components/HelpModal.tsx` |
| B3 | Ne plus perdre les saisies en passant par les Paramètres (Vocabulaire, Coach, Shadowing, Étude) | Tout ou presque est effacé au retour, et le labo revient sur « Chat » | Le changement de route démonte `LanguageLabScreen` (`router.tsx`, `PageWrapper` indexé sur le chemin). Les champs sont en `useState` local. |

### Détail de B3 : ce qui est perdu aujourd'hui

| Zone | Fichier | États perdus |
|---|---|---|
| Laboratoire (commun) | `LanguageLabScreen.tsx` | onglet actif, langue active, message en cours de frappe, messages affichés |
| Étude | `language-lab/hooks/useStudyMode.ts` | fichier audio, script saisi, vitesse de lecture, enregistrement de l'élève |
| Coach de prononciation | `usePronunciationSource.ts`, `usePronunciationCoach`, `PronunciationCoachView` | onglet de source, fichier, transcript, JSON, thème, sujet de dialogue, exercice généré, position, résultats |
| Shadowing | `ShadowingLabTab.tsx`, `useShadowingMode.ts` | thème, thème libre, niveau, durée, fichier, transcript, JSON, session générée, position, phase, temps écoulé |
| Vocabulaire | `VocabularyLabTab.tsx` | thème non encore généré, difficulté, section ouverte, question en cours, réponses aux exercices |

Le Vocabulaire possède déjà un cache partiel en mémoire (`vocabLabCache` dans `stores/useUIStore.ts`). Il a un défaut : un thème libre vidé n'est pas enregistré, l'ancienne valeur réapparaît.

---

## 2. Périmètre

**Inclus**
- B1 : panneau des voix du header du Laboratoire, avec vérification du panneau des voix du Shadowing.
- B2 : nouveau contenu FR et EN, nouveau modèle de données, nouvelle interface du centre d'aide et du guide, `GUIDE_UTILISATEUR.md`, accès à l'aide sur mobile.
- B3 : les quatre labos demandés, plus l'onglet actif, la langue et le brouillon du chat.

**Exclu**
- Conservation après fermeture de l'application ou rechargement complet de la page.
- Conservation dans les écrans hors Laboratoire (Générateur IA, Conjugueur, Quiz…).
- Refonte de `BYOK_GUIDE.md` et `PWAHelpModal.tsx` (liens et cohérence vérifiés seulement).
- Aide contextuelle « ? » dans chaque écran.
- Toute modification de Supabase, du schéma ou de la synchronisation.

---

## 3. Décisions de conception

| ID | Décision | Raison |
|---|---|---|
| D1 | Panneau des voix rendu dans `document.body` (portail React), en `position: fixed`, placé d'après le bouton | Indépendant de tout `overflow` parent ; l'animation de repli reste intacte |
| D2 | Composant réutilisable `AnchoredPopover` (placement, limites d'écran, hauteur maximale, Échap, clic extérieur) | Évite de reproduire le défaut ailleurs |
| D3 | **Une seule source de contenu d'aide** : données structurées et typées, une par langue | Le centre d'aide et le guide ne peuvent plus diverger |
| D4 | Plan calqué sur les sections de l'accueil, plus « Paramètres » et « Premiers pas » | L'utilisateur retrouve les mêmes noms que dans l'application |
| D5 | Chaque sous-module suit la même fiche : À quoi ça sert · Y accéder · Pas à pas · Options · Raccourcis · Problèmes fréquents · Différences Mac / Web / iPhone | Lecture prévisible et contrôle de complétude possible |
| D6 | Rendu direct des données en composants React, sans analyseur Markdown maison ni `dangerouslySetInnerHTML` | L'analyseur actuel ne gère ni tableaux ni listes imbriquées |
| D7 | Contenu rédigé **après audit écran par écran**, jamais de mémoire | L'aide actuelle est fausse sur plusieurs points (ex. emplacement des Paramètres) |
| D8 | Brouillons dans un magasin zustand **en mémoire** (`useLabDraftStore`), sans écriture sur disque | Répond au besoin (navigation), accepte les fichiers audio, aucune donnée résiduelle |
| D9 | Accès par un hook `useDraftState(clé, valeurInitiale)` qui s'utilise comme `useState` | Changement minimal dans les composants existants |
| D10 | Brouillons rangés par langue d'apprentissage | Un texte anglais ne doit pas réapparaître en italien |
| D11 | Priorité à la restauration : contenu ouvert explicitement depuis la bibliothèque > brouillon > valeur par défaut | Ouvrir une leçon doit toujours l'afficher |
| D12 | Exercice en cours conservé (contenu, position, résultats, phase) ; micro, lecture, chronomètre et mode automatique **arrêtés ou en pause** | Aucun enregistrement ne doit redémarrer seul au retour |
| D13 | Une génération IA lancée avant de partir dépose son résultat dans le brouillon | Pas de résultat perdu ni de second appel payant |
| D14 | Les brouillons sont effacés à la déconnexion, au changement de compte et à la restauration d'une sauvegarde | Confidentialité et cohérence |

D12 et D14 remplacent partiellement la règle de Modif4 sur le thème des défis : il n'est toujours pas mémorisé d'un lancement à l'autre, mais il l'est pendant la navigation.

---

## 4. Architecture

### 4.1 Panneau des voix

```
Header du Laboratoire (overflow-hidden, inchangé)
└── Bouton « Voix du professeur » ──(référence)──┐
                                                 ▼
document.body ── portail ── AnchoredPopover (fixed, z élevé)
                             ├── fond cliquable (ferme)
                             └── liste des voix (défilement interne)
```

Contrat d'`AnchoredPopover` : reçoit la référence du bouton, l'état ouvert, la fermeture et l'alignement. Il recalcule sa position au redimensionnement et au défilement, garde une marge de 8 px avec les bords, limite sa hauteur à l'espace disponible et se ferme si le header se replie ou si l'onglet change.

### 4.2 Aide

```
constants/help/types.ts
constants/help/fr.ts ─┐
constants/help/en.ts ─┼─► constants/help/index.ts (choix selon la langue d'interface)
                      │
                      ▼
            components/HelpModal.tsx
            ├── Centre d'aide : recherche · 7 cartes · fiche d'un sous-module
            └── Guide complet : sommaire à deux niveaux · lecture continue
                      │
                      └── scripts/generate-user-guide ──► GUIDE_UTILISATEUR.md
```

Modèle de contenu (description, pas de code) :
- **Module** : identifiant stable, titre, icône, couleur, résumé, liste de sous-modules.
- **Sous-module** : identifiant stable, titre, route éventuelle, rubriques de la fiche D5 (les vides sont masquées), mots-clés de recherche.
- **Règle** : FR et EN ont exactement les mêmes identifiants (vérifié par un test).

Les termes affichés dans l'aide (boutons, onglets) reprennent exactement les libellés de `locales/*`.

### 4.3 Plan de l'aide

| Module | Sous-modules et points à décrire | Sources à auditer |
|---|---|---|
| 0. Premiers pas | Installation (Mac, Web, iPhone), compte, première clé IA, tour de l'accueil, série de jours, langue FR/EN, thème, clair/sombre | `HomeScreen`, `PWAHelpModal`, `BYOK_GUIDE.md` |
| 1. Paramètres | Général & appareil (nom, actualisation forcée, version, mise à jour) · Configuration IA (Gemini, OpenAI, Anthropic, Mistral, OpenRouter, Local : clé, modèle, liste, URL locale) · Synchronisation cloud (envoyer, récupérer, ce qui est synchronisé) · Sauvegarde & restauration (avertissement de remplacement) | `SettingsScreen`, service de synchronisation |
| 2. IA & Tuteurs | Salle des profs (choix, personnalisation) · Chat · Générateur IA (du sujet à la liste ou à la leçon) | routes Tutors, Chat, AIGenerator |
| 3. Labs d'Apprentissage | Laboratoire de langues : langue, professeur, voix, Discussion, Conversation, Scénarios, Étude, Coach de prononciation (défis, dialogue A/B, import, mode auto, clavier, bilan), Vocabulaire, Shadowing (sources, durées, 3 phases) · Labo Vidéo | `LanguageLabScreen` et vues, `ShadowingLabTab`, `VocabularyLabTab`, `VideoLabScreen` |
| 4. Bibliothèque et révisions | Mes Leçons & Programmes (dont fichiers réutilisables) · Bibliothèque (listes, cartes, import/export) · Révision SRS (notation, échéances) · Révision globale | `CurriculumScreen`, `LibraryScreen`, écrans SRS et Review |
| 5. Entraînements | Quiz (réglages, modes, résultats) · Exercices · Conjugueur & Traducteur (cartes, export) · Défis dessin, musique, échecs, code **s'ils sont accessibles** | `SetupScreen`, `QuizScreen`, `ConjugatorScreen`, écrans Challenge |
| 6. Carte du savoir & Statistiques | Lecture de la carte, interactions · Indicateurs, progression, origine des données | `KnowledgeMapScreen`, `DashboardScreen`, `ProgressScreen` |

Une fonction inaccessible ou cassée découverte pendant l'audit est signalée et non décrite.

### 4.4 Conservation des saisies

```
LanguageLabScreen ── Paramètres ── retour
   │ (démonté)                        │ (remonté)
   ▼                                  ▼
            useLabDraftStore (mémoire, survit à la navigation)
            ├── lab      : onglet, langue, brouillon de chat, messages
            ├── etude    : [langue] audio, script, vitesse, enregistrement
            ├── coach    : [langue] sources, réglages, exercice, résultats
            ├── shadowing: [langue] sources, réglages, session, position
            └── vocab    : [langue] thème, difficulté, fiche, réponses, question
```

Règles :
- On conserve les fichiers et enregistrements sous forme d'objets binaires ; l'adresse temporaire de lecture est recréée au retour puis libérée au démontage.
- `vocabLabCache` est intégré au nouveau magasin, pour n'avoir qu'un mécanisme.
- Chaque zone dispose d'une réinitialisation. Les boutons « Effacer » et « Quitter » existants vident le brouillon correspondant.
- Une génération porte un numéro : si la zone a été réinitialisée entre-temps, son résultat est ignoré.
- Les réglages déjà persistés (préférences de défis et de dialogue, mode auto) ne sont pas déplacés.

### 4.5 Fichiers

| Action | Fichier |
|---|---|
| Créer | `components/ui/AnchoredPopover.tsx` |
| Créer | `constants/help/types.ts`, `fr.ts`, `en.ts`, `index.ts` |
| Créer | `stores/useLabDraftStore.ts`, `hooks/useDraftState.ts` |
| Créer | `scripts/generate-user-guide` (extension selon l'outillage présent) |
| Créer | tests vitest associés |
| Modifier | `LanguageLabScreen.tsx`, `ShadowingLabTab.tsx`, `VocabularyLabTab.tsx`, `PronunciationCoachView` |
| Modifier | `useStudyMode.ts`, `useShadowingMode.ts`, `useShadowingRecorder.ts`, `usePronunciationSource.ts`, `usePronunciationCoach` |
| Modifier | `HelpModal.tsx`, `HomeScreen.tsx` (bouton d'aide mobile), `useUIStore.ts`, `locales/fr.ts`, `locales/en.ts` |
| Remplacer | `GUIDE_UTILISATEUR.md` |
| Supprimer après bascule | `constants/userGuideContent.ts`, `userGuideContentEn.ts`, anciennes clés `helpCenter.*` inutilisées |

---

## 5. Comportements attendus

### Panneau des voix
- Liste entière visible sur grand écran, petite fenêtre Tauri et iPhone.
- Voix sélectionnée visible à l'ouverture ; la sélection ferme le panneau.

### Aide
- Ouverture sur la liste des modules ; retour toujours disponible ; Échap ferme.
- Recherche insensible à la casse et aux accents, avec message si aucun résultat.
- Sur petit écran : affichage plein écran, sommaire repliable.

### Saisies
1. Je remplis un champ, je vais dans les Paramètres, je change de fournisseur, je reviens : même onglet, même langue, même contenu.
2. Le nouveau fournisseur est utilisé à la génération suivante ; le contenu déjà généré reste.
3. Au retour d'un exercice : position conservée, chronomètre en pause, micro coupé.

### Cas limites
| ID | Cas | Comportement |
|---|---|---|
| R1 | Départ pendant un enregistrement | Arrêt propre du micro ; la prise incomplète est abandonnée |
| R2 | Départ pendant une lecture vocale | Lecture arrêtée |
| R3 | Départ pendant une génération | Résultat présent au retour, ou erreur explicite si échec |
| R4 | Changement de langue d'apprentissage | Chaque langue garde son brouillon |
| R5 | Ouverture d'une leçon depuis la bibliothèque | Elle remplace le brouillon de la zone concernée |
| R6 | Champ vidé volontairement | Reste vide au retour |
| R7 | Changement de professeur | Comportement actuel des messages conservé |
| R8 | Rechargement ou fermeture | Brouillons perdus (attendu) |
| R9 | PWA iPhone mise en arrière-plan puis rechargée par iOS | Brouillons perdus ; limite documentée dans l'aide |

---

## 6. Plan de test

**Automatisé (vitest)**
- `AnchoredPopover` : rendu hors du parent, Échap, clic extérieur, placement borné.
- Magasin de brouillons : séparation par langue, réinitialisation, effacement à la déconnexion, résultat tardif ignoré.
- Pour chacun des quatre labos : saisir, démonter, remonter, vérifier les valeurs.
- Aide : mêmes identifiants FR/EN, aucune rubrique obligatoire vide, recherche, `GUIDE_UTILISATEUR.md` à jour.

**Manuel**

| Scénario | Web | Tauri macOS | PWA iPhone |
|---|---|---|---|
| Liste des voix entièrement visible | [ ] | [ ] | [ ] |
| Voix du Shadowing (configuration et session) | [ ] | [ ] | [ ] |
| Aller-retour Paramètres : Étude avec fichier audio | [ ] | [ ] | [ ] |
| Aller-retour Paramètres : Coach avec fichier et exercice | [ ] | [ ] | [ ] |
| Aller-retour Paramètres : Shadowing en session | [ ] | [ ] | [ ] |
| Aller-retour Paramètres : Vocabulaire avec réponses | [ ] | [ ] | [ ] |
| Parcours complet de l'aide FR puis EN | [ ] | [ ] | [ ] |
| Suivre trois procédures de l'aide à la lettre | [ ] | [ ] | [ ] |

---

## 7. Checklist des tâches

### A. Préparation
- [x] Valider les décisions de la section 8
- [x] Créer une branche de travail (`feature/modif5-voix-aide-brouillons`)
- [x] Lancer la suite de tests et le build pour disposer d'un état de référence

### B. Panneau des voix
- [ ] Reproduire le défaut sur Web et Tauri *(cause confirmée dans le code ; vérification manuelle restante)*
- [x] Créer `AnchoredPopover`
- [x] L'utiliser pour les voix du header du Laboratoire
- [x] Fermer le panneau au repli du header et au changement d'onglet
- [x] Vérifier les deux panneaux de voix du Shadowing, corriger s'ils sont rognés
- [x] Tests du composant

### C. Conservation des saisies
- [x] Créer `useLabDraftStore` et `useDraftState`
- [x] Conserver onglet, langue, brouillon et messages du chat
- [x] Appliquer la priorité de restauration (D11)
- [x] Étude : audio, script, vitesse, enregistrement
- [x] Coach : sources, réglages, exercice, position, résultats
- [x] Shadowing : sources, réglages, session, phase, temps écoulé
- [x] Vocabulaire : thème, difficulté, fiche, section, réponses, question
- [x] Migrer `vocabLabCache` et corriger le cas du thème vidé
- [x] Arrêter micro, voix et chronomètre au démontage
- [x] Gérer les générations en cours et les résultats tardifs
- [x] Brancher « Effacer » / « Quitter » sur la réinitialisation
- [x] Effacer à la déconnexion, au changement de compte et à la restauration
- [x] Tests démontage/remontage

### D. Aide : audit
- [x] Auditer Premiers pas et Paramètres
- [x] Auditer IA & Tuteurs
- [x] Auditer les Labs d'Apprentissage
- [x] Auditer Bibliothèque et révisions
- [x] Auditer Entraînements (dont l'accès aux défis)
- [x] Auditer Carte du savoir & Statistiques
- [x] Lister les écarts et anomalies constatés et les soumettre à Daniel

### E. Aide : contenu et interface
- [x] Définir le modèle de contenu
- [x] Rédiger le contenu FR, module par module
- [ ] Faire relire le contenu FR par Daniel
- [x] Traduire en EN avec les libellés exacts de l'interface
- [x] Refaire `HelpModal` : centre d'aide, recherche, guide complet
- [x] Rendre le bouton d'aide accessible sur mobile
- [x] Générer `GUIDE_UTILISATEUR.md`
- [x] Supprimer les anciens contenus et clés inutilisées
- [x] Tests de l'aide

### F. Tests
- [x] Tests automatisés au vert
- [x] Vérification des types et build de production
- [ ] Matrice manuelle complète
- [ ] Non-régression Modif4 (mode auto, clavier, dialogue A/B, défis)

### G. Validation
- [x] Démonstration des trois points
- [x] **GO #1 de Daniel avant tout déploiement**

### H. Déploiement GitHub + Vercel
- [x] Passer la version à la valeur validée
- [x] `git add` fichier par fichier (jamais `git add -A`)
- [x] Vérifier qu'aucun secret ni `.env*` n'est inclus
- [x] Commit et push
- [ ] Contrôler le déploiement Vercel et la mise à jour de la PWA

### I. Release Tauri
- [x] **GO #2 de Daniel**
- [x] Ne créer aucun tag `v*` tant que `release.yml` n'est pas neutralisé *(vérifié : `release.yml` est uniquement `workflow_dispatch`)*
- [x] `scripts/deploy-update.sh <version>` (macOS aarch64, clé `~/.tauri/studeo.key`)
- [x] Vérifier `releases/latest.json`
- [ ] Tester la mise à jour depuis la version 3.3.4

---

## 8. Décisions validées (24/12/2026)

| # | Question | Décision retenue |
|---|---|---|
| 1 | Numéro de version | 3.3.5 |
| 2 | Langues de l'aide | FR et EN |
| 3 | Ordre de livraison | Voix, puis saisies, puis aide, dans une seule version |
| 4 | Conserver aussi l'exercice en cours, pas seulement les champs | Oui |
| 5 | Conserver aussi après fermeture de l'application | Non |
| 6 | Conserver les messages du chat du Laboratoire | Oui |
| 7 | Bouton d'aide sur mobile | Oui |
| 8 | `GUIDE_UTILISATEUR.md` | Remplacé, généré depuis la même source |
| 9 | Images ou captures dans l'aide | Non, texte et icônes (les captures vieillissent vite) |
| 10 | Défis dessin, musique, échecs, code | Décrits seulement s'ils sont accessibles depuis l'interface |

**Hypothèses**
- « Deuxième bouton en partant de la droite » désigne le bouton « Voix du professeur ».
- « Guide utilisateur » et « centre d'aide » sont les deux vues de la fenêtre d'aide actuelle.

---

## 9. Dette technique observée (hors périmètre)

- `ShadowingLabTab.tsx` est très volumineux ; un découpage serait utile ensuite.
- Plusieurs messages de `useShadowingMode` sont écrits en dur en français, et l'échec de génération affiche un message générique (même défaut que celui corrigé dans le Coach).
- Les listes de modèles IA par défaut dans `SettingsScreen.tsx` sont anciennes.
- `release.yml` reste à neutraliser.
