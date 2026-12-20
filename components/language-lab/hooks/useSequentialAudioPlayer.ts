import { useCallback, useEffect, useRef, useState } from 'react';

export type SequentialPlayerStatus = 'idle' | 'playing' | 'paused';

export interface PlaylistItem {
    /** Clé unique du clip (ex. `guided-phrase-3`), identique à `sessionRecordings` */
    key: string;
    /** URL blob ou source audio du clip */
    src: string;
}

export interface UseSequentialAudioPlayerOptions {
    /** Pause en millisecondes entre deux clips consécutifs (défaut : 400 ms) */
    gapMs?: number;
    /** Callback appelé lorsqu'une erreur empêche la lecture */
    onError?: (message: string) => void;
}

export interface SequentialAudioPlayer {
    status: SequentialPlayerStatus;
    activeListId: string | null;
    currentKey: string | null;
    /** Position 1-indexée dans la playlist active (0 si inactive) */
    position: number;
    /** Nombre total de clips dans la playlist active (0 si inactive) */
    total: number;
    /** Dernier message d'erreur éventuel */
    error: string | null;
    toggle: (listId: string, items: PlaylistItem[]) => void;
    stop: () => void;
}

interface InternalPlaybackState {
    status: SequentialPlayerStatus;
    activeListId: string | null;
    items: PlaylistItem[];
    index: number;
    inGap: boolean;
    succeededCount: number;
    runId: number;
}

const DEFAULT_GAP_MS = 400;
const PLAYBACK_BLOCKED_MSG = 'Impossible de lancer la lecture audio.';
const ALL_CLIPS_FAILED_MSG = 'Impossible de lire les enregistrements audio.';

function createInitialInternalState(runId = 0): InternalPlaybackState {
    return {
        status: 'idle',
        activeListId: null,
        items: [],
        index: -1,
        inGap: false,
        succeededCount: 0,
        runId,
    };
}

