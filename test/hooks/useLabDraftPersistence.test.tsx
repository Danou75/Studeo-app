import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const { mockExecuteAIRequest } = vi.hoisted(() => ({
    mockExecuteAIRequest: vi.fn(),
}));

vi.mock('../../services/conversationService', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/conversationService')>();
    return {
        ...actual,
        executeAIRequest: mockExecuteAIRequest,
    };
});

vi.mock('../../contexts/ToastContext', () => ({
    useToast: () => ({ showToast: vi.fn() }),
}));

import { useStudyMode } from '../../components/language-lab/hooks/useStudyMode';
import { usePronunciationSource } from '../../components/language-lab/hooks/usePronunciationSource';
import { usePronunciationCoach } from '../../components/language-lab/hooks/usePronunciationCoach';
import { useShadowingMode } from '../../components/language-lab/hooks/useShadowingMode';
import { VocabularyLabTab } from '../../components/VocabularyLabTab';
import { useLabDraftStore, draftKey } from '../../stores/useLabDraftStore';

const baseConfig = {
    provider: 'gemini',
    geminiApiKey: 'AIzaFakeKeyForTests1234567890',
    geminiModel: 'gemini-pro',
};

describe('Conservation des saisies (démontage / remontage)', () => {
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];

    beforeEach(() => {
        createdUrls.length = 0;
        revokedUrls.length = 0;
        mockExecuteAIRequest.mockReset();

        Object.defineProperty(URL, 'createObjectURL', {
            writable: true,
            configurable: true,
            value: vi.fn(() => {
                const url = `blob:mock-${createdUrls.length + 1}`;
                createdUrls.push(url);
                return url;
            }),
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
            writable: true,
            configurable: true,
            value: vi.fn((url: string) => {
                revokedUrls.push(url);
            }),
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('Étude : conserve fichier audio (Blob -> URL recréée), script et vitesse', () => {
        const props = {
            t: (k: string) => k,
            showToast: vi.fn(),
            activeLang: 'en-US',
            config: baseConfig,
            tutor: null,
            onAddCards: vi.fn(),
        };

        const audioFile = new File(['fake-audio-bytes'], 'lesson.mp3', { type: 'audio/mpeg' });
        const first = renderHook(() => useStudyMode(props));

        act(() => {
            first.result.current.handleAudioUpload({
                target: { files: [audioFile] },
            } as unknown as React.ChangeEvent<HTMLInputElement>);
            first.result.current.setStudyScript('Hello, this is my study script.');
            first.result.current.setStudyPlaybackRate(0.75);
        });

        expect(first.result.current.studyAudioSrc).toBe('blob:mock-1');
        first.unmount();
        expect(revokedUrls).toContain('blob:mock-1');

        const second = renderHook(() => useStudyMode(props));
        expect(second.result.current.studyScript).toBe('Hello, this is my study script.');
        expect(second.result.current.studyPlaybackRate).toBe(0.75);
        expect(second.result.current.studyAudioSrc).toBe('blob:mock-2');

        // Effacer l'audio remet les Blobs à null et reste effacé au remontage
        act(() => {
            second.result.current.setStudyAudioSrc(null);
        });
        second.unmount();

        const third = renderHook(() => useStudyMode(props));
        expect(third.result.current.studyAudioSrc).toBeNull();
    });

    it('Coach : conserve source, exercice, position, résultats et résultats tardifs (D13)', async () => {
        const firstSource = renderHook(() => usePronunciationSource('it-IT'));
        act(() => {
            firstSource.result.current.setTab('transcript');
            firstSource.result.current.setTranscript('Ciao a tutti!');
        });
        firstSource.unmount();

        const secondSource = renderHook(() => usePronunciationSource('it-IT'));
        expect(secondSource.result.current.tab).toBe('transcript');
        expect(secondSource.result.current.transcript).toBe('Ciao a tutti!');

        // Effacer la source reste effacé
        act(() => {
            secondSource.result.current.clearAll();
        });
        secondSource.unmount();
        const thirdSource = renderHook(() => usePronunciationSource('it-IT'));
        expect(thirdSource.result.current.transcript).toBe('');

        // Génération IA tardive pendant que le composant est démonté
        let resolveAI!: (value: string) => void;
        mockExecuteAIRequest.mockImplementation(
            () => new Promise<string>((resolve) => { resolveAI = resolve; }),
        );

        const coach1 = renderHook(() =>
            usePronunciationCoach({ activeLang: 'it-IT', config: baseConfig, showToast: vi.fn() }),
        );

        let genPromise!: Promise<void>;
        act(() => {
            coach1.result.current.setChallengeTheme('Al caffè');
            genPromise = coach1.result.current.generatePronunciationChallenges('challenges');
        });

        // L'utilisateur part dans les Paramètres avant la fin de l'appel IA
        coach1.unmount();

        await act(async () => {
            resolveAI(
                JSON.stringify({
                    type: 'challenges',
                    content: [
                        { text: 'Vorrei un caffè', difficulty: 'easy', translation: 'Je voudrais un café' },
                        { text: 'Il conto per favore', difficulty: 'easy', translation: "L'addition s'il vous plaît" },
                    ],
                }),
            );
            await genPromise;
        });

        // Au retour, les défis générés sont présents dans le brouillon !
        const coach2 = renderHook(() =>
            usePronunciationCoach({ activeLang: 'it-IT', config: baseConfig, showToast: vi.fn() }),
        );
        expect(coach2.result.current.challengeTheme).toBe('Al caffè');
        expect(coach2.result.current.pronunciationChallenges).toHaveLength(2);
        expect(coach2.result.current.pronunciationChallenges[0].text).toBe('Vorrei un caffè');

        // Avancer sur la phrase 2 et vérifier la conservation de la position
        act(() => {
            coach2.result.current.verifyPronunciation('Vorrei un caffè');
            coach2.result.current.nextChallenge();
        });
        coach2.unmount();

        const coach3 = renderHook(() =>
            usePronunciationCoach({ activeLang: 'it-IT', config: baseConfig, showToast: vi.fn() }),
        );
        expect(coach3.result.current.currentChallengeIndex).toBe(1);
        expect(coach3.result.current.sessionResults).toHaveLength(1);
    });

    it('Coach : ignore le résultat tardif si quitPronunciation a été appelé entre-temps', async () => {
        let resolveAI!: (value: string) => void;
        mockExecuteAIRequest.mockImplementation(
            () => new Promise<string>((resolve) => { resolveAI = resolve; }),
        );

        const coach = renderHook(() =>
            usePronunciationCoach({ activeLang: 'en-US', config: baseConfig, showToast: vi.fn() }),
        );

        let genPromise!: Promise<void>;
        act(() => {
            genPromise = coach.result.current.generatePronunciationChallenges('challenges');
        });

        act(() => {
            coach.result.current.quitPronunciation();
        });

        await act(async () => {
            resolveAI(
                JSON.stringify({
                    type: 'challenges',
                    content: [{ text: 'Too late', difficulty: 'easy' }],
                }),
            );
            await genPromise;
        });

        expect(coach.result.current.pronunciationChallenges).toEqual([]);
        expect(coach.result.current.isGeneratingChallenges).toBe(false);
    });

    it('Shadowing : conserve session, phase, index, durée et temps écoulé avec chronomètre en pause (D12)', () => {
        const first = renderHook(() =>
            useShadowingMode({ activeLang: 'es-ES', config: baseConfig }),
        );

        act(() => {
            first.result.current.setDuration(15);
            first.result.current.loadNativeSession({
                theme: 'En el restaurante',
                targetLanguage: 'espagnol',
                level: 'intermédiaire',
                phrases: [
                    { text: 'Una mesa para dos', translation: 'Une table pour deux', priority: true },
                    { text: 'La cuenta, por favor', translation: "L'addition, s'il vous plaît", priority: false },
                ],
            });
        });

        act(() => {
            first.result.current.goNext();
            useLabDraftStore.getState().setDraft(draftKey('shadowing', 'es-ES', 'elapsedSeconds'), 42);
            useLabDraftStore.getState().setDraft(draftKey('shadowing', 'es-ES', 'phase'), 'guided');
        });
        first.unmount();

        const second = renderHook(() =>
            useShadowingMode({ activeLang: 'es-ES', config: baseConfig }),
        );
        expect(second.result.current.duration).toBe(15);
        expect(second.result.current.session?.theme).toBe('En el restaurante');
        expect(second.result.current.currentIndex).toBe(1);
        expect(second.result.current.phase).toBe('guided');
        expect(second.result.current.elapsedSeconds).toBe(42);
        expect(second.result.current.isTimerRunning).toBe(false);
        expect(second.result.current.isRecordingShadow).toBe(false);
    });

    it('Vocabulaire : conserve le thème libre et le laisse vide s’il a été effacé (R6)', () => {
        const { unmount } = render(
            <VocabularyLabTab config={baseConfig} activeLang="en-US" />,
        );

        const textarea = screen.getByPlaceholderText('Ex: La météo, Les animaux, Le sport...');
        fireEvent.change(textarea, { target: { value: 'Astronomy' } });
        unmount();

        const remount1 = render(
            <VocabularyLabTab config={baseConfig} activeLang="en-US" />,
        );
        const textarea1 = screen.getByPlaceholderText('Ex: La météo, Les animaux, Le sport...');
        expect(textarea1).toHaveValue('Astronomy');

        // Effacer volontairement le champ : l'ancienne valeur ne doit pas réapparaître
        fireEvent.change(textarea1, { target: { value: '' } });
        remount1.unmount();

        render(<VocabularyLabTab config={baseConfig} activeLang="en-US" />);
        const textarea2 = screen.getByPlaceholderText('Ex: La météo, Les animaux, Le sport...');
        expect(textarea2).toHaveValue('');
    });
});
