import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
    VisualPhraseItem,
    VisualRhythm,
    computeResponseSeconds,
} from '../visualShadowingUtils';
import { useWordSync, WordToken } from './useWordSync';

export type VisualShadowingStatus =
    | 'idle'
    | 'countdown'
    | 'listen'
    | 'respond'
    | 'paused'
    | 'finished';

export interface UseVisualShadowingOptions {
    phrases: VisualPhraseItem[];
    introPhrase?: VisualPhraseItem | null;
    lang: string;
    voice: SpeechSynthesisVoice | null;
    rate: number;
    rhythm: VisualRhythm;
    repetitions: number;
    skipCountdown?: boolean;
    onQuit?: () => void;
}

export interface UseVisualShadowingReturn {
    status: VisualShadowingStatus;
    countdownValue: number;
    phraseIndex: number;
    isIntro: boolean;
    repetitionIndex: number;
    totalPhrases: number;
    currentPhrase: VisualPhraseItem | null;
    responseRemainingMs: number;
    responseTotalMs: number;
    elapsedSessionMs: number;
    tokens: WordToken[];
    revealedCount: number;
    activeWordIndex: number;
    isSpeaking: boolean;
    usingEstimation: boolean;
    start: (startIndex?: number) => void;
    restorePaused: (pos: { phraseIndex: number; repetitionIndex?: number; elapsedSessionMs?: number }) => void;
    pause: () => void;
    resume: () => void;
    togglePause: () => void;
    next: () => void;
    previous: () => void;
    replay: () => void;
    quit: () => void;
}

const COUNTDOWN_SECONDS = 3;
const RESPONSE_TICK_MS = 100;

/**
 * Moteur d'enchaînement du Shadowing « Visuel rapide » :
 * décompte 3-2-1 → écoute (synchronisation mot à mot) → à vous (compte à rebours)
 * → répétition suivante → phrase suivante → terminé.
 */
