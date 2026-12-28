import type { HelpGuideData } from './types';

export const HELP_GUIDE_FR: HelpGuideData = {
    version: '3.3.5',
    updatedAt: '24/12/2026',
    ui: {
        title: "Centre d'aide Studeo",
        subtitle: 'Guides pratiques, fiches par module et dépannage',
        searchPlaceholder: 'Rechercher une fonction, un bouton, un raccourci…',
        noResults: 'Aucun résultat ne correspond à votre recherche.',
        clearSearch: 'Effacer',
        backToModules: 'Tous les modules',
        backToModule: 'Retour au module',
        backToHelp: "Retour au centre d'aide",
        openFullGuide: 'Guide complet',
        fullGuideTitle: 'Guide utilisateur complet',
        fullGuideSubtitle: 'Tous les modules en lecture continue',
        tocTitle: 'Sommaire',
        close: 'Fermer',
        modulesCount: '{count} modules',
        subModulesCount: '{count} fiches',
        resultsCount: '{count} résultat(s)',
        sections: {
            purpose: 'À quoi ça sert',
            access: 'Y accéder',
            steps: 'Pas à pas',
            options: 'Options',
            shortcuts: 'Raccourcis',
            troubleshooting: 'Problèmes fréquents',
            platforms: 'Différences Mac / Web / iPhone',
        },
        platforms: {
            mac: 'Mac (Tauri)',
            web: 'Web (navigateur)',
            iphone: 'iPhone (PWA)',
        },
        tipTitle: 'Astuce',
        tipContent:
            "Dans le Laboratoire de langues, vos saisies et exercices en cours sont conservés lorsque vous passez par les Paramètres pour ajuster votre fournisseur IA ou votre modèle.",
    },
    modules: [
        {
            id: 'getting-started',
            title: '0. Premiers pas',
            icon: 'fa-rocket',
            color: 'text-indigo-500',
            summary: 'Installation, compte cloud, première clé IA, interface et personnalisation.',
            subModules: [
                {
                    id: 'install-platforms',
                    title: 'Installer Studeo (Mac, Web, iPhone)',
                    keywords: ['installation', 'tauri', 'mac', 'web', 'pwa', 'iphone', 'safari', 'mise à jour'],
                    purpose:
                        "Utiliser Studeo sur l'appareil qui vous convient le mieux avec le même compte et la même interface.",
                    access:
                        "Version Web via l'URL hébergée, version Mac via le fichier d'installation Studeo (application Tauri), et sur iPhone via Safari.",
                    steps: [
                        'Sur Mac : installez et ouvrez Studeo. Les mises à jour sont vérifiées depuis Paramètres > Général & Appareil.',
                        "Sur Web : ouvrez l'application dans un navigateur récent (Chrome, Safari, Edge ou Firefox).",
                        "Sur iPhone : ouvrez Studeo dans Safari, touchez Partager puis « Sur l'écran d'accueil » pour l'utiliser comme une application.",
                    ],
                    platforms: {
                        mac: 'Application autonome avec mises à jour intégrées (Télécharger et installer) et dialogues natifs de sauvegarde.',
                        web: 'Accessible sans installation. La détection de nouvelle version lit le fichier version.json.',
                        iphone: "À installer via Safari (« Sur l'écran d'accueil »). Si iOS recharge la PWA après un passage en arrière-plan, les brouillons non sauvegardés du Laboratoire sont perdus.",
                    },
                },
                {
                    id: 'account-first-key',
                    title: 'Compte et première clé IA',
                    route: '/settings',
                    keywords: ['compte', 'connexion', 'inscription', 'clé api', 'byok', 'gemini', 'openai', 'openrouter'],
                    purpose:
                        'Activer la synchronisation cloud entre vos appareils et connecter un fournisseur IA (modèle BYOK : vous utilisez votre propre clé).',
                    access:
                        "Barre en haut à droite de l'accueil : bouton Compte (icône nuage quand déconnecté, icône utilisateur quand connecté) et bouton Paramètres (icône engrenage).",
                    steps: [
                        "Optionnel mais recommandé : cliquez sur le bouton Compte en haut à droite, puis créez un compte ou connectez-vous avec email et mot de passe.",
                        "Cliquez sur l'icône engrenage (Paramètres) dans la barre en haut à droite de l'accueil.",
                        'Dans la carte Configuration IA, choisissez un fournisseur (Gemini, OpenAI, Claude, Mistral, OpenRouter ou Local).',
                        'Saisissez votre clé API (ou votre URL locale pour Ollama / LM Studio) puis choisissez un modèle.',
                    ],
                    options: [
                        {
                            name: 'Se souvenir de moi (connexion rapide)',
                            description: "Mémorise votre adresse email dans la fenêtre de connexion.",
                        },
                        {
                            name: 'Fournisseur gratuit / local',
                            description:
                                'OpenRouter propose un filtre « Gratuits », et le mode Local fonctionne avec Ollama ou LM Studio sans clé API.',
                        },
                    ],
                    troubleshooting: [
                        {
                            problem: 'Aucune génération IA ne fonctionne.',
                            solution:
                                "Vérifiez dans Paramètres > Configuration IA que la clé correspond bien au fournisseur actif et qu'un modèle est sélectionné.",
                        },
                        {
                            problem: 'Mes clés API apparaissent-elles dans le Cloud ?',
                            solution:
                                "Non, la synchronisation cloud ne transfère jamais vos clés API. En revanche, l'export JSON manuel sauvegarde tout le stockage local, y compris vos clés : conservez ce fichier en lieu sûr.",
                        },
                    ],
                },
                {
                    id: 'home-tour',
                    title: "Tour de l'accueil et personnalisation",
                    route: '/',
                    keywords: ['accueil', 'série', 'streak', 'langue', 'fr', 'en', 'thème', 'sombre', 'clair', 'aide'],
                    purpose:
                        "Retrouver tous les modules de Studeo et adapter l'interface (langue, thème visuel, mode clair/sombre) en un clic.",
                    access: "Écran d'accueil (route /). La barre de contrôle se trouve en haut à droite sur ordinateur et centrée sous le logo sur mobile.",
                    steps: [
                        "Suivez votre série de jours consécutifs grâce au badge flamme affiché dans la barre supérieure.",
                        'Basculez la langue de l’interface entre FR et EN avec le sélecteur dédié.',
                        'Cliquez sur le bouton emoji de thème pour parcourir les 13 thèmes visuels, ou utilisez le bouton lune/soleil pour alterner entre mode clair et mode sombre.',
                        "Ouvrez le Centre d'aide avec le bouton « ? » (désormais accessible aussi sur mobile) et les Paramètres avec l'icône engrenage.",
                        'Parcourez les 5 sections : IA & Tuteurs, Labs d’Apprentissage, Bibliothèque & Révision, Entraînements, Carte du Savoir & Statistiques.',
                    ],
                    shortcuts: [
                        { key: 'Cmd/Ctrl + ← / →', action: 'Changer de thème visuel' },
                        { key: 'Échap', action: "Fermer le Centre d'aide" },
                    ],
                },
            ],
        },
        {
            id: 'settings',
            title: '1. Paramètres',
            icon: 'fa-cog',
            color: 'text-slate-500',
            summary: 'Appareil, mise à jour, fournisseurs IA, synchronisation cloud et sauvegardes JSON.',
            subModules: [
                {
                    id: 'device-updates',
                    title: 'Général & Appareil',
                    route: '/settings',
                    keywords: ['appareil', 'version', 'mise à jour', 'actualiser', 'reload', 'nom'],
                    purpose:
                        "Identifier cet appareil lors des synchronisations cloud, consulter la version installée et rechercher les mises à jour.",
                    access: "Accueil > icône engrenage (Paramètres) > carte Général & Appareil.",
                    steps: [
                        "Renseignez le champ « Nom de l'appareil » (ex. MacBook Air, iPhone) ou choisissez un nom dans la liste proposée.",
                        'Consultez la « Version installée » et cliquez sur « Vérifier les mises à jour » pour comparer avec la dernière version disponible.',
                        "En cas d'affichage bloqué ou après une mise à jour web, cliquez sur « Forcer la mise à jour / Actualiser ».",
                    ],
                    platforms: {
                        mac: 'Le bouton « Télécharger et installer » installe directement la nouvelle version Tauri.',
                        web: 'Actualiser la page charge la dernière version publiée.',
                        iphone: 'Si une ancienne version reste en cache, utilisez « Forcer la mise à jour / Actualiser ».',
                    },
                },
                {
                    id: 'ai-configuration',
                    title: 'Configuration IA',
                    route: '/settings',
                    keywords: ['gemini', 'openai', 'claude', 'anthropic', 'mistral', 'openrouter', 'ollama', 'lm studio', 'local', 'modèle'],
                    purpose:
                        'Configurer le fournisseur IA actif, sa clé API, son modèle et éventuellement une URL locale.',
                    access: 'Paramètres > carte Configuration IA.',
                    steps: [
                        'Cliquez sur le fournisseur souhaité : Gemini (Google), OpenAI (GPT-4), Claude (Anthropic), Mistral (Mistral AI), OpenRouter (Multi-LLM) ou Local (Ollama/LM).',
                        "Pour un fournisseur cloud, collez votre clé API dans « Clé API … » (utilisez l'icône œil pour vérifier la saisie).",
                        'Pour OpenRouter, utilisez la barre de recherche ou le filtre « Gratuits » après avoir actualisé la liste des modèles.',
                        'Pour Local, saisissez « URL API Locale » (raccourcis Ollama :11434 et LM Studio :1234) et le nom du modèle (ex. llama3, qwen2.5).',
                        'Cliquez sur « Actualiser la liste » pour interroger les modèles disponibles chez le fournisseur.',
                    ],
                    options: [
                        { name: 'Gemini', description: 'Google AI — liste par défaut : gemini-2.5-flash, gemini-1.5-flash, gemini-1.5-pro.' },
                        { name: 'OpenAI', description: 'Modèles GPT — liste par défaut : gpt-4o, gpt-4-turbo, gpt-3.5-turbo.' },
                        { name: 'Claude', description: 'Anthropic — modèles Claude 3.5 Sonnet, Opus et Haiku.' },
                        { name: 'Mistral', description: 'Mistral AI — mistral-large-latest, medium, small et open-mixtral-8x22b.' },
                        { name: 'OpenRouter', description: 'Accès multi-LLM avec recherche et filtre des modèles gratuits.' },
                        { name: 'Local', description: 'Ollama ou LM Studio sans clé API.' },
                    ],
                    troubleshooting: [
                        {
                            problem: 'La liste des modèles Claude ne change pas au clic sur Actualiser.',
                            solution:
                                "L'API Anthropic ne fournit pas ici de rafraîchissement distant automatique ; les modèles Claude prédéfinis restent sélectionnables.",
                        },
                        {
                            problem: 'Gemini revient sur gemini-2.5-flash après actualisation.',
                            solution:
                                "L'actualisation sélectionne automatiquement gemini-2.5-flash lorsqu'il est disponible. Resélectionnez votre modèle ensuite si besoin.",
                        },
                    ],
                },
                {
                    id: 'cloud-sync',
                    title: 'Synchronisation Cloud',
                    route: '/settings',
                    keywords: ['cloud', 'supabase', 'synchronisation', 'envoyer', 'récupérer', 'push', 'pull'],
                    purpose:
                        'Sauvegarder et retrouver vos listes, leçons, programmes, sessions et statistiques de quiz entre vos appareils.',
                    access: 'Paramètres > carte Synchronisation Cloud (ou bouton nuage en haut à droite quand connecté).',
                    steps: [
                        'Connectez-vous via le bouton « Se connecter » si vous ne l’êtes pas encore.',
                        'Cliquez sur « Envoyer vers le Cloud » pour pousser manuellement vos données locales vers le serveur.',
                        'Cliquez sur « Récupérer du Cloud » pour récupérer la version du serveur (une confirmation est demandée car les cartes, programmes et chats locaux sont remplacés).',
                    ],
                    options: [
                        {
                            name: 'Ce qui est synchronisé',
                            description:
                                'Thème, gamification, historique de quiz, erreurs persistantes, tuteurs invités, listes de flashcards, programmes, leçons, chats, sources sauvegardées, sessions shadowing, listes de vocabulaire et causeries.',
                        },
                        {
                            name: 'Ce qui reste local',
                            description:
                                "Clés API, fournisseur et modèle IA, langue d'interface (FR/EN) et brouillons temporaires du Laboratoire de langues.",
                        },
                    ],
                    troubleshooting: [
                        {
                            problem: 'Différence entre les deux boutons de récupération cloud.',
                            solution:
                                'Dans la fenêtre Compte, « Forcer la récupération Cloud » fusionne les données (et ne fait rien si vous êtes déconnecté). Dans Paramètres, « Récupérer du Cloud » remplace le profil, les cartes, les programmes et les chats locaux (les leçons, sources, sessions shadowing, listes de vocabulaire et causeries sont toujours fusionnés).',
                        },
                    ],
                },
                {
                    id: 'backup-restore',
                    title: 'Sauvegarde & Restauration',
                    route: '/settings',
                    keywords: ['sauvegarde', 'export', 'import', 'json', 'restaurer', 'backup'],
                    purpose:
                        'Créer un fichier de secours JSON complet sur votre appareil et le restaurer plus tard.',
                    access: 'Paramètres > carte Sauvegarde & Restauration.',
                    steps: [
                        'Cliquez sur « Exporter mes données » pour générer un fichier studeo_backup_AAAA-MM-JJ.json.',
                        'Pour restaurer, cliquez sur « Restaurer une sauvegarde », confirmez l’avertissement puis sélectionnez votre fichier .json.',
                        'L’application efface les brouillons temporaires, remplace les données locales puis redémarre automatiquement après 2 secondes.',
                    ],
                    troubleshooting: [
                        {
                            problem: 'La restauration remplace-t-elle tout ?',
                            solution:
                                'Oui : Restaurer une sauvegarde efface le stockage local avant de réimporter le fichier. Faites un export préalable en cas de doute.',
                        },
                        {
                            problem: 'Le fichier JSON contient-il mes clés API ?',
                            solution:
                                'Oui, l’export manuel enregistre l’intégralité du stockage local en clair, clés API incluses. Ne partagez jamais ce fichier.',
                        },
                    ],
                },
            ],
        },
        {
            id: 'ai-tutors',
            title: '2. IA & Tuteurs',
            icon: 'fa-chalkboard-teacher',
            color: 'text-purple-500',
            summary: 'Salle des Profs, discussion libre avec votre tuteur et Générateur IA.',
            subModules: [
                {
                    id: 'tutors-room',
                    title: 'Salle des Profs',
                    route: '/tutors',
                    keywords: ['professeurs', 'tuteurs', 'salle des profs', 'invité', 'personnaliser', 'défi', 'tuto'],
                    purpose:
                        'Choisir un professeur spécialisé (langues, sciences, arts, code, échecs, musique) ou créer un tuteur personnalisé.',
                    access: 'Accueil > IA & Tuteurs > Salle des Profs.',
                    steps: [
                        'Parcourez les professeurs disponibles par catégorie.',
                        'Sélectionnez un professeur pour démarrer une discussion, un programme ou accéder à ses modes dédiés.',
                        'Pour les 4 tuteurs interactifs (Maître Léonard, Prof Mélodia, GM Kaspar, Prof Turing), utilisez les boutons Défi / Défi Code et Tuto directement sur leur carte.',
                        'Vous pouvez aussi créer des tuteurs invités qui sont mémorisés localement et synchronisés avec le cloud.',
                    ],
                },
                {
                    id: 'personal-chat',
                    title: 'Mon tuteur personnel (Chat)',
                    route: '/chat',
                    keywords: ['chat', 'discussion', 'tuteur', 'conversation', 'messages'],
                    purpose:
                        'Poser des questions libres, demander des explications sur mesure ou approfondir un sujet avec le tuteur actif.',
                    access: 'Accueil > IA & Tuteurs > Mon tuteur personnel.',
                    steps: [
                        'Vérifiez le tuteur actif dans l’en-tête.',
                        'Saisissez votre question et envoyez le message.',
                        'Vos échanges sont conservés dans votre historique de sessions et synchronisés si vous êtes connecté.',
                    ],
                },
                {
                    id: 'ai-generator',
                    title: 'Générateur IA',
                    route: '/ai-generator',
                    keywords: ['générateur', 'quiz', 'leçon', 'programme', 'curriculum', 'flashcards', 'youtube', 'fichier'],
                    purpose:
                        'Transformer un sujet, un texte, un fichier ou une transcription YouTube en quiz de flashcards, leçon structurée ou programme d’étude.',
                    access: 'Accueil > IA & Tuteurs > Générateur IA.',
                    steps: [
                        'Choisissez le type de génération (quiz, quiz mixte, leçon ou programme).',
                        'Indiquez le sujet ou fournissez un contexte (texte, fichier ou vidéo).',
                        'Sélectionnez les langues source/cible, le nombre de cartes et le niveau si applicable.',
                        'Lancez la génération : les cartes s’ajoutent dans votre bibliothèque, les leçons et programmes dans Mes Leçons & Programmes.',
                    ],
                },
            ],
        },
        {
            id: 'learning-labs',
            title: "3. Labs d'Apprentissage",
            icon: 'fa-flask',
            color: 'text-emerald-500',
            summary: 'Laboratoire de langues (7 onglets) et Labo Vidéo YouTube.',
            subModules: [
                {
                    id: 'language-lab-overview',
                    title: 'Labo de Langues : en-tête, voix et brouillons',
                    route: '/language-lab',
                    keywords: ['labo de langues', 'voix', 'professeur', 'onglets', 'en-tête', 'replier', 'brouillons'],
                    purpose:
                        'Regrouper tous les outils de pratique orale et écrite avec le professeur de langue choisi.',
                    access: 'Accueil > Labs d’Apprentissage > Labo de Langues (sélection du tuteur puis ouverture du labo).',
                    steps: [
                        'Utilisez les 7 onglets en haut : Discussion, Conversation, Scénarios, Étude, Prononciation, Vocab et Shadowing.',
                        'Cliquez sur le bouton « Voix du professeur » (icône haut-parleur) pour choisir la voix de synthèse vocale de la langue active. La liste s’affiche entièrement au-dessus de l’écran.',
                        'Pendant un exercice actif, l’en-tête se replie automatiquement pour libérer de l’espace ; utilisez le petit bouton central pour le réafficher.',
                        'Vous pouvez aller dans les Paramètres (icône engrenage) et revenir : votre onglet, votre langue, vos saisies et l’exercice en cours sont conservés en mémoire.',
                    ],
                    platforms: {
                        mac: 'Utilise les voix système macOS. Toutes les voix disponibles s’affichent dans le panneau flottant.',
                        web: 'Les voix dépendent du navigateur et du système.',
                        iphone: 'Si iOS recharge la PWA en arrière-plan, les brouillons en mémoire (non sauvegardés dans Mes Leçons) sont perdus.',
                    },
                },
                {
                    id: 'lab-chat-conv-scenarios',
                    title: 'Discussion, Conversation et Scénarios',
                    route: '/language-lab',
                    keywords: ['discussion', 'conversation', 'scénarios', 'roleplay', 'micro', 'épingler'],
                    purpose:
                        'Discuter librement avec le professeur, mener une conversation guidée avec bilan, ou jouer des mises en situation.',
                    access: 'Labo de Langues > onglets Discussion, Conversation ou Scénarios.',
                    steps: [
                        'En Discussion, parlez au micro ou écrivez votre message, puis épinglez les mots utiles de la réponse du professeur vers vos flashcards.',
                        'En Conversation, choisissez un thème, échangez à l’oral ou à l’écrit, puis consultez le bilan que vous pouvez sauvegarder dans Mes Leçons.',
                        'En Scénarios, sélectionnez une situation de la vie courante pour pratiquer un jeu de rôle interactif.',
                    ],
                    troubleshooting: [
                        {
                            problem: 'Mes messages de Discussion disparaissent si je recharge la page.',
                            solution:
                                'La conservation des brouillons fonctionne pendant la navigation dans l’application (ex. aller-retour vers Paramètres), pas après un rechargement complet.',
                        },
                    ],
                },
                {
                    id: 'lab-study',
                    title: 'Mode Étude',
                    route: '/language-lab',
                    keywords: ['étude', 'audio', 'mp3', 'vitesse', 'script', 'shadowing', 'analyser'],
                    purpose:
                        'Travailler un enregistrement audio personnel avec vitesse réglable, enregistreur vocal de répétition et extraction de vocabulaire par IA.',
                    access: 'Labo de Langues > onglet Étude.',
                    steps: [
                        'Importez un fichier audio depuis votre appareil.',
                        'Ajustez la vitesse de lecture (x0.5, x0.75, x1, x1.25).',
                        'Utilisez le micro intégré pour vous enregistrer et vous réécouter.',
                        'Collez le script dans l’éditeur et cliquez sur l’analyse IA pour créer automatiquement une liste de flashcards.',
                    ],
                    troubleshooting: [
                        {
                            problem: "Que devient l'audio si je vais dans les Paramètres ?",
                            solution:
                                'Le fichier audio, le script, la vitesse et votre enregistrement sont conservés pendant la navigation. Si vous quittez pendant un enregistrement, le micro s’arrête proprement.',
                        },
                    ],
                },
                {
                    id: 'lab-pronunciation',
                    title: 'Coach de prononciation',
                    route: '/language-lab',
                    keywords: ['prononciation', 'coach', 'défis', 'dialogue', 'mode auto', 'raccourcis', 'import', 'bilan', 'json', 'transcript'],
                    purpose:
                        'S’entraîner à voix haute avec score de similarité, défis progressifs, dialogue A/B avec voix distinctes et import de contenus personnels.',
                    access: 'Labo de Langues > onglet Prononciation.',
                    steps: [
                        'Choisissez « Défis aléatoires », « Dialogue (Roleplay) » ou « S’entraîner sur mes contenus ».',
                        'Configurez le nombre de défis, la difficulté, ou pour un dialogue le nombre d’échanges, votre rôle (A ou B), le niveau et la voix du personnage B.',
                        'Dans « S’entraîner sur mes contenus », importez un fichier .md/.txt, collez un transcript (les horodatages sont nettoyés) ou chargez un JSON (coach natif, Shadowing natif, vocabulaire, flashcards).',
                        'Activez le Mode Auto pour enchaîner lecture modèle, écoute micro et passage à la phrase suivante.',
                        'À la fin, consultez le bilan et relancez uniquement les phrases les plus faibles.',
                    ],
                    shortcuts: [
                        { key: 'D', action: 'Accueil : Défis aléatoires' },
                        { key: 'O', action: 'Accueil : Dialogue (Roleplay)' },
                        { key: 'C', action: 'Accueil : S’entraîner sur mes contenus' },
                        { key: 'A', action: 'Accueil : Activer / désactiver lecture auto' },
                        { key: 'Espace', action: 'Exercice : Micro (démarrer / arrêter)' },
                        { key: 'L', action: 'Exercice : Lire la phrase modèle' },
                        { key: 'Entrée / →', action: 'Exercice : Suivant / Continuer' },
                        { key: 'R', action: 'Exercice : Réessayer / Bilan : Répéter les plus faibles' },
                        { key: 'P', action: 'Exercice : Passer / Pause décompte' },
                        { key: 'N', action: 'Bilan : Recommencer tout' },
                        { key: 'Échap', action: 'Fermer / Quitter / Terminer' },
                        { key: '?', action: 'Afficher l’aide des raccourcis' },
                    ],
                    platforms: {
                        mac: 'Raccourcis clavier actifs. Sur Safari/macOS, la capture utilise un enregistrement compatible Apple.',
                        web: 'Les raccourcis clavier sont actifs sur ordinateur et masqués sur écran tactile.',
                        iphone: 'La reconnaissance vocale utilise un enregistrement audio de secours sur iOS PWA.',
                    },
                },
                {
                    id: 'lab-vocabulary',
                    title: 'Labo Vocabulaire',
                    route: '/language-lab',
                    keywords: ['vocabulaire', 'thème', 'expressions', 'exercices', 'qcm', 'chat', 'flashcards'],
                    purpose:
                        'Générer une fiche thématique complète (mots, expressions, exercices interactifs et thèmes connexes) avec assistant IA intégré.',
                    access: 'Labo de Langues > onglet Vocab.',
                    steps: [
                        'Choisissez la difficulté (débutant, intermédiaire, avancé) et un thème prédéfini ou personnalisé.',
                        'Cliquez sur « Générer le vocabulaire ».',
                        'Naviguez entre les onglets Mots, Expressions, Exercices (QCM, texte à trous, traduction, association) et Plus.',
                        'Utilisez le bouton Chat pour poser des questions à l’IA sur la liste, puis Sauv. pour l’archiver dans Mes Leçons ou Cards pour l’envoyer en quiz.',
                    ],
                },
                {
                    id: 'lab-shadowing',
                    title: 'Labo Shadowing',
                    route: '/language-lab',
                    keywords: ['shadowing', 'prosodie', 'écoute', 'guidé', 'aveugle', 'durée', 'enregistrement', 'visuel rapide', 'transcript', 'mot à mot'],
                    purpose:
                        'Travailler la prosodie, le rythme et l’intonation en mode Classique (3 phases progressives : Écoute active, Shadowing guidé ×2, Shadowing aveugle) ou en mode Visuel rapide (lecture mot à mot synchronisée et répétition automatique).',
                    access: 'Labo de Langues > onglet Shadowing.',
                    steps: [
                        'Choisissez la durée (mode Classique : 10, 15 ou 20 min), le niveau et votre source : Thème (ou liste collée sur plusieurs lignes), Fichier .md / .txt, Transcript ou JSON.',
                        'Lancez ensuite le mode souhaité : « Classique (N min) » (avec enregistrement automatique en phases Guidé et Aveugle) ou « Visuel rapide ».',
                        'En mode Visuel rapide : vérifiez l’aperçu des phrases (générées par l’IA pour un thème, ou lues telles quelles pour un transcript, une liste, un fichier ou un JSON), ajustez les phrases (« Commencer ici », « Arrêter ici » ou case par case), réglez le temps de réponse (« Calme », « Normal », « Rapide »), les répétitions (×1 à ×3) et le débit de la voix (« Lent », « Normal », « Rapide »), puis cliquez sur « Démarrer ».',
                        'Pendant la lecture automatique (« Écoutez » puis « À vous »), utilisez Espace (pause), ← / → (précédent / suivant), R (réécouter) ou Échap (quitter vers les réglages). « ← Changer de source » ou « Nouveau contenu » ramènent à l’écran principal.',
                        'Vous pouvez aussi cliquer sur « Sauvegarder cette source » sur l’écran principal pour la réutiliser depuis Mes Leçons.',
                    ],
                    troubleshooting: [
                        {
                            problem: 'Je reviens des Paramètres pendant une session Shadowing.',
                            solution:
                                'La session, la phrase en cours, la phase et le temps écoulé sont conservés. Par sécurité, le chronomètre est mis en pause et le micro/audio sont arrêtés.',
                        },
                    ],
                },
                {
                    id: 'video-lab',
                    title: 'Labo Vidéo',
                    route: '/video-lab',
                    keywords: ['vidéo', 'youtube', 'transcription', 'résumé', 'flashcards', 'leçon'],
                    purpose:
                        'Analyser une vidéo YouTube à partir de son lien pour obtenir un résumé détaillé, des flashcards ou une leçon complète.',
                    access: 'Accueil > Labs d’Apprentissage > Labo Vidéo.',
                    steps: [
                        'Collez une URL YouTube (youtube.com ou youtu.be).',
                        'Lancez l’analyse : Studeo tente d’extraire la transcription (ou se replie sur les métadonnées).',
                        'Si la transcription est indisponible, vous pouvez la coller manuellement dans la fenêtre dédiée.',
                        'Générez ensuite un résumé, un jeu de flashcards ou une leçon sauvegardée.',
                    ],
                },
            ],
        },
        {
            id: 'library-review',
            title: '4. Bibliothèque & Révision',
            icon: 'fa-book',
            color: 'text-blue-500',
            summary: 'Parcours, leçons, sources réutilisables, jeux de flashcards et répétition espacée (SRS).',
            subModules: [
                {
                    id: 'curriculum-sources',
                    title: 'Mes Leçons & Programmes (et sources réutilisables)',
                    route: '/curriculum',
                    keywords: ['leçons', 'programmes', 'causeries', 'vocabulaire', 'shadowing', 'sources'],
                    purpose:
                        'Centraliser tous vos contenus sauvegardés : programmes structurés, leçons, causeries, listes de vocabulaire, sessions shadowing et sources réutilisables.',
                    access: 'Accueil > Bibliothèque & Révision > Mes Leçons & Programmes.',
                    steps: [
                        'Filtrez par onglet : Programmes, Leçons, Causeries, Vocabulaire, Shadowing ou Sources.',
                        'Ouvrez un programme pour accéder à ses modules, générer un contenu ou lancer un quiz/défi (un bouton Défi apparaît pour les programmes de Maître Léonard).',
                        'Dans l’onglet Sources, réouvrez un fichier .md, un transcript ou un JSON directement dans le Coach de prononciation ou le Labo Shadowing.',
                        'Renommez ou supprimez vos éléments à tout moment.',
                    ],
                },
                {
                    id: 'library',
                    title: 'Bibliothèque des Quiz',
                    route: '/library',
                    keywords: ['bibliothèque', 'flashcards', 'listes', 'import', 'quizlet', 'anki', 'json'],
                    purpose:
                        'Gérer vos jeux de flashcards, importer des listes externes, parcourir les collections intégrées ou en générer de nouvelles par IA.',
                    access: 'Accueil > Bibliothèque & Révision > Bibliothèque des Quiz.',
                    steps: [
                        'Créez ou générez un nouveau jeu, ou importez un fichier de cartes (JSON, format front/back, export Quizlet).',
                        'Filtrez par recherche ou par tuteur, puis basculez entre vue grille et vue liste.',
                        'Renommez, dupliquez, prévisualisez ou supprimez vos listes avant de lancer un quiz.',
                    ],
                },
                {
                    id: 'srs-review',
                    title: 'Révision Assistée (SRS)',
                    route: '/srs',
                    keywords: ['srs', 'répétition espacée', 'révision assistée', 'cartes dues', 'échéances'],
                    purpose:
                        'Revoir vos fiches au moment optimal selon votre mémorisation grâce au calcul d’intervalles espacés.',
                    access: 'Accueil > Bibliothèque & Révision > Révision Assistée (le badge indique le nombre de cartes dues).',
                    steps: [
                        'Ouvrez Révision Assistée depuis l’accueil.',
                        'Consultez le récapitulatif des cartes dues (Nouvelles, En cours, Maîtrisées).',
                        'Lancez la session de révision : chaque évaluation ajuste automatiquement la prochaine date de passage.',
                    ],
                },
                {
                    id: 'global-review',
                    title: 'Révision globale & erreurs',
                    route: '/review',
                    keywords: ['révision', 'erreurs', 'tableau', 'liste complète'],
                    purpose:
                        'Consulter en tableau l’ensemble des fiches d’une liste ou uniquement les erreurs d’une session de quiz.',
                    access: 'Depuis la configuration du Quiz (Voir la liste) ou à la fin d’un quiz (Revoir mes erreurs).',
                    steps: [
                        'Parcourez le tableau des questions, réponses et types de cartes.',
                        'Sur l’écran des erreurs, relancez un quiz ciblé uniquement sur les cartes ratées.',
                    ],
                },
            ],
        },
        {
            id: 'training',
            title: '5. Entraînements',
            icon: 'fa-bullseye',
            color: 'text-orange-500',
            summary: 'Quiz multilingue, exercices, conjugueur/traducteur et défis interactifs (dessin, musique, échecs, code).',
            subModules: [
                {
                    id: 'quiz-multilingual',
                    title: 'Quiz Multilingue et résultats',
                    route: '/setup',
                    keywords: ['quiz', 'classique', 'qcm', 'dictée', 'trous', 'mixte', 'survie', 'voix'],
                    purpose:
                        'Tester vos connaissances dans la paire de langues choisie avec plusieurs formats de questions et modes de jeu.',
                    access: 'Accueil > Entraînements > Quiz Multilingue.',
                    steps: [
                        'Sélectionnez la liste de fiches active et la paire de langues (question → réponse).',
                        'Choisissez le mode : classique, QCM, dictée, texte à trous ou mixte, ainsi que le nombre de fiches et le mélange.',
                        'Réglez la lecture audio automatique et le mode de jeu (normal, survie, etc.).',
                        'À la fin, consultez votre score, vos erreurs et enregistrez votre progression dans les statistiques.',
                    ],
                },
                {
                    id: 'exercises',
                    title: 'Exercices interactifs',
                    route: '/exercises',
                    keywords: ['exercices', 'bonus', 'pratique', 'leçon'],
                    purpose:
                        'Mettre en pratique une leçon ou un quiz avec des exercices générés à la demande.',
                    access: 'Depuis une leçon ou après un quiz via les boutons d’exercices bonus / interactifs.',
                    steps: [
                        'Lancez les exercices depuis la leçon ou le récapitulatif.',
                        'Répondez aux consignes affichées pour valider la séance.',
                    ],
                },
                {
                    id: 'conjugator-translator',
                    title: 'Conjugueur & Traducteur',
                    route: '/conjugator',
                    keywords: ['conjugueur', 'traducteur', 'verbes', 'répétiteur', 'export', 'md', 'doc', 'cartes'],
                    purpose:
                        'Conjuguer un verbe, traduire une expression, conserver une bibliothèque locale et exporter ou convertir en flashcards.',
                    access: 'Accueil > Entraînements > Conjugueur & Traducteur.',
                    steps: [
                        'Choisissez l’onglet Conjugaison, Traduction ou Bibliothèque.',
                        'Sélectionnez la langue, saisissez un verbe ou un texte et lancez la recherche.',
                        'Sélectionnez les formes souhaitées pour créer des flashcards ou ouvrir le mode Répétiteur sur un temps.',
                        'Exportez en Markdown (.md) ou Document (.doc), ou choisissez la voix dans l’en-tête.',
                    ],
                },
                {
                    id: 'interactive-challenges',
                    title: 'Défis dessin, musique, échecs et code',
                    route: '/tutors',
                    keywords: ['dessin', 'musique', 'échecs', 'code', 'léonard', 'mélodia', 'kaspar', 'turing', 'tutoriel'],
                    purpose:
                        'Pratiquer des disciplines non linguistiques grâce à 4 espaces interactifs dédiés et leurs tutoriels.',
                    access: 'Accueil > IA & Tuteurs > Salle des Profs > carte du professeur correspondant.',
                    steps: [
                        'Dessin (/drawing-challenge) : cliquez sur Défi sur la carte de Maître Léonard (ou depuis un programme de Léonard dans Mes Leçons & Programmes).',
                        'Musique (/music-challenge) : cliquez sur Défi sur la carte de Prof Mélodia.',
                        'Échecs (/chess-challenge) : cliquez sur Défi sur la carte de GM Kaspar.',
                        'Code (/coding-challenge) : cliquez sur Défi Code sur la carte de Prof Turing.',
                        'Tutoriels (/drawing-tutorial) : cliquez sur Tuto sur la carte de l’un de ces 4 professeurs.',
                    ],
                },
            ],
        },
        {
            id: 'knowledge-stats',
            title: '6. Carte du Savoir & Statistiques',
            icon: 'fa-chart-line',
            color: 'text-amber-500',
            summary: 'Carte interactive du réseau de fiches, indicateurs clés, radar et mur des difficultés.',
            subModules: [
                {
                    id: 'knowledge-map',
                    title: 'Carte du Savoir',
                    route: '/knowledge-map',
                    keywords: ['carte du savoir', 'graphe', 'zoom', 'nœuds', 'maîtrise'],
                    purpose:
                        'Visualiser votre réseau de connaissances construit à partir de vos jeux de flashcards et de leur maîtrise.',
                    access: 'Accueil > Carte du Savoir & Statistiques > Carte du Savoir.',
                    steps: [
                        'Glissez sur la carte pour vous déplacer et utilisez la molette pour zoomer ou dézoomer.',
                        'Cliquez sur un nœud pour consulter le détail associé.',
                        'Le bouton de réinitialisation en haut à droite remet la progression à zéro (avec confirmation).',
                    ],
                },
                {
                    id: 'stats-dashboard',
                    title: 'Statistiques & Tableau de bord',
                    route: '/dashboard',
                    keywords: ['statistiques', 'heatmap', 'radar', 'nemesis', 'succès', 'série', 'temps'],
                    purpose:
                        'Suivre votre régularité, votre précision, votre temps d’étude et vos cartes les plus difficiles.',
                    access: 'Accueil > Carte du Savoir & Statistiques > Statistiques.',
                    steps: [
                        'Consultez les 4 indicateurs en haut : série en cours, quiz complétés, temps d’étude et précision moyenne.',
                        'Analysez votre régularité dans la carte d’activité (heatmap).',
                        'Utilisez le Mur des Difficultés (Nemesis Wall) pour lancer un quiz survie ciblé sur vos erreurs récurrentes.',
                        'Consultez le radar de compétences par langue et vos derniers succès débloqués.',
                    ],
                    options: [
                        {
                            name: 'Origine des données',
                            description:
                                'Calculées à partir de votre historique de quiz et de vos données de gamification stockés localement et synchronisés via le profil Cloud.',
                        },
                    ],
                },
            ],
        },
    ],
};
