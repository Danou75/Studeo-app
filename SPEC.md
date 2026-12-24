# SPEC — Modif 4 : Coach de prononciation — enchaînement auto, clavier, dialogue A/B, réglages des défis

> Statut : **SPEC VALIDÉE** (24/12/2026, décisions du §8 validées par Daniel). Aucun code écrit à ce stade.
> Version actuelle : 3.3.3 (`package.json`). Version cible : **3.3.4** (voir §8, D-V12).
> Spec précédente (modif 3, déjà implémentée) conservée dans `SPEC Modif3.md`. Modèles de structure : `SPEC Modif2.md`, `SPEC Modif3.md`.

---

## 1. Analyse du besoin

Cinq demandes sur le Coach de prononciation (`components/language-lab/`).

| # | Demande | État actuel (constaté dans le code) |
|---|---------|-------------------------------------|
| 1 | **Mode auto** : une fois la phrase terminée, le panneau de score apparaît puis on passe **automatiquement** à la phrase suivante, sauf clic sur « Réessayer ». | `useAutoReadMode.ts` ne gère que *phrase → TTS → micro*. Après le résultat, rien ne se passe : l'utilisateur doit cliquer « Suivant » (`PronunciationCoachView.tsx`, bloc résultat). |
| 2 | **Clavier** : lecture, enregistrement, suivant, réessayer… activables au clavier, **dans tous les écrans** du coach, indépendamment du mode auto. | Aucun raccourci, aucun `onKeyDown`, aucune gestion du focus. Les boutons sont de vrais `<button>` donc atteignables à Tab, mais : pas de focus initial logique, pas de ring de focus explicite, pas d'indication des touches. |
| 3 | **Dialogue A / B bien différenciés** (couleur, voix), la réplique de B (réponse) dite **automatiquement**, puis passage à la réplique suivante de A. | Un badge « Personnage A / B » (même style pour les deux), texte de l'IA en gris italique. **Une seule voix** (`speak` de `useTTS`, voix du tuteur). Tour de l'IA : l'utilisateur doit cliquer le bouton « Continuer » (flèche pulsante) ; la lecture du TTS n'est pas déclenchée (`useAutoReadMode` ignore les tours IA : `isAiTurn → return`). |
| 4 | **Longueur du dialogue** choisie par l'utilisateur. | Panneau Dialogue : sujet + niveau seulement. Le prompt ne précise aucun nombre de répliques (`PRONUNCIATION_COACH_PROMPT` dans `constants/tutorPrompts.ts`) : l'IA décide. |
| 5 | **Défis aléatoires** : choix du **thème**, du **nombre** et de la **difficulté**. | Bouton unique « 10 Défis Aléatoires » → appel direct `generatePronunciationChallenges('challenges')` avec le prompt fixe « Génère 10 Challenges (phrases isolées) ». Le prompt système dit aussi « Génère 10 phrases … Facile → Difficile ». |

### 1.1 Constats techniques utiles

- **Vérification auto du score** : dans `LanguageLabScreen.tsx`, un effet sur `listeningStatus` (listening/processing → idle avec transcript, `labMode === 'pronunciation'`) appelle `verifyPronunciation(transcript)`. Si l'écoute se termine **sans transcript**, rien ne s'affiche (pas de message « rien entendu ») → bloquerait un enchaînement automatique.
- **Fin de parole NON détectée (bloquant pour la demande 1)** : `hooks/useSpeechRecognition.ts` règle `continuous = true` et ne coupe jamais sur un silence court ; l'arrêt dépend du clic sur ⏹ ou du délai propre au moteur. Sur iOS, `hooks/useMediaRecorderTranscribe.ts` n'a aucune détection de silence : l'enregistrement continue jusqu'à `stopListening()`, et la transcription n'arrive qu'après. Il faut donc ajouter une détection de fin de parole (D0).
- **Mode auto actuel** (`useAutoReadMode`) : déclenche une seule fois par phrase (`triggeredKeyRef`). Après « Réessayer » (`setPronunciationResult(null)`), la clé est identique → **la séquence auto ne se relance pas** : à corriger pour que « Réessayer » en mode auto fonctionne.
- **`speak`** (`hooks/useTTS.ts`) accepte déjà `(text, rate, voice, { onEnd, onError })` : on peut donc passer une **voix explicite** et attendre la fin. Pas de `pitch`. `availableVoices` / `selectedVoice` existent dans `LanguageLabScreen` mais **ne sont pas transmis** à `PronunciationCoachView`.
- **Rôles du dialogue** : aujourd'hui `speaker A` = `role 'ai'` (index pair) et `speaker B` = `role 'user'` (index impair) ; le dialogue **commence par l'IA** (`validatePronunciationContent`, import natif `generateFromSource`). La demande implique l'inverse : **A = l'utilisateur** (il parle), **B = l'interlocuteur** (réponse automatique). Voir D-V1.
- **Récap en dialogue** (vérifié) : `PronunciationRecap` affiche « N au total » à partir de `totalChallenges={pronunciationChallenges.length}`, qui inclut les répliques IA non notées → total faux en dialogue. À corriger (tâche F5).
- **Prompt** : le système impose « 10 phrases » → incompatible avec un nombre configurable tant qu'il n'est pas paramétré (la génération depuis source `buildSourceUserPrompt` envoie aussi `count: 10`).
- Raccourcis et AZERTY : les chiffres exigent Maj sur AZERTY → **on n'utilise que des lettres, Espace, Entrée, Échap et flèches**.

