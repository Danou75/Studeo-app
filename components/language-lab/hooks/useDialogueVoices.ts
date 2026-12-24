import { useMemo, useCallback } from 'react';
import { useLocalStorage } from '../../../hooks/useLocalStorage';

const MALE_HINTS = /(male|man|boy|david|thomas|daniel|alex|fred|jorge|diego|carlos|luca|hans|pierre|jean|oliver|george|mark|paul)/i;
const FEMALE_HINTS = /(female|woman|girl|marie|amelie|siri|samantha|karen|moira|victoria|kate|susan|anna|sofia|monica|laura|elena|claire|julie|alice)/i;

function guessGender(name: string): 'male' | 'female' | null {
    if (FEMALE_HINTS.test(name)) return 'female';
    if (MALE_HINTS.test(name)) return 'male';
    return null;
}

/**
 * Sélectionne et mémorise par langue une voix distincte pour le personnage B
 * dans le mode Dialogue (D14).
 * Repli : si une seule voix est disponible, renvoie `selectedVoice` avec un pitch décalé.
 */
export function useDialogueVoices(
    activeLang: string,
    availableVoices: SpeechSynthesisVoice[] = [],
    selectedVoice: SpeechSynthesisVoice | null = null
) {
    const storageKey = `pronunciation_dialogue_voice_b_${activeLang}`;
    const [savedVoiceBName, setSavedVoiceBName] = useLocalStorage<string | null>(storageKey, null);

    const voiceB = useMemo(() => {
        if (availableVoices.length === 0) return null;

        // 1. Choix explicite de l'utilisateur
        if (savedVoiceBName) {
            const explicit = availableVoices.find((v) => v.name === savedVoiceBName);
            if (explicit) return explicit;
        }

        // 2. Voix différente de celle de A
        const others = selectedVoice
            ? availableVoices.filter((v) => v.name !== selectedVoice.name)
            : availableVoices;

        if (others.length === 0) {
            return selectedVoice ?? availableVoices[0];
        }

        // 3. Préférer un genre opposé si identifiable
        if (selectedVoice) {
            const genderA = guessGender(selectedVoice.name);
            if (genderA) {
                const opposite = others.find((v) => {
                    const g = guessGender(v.name);
                    return g !== null && g !== genderA;
                });
                if (opposite) return opposite;
            }
        }

        return others[0];
    }, [availableVoices, selectedVoice, savedVoiceBName]);

    const usePitchFallback = useMemo(() => {
        if (!voiceB) return true;
        if (!selectedVoice) return false;
        return voiceB.name === selectedVoice.name;
    }, [voiceB, selectedVoice]);

    const voiceBPitch = usePitchFallback ? 1.15 : 1.0;

    const setVoiceBByName = useCallback(
        (name: string) => {
            setSavedVoiceBName(name || null);
        },
        [setSavedVoiceBName]
    );

    return {
        voiceB,
        voiceBPitch,
        usePitchFallback,
        savedVoiceBName,
        setVoiceBByName,
    };
}
