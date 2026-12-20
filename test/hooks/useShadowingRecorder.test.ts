import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getSupportedMimeType } from '../../components/language-lab/hooks/useShadowingRecorder';

describe('useShadowingRecorder - getSupportedMimeType', () => {
    const originalNavigator = global.navigator;

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    afterEach(() => {
        Object.defineProperty(global, 'navigator', {
            value: originalNavigator,
            configurable: true,
            writable: true,
        });
        vi.unstubAllGlobals();
    });

    it('privilégie audio/mp4 sur Safari même si audio/webm;codecs=opus est rapporté supporté', () => {
        Object.defineProperty(global, 'navigator', {
            value: {
                userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15',
                platform: 'MacIntel',
                maxTouchPoints: 0,
            },
            configurable: true,
            writable: true,
        });

        const isTypeSupported = vi.fn((type: string) => {
            // Safari 18.4 qui prétend supporter webm mais supporte aussi mp4
            if (type.includes('audio/mp4') || type.includes('audio/webm')) return true;
            return false;
        });

        vi.stubGlobal('MediaRecorder', {
            isTypeSupported,
        });

        const mime = getSupportedMimeType();
        expect(mime).toBe('audio/mp4');
    });

    it('privilégie audio/webm;codecs=opus sur Chrome', () => {
        Object.defineProperty(global, 'navigator', {
            value: {
                userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                platform: 'MacIntel',
                maxTouchPoints: 0,
            },
            configurable: true,
            writable: true,
        });

        const isTypeSupported = vi.fn((type: string) => {
            if (type.includes('audio/webm;codecs=opus')) return true;
            if (type.includes('audio/mp4')) return true;
            return false;
        });

        vi.stubGlobal('MediaRecorder', {
            isTypeSupported,
        });

        const mime = getSupportedMimeType();
        expect(mime).toBe('audio/webm;codecs=opus');
    });

    it('privilégie audio/mp4 sur iOS (iPhone / iPad)', () => {
        Object.defineProperty(global, 'navigator', {
            value: {
                userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
                platform: 'iPhone',
                maxTouchPoints: 5,
            },
            configurable: true,
            writable: true,
        });

        const isTypeSupported = vi.fn((type: string) => {
            if (type === 'audio/mp4') return true;
            return false;
        });

        vi.stubGlobal('MediaRecorder', {
            isTypeSupported,
        });

        const mime = getSupportedMimeType();
        expect(mime).toBe('audio/mp4');
    });
});
