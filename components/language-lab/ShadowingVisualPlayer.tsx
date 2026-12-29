import React, { useEffect, useRef, useState } from 'react';
import { VisualPhraseItem, VisualRhythm } from './visualShadowingUtils';
import { useVisualShadowing } from './hooks/useVisualShadowing';
import { AnchoredPopover } from '../ui/AnchoredPopover';

export interface VisualPlayerPosition {
    phraseIndex: number;
    repetitionIndex: number;
    elapsedSessionMs: number;
}

interface ShadowingVisualPlayerProps {
    phrases: VisualPhraseItem[];
    introPhrase?: VisualPhraseItem | null;
    startIndex?: number;
    initialPosition?: VisualPlayerPosition | null;
    onPositionChange?: (pos: VisualPlayerPosition) => void;
    lang: string;
    targetLangName: string;
    availableVoices: SpeechSynthesisVoice[];
    selectedVoice: SpeechSynthesisVoice | null;
    onSelectVoice: (voice: SpeechSynthesisVoice) => void;
    rate: number;
    rhythm: VisualRhythm;
    repetitions: number;
    showTranslation: boolean;
    onQuit: () => void;
    onNewContent?: () => void;
}

function formatDuration(ms: number): string {
    const totalSec = Math.max(0, Math.round(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    if (min === 0) return `${sec} s`;
    return `${min} min ${sec.toString().padStart(2, '0')} s`;
}

export function sortVoicesLocalFirst(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
    return [...voices].sort((a, b) => Number(b.localService) - Number(a.localService));
}

export const ShadowingVisualPlayer: React.FC<ShadowingVisualPlayerProps> = ({
    phrases,
    introPhrase = null,
    startIndex,
    initialPosition,
    onPositionChange,
    lang,
    targetLangName,
    availableVoices,
    selectedVoice,
    onSelectVoice,
    rate,
    rhythm,
    repetitions,
    showTranslation,
    onQuit,
    onNewContent,
}) => {
    const engine = useVisualShadowing({
        phrases,
        introPhrase,
        lang,
        voice: selectedVoice,
        rate,
        rhythm,
        repetitions,
        onQuit,
    });

    const [showVoicePopover, setShowVoicePopover] = useState(false);
    const voiceBtnRef = useRef<HTMLButtonElement>(null);

    // Démarrage automatique au montage, ou reprise en pause au retour des Paramètres (D8/R6)
    useEffect(() => {
        if (initialPosition) {
            engine.restorePaused(initialPosition);
        } else {
            engine.start(startIndex);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        onPositionChange?.({
            phraseIndex: engine.phraseIndex,
            repetitionIndex: engine.repetitionIndex,
            elapsedSessionMs: engine.elapsedSessionMs,
        });
    }, [engine.phraseIndex, engine.repetitionIndex, engine.elapsedSessionMs, onPositionChange]);

    // Raccourcis clavier (actifs uniquement dans le lecteur)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            if (e.code === 'Space') {
                e.preventDefault();
                engine.togglePause();
            } else if (e.code === 'ArrowLeft') {
                e.preventDefault();
                engine.previous();
            } else if (e.code === 'ArrowRight') {
                e.preventDefault();
                engine.next();
            } else if (e.key === 'r' || e.key === 'R') {
                e.preventDefault();
                engine.replay();
            } else if (e.code === 'Escape') {
                e.preventDefault();
                engine.quit();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [engine]);

    const sortedVoices = sortVoicesLocalFirst(availableVoices);
    const progressPct =
        engine.isIntro || engine.totalPhrases <= 0
            ? 0
            : Math.round(((engine.phraseIndex + 1) / engine.totalPhrases) * 100);

    // ── Écran de fin ──────────────────────────────────────────────────────────
    if (engine.status === 'finished') {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-6">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-3xl">
                    <i className="fas fa-check" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                    <h2 className="text-2xl font-black text-gray-800 dark:text-gray-100">
                        Séance terminée !
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Shadowing Visuel rapide en <strong>{targetLangName}</strong>
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
                    <div className="rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4">
                        <div className="text-2xl font-black text-primary">{engine.totalPhrases}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            phrase{engine.totalPhrases > 1 ? 's' : ''}
                        </div>
                    </div>
                    <div className="rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4">
                        <div className="text-2xl font-black text-indigo-500">
                            {formatDuration(engine.elapsedSessionMs)}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">temps passé</div>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
                    <button
                        type="button"
                        onClick={() => engine.start(0)}
                        className="flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-primary to-indigo-600 text-white shadow hover:opacity-90 transition-opacity motion-reduce:transition-none"
                    >
                        <i className="fas fa-redo mr-2" aria-hidden="true" />
                        Recommencer
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            if (onNewContent) {
                                onNewContent();
                            } else {
                                engine.quit();
                            }
                        }}
                        className="flex-1 py-3 px-4 rounded-xl font-bold text-sm border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors motion-reduce:transition-none"
                    >
                        Nouveau contenu
                    </button>
                </div>
            </div>
        );
    }

    // ── État actif / pause / décompte ─────────────────────────────────────────
    const isListen = engine.status === 'listen';
    const isRespond = engine.status === 'respond';
    const isPaused = engine.status === 'paused';
    const isCountdown = engine.status === 'countdown';

    const ambianceClasses = isListen
        ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800'
        : isRespond
        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
        : 'bg-gray-50/70 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700';

    const responseRatio =
        engine.responseTotalMs > 0
            ? Math.max(0, Math.min(1, engine.responseRemainingMs / engine.responseTotalMs))
            : 0;
    const responseSecondsLeft = Math.ceil(engine.responseRemainingMs / 1000);
    const ringRadius = 14;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringDashoffset = ringCircumference * (1 - responseRatio);

    return (
        <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 gap-4 overflow-y-auto">
            {/* Barre supérieure */}
            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={engine.quit}
                        aria-label="Quitter le lecteur"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors motion-reduce:transition-none"
                    >
                        <i className="fas fa-times" aria-hidden="true" />
                    </button>

                    <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-200">
                            Visuel rapide
                        </span>
                        <button
                            ref={voiceBtnRef}
                            type="button"
                            onClick={() => setShowVoicePopover((p) => !p)}
                            aria-label="Changer de voix"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-[11px] text-gray-600 dark:text-gray-300 hover:text-primary transition-colors motion-reduce:transition-none"
                        >
                            <i className="fas fa-microphone-alt text-primary text-[10px]" aria-hidden="true" />
                            <span className="max-w-[110px] truncate">
                                {selectedVoice?.name || 'Voix'}
                            </span>
                        </button>
                        <AnchoredPopover
                            anchorRef={voiceBtnRef}
                            isOpen={showVoicePopover}
                            onClose={() => setShowVoicePopover(false)}
                            align="center"
                            width={260}
                            ariaLabel="Voix disponibles"
                            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-2xl shadow-2xl p-2 max-h-64 overflow-y-auto"
                        >
                            <div className="space-y-1">
                                {sortedVoices.map((v) => {
                                    const active = selectedVoice?.name === v.name;
                                    return (
                                        <button
                                            key={`${v.name}-${v.lang}`}
                                            type="button"
                                            onClick={() => {
                                                onSelectVoice(v);
                                                setShowVoicePopover(false);
                                            }}
                                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 ${
                                                active
                                                    ? 'bg-primary/10 text-primary font-bold'
                                                    : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                                            }`}
                                        >
                                            <span className="truncate">{v.name}</span>
                                            {v.localService && (
                                                <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                                                    Meilleure synchro
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </AnchoredPopover>
                    </div>

                    <span className="text-xs font-bold tabular-nums text-gray-500 dark:text-gray-400">
                        {engine.isIntro ? 'Intro' : `${engine.phraseIndex + 1}/${engine.totalPhrases}`}
                    </span>
                </div>

                {/* Barre de progression */}
                <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                    <div
                        className="h-full bg-gradient-to-r from-primary to-indigo-500 transition-all duration-300 motion-reduce:transition-none"
                        style={{ width: `${progressPct}%` }}
                    />
                </div>
            </div>

            {/* Zone centrale d'ambiance */}
            <div
                className={`flex-1 flex flex-col items-center justify-center rounded-3xl border p-6 sm:p-8 text-center transition-colors duration-300 motion-reduce:transition-none ${ambianceClasses}`}
            >
                {isCountdown ? (
                    <div className="space-y-3">
                        <p className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">
                            Préparez-vous
                        </p>
                        <div className="text-6xl font-black text-primary tabular-nums">
                            {engine.countdownValue}
                        </div>
                    </div>
                ) : (
                    <div className="w-full max-w-2xl space-y-6">
                        {/* Indicateur d'état */}
                        <div className="flex items-center justify-center gap-2">
                            {isListen && engine.isIntro && (
                                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                                    <i className="fas fa-book-open" aria-hidden="true" />
                                    Introduction
                                </span>
                            )}
                            {isListen && !engine.isIntro && (
                                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-extrabold uppercase tracking-wider">
                                    <i className="fas fa-volume-up" aria-hidden="true" />
                                    Écoutez
                                </span>
                            )}
                            {isRespond && (
                                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
                                    <i className="fas fa-microphone" aria-hidden="true" />
                                    À vous
                                </span>
                            )}
                            {isPaused && (
                                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                                    <i className="fas fa-pause" aria-hidden="true" />
                                    En pause
                                </span>
                            )}
                        </div>

                        {/* Phrase mot à mot (D7 : mise en page fixe, mots non dits invisibles) */}
                        <div
                            className="text-2xl sm:text-3xl md:text-4xl font-bold leading-relaxed text-gray-900 dark:text-gray-50 select-none"
                            aria-live="polite"
                        >
                            {engine.tokens.length > 0 ? (
                                engine.tokens.map((tok, idx) => {
                                    const isRevealed = !isListen || idx < engine.revealedCount;
                                    const isCurrent = isListen && idx === engine.activeWordIndex;
                                    return (
                                        <span
                                            key={`${engine.phraseIndex}-${tok.index}`}
                                            className={`inline-block mr-2 transition-opacity duration-100 motion-reduce:transition-none ${
                                                isRevealed ? 'opacity-100' : 'opacity-0'
                                            } ${
                                                isCurrent
                                                    ? 'text-primary dark:text-sky-400 underline decoration-2 underline-offset-4'
                                                    : ''
                                            }`}
                                        >
                                            {tok.text}
                                        </span>
                                    );
                                })
                            ) : (
                                <span>{engine.currentPhrase?.text}</span>
                            )}
                        </div>

                        {/* Traduction facultative */}
                        {showTranslation && engine.currentPhrase?.translation && (
                            <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400">
                                {engine.currentPhrase.translation}
                            </p>
                        )}

                        {/* Compte à rebours circulaire "À vous" */}
                        <div className="h-10 flex items-center justify-center">
                            {isRespond && (
                                <div className="inline-flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm tabular-nums">
                                    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
                                        <circle
                                            cx="17"
                                            cy="17"
                                            r={ringRadius}
                                            fill="none"
                                            stroke="currentColor"
                                            strokeOpacity="0.2"
                                            strokeWidth="3"
                                        />
                                        <circle
                                            cx="17"
                                            cy="17"
                                            r={ringRadius}
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="3"
                                            strokeLinecap="round"
                                            strokeDasharray={ringCircumference}
                                            strokeDashoffset={ringDashoffset}
                                            transform="rotate(-90 17 17)"
                                        />
                                    </svg>
                                    <span>{responseSecondsLeft} s</span>
                                </div>
                            )}
                            {isListen && engine.usingEstimation && (
                                <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                    Synchronisation estimée
                                </span>
                            )}
                        </div>

                        {/* Points de répétition (masqués pendant l'introduction) */}
                        {!engine.isIntro && (
                            <div
                                className="flex items-center justify-center gap-2"
                                aria-label={`Répétition ${engine.repetitionIndex + 1} sur ${repetitions}`}
                            >
                                {Array.from({ length: repetitions }, (_, idx) => (
                                    <span
                                        key={idx}
                                        className={`w-2.5 h-2.5 rounded-full transition-colors motion-reduce:transition-none ${
                                            idx <= engine.repetitionIndex
                                                ? 'bg-primary'
                                                : 'bg-gray-300 dark:bg-gray-600'
                                        }`}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Commandes */}
            <div className="flex flex-col items-center gap-2">
                <div className="flex items-center justify-center gap-3 sm:gap-5">
                    <button
                        type="button"
                        onClick={engine.previous}
                        aria-label="Phrase précédente"
                        className="w-11 h-11 rounded-full border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center justify-center transition-colors motion-reduce:transition-none"
                    >
                        <i className="fas fa-step-backward" aria-hidden="true" />
                    </button>

                    <button
                        type="button"
                        onClick={engine.togglePause}
                        aria-label={isPaused ? 'Reprendre' : 'Pause'}
                        className="w-14 h-14 rounded-full bg-gradient-to-r from-primary to-indigo-600 text-white shadow-lg hover:opacity-90 flex items-center justify-center text-lg transition-opacity motion-reduce:transition-none"
                    >
                        <i className={`fas fa-${isPaused ? 'play' : 'pause'}`} aria-hidden="true" />
                    </button>

                    <button
                        type="button"
                        onClick={engine.replay}
                        aria-label="Réécouter"
                        className="w-11 h-11 rounded-full border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center justify-center transition-colors motion-reduce:transition-none"
                    >
                        <i className="fas fa-redo" aria-hidden="true" />
                    </button>

                    <button
                        type="button"
                        onClick={engine.next}
                        aria-label="Phrase suivante"
                        className="w-11 h-11 rounded-full border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center justify-center transition-colors motion-reduce:transition-none"
                    >
                        <i className="fas fa-step-forward" aria-hidden="true" />
                    </button>
                </div>
                <p className="hidden sm:block text-[11px] text-gray-400 dark:text-gray-500">
                    Espace : pause · ← / → : précédent / suivant · R : réécouter · Échap : quitter
                </p>
            </div>
        </div>
    );
};