---

## 2. Périmètre

**Dans le périmètre**
- Enchaînement automatique après le score, avec compte à rebours annulable (1).
- Raccourcis clavier + gestion du focus + aide visuelle, sur accueil, panneaux de configuration, panneau source, exercice, récap (2).
- Dialogue : A/B distincts (couleur, icône, alignement, voix), B lu automatiquement, enchaînement vers A (3).
- Choix de la longueur du dialogue (4).
- Panneau de réglage des défis aléatoires : thème, nombre, difficulté (5).
- Mémorisation des derniers réglages choisis (localStorage).

**Hors périmètre**
- Moteur de score (Levenshtein) et seuils de feedback.
- Génération IA depuis une source importée (reste à 10 défis) — voir D-V11 si on veut l'étendre.
- Reconnaissance vocale elle-même (`useSpeechRecognition`), hors correctif « aucun son détecté ».
- Autres écrans du Language Lab (chat, scénarios, shadowing, vocabulaire) : les raccourcis ne s'appliquent qu'au coach.

---

## 3. Décisions de conception

### 3.1 Enchaînement automatique (demande 1)
- **D0 — Détection de fin de parole** (mode auto seulement) : le micro s'arrête seul via `stopListening()` après **2 s de silence** suivant la parole, ou après **6 s** si rien n'est entendu. Natif : minuteur réarmé à chaque changement de `transcript` pendant `listening`. iOS : mesure du niveau sonore (Web Audio `AnalyserNode`) dans `useMediaRecorderTranscribe`, activée par une option `autoStopOnSilence` (les autres écrans restent inchangés). Le bouton ⏹ reste utilisable à tout moment.
- **D1 — Compte à rebours** : en mode auto, quand un résultat apparaît sur un tour de l'utilisateur, une barre de compte à rebours démarre : **2 s** si score ≥ 70, **4 s** sinon (laisser lire l'avertissement). À 0 → `nextChallenge()` (ou récap à la dernière phrase).
- **D2 — Annulation** : « Réessayer », « Pause » (bouton ⏸ ajouté, touche `P`), « Quitter », ou le passage du mode auto à off annulent le compte à rebours. « Suivant » immédiat reste possible (`Entrée`/`→`).
- **D3 — Réessayer en mode auto** : relance la séquence complète *lecture du modèle → micro* (le modèle est relu : on réécoute avant de réessayer). Implémentation : un compteur `attempt` dans la clé de déclenchement de `useAutoReadMode` (corrige le blocage actuel de `triggeredKeyRef`).
- **D4 — Aucun son détecté** : si l'écoute se termine sans transcript, afficher « Je n'ai rien entendu » avec « Réessayer » ; **pas de relance automatique en boucle** (une seule tentative auto par phrase ; ensuite manuel) pour éviter une boucle micro infinie.
- **D5 — Mode manuel inchangé** : mode auto désactivé → aucun enchaînement, comportement actuel.
- **D6 — Accessibilité** : le décompte est annoncé via `aria-live="polite"` ; `prefers-reduced-motion` → pas d'animation de barre, le nombre de secondes suffit.

### 3.2 Clavier (demande 2)
- **D7 — Hook unique** `usePronunciationShortcuts` (fenêtre `keydown`) ; ignore les événements avec `Ctrl/Cmd/Alt`, ou si le focus est dans `input`, `textarea`, `select`, `[contenteditable]`.
- **D8 — Table des raccourcis** (lettres insensibles à la casse, valables sur QWERTY et AZERTY) :

