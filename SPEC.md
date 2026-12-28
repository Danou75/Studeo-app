# SPEC — Studeo : Shadowing, mode « Visuel rapide »

**Statut : VALIDÉE — aucun code écrit**
**Version de départ : 3.3.5 — Version cible proposée : 3.4.0**
**Date : 28/12/2026**
Spec précédente conservée : `SPEC Modif5.md`.

---

## 1. Analyse du besoin

### 1.1 Demande

Ajouter au Shadowing une **alternative** plus visuelle et automatique : à partir d'un transcript ou d'une liste de mots / expressions, les mots apparaissent au moment où ils sont dits, puis l'utilisateur répète la phrase affichée dans un temps limité. Le mode actuel ne doit pas être remplacé.

Référence : https://youtu.be/CKEFesjR-4U (« Speak Italian AT THE RESTAURANT », 19 min 46) et son transcript.

### 1.2 Exigences

| ID | Exigence |
|---|---|
| E1 | Nouveau mode « Visuel rapide », à côté du mode actuel (appelé ici « Classique ») |
| E2 | Sources : transcript, liste de mots ou d'expressions |
| E3 | Affichage des mots synchronisé avec la voix |
| E4 | L'utilisateur répète la phrase qu'il a sous les yeux |
| E5 | Déroulement entièrement automatique |
| E6 | Temps de réponse limité |
| E7 | Le mode Classique reste inchangé |

### 1.3 L'existant

| Élément | Aujourd'hui | Conséquence |
|---|---|---|
| Déroulement | 3 phases (écoute, guidé, aveugle), bouton « Suivant » à chaque phrase (`ShadowingLabTab.tsx`) | Le nouveau mode a son propre enchaînement, sans phases ni clic |
| Texte | Phrase entière affichée d'un coup | Il faut un affichage mot à mot |
| Transcript | Envoyé à l'IA, limité à 5 000 caractères, phrases réécrites | Le nouveau mode lit le texte **tel quel**, sans IA |
| Voix | `speechSynthesis`, vitesse 0,85 | Réutilisable ; la synchronisation mot à mot n'existe pas |
| Brouillons | `useLabDraftStore` (mémoire) | À réutiliser |

### 1.4 Mesures sur le transcript exemple

