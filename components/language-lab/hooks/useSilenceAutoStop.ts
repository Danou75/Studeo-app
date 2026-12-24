import { useEffect, useRef } from 'react';

export interface UseSilenceAutoStopOptions {
    enabled: boolean;
    listeningStatus: string;
    transcript: string;
    onStop: () => void;
    silenceAfterSpeechMs?: number;
    noSpeechTimeoutMs?: number;
}

/**
 * Détection de fin de parole côté natif (Web Speech API, mode auto uniquement — D0).
 * - Coupe via `onStop()` après `silenceAfterSpeechMs` (2 s) sans nouveau transcript après la parole.
 * - Coupe après `noSpeechTimeoutMs` (6 s) si rien n'est entendu.
 */
export function useSilenceAutoStop({
    enabled,
    listeningStatus,
    transcript,
    onStop,
    silenceAfterSpeechMs = 2000,
    noSpeechTimeoutMs = 6000,
}: UseSilenceAutoStopOptions) {
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const onStopRef = useRef(onStop);
    onStopRef.current = onStop;

    useEffect(() => {
        if (!enabled || listeningStatus !== 'listening') {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
            return;
        }

        const hasSpeech = transcript.trim().length > 0;
        const delay = hasSpeech ? silenceAfterSpeechMs : noSpeechTimeoutMs;

        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }

        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            onStopRef.current();
        }, delay);

        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };
    }, [enabled, listeningStatus, transcript, silenceAfterSpeechMs, noSpeechTimeoutMs]);
}