export function useVisualShadowing(
    options: UseVisualShadowingOptions,
): UseVisualShadowingReturn {
    const {
        phrases,
        introPhrase = null,
        lang,
        voice,
        rate,
        rhythm,
        repetitions,
        skipCountdown = false,
        onQuit,
    } = options;

    const activePhrases = useMemo(
        () => phrases.filter((p) => p.included),
        [phrases],
    );

    const [status, setStatus] = useState<VisualShadowingStatus>('idle');
    const [countdownValue, setCountdownValue] = useState(COUNTDOWN_SECONDS);
    const [phraseIndex, setPhraseIndex] = useState(introPhrase ? -1 : 0);
    const [repetitionIndex, setRepetitionIndex] = useState(0);
    const [responseRemainingMs, setResponseRemainingMs] = useState(0);
    const [responseTotalMs, setResponseTotalMs] = useState(0);
    const [elapsedSessionMs, setElapsedSessionMs] = useState(0);

    const wordSync = useWordSync();
    const cycleIdRef = useRef(0);
    const timersRef = useRef<number[]>([]);
    const intervalRef = useRef<number | null>(null);
    const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

    // Refs pour lire les réglages à jour dans les rappels asynchrones
    const configRef = useRef({
        activePhrases,
        introPhrase,
        lang,
        voice,
        rate,
        rhythm,
        repetitions,
    });
    configRef.current = { activePhrases, introPhrase, lang, voice, rate, rhythm, repetitions };

    const stateRef = useRef({ status, phraseIndex, repetitionIndex });
    stateRef.current = { status, phraseIndex, repetitionIndex };

    const clearAllTimers = useCallback(() => {
        for (const id of timersRef.current) {
            window.clearTimeout(id);
        }
        timersRef.current = [];
        if (intervalRef.current !== null) {
            window.clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }, []);

    const releaseWakeLock = useCallback(() => {
        const lock = wakeLockRef.current;
        wakeLockRef.current = null;
        if (lock) {
            lock.release().catch(() => {});
        }
    }, []);

    const requestWakeLock = useCallback(() => {
        if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
        if (wakeLockRef.current) return;
        const nav = navigator as Navigator & {
            wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        nav.wakeLock
            ?.request('screen')
            .then((lock) => {
                if (
                    stateRef.current.status === 'idle' ||
                    stateRef.current.status === 'paused' ||
                    stateRef.current.status === 'finished'
                ) {
                    lock.release().catch(() => {});
                } else {
                    wakeLockRef.current = lock;
                }
            })
            .catch(() => {});
    }, []);

    const runListenRef = useRef<(pIdx: number, repIdx: number, cycleId: number) => void>(() => {});

    const runRespond = useCallback(
        (pIdx: number, repIdx: number, totalMs: number, myCycleId: number) => {
            if (cycleIdRef.current !== myCycleId) return;
            clearAllTimers();

            setStatus('respond');
            setResponseTotalMs(totalMs);
            setResponseRemainingMs(totalMs);

            const startedAt = Date.now();
            intervalRef.current = window.setInterval(() => {
                if (cycleIdRef.current !== myCycleId) return;
                const elapsed = Date.now() - startedAt;
                const remaining = Math.max(0, totalMs - elapsed);
                setResponseRemainingMs(remaining);
            }, RESPONSE_TICK_MS);

            const endId = window.setTimeout(() => {
                if (cycleIdRef.current !== myCycleId) return;
                clearAllTimers();
                setResponseRemainingMs(0);
                setElapsedSessionMs((prev) => prev + totalMs);

                const { activePhrases: list, repetitions: reps } = configRef.current;
                if (repIdx + 1 < reps) {
                    runListenRef.current(pIdx, repIdx + 1, myCycleId);
                } else if (pIdx + 1 < list.length) {
                    runListenRef.current(pIdx + 1, 0, myCycleId);
                } else {
                    setStatus('finished');
                }
            }, totalMs);
            timersRef.current.push(endId);
        },
        [clearAllTimers],
    );

    const runListen = useCallback(
        (pIdx: number, repIdx: number, myCycleId: number) => {
            if (cycleIdRef.current !== myCycleId) return;
            const {
                activePhrases: list,
                introPhrase: intro,
                lang: targetLang,
                voice: targetVoice,
                rate: speechRate,
                rhythm: targetRhythm,
            } = configRef.current;

            if (pIdx === -1) {
                if (!intro) {
                    if (list.length === 0) {
                        setStatus('finished');
                    } else {
                        runListenRef.current(0, 0, myCycleId);
                    }
                    return;
                }

                clearAllTimers();
                setStatus('listen');
                setPhraseIndex(-1);
                setRepetitionIndex(0);
                setResponseRemainingMs(0);

                wordSync.speak(intro.text, {
                    lang: targetLang,
                    rate: speechRate,
                    voice: targetVoice,
                    onFinish: (actualDurationSec) => {
                        if (cycleIdRef.current !== myCycleId) return;
                        const listenMs = Math.round(actualDurationSec * 1000);
                        setElapsedSessionMs((prev) => prev + listenMs);
                        if (list.length > 0) {
                            runListenRef.current(0, 0, myCycleId);
                        } else {
                            setStatus('finished');
                        }
                    },
                });
                return;
            }

            const phrase = list[pIdx];
            if (!phrase) {
                setStatus('finished');
                return;
            }

            clearAllTimers();
            setStatus('listen');
            setPhraseIndex(pIdx);
            setRepetitionIndex(repIdx);
            setResponseRemainingMs(0);

            wordSync.speak(phrase.text, {
                lang: targetLang,
                rate: speechRate,
                voice: targetVoice,
                onFinish: (actualDurationSec) => {
                    if (cycleIdRef.current !== myCycleId) return;
                    const listenMs = Math.round(actualDurationSec * 1000);
                    setElapsedSessionMs((prev) => prev + listenMs);
                    const respMs = Math.round(
                        computeResponseSeconds(actualDurationSec, targetRhythm) * 1000,
                    );
                    runRespond(pIdx, repIdx, respMs, myCycleId);
                },
            });
        },
        [clearAllTimers, runRespond, wordSync],
    );

    runListenRef.current = runListen;

    const start = useCallback(
        (startIndex?: number) => {
            const { activePhrases: list, introPhrase: intro } = configRef.current;
            if (list.length === 0 && !intro) return;

            const clampedIdx =
                typeof startIndex === 'number' && startIndex >= 0 && list.length > 0
                    ? Math.min(startIndex, list.length - 1)
                    : intro
                    ? -1
                    : 0;
            const myCycleId = cycleIdRef.current + 1;
            cycleIdRef.current = myCycleId;
            clearAllTimers();
            wordSync.stop();

            setPhraseIndex(clampedIdx);
            setRepetitionIndex(0);
            setElapsedSessionMs(0);
            setResponseRemainingMs(0);
            setResponseTotalMs(0);

            if (skipCountdown) {
                runListen(clampedIdx, 0, myCycleId);
                return;
            }

            setStatus('countdown');
            setCountdownValue(COUNTDOWN_SECONDS);

            for (let step = 1; step <= COUNTDOWN_SECONDS; step++) {
                const id = window.setTimeout(() => {
                    if (cycleIdRef.current !== myCycleId) return;
                    const nextVal = COUNTDOWN_SECONDS - step;
                    if (nextVal > 0) {
                        setCountdownValue(nextVal);
                    } else {
                        runListen(clampedIdx, 0, myCycleId);
                    }
                }, step * 1000);
                timersRef.current.push(id);
            }
        },
        [clearAllTimers, runListen, skipCountdown, wordSync],
    );

    const pause = useCallback(() => {
        const currentStatus = stateRef.current.status;
        if (currentStatus !== 'countdown' && currentStatus !== 'listen' && currentStatus !== 'respond') {
            return;
        }
        cycleIdRef.current += 1;
        clearAllTimers();
        wordSync.stop();
        setStatus('paused');
    }, [clearAllTimers, wordSync]);

    const resume = useCallback(() => {
        if (stateRef.current.status !== 'paused') return;
        const myCycleId = cycleIdRef.current + 1;
        cycleIdRef.current = myCycleId;
        runListen(stateRef.current.phraseIndex, stateRef.current.repetitionIndex, myCycleId);
    }, [runListen]);

    const togglePause = useCallback(() => {
        if (stateRef.current.status === 'paused') {
            resume();
        } else {
            pause();
        }
    }, [pause, resume]);

    const next = useCallback(() => {
        const list = configRef.current.activePhrases;
        const nextIdx = stateRef.current.phraseIndex + 1;
        const wasPaused = stateRef.current.status === 'paused';

        const myCycleId = cycleIdRef.current + 1;
        cycleIdRef.current = myCycleId;
        clearAllTimers();
        wordSync.stop();

        if (nextIdx >= list.length) {
            setStatus('finished');
            return;
        }

        if (wasPaused) {
            setPhraseIndex(nextIdx);
            setRepetitionIndex(0);
            setResponseRemainingMs(0);
        } else {
            runListen(nextIdx, 0, myCycleId);
        }
    }, [clearAllTimers, runListen, wordSync]);

    const previous = useCallback(() => {
        const minIdx = configRef.current.introPhrase ? -1 : 0;
        const prevIdx = Math.max(minIdx, stateRef.current.phraseIndex - 1);
        const wasPaused = stateRef.current.status === 'paused';

        const myCycleId = cycleIdRef.current + 1;
        cycleIdRef.current = myCycleId;
        clearAllTimers();
        wordSync.stop();

        if (wasPaused) {
            setPhraseIndex(prevIdx);
            setRepetitionIndex(0);
            setResponseRemainingMs(0);
        } else {
            runListen(prevIdx, 0, myCycleId);
        }
    }, [clearAllTimers, runListen, wordSync]);

    const replay = useCallback(() => {
        const { activePhrases: list, introPhrase: intro } = configRef.current;
        if (list.length === 0 && !intro) return;
        const myCycleId = cycleIdRef.current + 1;
        cycleIdRef.current = myCycleId;
        runListen(stateRef.current.phraseIndex, stateRef.current.repetitionIndex, myCycleId);
    }, [runListen]);

    const quit = useCallback(() => {
        cycleIdRef.current += 1;
        clearAllTimers();
        wordSync.stop();
        releaseWakeLock();
        setStatus('idle');
        setResponseRemainingMs(0);
        onQuit?.();
    }, [clearAllTimers, onQuit, releaseWakeLock, wordSync]);

    const restorePaused = useCallback(
        (pos: { phraseIndex: number; repetitionIndex?: number; elapsedSessionMs?: number }) => {
            const { activePhrases: list, introPhrase: intro } = configRef.current;
            if (list.length === 0 && !intro) {
                setStatus('finished');
                return;
            }
            cycleIdRef.current += 1;
            clearAllTimers();
            wordSync.stop();
            const clampedIdx =
                pos.phraseIndex === -1 && intro
                    ? -1
                    : list.length > 0
                    ? Math.max(0, Math.min(pos.phraseIndex, list.length - 1))
                    : -1;
            const clampedRep =
                clampedIdx === -1
                    ? 0
                    : Math.max(0, Math.min(pos.repetitionIndex ?? 0, configRef.current.repetitions - 1));
            setPhraseIndex(clampedIdx);
            setRepetitionIndex(clampedRep);
            setResponseRemainingMs(0);
            setResponseTotalMs(0);
            if (typeof pos.elapsedSessionMs === 'number') {
                setElapsedSessionMs(pos.elapsedSessionMs);
            }
            setStatus('paused');
        },
        [clearAllTimers, wordSync],
    );

    // Pause automatique en arrière-plan (R7) + maintien de l'écran allumé
    useEffect(() => {
        const isActive = status === 'countdown' || status === 'listen' || status === 'respond';
        if (isActive) {
            requestWakeLock();
        } else {
            releaseWakeLock();
        }
    }, [status, requestWakeLock, releaseWakeLock]);

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const handleVisibility = () => {
            if (document.hidden) {
                pause();
            }
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [pause]);

    // Arrêt complet au démontage
    useEffect(() => {
        return () => {
            cycleIdRef.current += 1;
            clearAllTimers();
            releaseWakeLock();
        };
    }, [clearAllTimers, releaseWakeLock]);

    const isIntro = phraseIndex === -1 && Boolean(introPhrase);
    const currentPhrase = isIntro ? introPhrase : activePhrases[phraseIndex] || null;

    return {
        status,
        countdownValue,
        phraseIndex,
        isIntro,
        repetitionIndex,
        totalPhrases: activePhrases.length,
        currentPhrase,
        responseRemainingMs,
        responseTotalMs,
        elapsedSessionMs,
        tokens: wordSync.tokens,
        revealedCount: wordSync.revealedCount,
        activeWordIndex: wordSync.activeWordIndex,
        isSpeaking: wordSync.isSpeaking,
        usingEstimation: wordSync.usingEstimation,
        start,
        restorePaused,
        pause,
        resume,
        togglePause,
        next,
        previous,
        replay,
        quit,
    };
}
