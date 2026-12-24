import { useEffect, useRef, useState, useCallback } from 'react';
import { useLocalStorage } from '../../../hooks/useLocalStorage';

export type SpeakFn = (
    text: string,
    rate?: number,
    voice?: SpeechSynthesisVoice | null,
    options?: { onEnd?: () => void; onError?: () => void; pitch?: number }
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
    // Modif 4 — Dialogue auto (D15) & enchaînement auto (D1–D3)
    speakAiTurns?: boolean;
    aiVoice?: SpeechSynthesisVoice | null;
    aiPitch?: number;
    scoreForAdvance?: number | null;
    onAdvance?: () => void;
    attempt?: number;
    autoMode?: boolean;
    onSetAutoMode?: (value: boolean | ((prev: boolean) => boolean)) => void;
}

const TTS_SAFETY_TIMEOUT_MS = 15000;
const AUTO_LISTEN_DELAY_MS = 400;
const AI_TURN_ADVANCE_DELAY_MS = 600;
const ADVANCE_TICK_MS = 100;

/**
 * Gère le mode lecture automatique du Coach de prononciation (D1–D3, D15, R2, R4) :
 * - Tour utilisateur (mode auto ON) : speak(texte) → onEnd → 400 ms → startListening()
 *   puis après score → compte à rebours 2 s (≥ 70) / 4 s (< 70) → onAdvance()
 * - Tour IA / B (speakAiTurns = true, même mode auto OFF) :
 *   speak(texte, voiceB, pitchB) → onEnd → 600 ms → onAdvance()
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
    speakAiTurns = false,
    aiVoice = null,
    aiPitch,
    scoreForAdvance = null,
    onAdvance,
    attempt = 0,
    autoMode: controlledAutoMode,
    onSetAutoMode,
}: UseAutoReadModeOptions) {
    const [localAutoMode, setLocalAutoMode] = useLocalStorage<boolean>('pronunciation_auto_mode', false);
    const autoMode = controlledAutoMode ?? localAutoMode;
    const setAutoMode = onSetAutoMode ?? setLocalAutoMode;
    const [isAutoSpeaking, setIsAutoSpeaking] = useState(false);
    const [advanceRemainingMs, setAdvanceRemainingMs] = useState<number | null>(null);
    const [isAiTurnFailed, setIsAiTurnFailed] = useState(false);

    const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const advanceIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const cancelledRef = useRef(false);
    // Empêche de relancer sur la même tentative d'une phrase
    const triggeredKeyRef = useRef<string | null>(null);
    const onAdvanceRef = useRef(onAdvance);
    onAdvanceRef.current = onAdvance;
    const speakRef = useRef(speak);
    speakRef.current = speak;
    const startListeningRef = useRef(startListening);
    startListeningRef.current = startListening;
    const aiVoiceRef = useRef(aiVoice);
    aiVoiceRef.current = aiVoice;
    const aiPitchRef = useRef(aiPitch);
    aiPitchRef.current = aiPitch;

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

    const pauseAdvance = useCallback(() => {
        if (advanceIntervalRef.current) {
            clearInterval(advanceIntervalRef.current);
            advanceIntervalRef.current = null;
        }
        setAdvanceRemainingMs(null);
    }, []);

    const cancelAutoSequence = useCallback(() => {
        cancelledRef.current = true;
        clearTimers();
        pauseAdvance();
        setIsAutoSpeaking(false);
        setIsAiTurnFailed(false);
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
    }, [clearTimers, pauseAdvance]);

    const restartCurrent = useCallback(() => {
        cancelAutoSequence();
        triggeredKeyRef.current = null;
    }, [cancelAutoSequence]);

    // 1. Lecture auto de la phrase modèle (utilisateur) OU réplique de B (IA)
    useEffect(() => {
        const shouldSpeakAi = isAiTurn && speakAiTurns;
        const shouldSpeakUser = !isAiTurn && autoMode && !hasResult;
        const currentKey = `${challengeKey}:${challengeText ?? ''}:${attempt}:${isAiTurn ? 'ai' : 'user'}`;

        if (!isActive || !challengeText || (!shouldSpeakAi && !shouldSpeakUser)) {
            clearTimers();
            setIsAutoSpeaking(false);
            if (!isActive) {
                triggeredKeyRef.current = null;
                setIsAiTurnFailed(false);
            }
            return;
        }

        if (triggeredKeyRef.current === currentKey) {
            return;
        }
        if (!isAiTurn && listeningStatus !== 'idle') {
            return;
        }

        triggeredKeyRef.current = currentKey;
        cancelledRef.current = false;
        setIsAutoSpeaking(true);
        setIsAiTurnFailed(false);

        // Garde-fou R2 : si onend ne se déclenche jamais sous 15s, repasser en manuel
        safetyTimerRef.current = setTimeout(() => {
            if (!cancelledRef.current) {
                setIsAutoSpeaking(false);
                if (isAiTurn) setIsAiTurnFailed(true);
            }
        }, TTS_SAFETY_TIMEOUT_MS);

        const handleSpeechFinished = () => {
            if (safetyTimerRef.current) {
                clearTimeout(safetyTimerRef.current);
                safetyTimerRef.current = null;
            }
            setIsAutoSpeaking(false);
            if (cancelledRef.current) return;

            if (isAiTurn) {
                delayTimerRef.current = setTimeout(() => {
                    if (cancelledRef.current) return;
                    onAdvanceRef.current?.();
                }, AI_TURN_ADVANCE_DELAY_MS);
            } else {
                delayTimerRef.current = setTimeout(() => {
                    if (cancelledRef.current) return;
                    try {
                        startListeningRef.current();
                    } catch {
                        // Permission micro refusée : on reste en manuel
                    }
                }, AUTO_LISTEN_DELAY_MS);
            }
        };

        if (isAiTurn) {
            speakRef.current(challengeText, undefined, aiVoiceRef.current, {
                pitch: aiPitchRef.current,
                onEnd: handleSpeechFinished,
                onError: () => {
                    clearTimers();
                    setIsAutoSpeaking(false);
                    setIsAiTurnFailed(true);
                },
            });
        } else {
            speakRef.current(challengeText, undefined, undefined, {
                onEnd: handleSpeechFinished,
                onError: () => {
                    clearTimers();
                    setIsAutoSpeaking(false);
                },
            });
        }

        return () => {
            cancelledRef.current = true;
            clearTimers();
            setIsAutoSpeaking(false);
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        };
    }, [
        isActive,
        autoMode,
        speakAiTurns,
        challengeKey,
        challengeText,
        attempt,
        isAiTurn,
        hasResult,
        listeningStatus,
        clearTimers,
    ]);

    // 2. Compte à rebours d'enchaînement automatique après résultat (D1–D2)
    useEffect(() => {
        if (!isActive || !autoMode || isAiTurn || !hasResult || scoreForAdvance === null || !onAdvanceRef.current) {
            pauseAdvance();
            return;
        }

        const totalMs = scoreForAdvance >= 70 ? 2000 : 4000;
        let remaining = totalMs;
        setAdvanceRemainingMs(remaining);

        advanceIntervalRef.current = setInterval(() => {
            remaining -= ADVANCE_TICK_MS;
            if (remaining <= 0) {
                pauseAdvance();
                onAdvanceRef.current?.();
            } else {
                setAdvanceRemainingMs(remaining);
            }
        }, ADVANCE_TICK_MS);

        return () => {
            if (advanceIntervalRef.current) {
                clearInterval(advanceIntervalRef.current);
                advanceIntervalRef.current = null;
            }
        };
    }, [isActive, autoMode, isAiTurn, hasResult, scoreForAdvance, challengeKey, pauseAdvance]);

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
        isAiTurnFailed,
        advanceRemainingMs,
        pauseAdvance,
        cancelAutoSequence,
        restartCurrent,
    };
}
