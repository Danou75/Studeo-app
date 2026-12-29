import React, { Dispatch, SetStateAction, useState, useEffect, useCallback, useRef } from 'react';
import { PronunciationChallenge, getTurnRole } from './pronunciationUtils';
import { usePronunciationSource, SourcePayload, toSavedSourceContent } from './hooks/usePronunciationSource';
import { PronunciationSourcePanel } from './PronunciationSourcePanel';
import { ChallengeSettingsPanel } from './ChallengeSettingsPanel';
import { DialogueSettingsPanel } from './DialogueSettingsPanel';
import { DialogueHistory } from './DialogueHistory';
import { useDialogueVoices } from './hooks/useDialogueVoices';
import { useSilenceAutoStop } from './hooks/useSilenceAutoStop';
import { usePronunciationShortcuts } from './hooks/usePronunciationShortcuts';
import { ShortcutsHelp, KbdHint, ShortcutsScreen } from './ShortcutsHelp';
import { EditablePhraseList } from './EditablePhraseList';
import { VisualPhraseItem, parseVisualList } from './visualShadowingUtils';
import { CoachErrorBanner } from './CoachErrorBanner';
import { AutoAdvanceBar } from './AutoAdvanceBar';
import { PronunciationRecap, PronunciationSessionResult } from './PronunciationRecap';
import { useAutoReadMode, SpeakFn } from './hooks/useAutoReadMode';
import { celebrate } from './celebrations';
import { useDraftState } from '../../hooks/useDraftState';
import { draftKey } from '../../stores/useLabDraftStore';
import type { ChallengePrefs, DialoguePrefs } from './hooks/usePronunciationCoach';
import type { UserFacingError } from '../../services/aiErrorMessages';
import type { SavedSourceContent } from '../../types';

export interface PronunciationCoachViewProps {
    activeLang: string;
    t: (key: string) => string;
    pronunciationChallenges: PronunciationChallenge[];
    setPronunciationChallenges: Dispatch<SetStateAction<PronunciationChallenge[]>>;
    pronunciationType: 'challenges' | 'dialogue';
    currentChallengeIndex: number;
    setCurrentChallengeIndex: Dispatch<SetStateAction<number>>;
    pronunciationResult: {score: number, feedback: string} | null;
    setPronunciationResult: Dispatch<SetStateAction<{score: number, feedback: string} | null>>;
    sessionResults?: PronunciationSessionResult[];
    sessionFinished?: boolean;
    nextChallenge?: () => void;
    skipChallenge?: () => void;
    repeatWeakest?: () => void;
    restartSession?: () => void;
    quitPronunciation?: () => void;
    isGeneratingChallenges: boolean;
    challengePrefs?: ChallengePrefs;
    setChallengePrefs?: (prefs: ChallengePrefs | ((prev: ChallengePrefs) => ChallengePrefs)) => void;
    challengeTheme?: string;
    setChallengeTheme?: (theme: string) => void;
    showChallengeSettings?: boolean;
    setShowChallengeSettings?: (show: boolean) => void;
    dialoguePrefs?: DialoguePrefs;
    setDialoguePrefs?: (prefs: DialoguePrefs | ((prev: DialoguePrefs) => DialoguePrefs)) => void;
    dialogueTopic: string;
    setDialogueTopic: (topic: string) => void;
    dialogueLevel: 'beginner' | 'intermediate' | 'advanced';
    setDialogueLevel: (level: 'beginner' | 'intermediate' | 'advanced') => void;
    showTopicInput: boolean;
    setShowTopicInput: (show: boolean) => void;
    noSpeech?: boolean;
    clearNoSpeech?: () => void;
    generatePronunciationChallenges: (mode?: 'challenges' | 'dialogue') => void;
    generateFromSource?: (mode: 'native' | 'ai' | 'as-is', payload: SourcePayload) => void;
    retryLastGeneration?: () => void;
    onNavigateToSettings?: () => void;
    generationError: UserFacingError | null;
    clearGenerationError: () => void;
    speak: SpeakFn;
    availableVoices?: SpeechSynthesisVoice[];
    selectedVoice?: SpeechSynthesisVoice | null;
    transcript: string;
    resetTranscript: () => void;
    listeningStatus: string;
    startListening: () => void;
    stopListening: () => void;
    tutorId?: string;
    autoMode?: boolean;
    setAutoMode?: (value: boolean | ((prev: boolean) => boolean)) => void;
    savedSourceContents?: SavedSourceContent[];
    onSaveSourceContent?: (source: SavedSourceContent) => void;
    initialSourceContent?: SavedSourceContent;
}

