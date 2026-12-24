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

    it('décompte 2 s (score >= 70) puis appelle onAdvance (D1)', () => {
        localStorage.setItem('pronunciation_auto_mode', 'true');
        const onAdvance = vi.fn();

        const { result } = renderHook(() =>
            useAutoReadMode({
                isActive: true,
                challengeKey: 0,
                challengeText: 'Good job',
                isAiTurn: false,
                hasResult: true,
                listeningStatus: 'idle',
                speak: vi.fn(),
                startListening: vi.fn(),
                scoreForAdvance: 85,
                onAdvance,
            })
        );

        expect(result.current.advanceRemainingMs).toBe(2000);

        act(() => {
            vi.advanceTimersByTime(1900);
        });
        expect(onAdvance).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(100);
        });
        expect(onAdvance).toHaveBeenCalledTimes(1);
    });

    it('décompte 4 s (score < 70) et permet de mettre en pause (D1, D2)', () => {
        localStorage.setItem('pronunciation_auto_mode', 'true');
        const onAdvance = vi.fn();

        const { result } = renderHook(() =>
            useAutoReadMode({
                isActive: true,
                challengeKey: 0,
                challengeText: 'Try again',
                isAiTurn: false,
                hasResult: true,
                listeningStatus: 'idle',
                speak: vi.fn(),
                startListening: vi.fn(),
                scoreForAdvance: 45,
                onAdvance,
            })
        );

        expect(result.current.advanceRemainingMs).toBe(4000);

        act(() => {
            vi.advanceTimersByTime(1000);
            result.current.pauseAdvance();
        });
        expect(result.current.advanceRemainingMs).toBeNull();

        act(() => {
            vi.advanceTimersByTime(5000);
        });
        expect(onAdvance).not.toHaveBeenCalled();
    });

    it('relance la lecture du modèle quand attempt est incrémenté (D3)', () => {
        localStorage.setItem('pronunciation_auto_mode', 'true');
        const speak = vi.fn();

        const { rerender } = renderHook(
            ({ attempt, hasResult }) =>
                useAutoReadMode({
                    isActive: true,
                    challengeKey: 0,
                    challengeText: 'Retry phrase',
                    isAiTurn: false,
                    hasResult,
                    listeningStatus: 'idle',
                    speak,
                    startListening: vi.fn(),
                    attempt,
                }),
            { initialProps: { attempt: 0, hasResult: false } }
        );

        expect(speak).toHaveBeenCalledTimes(1);

        rerender({ attempt: 0, hasResult: true });
        rerender({ attempt: 1, hasResult: false });
        expect(speak).toHaveBeenCalledTimes(2);
    });

    it('lit automatiquement un tour de B même mode auto OFF puis avance après 600 ms (D15)', () => {
        localStorage.setItem('pronunciation_auto_mode', 'false');
        let capturedOnEnd: (() => void) | undefined;
        const fakeVoiceB = { name: 'Thomas', lang: 'fr-FR' } as SpeechSynthesisVoice;
        const speak = vi.fn((_text, _rate, _voice, options) => {
            capturedOnEnd = options?.onEnd;
        });
        const onAdvance = vi.fn();

        renderHook(() =>
            useAutoReadMode({
                isActive: true,
                challengeKey: 1,
                challengeText: 'Réponse de B',
                isAiTurn: true,
                hasResult: false,
                listeningStatus: 'idle',
                speak,
                startListening: vi.fn(),
                speakAiTurns: true,
                aiVoice: fakeVoiceB,
                aiPitch: 1.0,
                onAdvance,
            })
        );

        expect(speak).toHaveBeenCalledWith(
            'Réponse de B',
            undefined,
            fakeVoiceB,
            expect.objectContaining({ pitch: 1.0 })
        );

        act(() => {
            capturedOnEnd?.();
            vi.advanceTimersByTime(599);
        });
        expect(onAdvance).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(onAdvance).toHaveBeenCalledTimes(1);
    });
});
