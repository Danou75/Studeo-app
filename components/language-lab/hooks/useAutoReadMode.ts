import { useEffect, useRef, useState, useCallback } from 'react';
import { useLocalStorage } from '../../../hooks/useLocalStorage';

export type SpeakFn = (
    text: string,
    rate?: number,
    voice?: SpeechSynthesisVoice | null,
    options?: { onEnd?: () => void; onError?: () => void }
) => void;

export interface UseAutoReadModeOptions {
    isActive: boolean;
    challengeKey: string | number;
    challengeText: string | null;
    isAiTurn: boolean;
    hasResult: boolean;
    listeningStatus: string;
    speak: SpeakFn;
    startListening: () => void;
    onAutoStartReady?: () => void;
}

const TTS_SAFETY_TIMEOUT_MS = 15000;
const AUTO_LISTEN_DELAY_MS = 400;

/**
 * Gère le mode lecture automatique du Coach de prononciation (D2, D3, R2, R4) :
 * phrase → speak(texte) → onEnd → délai 400 ms → startListening().
 */
export function useAutoReadMode({
    isActive,
    challengeKey,
    challengeText,
    isAiTurn,
    hasResult,
    listeningStatus,
    speak,
    startListening,
}: UseAutoReadModeOptions) {
    const [autoMode, setAutoMode] = useLocalStorage<boolean>('pronunciation_auto_mode', false);
    const [isAutoSpeaking, setIsAutoSpeaking] = useState(false);

    const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cancelledRef = useRef(false);
    // Empêche de relancer sur la même phrase si l'utilisateur a déjà terminé/annulé l'écoute
    const triggeredKeyRef = useRef<string | null>(null);

    const clearTimers = useCallback(() => {
        if (delayTimerRef.current) {
            clearTimeout(delayTimerRef.current);
            delayTimerRef.current = null;
        }
        if (safetyTimerRef.current) {
            clearTimeout(safetyTimerRef.current);
            safetyTimerRef.current = null;
        }
    }, []);

    const cancelAutoSequence = useCallback(() => {
        cancelledRef.current = true;
        clearTimers();
        setIsAutoSpeaking(false);
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
    }, [clearTimers]);

    useEffect(() => {
        const currentKey = `${challengeKey}:${challengeText ?? ''}`;

        if (!isActive || !autoMode || !challengeText || isAiTurn || hasResult) {
            clearTimers();
            setIsAutoSpeaking(false);
            if (!isActive) {
                triggeredKeyRef.current = null;
            }
            return;
        }

        // Ne déclencher qu'une seule fois par phrase tant qu'aucun reset n'a eu lieu
        if (triggeredKeyRef.current === currentKey) {
            return;
        }
        if (listeningStatus !== 'idle') {
            return;
        }

        triggeredKeyRef.current = currentKey;
        cancelledRef.current = false;
        setIsAutoSpeaking(true);

        // Garde-fou R2 : si onend ne se déclenche jamais sous 15s, repasser en manuel
        safetyTimerRef.current = setTimeout(() => {
            if (!cancelledRef.current) {
                setIsAutoSpeaking(false);
            }
        }, TTS_SAFETY_TIMEOUT_MS);

        const handleSpeechFinished = () => {
            if (safetyTimerRef.current) {
                clearTimeout(safetyTimerRef.current);
                safetyTimerRef.current = null;
            }
            setIsAutoSpeaking(false);
            if (cancelledRef.current) return;

            delayTimerRef.current = setTimeout(() => {
                if (cancelledRef.current) return;
                try {
                    startListening();
                } catch {
                    // En cas d'échec (ex: permission micro), on reste en manuel
                }
            }, AUTO_LISTEN_DELAY_MS);
        };

        speak(challengeText, undefined, undefined, {
            onEnd: handleSpeechFinished,
            onError: () => {
                clearTimers();
                setIsAutoSpeaking(false);
            },
        });

        return () => {
            cancelledRef.current = true;
            clearTimers();
            setIsAutoSpeaking(false);
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        };
    }, [isActive, autoMode, challengeKey, challengeText, isAiTurn, hasResult, listeningStatus, speak, startListening, clearTimers]);

    const toggleAutoMode = useCallback(() => {
        setAutoMode((prev: boolean) => {
            const next = !prev;
            if (!next) {
                cancelAutoSequence();
            } else {
                triggeredKeyRef.current = null;
            }
            return next;
        });
    }, [setAutoMode, cancelAutoSequence]);

    return {
        autoMode,
        setAutoMode,
        toggleAutoMode,
        isAutoSpeaking,
        cancelAutoSequence,
    };
}
