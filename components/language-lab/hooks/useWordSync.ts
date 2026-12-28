import { useState, useRef, useCallback, useEffect } from 'react';
import { estimatePhraseSpeechSeconds } from '../visualShadowingUtils';

export interface WordToken {
    index: number;
    text: string;
    start: number;
    end: number;
}

export interface SpeakWordSyncOptions {
    lang: string;
    rate: number;
    voice: SpeechSynthesisVoice | null;
    onFinish: (actualDurationSec: number) => void;
}

export interface UseWordSyncReturn {
    tokens: WordToken[];
    revealedCount: number;
    activeWordIndex: number;
    isSpeaking: boolean;
    usingEstimation: boolean;
    speak: (text: string, options: SpeakWordSyncOptions) => void;
    stop: () => void;
    revealAll: () => void;
}

const BOUNDARY_GRACE_MS = 350;
const DEFAULT_CHARS_PER_SEC = 13;

/**
 * Découpe une phrase en jetons de mots avec leurs positions de caractères,
 * pour faire correspondre `SpeechSynthesisEvent.charIndex` à un mot précis.
 */
export function tokenizeWords(text: string): WordToken[] {
    const tokens: WordToken[] = [];
    const re = /\S+/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
        tokens.push({
            index: tokens.length,
            text: match[0],
            start: match.index,
            end: match.index + match[0].length,
        });
    }
    return tokens;
}

function findWordIndexAtChar(tokens: WordToken[], charIndex: number): number {
    if (tokens.length === 0) return -1;
    for (let i = 0; i < tokens.length; i++) {
        if (charIndex < tokens[i].end) {
            return i;
        }
    }
    return tokens.length - 1;
}

/**
 * Hook de synchronisation mot à mot pour `speechSynthesis`.
 * - Utilise `onboundary` quand la voix l'émet.
 * - Bascule sur une estimation pondérée par la longueur des mots sinon,
 *   calibrée sur la durée réelle des phrases déjà lues avec la même voix.
 * - Applique un délai de sécurité si `onend` ne se déclenche jamais.
 * - Ignore tout rappel tardif après `stop()` ou démontage.
 */
