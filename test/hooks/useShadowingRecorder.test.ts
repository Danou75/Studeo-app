import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { getSupportedMimeType, encodeWavBlob, useShadowingRecorder } from '../../components/language-lab/hooks/useShadowingRecorder';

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

describe('useShadowingRecorder - encodeWavBlob', () => {
    it('génère un Blob audio/wav valide avec en-tête RIFF/WAVE et taille PCM exacte', async () => {
        const chunk1 = new Float32Array([0, 0.5, -0.5, 1]);
        const chunk2 = new Float32Array([-1, 0.25]);
        const blob = encodeWavBlob([chunk1, chunk2], 44100);

        expect(blob.type).toBe('audio/wav');
        // 44 octets d'en-tête + 6 échantillons * 2 octets = 56 octets
        expect(blob.size).toBe(56);

        const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as ArrayBuffer);
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(blob);
        });
        const view = new DataView(buf);
        const header = String.fromCharCode(
            view.getUint8(0),
            view.getUint8(1),
            view.getUint8(2),
            view.getUint8(3)
        );
        const format = String.fromCharCode(
            view.getUint8(8),
            view.getUint8(9),
            view.getUint8(10),
            view.getUint8(11)
        );

        expect(header).toBe('RIFF');
        expect(format).toBe('WAVE');
        expect(view.getUint32(24, true)).toBe(44100);
        expect(view.getUint32(40, true)).toBe(12);
        expect(view.getInt16(44, true)).toBe(0);
        expect(view.getInt16(50, true)).toBe(32767);
    });
});

describe('useShadowingRecorder - Safari Web Audio batching avec goNext', () => {
    const originalNavigator = global.navigator;

    afterEach(() => {
        vi.useRealTimers();
        Object.defineProperty(global, 'navigator', {
            value: originalNavigator,
            configurable: true,
            writable: true,
        });
        vi.unstubAllGlobals();
    });

    it('conserve shadowAudioSrc même si setShadowAudioSrc(null) est appelé juste après stopShadowRecording', async () => {
        vi.useFakeTimers();

        Object.defineProperty(global, 'navigator', {
            value: {
                userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15',
                platform: 'MacIntel',
                maxTouchPoints: 0,
                mediaDevices: {
                    getUserMedia: vi.fn().mockResolvedValue({
                        getAudioTracks: () => [{ readyState: 'live', enabled: true, muted: false, stop: vi.fn() }],
                        getTracks: () => [{ stop: vi.fn() }],
                    }),
                },
            },
            configurable: true,
            writable: true,
        });

        const processorNode = {
            onaudioprocess: null as ((e: unknown) => void) | null,
            connect: vi.fn(),
            disconnect: vi.fn(),
        };
        const sourceNode = { connect: vi.fn(), disconnect: vi.fn() };
        const gainNode = { gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() };

        class MockAudioContext {
            state = 'running';
            sampleRate = 44100;
            destination = {};
            resume = vi.fn().mockResolvedValue(undefined);
            close = vi.fn().mockResolvedValue(undefined);
            createMediaStreamSource = vi.fn(() => sourceNode);
            createScriptProcessor = vi.fn(() => processorNode);
            createGain = vi.fn(() => gainNode);
        }
        vi.stubGlobal('AudioContext', MockAudioContext);
        vi.stubGlobal('URL', {
            ...URL,
            createObjectURL: vi.fn(() => 'blob:safari-wav-1'),
        });

        const { result } = renderHook(() => useShadowingRecorder(vi.fn(), (k) => k));

        await act(async () => {
            await result.current.startShadowRecording();
        });
        expect(result.current.isRecordingShadow).toBe(true);

        act(() => {
            result.current.stopShadowRecording();
            // Simule shadow.goNext() appelé sur la ligne suivante dans handleNext()
            result.current.setShadowAudioSrc(null);
        });

        act(() => {
            vi.runAllTimers();
        });

        expect(result.current.isRecordingShadow).toBe(false);
        expect(result.current.shadowAudioSrc).toBe('blob:safari-wav-1');
    });
});
