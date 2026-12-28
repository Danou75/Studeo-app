# Guide utilisateur complet — Studeo v3.4.0

> *Généré automatiquement depuis `constants/help/fr.ts` — Mise à jour : 28/12/2026*

## Sommaire

- **0. Premiers pas**
  - [Installer Studeo (Mac, Web, iPhone)](#install-platforms)
  - [Compte et première clé IA](#account-first-key)
  - [Tour de l'accueil et personnalisation](#home-tour)
- **1. Paramètres**
  - [Général & Appareil](#device-updates)
  - [Configuration IA](#ai-configuration)
  - [Synchronisation Cloud](#cloud-sync)
  - [Sauvegarde & Restauration](#backup-restore)
- **2. IA & Tuteurs**
  - [Salle des Profs](#tutors-room)
  - [Mon tuteur personnel (Chat)](#personal-chat)
  - [Générateur IA](#ai-generator)
- **3. Labs d'Apprentissage**
  - [Labo de Langues : en-tête, voix et brouillons](#language-lab-overview)
  - [Discussion, Conversation et Scénarios](#lab-chat-conv-scenarios)
  - [Mode Étude](#lab-study)
  - [Coach de prononciation](#lab-pronunciation)
  - [Labo Vocabulaire](#lab-vocabulary)
  - [Labo Shadowing](#lab-shadowing)
  - [Labo Vidéo](#video-lab)
- **4. Bibliothèque & Révision**
  - [Mes Leçons & Programmes (et sources réutilisables)](#curriculum-sources)
  - [Bibliothèque des Quiz](#library)
  - [Révision Assistée (SRS)](#srs-review)
  - [Révision globale & erreurs](#global-review)
- **5. Entraînements**
  - [Quiz Multilingue et résultats](#quiz-multilingual)
  - [Exercices interactifs](#exercises)
  - [Conjugueur & Traducteur](#conjugator-translator)
  - [Défis dessin, musique, échecs et code](#interactive-challenges)
- **6. Carte du Savoir & Statistiques**
  - [Carte du Savoir](#knowledge-map)
  - [Statistiques & Tableau de bord](#stats-dashboard)

---

## 0. Premiers pas

Installation, compte cloud, première clé IA, interface et personnalisation.

<a id="install-platforms"></a>

### Installer Studeo (Mac, Web, iPhone)

**À quoi ça sert** : Utiliser Studeo sur l'appareil qui vous convient le mieux avec le même compte et la même interface.

**Y accéder** : Version Web via l'URL hébergée, version Mac via le fichier d'installation Studeo (application Tauri), et sur iPhone via Safari.

**Pas à pas**

1. Sur Mac : installez et ouvrez Studeo. Les mises à jour sont vérifiées depuis Paramètres > Général & Appareil.
2. Sur Web : ouvrez l'application dans un navigateur récent (Chrome, Safari, Edge ou Firefox).
3. Sur iPhone : ouvrez Studeo dans Safari, touchez Partager puis « Sur l'écran d'accueil » pour l'utiliser comme une application.

**Différences Mac / Web / iPhone**

- **Mac (Tauri)** : Application autonome avec mises à jour intégrées (Télécharger et installer) et dialogues natifs de sauvegarde.
- **Web (navigateur)** : Accessible sans installation. La détection de nouvelle version lit le fichier version.json.
- **iPhone (PWA)** : À installer via Safari (« Sur l'écran d'accueil »). Si iOS recharge la PWA après un passage en arrière-plan, les brouillons non sauvegardés du Laboratoire sont perdus.

<a id="account-first-key"></a>

### Compte et première clé IA

*Route : `/settings`*

**À quoi ça sert** : Activer la synchronisation cloud entre vos appareils et connecter un fournisseur IA (modèle BYOK : vous utilisez votre propre clé).

**Y accéder** : Barre en haut à droite de l'accueil : bouton Compte (icône nuage quand déconnecté, icône utilisateur quand connecté) et bouton Paramètres (icône engrenage).

**Pas à pas**

1. Optionnel mais recommandé : cliquez sur le bouton Compte en haut à droite, puis créez un compte ou connectez-vous avec email et mot de passe.
2. Cliquez sur l'icône engrenage (Paramètres) dans la barre en haut à droite de l'accueil.
3. Dans la carte Configuration IA, choisissez un fournisseur (Gemini, OpenAI, Claude, Mistral, OpenRouter ou Local).
4. Saisissez votre clé API (ou votre URL locale pour Ollama / LM Studio) puis choisissez un modèle.

**Options**

- **Se souvenir de moi (connexion rapide)** : Mémorise votre adresse email dans la fenêtre de connexion.
- **Fournisseur gratuit / local** : OpenRouter propose un filtre « Gratuits », et le mode Local fonctionne avec Ollama ou LM Studio sans clé API.

**Problèmes fréquents**

- **Aucune génération IA ne fonctionne.** Vérifiez dans Paramètres > Configuration IA que la clé correspond bien au fournisseur actif et qu'un modèle est sélectionné.
- **Mes clés API apparaissent-elles dans le Cloud ?** Non, la synchronisation cloud ne transfère jamais vos clés API. En revanche, l'export JSON manuel sauvegarde tout le stockage local, y compris vos clés : conservez ce fichier en lieu sûr.

<a id="home-tour"></a>

### Tour de l'accueil et personnalisation

*Route : `/`*

**À quoi ça sert** : Retrouver tous les modules de Studeo et adapter l'interface (langue, thème visuel, mode clair/sombre) en un clic.

**Y accéder** : Écran d'accueil (route /). La barre de contrôle se trouve en haut à droite sur ordinateur et centrée sous le logo sur mobile.

**Pas à pas**

1. Suivez votre série de jours consécutifs grâce au badge flamme affiché dans la barre supérieure.
2. Basculez la langue de l’interface entre FR et EN avec le sélecteur dédié.
3. Cliquez sur le bouton emoji de thème pour parcourir les 13 thèmes visuels, ou utilisez le bouton lune/soleil pour alterner entre mode clair et mode sombre.
4. Ouvrez le Centre d'aide avec le bouton « ? » (désormais accessible aussi sur mobile) et les Paramètres avec l'icône engrenage.
5. Parcourez les 5 sections : IA & Tuteurs, Labs d’Apprentissage, Bibliothèque & Révision, Entraînements, Carte du Savoir & Statistiques.

**Raccourcis**

| Touche | Action |
|---|---|
| `Cmd/Ctrl + ← / →` | Changer de thème visuel |
| `Échap` | Fermer le Centre d'aide |

---

## 1. Paramètres

Appareil, mise à jour, fournisseurs IA, synchronisation cloud et sauvegardes JSON.

<a id="device-updates"></a>

### Général & Appareil

*Route : `/settings`*

**À quoi ça sert** : Identifier cet appareil lors des synchronisations cloud, consulter la version installée et rechercher les mises à jour.

**Y accéder** : Accueil > icône engrenage (Paramètres) > carte Général & Appareil.

**Pas à pas**

1. Renseignez le champ « Nom de l'appareil » (ex. MacBook Air, iPhone) ou choisissez un nom dans la liste proposée.
2. Consultez la « Version installée » et cliquez sur « Vérifier les mises à jour » pour comparer avec la dernière version disponible.
3. En cas d'affichage bloqué ou après une mise à jour web, cliquez sur « Forcer la mise à jour / Actualiser ».

**Différences Mac / Web / iPhone**

- **Mac (Tauri)** : Le bouton « Télécharger et installer » installe directement la nouvelle version Tauri.
- **Web (navigateur)** : Actualiser la page charge la dernière version publiée.
- **iPhone (PWA)** : Si une ancienne version reste en cache, utilisez « Forcer la mise à jour / Actualiser ».

<a id="ai-configuration"></a>

### Configuration IA

*Route : `/settings`*

**À quoi ça sert** : Configurer le fournisseur IA actif, sa clé API, son modèle et éventuellement une URL locale.

**Y accéder** : Paramètres > carte Configuration IA.

**Pas à pas**

1. Cliquez sur le fournisseur souhaité : Gemini (Google), OpenAI (GPT-4), Claude (Anthropic), Mistral (Mistral AI), OpenRouter (Multi-LLM) ou Local (Ollama/LM).
2. Pour un fournisseur cloud, collez votre clé API dans « Clé API … » (utilisez l'icône œil pour vérifier la saisie).
3. Pour OpenRouter, utilisez la barre de recherche ou le filtre « Gratuits » après avoir actualisé la liste des modèles.
4. Pour Local, saisissez « URL API Locale » (raccourcis Ollama :11434 et LM Studio :1234) et le nom du modèle (ex. llama3, qwen2.5).
5. Cliquez sur « Actualiser la liste » pour interroger les modèles disponibles chez le fournisseur.

**Options**

- **Gemini** : Google AI — liste par défaut : gemini-2.5-flash, gemini-1.5-flash, gemini-1.5-pro.
- **OpenAI** : Modèles GPT — liste par défaut : gpt-4o, gpt-4-turbo, gpt-3.5-turbo.
- **Claude** : Anthropic — modèles Claude 3.5 Sonnet, Opus et Haiku.
- **Mistral** : Mistral AI — mistral-large-latest, medium, small et open-mixtral-8x22b.
- **OpenRouter** : Accès multi-LLM avec recherche et filtre des modèles gratuits.
- **Local** : Ollama ou LM Studio sans clé API.

**Problèmes fréquents**

- **La liste des modèles Claude ne change pas au clic sur Actualiser.** L'API Anthropic ne fournit pas ici de rafraîchissement distant automatique ; les modèles Claude prédéfinis restent sélectionnables.
- **Gemini revient sur gemini-2.5-flash après actualisation.** L'actualisation sélectionne automatiquement gemini-2.5-flash lorsqu'il est disponible. Resélectionnez votre modèle ensuite si besoin.

<a id="cloud-sync"></a>

### Synchronisation Cloud

*Route : `/settings`*

**À quoi ça sert** : Sauvegarder et retrouver vos listes, leçons, programmes, sessions et statistiques de quiz entre vos appareils.

**Y accéder** : Paramètres > carte Synchronisation Cloud (ou bouton nuage en haut à droite quand connecté).

**Pas à pas**

1. Connectez-vous via le bouton « Se connecter » si vous ne l’êtes pas encore.
2. Cliquez sur « Envoyer vers le Cloud » pour pousser manuellement vos données locales vers le serveur.
3. Cliquez sur « Récupérer du Cloud » pour récupérer la version du serveur (une confirmation est demandée car les cartes, programmes et chats locaux sont remplacés).

**Options**

- **Ce qui est synchronisé** : Thème, gamification, historique de quiz, erreurs persistantes, tuteurs invités, listes de flashcards, programmes, leçons, chats, sources sauvegardées, sessions shadowing, listes de vocabulaire et causeries.
- **Ce qui reste local** : Clés API, fournisseur et modèle IA, langue d'interface (FR/EN) et brouillons temporaires du Laboratoire de langues.

**Problèmes fréquents**

- **Différence entre les deux boutons de récupération cloud.** Dans la fenêtre Compte, « Forcer la récupération Cloud » fusionne les données (et ne fait rien si vous êtes déconnecté). Dans Paramètres, « Récupérer du Cloud » remplace le profil, les cartes, les programmes et les chats locaux (les leçons, sources, sessions shadowing, listes de vocabulaire et causeries sont toujours fusionnés).

<a id="backup-restore"></a>

### Sauvegarde & Restauration

*Route : `/settings`*

**À quoi ça sert** : Créer un fichier de secours JSON complet sur votre appareil et le restaurer plus tard.

**Y accéder** : Paramètres > carte Sauvegarde & Restauration.

**Pas à pas**

1. Cliquez sur « Exporter mes données » pour générer un fichier studeo_backup_AAAA-MM-JJ.json.
2. Pour restaurer, cliquez sur « Restaurer une sauvegarde », confirmez l’avertissement puis sélectionnez votre fichier .json.
3. L’application efface les brouillons temporaires, remplace les données locales puis redémarre automatiquement après 2 secondes.

**Problèmes fréquents**

- **La restauration remplace-t-elle tout ?** Oui : Restaurer une sauvegarde efface le stockage local avant de réimporter le fichier. Faites un export préalable en cas de doute.
- **Le fichier JSON contient-il mes clés API ?** Oui, l’export manuel enregistre l’intégralité du stockage local en clair, clés API incluses. Ne partagez jamais ce fichier.

---

## 2. IA & Tuteurs

Salle des Profs, discussion libre avec votre tuteur et Générateur IA.

<a id="tutors-room"></a>

### Salle des Profs

*Route : `/tutors`*

**À quoi ça sert** : Choisir un professeur spécialisé (langues, sciences, arts, code, échecs, musique) ou créer un tuteur personnalisé.

**Y accéder** : Accueil > IA & Tuteurs > Salle des Profs.

**Pas à pas**

1. Parcourez les professeurs disponibles par catégorie.
2. Sélectionnez un professeur pour démarrer une discussion, un programme ou accéder à ses modes dédiés.
3. Pour les 4 tuteurs interactifs (Maître Léonard, Prof Mélodia, GM Kaspar, Prof Turing), utilisez les boutons Défi / Défi Code et Tuto directement sur leur carte.
4. Vous pouvez aussi créer des tuteurs invités qui sont mémorisés localement et synchronisés avec le cloud.

<a id="personal-chat"></a>

### Mon tuteur personnel (Chat)

*Route : `/chat`*

**À quoi ça sert** : Poser des questions libres, demander des explications sur mesure ou approfondir un sujet avec le tuteur actif.

**Y accéder** : Accueil > IA & Tuteurs > Mon tuteur personnel.

**Pas à pas**

1. Vérifiez le tuteur actif dans l’en-tête.
2. Saisissez votre question et envoyez le message.
3. Vos échanges sont conservés dans votre historique de sessions et synchronisés si vous êtes connecté.

<a id="ai-generator"></a>

### Générateur IA

*Route : `/ai-generator`*

**À quoi ça sert** : Transformer un sujet, un texte, un fichier ou une transcription YouTube en quiz de flashcards, leçon structurée ou programme d’étude.

**Y accéder** : Accueil > IA & Tuteurs > Générateur IA.

**Pas à pas**

1. Choisissez le type de génération (quiz, quiz mixte, leçon ou programme).
2. Indiquez le sujet ou fournissez un contexte (texte, fichier ou vidéo).
3. Sélectionnez les langues source/cible, le nombre de cartes et le niveau si applicable.
4. Lancez la génération : les cartes s’ajoutent dans votre bibliothèque, les leçons et programmes dans Mes Leçons & Programmes.

---

## 3. Labs d'Apprentissage

Laboratoire de langues (7 onglets) et Labo Vidéo YouTube.

<a id="language-lab-overview"></a>

### Labo de Langues : en-tête, voix et brouillons

*Route : `/language-lab`*

**À quoi ça sert** : Regrouper tous les outils de pratique orale et écrite avec le professeur de langue choisi.

**Y accéder** : Accueil > Labs d’Apprentissage > Labo de Langues (sélection du tuteur puis ouverture du labo).

**Pas à pas**

1. Utilisez les 7 onglets en haut : Discussion, Conversation, Scénarios, Étude, Prononciation, Vocab et Shadowing.
2. Cliquez sur le bouton « Voix du professeur » (icône haut-parleur) pour choisir la voix de synthèse vocale de la langue active. La liste s’affiche entièrement au-dessus de l’écran.
3. Pendant un exercice actif, l’en-tête se replie automatiquement pour libérer de l’espace ; utilisez le petit bouton central pour le réafficher.
4. Vous pouvez aller dans les Paramètres (icône engrenage) et revenir : votre onglet, votre langue, vos saisies et l’exercice en cours sont conservés en mémoire.

**Différences Mac / Web / iPhone**

- **Mac (Tauri)** : Utilise les voix système macOS. Toutes les voix disponibles s’affichent dans le panneau flottant.
- **Web (navigateur)** : Les voix dépendent du navigateur et du système.
- **iPhone (PWA)** : Si iOS recharge la PWA en arrière-plan, les brouillons en mémoire (non sauvegardés dans Mes Leçons) sont perdus.

<a id="lab-chat-conv-scenarios"></a>

### Discussion, Conversation et Scénarios

*Route : `/language-lab`*

**À quoi ça sert** : Discuter librement avec le professeur, mener une conversation guidée avec bilan, ou jouer des mises en situation.

**Y accéder** : Labo de Langues > onglets Discussion, Conversation ou Scénarios.

**Pas à pas**

1. En Discussion, parlez au micro ou écrivez votre message, puis épinglez les mots utiles de la réponse du professeur vers vos flashcards.
2. En Conversation, choisissez un thème, échangez à l’oral ou à l’écrit, puis consultez le bilan que vous pouvez sauvegarder dans Mes Leçons.
3. En Scénarios, sélectionnez une situation de la vie courante pour pratiquer un jeu de rôle interactif.

**Problèmes fréquents**

- **Mes messages de Discussion disparaissent si je recharge la page.** La conservation des brouillons fonctionne pendant la navigation dans l’application (ex. aller-retour vers Paramètres), pas après un rechargement complet.

<a id="lab-study"></a>

### Mode Étude

*Route : `/language-lab`*

**À quoi ça sert** : Travailler un enregistrement audio personnel avec vitesse réglable, enregistreur vocal de répétition et extraction de vocabulaire par IA.

**Y accéder** : Labo de Langues > onglet Étude.

**Pas à pas**

1. Importez un fichier audio depuis votre appareil.
2. Ajustez la vitesse de lecture (x0.5, x0.75, x1, x1.25).
3. Utilisez le micro intégré pour vous enregistrer et vous réécouter.
4. Collez le script dans l’éditeur et cliquez sur l’analyse IA pour créer automatiquement une liste de flashcards.

**Problèmes fréquents**

- **Que devient l'audio si je vais dans les Paramètres ?** Le fichier audio, le script, la vitesse et votre enregistrement sont conservés pendant la navigation. Si vous quittez pendant un enregistrement, le micro s’arrête proprement.

<a id="lab-pronunciation"></a>

### Coach de prononciation

*Route : `/language-lab`*

**À quoi ça sert** : S’entraîner à voix haute avec score de similarité, défis progressifs, dialogue A/B avec voix distinctes et import de contenus personnels.

**Y accéder** : Labo de Langues > onglet Prononciation.

**Pas à pas**

1. Choisissez « Défis aléatoires », « Dialogue (Roleplay) » ou « S’entraîner sur mes contenus ».
2. Configurez le nombre de défis, la difficulté, ou pour un dialogue le nombre d’échanges, votre rôle (A ou B), le niveau et la voix du personnage B.
3. Dans « S’entraîner sur mes contenus », importez un fichier .md/.txt, collez un transcript (les horodatages sont nettoyés) ou chargez un JSON (coach natif, Shadowing natif, vocabulaire, flashcards).
4. Activez le Mode Auto pour enchaîner lecture modèle, écoute micro et passage à la phrase suivante.
5. À la fin, consultez le bilan et relancez uniquement les phrases les plus faibles.

**Raccourcis**

| Touche | Action |
|---|---|
| `D` | Accueil : Défis aléatoires |
| `O` | Accueil : Dialogue (Roleplay) |
| `C` | Accueil : S’entraîner sur mes contenus |
| `A` | Accueil : Activer / désactiver lecture auto |
| `Espace` | Exercice : Micro (démarrer / arrêter) |
| `L` | Exercice : Lire la phrase modèle |
| `Entrée / →` | Exercice : Suivant / Continuer |
| `R` | Exercice : Réessayer / Bilan : Répéter les plus faibles |
| `P` | Exercice : Passer / Pause décompte |
| `N` | Bilan : Recommencer tout |
| `Échap` | Fermer / Quitter / Terminer |
| `?` | Afficher l’aide des raccourcis |

**Différences Mac / Web / iPhone**

- **Mac (Tauri)** : Raccourcis clavier actifs. Sur Safari/macOS, la capture utilise un enregistrement compatible Apple.
- **Web (navigateur)** : Les raccourcis clavier sont actifs sur ordinateur et masqués sur écran tactile.
- **iPhone (PWA)** : La reconnaissance vocale utilise un enregistrement audio de secours sur iOS PWA.

<a id="lab-vocabulary"></a>

### Labo Vocabulaire

*Route : `/language-lab`*

**À quoi ça sert** : Générer une fiche thématique complète (mots, expressions, exercices interactifs et thèmes connexes) avec assistant IA intégré.

**Y accéder** : Labo de Langues > onglet Vocab.

**Pas à pas**

1. Choisissez la difficulté (débutant, intermédiaire, avancé) et un thème prédéfini ou personnalisé.
2. Cliquez sur « Générer le vocabulaire ».
3. Naviguez entre les onglets Mots, Expressions, Exercices (QCM, texte à trous, traduction, association) et Plus.
4. Utilisez le bouton Chat pour poser des questions à l’IA sur la liste, puis Sauv. pour l’archiver dans Mes Leçons ou Cards pour l’envoyer en quiz.

<a id="lab-shadowing"></a>

### Labo Shadowing

*Route : `/language-lab`*

**À quoi ça sert** : Travailler la prosodie, le rythme et l’intonation en mode Classique (3 phases progressives : Écoute active, Shadowing guidé ×2, Shadowing aveugle) ou en mode Visuel rapide (lecture mot à mot synchronisée et répétition automatique).

**Y accéder** : Labo de Langues > onglet Shadowing.

**Pas à pas**

1. Choisissez la durée (mode Classique : 10, 15 ou 20 min), le niveau et votre source : Thème (ou liste collée sur plusieurs lignes), Fichier .md / .txt, Transcript ou JSON.
2. Lancez ensuite le mode souhaité : « Classique (N min) » (avec enregistrement automatique en phases Guidé et Aveugle) ou « Visuel rapide ».
3. En mode Visuel rapide : vérifiez l’aperçu des phrases (générées par l’IA pour un thème, ou lues telles quelles pour un transcript, une liste, un fichier ou un JSON), ajustez les phrases (« Commencer ici », « Arrêter ici » ou case par case), réglez le temps de réponse (« Calme », « Normal », « Rapide »), les répétitions (×1 à ×3) et le débit de la voix (« Lent », « Normal », « Rapide »), puis cliquez sur « Démarrer ».
4. Pendant la lecture automatique (« Écoutez » puis « À vous »), utilisez Espace (pause), ← / → (précédent / suivant), R (réécouter) ou Échap (quitter vers les réglages). « ← Changer de source » ou « Nouveau contenu » ramènent à l’écran principal.
5. Vous pouvez aussi cliquer sur « Sauvegarder cette source » sur l’écran principal pour la réutiliser depuis Mes Leçons.

**Problèmes fréquents**

- **Je reviens des Paramètres pendant une session Shadowing.** La session, la phrase en cours, la phase et le temps écoulé sont conservés. Par sécurité, le chronomètre est mis en pause et le micro/audio sont arrêtés.

<a id="video-lab"></a>

### Labo Vidéo

*Route : `/video-lab`*

**À quoi ça sert** : Analyser une vidéo YouTube à partir de son lien pour obtenir un résumé détaillé, des flashcards ou une leçon complète.

**Y accéder** : Accueil > Labs d’Apprentissage > Labo Vidéo.

**Pas à pas**

1. Collez une URL YouTube (youtube.com ou youtu.be).
2. Lancez l’analyse : Studeo tente d’extraire la transcription (ou se replie sur les métadonnées).
3. Si la transcription est indisponible, vous pouvez la coller manuellement dans la fenêtre dédiée.
4. Générez ensuite un résumé, un jeu de flashcards ou une leçon sauvegardée.

---

## 4. Bibliothèque & Révision

Parcours, leçons, sources réutilisables, jeux de flashcards et répétition espacée (SRS).

<a id="curriculum-sources"></a>

### Mes Leçons & Programmes (et sources réutilisables)

*Route : `/curriculum`*

**À quoi ça sert** : Centraliser tous vos contenus sauvegardés : programmes structurés, leçons, causeries, listes de vocabulaire, sessions shadowing et sources réutilisables.

**Y accéder** : Accueil > Bibliothèque & Révision > Mes Leçons & Programmes.

**Pas à pas**

1. Filtrez par onglet : Programmes, Leçons, Causeries, Vocabulaire, Shadowing ou Sources.
2. Ouvrez un programme pour accéder à ses modules, générer un contenu ou lancer un quiz/défi (un bouton Défi apparaît pour les programmes de Maître Léonard).
3. Dans l’onglet Sources, réouvrez un fichier .md, un transcript ou un JSON directement dans le Coach de prononciation ou le Labo Shadowing.
4. Renommez ou supprimez vos éléments à tout moment.

<a id="library"></a>

### Bibliothèque des Quiz

*Route : `/library`*

**À quoi ça sert** : Gérer vos jeux de flashcards, importer des listes externes, parcourir les collections intégrées ou en générer de nouvelles par IA.

**Y accéder** : Accueil > Bibliothèque & Révision > Bibliothèque des Quiz.

**Pas à pas**

1. Créez ou générez un nouveau jeu, ou importez un fichier de cartes (JSON, format front/back, export Quizlet).
2. Filtrez par recherche ou par tuteur, puis basculez entre vue grille et vue liste.
3. Renommez, dupliquez, prévisualisez ou supprimez vos listes avant de lancer un quiz.

<a id="srs-review"></a>

### Révision Assistée (SRS)

*Route : `/srs`*

**À quoi ça sert** : Revoir vos fiches au moment optimal selon votre mémorisation grâce au calcul d’intervalles espacés.

**Y accéder** : Accueil > Bibliothèque & Révision > Révision Assistée (le badge indique le nombre de cartes dues).

**Pas à pas**

1. Ouvrez Révision Assistée depuis l’accueil.
2. Consultez le récapitulatif des cartes dues (Nouvelles, En cours, Maîtrisées).
3. Lancez la session de révision : chaque évaluation ajuste automatiquement la prochaine date de passage.

<a id="global-review"></a>

### Révision globale & erreurs

*Route : `/review`*

**À quoi ça sert** : Consulter en tableau l’ensemble des fiches d’une liste ou uniquement les erreurs d’une session de quiz.

**Y accéder** : Depuis la configuration du Quiz (Voir la liste) ou à la fin d’un quiz (Revoir mes erreurs).

**Pas à pas**

1. Parcourez le tableau des questions, réponses et types de cartes.
2. Sur l’écran des erreurs, relancez un quiz ciblé uniquement sur les cartes ratées.

---

## 5. Entraînements

Quiz multilingue, exercices, conjugueur/traducteur et défis interactifs (dessin, musique, échecs, code).

<a id="quiz-multilingual"></a>

### Quiz Multilingue et résultats

*Route : `/setup`*

**À quoi ça sert** : Tester vos connaissances dans la paire de langues choisie avec plusieurs formats de questions et modes de jeu.

**Y accéder** : Accueil > Entraînements > Quiz Multilingue.

**Pas à pas**

1. Sélectionnez la liste de fiches active et la paire de langues (question → réponse).
2. Choisissez le mode : classique, QCM, dictée, texte à trous ou mixte, ainsi que le nombre de fiches et le mélange.
3. Réglez la lecture audio automatique et le mode de jeu (normal, survie, etc.).
4. À la fin, consultez votre score, vos erreurs et enregistrez votre progression dans les statistiques.

<a id="exercises"></a>

### Exercices interactifs

*Route : `/exercises`*

**À quoi ça sert** : Mettre en pratique une leçon ou un quiz avec des exercices générés à la demande.

**Y accéder** : Depuis une leçon ou après un quiz via les boutons d’exercices bonus / interactifs.

**Pas à pas**

1. Lancez les exercices depuis la leçon ou le récapitulatif.
2. Répondez aux consignes affichées pour valider la séance.

<a id="conjugator-translator"></a>

### Conjugueur & Traducteur

*Route : `/conjugator`*

**À quoi ça sert** : Conjuguer un verbe, traduire une expression, conserver une bibliothèque locale et exporter ou convertir en flashcards.

**Y accéder** : Accueil > Entraînements > Conjugueur & Traducteur.

**Pas à pas**

1. Choisissez l’onglet Conjugaison, Traduction ou Bibliothèque.
2. Sélectionnez la langue, saisissez un verbe ou un texte et lancez la recherche.
3. Sélectionnez les formes souhaitées pour créer des flashcards ou ouvrir le mode Répétiteur sur un temps.
4. Exportez en Markdown (.md) ou Document (.doc), ou choisissez la voix dans l’en-tête.

<a id="interactive-challenges"></a>

### Défis dessin, musique, échecs et code

*Route : `/tutors`*

**À quoi ça sert** : Pratiquer des disciplines non linguistiques grâce à 4 espaces interactifs dédiés et leurs tutoriels.

**Y accéder** : Accueil > IA & Tuteurs > Salle des Profs > carte du professeur correspondant.

**Pas à pas**

1. Dessin (/drawing-challenge) : cliquez sur Défi sur la carte de Maître Léonard (ou depuis un programme de Léonard dans Mes Leçons & Programmes).
2. Musique (/music-challenge) : cliquez sur Défi sur la carte de Prof Mélodia.
3. Échecs (/chess-challenge) : cliquez sur Défi sur la carte de GM Kaspar.
4. Code (/coding-challenge) : cliquez sur Défi Code sur la carte de Prof Turing.
5. Tutoriels (/drawing-tutorial) : cliquez sur Tuto sur la carte de l’un de ces 4 professeurs.

---

## 6. Carte du Savoir & Statistiques

Carte interactive du réseau de fiches, indicateurs clés, radar et mur des difficultés.

<a id="knowledge-map"></a>

### Carte du Savoir

*Route : `/knowledge-map`*

**À quoi ça sert** : Visualiser votre réseau de connaissances construit à partir de vos jeux de flashcards et de leur maîtrise.

**Y accéder** : Accueil > Carte du Savoir & Statistiques > Carte du Savoir.

**Pas à pas**

1. Glissez sur la carte pour vous déplacer et utilisez la molette pour zoomer ou dézoomer.
2. Cliquez sur un nœud pour consulter le détail associé.
3. Le bouton de réinitialisation en haut à droite remet la progression à zéro (avec confirmation).

<a id="stats-dashboard"></a>

### Statistiques & Tableau de bord

*Route : `/dashboard`*

**À quoi ça sert** : Suivre votre régularité, votre précision, votre temps d’étude et vos cartes les plus difficiles.

**Y accéder** : Accueil > Carte du Savoir & Statistiques > Statistiques.

**Pas à pas**

1. Consultez les 4 indicateurs en haut : série en cours, quiz complétés, temps d’étude et précision moyenne.
2. Analysez votre régularité dans la carte d’activité (heatmap).
3. Utilisez le Mur des Difficultés (Nemesis Wall) pour lancer un quiz survie ciblé sur vos erreurs récurrentes.
4. Consultez le radar de compétences par langue et vos derniers succès débloqués.

**Options**

- **Origine des données** : Calculées à partir de votre historique de quiz et de vos données de gamification stockés localement et synchronisés via le profil Cloud.
