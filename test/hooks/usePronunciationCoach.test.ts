import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock hoisté : la factory de vi.mock est hoistée avant les déclarations du module.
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

import { AIRequestError } from '../../services/conversationService';
import { usePronunciationCoach } from '../../components/language-lab/hooks/usePronunciationCoach';

const mockShowToast = vi.fn();

const validChallengesJson = (type: 'challenges' | 'dialogue' = 'challenges') =>
    JSON.stringify({
        type,
        content: [
            {
                text: 'Hello world',
                phonetic: '/həˈloʊ/',
                difficulty: 'easy',
                translation: 'Bonjour le monde',
            },
        ],
    });

const baseConfig = {
    provider: 'gemini',
    geminiApiKey: 'AIzaFakeKeyForTests1234567890',
    geminiModel: 'gemini-pro',
};

const renderCoach = (config: any = baseConfig) =>
    renderHook(() =>
        usePronunciationCoach({
            activeLang: 'Anglais',
            config,
            showToast: mockShowToast,
        }),
    );

const sourcePayload = (overrides: Partial<any> = {}) => ({
    kind: 'md' as const,
    label: 'Mon fichier',
    text: 'Première phrase. Deuxième phrase.',
    truncated: false,
    ...overrides,
});

beforeEach(() => {
    mockExecuteAIRequest.mockReset();
    mockShowToast.mockReset();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});

afterEach(() => {
    vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Succès (défis, dialogue, source, natif, telles quelles)
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — succès', () => {
    it('succès : défis aléatoires', async () => {
        mockExecuteAIRequest.mockResolvedValue(validChallengesJson('challenges'));
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges('challenges');
        });

        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(1);
        expect(result.current.pronunciationChallenges).toHaveLength(1);
        expect(result.current.pronunciationChallenges[0].text).toBe('Hello world');
        expect(result.current.pronunciationType).toBe('challenges');
        expect(result.current.generationError).toBeNull();
    });

    it('succès : dialogue (type conservé)', async () => {
        mockExecuteAIRequest.mockResolvedValue(
            JSON.stringify({
                type: 'dialogue',
                content: [
                    { text: 'Hi there!', translation: 'Salut !', role: 'ai', speaker: 'A' },
                    { text: 'Hello!', translation: 'Bonjour !', role: 'user', speaker: 'B' },
                ],
            }),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges('dialogue');
        });

        expect(result.current.pronunciationChallenges).toHaveLength(2);
        expect(result.current.pronunciationType).toBe('dialogue');
        expect(result.current.generationError).toBeNull();
    });

    it('succès : génération depuis une source (mode ai)', async () => {
        mockExecuteAIRequest.mockResolvedValue(validChallengesJson('challenges'));
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('ai', sourcePayload());
        });

        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(1);
        expect(result.current.pronunciationChallenges).toHaveLength(1);
        // Le prompt envoyé contient bien le texte source encadré (D12)
        const messages = mockExecuteAIRequest.mock.calls[0][0];
        expect(messages[1].content).toContain('Première phrase.');
    });

    it('JSON natif coach : chargement direct sans appel IA', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('native', sourcePayload({
                kind: 'coach-native',
                text: '',
                json: { content: [{ text: 'Bonjour', translation: 'Hello', difficulty: 'easy' }] },
            }));
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.pronunciationChallenges).toHaveLength(1);
        expect(result.current.pronunciationChallenges[0].text).toBe('Bonjour');
    });

    it('JSON natif coach dialogue sans role : alternance user/ai et speaker A/B (Modif 4 / D12)', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('native', sourcePayload({
                kind: 'coach-native',
                text: '',
                json: {
                    type: 'dialogue',
                    content: [{ text: 'Hi there!' }, { text: 'Hello!' }, { text: 'How are you?' }],
                },
            }));
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.pronunciationType).toBe('dialogue');
        expect(result.current.pronunciationChallenges.map((c) => c.role)).toEqual(['user', 'ai', 'user']);
        expect(result.current.pronunciationChallenges.map((c) => c.speaker)).toEqual(['A', 'B', 'A']);
    });

    it('JSON natif Shadowing : chargement direct sans appel IA', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('native', sourcePayload({
                kind: 'shadowing-native',
                text: '',
                json: { phrases: [{ text: 'Good morning', translation: 'Bonjour', phonetic: '/ɡʊd ˈmɔːnɪŋ/' }] },
            }));
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.pronunciationChallenges).toHaveLength(1);
        expect(result.current.pronunciationChallenges[0].text).toBe('Good morning');
    });

    it('« telles quelles » : découpage sans appel IA', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('as-is', sourcePayload());
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.pronunciationChallenges).toHaveLength(2);
        expect(result.current.pronunciationChallenges[0].text).toBe('Première phrase.');
    });
    it('« telles quelles » : signale les phrases ignorées (R13)', async () => {
        const { result } = renderCoach();
        const text = 'a. Hello. Hello. ' + 'x'.repeat(201) + '. Bonjour.';

        await act(async () => {
            await result.current.generateFromSource('as-is', sourcePayload({ text }));
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.pronunciationChallenges).toHaveLength(2);
        expect(mockShowToast).toHaveBeenCalledWith(
            expect.stringContaining('3 phrases ignorées'),
            'info',
        );
    });

});

