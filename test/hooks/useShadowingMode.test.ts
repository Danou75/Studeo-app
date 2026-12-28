import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const { mockExecuteAIRequest, mockShowToast } = vi.hoisted(() => ({
    mockExecuteAIRequest: vi.fn(),
    mockShowToast: vi.fn(),
}));

vi.mock('../../services/conversationService', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/conversationService')>();
    return {
        ...actual,
        executeAIRequest: mockExecuteAIRequest,
    };
});

vi.mock('../../contexts/ToastContext', () => ({
    useToast: () => ({ showToast: mockShowToast }),
}));

import { useShadowingMode } from '../../components/language-lab/hooks/useShadowingMode';
import { useLabDraftStore } from '../../stores/useLabDraftStore';

const baseConfig = {
    provider: 'gemini',
    geminiApiKey: 'AIzaFakeKeyForTests1234567890',
    geminiModel: 'gemini-pro',
};

const samplePhrasesJson = (wrappedInMarkdown = false) => {
    const payload = JSON.stringify({
        theme: 'Au restaurant',
        targetLanguage: 'italien',
        level: 'intermédiaire',
        phrases: [
            { text: 'Buongiorno!', translation: 'Bonjour !', phonetic: '/bwonˈdʒorno/', priority: true },
            { text: 'Un tavolo per due.', translation: 'Une table pour deux.', priority: true },
            { text: 'Il conto, per favore.', translation: 'L’addition, s’il vous plaît.', priority: false },
            { text: '   ', translation: 'Ignorée car vide', priority: false },
        ],
    });
    return wrappedInMarkdown ? `\`\`\`json\n${payload}\n\`\`\`` : payload;
};

describe('useShadowingMode — tests de caractérisation de generate', () => {
    beforeEach(() => {
        useLabDraftStore.getState().resetAll();
        mockExecuteAIRequest.mockReset();
        mockShowToast.mockReset();
    });

    it('avertit et n’appelle pas l’IA si le thème est vide', async () => {
        const { result } = renderHook(() =>
            useShadowingMode({ activeLang: 'it', config: baseConfig }),
        );

        await act(async () => {
            await result.current.generate('   ', 'intermédiaire');
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(mockShowToast).toHaveBeenCalledWith('Veuillez choisir un thème', 'warning');
    });

    it('génère une session Classique depuis un thème et construit la file avec répétitions', async () => {
        mockExecuteAIRequest.mockResolvedValueOnce(samplePhrasesJson(true));

        const { result } = renderHook(() =>
            useShadowingMode({ activeLang: 'it', config: baseConfig }),
        );

        await act(async () => {
            await result.current.generate('Au restaurant', 'intermédiaire');
        });

        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(1);
        const [messages] = mockExecuteAIRequest.mock.calls[0];
        expect(messages[0].content).toContain('italien');
        expect(messages[1].content).toContain('EXACTEMENT 8 expressions');
        expect(messages[1].content).toContain('Au restaurant');

        expect(result.current.session).toMatchObject({
            theme: 'Au restaurant',
            targetLanguage: 'italien',
            level: 'intermédiaire',
        });
        // La phrase vide est filtrée (3 phrases valides)
        expect(result.current.session?.phrases).toHaveLength(3);
        // Pour 10 min, targetCount = 12 : 3 phrases + 9 répétitions des phrases prioritaires
        expect(result.current.sessionQueue).toHaveLength(12);
        expect(result.current.sessionQueue.slice(3).every((p) => p.isRepetition)).toBe(true);
        expect(result.current.currentIndex).toBe(0);
        expect(result.current.elapsedSeconds).toBe(0);
        expect(result.current.isGenerating).toBe(false);
        expect(mockShowToast).toHaveBeenCalledWith(
            'Session 10 min — 3 phrases + 9 révisions ✓',
            'success',
        );
    });

    it('utilise le prompt contextuel quand sourceContext est fourni', async () => {
        mockExecuteAIRequest.mockResolvedValueOnce(samplePhrasesJson(false));

        const { result } = renderHook(() =>
            useShadowingMode({ activeLang: 'en', config: baseConfig }),
        );

        await act(async () => {
            await result.current.generate('Mon fichier', 'débutant', {
                text: 'Hello there. How are you?',
                label: 'notes.md',
            });
        });

        const [messages] = mockExecuteAIRequest.mock.calls[0];
        expect(messages[0].content).toContain('anglais');
        expect(messages[1].content).toContain('Source : notes.md');
        expect(messages[1].content).toContain('Hello there. How are you?');
    });

    it('gère une réponse sans JSON valide sans planter et remet isGenerating à false', async () => {
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        mockExecuteAIRequest.mockResolvedValueOnce('Réponse texte sans JSON');

        const { result } = renderHook(() =>
            useShadowingMode({ activeLang: 'it', config: baseConfig }),
        );

        await act(async () => {
            await result.current.generate('Au restaurant', 'intermédiaire');
        });

        expect(result.current.session).toBeNull();
        expect(result.current.isGenerating).toBe(false);
        expect(mockShowToast).toHaveBeenCalledWith('Erreur lors de la génération. Réessayez.', 'error');
        errSpy.mockRestore();
    });

    it('ignore une réponse tardive après quitSession', async () => {
        let resolveFirst!: (val: string) => void;
        mockExecuteAIRequest.mockImplementationOnce(
            () => new Promise<string>((resolve) => { resolveFirst = resolve; }),
        );

        const { result } = renderHook(() =>
            useShadowingMode({ activeLang: 'it', config: baseConfig }),
        );

        let genPromise!: Promise<void>;
        act(() => {
            genPromise = result.current.generate('Au restaurant', 'intermédiaire');
        });

        act(() => {
            result.current.quitSession();
        });

        await act(async () => {
            resolveFirst(samplePhrasesJson(false));
            await genPromise;
        });

        expect(result.current.session).toBeNull();
        expect(result.current.isGenerating).toBe(false);
    });
});