| Écran | Touche | Action |
|-------|--------|--------|
| Accueil | `D` | Défis aléatoires (ouvre le panneau de réglage) |
| Accueil | `O` | Dialogue (Roleplay) (ouvre le panneau de réglage) |
| Accueil | `C` | S'entraîner sur mes contenus |
| Accueil | `A` | Activer/désactiver la lecture automatique |
| Panneaux de réglage | `Entrée` (hors zone de texte multi-ligne) | Générer |
| Panneaux / source | `Échap` | Fermer / Retour |
| Exercice | `Espace` | Micro : démarrer / arrêter l'enregistrement |
| Exercice | `L` | Lire (écouter) la phrase modèle |
| Exercice | `Entrée` ou `→` | Suivant (ou « Continuer » sur une réplique de B) |
| Exercice | `R` | Réessayer (visible quand un résultat est affiché) |
| Exercice | `P` | Passer (avant résultat) ; Pause du décompte (après résultat en mode auto) |
| Exercice | `Échap` | Quitter |
| Récap | `R` | Répéter les plus faibles |
| Récap | `N` | Recommencer tout |
| Récap | `Entrée` ou `Échap` | Terminer |

- **D9 — Focus** : à chaque changement d'état, le **bouton principal** reçoit le focus (micro à l'arrivée sur une phrase, « Suivant » à l'apparition du résultat, « Continuer »/rien pendant la lecture de B, « Répéter » au récap) → `Entrée`/`Espace` natifs fonctionnent aussi sans raccourci. Pour éviter qu'un bouton resté focalisé n'intercepte `Espace`/`Entrée` en doublon avec le raccourci global, le handler appelle `preventDefault()` sur les touches qu'il traite quand la cible est un `button`.
- **D10 — Visibilité** : `<kbd>` discret sur chaque bouton (masqué sur écran tactile via `@media (pointer: coarse)`), `aria-keyshortcuts`, `focus-visible:ring`, et une **bulle d'aide « ⌨️ Raccourcis »** : bouton toujours visible sur chaque écran du coach, ouvrant une bulle (aussi par la touche `?`, fermée par `Échap`) qui liste les touches **de l'écran en cours**. Elle s'ouvre d'elle-même à la première visite (mémorisé dans `localStorage`) ; masquée sur écran tactile.
- **D11 — Cohérence** : mêmes touches en mode Défis et en mode Dialogue.

### 3.3 Dialogue A / B (demande 3)
- **D12 — Rôles** : **A = utilisateur** (il parle, score), **B = interlocuteur** (voix automatique, non noté). Le dialogue **commence par A** et alterne A,B,A,B… Le rôle est **déduit à l'exécution** par une fonction `getTurnRole(challenge, userSpeaker)` (`userSpeaker` = `'A'` par défaut), le champ `role` fourni par l'IA ou un JSON importé est respecté s'il existe. Option « Je joue : A / B » dans le panneau (défaut A) pour permettre de commencer par écouter B (comportement actuel).
- **D13 — Différenciation visuelle** (jamais par la couleur seule) : A = **bleu** + icône `fa-user` + bulle alignée **à gauche** ; B = **rouge** + icône `fa-comment-dots` (ou `fa-robot`) + bulle alignée **à droite**. Libellés « A — Vous » et « B — Interlocuteur ». Un **historique compact** des 3 dernières répliques (bulles colorées) s'affiche au-dessus de la carte courante pour donner le contexte. Le rouge de B reste accompagné de son icône, de son libellé et de son alignement, pour ne pas le confondre avec le bouton d'enregistrement (rouge lui aussi).
- **D14 — Voix** : B parle avec une **voix différente** de celle de A. Un hook `useDialogueVoices(activeLang, availableVoices, selectedVoice)` choisit la voix de B : une voix de la même langue, de nom différent et, si repérable (mots-clés du genre comme dans `useTTS`), de genre opposé ; mémorisée par langue (`pronunciation_dialogue_voice_b_<lang>`). Choix modifiable via un sélecteur « Voix de B » dans le panneau Dialogue. **Repli** : une seule voix disponible → même voix avec `pitch` décalé (extension de `speak` : `options.pitch`).
- **D15 — Lecture automatique de B** : sur une réplique de B, le TTS démarre **automatiquement** (même si le mode auto est désactivé — B est toujours lu, c'est l'IA qui « répond »), puis, à la fin (+600 ms), passage automatique à la réplique suivante de A. Bouton « Réécouter B » et « Continuer » (`Entrée`) restent disponibles. Repli si le TTS ne se termine pas (timeout 15 s, erreur) : message + bouton « Continuer » manuel.
- **D16 — Tour de A** : comme les défis : manuel (micro/Suivant) ou automatique (modèle → micro → score → compte à rebours) selon le mode auto. La réplique suivante (B) se lit seule dans les deux cas.
- **D17 — Fin de dialogue** : on enchaîne vers le récap après la dernière réplique ; le récap ne compte que les répliques de l'utilisateur (voir §1.1).

