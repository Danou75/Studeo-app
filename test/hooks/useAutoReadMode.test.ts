import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAutoReadMode } from '../../components/language-lab/hooks/useAutoReadMode';

describe('useAutoReadMode', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.useFakeTimers();
        Object.defineProperty(window, 'speechSynthesis', {
            value: { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [] },
            writable: true,
            configurable: true,
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('enchaîne TTS -> onEnd -> délai 400 ms -> startListening quand autoMode est activé', () => {
        localStorage.setItem('pronunciation_auto_mode', 'true');
        let capturedOnEnd: (() => void) | undefined;
        const speak = vi.fn((_text, _rate, _voice, options) => {
            capturedOnEnd = options?.onEnd;
        });
        const startListening = vi.fn();

        renderHook(() =>
            useAutoReadMode({
                isActive: true,
                challengeKey: 0,
                challengeText: 'Bonjour',
                isAiTurn: false,
                hasResult: false,
                listeningStatus: 'idle',
                speak,
                startListening,
            })
        );

        expect(speak).toHaveBeenCalledWith('Bonjour', undefined, undefined, expect.any(Object));
        expect(startListening).not.toHaveBeenCalled();

        act(() => {
            capturedOnEnd?.();
            vi.advanceTimersByTime(399);
        });
        expect(startListening).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(startListening).toHaveBeenCalledTimes(1);
    });

    it('annule les timers et speechSynthesis au démontage (R4)', () => {
        localStorage.setItem('pronunciation_auto_mode', 'true');
        let capturedOnEnd: (() => void) | undefined;
        const speak = vi.fn((_text, _rate, _voice, options) => {
            capturedOnEnd = options?.onEnd;
        });
        const startListening = vi.fn();

        const { unmount } = renderHook(() =>
            useAutoReadMode({
                isActive: true,
                challengeKey: 0,
                challengeText: 'Hello',
                isAiTurn: false,
                hasResult: false,
                listeningStatus: 'idle',
                speak,
                startListening,
            })
        );

        act(() => {
            capturedOnEnd?.();
        });
        unmount();

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(startListening).not.toHaveBeenCalled();
        expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    });

    it('gère le garde-fou timeout 15s si onEnd ne se déclenche jamais (R2)', () => {
        localStorage.setItem('pronunciation_auto_mode', 'true');
        const speak = vi.fn();
        const startListening = vi.fn();

        const { result } = renderHook(() =>
            useAutoReadMode({
                isActive: true,
                challengeKey: 0,
                challengeText: 'Timeout test',
                isAiTurn: false,
                hasResult: false,
                listeningStatus: 'idle',
                speak,
                startListening,
            })
        );

        expect(result.current.isAutoSpeaking).toBe(true);
        act(() => {
            vi.advanceTimersByTime(15000);
        });
        expect(result.current.isAutoSpeaking).toBe(false);
        expect(startListening).not.toHaveBeenCalled();
    });
});
