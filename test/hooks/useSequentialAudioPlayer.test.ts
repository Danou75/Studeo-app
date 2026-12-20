import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSequentialAudioPlayer, PlaylistItem } from '../../components/language-lab/hooks/useSequentialAudioPlayer';

class MockAudio {
    static instances: MockAudio[] = [];

    src = '';
    paused = true;
    onended: ((ev?: Event) => void) | null = null;
    onerror: ((ev?: Event) => void) | null = null;

    play = vi.fn((): Promise<void> => {
        this.paused = false;
        return Promise.resolve();
    });

    pause = vi.fn((): void => {
        this.paused = true;
    });

    removeAttribute = vi.fn((attr: string): void => {
        if (attr === 'src') {
            this.src = '';
        }
    });

    load = vi.fn();

    constructor() {
        MockAudio.instances.push(this);
    }

    triggerEnded() {
        this.paused = true;
        this.onended?.(new Event('ended'));
    }

    triggerError() {
        this.paused = true;
        this.onerror?.(new Event('error'));
    }
}

const SAMPLE_ITEMS: PlaylistItem[] = [
    { key: 'guided-1', src: 'blob:clip-1' },
    { key: 'guided-2', src: 'blob:clip-2' },
    { key: 'guided-3', src: 'blob:clip-3' },
];