/** Met en pause les lecteurs `<audio>` du DOM et annule toute synthèse vocale en cours */
function pauseCompetingAudio(): void {
    if (typeof document !== 'undefined') {
        document.querySelectorAll('audio').forEach((el) => {
            if (!el.paused) {
                el.pause();
            }
        });
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
}

/**
 * Hook de lecture séquentielle pour une liste de clips audio.
 * Réutilise un seul élément `Audio` créé paresseusement afin de préserver
 * l'autorisation de lecture (Safari / WKWebView) sur l'ensemble de la playlist.
 */
export function useSequentialAudioPlayer(
    options: UseSequentialAudioPlayerOptions = {}
): SequentialAudioPlayer {
    const gapMs = options.gapMs ?? DEFAULT_GAP_MS;
    const onErrorRef = useRef(options.onError);
    onErrorRef.current = options.onError;

    const [status, setStatus] = useState<SequentialPlayerStatus>('idle');
    const [activeListId, setActiveListId] = useState<string | null>(null);
    const [currentKey, setCurrentKey] = useState<string | null>(null);
    const [position, setPosition] = useState(0);
    const [total, setTotal] = useState(0);
    const [error, setError] = useState<string | null>(null);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const gapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const internalRef = useRef<InternalPlaybackState>(createInitialInternalState());
    const mountedRef = useRef(true);

    const clearGapTimer = useCallback(() => {
        if (gapTimerRef.current !== null) {
            clearTimeout(gapTimerRef.current);
            gapTimerRef.current = null;
        }
    }, []);

    const resetAudioElement = useCallback((dispose: boolean) => {
        const audio = audioRef.current;
        if (!audio) return;

        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        if (typeof audio.removeAttribute === 'function') {
            audio.removeAttribute('src');
        } else {
            audio.src = '';
        }
        if (typeof audio.load === 'function') {
            audio.load();
        }
        if (dispose) {
            audioRef.current = null;
        }
    }, []);

    const getOrCreateAudio = useCallback((): HTMLAudioElement => {
        if (!audioRef.current) {
            audioRef.current = new Audio();
        }
        return audioRef.current;
    }, []);

    const resetToIdle = useCallback((errorMsg: string | null = null, disposeAudio = false) => {
        clearGapTimer();
        const nextRunId = internalRef.current.runId + 1;
        internalRef.current = createInitialInternalState(nextRunId);
        resetAudioElement(disposeAudio);

        if (mountedRef.current) {
            setStatus('idle');
            setActiveListId(null);
            setCurrentKey(null);
            setPosition(0);
            setTotal(0);
            setError(errorMsg);
        }
        if (errorMsg) {
            onErrorRef.current?.(errorMsg);
        }
    }, [clearGapTimer, resetAudioElement]);

    const attemptPlay = useCallback((audio: HTMLAudioElement, runId: number) => {
        try {
            const playResult = audio.play();
            if (playResult && typeof playResult.catch === 'function') {
                playResult.catch((err: unknown) => {
                    const current = internalRef.current;
                    if (current.runId !== runId || current.status !== 'playing') return;
                    const errName = (err as { name?: string } | null)?.name;
                    if (errName === 'AbortError') return;
                    resetToIdle(PLAYBACK_BLOCKED_MSG);
                });
            }
        } catch {
            if (internalRef.current.runId === runId) {
                resetToIdle(PLAYBACK_BLOCKED_MSG);
            }
        }
    }, [resetToIdle]);

    const playClipAt = useCallback((index: number, runId: number) => {
        const state = internalRef.current;
        if (state.runId !== runId) return;

        if (index < 0 || index >= state.items.length) {
            const allFailed = state.items.length > 0 && state.succeededCount === 0;
            resetToIdle(allFailed ? ALL_CLIPS_FAILED_MSG : null);
            return;
        }

        const item = state.items[index];
        state.index = index;
        state.inGap = false;
        state.status = 'playing';

        if (mountedRef.current) {
            setStatus('playing');
            setActiveListId(state.activeListId);
            setCurrentKey(item.key);
            setPosition(index + 1);
            setTotal(state.items.length);
            setError(null);
        }

        if (!item.src) {
            playClipAt(index + 1, runId);
            return;
        }

        const audio = getOrCreateAudio();

        const advanceAfterClip = () => {
            const current = internalRef.current;
            if (current.runId !== runId || current.status !== 'playing') return;

            const nextIndex = index + 1;
            if (nextIndex >= current.items.length) {
                resetToIdle(null);
                return;
            }

            if (gapMs > 0) {
                current.inGap = true;
                clearGapTimer();
                gapTimerRef.current = setTimeout(() => {
                    gapTimerRef.current = null;
                    const latest = internalRef.current;
                    if (latest.runId !== runId || latest.status !== 'playing') return;
                    latest.inGap = false;
                    playClipAt(nextIndex, runId);
                }, gapMs);
            } else {
                playClipAt(nextIndex, runId);
            }
        };

        audio.onended = () => {
            const current = internalRef.current;
            if (current.runId !== runId) return;
            current.succeededCount += 1;
            advanceAfterClip();
        };

        audio.onerror = () => {
            const current = internalRef.current;
            if (current.runId !== runId || current.status !== 'playing') return;
            playClipAt(index + 1, runId);
        };

        audio.src = item.src;
        attemptPlay(audio, runId);
    }, [attemptPlay, clearGapTimer, gapMs, getOrCreateAudio, resetToIdle]);

    const startPlaylist = useCallback((listId: string, items: PlaylistItem[]) => {
        clearGapTimer();
        resetAudioElement(false);

        const snapshot = items.slice();
        if (snapshot.length === 0) {
            resetToIdle(null);
            return;
        }

        pauseCompetingAudio();

        const nextRunId = internalRef.current.runId + 1;
        internalRef.current = {
            status: 'playing',
            activeListId: listId,
            items: snapshot,
            index: 0,
            inGap: false,
            succeededCount: 0,
            runId: nextRunId,
        };

        playClipAt(0, nextRunId);
    }, [clearGapTimer, playClipAt, resetAudioElement, resetToIdle]);

    const toggle = useCallback((listId: string, items: PlaylistItem[]) => {
        const state = internalRef.current;

        // Autre playlist ou lecture inactive : (re)démarrer sur cette liste
        if (state.status === 'idle' || state.activeListId !== listId) {
            startPlaylist(listId, items);
            return;
        }

        if (state.status === 'playing') {
            clearGapTimer();
            state.status = 'paused';
            if (!state.inGap && audioRef.current) {
                audioRef.current.pause();
            }
            if (mountedRef.current) {
                setStatus('paused');
            }
            return;
        }

        // Reprise depuis l'état 'paused'
        pauseCompetingAudio();
        const currentRunId = state.runId;
        state.status = 'playing';

        if (mountedRef.current) {
            setStatus('playing');
            setError(null);
        }

        if (state.inGap) {
            state.inGap = false;
            playClipAt(state.index + 1, currentRunId);
            return;
        }

        attemptPlay(getOrCreateAudio(), currentRunId);
    }, [attemptPlay, clearGapTimer, getOrCreateAudio, playClipAt, startPlaylist]);

    const stop = useCallback(() => {
        if (internalRef.current.status === 'idle' && gapTimerRef.current === null) {
            return;
        }
        resetToIdle(null);
    }, [resetToIdle]);

    // Cleanup au démontage (idempotent, compatible StrictMode)
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            resetToIdle(null, true);
        };
    }, [resetToIdle]);

    return {
        status,
        activeListId,
        currentKey,
        position,
        total,
        error,
        toggle,
        stop,
    };
}