// ---------------------------------------------------------------------------
// Pré-vérifications — aucune requête
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — pré-vérifications (aucune requête)', () => {
    it('clé API manquante → MISSING_API_KEY, aucune requête', async () => {
        const { result } = renderCoach({ ...baseConfig, geminiApiKey: '' });

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.generationError?.code).toBe('MISSING_API_KEY');
        expect(mockShowToast).toHaveBeenCalledWith('Clé API manquante', 'error');
    });

    it('hors ligne → NETWORK_OFFLINE, aucune requête', async () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.generationError?.code).toBe('NETWORK_OFFLINE');
    });

    it('modèle manquant → MISSING_MODEL, aucune requête', async () => {
        const { result } = renderCoach({ ...baseConfig, geminiModel: '' });

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.generationError?.code).toBe('MISSING_MODEL');
    });

    it('serveur local sans URL → LOCAL_URL_MISSING, aucune requête', async () => {
        const { result } = renderCoach({
            provider: 'local',
            localModelName: 'llama2',
            localApiUrl: '',
        });

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.generationError?.code).toBe('LOCAL_URL_MISSING');
    });
});

// ---------------------------------------------------------------------------
// Erreurs HTTP / réseau (une assertion par cas du §5.1)
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — erreurs HTTP et réseau', () => {
    it('401 → INVALID_API_KEY', async () => {
        mockExecuteAIRequest.mockRejectedValue(
            new AIRequestError('Gemini Error: 401', 'gemini', 401, 'Unauthorized'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('INVALID_API_KEY');
        expect(mockShowToast).toHaveBeenCalledWith('Clé API refusée', 'error');
    });

    it('429 → QUOTA_EXCEEDED', async () => {
        mockExecuteAIRequest.mockRejectedValue(
            new AIRequestError('Gemini Error: 429', 'gemini', 429, 'Quota exceeded'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('QUOTA_EXCEEDED');
    });

    it('404 → MODEL_NOT_FOUND', async () => {
        mockExecuteAIRequest.mockRejectedValue(
            new AIRequestError('Gemini Error: 404', 'gemini', 404, 'Not Found'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('MODEL_NOT_FOUND');
    });

    it('503 → PROVIDER_UNAVAILABLE', async () => {
        mockExecuteAIRequest.mockRejectedValue(
            new AIRequestError('Gemini Error: 503', 'gemini', 503, 'Overloaded'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('PROVIDER_UNAVAILABLE');
    });

    it('TypeError réseau → NETWORK_ERROR', async () => {
        mockExecuteAIRequest.mockRejectedValue(new TypeError('Failed to fetch'));
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('NETWORK_ERROR');
    });
});

// ---------------------------------------------------------------------------
// Erreurs de réponse IA — fin de l'échec silencieux
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — erreurs de réponse IA', () => {
    it('réponse vide → EMPTY_RESPONSE', async () => {
        mockExecuteAIRequest.mockResolvedValue('   ');
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('EMPTY_RESPONSE');
        expect(result.current.pronunciationChallenges).toHaveLength(0);
    });

    it('sans JSON → NO_JSON', async () => {
        mockExecuteAIRequest.mockResolvedValue('Juste du texte libre, aucune accolade');
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('NO_JSON');
    });

    it('réponse tronquée → RESPONSE_TRUNCATED', async () => {
        mockExecuteAIRequest.mockResolvedValue('{"content": [{"text": "Hello"');
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('RESPONSE_TRUNCATED');
    });

    it('JSON invalide → INVALID_JSON', async () => {
        mockExecuteAIRequest.mockResolvedValue('{"content": [}');
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('INVALID_JSON');
    });

    it('structure inattendue → INVALID_STRUCTURE', async () => {
        mockExecuteAIRequest.mockResolvedValue('{"foo": "bar"}');
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('INVALID_STRUCTURE');
    });

    it('contenu vide → EMPTY_CONTENT', async () => {
        mockExecuteAIRequest.mockResolvedValue('{"content": []}');
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.code).toBe('EMPTY_CONTENT');
    });

    it('generationError est remis à null au début de la tentative suivante', async () => {
        mockExecuteAIRequest.mockRejectedValueOnce(
            new AIRequestError('Gemini Error: 401', 'gemini', 401, 'Unauthorized'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });
        expect(result.current.generationError?.code).toBe('INVALID_API_KEY');

        mockExecuteAIRequest.mockResolvedValueOnce(validChallengesJson());
        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError).toBeNull();
        expect(result.current.pronunciationChallenges).toHaveLength(1);
    });

    it('clearGenerationError remet generationError à null', async () => {
        mockExecuteAIRequest.mockRejectedValueOnce(
            new AIRequestError('Gemini Error: 429', 'gemini', 429, 'Quota'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });
        expect(result.current.generationError?.code).toBe('QUOTA_EXCEEDED');

        act(() => {
            result.current.clearGenerationError();
        });
        expect(result.current.generationError).toBeNull();
    });

    it('le détail technique de generationError est nettoyé (aucune clé en clair)', async () => {
        mockExecuteAIRequest.mockRejectedValue(
            new AIRequestError(
                'Gemini Error: 401',
                'gemini',
                401,
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=AIzaSecretLeak123',
            ),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges();
        });

        expect(result.current.generationError?.technical).not.toContain('AIzaSecretLeak123');
        expect(result.current.generationError?.technical).toContain('[REDACTED]');
    });
});

// ---------------------------------------------------------------------------
// Réessayer — rejoue la bonne demande
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — Réessayer', () => {
    it('retryLastGeneration rejoue la même demande de défis', async () => {
        mockExecuteAIRequest.mockRejectedValueOnce(
            new AIRequestError('Gemini Error: 503', 'gemini', 503, 'Overloaded'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges('challenges');
        });
        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(1);

        mockExecuteAIRequest.mockResolvedValueOnce(validChallengesJson());
        await act(async () => {
            await result.current.retryLastGeneration();
        });

        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(2);
        expect(result.current.pronunciationChallenges).toHaveLength(1);
        expect(result.current.generationError).toBeNull();
    });

    it('retryLastGeneration rejoue une demande de dialogue', async () => {
        mockExecuteAIRequest.mockRejectedValueOnce(
            new AIRequestError('Gemini Error: 503', 'gemini', 503, 'Overloaded'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges('dialogue');
        });

        mockExecuteAIRequest.mockResolvedValueOnce(
            JSON.stringify({ type: 'dialogue', content: [{ text: 'Hi!', role: 'ai', speaker: 'A' }] }),
        );
        await act(async () => {
            await result.current.retryLastGeneration();
        });

        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(2);
        const firstUserMsg = mockExecuteAIRequest.mock.calls[0][0][1].content;
        const secondUserMsg = mockExecuteAIRequest.mock.calls[1][0][1].content;
        expect(firstUserMsg).toBe(secondUserMsg);
        expect(secondUserMsg).toContain('échanges');
        expect(result.current.pronunciationType).toBe('dialogue');
    });

    it('retryLastGeneration rejoue une demande depuis une source', async () => {
        mockExecuteAIRequest.mockRejectedValueOnce(
            new AIRequestError('Gemini Error: 503', 'gemini', 503, 'Overloaded'),
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('ai', sourcePayload());
        });
        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(1);

        mockExecuteAIRequest.mockResolvedValueOnce(validChallengesJson());
        await act(async () => {
            await result.current.retryLastGeneration();
        });

        expect(mockExecuteAIRequest).toHaveBeenCalledTimes(2);
        const firstUserMsg = mockExecuteAIRequest.mock.calls[0][0][1].content;
        const secondUserMsg = mockExecuteAIRequest.mock.calls[1][0][1].content;
        expect(secondUserMsg).toBe(firstUserMsg);
        expect(secondUserMsg).toContain('Première phrase.');
    });
});

