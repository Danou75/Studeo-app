import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDialogueVoices } from '../../components/language-lab/hooks/useDialogueVoices';

const makeVoice = (name: string, lang = 'fr-FR') => ({ name, lang } as SpeechSynthesisVoice);

describe('useDialogueVoices (F2 / D14)', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('choisit une voix différente et de genre opposé si disponible', () => {
        const voiceA = makeVoice('Thomas');
        const voiceOtherMale = makeVoice('David');
        const voiceFemale = makeVoice('Amelie');

        const { result } = renderHook(() =>
            useDialogueVoices('fr-FR', [voiceA, voiceOtherMale, voiceFemale], voiceA)
        );

        expect(result.current.voiceB?.name).toBe('Amelie');
        expect(result.current.usePitchFallback).toBe(false);
        expect(result.current.voiceBPitch).toBe(1.0);
    });

    it('active le repli pitch quand une seule voix est disponible', () => {
        const onlyVoice = makeVoice('Thomas');
        const { result } = renderHook(() =>
            useDialogueVoices('fr-FR', [onlyVoice], onlyVoice)
        );

        expect(result.current.voiceB?.name).toBe('Thomas');
        expect(result.current.usePitchFallback).toBe(true);
        expect(result.current.voiceBPitch).not.toBe(1.0);
    });

    it('mémorise le choix explicite de la voix B par langue', () => {
        const voiceA = makeVoice('Thomas');
        const voiceB1 = makeVoice('Amelie');
        const voiceB2 = makeVoice('Marie');

        const { result, unmount } = renderHook(() =>
            useDialogueVoices('fr-FR', [voiceA, voiceB1, voiceB2], voiceA)
        );

        act(() => {
            result.current.setVoiceBByName('Marie');
        });
        unmount();

        const { result: result2 } = renderHook(() =>
            useDialogueVoices('fr-FR', [voiceA, voiceB1, voiceB2], voiceA)
        );
        expect(result2.current.voiceB?.name).toBe('Marie');
    });
});
