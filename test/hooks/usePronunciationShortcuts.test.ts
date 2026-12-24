import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePronunciationShortcuts } from '../../components/language-lab/hooks/usePronunciationShortcuts';

describe('usePronunciationShortcuts (H1 / D7–D9)', () => {
    it('déclenche les actions de façon insensible à la casse et appelle preventDefault', () => {
        const onListen = vi.fn();
        const onNext = vi.fn();

        renderHook(() =>
            usePronunciationShortcuts({
                enabled: true,
                bindings: {
                    l: onListen,
                    Enter: onNext,
                },
            })
        );

        const evUpper = new KeyboardEvent('keydown', { key: 'L', cancelable: true });
        window.dispatchEvent(evUpper);
        expect(onListen).toHaveBeenCalledTimes(1);
        expect(evUpper.defaultPrevented).toBe(true);

        const evEnter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
        window.dispatchEvent(evEnter);
        expect(onNext).toHaveBeenCalledTimes(1);
        expect(evEnter.defaultPrevented).toBe(true);
    });

    it('ignore les touches quand le focus est dans un input ou textarea', () => {
        const onMic = vi.fn();
        renderHook(() =>
            usePronunciationShortcuts({
                enabled: true,
                bindings: { ' ': onMic },
            })
        );

        const input = document.createElement('input');
        document.body.appendChild(input);
        input.focus();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
        expect(onMic).not.toHaveBeenCalled();
        document.body.removeChild(input);
    });

    it('ignore les combinaisons avec Ctrl / Cmd / Alt', () => {
        const onRetry = vi.fn();
        renderHook(() =>
            usePronunciationShortcuts({
                enabled: true,
                bindings: { r: onRetry },
            })
        );

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', ctrlKey: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', metaKey: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', altKey: true }));
        expect(onRetry).not.toHaveBeenCalled();
    });
});