### 3.4 Longueur du dialogue (demande 4)
- **D18 — Sélecteur** dans le panneau Dialogue, en **échanges** (1 échange = 1 réplique de A + 1 réplique de B) : **Court 3** · **Moyen 5** (défaut) · **Long 8** · **Très long 12** (= 6 / 10 / 16 / 24 répliques). Plafond 12 pour limiter le risque de réponse tronquée (code `RESPONSE_TRUNCATED` existant).
- **D19 — Prompt** : « Génère exactement N répliques, alternées A puis B, commençant par A ». Contrôle après réponse : plus de répliques que demandé → on tronque au nombre pair demandé ; moins → on accepte et on affiche un toast d'info « L'IA a généré X répliques au lieu de N ».

### 3.5 Réglages des défis aléatoires (demande 5)
- **D20 — Panneau de réglage** (même présentation que le panneau Dialogue : un seul panneau ouvert à la fois) déclenché par le bouton renommé **« Défis aléatoires »** :
  - **Thème** (optionnel, texte libre ≤ 80 caractères) + puces de suggestion (Voyage, Restaurant, Travail, Quotidien, Santé, Technologie) ; vide = « varié ».
  - **Nombre** : 5 · **10** (défaut) · 15 · 20.
  - **Difficulté** : Facile · Moyen · Difficile · **Progressive** (défaut : facile → difficile, comportement actuel).
- **D21 — Prompt** : fonction pure `buildChallengesUserPrompt({ langName, theme, count, difficulty })` dans `pronunciationUtils.ts` (testable). Le thème est encadré par des délimiteurs et présenté comme une donnée (même principe anti-injection que `buildSourceUserPrompt`). Le **prompt système est modifié** : « Génère le nombre de phrases demandé (10 par défaut) » et la progression n'est imposée que si demandée.
- **D22 — Difficulté forcée** : si une difficulté fixe est choisie, le champ `difficulty` de chaque défi est forcé à cette valeur après validation (badge cohérent). Nombre reçu ≠ demandé : même règle que D19.
- **D23 — Mémoire des réglages** : `useLocalStorage` (`pronunciation_challenge_prefs`, `pronunciation_dialogue_prefs`). Le thème n'est **pas** mémorisé (champ vidé à chaque fois).
- **D24 — « Réessayer » après erreur IA** : `lastGenerationRequest` mémorise les **options** utilisées pour rejouer exactement la même demande.

---

## 4. Architecture

### 4.1 Vue d'ensemble

```
PronunciationCoachView
 ├─ Accueil
 │    ├─ [Défis aléatoires] ─▶ ChallengeSettingsPanel (thème · nombre · difficulté)    (D20)
 │    ├─ [Dialogue]         ─▶ DialogueSettingsPanel (sujet · niveau · longueur · rôle · voix B) (D18)
 │    ├─ [S'entraîner sur mes contenus] ─▶ PronunciationSourcePanel (inchangé)
 │    └─ toggle Lecture auto + aide ⌨️
 ├─ Exercice
 │    ├─ DialogueHistory (bulles A/B)                                                   (D13)
 │    ├─ carte phrase ─ boutons Lire / Micro / Passer / Réessayer / Suivant (+ <kbd>)
 │    └─ AutoAdvanceBar (compte à rebours, Pause)                                       (D1)
 └─ PronunciationRecap

Hooks
 usePronunciationShortcuts  ◀── tous les écrans (clavier)                              (D7)
 useAutoReadMode            ◀── séquence : modèle → micro → [score] → compte à rebours → suivant
                                + tour de B : TTS voix B → suivant auto                (D1,D3,D15)
 useDialogueVoices          ◀── availableVoices/selectedVoice (props depuis LanguageLabScreen)
 usePronunciationCoach      ◀── options de génération, userSpeaker, rôles dérivés

Génération : pronunciationUtils.buildChallengesUserPrompt / buildDialogueUserPrompt
             + tutorPrompts.PRONUNCIATION_COACH_PROMPT (nombre paramétrable)
```

Séquence en mode auto (tour de A) :

```
phrase affichée → TTS modèle → (400 ms) → micro → transcript → score
   → panneau de score → compte à rebours 2/4 s ──▶ suivant
                │                                   (Réessayer / Pause / Quitter = annule)
                └─ Réessayer → relecture du modèle → micro (nouvel essai)
```

Séquence dialogue (tour de B) : `Réplique B → TTS voix B (auto) → +600 ms → réplique A suivante`.

### 4.2 Fichiers

