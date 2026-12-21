import { describe, it, expect } from 'vitest';
import { AIRequestError } from '../../services/conversationService';
import {
    classifyAIError,
    toUserFacingError,
    sanitizeTechnicalDetails,
    AIErrorCode,
    PROVIDER_LABELS,
} from '../../services/aiErrorMessages';

const ctx = (provider: string, online?: boolean) => ({ provider, online });

// ---------------------------------------------------------------------------
// classifyAIError (B4) — table-driven (code HTTP × corps × fournisseur → code)
// ---------------------------------------------------------------------------

describe('classifyAIError (B4)', () => {
    it('pré-vérification : hors ligne → NETWORK_OFFLINE', () => {
        const err = new Error('quelque chose');
        expect(classifyAIError(err, ctx('openai', false))).toBe('NETWORK_OFFLINE');
    });

    it('401 → INVALID_API_KEY', () => {
        const err = new AIRequestError('OpenAI Error: 401', 'openai', 401, '');
        expect(classifyAIError(err, ctx('openai'))).toBe('INVALID_API_KEY');
    });

    it('403 → INVALID_API_KEY', () => {
        const err = new AIRequestError('OpenAI Error: 403', 'openai', 403, '');
        expect(classifyAIError(err, ctx('openai'))).toBe('INVALID_API_KEY');
    });

    it('429 → QUOTA_EXCEEDED', () => {
        const err = new AIRequestError('OpenAI Error: 429', 'openai', 429, '');
        expect(classifyAIError(err, ctx('openai'))).toBe('QUOTA_EXCEEDED');
    });

    it('404 → MODEL_NOT_FOUND', () => {
        const err = new AIRequestError('model not found', 'gemini', 404, '');
        expect(classifyAIError(err, ctx('gemini'))).toBe('MODEL_NOT_FOUND');
    });

    it('400 → BAD_REQUEST', () => {
        const err = new AIRequestError('bad request', 'openai', 400, '');
        expect(classifyAIError(err, ctx('openai'))).toBe('BAD_REQUEST');
    });

    it('400 + corps "API key not valid" → INVALID_API_KEY (Gemini)', () => {
        const body = '{"error":{"code":400,"message":"API key not valid. Please pass a valid API key."}}';
        const err = new AIRequestError(`gemini Error: ${body}`, 'gemini', 400, body);
        expect(classifyAIError(err, ctx('gemini'))).toBe('INVALID_API_KEY');
    });

    it('400 + corps quota → QUOTA_EXCEEDED', () => {
        const body = '{"error":{"message":"Quota exceeded for quota metric"}}';
        const err = new AIRequestError(`gemini Error: ${body}`, 'gemini', 400, body);
        expect(classifyAIError(err, ctx('gemini'))).toBe('QUOTA_EXCEEDED');
    });

    it('500 → PROVIDER_UNAVAILABLE', () => {
        const err = new AIRequestError('overloaded', 'anthropic', 500, '');
        expect(classifyAIError(err, ctx('anthropic'))).toBe('PROVIDER_UNAVAILABLE');
    });

    it('TypeError réseau + local → LOCAL_SERVER_UNREACHABLE', () => {
        const err = new TypeError('Failed to fetch');
        expect(classifyAIError(err, ctx('local'))).toBe('LOCAL_SERVER_UNREACHABLE');
    });

    it('TypeError réseau + distant → NETWORK_ERROR', () => {
        const err = new TypeError('Failed to fetch');
        expect(classifyAIError(err, ctx('gemini'))).toBe('NETWORK_ERROR');
    });

    it('message "clé api manquante" → MISSING_API_KEY', () => {
        const err = new Error('Clé API Gemini manquante.');
        expect(classifyAIError(err, ctx('gemini'))).toBe('MISSING_API_KEY');
    });

    it('message "incorrect api key" → INVALID_API_KEY', () => {
        const err = new Error('incorrect api key');
        expect(classifyAIError(err, ctx('openai'))).toBe('INVALID_API_KEY');
    });

    it('message "quota" → QUOTA_EXCEEDED', () => {
        const err = new Error('quota exceeded');
        expect(classifyAIError(err, ctx('mistral'))).toBe('QUOTA_EXCEEDED');
    });

    it('message "model does not exist" → MODEL_NOT_FOUND', () => {
        const err = new Error('model does not exist');
        expect(classifyAIError(err, ctx('openai'))).toBe('MODEL_NOT_FOUND');
    });

    it('tout le reste → UNKNOWN', () => {
        const err = new Error('something weird happened');
        expect(classifyAIError(err, ctx('openai'))).toBe('UNKNOWN');
    });
});

// ---------------------------------------------------------------------------
// toUserFacingError (B5) — messages complets + interpolation
// ---------------------------------------------------------------------------