- 224 phrases brutes, dont 100 paires identiques consécutives (chaque phrase d'exercice figure deux fois).
- 124 phrases après dédoublonnage : 14 d'introduction, **102 d'exercice**, 8 de conclusion.

Ce que l'import doit donc gérer :
1. Les horodatages au format `\[00:32]` (avec barre oblique), que `cleanTranscript` ne reconnaît pas.
2. L'en-tête (titre, chaîne, URL) situé avant `## Transcript`.
3. Les doublons qui diffèrent seulement par l'apostrophe (`’` ou `'`), parfois à cheval sur deux horodatages.
4. L'introduction et la conclusion, qui ne sont pas à répéter.
5. Le plafond actuel de 75 phrases (`MAX_SOURCE_PHRASES`), trop bas ici.

### 1.5 « Vidéo ou équivalent »

**Recommandation : un lecteur animé dans l'application, pas un fichier vidéo.**

| | Lecteur intégré (retenu) | Vidéo générée |
|---|---|---|
| Coût | Nul (voix du système) | Service de rendu ou d'IA payant |
| Attente | Immédiat | Génération à chaque contenu |
| Réglages (voix, vitesse, temps) | Modifiables en cours de route | Figés |
| Web, Mac, iPhone | Un seul composant | Stockage et formats à gérer |

---

## 2. Périmètre

**Inclus**
- Sélecteur « Classique / Visuel rapide » sur l'écran de configuration du Shadowing.
- Sources : transcript collé, liste collée, fichier `.md` / `.txt`, JSON.
- Aperçu des phrases avant lancement, avec retrait des lignes inutiles.
- Lecteur automatique : apparition des mots, compte à rebours, enchaînement.
- Aide FR et EN, `GUIDE_UTILISATEUR.md`.

**Exclu (version 1)**
- Export d'une vidéo.
- Import direct depuis une URL YouTube.
- Micro, enregistrement et notation de la prononciation.
- Traduction automatique.
- Source « Thème » (génération IA à partir d'un sujet) : elle reste dans le mode Classique.
- Toute modification de Supabase.

---

## 3. Décisions proposées

| ID | Décision | Raison |
|---|---|---|
| D1 | Mode séparé : ses propres composants et hooks. `useShadowingMode` n'est pas modifié | Garantit E7 |
| D2 | Transcript et liste utilisés tels quels, sans IA | Fidélité, gratuité, départ immédiat |
| D3 | Cycle par phrase : **écoute** (les mots apparaissent) → **à vous** (phrase entière, compte à rebours) | Reproduit la vidéo |
| D4 | 2 répétitions du cycle par défaut (réglable 1, 2, 3) | La vidéo exemple semble présenter chaque phrase deux fois |
| D5 | Temps de réponse = durée de la phrase lue × facteur + marge, minimum 1,5 s. Rythmes : Calme (×1,8), Normal (×1,3), Rapide (×1,0) ; marge 0,5 s | Le temps suit la longueur de la phrase |
| D6 | Synchronisation par les événements de mot de la voix (`onboundary`), avec repli sur une estimation | Ces événements manquent sur certaines voix |
| D7 | Toute la phrase est mise en page dès le départ, les mots non dits sont invisibles | Le texte ne saute pas |
| D8 | Aucun micro en version 1 | Pas d'écho ni d'attente de permission ; l'enchaînement reste fluide |
| D9 | Plafond de 200 phrases pour ce mode seulement | Couvre l'exemple (124) ; le Coach garde 75 |
| D10 | La durée de séance découle du nombre de phrases ; une estimation est affichée avant le départ | On ne coupe pas un transcript à 10, 15 ou 20 min |
| D11 | Commandes disponibles mais jamais obligatoires : pause, précédent, suivant, réécouter, quitter | Automatique, sans perdre le contrôle |

Estimation pour l'exemple : environ 11 s par phrase (2 cycles), soit à peu près 19 min pour les 102 phrases d'exercice, proche de la durée de la vidéo.

---

## 4. Architecture

### 4.1 Vue d'ensemble

```
ShadowingLabTab (configuration)
├── Sélecteur de mode
├── Classique ──────► flux actuel inchangé (useShadowingMode)
└── Visuel rapide
      Source ──► visualShadowingUtils ──► Aperçu des phrases ──► ShadowingVisualPlayer
                 (nettoyage, découpage,    (cocher / décocher)     ├── useVisualShadowing (enchaînement)
                  dédoublonnage)                                   └── useWordSync (voix et mots)
```

### 4.2 Préparation du texte (fonctions pures)

| Source | Traitement |
|---|---|
| Transcript | Garder ce qui suit `## Transcript` s'il existe ; retirer horodatages (`00:32`, `[00:32]`, `\[00:32]`, `1:02:03`) ; recoller les lignes ; découper en phrases ; fusionner les doublons consécutifs (apostrophes et casse normalisées) |
| Liste collée ou `.md` / `.txt` | Une ligne = un élément ; retirer puces et numéros ; reconnaître `mot — traduction`, `mot : traduction`, tableau à deux colonnes |
| JSON natif Shadowing | `phrases[].text` et `translation` |
| JSON vocabulaire ou flashcards | Terme dans la langue cible ; traduction affichée si présente |

Modèle d'un élément (description) : identifiant, texte, traduction facultative, retenu (oui / non).

Les fonctions existantes (`parseMdContent`, `cleanTranscript`, `splitIntoSentences`) gardent leur comportement actuel.

### 4.3 Enchaînement

```
prêt ─(Démarrer)─► écoute ─► à vous ─► répétition suivante ? ─► écoute
                                              │ non
                                              ▼
                                    phrase suivante ? ─► écoute
                                              │ non
                                              ▼
                                           terminé
pause : possible depuis « écoute » et « à vous » ; la reprise relance le cycle en cours
```

- Décompte 3-2-1 au démarrage. Le bouton « Démarrer » sert aussi à autoriser la voix sur iPhone.
- Chaque cycle porte un numéro : après pause, saut ou sortie, les anciens rappels de la voix et les anciens minuteurs sont ignorés.

### 4.4 Synchronisation des mots

1. La voix émet des événements de mot : chaque mot apparaît à son signal.
2. Aucun événement après un court délai : apparition estimée d'après la longueur des mots et la vitesse.
3. L'estimation est corrigée avec la durée réelle des phrases déjà lues avec la même voix.
4. À la fin de la lecture, tous les mots sont affichés.

Les voix locales sont placées en tête et signalées comme « meilleure synchronisation » après vérification sur chaque plateforme.

### 4.5 Écran du lecteur

```
┌───────────────────────────────────────┐
│ ✕        Visuel rapide        12/102  │
│ ▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │
│                                       │
│             🔊  ÉCOUTEZ               │
│                                       │
│       Avete  un  tavolo  libero?      │  ← grand texte, mot en cours coloré
│        (traduction, si présente)      │
│                                       │
│          🎙️  À VOUS  ◔ 3 s            │  ← anneau qui se vide
│                 ● ○                   │  ← répétition 1 sur 2
│                                       │
│     ⏮      ⏯      🔁      ⏭           │
└───────────────────────────────────────┘
```

- Couleur d'ambiance différente pour « Écoutez » et « À vous », toujours accompagnée d'un libellé et d'une icône.
- Clavier : Espace (pause), flèches (précédent / suivant), R (réécouter), Échap (quitter). Les touches sont actives seulement dans le lecteur.
- Animations réduites si le système le demande.
- Écran maintenu allumé quand la plateforme le permet.

### 4.6 Réglages

Rythme (D5), répétitions (D4), vitesse de la voix, voix (`AnchoredPopover` existant), affichage de la traduction. Les préférences sont enregistrées sur l'appareil. Le contenu et la position restent dans `useLabDraftStore`, zone `shadowing`, avec des clés préfixées `visual`.

### 4.7 Fichiers

| Action | Fichier |
|---|---|
| Créer | `components/language-lab/ShadowingVisualSetup.tsx` |
| Créer | `components/language-lab/ShadowingVisualPlayer.tsx` |
| Créer | `components/language-lab/hooks/useVisualShadowing.ts` |
| Créer | `components/language-lab/hooks/useWordSync.ts` |
| Créer | `components/language-lab/visualShadowingUtils.ts` |
| Créer | tests vitest associés |
| Modifier | `components/ShadowingLabTab.tsx` : sélecteur de mode et aiguillage seulement |
| Modifier | `constants/help/fr.ts`, `constants/help/en.ts`, `GUIDE_UTILISATEUR.md` |

---

## 5. Comportements attendus

### Parcours
1. Shadowing → « Visuel rapide ».
2. Je colle le transcript → l'application annonce le nombre de phrases et la durée estimée.
3. Je retire l'introduction et la conclusion (« Commencer ici » / « Arrêter ici », ou case par case).
4. « Démarrer » → tout s'enchaîne sans autre clic.
5. À la fin : nombre de phrases, temps passé, « Recommencer », « Nouveau contenu ».

### Cas limites

| ID | Cas | Comportement |
|---|---|---|
| R1 | Aucune phrase exploitable | Démarrage désactivé, message explicite |
| R2 | Plus de 200 phrases | Les 200 premières sont retenues, l'excédent est annoncé |
| R3 | Transcript sans ponctuation | Découpage par lignes, puis en groupes d'environ 12 mots |
| R4 | Aucune voix pour la langue | Message et lien vers le choix de voix ; pas de lecture dans une autre langue |
| R5 | Voix sans événements de mot | Estimation (4.4) |
| R6 | La voix ne signale jamais la fin | Délai de sécurité, puis poursuite |
| R7 | Application en arrière-plan ou écran verrouillé | Pause automatique |
| R8 | Passage par les Paramètres | Retour au même endroit, en pause |
| R9 | Changement de langue d'apprentissage | Séance arrêtée ; chaque langue garde son brouillon |
| R10 | Langue du texte différente de la langue active | Signalée dans l'aperçu : vérifier la langue avant de démarrer |

---

## 6. Plan de test

**Automatisé (vitest)**
- Préparation du texte, avec un extrait du transcript exemple : en-tête, horodatages, doublons, plafond.
- Enchaînement avec minuteurs simulés : cycles, rythmes, pause, saut, sortie, rappels tardifs ignorés.
- Synchronisation : avec événements, sans événements, sans signal de fin.
- Non-régression : le mode Classique se lance et se déroule comme avant.

**Manuel**

| Scénario | Web | Tauri macOS | PWA iPhone |
|---|---|---|---|
| Synchronisation des mots en italien | [ ] | [ ] | [ ] |
| Synchronisation des mots en anglais | [ ] | [ ] | [ ] |
| Séance de 20 phrases sans toucher l'écran | [ ] | [ ] | [ ] |
| Pause, saut, réécoute, sortie | [ ] | [ ] | [ ] |
| Arrière-plan puis retour | [ ] | [ ] | [ ] |
| Mode Classique inchangé | [ ] | [ ] | [ ] |

---

## 7. Checklist des tâches

### A. Préparation
- [x] Valider les décisions de la section 8
- [x] Créer la branche `feature/modif6-shadowing-visuel`
- [x] Lancer les tests et le build pour disposer d'un état de référence

### B. Essai technique de la synchronisation
- [ ] Vérifier les événements de mot sur Chrome, Safari, Tauri macOS et iPhone
- [ ] Noter les voix qui les émettent
- [ ] **Point d'arrêt : présenter le résultat à Daniel si une plateforme impose l'estimation**

### C. Préparation du texte
- [x] Écrire les tests à partir du transcript exemple
- [x] Transcript : en-tête, horodatages, découpage, doublons
- [x] Listes : lignes, puces, paires mot / traduction
- [x] JSON : natif, vocabulaire, flashcards
- [x] Plafond de 200 et cas sans ponctuation

### D. Moteur
- [x] Créer `useWordSync` (événements, estimation, délai de sécurité)
- [x] Créer `useVisualShadowing` (cycle, répétitions, rythmes)
- [x] Gérer pause, précédent, suivant, réécoute, sortie
- [x] Ignorer les rappels tardifs ; tout arrêter au démontage
- [x] Pause en arrière-plan et maintien de l'écran allumé
- [x] Tests du moteur

### E. Interface
- [x] Ajouter le sélecteur « Classique / Visuel rapide » (Classique par défaut)
- [x] Écran de configuration : sources, aperçu, durée estimée, réglages
- [x] Lecteur : texte progressif, compte à rebours, progression, commandes
- [x] Écran de fin
- [x] Raccourcis clavier, thème sombre, petit écran, animations réduites
- [x] Conserver contenu et position pendant la navigation
- [x] Brancher « Sauvegarder cette source »

### F. Aide
- [x] Décrire le mode en FR et EN avec les libellés exacts
- [x] Régénérer `GUIDE_UTILISATEUR.md`

### G. Tests
- [x] Tests automatisés au vert
- [x] Vérification des types et build de production
- [ ] Matrice manuelle complète

### H. Validation et livraison
- [x] Démonstration avec le transcript exemple
- [x] **GO #1 de Daniel avant tout déploiement**
- [x] Passer la version à la valeur validée
- [x] `git add` fichier par fichier, sans secret ni `.env*`
- [ ] Commit, push, contrôle Vercel et mise à jour de la PWA
- [ ] **GO #2 de Daniel avant la release Tauri**
- [ ] `scripts/deploy-update.sh <version>` puis test de mise à jour depuis la 3.3.5

---

## 8. Décisions à valider

| # | Question | Proposition |
|---|---|---|
| V1 | Lecteur dans l'application plutôt qu'un fichier vidéo ? | **Validé** : lecteur dans l'application |
| V2 | Temps de réponse limité, avec 3 rythmes ? Faut-il aussi un rythme « Libre » (attendre un clic) ? | **Validé** : selon la phrase, 3 rythmes, sans « Libre » |
| V3 | Répétitions par phrase | **Validé** : 2 par défaut, réglable de 1 à 3 |
| V4 | Enregistrer la voix de l'utilisateur ? | **Validé** : non en version 1, décompte seul |
| V5 | Listes : lire les mots tels quels, ou faire créer des phrases par l'IA ? | **Validé** : tels quels |
| V6 | Source « Thème » dans ce mode ? | **Validé** : non en version 1 |
| V7 | Traduction affichée | **Validé** : seulement si la source la fournit |
| V8 | Plafond de phrases | **Validé** : 200 |
| V9 | Numéro de version | **Validé** : 3.4.0 |

**Hypothèses**
- Validé : il **y a** un temps limité pour répéter (voir V2).
- La vidéo n'a pas été visionnée : le déroulement est déduit de la description et du transcript. Validé par Daniel : les mots apparaissent un par un pendant la lecture (D7).

---

## 9. Dette technique observée (hors périmètre)

- `ShadowingLabTab.tsx` est très volumineux ; le nouveau mode est placé dans des fichiers séparés pour ne pas l'alourdir.
- `useShadowingMode` affiche un message d'erreur générique quand la génération échoue.