export function useWordSync(): UseWordSyncReturn {
    const [tokens, setTokens] = useState<WordToken[]>([]);
    const [revealedCount, setRevealedCount] = useState(0);
    const [activeWordIndex, setActiveWordIndex] = useState(-1);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [usingEstimation, setUsingEstimation] = useState(false);

    const speakTokenRef = useRef(0);
    const timersRef = useRef<number[]>([]);
    const voiceSpeedRef = useRef<Map<string, number>>(new Map());

    const clearTimers = useCallback(() => {
        for (const id of timersRef.current) {
            window.clearTimeout(id);
        }
        timersRef.current = [];
    }, []);

    const stop = useCallback(() => {
        speakTokenRef.current += 1;
        clearTimers();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        setIsSpeaking(false);
        setActiveWordIndex(-1);
    }, [clearTimers]);

    const revealAll = useCallback(() => {
        setRevealedCount((prev) => Math.max(prev, tokens.length));
        setActiveWordIndex(-1);
    }, [tokens.length]);

    const speak = useCallback(
        (text: string, options: SpeakWordSyncOptions) => {
            const myToken = speakTokenRef.current + 1;
            speakTokenRef.current = myToken;
            clearTimers();

            const wordTokens = tokenizeWords(text);
            setTokens(wordTokens);
            setRevealedCount(0);
            setActiveWordIndex(-1);
            setUsingEstimation(false);

            if (wordTokens.length === 0) {
                setIsSpeaking(false);
                options.onFinish(0);
                return;
            }

            if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) {
                // Environnement sans speechSynthesis : simulation par estimation
                setIsSpeaking(true);
                setUsingEstimation(true);
                const estSec = estimatePhraseSpeechSeconds(text, options.rate);
                const stepMs = (estSec * 1000) / wordTokens.length;
                wordTokens.forEach((_, idx) => {
                    const id = window.setTimeout(() => {
                        if (speakTokenRef.current !== myToken) return;
                        setRevealedCount(idx + 1);
                        setActiveWordIndex(idx);
                    }, Math.round(idx * stepMs));
                    timersRef.current.push(id);
                });
                const endId = window.setTimeout(() => {
                    if (speakTokenRef.current !== myToken) return;
                    setRevealedCount(wordTokens.length);
                    setActiveWordIndex(-1);
                    setIsSpeaking(false);
                    options.onFinish(estSec);
                }, Math.round(estSec * 1000));
                timersRef.current.push(endId);
                return;
            }

            window.speechSynthesis.cancel();
            setIsSpeaking(true);

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = options.rate;
            if (options.voice) {
                utterance.voice = options.voice;
                utterance.lang = options.voice.lang;
            } else {
                utterance.lang = options.lang;
            }

            const voiceKey = options.voice?.voiceURI || options.voice?.name || options.lang;
            const calibratedBaseCps = voiceSpeedRef.current.get(voiceKey) ?? DEFAULT_CHARS_PER_SEC;
            const estimatedSec = Math.max(
                0.8,
                text.trim().length / (calibratedBaseCps * Math.max(0.4, options.rate)),
            );

            let boundaryReceived = false;
            let startedAt = 0;
            let finished = false;
            let estimationTimers: number[] = [];

            const clearEstimationTimers = () => {
                for (const id of estimationTimers) {
                    window.clearTimeout(id);
                }
                estimationTimers = [];
            };

            const finish = (fromSafety = false) => {
                if (finished || speakTokenRef.current !== myToken) return;
                finished = true;
                clearTimers();
                clearEstimationTimers();

                const elapsedSec = startedAt > 0 ? Math.max(0.4, (Date.now() - startedAt) / 1000) : estimatedSec;
                if (!fromSafety && startedAt > 0 && text.trim().length >= 6) {
                    const measuredBaseCps = Math.min(
                        30,
                        Math.max(5, text.trim().length / (elapsedSec * Math.max(0.4, options.rate))),
                    );
                    const updated = calibratedBaseCps * 0.6 + measuredBaseCps * 0.4;
                    voiceSpeedRef.current.set(voiceKey, updated);
                }

                if (fromSafety) {
                    window.speechSynthesis.cancel();
                }

                setRevealedCount(wordTokens.length);
                setActiveWordIndex(-1);
                setIsSpeaking(false);
                options.onFinish(elapsedSec);
            };

            const startEstimation = () => {
                if (boundaryReceived || finished || speakTokenRef.current !== myToken) return;
                setUsingEstimation(true);

                const totalChars = wordTokens.reduce((sum, t) => sum + t.text.length, 0) || 1;
                const elapsedMs = startedAt > 0 ? Date.now() - startedAt : BOUNDARY_GRACE_MS;
                const totalEstMs = Math.max(estimatedSec * 1000, elapsedMs + 300);
                const remainingMs = Math.max(200, totalEstMs - elapsedMs);

                // Révéler le premier mot immédiatement si aucun mot n'est encore affiché
                setRevealedCount((prev) => Math.max(prev, 1));
                setActiveWordIndex((prev) => (prev < 0 ? 0 : prev));

                let accChars = wordTokens[0].text.length;
                for (let i = 1; i < wordTokens.length; i++) {
                    const delay = Math.round((accChars / totalChars) * remainingMs);
                    accChars += wordTokens[i].text.length;
                    const id = window.setTimeout(() => {
                        if (speakTokenRef.current !== myToken || boundaryReceived || finished) return;
                        setRevealedCount(i + 1);
                        setActiveWordIndex(i);
                    }, delay);
                    estimationTimers.push(id);
                    timersRef.current.push(id);
                }
            };

            const graceId = window.setTimeout(() => {
                if (!boundaryReceived && !finished && speakTokenRef.current === myToken) {
                    startEstimation();
                }
            }, BOUNDARY_GRACE_MS);
            timersRef.current.push(graceId);

            // Délai de sécurité (R6) si onend ne se déclenche jamais
            const safetyMs = Math.max(4000, Math.round(estimatedSec * 1000 * 2.5 + 3000));
            const safetyId = window.setTimeout(() => {
                finish(true);
            }, safetyMs);
            timersRef.current.push(safetyId);

            utterance.onstart = () => {
                if (speakTokenRef.current !== myToken || finished) return;
                startedAt = Date.now();
            };

            utterance.onboundary = (event: SpeechSynthesisEvent) => {
                if (speakTokenRef.current !== myToken || finished) return;
                if (event.name && event.name !== 'word') return;
                if (!boundaryReceived) {
                    boundaryReceived = true;
                    setUsingEstimation(false);
                    clearEstimationTimers();
                }
                const wordIdx = findWordIndexAtChar(wordTokens, event.charIndex);
                if (wordIdx >= 0) {
                    setRevealedCount((prev) => Math.max(prev, wordIdx + 1));
                    setActiveWordIndex(wordIdx);
                }
            };

            utterance.onend = () => {
                finish(false);
            };

            utterance.onerror = () => {
                finish(false);
            };

            window.speechSynthesis.speak(utterance);
        },
        [clearTimers],
    );

    useEffect(() => {
        return () => {
            speakTokenRef.current += 1;
            clearTimers();
            if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
                window.speechSynthesis.cancel();
            }
        };
    }, [clearTimers]);

    return {
        tokens,
        revealedCount,
        activeWordIndex,
        isSpeaking,
        usingEstimation,
        speak,
        stop,
        revealAll,
    };
}
