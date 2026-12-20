# 🎉 Changelog - Migration vers Studeo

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