| Action | Fichier | Contenu |
|--------|---------|---------|
| Modifier | `components/language-lab/PronunciationCoachView.tsx` | Panneaux de réglage, `<kbd>`/focus, historique dialogue, barre d'enchaînement, nouvelles props de voix. |
| Créer | `components/language-lab/ChallengeSettingsPanel.tsx` | Thème, nombre, difficulté (D20). |
| Créer | `components/language-lab/DialogueSettingsPanel.tsx` | Sujet, niveau, longueur, rôle joué, voix de B (extrait du JSX actuel du panneau Dialogue). |
| Créer | `components/language-lab/DialogueHistory.tsx` | Bulles A/B colorées (D13). |
| Créer | `components/language-lab/AutoAdvanceBar.tsx` | Compte à rebours + Pause (D1/D6). |
| Créer | `components/language-lab/ShortcutsHelp.tsx` | Bouton + bulle d'aide des touches par écran (D10). |
| Créer | `components/language-lab/hooks/usePronunciationShortcuts.ts` | Gestion clavier (D7–D9). |
| Créer | `components/language-lab/hooks/useDialogueVoices.ts` | Choix/mémorisation de la voix de B (D14). |
| Modifier | `components/language-lab/hooks/useAutoReadMode.ts` | Compte à rebours, relance après « Réessayer » (`attempt`), lecture auto des tours de B, `onAdvance`. |
| Modifier | `components/language-lab/hooks/usePronunciationCoach.ts` | Options de génération (thème, nombre, difficulté, longueur, `userSpeaker`), `lastGenerationRequest` avec options, contrôle de nombre (D19/D22), `noSpeech`. |
| Modifier | `components/language-lab/pronunciationUtils.ts` | `buildChallengesUserPrompt`, `buildDialogueUserPrompt`, `getTurnRole`, rôles par défaut A=user, `enforceCount`. |
| Modifier | `constants/tutorPrompts.ts` | `PRONUNCIATION_COACH_PROMPT` : nombre paramétrable, A = apprenant / B = interlocuteur, commence par A. |
| Modifier | `hooks/useTTS.ts` | `options.pitch` dans `speak`. |
| Créer | `components/language-lab/hooks/useSilenceAutoStop.ts` | Minuteurs de silence sur le transcript natif (D0). |
| Modifier | `hooks/useMediaRecorderTranscribe.ts`, `hooks/useSpeechRecognition.ts` | Option `autoStopOnSilence` pour le repli iOS (D0). |
| Modifier | `components/LanguageLabScreen.tsx` | Transmettre `availableVoices`, `selectedVoice` au coach ; gérer l'écoute terminée sans transcript (D4). |
| Modifier | `components/language-lab/PronunciationRecap.tsx` | Raccourcis, total = répliques de l'utilisateur. |
| Modifier / Créer | tests | Voir §6. |

### 4.3 Contrats

```ts
// Préférences (localStorage)
interface ChallengePrefs { count: 5 | 10 | 15 | 20; difficulty: 'easy' | 'medium' | 'hard' | 'progressive'; }
interface DialoguePrefs  { exchanges: 3 | 5 | 8 | 12; userSpeaker: 'A' | 'B'; level: 'beginner'|'intermediate'|'advanced'; }

// Options de génération (le thème et le sujet ne sont pas mémorisés)
interface ChallengeOptions { theme?: string; count: number; difficulty: ChallengePrefs['difficulty']; }
interface DialogueOptions  { topic?: string; exchanges: number; level: DialoguePrefs['level']; userSpeaker: 'A' | 'B'; }

// Utilitaires purs (pronunciationUtils.ts)
buildChallengesUserPrompt(opts: { langName: string } & ChallengeOptions): string
buildDialogueUserPrompt(opts: { langName: string } & DialogueOptions): string
getTurnRole(c: PronunciationChallenge, userSpeaker: 'A'|'B'): 'user' | 'ai'
enforceCount<T>(items: T[], expected: number): { items: T[]; received: number }

// useAutoReadMode : ajouts
{ speakAiTurns: boolean; aiVoice?: SpeechSynthesisVoice | null; aiPitch?: number;
  scoreForAdvance: number | null; onAdvance: () => void; attempt: number }
→ retourne { advanceRemainingMs, pauseAdvance, restartCurrent }

// usePronunciationShortcuts
usePronunciationShortcuts({ enabled: boolean, bindings: Record<string, (e: KeyboardEvent) => void> })
```

### 4.4 Texte du prompt (principes)
Le prompt système liste le format JSON existant (inchangé) ; modifications : (1) « Génère le nombre de phrases/répliques indiqué par l'utilisateur » ; (2) dialogue : « Personnage A = l'apprenant, Personnage B = l'interlocuteur, le dialogue commence par A et alterne strictement » ; (3) la difficulté demandée s'applique à toutes les phrases quand elle est précisée. Les valeurs de `role` restent possibles dans le JSON (compatibilité des imports natifs).

---

