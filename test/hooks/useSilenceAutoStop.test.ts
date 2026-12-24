import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSilenceAutoStop } from '../../components/language-lab/hooks/useSilenceAutoStop';

describe('useSilenceAutoStop (G0 / D0)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('arrête après 6 s si rien n\'est entendu', () => {
        const onStop = vi.fn();
        renderHook(() =>
            useSilenceAutoStop({
                enabled: true,
                listeningStatus: 'listening',
                transcript: '',
                onStop,
            })
        );

        act(() => {
            vi.advanceTimersByTime(5999);
        });
        expect(onStop).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(onStop).toHaveBeenCalledTimes(1);
    });

    it('arrête après 2 s de silence suivant la parole et réarme à chaque nouveau transcript', () => {
        const onStop = vi.fn();
        const { rerender } = renderHook(
            ({ transcript }) =>
                useSilenceAutoStop({
                    enabled: true,
                    listeningStatus: 'listening',
                    transcript,
                    onStop,
                }),
            { initialProps: { transcript: 'Bonjour' } }
        );

        act(() => {
            vi.advanceTimersByTime(1500);
        });
        expect(onStop).not.toHaveBeenCalled();

        // Nouveau mot prononcé → réarme le timer de 2 s
        rerender({ transcript: 'Bonjour tout' });
        act(() => {
            vi.advanceTimersByTime(1500);
        });
        expect(onStop).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(onStop).toHaveBeenCalledTimes(1);
    });

    it('ne déclenche aucun arrêt automatique en mode manuel (enabled = false)', () => {
        const onStop = vi.fn();
        renderHook(() =>
            useSilenceAutoStop({
                enabled: false,
                listeningStatus: 'listening',
                transcript: 'Bonjour',
                onStop,
            })
        );

        act(() => {
            vi.advanceTimersByTime(10000);
        });
        expect(onStop).not.toHaveBeenCalled();
    });
});
