import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWordSync, tokenizeWords } from '../../components/language-lab/hooks/useWordSync';

class MockUtterance {
    text: string;
    lang = '';
    rate = 1;
    voice: SpeechSynthesisVoice | null = null;
    onstart: ((ev: Event) => void) | null = null;
    onboundary: ((ev: SpeechSynthesisEvent) => void) | null = null;
    onend: ((ev: Event) => void) | null = null;
    onerror: ((ev: Event) => void) | null = null;
    constructor(text: string) {
        this.text = text;
    }
}

describe('useWordSync', () => {
    let spokenUtterances: MockUtterance[] = [];
    let cancelMock: ReturnType<typeof vi.fn>;
    let speakMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.useFakeTimers();
        spokenUtterances = [];
        cancelMock = vi.fn();
        speakMock = vi.fn((utt: MockUtterance) => {
            spokenUtterances.push(utt);
        });
        (window as any).SpeechSynthesisUtterance = MockUtterance;
        Object.defineProperty(window, 'speechSynthesis', {
            configurable: true,
            value: {
                speak: speakMock,
                cancel: cancelMock,
                getVoices: () => [],
            },
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('tokenise les mots avec leurs positions de caractères', () => {
        const tokens = tokenizeWords('Avete un tavolo?');
        expect(tokens).toEqual([
            { index: 0, text: 'Avete', start: 0, end: 5 },
            { index: 1, text: 'un', start: 6, end: 8 },
            { index: 2, text: 'tavolo?', start: 9, end: 16 },
        ]);
    });

    it('synchronise mot à mot quand onboundary est émis', () => {
        const onFinish = vi.fn();
        const { result } = renderHook(() => useWordSync());

        act(() => {
            result.current.speak('Avete un tavolo?', {
                lang: 'it-IT',
                rate: 0.85,
                voice: null,
                onFinish,
            });
        });

        const utt = spokenUtterances[0];
        expect(utt).toBeDefined();

        act(() => {
            utt.onstart?.(new Event('start'));
            utt.onboundary?.({ name: 'word', charIndex: 0 } as SpeechSynthesisEvent);
        });
        expect(result.current.revealedCount).toBe(1);
        expect(result.current.activeWordIndex).toBe(0);
        expect(result.current.usingEstimation).toBe(false);

        act(() => {
            utt.onboundary?.({ name: 'word', charIndex: 6 } as SpeechSynthesisEvent);
        });
        expect(result.current.revealedCount).toBe(2);
        expect(result.current.activeWordIndex).toBe(1);

        act(() => {
            utt.onend?.(new Event('end'));
        });
        expect(result.current.revealedCount).toBe(3);
        expect(result.current.isSpeaking).toBe(false);
        expect(onFinish).toHaveBeenCalledTimes(1);
    });

    it('bascule sur une estimation si aucun onboundary n’arrive, puis termine à onend', () => {
        const onFinish = vi.fn();
        const { result } = renderHook(() => useWordSync());

        act(() => {
            result.current.speak('Buongiorno a tutti voi', {
                lang: 'it-IT',
                rate: 1.0,
                voice: null,
                onFinish,
            });
        });

        const utt = spokenUtterances[0];
        act(() => {
            utt.onstart?.(new Event('start'));
        });

        // Après le délai de grâce (350 ms), l'estimation démarre
        act(() => {
            vi.advanceTimersByTime(400);
        });
        expect(result.current.usingEstimation).toBe(true);
        expect(result.current.revealedCount).toBeGreaterThanOrEqual(1);

        // Progression estimée
        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(result.current.revealedCount).toBeGreaterThan(1);

        act(() => {
            utt.onend?.(new Event('end'));
        });
        expect(result.current.revealedCount).toBe(4);
        expect(onFinish).toHaveBeenCalledTimes(1);
    });

    it('déclenche le délai de sécurité (R6) si onend ne se produit jamais', () => {
        const onFinish = vi.fn();
        const { result } = renderHook(() => useWordSync());

        act(() => {
            result.current.speak('Ciao!', {
                lang: 'it-IT',
                rate: 1.0,
                voice: null,
                onFinish,
            });
        });

        act(() => {
            vi.advanceTimersByTime(10000);
        });

        expect(onFinish).toHaveBeenCalledTimes(1);
        expect(result.current.revealedCount).toBe(1);
        expect(result.current.isSpeaking).toBe(false);
        expect(cancelMock).toHaveBeenCalled();
    });

    it('ignore les rappels tardifs après stop() ou démontage', () => {
        const onFinish = vi.fn();
        const { result, unmount } = renderHook(() => useWordSync());

        act(() => {
            result.current.speak('Avete un tavolo?', {
                lang: 'it-IT',
                rate: 0.85,
                voice: null,
                onFinish,
            });
        });

        const utt = spokenUtterances[0];
        act(() => {
            result.current.stop();
        });

        act(() => {
            utt.onboundary?.({ name: 'word', charIndex: 6 } as SpeechSynthesisEvent);
            utt.onend?.(new Event('end'));
        });

        expect(onFinish).not.toHaveBeenCalled();
        expect(result.current.revealedCount).toBe(0);

        unmount();
        expect(cancelMock).toHaveBeenCalled();
    });
});