## 5. Comportements UX et cas limites

**Comportements**
- Mode auto, score affiché : barre 2/4 s + boutons « Réessayer », « ⏸ Pause », « Suivant ». Dernière phrase : après le décompte, ouverture du récap.
- Dialogue : B s'exprime seul (bulle rouge, haut-parleur animé), puis la carte de A apparaît (bulle bleue) ; l'historique garde les répliques précédentes visibles.
- Panneaux de réglage : valeurs mémorisées pré-sélectionnées ; `Entrée` lance la génération.
- Raccourcis : aide `?`, `<kbd>` sur les boutons, désactivés pendant la saisie de texte.

**Cas limites**
- R1 : **autoplay / geste utilisateur** — sur iOS/WebKit, `speechSynthesis` ou le micro peuvent exiger un geste. La séquence auto démarre après un clic « Générer » (geste initial) ; en cas de refus, repli manuel avec message. À tester sur Tauri macOS et iPhone (PWA).
- R2 : TTS qui ne signale jamais la fin → timeout 15 s (déjà en place pour les tours de A) étendu aux tours de B.
- R3 : une seule voix disponible → pitch décalé (D14) ; aucune voix → lecture sans voix explicite.
- R4 : l'utilisateur quitte pendant un compte à rebours ou une lecture → tous les timers et `speechSynthesis.cancel()` sont annulés (nettoyage d'effet).
- R5 : écoute terminée sans transcript → message, pas de boucle automatique (D4).
- R5 bis : hésitation au milieu d'une phrase longue → le délai de 2 s peut encore couper trop tôt ; valeur à ajuster après essais (D-V13). Bruit ambiant sur iOS → seuil de niveau à calibrer, avec une durée maximale d'enregistrement de 30 s.
- R6 : réponse IA avec nombre ≠ demandé, ou dialogue non alterné → normalisation (`enforceCount`, rôles dérivés des `speaker`).
- R7 : JSON natif / ancien dialogue (A = IA en premier) → respecté tel quel si `role` présent ; sinon règles par défaut A = utilisateur. Le choix « Je joue : B » reproduit l'ancien comportement.
- R8 : `Espace` pendant la lecture d'un tour de B → ignoré (pas de micro).
- R9 : conflit avec les raccourcis du navigateur/Tauri : combinaisons avec Ctrl/Cmd/Alt jamais interceptées.
- R10 : clavier en cours de génération IA : les raccourcis d'accueil sont inactifs tant que `isGeneratingChallenges`.
- R11 : thème contenant des instructions → traité comme donnée (délimiteurs, longueur limitée).

---

## 6. Plan de tests

**Automatisés (vitest)** — compléter `test/hooks/useAutoReadMode.test.ts`, `test/hooks/usePronunciationCoach.test.ts`, `test/utils/pronunciationUtils.test.ts`, `test/components/*` existants :
- Détection de silence : arrêt après 2 s sans nouveau transcript, après 6 s sans rien, aucun arrêt automatique en mode manuel.
- `useAutoReadMode` : décompte 2 s (score ≥ 70) / 4 s (< 70) puis `onAdvance` ; annulation par Réessayer/Pause/Quitter ; relance de la séquence après « Réessayer » (`attempt`) ; tour de B → TTS puis avance ; timeout 15 s ; nettoyage au démontage.
- `usePronunciationShortcuts` : actions par touche, ignoré dans un `input`, ignoré avec Ctrl/Cmd, insensible à la casse.
- `pronunciationUtils` : `buildChallengesUserPrompt` (thème vide/rempli, 4 difficultés, 4 nombres, thème encadré), `buildDialogueUserPrompt`, `getTurnRole` (A=user, B=user, `role` explicite prioritaire), `enforceCount`, rôles par défaut A = user dans `validatePronunciationContent` et dans l'import natif.
- `usePronunciationCoach` : options transmises au prompt, difficulté forcée (D22), `retryLastGeneration` rejoue les mêmes options, toast si nombre différent.
- `useDialogueVoices` : choix d'une voix différente, repli pitch, mémorisation par langue.
- `PronunciationCoachView` / `PronunciationRecap` : panneaux de réglage, `<kbd>`, focus du bouton principal, total du récap en dialogue.

**Manuels (matrice)**

