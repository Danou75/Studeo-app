# 🎉 Changelog - Migration vers Studeo

## Version 3.3.2 - 21 Décembre 2026

### 🎙️ Coach de prononciation : erreurs IA explicites et import de contenus

Deux évolutions dans l'onglet **Prononciation** du Laboratoire de langues :

**Erreurs IA explicites**

- **Cause + conseil + action** : chaque échec de génération affiche désormais un message clair (clé API manquante ou refusée, quota atteint, modèle introuvable, service indisponible, hors ligne, serveur local injoignable, réponse vide/coupée/mal formée…) au lieu d'un simple « Erreur ».
- **Bannière persistante + toast** : bannière rouge en haut de l'écran d'accueil du coach (titre, cause, conseil) avec boutons **Réessayer**, **Ouvrir les Réglages** et, si une source est chargée, **Utiliser tel quel** ; un toast court reprend le titre.
- **Pré-vérifications** (avant tout appel) : hors ligne, clé API vide, modèle vide, URL locale vide — aucune requête n'est envoyée si l'un de ces contrôles échoue.
- **Fin des échecs silencieux** : réponse vide, sans JSON, tronquée, JSON invalide, structure inattendue ou contenu vide produisent leur propre message.
- **Détails techniques** repliables, avec masquage des secrets (clés API, jetons, `key=` dans les URL) et troncature à 300 caractères.

**Import de contenu**

