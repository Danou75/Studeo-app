import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PronunciationCoachView } from '../../components/language-lab/PronunciationCoachView';

vi.mock('../../components/language-lab/celebrations', () => ({
    celebrate: vi.fn(),
}));

const baseProps = () => ({
    activeLang: 'en-US',
    t: (k: string) => k,
    pronunciationChallenges: [],
    setPronunciationChallenges: vi.fn(),
    pronunciationType: 'challenges' as const,
    currentChallengeIndex: 0,
    setCurrentChallengeIndex: vi.fn(),
    pronunciationResult: null,
    setPronunciationResult: vi.fn(),
    isGeneratingChallenges: false,
    dialogueTopic: '',
    setDialogueTopic: vi.fn(),
    dialogueLevel: 'intermediate' as const,
    setDialogueLevel: vi.fn(),
    showTopicInput: false,
    setShowTopicInput: vi.fn(),
    generatePronunciationChallenges: vi.fn(),
    generationError: null,
    clearGenerationError: vi.fn(),
    speak: vi.fn(),
    transcript: '',
    resetTranscript: vi.fn(),
    listeningStatus: 'idle',
    startListening: vi.fn(),
    stopListening: vi.fn(),
});

describe('PronunciationCoachView (E, F, H)', () => {
    beforeEach(() => {
        localStorage.clear();
        // Marque l'aide comme vue pour éviter l'ouverture auto lors des tests ciblés
        localStorage.setItem('pronunciation_shortcuts_seen', 'true');
        Object.defineProperty(window, 'speechSynthesis', {
            value: { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [] },
            writable: true,
            configurable: true,
        });
    });

    it('affiche les 3 boutons d\'accueil avec indications <kbd> et ouvre le panneau Défis avec D', () => {
        const setShowChallengeSettings = vi.fn();
        render(
            <PronunciationCoachView
                {...baseProps()}
                setShowChallengeSettings={setShowChallengeSettings}
            />
        );

        expect(screen.getByText(/Défis aléatoires/)).toBeInTheDocument();
        expect(screen.getByText(/Dialogue \(Roleplay\)/)).toBeInTheDocument();
        expect(screen.getByText(/S'entraîner sur mes contenus/)).toBeInTheDocument();
        expect(screen.getByText('D')).toBeInTheDocument();

        fireEvent.keyDown(window, { key: 'd' });
        expect(setShowChallengeSettings).toHaveBeenCalledWith(true);
    });

    it('donne le focus au bouton Suivant quand un résultat est affiché et gère R/Entrée', () => {
        const nextChallenge = vi.fn();
        const props = baseProps();
        render(
            <PronunciationCoachView
                {...props}
                pronunciationChallenges={[{ text: 'Hello world', difficulty: 'easy' }]}
                pronunciationResult={{ score: 90, feedback: 'Excellent !' }}
                nextChallenge={nextChallenge}
            />
        );

        const nextBtn = screen.getByRole('button', { name: /Suivant/ });
        expect(nextBtn).toHaveFocus();

        fireEvent.keyDown(window, { key: 'Enter' });
        expect(nextChallenge).toHaveBeenCalledTimes(1);
    });

    it('compte uniquement les répliques de l\'utilisateur dans le total du récap en dialogue (F5)', () => {
        render(
            <PronunciationCoachView
                {...baseProps()}
                pronunciationType="dialogue"
                dialoguePrefs={{ exchanges: 2, userSpeaker: 'A', level: 'intermediate' }}
                pronunciationChallenges={[
                    { text: 'Hi', speaker: 'A', role: 'user' },
                    { text: 'Hello', speaker: 'B', role: 'ai' },
                    { text: 'How are you?', speaker: 'A', role: 'user' },
                    { text: 'Fine thanks', speaker: 'B', role: 'ai' },
                ]}
                sessionFinished={true}
                sessionResults={[
                    { index: 0, text: 'Hi', score: 90, skipped: false },
                    { index: 2, text: 'How are you?', score: 80, skipped: false },
                ]}
            />
        );

        expect(screen.getByText(/2 au total/)).toBeInTheDocument();
    });

    it('permet d’éditer la liste des défis en session active via « Éditer la liste »', () => {
        const setPronunciationChallenges = vi.fn();
        render(
            <PronunciationCoachView
                {...baseProps()}
                pronunciationChallenges={[
                    { text: 'Hello world', difficulty: 'easy', phonetic: '/həˈloʊ/' },
                    { text: 'How are you?', difficulty: 'medium' },
                ]}
                setPronunciationChallenges={setPronunciationChallenges}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: /Éditer la liste/i }));
        expect(screen.getByText('Hello world')).toBeInTheDocument();
        expect(screen.getByText('How are you?')).toBeInTheDocument();

        // Supprimer la 2e phrase et en ajouter une nouvelle
        fireEvent.click(screen.getByRole('button', { name: 'Supprimer la phrase 2' }));
        fireEvent.change(screen.getByLabelText('Nouvelle phrase'), {
            target: { value: 'Good morning!' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

        fireEvent.click(screen.getByRole('button', { name: 'Appliquer à la session' }));
        expect(setPronunciationChallenges).toHaveBeenCalledWith([
            { text: 'Hello world', difficulty: 'easy', phonetic: '/həˈloʊ/', translation: undefined },
            { text: 'Good morning!', translation: undefined },
        ]);
    });
});