| Scénario | Web | Tauri macOS | iPhone PWA |
|----------|:-:|:-:|:-:|
| Défis : thème « Restaurant », 5 phrases, difficulté Difficile | ☐ | ☐ | ☐ |
| Défis : progressive 20 phrases (pas de troncature) | ☐ | ☐ | ☐ |
| Dialogue Court/Moyen/Long/Très long → nombre de répliques | ☐ | ☐ | ☐ |
| Dialogue : A bleu / B rouge, voix B différente | ☐ | ☐ | ☐ |
| Dialogue : B lu seul puis A suivant, mode auto OFF | ☐ | ☐ | ☐ |
| Mode auto : phrase → score → phrase suivante sans clic | ☐ | ☐ | ☐ |
| Mode auto : « Réessayer » pendant le décompte | ☐ | ☐ | ☐ |
| Mode auto : dernière phrase → récap | ☐ | ☐ | ☐ |
| Aucun son détecté : message, pas de boucle | ☐ | ☐ | ☐ |
| Clavier seul : accueil → génération → exercice → récap (sans souris) | ☐ | ☐ | — |
| Clavier : QWERTY et AZERTY | ☐ | ☐ | — |
| Lecteur d'écran/focus visible (navigation Tab) | ☐ | ☐ | — |

---

## 7. Checklist des tâches

### A. Préparation
- [x] A1. Valider les décisions du §8 (Daniel, 24/12/2026).
- [x] A2. Créer la branche `feature/modif4-coach-prononciation` depuis la branche principale à jour.
- [x] A3. `npm test` + `npm run build:web` : référence verte avant modification.

### B. Investigations complémentaires
- [ ] B1. Tester sur appareils le redémarrage rapide du micro et le niveau sonore de fond (Tauri macOS, iPhone PWA).
- [x] B2. Vérifier la limite de tokens de sortie de `executeAIRequest` (20 défis, dialogue 24 répliques) → risque `RESPONSE_TRUNCATED` (Anthropic était limité à `max_tokens: 1024`, relevé à `4096`).
- [ ] B3. Lister les voix disponibles sous Tauri macOS (WebKit) et iOS pour valider D14.
- [x] B4. Vérifier si l'effet de vérification dans `LanguageLabScreen` reste fiable après « Réessayer » enchaîné (OK tant que `resetTranscript()` est appelé ; manque la gestion `!transcript`, traitée en D4).

### C. Prompts et utilitaires purs
- [x] C1. Modifier `PRONUNCIATION_COACH_PROMPT` (nombre paramétrable, A = apprenant / B = interlocuteur, commence par A).
- [x] C2. `buildChallengesUserPrompt`, `buildDialogueUserPrompt`, `enforceCount`, `getTurnRole` + tests.
- [x] C3. Rôles par défaut A = utilisateur dans `validatePronunciationContent` et l'import natif de `generateFromSource` ; non-régression des JSON avec `role` explicite.

### D. Génération et état (`usePronunciationCoach`)
- [x] D1. Options `ChallengeOptions`/`DialogueOptions`, préférences persistées, thème non mémorisé.
- [x] D2. `lastGenerationRequest` avec options ; `retryLastGeneration` rejoue à l'identique.
- [x] D3. Contrôle du nombre reçu + difficulté forcée + toast d'info.
- [x] D4. Cas « écoute sans transcript » (`noSpeech`) exposé à la vue (avec correctif dans `LanguageLabScreen`).

### E. Défis aléatoires (demande 5)
- [x] E1. `ChallengeSettingsPanel` (thème + puces, nombre, difficulté).
- [x] E2. Bouton renommé « Défis aléatoires » ; un seul panneau ouvert à la fois.
- [x] E3. Brancher génération + tests.