describe('useSequentialAudioPlayer', () => {
    const cancelSpeechMock = vi.fn();

    beforeEach(() => {
        vi.useFakeTimers();
        MockAudio.instances = [];
        vi.stubGlobal('Audio', MockAudio as unknown as typeof Audio);
        vi.stubGlobal('speechSynthesis', { cancel: cancelSpeechMock });
        cancelSpeechMock.mockClear();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        document.body.innerHTML = '';
    });

    it('enchaîne N clips dans l’ordre avec un seul Audio et le délai inter-clips', () => {
        const { result } = renderHook(() => useSequentialAudioPlayer({ gapMs: 400 }));

        expect(result.current.status).toBe('idle');
        expect(MockAudio.instances).toHaveLength(0);

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });

        expect(MockAudio.instances).toHaveLength(1);
        const audio = MockAudio.instances[0];
        expect(audio.src).toBe('blob:clip-1');
        expect(audio.play).toHaveBeenCalledTimes(1);
        expect(result.current.status).toBe('playing');
        expect(result.current.activeListId).toBe('complete-guided');
        expect(result.current.currentKey).toBe('guided-1');
        expect(result.current.position).toBe(1);
        expect(result.current.total).toBe(3);

        // Fin du clip 1 → attente de 400 ms avant le clip 2
        act(() => {
            audio.triggerEnded();
        });
        expect(audio.src).toBe('blob:clip-1');

        act(() => {
            vi.advanceTimersByTime(399);
        });
        expect(audio.src).toBe('blob:clip-1');

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(MockAudio.instances).toHaveLength(1);
        expect(audio.src).toBe('blob:clip-2');
        expect(result.current.currentKey).toBe('guided-2');
        expect(result.current.position).toBe(2);

        // Fin du clip 2 → attente de 400 ms → clip 3
        act(() => {
            audio.triggerEnded();
            vi.advanceTimersByTime(400);
        });
        expect(audio.src).toBe('blob:clip-3');
        expect(result.current.currentKey).toBe('guided-3');
        expect(result.current.position).toBe(3);

        // Fin du dernier clip → retour à idle
        act(() => {
            audio.triggerEnded();
        });
        expect(result.current.status).toBe('idle');
        expect(result.current.activeListId).toBeNull();
        expect(result.current.currentKey).toBeNull();
        expect(result.current.position).toBe(0);
        expect(result.current.total).toBe(0);
    });

    it('gère pause et reprise pendant un clip', () => {
        const { result } = renderHook(() => useSequentialAudioPlayer());

        act(() => {
            result.current.toggle('transition-guided', SAMPLE_ITEMS);
        });
        const audio = MockAudio.instances[0];

        act(() => {
            result.current.toggle('transition-guided', SAMPLE_ITEMS);
        });
        expect(result.current.status).toBe('paused');
        expect(audio.pause).toHaveBeenCalledTimes(1);
        expect(result.current.currentKey).toBe('guided-1');

        act(() => {
            result.current.toggle('transition-guided', SAMPLE_ITEMS);
        });
        expect(result.current.status).toBe('playing');
        expect(audio.play).toHaveBeenCalledTimes(2);
    });

    it('gère pause pendant la pause inter-clips et reprend immédiatement le clip suivant', () => {
        const { result } = renderHook(() => useSequentialAudioPlayer({ gapMs: 400 }));

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });
        const audio = MockAudio.instances[0];

        // Fin du clip 1 → entre dans la pause inter-clips
        act(() => {
            audio.triggerEnded();
            vi.advanceTimersByTime(150);
        });

        // Pause pendant la pause inter-clips
        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });
        expect(result.current.status).toBe('paused');

        // Même si le temps passe, le clip 2 ne démarre pas tant qu'on ne reprend pas
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(audio.src).toBe('blob:clip-1');

        // Reprise → clip 2 démarre immédiatement
        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });
        expect(result.current.status).toBe('playing');
        expect(audio.src).toBe('blob:clip-2');
        expect(result.current.currentKey).toBe('guided-2');
        expect(result.current.position).toBe(2);
    });

    it('arrête la lecture sur stop()', () => {
        const { result } = renderHook(() => useSequentialAudioPlayer());

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });
        const audio = MockAudio.instances[0];

        act(() => {
            result.current.stop();
        });

        expect(audio.pause).toHaveBeenCalled();
        expect(audio.src).toBe('');
        expect(result.current.status).toBe('idle');
        expect(result.current.activeListId).toBeNull();
        expect(result.current.currentKey).toBeNull();
    });

    it('bascule immédiatement vers une autre playlist lorsque listId change', () => {
        const blindItems: PlaylistItem[] = [
            { key: 'blind-1', src: 'blob:blind-1' },
            { key: 'blind-2', src: 'blob:blind-2' },
        ];
        const { result } = renderHook(() => useSequentialAudioPlayer());

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });
        const audio = MockAudio.instances[0];
        expect(audio.src).toBe('blob:clip-1');

        act(() => {
            result.current.toggle('complete-blind', blindItems);
        });
        expect(result.current.status).toBe('playing');
        expect(result.current.activeListId).toBe('complete-blind');
        expect(result.current.currentKey).toBe('blind-1');
        expect(result.current.position).toBe(1);
        expect(result.current.total).toBe(2);
        expect(audio.src).toBe('blob:blind-1');
    });

    it('saute un clip en erreur et continue la lecture', () => {
        const onError = vi.fn();
        const { result } = renderHook(() => useSequentialAudioPlayer({ onError }));

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });
        const audio = MockAudio.instances[0];

        // Erreur sur le clip 1 → passe directement au clip 2
        act(() => {
            audio.triggerError();
        });
        expect(result.current.status).toBe('playing');
        expect(result.current.currentKey).toBe('guided-2');
        expect(audio.src).toBe('blob:clip-2');

        // Les clips 2 et 3 terminent normalement → pas d'erreur globale remontée
        act(() => {
            audio.triggerEnded();
            vi.advanceTimersByTime(400);
            audio.triggerEnded();
        });
        expect(result.current.status).toBe('idle');
        expect(onError).not.toHaveBeenCalled();
    });

    it('passe à idle et remonte une erreur si tous les clips échouent', () => {
        const onError = vi.fn();
        const { result } = renderHook(() => useSequentialAudioPlayer({ onError }));

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS.slice(0, 2));
        });
        const audio = MockAudio.instances[0];

        act(() => {
            audio.triggerError();
            audio.triggerError();
        });

        expect(result.current.status).toBe('idle');
        expect(result.current.error).toBeTruthy();
        expect(onError).toHaveBeenCalledTimes(1);
    });

    it('passe à idle et remonte une erreur si play() est rejeté', async () => {
        const onError = vi.fn();
        vi.stubGlobal(
            'Audio',
            class extends MockAudio {
                play = vi.fn(() => Promise.reject(Object.assign(new Error('blocked'), { name: 'NotAllowedError' })));
            } as unknown as typeof Audio
        );

        const { result } = renderHook(() => useSequentialAudioPlayer({ onError }));

        await act(async () => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
            await Promise.resolve();
        });

        expect(result.current.status).toBe('idle');
        expect(result.current.error).toBeTruthy();
        expect(onError).toHaveBeenCalledTimes(1);
    });

    it('met en pause les <audio> du document et annule speechSynthesis au lancement', () => {
        const domAudio = document.createElement('audio');
        const domPauseSpy = vi.spyOn(domAudio, 'pause').mockImplementation(() => {});
        Object.defineProperty(domAudio, 'paused', { value: false, configurable: true });
        document.body.appendChild(domAudio);

        const { result } = renderHook(() => useSequentialAudioPlayer());

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });

        expect(domPauseSpy).toHaveBeenCalledTimes(1);
        expect(cancelSpeechMock).toHaveBeenCalledTimes(1);
    });

    it('nettoie audio et timers au démontage', () => {
        const { result, unmount } = renderHook(() => useSequentialAudioPlayer({ gapMs: 400 }));

        act(() => {
            result.current.toggle('complete-guided', SAMPLE_ITEMS);
        });
        const audio = MockAudio.instances[0];

        act(() => {
            audio.triggerEnded();
        });

        unmount();

        expect(audio.pause).toHaveBeenCalled();
        expect(audio.src).toBe('');

        // Vérifie qu'aucun timer résiduel ne relance la lecture après démontage
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(audio.play).toHaveBeenCalledTimes(1);
    });
});