- **Trois sources** : bloc « S'entraîner sur mes contenus » avec onglets **Fichier .md** (`.md`/`.txt`), **Transcript** (texte collé, horodatages ignorés) et **JSON** — même présentation que le Shadowing.
- **JSON natifs** (format coach ou session Shadowing) chargés directement, sans IA ; les JSON vocabulaire, flashcards ou inconnus passent par la génération IA.
- **Génération de 10 défis** depuis le contenu importé (texte source limité à 5 000 caractères par l'IA, avec avertissement de troncature), ou bouton **« Utiliser les phrases telles quelles »** sans IA (jusqu'à 50 phrases ; les phrases ignorées sont signalées).
- **Erreurs d'import explicites** (fichier vide, trop gros > 1 Mo, mauvais type, illisible, JSON invalide) dans la même bannière que les erreurs IA.
- La source importée est conservée après « Quitter » le temps de la session.
- La difficulté des défis devient optionnelle (pas de badge quand elle n'est pas fournie) ; dialogue natif sans rôle : alternance IA / utilisateur.
- Le message d'erreur IA est porté par une erreur dédiée (`AIRequestError`) qui expose fournisseur, statut HTTP et corps de réponse, sans changer le texte des appelants existants.

#### Fichiers créés :

- `services/aiErrorMessages.ts`
- `components/language-lab/sourceImportUtils.ts`
- `components/language-lab/hooks/usePronunciationSource.ts`
- `components/language-lab/PronunciationSourcePanel.tsx`
- `components/language-lab/CoachErrorBanner.tsx`
- `test/utils/aiErrorMessages.test.ts`
- `test/utils/sourceImportUtils.test.ts`
- `test/utils/pronunciationUtils.test.ts`
- `test/services/conversationService.test.ts`
- `test/hooks/usePronunciationCoach.test.ts`
- `test/components/CoachErrorBanner.test.tsx`
- `test/components/PronunciationSourcePanel.test.tsx`

#### Fichiers modifiés :

- `components/language-lab/hooks/usePronunciationCoach.ts`
- `components/language-lab/PronunciationCoachView.tsx`
- `components/language-lab/pronunciationUtils.ts`
- `components/ShadowingLabTab.tsx`
- `components/LanguageLabScreen.tsx`
- `services/conversationService.ts`

---

## Version 3.3.1 - 20 Décembre 2026

### 🎙️ Shadowing : lecture continue des enregistrements (« Tout écouter »)

Ajout d'un bouton **« Tout écouter »** sur les écrans de récapitulatif du mode Shadowing pour écouter tous les enregistrements d'une section à la suite, sans cliquer phrase par phrase :

- **Emplacements** : écran de transition après la phase 2 (Shadowing guidé) et écran de fin de session (sections Guidé et Aveugle), affiché dès qu'une section contient au moins 2 enregistrements.
- **Contrôles complets** : lecture séquentielle avec pause inter-clips de 400 ms, pause/reprise (y compris pendant la pause entre deux clips), arrêt explicite et compteur `position/total`.
- **Confort de suivi** : mise en surbrillance et auto-scroll doux vers la phrase en cours de lecture ; arrêt automatique si un lecteur individuel `<audio>` est lancé ou à la sortie de l'écran.
- **Fiabilité** : réutilisation d'une instance `Audio` unique pour compatibilité Safari / WKWebView (app macOS Tauri), saut automatique en cas de clip invalide et notification toast si la lecture est bloquée.

#### Fichiers créés :

- `components/language-lab/hooks/useSequentialAudioPlayer.ts`
- `components/language-lab/RecordingsPlayAllButton.tsx`
- `test/hooks/useSequentialAudioPlayer.test.ts`
- `test/components/RecordingsPlayAllButton.test.tsx`

#### Fichiers modifiés :

- `components/ShadowingLabTab.tsx`

---

## Version 1.0 - 11 Décembre 2024

### 🆕 Nouvelle Page d'Accueil

**Studeo : L'outil pour tout apprendre**

L'application a été rebrandée et dispose désormais d'une page d'accueil moderne qui reflète mieux toutes ses fonctionnalités.

#### Changements majeurs :

1. **Nouveau nom de l'application**

   - Ancien : "Multilingual Flashcard Quiz"
   - Nouveau : **"Studeo - L'outil pour tout apprendre"**

2. **Nouvelle page d'accueil (HomeScreen)**

   - Design moderne avec cartes interactives
   - Accès direct à toutes les fonctionnalités :
     - 📚 Quiz Multilingue
     - 🧠 Révision SRS
     - ✨ Générateur IA
     - 👨‍🏫 Salle des Profs
     - 📝 Conjugueur
     - 📊 Statistiques
   - Statistiques rapides visibles :
     - Série actuelle 🔥
     - Total de fiches 📚
     - Cartes à réviser 🧠 (avec badge animé)
   - Citation motivante
   - Design premium avec glassmorphism et animations

3. **Navigation améliorée**

   - Bouton "Accueil" ajouté dans SetupScreen
   - Tous les écrans retournent maintenant à la page d'accueil
   - Navigation plus intuitive et cohérente

4. **Métadonnées mises à jour**
   - `package.json` : nom changé en "studeo"
   - `index.html` : titre mis à jour
   - `tauri.conf.json` : productName et title mis à jour
   - Tous les fichiers de configuration reflètent le nouveau nom

#### Fichiers créés :

- `components/HomeScreen.tsx` - Nouvelle page d'accueil

#### Fichiers modifiés :

- `App.tsx` - Ajout du routage vers HomeScreen, import de useSRS
- `components/SetupScreen.tsx` - Ajout du bouton retour à l'accueil
- `package.json` - Nom de l'application
- `index.html` - Titre de la page
- `src-tauri/tauri.conf.json` - Configuration Tauri

#### Architecture de navigation :

```
HomeScreen (page d'accueil)
├── Quiz Multilingue → SetupScreen
├── Révision SRS → SetupScreen (mode SRS)
├── Générateur IA → AIGeneratorModal
├── Salle des Profs → TutorsRoomModal
├── Conjugueur → ConjugatorScreen
├── Statistiques → DashboardScreen
└── Paramètres → SettingsScreen
```

### 🎨 Design

- Thème cohérent avec les couleurs de l'application
- Animations au survol des cartes
- Badges de notification pour les cartes à réviser
- Responsive et adapté à tous les écrans
- Support du mode sombre

### 🚀 Prochaines étapes suggérées

- Créer un logo pour Studeo
- Ajouter des icônes personnalisées
- Améliorer les animations de transition entre les écrans
- Ajouter un tutoriel de première utilisation

---

**Note** : Toutes les fonctionnalités existantes ont été préservées. Seule la page d'accueil et la navigation ont été améliorées.