### F. Dialogue (demandes 3 et 4)
- [x] F1. `DialogueSettingsPanel` : sujet, niveau, **longueur**, « Je joue : A/B », voix de B.
- [x] F2. `useTTS` : `pitch` ; `useDialogueVoices` ; transmettre `availableVoices`/`selectedVoice` depuis `LanguageLabScreen`.
- [x] F3. `DialogueHistory` + badges A/B (couleur + icône + alignement).
- [x] F4. Lecture automatique des tours de B puis passage au tour de A (`useAutoReadMode`, `speakAiTurns`).
- [x] F5. Vérifier/corriger le total du récap en dialogue (répliques de l'utilisateur uniquement).

### G. Enchaînement automatique (demande 1)
- [x] G0. Détection de fin de parole : natif (`useSilenceAutoStop`) et iOS (`autoStopOnSilence`), avec tests (D0).
- [x] G1. `AutoAdvanceBar` + compte à rebours (2 s / 4 s) dans `useAutoReadMode`.
- [x] G2. « Réessayer » : relance de la séquence (`attempt`), annulation du décompte ; bouton Pause.
- [x] G3. Dernière phrase → récap automatique.
- [x] G4. Accessibilité : `aria-live`, `prefers-reduced-motion`.

### H. Clavier (demande 2)
- [x] H1. `usePronunciationShortcuts` + table du §3.2.
- [x] H2. Focus initial du bouton principal à chaque état ; `focus-visible` ; `aria-keyshortcuts`.
- [x] H3. `<kbd>` sur les boutons (masqués en tactile) + bulle d'aide `ShortcutsHelp` (bouton visible, touche `?`, ouverture à la première visite).
- [x] H4. Appliquer aux écrans : accueil, panneaux de réglage, panneau source, exercice (défis et dialogue), récap.

### I. Tests
- [x] I1. Écrire/mettre à jour les tests automatisés du §6.
- [x] I2. `npm test` vert ; `npm run build:web` et `tsc` sans erreur.
- [ ] I3. Matrice manuelle du §6 (web, Tauri macOS, iPhone PWA).
- [x] I4. Relecture finale : aucune valeur sensible (URL/clé Supabase, `.env`) dans le code ou les docs.

### J. Validation + GO
- [x] J1. Mettre à jour la version (`npm run update:version` → 3.3.4 selon D-V12).
- [x] J2. **GO #1 (Daniel)** : revue locale.

### K. Déploiement GitHub + Vercel
- [x] K1. Commits fichier par fichier (`git add <fichier>`, jamais `git add -A`).
- [x] K2. Push de la branche → preview Vercel ; vérifier le coach sur la preview.
- [x] K3. Fusion → production Vercel ; smoke test.

### L. Release Tauri
- [x] L1. **GO #2 (Daniel)** avant release.
- [x] L2. `scripts/deploy-update.sh 3.3.4` (macOS aarch64, signature `~/.tauri/studeo.key`, `releases/latest.json`).
- [x] L3. Pas de tag `v*` tant que `release.yml` n'est pas neutralisé (`release.yml` déjà limité à `workflow_dispatch`).
- [ ] L4. Vérifier la mise à jour automatique depuis 3.3.3.

---

## 8. Décisions à valider et hypothèses

Décisions **validées** le 24/12/2026 :

| Id | Question | Défaut proposé |
|----|----------|----------------|
| D-V1 | **Qui est A et B ?** Ta phrase (« interlocuteur B dit la réponse automatiquement, puis la phrase suivante de A ») suppose A = utilisateur, B = voix automatique. Aujourd'hui c'est l'inverse (A = IA en premier). **Confirmé.** | A = utilisateur (commence), B = auto ; option « Je joue : A/B » |
| D-V2 | La réplique de B est lue automatiquement **même si le mode auto est désactivé** (sinon elle ne se lirait jamais seule) | Oui |
| D-V3 | Délai avant passage à la phrase suivante : 2 s (≥ 70), 4 s (< 70), annulable par Réessayer ou Pause | Oui |
| D-V4 | « Réessayer » en mode auto relit d'abord le modèle puis relance le micro | Oui |
| D-V5 | Aucun son détecté : pas de relance auto en boucle | Oui |
| D-V6 | Raccourcis : `Espace` micro, `L` lire, `Entrée`/`→` suivant, `R` réessayer, `P` passer/pause, `Échap` quitter, `D`/`O`/`C`/`A` à l'accueil | Oui (lettres uniquement, compatible AZERTY) |
| D-V7 | Longueurs de dialogue en échanges : 3 / **5** / 8 / 12 | Oui |
| D-V8 | Défis : nombre 5 / **10** / 15 / 20 ; difficulté Facile / Moyen / Difficile / **Progressive** ; thème libre + puces | Oui |
| D-V9 | Couleurs : A bleu, B rouge (+ icônes + libellés + alignement) | Oui |
| D-V10 | Historique compact des 3 dernières répliques en dialogue | Oui |
| D-V11 | Étendre nombre/difficulté à la génération « depuis mes contenus » (mode IA, aujourd'hui fixe à 10) | Non (hors périmètre) |
| D-V12 | Numéro de version | 3.3.4 |
| D-V13 | En mode auto, le micro se coupe après 2 s de silence (6 s si rien n'est entendu) | Oui |

**Hypothèses non vérifiées** : capacité réelle des voix (nombre, genre) sous Tauri macOS et iOS ; limite de tokens de sortie pour 20 défis / 24 répliques ; autorisation du démarrage automatique du micro après un TTS sur iOS sans nouveau geste.

---

## 9. Dette technique constatée (hors périmètre)

- Le récap compte les répliques IA dans le total en dialogue (corrigé ici en F5).
- Pas de message quand l'écoute ne produit aucun transcript (traité ici, D4).
- `services/supabaseClient.ts` : valeurs de repli codées en dur (à retirer au profit des variables d'environnement ; ne jamais recopier ces valeurs dans un document).
- Prompt système du coach contenant des valeurs en dur (10 phrases) → paramétré ici ; vérifier les autres prompts qui l'utilisent.