export const PronunciationCoachView: React.FC<PronunciationCoachViewProps> = ({
    activeLang,
    t,
    pronunciationChallenges,
    setPronunciationChallenges,
    pronunciationType,
    currentChallengeIndex,
    setCurrentChallengeIndex,
    pronunciationResult,
    setPronunciationResult,
    sessionResults = [],
    sessionFinished = false,
    nextChallenge,
    skipChallenge,
    repeatWeakest,
    restartSession,
    quitPronunciation,
    isGeneratingChallenges,
    challengePrefs = { count: 10, difficulty: 'progressive' },
    setChallengePrefs,
    challengeTheme = '',
    setChallengeTheme,
    showChallengeSettings = false,
    setShowChallengeSettings,
    dialoguePrefs = { exchanges: 5, userSpeaker: 'A', level: 'intermediate' },
    setDialoguePrefs,
    dialogueTopic,
    setDialogueTopic,
    setDialogueLevel,
    showTopicInput,
    setShowTopicInput,
    noSpeech = false,
    clearNoSpeech,
    generatePronunciationChallenges,
    generateFromSource,
    retryLastGeneration,
    onNavigateToSettings,
    generationError,
    clearGenerationError,
    speak,
    availableVoices = [],
    selectedVoice = null,
    transcript,
    resetTranscript,
    listeningStatus,
    startListening,
    stopListening,
    tutorId,
    autoMode: controlledAutoMode,
    setAutoMode: controlledSetAutoMode,
    savedSourceContents = [],
    onSaveSourceContent,
    initialSourceContent,
}) => {
    const source = usePronunciationSource(activeLang);
    const [showSourcePanel, setShowSourcePanel] = useDraftState<boolean>(
        draftKey('coach', activeLang, 'showSourcePanel'),
        Boolean(initialSourceContent),
    );
    const [loadedSourceId, setLoadedSourceId] = useDraftState<string | null>(
        draftKey('coach', activeLang, 'loadedSourceId'),
        null,
    );

    useEffect(() => {
        if (initialSourceContent && initialSourceContent.id !== loadedSourceId) {
            source.loadSavedSource(initialSourceContent);
            setShowSourcePanel(true);
            setLoadedSourceId(initialSourceContent.id);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialSourceContent?.id]);

    const [attempt, setAttempt] = useDraftState<number>(draftKey('coach', activeLang, 'attempt'), 0);
    const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
    const [isEditingList, setIsEditingList] = useState(false);
    const [editItems, setEditItems] = useState<VisualPhraseItem[]>([]);
    const [editInitialItems, setEditInitialItems] = useState<VisualPhraseItem[]>([]);
    const [editExcludedIds, setEditExcludedIds] = useState<string[]>([]);
    const [editHasChanges, setEditHasChanges] = useState(false);
    const editSeqRef = useRef(0);
    const micBtnRef = useRef<HTMLButtonElement>(null);
    const nextBtnRef = useRef<HTMLButtonElement>(null);
    const aiContinueBtnRef = useRef<HTMLButtonElement>(null);
    const { voiceB, voiceBPitch, setVoiceBByName } = useDialogueVoices(activeLang, availableVoices, selectedVoice);

    const userSpeaker = dialoguePrefs.userSpeaker;
    const currentChallenge = pronunciationChallenges[currentChallengeIndex];

    const openListEditor = () => {
        stopListening();
        const mapped: VisualPhraseItem[] = pronunciationChallenges.map((c, idx) => ({
            id: `sess-${idx}`,
            text: c.text,
            translation: c.translation,
            included: true,
        }));
        setEditItems(mapped);
        setEditInitialItems(mapped);
        setEditExcludedIds([]);
        setEditHasChanges(false);
        setIsEditingList(true);
    };

    const applyListEditor = () => {
        const excludedSet = new Set(editExcludedIds);
        const kept = editItems.filter((item) => !excludedSet.has(item.id));
        if (kept.length === 0) return;

        const byText = new Map<string, PronunciationChallenge>();
        for (const c of pronunciationChallenges) {
            if (!byText.has(c.text)) {
                byText.set(c.text, c);
            }
        }

        const nextChallenges: PronunciationChallenge[] = kept.map((item) => {
            const existing = byText.get(item.text);
            if (existing) {
                return {
                    ...existing,
                    translation: item.translation ?? existing.translation,
                };
            }
            return {
                text: item.text,
                translation: item.translation,
            };
        });

        setPronunciationChallenges(nextChallenges);
        setCurrentChallengeIndex((prev) => {
            const idx = typeof prev === 'number' ? prev : 0;
            return Math.min(idx, nextChallenges.length - 1);
        });
        setPronunciationResult(null);
        clearNoSpeech?.();
        resetTranscript();
        setAttempt(0);
        setIsEditingList(false);
    };
    const currentSpeaker = currentChallenge?.speaker ?? (currentChallengeIndex % 2 === 0 ? 'A' : 'B');
    const isExerciseActive = pronunciationChallenges.length > 0 && !sessionFinished;
    const isAiTurn = Boolean(
        isExerciseActive &&
        pronunciationType === 'dialogue' &&
        currentChallenge &&
        getTurnRole(currentChallenge, userSpeaker) === 'ai'
    );

    const handleAdvanceInternal = useCallback(() => {
        setPronunciationResult(null);
        clearNoSpeech?.();
        resetTranscript();
        setAttempt(0);
        if (nextChallenge) {
            nextChallenge();
        } else if (currentChallengeIndex < pronunciationChallenges.length - 1) {
            setCurrentChallengeIndex(prev => (prev as number) + 1);
        } else {
            setPronunciationChallenges([]);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nextChallenge, currentChallengeIndex, pronunciationChallenges.length]);

    const {
        autoMode,
        toggleAutoMode,
        isAutoSpeaking,
        isAiTurnFailed,
        advanceRemainingMs,
        pauseAdvance,
        cancelAutoSequence,
        restartCurrent,
    } = useAutoReadMode({
        isActive: isExerciseActive,
        challengeKey: currentChallengeIndex,
        challengeText: currentChallenge?.text ?? null,
        isAiTurn,
        hasResult: Boolean(pronunciationResult),
        listeningStatus,
        speak,
        startListening,
        speakAiTurns: pronunciationType === 'dialogue',
        aiVoice: voiceB,
        aiPitch: voiceBPitch,
        scoreForAdvance: pronunciationResult?.score ?? null,
        onAdvance: handleAdvanceInternal,
        attempt,
        autoMode: controlledAutoMode,
        onSetAutoMode: controlledSetAutoMode,
    });

    // Détection de fin de parole native en mode auto (G0 / D0)
    useSilenceAutoStop({
        enabled: isExerciseActive && autoMode && !isAiTurn && !pronunciationResult,
        listeningStatus,
        transcript,
        onStop: stopListening,
    });

    // Gamification (D7) : confettis si score >= 80
    useEffect(() => {
        if (pronunciationResult && pronunciationResult.score >= 80) {
            celebrate(pronunciationResult.score);
        }
    }, [pronunciationResult]);

    const handleNext = () => {
        cancelAutoSequence();
        handleAdvanceInternal();
    };

    const handleRetry = () => {
        pauseAdvance();
        setPronunciationResult(null);
        clearNoSpeech?.();
        resetTranscript();
        restartCurrent();
        setAttempt((prev) => prev + 1);
    };

    // Total de répliques à prononcer par l'utilisateur (F5)
    const userTotalChallenges = pronunciationType === 'dialogue'
        ? pronunciationChallenges.filter((c) => getTurnRole(c, userSpeaker) === 'user').length
        : pronunciationChallenges.length;

    const handleSkip = () => {
        cancelAutoSequence();
        resetTranscript();
        if (skipChallenge) {
            skipChallenge();
        } else {
            handleNext();
        }
    };

    const handleQuit = () => {
        cancelAutoSequence();
        resetTranscript();
        if (quitPronunciation) {
            quitPronunciation();
        } else {
            setPronunciationChallenges([]);
        }
    };

    const handleListenCurrent = () => {
        if (!currentChallenge) return;
        if (isAiTurn) {
            speak(currentChallenge.text, undefined, voiceB, { pitch: voiceBPitch });
        } else {
            speak(currentChallenge.text);
        }
    };

    const handleToggleMic = () => {
        if (isAiTurn || pronunciationResult || listeningStatus === 'processing') return;
        cancelAutoSequence();
        clearNoSpeech?.();
        if (listeningStatus === 'listening') {
            stopListening();
        } else {
            startListening();
        }
    };

    // Détermination de l'écran actif pour l'aide clavier (D8 / D10)
    const currentScreen: ShortcutsScreen =
        sessionFinished && pronunciationChallenges.length > 0
            ? 'recap'
            : pronunciationChallenges.length > 0
                ? 'exercise'
                : showChallengeSettings || showTopicInput || showSourcePanel
                    ? 'settings'
                    : 'home';

    // Focus automatique du bouton principal à chaque changement d'état (D9 / H2)
    useEffect(() => {
        if (currentScreen !== 'exercise') return;
        if (isAiTurn) {
            aiContinueBtnRef.current?.focus();
        } else if (pronunciationResult) {
            nextBtnRef.current?.focus();
        } else {
            micBtnRef.current?.focus();
        }
    }, [currentScreen, currentChallengeIndex, isAiTurn, pronunciationResult]);

    // Raccourcis clavier globaux (D7–D8 / H1 / H4)
    const shortcutBindings: Record<string, (e: KeyboardEvent) => void> = {
        '?': () => setShortcutsHelpOpen((prev) => !prev),
    };

    if (currentScreen === 'home') {
        if (!isGeneratingChallenges) {
            shortcutBindings['d'] = () => {
                setShowTopicInput(false);
                setShowSourcePanel(false);
                if (setShowChallengeSettings) setShowChallengeSettings(true);
                else generatePronunciationChallenges('challenges');
            };
            shortcutBindings['o'] = () => {
                setShowChallengeSettings?.(false);
                setShowSourcePanel(false);
                setShowTopicInput(true);
            };
            shortcutBindings['c'] = () => {
                setShowChallengeSettings?.(false);
                setShowTopicInput(false);
                setShowSourcePanel(true);
            };
            shortcutBindings['a'] = () => toggleAutoMode();
        }
    } else if (currentScreen === 'settings') {
        shortcutBindings['Escape'] = () => {
            if (shortcutsHelpOpen) {
                setShortcutsHelpOpen(false);
                return;
            }
            setShowChallengeSettings?.(false);
            setShowTopicInput(false);
            setShowSourcePanel(false);
        };
    } else if (currentScreen === 'exercise') {
        shortcutBindings['Escape'] = () => {
            if (shortcutsHelpOpen) {
                setShortcutsHelpOpen(false);
                return;
            }
            handleQuit();
        };
        shortcutBindings['l'] = () => handleListenCurrent();
        shortcutBindings[' '] = () => handleToggleMic();
        shortcutBindings['Enter'] = () => {
            if (isAiTurn || pronunciationResult) handleNext();
        };
        shortcutBindings['ArrowRight'] = () => {
            if (isAiTurn || pronunciationResult) handleNext();
        };
        shortcutBindings['r'] = () => {
            if (pronunciationResult || noSpeech) handleRetry();
        };
        shortcutBindings['p'] = () => {
            if (!isAiTurn) {
                if (pronunciationResult && advanceRemainingMs !== null) {
                    pauseAdvance();
                } else if (!pronunciationResult) {
                    handleSkip();
                }
            }
        };
    } else if (currentScreen === 'recap') {
        const hasWeakest = sessionResults.some((r) => !r.skipped && r.score !== null && r.score < 70);
        shortcutBindings['Escape'] = () => {
            if (shortcutsHelpOpen) {
                setShortcutsHelpOpen(false);
                return;
            }
            handleQuit();
        };
        shortcutBindings['Enter'] = () => handleQuit();
        shortcutBindings['n'] = () => {
            resetTranscript();
            setAttempt(0);
            restartSession?.();
        };
        if (hasWeakest) {
            shortcutBindings['r'] = () => {
                resetTranscript();
                setAttempt(0);
                repeatWeakest?.();
            };
        }
    }

    usePronunciationShortcuts({
        enabled: !isEditingList,
        bindings: shortcutBindings,
    });

    return (
        <div className="flex-1 flex flex-col p-4 overflow-hidden relative bg-gray-50 dark:bg-gray-900">
            {sessionFinished && pronunciationChallenges.length > 0 ? (
                <PronunciationRecap
                    results={sessionResults}
                    totalChallenges={userTotalChallenges}
                    shortcutsHelpOpen={shortcutsHelpOpen}
                    onCloseShortcutsHelp={() => setShortcutsHelpOpen(false)}
                    onRepeatWeakest={() => {
                        resetTranscript();
                        setAttempt(0);
                        repeatWeakest?.();
                    }}
                    onRestartAll={() => {
                        resetTranscript();
                        setAttempt(0);
                        restartSession?.();
                    }}
                    onFinish={handleQuit}
                />
            ) : !pronunciationChallenges.length ? (
                <div className="flex-1 overflow-y-auto flex flex-col items-center">
                    <div className="w-full flex justify-end px-2 pt-1 max-w-2xl">
                        <ShortcutsHelp
                            screen={currentScreen}
                            isOpenExternal={shortcutsHelpOpen}
                            onToggleExternal={() => setShortcutsHelpOpen((prev) => !prev)}
                            onCloseExternal={() => setShortcutsHelpOpen(false)}
                        />
                    </div>
                    <div className="flex flex-col items-center justify-center text-center p-8 space-y-6 my-auto w-full">
                    <div className="w-24 h-24 bg-primary rounded-full flex items-center justify-center text-5xl shadow-lg mb-4 text-white">
                        🎙️
                    </div>
                    <h2 className="text-2xl font-bold">Coach de Prononciation</h2>
                    <p className="text-gray-600 dark:text-gray-300 max-w-md">
                        L'IA va générer des phrases ciblées pour travailler votre accent en {t('languages.' + (activeLang.includes('-') ? activeLang.split('-')[0] : activeLang)) || (activeLang.includes('-') ? activeLang.split('-')[0].toUpperCase() : activeLang.toUpperCase())}.
                    </p>
                    {generationError && (
                        <CoachErrorBanner
                            error={generationError}
                            onRetry={() => {
                                retryLastGeneration?.();
                                clearGenerationError();
                            }}
                            onOpenSettings={() => {
                                clearGenerationError();
                                onNavigateToSettings?.();
                            }}
                            onUseAsIs={source.payload ? () => {
                                generateFromSource?.('as-is', source.payload!);
                                clearGenerationError();
                            } : undefined}
                            onClose={clearGenerationError}
                        />
                    )}
                    {!showChallengeSettings && !showTopicInput && !showSourcePanel && (
                        <button 
                            onClick={() => {
                                setShowTopicInput(false);
                                setShowSourcePanel(false);
                                if (setShowChallengeSettings) {
                                    setShowChallengeSettings(true);
                                } else {
                                    generatePronunciationChallenges('challenges');
                                }
                            }}
                            disabled={isGeneratingChallenges}
                            aria-keyshortcuts="d"
                            className="w-full sm:w-auto px-8 py-4 bg-primary text-white rounded-xl shadow-lg font-bold text-lg hover:opacity-90 transition-transform hover:scale-105 disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-3 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                        >
                            {isGeneratingChallenges ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-random"></i>}
                            {isGeneratingChallenges ? "Génération..." : "Défis aléatoires"}
                            <KbdHint>D</KbdHint>
                        </button>
                    )}

                    {showChallengeSettings && setChallengePrefs && setChallengeTheme && setShowChallengeSettings && (
                        <ChallengeSettingsPanel
                            theme={challengeTheme}
                            setTheme={setChallengeTheme}
                            prefs={challengePrefs}
                            setPrefs={setChallengePrefs}
                            isGenerating={isGeneratingChallenges}
                            onGenerate={() => generatePronunciationChallenges('challenges')}
                            onCancel={() => setShowChallengeSettings(false)}
                        />
                    )}

                    {!showChallengeSettings && !showTopicInput && !showSourcePanel && (
                        <button 
                            onClick={() => {
                                setShowChallengeSettings?.(false);
                                setShowSourcePanel(false);
                                setShowTopicInput(true);
                            }}
                            aria-keyshortcuts="o"
                            className="w-full sm:w-auto px-8 py-4 bg-primary text-white rounded-xl shadow-lg font-bold text-lg hover:opacity-90 transition-transform hover:scale-105 flex items-center justify-center gap-3 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                        >
                            <i className="fas fa-comments"></i> Dialogue (Roleplay) <KbdHint>O</KbdHint>
                        </button>
                    )}

                    {showTopicInput && (
                        <DialogueSettingsPanel
                            topic={dialogueTopic}
                            setTopic={setDialogueTopic}
                            prefs={dialoguePrefs}
                            setPrefs={(updater) => {
                                if (setDialoguePrefs) {
                                    setDialoguePrefs(updater);
                                } else {
                                    const next = typeof updater === 'function' ? updater(dialoguePrefs) : updater;
                                    setDialogueLevel(next.level);
                                }
                            }}
                            availableVoices={availableVoices}
                            voiceBName={voiceB?.name ?? ''}
                            onChangeVoiceB={setVoiceBByName}
                            isGenerating={isGeneratingChallenges}
                            onGenerate={() => generatePronunciationChallenges('dialogue')}
                            onCancel={() => setShowTopicInput(false)}
                        />
                    )}

                    {!showChallengeSettings && !showTopicInput && !showSourcePanel && (
                        <button 
                            onClick={() => {
                                setShowChallengeSettings?.(false);
                                setShowTopicInput(false);
                                setShowSourcePanel(true);
                            }}
                            aria-keyshortcuts="c"
                            className="w-full sm:w-auto px-8 py-4 bg-primary text-white rounded-xl shadow-lg font-bold text-lg hover:opacity-90 transition-transform hover:scale-105 flex items-center justify-center gap-3 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                        >
                            <i className="fas fa-file-import"></i> S'entraîner sur mes contenus <KbdHint>C</KbdHint>
                        </button>
                    )}

                    {!showChallengeSettings && !showTopicInput && !showSourcePanel && (
                        <label className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm cursor-pointer select-none text-sm">
                            <input
                                type="checkbox"
                                checked={autoMode}
                                onChange={toggleAutoMode}
                                aria-keyshortcuts="a"
                                className="w-4 h-4 accent-primary rounded focus-visible:ring-2 focus-visible:ring-primary"
                            />
                            <span className="font-medium text-gray-700 dark:text-gray-200">
                                <i className="fas fa-bolt text-primary mr-1.5" />
                                Lecture automatique (écoute puis micro) <KbdHint>A</KbdHint>
                            </span>
                        </label>
                    )}
                    {showSourcePanel && (
                        <button 
                            onClick={() => setShowSourcePanel(false)}
                            className="w-full sm:w-auto px-8 py-4 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 font-bold text-lg transition-colors flex items-center justify-center gap-3"
                        >
                            <i className="fas fa-arrow-left"></i> Retour
                        </button>
                    )}
                    {showSourcePanel && (
                        <div className="w-full sm:w-auto mt-4">
                            <PronunciationSourcePanel
                                source={source}
                                onAction={(mode, payload) => {
                                    generateFromSource?.(mode, payload);
                                    setShowSourcePanel(false);
                                }}
                                isGenerating={isGeneratingChallenges}
                                savedSources={savedSourceContents}
                                onSaveSource={onSaveSourceContent ? (payload) => {
                                    onSaveSourceContent(toSavedSourceContent(payload, {
                                        origin: 'pronunciation',
                                        language: activeLang,
                                        tutorId,
                                    }));
                                } : undefined}
                            />
                        </div>
                    )}
                    </div>
                </div>
            ) : (
                 <div className="flex-1 flex flex-col items-center justify-start space-y-6 pt-2 max-w-2xl mx-auto w-full overflow-y-auto min-h-0 px-2 pb-10">
                    {/* PROGRESS */}
                    <div className="w-full flex justify-between items-center text-sm text-gray-500 px-2 gap-2">
                        <span className="bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-full font-mono">
                            {pronunciationType === 'challenges' ? `Défi ${currentChallengeIndex + 1} / ${pronunciationChallenges.length}` : `Réplique ${currentChallengeIndex + 1} / ${pronunciationChallenges.length}`}
                        </span>
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 cursor-pointer select-none text-xs font-medium text-gray-600 dark:text-gray-300">
                            <input
                                type="checkbox"
                                checked={autoMode}
                                onChange={toggleAutoMode}
                                className="w-3.5 h-3.5 accent-primary rounded"
                            />
                            <span>Auto</span>
                        </label>
                        <div className="flex items-center gap-2">
                            {pronunciationType === 'challenges' && !isEditingList && (
                                <button
                                    type="button"
                                    onClick={openListEditor}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold transition-colors"
                                >
                                    <i className="fas fa-pen text-[10px]" aria-hidden="true" />
                                    Éditer la liste
                                </button>
                            )}
                            <ShortcutsHelp
                                screen="exercise"
                                isOpenExternal={shortcutsHelpOpen}
                                onToggleExternal={() => setShortcutsHelpOpen((prev) => !prev)}
                                onCloseExternal={() => setShortcutsHelpOpen(false)}
                            />
                            <button
                                onClick={handleQuit}
                                aria-keyshortcuts="Escape"
                                className="text-gray-400 hover:text-red-500 transition-colors focus-visible:ring-2 focus-visible:ring-red-400 rounded px-1"
                            >
                                <i className="fas fa-times mr-1"></i> Quitter <KbdHint>Échap</KbdHint>
                            </button>
                        </div>
                    </div>

                    {/* ÉDITION DE LA LISTE EN SESSION */}
                    {isEditingList ? (
                        <div className="w-full space-y-3">
                            <EditablePhraseList
                                items={editItems}
                                excludedIds={editExcludedIds}
                                onChangeExcludedIds={setEditExcludedIds}
                                hasEdits={editHasChanges}
                                onDeleteItem={(id) => {
                                    setEditItems((prev) => prev.filter((i) => i.id !== id));
                                    setEditExcludedIds((prev) => prev.filter((x) => x !== id));
                                    setEditHasChanges(true);
                                }}
                                onAddItem={(text, translation) => {
                                    editSeqRef.current += 1;
                                    setEditItems((prev) => [
                                        ...prev,
                                        {
                                            id: `sess-custom-${Date.now()}-${editSeqRef.current}`,
                                            text,
                                            translation,
                                            included: true,
                                        },
                                    ]);
                                    setEditHasChanges(true);
                                }}
                                onApplyRawText={(rawText) => {
                                    const res = parseVisualList(rawText);
                                    setEditItems(res.items);
                                    setEditExcludedIds([]);
                                    setEditHasChanges(true);
                                }}
                                onResetEdits={() => {
                                    setEditItems(editInitialItems);
                                    setEditExcludedIds([]);
                                    setEditHasChanges(false);
                                }}
                            />
                            <div className="flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsEditingList(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                    Annuler
                                </button>
                                <button
                                    type="button"
                                    disabled={editItems.filter((i) => !editExcludedIds.includes(i.id)).length === 0}
                                    onClick={applyListEditor}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-primary text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    Appliquer à la session
                                </button>
                            </div>
                        </div>
                    ) : (
                    <>
                    {/* HISTORIQUE DIALOGUE (D13) */}
                    {pronunciationType === 'dialogue' && (
                        <DialogueHistory
                            challenges={pronunciationChallenges}
                            currentIndex={currentChallengeIndex}
                            userSpeaker={userSpeaker}
                        />
                    )}

                    {/* CARD */}
                    <div className={`bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-xl w-full border relative transition-all ${
                        pronunciationType === 'dialogue'
                            ? currentSpeaker === 'A'
                                ? 'border-blue-300 dark:border-blue-700 border-l-4 border-l-blue-500'
                                : 'border-red-300 dark:border-red-700 border-r-4 border-r-red-500'
                            : 'border-gray-100 dark:border-gray-700'
                    } ${pronunciationResult?.score && pronunciationResult.score > 80 ? 'ring-2 ring-green-400' : ''}`}>
                        {pronunciationType === 'challenges' && pronunciationChallenges[currentChallengeIndex].difficulty && (
                            <div className={`absolute top-0 right-0 px-4 py-2 rounded-bl-2xl text-xs font-bold uppercase tracking-wider ${
                                pronunciationChallenges[currentChallengeIndex].difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                                pronunciationChallenges[currentChallengeIndex].difficulty === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-red-100 text-red-700'
                            }`}>
                                {pronunciationChallenges[currentChallengeIndex].difficulty}
                            </div>
                        )}

                        {pronunciationType === 'dialogue' && (
                            <div className={`absolute top-0 ${currentSpeaker === 'A' ? 'left-0 rounded-br-2xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200' : 'right-0 rounded-bl-2xl bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-200'} px-4 py-2 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5`}>
                                <i className={`fas ${currentSpeaker === 'A' ? 'fa-user' : 'fa-comment-dots'}`} />
                                {isAiTurn ? `${currentSpeaker} — Interlocuteur` : `${currentSpeaker} — Vous`}
                            </div>
                        )}

                        <div className="mb-6 mt-6">
                            {isAiTurn && (
                                  <p className="text-center text-xs text-red-500 dark:text-red-400 mb-2 uppercase tracking-widest flex items-center justify-center gap-1.5">
                                      <i className={`fas fa-headphones ${isAutoSpeaking ? 'animate-pulse' : ''}`}></i>
                                      {isAutoSpeaking ? 'L\'interlocuteur parle…' : isAiTurnFailed ? 'Cliquez sur Continuer' : 'Écoutez l\'interlocuteur'}
                                  </p>
                            )}
                             {pronunciationType === 'dialogue' && !isAiTurn && (
                                  <p className="text-center text-xs text-blue-600 dark:text-blue-400 mb-2 uppercase tracking-widest"><i className="fas fa-microphone mr-1"></i> À votre tour</p>
                            )}

                            <h3 className={`font-bold text-center mb-4 leading-snug py-2 break-words hyphens-auto ${
                                pronunciationChallenges[currentChallengeIndex].text.length > 80 ? 'text-lg' :
                                pronunciationChallenges[currentChallengeIndex].text.length > 50 ? 'text-xl' :
                                pronunciationChallenges[currentChallengeIndex].text.length > 30 ? 'text-2xl' : 'text-3xl'
                            } ${isAiTurn ? 'text-red-800 dark:text-red-200 italic' : 'text-text dark:text-gray-100'}`}>
                                {pronunciationChallenges[currentChallengeIndex].text}
                            </h3>
                            
                            {pronunciationChallenges[currentChallengeIndex].phonetic && (
                                <p className="text-center text-gray-400 font-mono text-lg opacity-70">/{pronunciationChallenges[currentChallengeIndex].phonetic}/</p>
                            )}
                            {pronunciationChallenges[currentChallengeIndex].translation && (
                                <p className="text-center text-sm text-gray-400 italic mt-2 border-t border-gray-100 dark:border-gray-700 pt-2 mx-10">{pronunciationChallenges[currentChallengeIndex].translation}</p>
                            )}
                        </div>

                        {pronunciationChallenges[currentChallengeIndex].focus && (
                            <div className="bg-blue-50 dark:bg-gray-700/50 rounded-xl p-4 mb-6 border border-blue-100 dark:border-gray-600">
                                <h4 className="flex items-center gap-2 text-sm font-bold text-blue-600 dark:text-blue-300 mb-1">
                                    <i className="fas fa-info-circle"></i> Conseil
                                </h4>
                                <p className="text-gray-700 dark:text-gray-300 italic text-sm">
                                    {pronunciationChallenges[currentChallengeIndex].focus}
                                </p>
                            </div>
                        )}

                         {/* ACTIONS */}
                         <div className="flex justify-center gap-6">
                             <button 
                                 onClick={handleListenCurrent}
                                 aria-keyshortcuts="l"
                                 className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors shadow-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary relative ${
                                     isAiTurn
                                         ? 'bg-red-50 hover:bg-red-100 text-red-600'
                                         : 'bg-blue-50 hover:bg-blue-100 text-blue-600'
                                 }`}
                                 title={isAiTurn ? "Réécouter l'interlocuteur (L)" : "Écouter le modèle (L)"}
                             >
                                 <i className="fas fa-volume-up text-xl"></i>
                                 <span className="[@media(pointer:coarse)]:hidden absolute -bottom-5 text-[10px] font-mono text-gray-400">L</span>
                             </button>
                             
                             {/* Continuer manuel pour les tours de l'interlocuteur */}
                             {isAiTurn && (
                                  <button 
                                     ref={aiContinueBtnRef}
                                     onClick={handleNext}
                                     aria-keyshortcuts="Enter ArrowRight"
                                     className={`w-14 h-14 rounded-full bg-primary hover:bg-primary-dark text-white flex items-center justify-center transition-colors shadow-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary relative ${isAiTurnFailed ? 'animate-pulse' : ''}`}
                                     title="Continuer (Entrée)"
                                 >
                                     <i className="fas fa-arrow-right text-xl"></i>
                                     <span className="[@media(pointer:coarse)]:hidden absolute -bottom-5 text-[10px] font-mono text-gray-400">Entrée</span>
                                 </button>
                             )}
                         </div>
                     </div>

                     {/* RECORDING AREA (Hidden for AI turns in dialogue) */}
                     {!isAiTurn && (
                     <div className="flex flex-col items-center justify-center space-y-4 w-full">
                         {pronunciationResult ? (
                             <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-lg border border-gray-100 dark:border-gray-700 w-full animate-fade-in-up text-center">
                                 <div className="text-4xl mb-2">{pronunciationResult.feedback.includes('Excellent') || pronunciationResult.score > 80 ? '🌟' : pronunciationResult.score > 50 ? '👍' : '🤔'}</div>
                                 <div className={`text-2xl font-bold mb-1 ${
                                     pronunciationResult.score > 80 ? 'text-green-500' : 
                                     pronunciationResult.score > 50 ? 'text-yellow-500' : 'text-orange-500'
                                 }`}>
                                     {pronunciationResult.score}% - {pronunciationResult.feedback}
                                 </div>
                                 <p className="text-gray-400 text-sm mb-4">Vous avez dit : "{transcript}"</p>

                                 {pronunciationResult.score < 50 && (
                                     <div className="mb-4 px-4 py-2.5 rounded-xl bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800/40 text-orange-700 dark:text-orange-300 text-sm font-medium flex items-center justify-center gap-2">
                                         <i className="fas fa-exclamation-triangle" />
                                         <span>Écoute à nouveau le modèle et réessaie</span>
                                     </div>
                                 )}

                                 {advanceRemainingMs !== null && (
                                     <AutoAdvanceBar
                                         remainingMs={advanceRemainingMs}
                                         totalMs={pronunciationResult.score >= 70 ? 2000 : 4000}
                                         onPause={pauseAdvance}
                                     />
                                 )}
                                 
                                 <div className="flex justify-center gap-4">
                                     <button 
                                         onClick={handleRetry}
                                         aria-keyshortcuts="r"
                                         className="px-4 py-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus-visible:ring-2 focus-visible:ring-primary"
                                     >
                                         <i className="fas fa-redo mr-2"></i> Réessayer <KbdHint>R</KbdHint>
                                     </button>
                                     <button 
                                         ref={nextBtnRef}
                                         onClick={handleNext}
                                         aria-keyshortcuts="Enter ArrowRight"
                                         className="px-6 py-2 rounded-lg bg-primary text-white font-bold shadow hover:bg-primary-dark transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                                     >
                                         Suivant <i className="fas fa-arrow-right ml-2"></i> <KbdHint>Entrée</KbdHint>
                                     </button>
                                 </div>
                             </div>
                         ) : (
                             <div className="flex flex-col items-center">
                                 {noSpeech && listeningStatus === 'idle' && (
                                     <div className="mb-3 px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-sm flex items-center gap-2">
                                         <i className="fas fa-microphone-slash" />
                                         <span>Je n'ai rien entendu. Réessaie en parlant plus près du micro.</span>
                                     </div>
                                 )}
                                 <button
                                     ref={micBtnRef}
                                     onClick={handleToggleMic}
                                     disabled={listeningStatus === 'processing'}
                                     aria-keyshortcuts="Space"
                                     className={`w-24 h-24 rounded-full shadow-2xl flex items-center justify-center transition-all transform hover:scale-105 mb-4 focus-visible:ring-4 focus-visible:ring-offset-2 focus-visible:ring-primary ${
                                         listeningStatus === 'listening' 
                                             ? 'bg-red-500 text-white animate-pulse ring-4 ring-red-200'
                                         : listeningStatus === 'processing'
                                             ? 'bg-gray-400 text-white cursor-wait ring-4 ring-gray-200'
                                             : 'bg-primary text-white'
                                     }`}
                                 >
                                     <i className={`fas fa-${listeningStatus === 'listening' ? 'stop' : listeningStatus === 'processing' ? 'spinner fa-spin' : 'microphone'} text-4xl`}></i>
                                 </button>
                                 <p className={`text-sm ${listeningStatus === 'listening' ? 'text-red-500 font-bold animate-pulse' : isAutoSpeaking ? 'text-primary font-medium animate-pulse' : 'text-gray-500'}`}>
                                     {listeningStatus === 'listening'
                                         ? (autoMode ? "Parle maintenant…" : "J'écoute...")
                                         : isAutoSpeaking
                                             ? "Écoute du modèle…"
                                             : "Appuyez pour parler"}
                                     <KbdHint>Espace</KbdHint>
                                 </p>
                                 {transcript && <p className="mt-4 text-gray-400 text-sm italic max-w-md text-center">"{transcript}"</p>}
                                 <button
                                     onClick={handleSkip}
                                     aria-keyshortcuts="p"
                                     className="mt-4 px-4 py-1.5 rounded-lg text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-primary"
                                 >
                                     <i className="fas fa-forward" /> Passer <KbdHint>P</KbdHint>
                                 </button>
                             </div>
                         )}
                     </div>
                     )}
                    </>
                    )}
                 </div>
             )}
        </div>
    );
};