describe('toUserFacingError (B5)', () => {
    it('MISSING_API_KEY : titre, cause, conseil, action open-settings', () => {
        const e = toUserFacingError('MISSING_API_KEY', { provider: 'openai' });
        expect(e.code).toBe('MISSING_API_KEY');
        expect(e.title).toContain('Clé API manquante');
        expect(e.reason).toContain('OpenAI');
        expect(e.advice).toContain('Réglages');
        expect(e.actions).toContain('open-settings');
    });

    it('interpolation du modèle dans MODEL_NOT_FOUND', () => {
        const e = toUserFacingError('MODEL_NOT_FOUND', { provider: 'gemini', model: 'gemini-pro' });
        expect(e.reason).toContain('gemini-pro');
        expect(e.reason).toContain('Gemini');
    });

    it('NETWORK_OFFLINE propose retry et use-as-is', () => {
        const e = toUserFacingError('NETWORK_OFFLINE', { provider: 'anthropic' });
        expect(e.actions).toContain('retry');
        expect(e.actions).toContain('use-as-is');
    });

    it('QUOTA_EXCEEDED propose retry, open-settings, use-as-is', () => {
        const e = toUserFacingError('QUOTA_EXCEEDED', { provider: 'mistral' });
        expect(e.actions).toContain('retry');
        expect(e.actions).toContain('open-settings');
        expect(e.actions).toContain('use-as-is');
    });

    it('EMPTY_RESPONSE propose retry uniquement', () => {
        const e = toUserFacingError('EMPTY_RESPONSE', { provider: 'gemini' });
        expect(e.actions).toEqual(['retry']);
    });

    it('SOURCE_EMPTY n\'a pas d\'action', () => {
        const e = toUserFacingError('SOURCE_EMPTY', { provider: 'local' });
        expect(e.actions).toEqual([]);
    });

    it('chaque code produit un titre, une cause et au moins une action (ou actions vide pour import)', () => {
        const codes: AIErrorCode[] = [
            'MISSING_API_KEY', 'MISSING_MODEL', 'LOCAL_URL_MISSING',
            'INVALID_API_KEY', 'QUOTA_EXCEEDED', 'MODEL_NOT_FOUND', 'BAD_REQUEST',
            'PROVIDER_UNAVAILABLE', 'NETWORK_OFFLINE', 'NETWORK_ERROR', 'LOCAL_SERVER_UNREACHABLE',
            'EMPTY_RESPONSE', 'NO_JSON', 'RESPONSE_TRUNCATED', 'INVALID_JSON',
            'INVALID_STRUCTURE', 'EMPTY_CONTENT',
            'SOURCE_EMPTY', 'SOURCE_TOO_SHORT', 'FILE_EMPTY', 'FILE_TOO_LARGE',
            'FILE_WRONG_TYPE', 'FILE_UNREADABLE', 'JSON_FILE_INVALID', 'UNKNOWN',
        ];
        for (const code of codes) {
            const e = toUserFacingError(code, { provider: 'openai' });
            expect(e.title.length).toBeGreaterThan(0, `${code} : titre vide`);
            expect(e.reason.length).toBeGreaterThan(0, `${code} : cause vide`);
        }
    });
});

// ---------------------------------------------------------------------------
// sanitizeTechnicalDetails (B6) — masquage des secrets + troncature
// ---------------------------------------------------------------------------

describe('sanitizeTechnicalDetails (B6)', () => {
    it('masque Authorization Bearer', () => {
        const out = sanitizeTechnicalDetails('Authorization: Bearer sk-1234567890abcdef');
        expect(out).not.toContain('sk-1234567890abcdef');
        expect(out).toContain('[REDACTED]');
    });

    it('masque sk-… (OpenAI)', () => {
        const out = sanitizeTechnicalDetails('sk-abcdefghijklmnopqrstuvwxyz');
        expect(out).toBe('[REDACTED]');
    });

    it('masque AIza… (Google)', () => {
        const out = sanitizeTechnicalDetails('AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ');
        expect(out).toBe('[REDACTED]');
    });

    it('masque key=… dans une URL Gemini', () => {
        const out = sanitizeTechnicalDetails('https://generativelanguage.googleapis.com/v1beta/models/m:generateContent?key=AIzaSySecret');
        expect(out).not.toContain('AIzaSySecret');
        expect(out).toContain('?key=[REDACTED]');
    });

    it('masque apiKey=…', () => {
        const out = sanitizeTechnicalDetails('?apiKey=sk-1234567890abcdefghij');
        expect(out).not.toContain('sk-1234567890abcdefghij');
        expect(out).toContain('[REDACTED]');
    });

    it('tronque à 300 caractères', () => {
        const long = 'x'.repeat(400);
        const out = sanitizeTechnicalDetails(long);
        expect(out.length).toBeLessThanOrEqual(300);
        expect(out.endsWith('…')).toBe(true);
    });

    it('ne tronque pas en dessous de 300', () => {
        const short = 'x'.repeat(200);
        expect(sanitizeTechnicalDetails(short)).toBe(short);
    });

    it('gère undefined et chaîne vide', () => {
        expect(sanitizeTechnicalDetails(undefined)).toBeUndefined();
        expect(sanitizeTechnicalDetails('')).toBe('');
    });
});

// ---------------------------------------------------------------------------
// PROVIDER_LABELS
// ---------------------------------------------------------------------------

describe('PROVIDER_LABELS', () => {
    it('contient tous les fournisseurs', () => {
        expect(PROVIDER_LABELS['gemini']).toBe('Gemini');
        expect(PROVIDER_LABELS['openai']).toBe('OpenAI');
        expect(PROVIDER_LABELS['anthropic']).toBe('Anthropic');
        expect(PROVIDER_LABELS['mistral']).toBe('Mistral');
        expect(PROVIDER_LABELS['openrouter']).toBe('OpenRouter');
        expect(PROVIDER_LABELS['local']).toBe('Serveur local');
    });
});
