import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { executeAIRequest, AIRequestError } from '../../services/conversationService';

const originalFetch = globalThis.fetch;
const mockFetch = vi.fn();

beforeEach(() => {
    mockFetch.mockClear();
    globalThis.fetch = mockFetch as any;
});

afterEach(() => {
    globalThis.fetch = originalFetch;
});

const errorResponse = (status: number, body: string) =>
    ({ ok: false, status, text: async () => body }) as any;

const successResponse = (content: string) =>
    ({
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content } }] }),
    }) as any;

// Helper : exécute et récupère l'erreur levée
const expectError = async (promise: Promise<string>) => {
    let caught: any = null;
    try {
        await promise;
    } catch (e) {
        caught = e;
    }
    return caught;
};

describe('conversationService — AIRequestError (B1/B2)', () => {
    it('OpenAI 401 → AIRequestError, message inchangé, status + provider', async () => {
        mockFetch.mockResolvedValue(errorResponse(401, '{"error":"invalid key"}'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'openai', 'sk-test', 'gpt-4o')
        );
        expect(e).toBeInstanceOf(AIRequestError);
        expect(e).toBeInstanceOf(Error);
        expect(e.provider).toBe('openai');
        expect(e.status).toBe(401);
        expect(e.message).toBe(`openai Error: {"error":"invalid key"}`);
    });

    it('Mistral 403 → AIRequestError, message inchangé, status + provider', async () => {
        mockFetch.mockResolvedValue(errorResponse(403, 'Forbidden'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'mistral', 'sk-test', 'mistral-small')
        );
        expect(e).toBeInstanceOf(AIRequestError);
        expect(e.provider).toBe('mistral');
        expect(e.status).toBe(403);
        expect(e.message).toBe(`mistral Error: Forbidden`);
    });

    it('OpenRouter 429 → AIRequestError, message inchangé, status + provider', async () => {
        mockFetch.mockResolvedValue(errorResponse(429, 'rate limited'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'openrouter', 'sk-test', 'openai/gpt-4o')
        );
        expect(e).toBeInstanceOf(AIRequestError);
        expect(e.provider).toBe('openrouter');
        expect(e.status).toBe(429);
        expect(e.message).toBe(`OpenRouter Error: rate limited`);
    });

    it('Anthropic 404 → AIRequestError, message inchangé, status + provider', async () => {
        mockFetch.mockResolvedValue(errorResponse(404, 'model not found'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'anthropic', 'sk-test', 'claude-3-haiku')
        );
        expect(e).toBeInstanceOf(AIRequestError);
        expect(e.provider).toBe('anthropic');
        expect(e.status).toBe(404);
        expect(e.message).toBe(`Anthropic Error: model not found`);
    });

    it('Gemini 500 → AIRequestError, message inchangé, status + provider', async () => {
        mockFetch.mockResolvedValue(errorResponse(500, 'internal error'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'gemini', 'sk-test', 'gemini-pro')
        );
        expect(e).toBeInstanceOf(AIRequestError);
        expect(e.provider).toBe('gemini');
        expect(e.status).toBe(500);
        expect(e.message).toBe(`Gemini Error: internal error`);
    });

    it('Local 502 → AIRequestError, message inchangé, status + provider', async () => {
        mockFetch.mockResolvedValue(errorResponse(502, 'bad gateway'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'local', undefined, 'llama2', 'http://localhost:11434')
        );
        expect(e).toBeInstanceOf(AIRequestError);
        expect(e.provider).toBe('local');
        expect(e.status).toBe(502);
        expect(e.message).toBe(`Local AI Error: bad gateway`);
    });

    it('corps de réponse conservé dans e.body', async () => {
        mockFetch.mockResolvedValue(errorResponse(500, 'détail technique'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'gemini', 'sk-test', 'gemini-pro')
        );
        expect((e as AIRequestError).body).toBe('détail technique');
    });

    it('réponse ouverte (ok) retourne le contenu — pas de régression', async () => {
        mockFetch.mockResolvedValue(successResponse('Bonjour le monde'));
        const result = await executeAIRequest(
            [{ role: 'user', content: 'hi' }],
            'openai',
            'sk-test',
            'gpt-4o'
        );
        expect(result).toBe('Bonjour le monde');
    });

    it('clé API manquante → Error classique (message identique, pas de fetch)', async () => {
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'openai')
        );
        expect(e).toBeInstanceOf(Error);
        expect(e.message).toBe('Clé API openai manquante.');
        expect(mockFetch).not.toHaveBeenCalled();
    });

    it('fetch rejet (réseau) → erreur remonte telle quelle', async () => {
        mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));
        const e = await expectError(
            executeAIRequest([{ role: 'user', content: 'hi' }], 'gemini', 'sk-test', 'gemini-pro')
        );
        expect(e).toBeInstanceOf(TypeError);
        expect(e.message).toBe('Failed to fetch');
    });
});
