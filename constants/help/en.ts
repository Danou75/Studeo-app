import type { HelpGuideData } from './types';

export const HELP_GUIDE_EN: HelpGuideData = {
    version: '3.4.2',
    updatedAt: '2026-12-29',
    ui: {
        title: 'Studeo Help Center',
        subtitle: 'Practical guides, module sheets, and troubleshooting',
        searchPlaceholder: 'Search a feature, button, or shortcut…',
        noResults: 'No results match your search.',
        clearSearch: 'Clear',
        backToModules: 'All modules',
        backToModule: 'Back to module',
        backToHelp: 'Back to Help Center',
        openFullGuide: 'Full Guide',
        fullGuideTitle: 'Complete User Guide',
        fullGuideSubtitle: 'All modules in continuous reading mode',
        tocTitle: 'Table of Contents',
        close: 'Close',
        modulesCount: '{count} modules',
        subModulesCount: '{count} guides',
        resultsCount: '{count} result(s)',
        sections: {
            purpose: 'What it does',
            access: 'How to access',
            steps: 'Step by step',
            options: 'Options',
            shortcuts: 'Shortcuts',
            troubleshooting: 'Troubleshooting',
            platforms: 'Mac / Web / iPhone differences',
        },
        platforms: {
            mac: 'Mac (Tauri)',
            web: 'Web (browser)',
            iphone: 'iPhone (PWA)',
        },
        tipTitle: 'Tip',
        tipContent:
            'Inside the Language Lab, your drafts and active exercises are preserved when you visit Settings to change your AI provider or model.',
    },
    modules: [
        {
            id: 'getting-started',
            title: '0. Getting Started',
            icon: 'fa-rocket',
            color: 'text-indigo-500',
            summary: 'Installation, cloud account, first AI key, home tour, and customization.',
            subModules: [
                {
                    id: 'install-platforms',
                    title: 'Install Studeo (Mac, Web, iPhone)',
                    keywords: ['install', 'tauri', 'mac', 'web', 'pwa', 'iphone', 'safari', 'update'],
                    purpose:
                        'Use Studeo on whichever device fits you best with the same account and interface.',
                    access:
                        'Web via the hosted URL, Mac via the Studeo Tauri desktop app, and iPhone via Safari.',
                    steps: [
                        'On Mac: install and launch Studeo. Updates can be checked in Settings > General & Device.',
                        'On Web: open the app in a modern browser (Chrome, Safari, Edge, or Firefox).',
                        'On iPhone: open Studeo in Safari, tap Share, then "Add to Home Screen".',
                    ],
                    platforms: {
                        mac: 'Standalone app with built-in updates (Download and install) and native backup dialogs.',
                        web: 'No installation required. New version checks read version.json.',
                        iphone: 'Install via Safari ("Add to Home Screen"). If iOS reloads the PWA after switching apps, unsaved Language Lab drafts are lost.',
                    },
                },
                {
                    id: 'account-first-key',
                    title: 'Account and first AI key',
                    route: '/settings',
                    keywords: ['account', 'login', 'signup', 'api key', 'byok', 'gemini', 'openai', 'openrouter'],
                    purpose:
                        'Enable cloud sync across your devices and connect an AI provider (BYOK model: you bring your own API key).',
                    access:
                        'Top-right control bar on Home: Account button (cloud icon when signed out, user icon when signed in) and Settings button (gear icon).',
                    steps: [
                        'Optional but recommended: click Account at top right, then sign up or sign in with email and password.',
                        'Click the gear icon (Settings) in the top-right bar of Home.',
                        'Under AI Configuration, pick a provider (Gemini, OpenAI, Claude, Mistral, OpenRouter, or Local).',
                        'Paste your API key (or local URL for Ollama / LM Studio) and choose a model.',
                    ],
                    options: [
                        {
                            name: 'Remember me (quick login)',
                            description: 'Saves your email address inside the login modal.',
                        },
                        {
                            name: 'Free / local providers',
                            description:
                                'OpenRouter offers a Free filter, and Local mode works with Ollama or LM Studio without an API key.',
                        },
                    ],
                    troubleshooting: [
                        {
                            problem: 'AI generation is not working.',
                            solution:
                                'Check in Settings > AI Configuration that the key matches the active provider and a model is selected.',
                        },
                        {
                            problem: 'Are my API keys sent to the Cloud?',
                            solution:
                                'No, cloud sync never uploads your API keys. However, manual JSON backup exports all local storage including keys: keep that file private.',
                        },
                    ],
                },
                {
                    id: 'home-tour',
                    title: 'Home tour and customization',
                    route: '/',
                    keywords: ['home', 'streak', 'language', 'fr', 'en', 'theme', 'dark', 'light', 'help'],
                    purpose:
                        'Quickly reach every Studeo module and customize language, theme style, and light/dark mode.',
                    access: 'Home screen (route /). The control bar is top-right on desktop and centered under the logo on mobile.',
                    steps: [
                        'Track your daily streak using the flame badge in the top bar.',
                        'Switch the interface language between FR and EN with the segmented selector.',
                        'Click the theme emoji button to cycle through 13 visual themes, or use the moon/sun button to toggle dark and light modes.',
                        'Open the Help Center with the "?" button (now available on mobile too) and Settings with the gear icon.',
                        'Browse the 5 sections: AI & Tutors, Learning Labs, Library & Review, Training, and Knowledge Map & Stats.',
                    ],
                    shortcuts: [
                        { key: 'Cmd/Ctrl + ← / →', action: 'Switch visual theme' },
                        { key: 'Esc', action: 'Close Help Center' },
                    ],
                },
            ],
        },
        {
            id: 'settings',
            title: '1. Settings',
            icon: 'fa-cog',
            color: 'text-slate-500',
            summary: 'Device name, updates, AI providers, cloud sync, and JSON backups.',
            subModules: [
                {
                    id: 'device-updates',
                    title: 'General & Device',
                    route: '/settings',
                    keywords: ['device', 'version', 'update', 'refresh', 'reload', 'name'],
                    purpose:
                        'Identify this device during cloud syncs, check the installed version, and look for updates.',
                    access: 'Home > gear icon (Settings) > General & Device card.',
                    steps: [
                        'Fill in "Device Name" (e.g. MacBook Air, iPhone) or pick one from the dropdown.',
                        'Check the installed version and click "Check for updates" to compare against the latest release.',
                        'If the screen looks stale after a web update, click "Force Update / Refresh".',
                    ],
                    platforms: {
                        mac: 'The "Download and install" button installs the new Tauri release directly.',
                        web: 'Refreshing the page loads the latest deployed version.',
                        iphone: 'If an old version stays cached, use "Force Update / Refresh".',
                    },
                },
                {
                    id: 'ai-configuration',
                    title: 'AI Configuration',
                    route: '/settings',
                    keywords: ['gemini', 'openai', 'claude', 'anthropic', 'mistral', 'openrouter', 'ollama', 'lm studio', 'local', 'model'],
                    purpose:
                        'Select the active AI provider, set its API key, pick a model, or configure a local endpoint.',
                    access: 'Settings > AI Configuration card.',
                    steps: [
                        'Select a provider: Gemini (Google), OpenAI (GPT-4), Claude (Anthropic), Mistral (Mistral AI), OpenRouter (Multi-LLM), or Local (Ollama/LM).',
                        'For cloud providers, enter your API key (use the eye button to reveal/hide it).',
                        'For OpenRouter, use the search field or the Free models filter after refreshing the list.',
                        'For Local, set the Local API URL (quick presets: Ollama :11434 and LM Studio :1234) and model name (e.g. llama3, qwen2.5).',
                        'Click "Refresh list" to load available models from the provider.',
                    ],
                    options: [
                        { name: 'Gemini', description: 'Google AI — default list: gemini-2.5-flash, gemini-1.5-flash, gemini-1.5-pro.' },
                        { name: 'OpenAI', description: 'GPT models — default list: gpt-4o, gpt-4-turbo, gpt-3.5-turbo.' },
                        { name: 'Claude', description: 'Anthropic — Claude 3.5 Sonnet, Opus, and Haiku models.' },
                        { name: 'Mistral', description: 'Mistral AI — mistral-large-latest, medium, small, and open-mixtral-8x22b.' },
                        { name: 'OpenRouter', description: 'Multi-LLM gateway with search and free-model filter.' },
                        { name: 'Local', description: 'Ollama or LM Studio without any API key.' },
                    ],
                    troubleshooting: [
                        {
                            problem: 'The Claude model list does not change when refreshing.',
                            solution:
                                'Remote refresh is not performed for Anthropic here; the preset Claude models remain selectable.',
                        },
                        {
                            problem: 'Gemini switches back to gemini-2.5-flash after refresh.',
                            solution:
                                'Refresh automatically picks gemini-2.5-flash when available. Reselect your preferred model afterward if needed.',
                        },
                    ],
                },
                {
                    id: 'cloud-sync',
                    title: 'Cloud Sync',
                    route: '/settings',
                    keywords: ['cloud', 'supabase', 'sync', 'push', 'pull'],
                    purpose:
                        'Back up and restore your flashcard sets, lessons, programs, sessions, and quiz history across devices.',
                    access: 'Settings > Cloud Sync card (or top-right cloud icon when logged in).',
                    steps: [
                        'Sign in using the "Sign in" button if you are not connected yet.',
                        'Click "Push to Cloud" to upload local data to the server.',
                        'Click "Pull from Cloud" to retrieve the latest server version (confirmation required because local cards, programs, and chats are replaced).',
                    ],
                    options: [
                        {
                            name: 'Synced data',
                            description:
                                'Theme, gamification, quiz history, persistent errors, guest tutors, flashcard sets, study programs, lessons, chats, saved sources, shadowing sessions, vocabulary lists, and conversations.',
                        },
                        {
                            name: 'Local-only data',
                            description:
                                'API keys, AI provider and model settings, UI language (FR/EN), and in-memory Language Lab drafts.',
                        },
                    ],
                    troubleshooting: [
                        {
                            problem: 'Difference between the two Cloud pull buttons.',
                            solution:
                                'Inside Account, "Force Cloud Pull" merges data (and does nothing while signed out). Inside Settings, "Pull from Cloud" replaces local profile, cards, programs, and chats (lessons, sources, shadowing sessions, vocabulary lists, and conversations always merge).',
                        },
                    ],
                },
                {
                    id: 'backup-restore',
                    title: 'Backup & Restore',
                    route: '/settings',
                    keywords: ['backup', 'export', 'import', 'json', 'restore'],
                    purpose:
                        'Create a full JSON backup file on your device and restore it later.',
                    access: 'Settings > Backup & Restore card.',
                    steps: [
                        'Click "Export my data" to save a studeo_backup_YYYY-MM-DD.json file.',
                        'To restore, click "Restore backup", confirm the warning, and select your .json file.',
                        'The app clears temporary drafts, replaces local storage, and automatically reloads after 2 seconds.',
                    ],
                    troubleshooting: [
                        {
                            problem: 'Does restore overwrite everything?',
                            solution:
                                'Yes: restoring a backup clears local storage before importing the file. Export first if unsure.',
                        },
                        {
                            problem: 'Does the JSON file include my API keys?',
                            solution:
                                'Yes, manual export writes all local storage in plaintext, including API keys. Never share this file.',
                        },
                    ],
                },
            ],
        },
        {
            id: 'ai-tutors',
            title: '2. AI & Tutors',
            icon: 'fa-chalkboard-teacher',
            color: 'text-purple-500',
            summary: 'Tutors Room, free chat with your personal tutor, and AI Generator.',
            subModules: [
                {
                    id: 'tutors-room',
                    title: 'Tutors Room',
                    route: '/tutors',
                    keywords: ['tutors', 'teachers', 'tutors room', 'guest', 'custom', 'challenge', 'tutorial'],
                    purpose:
                        'Choose a specialized tutor (languages, sciences, arts, coding, chess, music) or create a custom guest tutor.',
                    access: 'Home > AI & Tutors > Tutors Room.',
                    steps: [
                        'Browse available tutors by category.',
                        'Pick a tutor to start a chat, build a program, or open interactive tools.',
                        'For the 4 interactive tutors (Maître Léonard, Prof Mélodia, GM Kaspar, Prof Turing), use the Challenge / Code Challenge and Tuto buttons on their card.',
                        'You can also create custom guest tutors that persist locally and sync to the cloud.',
                    ],
                },
                {
                    id: 'personal-chat',
                    title: 'My Personal Tutor (Chat)',
                    route: '/chat',
                    keywords: ['chat', 'tutor', 'conversation', 'messages'],
                    purpose:
                        'Ask free-form questions, request tailored explanations, or dive deeper into a topic with the active tutor.',
                    access: 'Home > AI & Tutors > My personal tutor.',
                    steps: [
                        'Check the active tutor in the header.',
                        'Type your question and send it.',
                        'Conversations are saved to your session history and synced when logged in.',
                    ],
                },
                {
                    id: 'ai-generator',
                    title: 'AI Generator',
                    route: '/ai-generator',
                    keywords: ['generator', 'quiz', 'lesson', 'program', 'curriculum', 'flashcards', 'youtube', 'file'],
                    purpose:
                        'Turn a topic, text, file, or YouTube transcript into a flashcard quiz, structured lesson, or study program.',
                    access: 'Home > AI & Tutors > AI Generator.',
                    steps: [
                        'Select the generation type (quiz, mixed quiz, lesson, or curriculum).',
                        'Enter a topic or supply context (text, file, or video).',
                        'Pick source/target languages, card count, and difficulty level when relevant.',
                        'Run generation: cards go to your Library, while lessons and programs are saved to My Lessons & Programs.',
                    ],
                },
            ],
        },
        {
            id: 'learning-labs',
            title: '3. Learning Labs',
            icon: 'fa-flask',
            color: 'text-emerald-500',
            summary: 'Language Lab (7 tabs) and YouTube Video Lab.',
            subModules: [
                {
                    id: 'language-lab-overview',
                    title: 'Language Lab: header, voices, and drafts',
                    route: '/language-lab',
                    keywords: ['language lab', 'voice', 'tutor', 'tabs', 'header', 'collapse', 'drafts'],
                    purpose:
                        'Centralize every speaking and listening practice tool with your selected language tutor.',
                    access: 'Home > Learning Labs > Language Lab (select a tutor to open the lab).',
                    steps: [
                        'Use the 7 top tabs: Chat, Conversation, Scenarios, Study, Pronunciation, Vocab, and Shadowing.',
                        'Click the "Voix du professeur" (speaker) button to select the text-to-speech voice for the active language. The full list floats cleanly above the screen.',
                        'During active exercises, the header collapses automatically to save space; click the small center toggle button to reveal it.',
                        'You can visit Settings (gear icon) and return: your tab, language, inputs, and active exercise are kept in memory.',
                    ],
                    platforms: {
                        mac: 'Uses macOS system voices. All available voices appear inside the floating popover.',
                        web: 'Available voices depend on your browser and operating system.',
                        iphone: 'If iOS reloads the PWA in the background, in-memory drafts (not saved to My Lessons) are lost.',
                    },
                },
                {
                    id: 'lab-chat-conv-scenarios',
                    title: 'Chat, Conversation, and Scenarios',
                    route: '/language-lab',
                    keywords: ['chat', 'conversation', 'scenarios', 'roleplay', 'mic', 'pin'],
                    purpose:
                        'Practice freely, run guided conversations with a summary, or play real-world roleplay scenarios.',
                    access: 'Language Lab > Chat, Conversation, or Scenarios tabs.',
                    steps: [
                        'In Chat, speak with the mic or type a message, then pin useful words from AI replies as flashcards.',
                        'In Conversation, choose a topic, speak or type, and review the final summary (which can be saved to My Lessons).',
                        'In Scenarios, pick an everyday situation to practice interactive roleplay.',
                    ],
                    troubleshooting: [
                        {
                            problem: 'My Chat messages disappear after reloading the app.',
                            solution:
                                'Draft persistence survives in-app navigation (e.g. going to Settings and back), not a full page reload.',
                        },
                    ],
                },
                {
                    id: 'lab-study',
                    title: 'Study Mode',
                    route: '/language-lab',
                    keywords: ['study', 'audio', 'mp3', 'speed', 'script', 'shadowing', 'analyze'],
                    purpose:
                        'Practice with your own audio file using adjustable playback speed, a built-in shadowing recorder, and AI vocabulary extraction.',
                    access: 'Language Lab > Study tab.',
                    steps: [
                        'Import an audio file from your device.',
                        'Adjust playback speed (x0.5, x0.75, x1, x1.25).',
                        'Use the built-in microphone button to record and replay yourself.',
                        'Paste the script into the editor and run AI analysis to generate flashcards.',
                    ],
                    troubleshooting: [
                        {
                            problem: 'What happens to my audio if I open Settings?',
                            solution:
                                'The audio file, script, speed, and your recording stay preserved while navigating. Leaving mid-recording stops the microphone cleanly.',
                        },
                    ],
                },
                {
                    id: 'lab-pronunciation',
                    title: 'Pronunciation Coach',
                    route: '/language-lab',
                    keywords: ['pronunciation', 'coach', 'challenges', 'dialogue', 'auto mode', 'shortcuts', 'import', 'recap', 'json', 'transcript'],
                    purpose:
                        'Practice aloud with similarity scoring, progressive challenges, A/B dialogues with distinct voices, and imported content.',
                    access: 'Language Lab > Pronunciation tab.',
                    steps: [
                        'Choose Random Challenges, Dialogue (Roleplay), or Practice from my content.',
                        'Configure challenge count and difficulty, or for dialogues configure exchanges, your speaker (A or B), level, and Voice B.',
                        'Under Practice from my content, import a .md/.txt file, paste a transcript (timestamps are stripped), or load a JSON file (native coach, native Shadowing, vocabulary, flashcards).',
                        'Enable Auto Mode to chain model playback, mic recording, and auto-advance.',
                        'At the end, review the recap and repeat only your weakest phrases.',
                    ],
                    shortcuts: [
                        { key: 'D', action: 'Home: Random challenges' },
                        { key: 'O', action: 'Home: Dialogue (Roleplay)' },
                        { key: 'C', action: 'Home: Practice from my content' },
                        { key: 'A', action: 'Home: Toggle auto-read mode' },
                        { key: 'Space', action: 'Exercise: Mic (start / stop)' },
                        { key: 'L', action: 'Exercise: Play model phrase' },
                        { key: 'Enter / →', action: 'Exercise: Next / Continue' },
                        { key: 'R', action: 'Exercise: Retry / Recap: Repeat weakest' },
                        { key: 'P', action: 'Exercise: Skip / Pause countdown' },
                        { key: 'N', action: 'Recap: Restart all' },
                        { key: 'Esc', action: 'Close / Quit / Finish' },
                        { key: '?', action: 'Show shortcuts help' },
                    ],
                    platforms: {
                        mac: 'Keyboard shortcuts enabled. Safari/macOS uses Apple-compatible WAV audio capture.',
                        web: 'Keyboard shortcuts enabled on desktop and hidden on touch devices.',
                        iphone: 'Speech recognition uses an audio recording fallback on iOS PWA.',
                    },
                },
                {
                    id: 'lab-vocabulary',
                    title: 'Vocabulary Lab',
                    route: '/language-lab',
                    keywords: ['vocabulary', 'theme', 'expressions', 'exercises', 'mcq', 'chat', 'flashcards'],
                    purpose:
                        'Generate a full themed sheet (words, expressions, interactive exercises, and related themes) with an embedded AI assistant.',
                    access: 'Language Lab > Vocab tab.',
                    steps: [
                        'Pick a difficulty (beginner, intermediate, advanced) and a preset or custom theme.',
                        'Click Generate vocabulary.',
                        'Switch between Words, Expressions, Exercises (MCQ, fill-in, translation, matching), and More.',
                        'Use Chat to ask follow-up questions, Save to archive in My Lessons, or Cards to launch a quiz.',
                    ],
                },
                {
                    id: 'lab-shadowing',
                    title: 'Shadowing Lab',
                    route: '/language-lab',
                    keywords: ['shadowing', 'prosody', 'listen', 'guided', 'blind', 'duration', 'recording', 'visuel rapide', 'visual', 'transcript', 'word by word'],
                    purpose:
                        'Train prosody, rhythm, and intonation in Classic mode (3 progressive phases: Active Listen, Guided Shadowing ×2, Blind Shadowing) or in Visuel rapide mode (word-by-word synchronized display and automatic repetition).',
                    access: 'Language Lab > Shadowing tab.',
                    steps: [
                        'Choose duration (Classic mode: 10, 15, or 20 min), level, and your source: Theme (or multiline pasted list), .md / .txt file, Transcript, or JSON.',
                        'Then pick your mode: "Classique (N min)" (with automatic recording in Guided and Blind phases) or "Visuel rapide".',
                        'In Visuel rapide mode: review the phrases preview (AI-generated for a theme, or read as-is for a transcript, list, file, or JSON), trim with "Commencer ici", "Arrêter ici", or checkboxes, set response time ("Calme", "Normal", "Rapide"), repetitions (×1 to ×3), and voice rate ("Lent", "Normal", "Rapide"), then click "Démarrer".',
                        'During automatic playback ("Écoutez" then "À vous"), use Space (pause), ← / → (previous / next), R (replay), or Esc (quit to settings). "← Changer de source" or "Nouveau contenu" return to the main screen.',
                        'You can also click "Sauvegarder cette source" on the main screen to reuse it later from My Lessons.',
                    ],
                    troubleshooting: [
                        {
                            problem: 'I navigated to Settings during a Shadowing session.',
                            solution:
                                'The session, current phrase, phase, and elapsed time are kept. For safety, the timer pauses and mic/audio stop.',
                        },
                    ],
                },
                {
                    id: 'video-lab',
                    title: 'Video Lab',
                    route: '/video-lab',
                    keywords: ['video', 'youtube', 'transcript', 'summary', 'flashcards', 'lesson'],
                    purpose:
                        'Analyze a YouTube video from its link to produce a detailed summary, flashcards, or a full lesson.',
                    access: 'Home > Learning Labs > Video Lab.',
                    steps: [
                        'Paste a YouTube URL (youtube.com or youtu.be).',
                        'Start analysis: Studeo attempts to fetch the transcript (or falls back to metadata).',
                        'If no transcript is found, paste it manually in the transcript modal.',
                        'Generate a summary, flashcard set, or saved lesson.',
                    ],
                },
            ],
        },
        {
            id: 'library-review',
            title: '4. Library & Review',
            icon: 'fa-book',
            color: 'text-blue-500',
            summary: 'Programs, lessons, reusable sources, flashcard sets, and spaced repetition (SRS).',
            subModules: [
                {
                    id: 'curriculum-sources',
                    title: 'My Lessons & Programs (and reusable sources)',
                    route: '/curriculum',
                    keywords: ['lessons', 'programs', 'conversations', 'vocabulary', 'shadowing', 'sources'],
                    purpose:
                        'Store all your saved content in one place: structured programs, lessons, conversations, vocabulary lists, shadowing sessions, and reusable sources.',
                    access: 'Home > Library & Review > My Lessons & Programs.',
                    steps: [
                        'Filter by tab: Programs, Lessons, Conversations, Vocabulary, Shadowing, or Sources.',
                        'Open a program to inspect its modules, generate content, or launch a quiz/challenge (a Challenge button appears on Maître Léonard programs).',
                        'In the Sources tab, reopen a saved .md, transcript, or JSON directly in Pronunciation Coach or Shadowing Lab.',
                        'Rename or delete items anytime.',
                    ],
                },
                {
                    id: 'library',
                    title: 'Quiz Library',
                    route: '/library',
                    keywords: ['library', 'flashcards', 'sets', 'import', 'quizlet', 'anki', 'json'],
                    purpose:
                        'Manage your flashcard sets, import external lists, browse built-in collections, or generate new sets with AI.',
                    access: 'Home > Library & Review > Quiz Library.',
                    steps: [
                        'Create or generate a new set, or import a file (JSON, front/back format, Quizlet export).',
                        'Filter by search or tutor, and toggle grid/list view.',
                        'Rename, preview, or delete sets before starting a quiz.',
                    ],
                },
                {
                    id: 'srs-review',
                    title: 'Assisted Review (SRS)',
                    route: '/srs',
                    keywords: ['srs', 'spaced repetition', 'due cards', 'intervals'],
                    purpose:
                        'Review flashcards right before you forget them using spaced repetition intervals.',
                    access: 'Home > Library & Review > Assisted Review (the badge shows the due card count).',
                    steps: [
                        'Open Assisted Review from Home.',
                        'Check the breakdown of due cards (New, Learning, Mastered).',
                        'Start the review session: each rating updates the next scheduled review date.',
                    ],
                },
                {
                    id: 'global-review',
                    title: 'Global review & mistakes',
                    route: '/review',
                    keywords: ['review', 'mistakes', 'table', 'full list'],
                    purpose:
                        'Browse every card in a set as a table or review only the mistakes from a quiz session.',
                    access: 'From Quiz setup (View list) or at the end of a quiz (Review mistakes).',
                    steps: [
                        'Inspect the table of questions, answers, and card types.',
                        'From the mistakes screen, relaunch a targeted quiz containing only missed cards.',
                    ],
                },
            ],
        },
        {
            id: 'training',
            title: '5. Training',
            icon: 'fa-bullseye',
            color: 'text-orange-500',
            summary: 'Multilingual quiz, exercises, conjugator/translator, and interactive challenges (drawing, music, chess, coding).',
            subModules: [
                {
                    id: 'quiz-multilingual',
                    title: 'Multilingual Quiz and results',
                    route: '/setup',
                    keywords: ['quiz', 'classic', 'mcq', 'dictation', 'cloze', 'mixed', 'survival', 'voice'],
                    purpose:
                        'Test your knowledge in your chosen language pair across multiple question types and game modes.',
                    access: 'Home > Training > Multilingual Quiz.',
                    steps: [
                        'Pick the active flashcard set and the language pair (question → answer).',
                        'Select the mode: classic, MCQ, dictation, cloze, or mixed, plus card count and shuffle.',
                        'Adjust auto-play audio and game mode (normal, survival, etc.).',
                        'After completion, inspect your score, errors, and save progress to statistics.',
                    ],
                },
                {
                    id: 'exercises',
                    title: 'Interactive exercises',
                    route: '/exercises',
                    keywords: ['exercises', 'bonus', 'practice', 'lesson'],
                    purpose:
                        'Practice a lesson or quiz with AI-generated interactive exercises.',
                    access: 'From a lesson or quiz completion screen via the bonus/interactive exercises buttons.',
                    steps: [
                        'Launch exercises from the lesson or recap screen.',
                        'Complete the prompts to finish the session.',
                    ],
                },
                {
                    id: 'conjugator-translator',
                    title: 'Conjugator & Translator',
                    route: '/conjugator',
                    keywords: ['conjugator', 'translator', 'verbs', 'repetitor', 'export', 'md', 'doc', 'cards'],
                    purpose:
                        'Conjugate verbs, translate text, maintain a local library, and export or turn entries into flashcards.',
                    access: 'Home > Training > Conjugator & Translator.',
                    steps: [
                        'Choose Conjugation, Translation, or Library.',
                        'Pick the language, enter a verb or phrase, and run the query.',
                        'Select desired forms to create flashcards or open Repetitor mode on a tense.',
                        'Export to Markdown (.md) or Document (.doc), and pick your voice in the header.',
                    ],
                },
                {
                    id: 'interactive-challenges',
                    title: 'Drawing, Music, Chess, and Coding challenges',
                    route: '/tutors',
                    keywords: ['drawing', 'music', 'chess', 'coding', 'leonard', 'melodia', 'kaspar', 'turing', 'tutorial'],
                    purpose:
                        'Practice non-language subjects through 4 dedicated interactive arenas and their tutorials.',
                    access: 'Home > AI & Tutors > Tutors Room > matching tutor card.',
                    steps: [
                        'Drawing (/drawing-challenge): click Challenge on Maître Léonard (or from a Léonard program in My Lessons & Programs).',
                        'Music (/music-challenge): click Challenge on Prof Mélodia.',
                        'Chess (/chess-challenge): click Challenge on GM Kaspar.',
                        'Coding (/coding-challenge): click Défi Code on Prof Turing.',
                        'Tutorials (/drawing-tutorial): click Tuto on any of those 4 tutor cards.',
                    ],
                },
            ],
        },
        {
            id: 'knowledge-stats',
            title: '6. Knowledge Map & Stats',
            icon: 'fa-chart-line',
            color: 'text-amber-500',
            summary: 'Interactive knowledge graph, key metrics, skills radar, and Nemesis Wall.',
            subModules: [
                {
                    id: 'knowledge-map',
                    title: 'Knowledge Map',
                    route: '/knowledge-map',
                    keywords: ['knowledge map', 'graph', 'zoom', 'nodes', 'mastery'],
                    purpose:
                        'Visualize your network of knowledge built from your flashcard sets and their mastery level.',
                    access: 'Home > Knowledge Map & Stats > Knowledge Map.',
                    steps: [
                        'Drag the canvas to pan and use the mouse wheel to zoom in or out.',
                        'Click a node to inspect its details.',
                        'The reset button at top right clears progress (with confirmation).',
                    ],
                },
                {
                    id: 'stats-dashboard',
                    title: 'Statistics & Dashboard',
                    route: '/dashboard',
                    keywords: ['stats', 'heatmap', 'radar', 'nemesis', 'achievements', 'streak', 'time'],
                    purpose:
                        'Track your consistency, accuracy, study time, and most challenging cards.',
                    access: 'Home > Knowledge Map & Stats > Statistics.',
                    steps: [
                        'Review the 4 top KPIs: current streak, total quizzes, study time, and average accuracy.',
                        'Inspect daily consistency in the activity heatmap.',
                        'Use the Nemesis Wall to launch a survival quiz targeting your toughest cards.',
                        'Check the language skills radar and your latest unlocked achievements.',
                    ],
                    options: [
                        {
                            name: 'Data source',
                            description:
                                'Computed from your quiz history and gamification data stored locally and synced through your Cloud profile.',
                        },
                    ],
                },
            ],
        },
    ],
};