// ---------------------------------------------------------------------------
// Validation de la source importée (C12) — SOURCE_EMPTY / SOURCE_TOO_SHORT
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — validation de la source importée (C12)', () => {
    it('source vide → SOURCE_EMPTY, aucune requête', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('ai', sourcePayload({ text: '   ' }));
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.generationError?.code).toBe('SOURCE_EMPTY');
    });

    it('source trop courte (< 10 caractères) → SOURCE_TOO_SHORT, aucune requête', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource('as-is', sourcePayload({ text: 'Salut' }));
        });

        expect(mockExecuteAIRequest).not.toHaveBeenCalled();
        expect(result.current.generationError?.code).toBe('SOURCE_TOO_SHORT');
    });
});

// ---------------------------------------------------------------------------
// Modif 3 — skipChallenge, sessionResults, récap & repeatWeakest
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — récap, skip et répétition des plus faibles', () => {
    it('enregistre sessionResults, remplace le score en cas de répétition, et passe à sessionFinished en fin de session', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource(
                'as-is',
                sourcePayload({ text: 'Bonjour le monde. Comment ça va.' })
            );
        });

        expect(result.current.pronunciationChallenges).toHaveLength(2);
        expect(result.current.sessionFinished).toBe(false);

        // 1ère tentative faible sur index 0, puis répétition réussie → doit remplacer
        act(() => {
            result.current.verifyPronunciation('xyz');
        });
        expect(result.current.sessionResults[0].score).toBeLessThan(70);

        act(() => {
            result.current.verifyPronunciation('Bonjour le monde');
        });
        expect(result.current.sessionResults).toHaveLength(1);
        expect(result.current.sessionResults[0].score).toBeGreaterThanOrEqual(90);

        // Passer à la phrase suivante et la passer (skip)
        act(() => {
            result.current.nextChallenge();
        });
        expect(result.current.currentChallengeIndex).toBe(1);

        act(() => {
            result.current.skipChallenge();
        });
        expect(result.current.sessionFinished).toBe(true);
        expect(result.current.pronunciationChallenges).toHaveLength(2);
        expect(result.current.sessionResults[1]).toEqual({
            index: 1,
            text: 'Comment ça va.',
            score: null,
            skipped: true,
        });
    });

    it('repeatWeakest relance uniquement les phrases avec un score < 70', async () => {
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generateFromSource(
                'as-is',
                sourcePayload({ text: 'Première phrase. Deuxième phrase.' })
            );
        });

        // Index 0 : bon score
        act(() => {
            result.current.verifyPronunciation('Première phrase');
        });
        act(() => {
            result.current.nextChallenge();
        });

        // Index 1 : mauvais score
        act(() => {
            result.current.verifyPronunciation('rien à voir');
        });
        act(() => {
            result.current.nextChallenge();
        });

        expect(result.current.sessionFinished).toBe(true);

        act(() => {
            result.current.repeatWeakest();
        });

        expect(result.current.sessionFinished).toBe(false);
        expect(result.current.currentChallengeIndex).toBe(0);
        expect(result.current.pronunciationChallenges).toHaveLength(1);
        expect(result.current.pronunciationChallenges[0].text).toBe('Deuxième phrase.');
    });
});

// ---------------------------------------------------------------------------
// Modif 4 — Options de génération (D22 : difficulté forcée, nombre)
// ---------------------------------------------------------------------------

describe('usePronunciationCoach — options de génération (Modif 4)', () => {
    it('force la difficulté et affiche un toast si le nombre reçu est inférieur au demandé', async () => {
        mockExecuteAIRequest.mockResolvedValueOnce(
            JSON.stringify({
                type: 'challenges',
                content: [
                    { text: 'One.', difficulty: 'easy' },
                    { text: 'Two.', difficulty: 'medium' },
                ],
            })
        );
        const { result } = renderCoach();

        await act(async () => {
            await result.current.generatePronunciationChallenges('challenges', {
                theme: 'Voyage',
                count: 5,
                difficulty: 'hard',
            });
        });

        expect(result.current.pronunciationChallenges).toHaveLength(2);
        expect(result.current.pronunciationChallenges.every((c) => c.difficulty === 'hard')).toBe(true);
        expect(mockShowToast).toHaveBeenCalledWith(expect.stringContaining('2 défis au lieu de 5'), 'info');
    });
});
