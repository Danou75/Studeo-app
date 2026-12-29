import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    LabSourcePayload,
    VISUAL_RATE_PRESETS,
    VisualPhraseItem,
    VisualRhythm,
    buildVisualIntroAndExercises,
    estimateVisualSessionSeconds,
    parseVisualList,
    prepareFromLabSource,
    snapVisualRate,
} from './visualShadowingUtils';
import {
    DURATION_TO_BASE_PHRASES,
    SessionDuration,
    ShadowingLevel,
    generateShadowingPhrases,
} from './shadowingGeneration';
import { sortVoicesLocalFirst } from './ShadowingVisualPlayer';
import { EditablePhraseList } from './EditablePhraseList';
import { AnchoredPopover } from '../ui/AnchoredPopover';
import { useDraftState } from '../../hooks/useDraftState';
import { draftKey, generationTokenKey, useLabDraftStore } from '../../stores/useLabDraftStore';

interface VisualPrefs {
    rhythm: VisualRhythm;
    repetitions: 1 | 2 | 3;
    rate: number;
    showTranslation: boolean;
}

const PREFS_STORAGE_KEY = 'studeo_visual_shadowing_prefs';

const DEFAULT_PREFS: VisualPrefs = {
    rhythm: 'normal',
    repetitions: 2,
    rate: VISUAL_RATE_PRESETS.normal,
    showTranslation: true,
};

function loadPrefs(): VisualPrefs {
    try {
        const raw = localStorage.getItem(PREFS_STORAGE_KEY);
        if (!raw) return DEFAULT_PREFS;
        const parsed = JSON.parse(raw);
        return {
            rhythm: parsed.rhythm === 'calm' || parsed.rhythm === 'fast' ? parsed.rhythm : 'normal',
            repetitions: parsed.repetitions === 1 || parsed.repetitions === 3 ? parsed.repetitions : 2,
            rate: snapVisualRate(parsed.rate),
            showTranslation: typeof parsed.showTranslation === 'boolean' ? parsed.showTranslation : true,
        };
    } catch {
        return DEFAULT_PREFS;
    }
}

function formatEstDuration(seconds: number): string {
    if (seconds <= 0) return '0 s';
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    if (min === 0) return `${sec} s`;
    return `~${min} min ${sec.toString().padStart(2, '0')} s`;
}

const LANG_STOPWORDS: Record<string, RegExp> = {
    it: /\b(il|la|un|una|per|che|sono|avete|tavolo|grazie|buongiorno)\b/i,
    en: /\b(the|and|you|for|with|have|this|that|would|please)\b/i,
    fr: /\b(le|la|les|des|une|pour|avec|vous|nous|merci|bonjour)\b/i,
    es: /\b(el|la|los|las|para|con|una|por|gracias|buenos)\b/i,
    de: /\b(der|die|das|und|mit|für|ich|sie|bitte|danke)\b/i,
};

function detectLikelyMismatch(items: VisualPhraseItem[], activeLang: string): string | null {
    const sample = items
        .slice(0, 15)
        .map((i) => i.text)
        .join(' ');
    if (sample.length < 30) return null;

    const targetCode = activeLang.toLowerCase().split(/[-_]/)[0];
    const targetRe = LANG_STOPWORDS[targetCode];
    if (!targetRe) return null;

    const targetMatches = (sample.match(new RegExp(targetRe.source, 'gi')) || []).length;
    if (targetMatches >= 2) return null;

    for (const [code, re] of Object.entries(LANG_STOPWORDS)) {
        if (code === targetCode) continue;
        const matches = (sample.match(new RegExp(re.source, 'gi')) || []).length;
        if (matches >= 4) return code.toUpperCase();
    }
    return null;
}

const SOURCE_TYPE_LABELS: Record<LabSourcePayload['type'], string> = {
    theme: 'Thème (IA)',
    list: 'Liste',
    file: 'Fichier',
    transcript: 'Transcript',
    json: 'JSON',
};

const RATE_CHOICES = [
    { id: 'slow', label: 'Lent', value: VISUAL_RATE_PRESETS.slow },
    { id: 'normal', label: 'Normal', value: VISUAL_RATE_PRESETS.normal },
    { id: 'fast', label: 'Rapide', value: VISUAL_RATE_PRESETS.fast },
] as const;

export interface VisualLaunchPayload {
    phrases: VisualPhraseItem[];
    introPhrase?: VisualPhraseItem | null;
    rate: number;
    rhythm: VisualRhythm;
    repetitions: number;
    showTranslation: boolean;
}

export interface VisualLabSourceInput extends LabSourcePayload {
    /** Vrai quand la source provient du champ libre Thème (permet d'inverser thème ↔ liste, D4) */
    allowModeToggle?: boolean;
}

interface ShadowingVisualSetupProps {
    source: VisualLabSourceInput;
    activeLang: string;
    targetLangName: string;
    level: ShadowingLevel;
    duration: SessionDuration;
    config: any;
    availableVoices: SpeechSynthesisVoice[];
    selectedVoice: SpeechSynthesisVoice | null;
    onSelectVoice: (voice: SpeechSynthesisVoice) => void;
    onBack: () => void;
    onLaunch: (payload: VisualLaunchPayload) => void;
}

export const ShadowingVisualSetup: React.FC<ShadowingVisualSetupProps> = ({
    source,
    activeLang,
    targetLangName,
    level,
    duration,
    config,
    availableVoices,
    selectedVoice,
    onSelectVoice,
    onBack,
    onLaunch,
}) => {
    const k = (field: string) => draftKey('shadowing', activeLang, `visual_${field}`);
    const genToken = `${generationTokenKey('shadowing', activeLang)}:visual`;

    // D4 : possibilité d'inverser l'interprétation Thème <-> Liste
    const [modeOverride, setModeOverride] = useDraftState<'auto' | 'theme' | 'list'>(
        k('modeOverride'),
        'auto',
    );
    const [excludedIds, setExcludedIds] = useDraftState<string[]>(k('excludedIds'), []);
    const [introEndIndex, setIntroEndIndex] = useDraftState<number>(k('introEndIndex'), -1);
    const [lastSourceKey, setLastSourceKey] = useDraftState<string>(k('lastSourceKey'), '');

    // Édition locale pour toute source (supprimer / ajouter / éditer le texte)
    const [editedItems, setEditedItems] = useDraftState<VisualPhraseItem[] | null>(
        k('editedItems'),
        null,
    );
    const [editedSourceKey, setEditedSourceKey] = useDraftState<string>(k('editedSourceKey'), '');
    const customItemSeqRef = useRef(0);

    // Cache de génération IA pour les thèmes (conservé au retour des Paramètres, D8)
    const [generatedItems, setGeneratedItems] = useDraftState<VisualPhraseItem[] | null>(
        k('generatedItems'),
        null,
    );
    const [generatedKey, setGeneratedKey] = useDraftState<string>(k('generatedKey'), '');
    const [isGenerating, setIsGenerating] = useState(false);
    const [genError, setGenError] = useState<string | null>(null);

    const [prefs, setPrefs] = useState<VisualPrefs>(loadPrefs);
    const [showVoicePopover, setShowVoicePopover] = useState(false);
    const voiceBtnRef = useRef<HTMLButtonElement>(null);

    const effectiveSource: LabSourcePayload = useMemo(() => {
        if (source.allowModeToggle && modeOverride !== 'auto') {
            return {
                ...source,
                type: modeOverride,
                label:
                    modeOverride === 'list'
                        ? 'Liste collée'
                        : (source.rawText || '').trim().split(/\r?\n/)[0]?.slice(0, 60) || source.label,
            };
        }
        return source;
    }, [source, modeOverride]);

    const currentSourceKey = useMemo(() => {
        if (effectiveSource.type === 'theme') {
            return `theme|${effectiveSource.rawText || ''}|${level}|${duration}`;
        }
        if (effectiveSource.type === 'json') {
            return `json|${effectiveSource.label}|${JSON.stringify(effectiveSource.jsonData ?? '')}`;
        }
        return `${effectiveSource.type}|${effectiveSource.label}|${effectiveSource.rawText || ''}`;
    }, [effectiveSource, level, duration]);

    // R3 : réinitialiser les exclusions et éditions locales si la source change (mais pas au simple remontage)
    useEffect(() => {
        if (lastSourceKey && lastSourceKey !== currentSourceKey) {
            setExcludedIds([]);
            setIntroEndIndex(-1);
            setEditedItems(null);
            setEditedSourceKey('');
        }
        if (lastSourceKey !== currentSourceKey) {
            setLastSourceKey(currentSourceKey);
        }
    }, [currentSourceKey, lastSourceKey, setExcludedIds, setIntroEndIndex, setEditedItems, setEditedSourceKey, setLastSourceKey]);

    const runThemeGeneration = useCallback(async () => {
        if (effectiveSource.type !== 'theme') return;
        const themeText = (effectiveSource.rawText || effectiveSource.label).trim();
        if (!themeText) return;

        const genId = useLabDraftStore.getState().beginGeneration(genToken);
        const isCurrent = () => useLabDraftStore.getState().isGenerationCurrent(genToken, genId);

        setIsGenerating(true);
        setGenError(null);

        try {
            const phrases = await generateShadowingPhrases({
                theme: themeText,
                level,
                targetLangName,
                baseCount: DURATION_TO_BASE_PHRASES[duration],
                config,
            });
            if (!isCurrent()) return;

            const mapped: VisualPhraseItem[] = phrases.map((p, idx) => ({
                id: `vp-${idx}`,
                text: p.text,
                translation: p.translation || undefined,
                included: true,
            }));
            setGeneratedItems(mapped);
            setGeneratedKey(currentSourceKey);
            setEditedItems(null);
            setEditedSourceKey('');
            setIntroEndIndex(-1);
            setExcludedIds([]);
        } catch (err) {
            if (!isCurrent()) return;
            console.error('Visual shadowing generation error:', err);
            setGenError('Impossible de générer les phrases pour ce thème.');
        } finally {
            if (isCurrent()) {
                setIsGenerating(false);
            }
        }
    }, [
        effectiveSource.type,
        effectiveSource.rawText,
        effectiveSource.label,
        genToken,
        level,
        targetLangName,
        duration,
        config,
        currentSourceKey,
        setGeneratedItems,
        setGeneratedKey,
        setEditedItems,
        setEditedSourceKey,
        setIntroEndIndex,
        setExcludedIds,
    ]);

    useEffect(() => {
        if (effectiveSource.type !== 'theme') {
            setIsGenerating(false);
            setGenError(null);
            return;
        }
        if (generatedKey === currentSourceKey && generatedItems !== null) {
            return;
        }
        runThemeGeneration();
    }, [effectiveSource.type, currentSourceKey, generatedKey, generatedItems, runThemeGeneration]);

    const handleBack = () => {
        useLabDraftStore.getState().bumpGeneration(genToken);
        setIsGenerating(false);
        onBack();
    };

    const updatePrefs = (patch: Partial<VisualPrefs>) => {
        setPrefs((prev) => {
            const next = { ...prev, ...patch };
            try {
                localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
            } catch {
                // ignore quota errors
            }
            return next;
        });
    };

    const hasEdits = editedSourceKey === currentSourceKey && editedItems !== null;

    const parsedSync = useMemo(() => {
        if (hasEdits && editedItems) {
            return {
                items: editedItems,
                truncatedCount: 0,
            };
        }
        if (effectiveSource.type === 'theme') {
            return {
                items: generatedKey === currentSourceKey && generatedItems ? generatedItems : [],
                truncatedCount: 0,
            };
        }
        return prepareFromLabSource(effectiveSource);
    }, [effectiveSource, generatedKey, currentSourceKey, generatedItems, hasEdits, editedItems]);

    const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

    const items = useMemo(
        () => parsedSync.items.map((item) => ({ ...item, included: !excludedSet.has(item.id) })),
        [parsedSync.items, excludedSet],
    );

    const includedItems = useMemo(() => items.filter((i) => i.included), [items]);
    const { introPhrase, exercisePhrases } = useMemo(
        () => buildVisualIntroAndExercises(items, introEndIndex),
        [items, introEndIndex],
    );
    const includedExercises = useMemo(
        () => exercisePhrases.filter((i) => i.included),
        [exercisePhrases],
    );
    const hasPlayableContent = Boolean(introPhrase) || includedExercises.length > 0;
    const hasTranslations = useMemo(() => items.some((i) => Boolean(i.translation)), [items]);

    const estimatedSec = useMemo(
        () =>
            estimateVisualSessionSeconds(exercisePhrases, {
                rate: prefs.rate,
                rhythm: prefs.rhythm,
                repetitions: prefs.repetitions,
                introText: introPhrase?.text,
            }),
        [exercisePhrases, prefs.rate, prefs.rhythm, prefs.repetitions, introPhrase?.text],
    );

    const mismatchHint = useMemo(
        () => detectLikelyMismatch(includedItems, activeLang),
        [includedItems, activeLang],
    );

    const sortedVoices = useMemo(() => sortVoicesLocalFirst(availableVoices), [availableVoices]);
    const noVoiceAvailable = availableVoices.length === 0;
    const canStart = !isGenerating && !genError && hasPlayableContent && !noVoiceAvailable;

    const deleteItem = (id: string) => {
        const base = hasEdits && editedItems ? editedItems : parsedSync.items;
        const deletedIdx = base.findIndex((i) => i.id === id);
        const next = base.filter((i) => i.id !== id);
        setEditedItems(next);
        setEditedSourceKey(currentSourceKey);
        if (deletedIdx !== -1 && deletedIdx <= introEndIndex) {
            setIntroEndIndex(introEndIndex - 1);
        }
        if (excludedSet.has(id)) {
            setExcludedIds(excludedIds.filter((x) => x !== id));
        }
    };

    const addItem = (text: string, translation?: string) => {
        customItemSeqRef.current += 1;
        const base = hasEdits && editedItems ? editedItems : parsedSync.items;
        const nextItem: VisualPhraseItem = {
            id: `vp-custom-${Date.now()}-${customItemSeqRef.current}`,
            text,
            translation,
            included: true,
        };
        setEditedItems([...base, nextItem]);
        setEditedSourceKey(currentSourceKey);
    };

    const applyRawEditor = (nextRaw: string) => {
        const result = parseVisualList(nextRaw);
        setEditedItems(result.items);
        setEditedSourceKey(currentSourceKey);
        setIntroEndIndex(-1);
        setExcludedIds([]);
    };

    const resetEdits = () => {
        setEditedItems(null);
        setEditedSourceKey('');
        setIntroEndIndex(-1);
        setExcludedIds([]);
    };

    return (
        <div className="flex-1 overflow-y-auto p-4 space-y-5 pb-8">
            {/* Barre de navigation et résumé de la source (D9) */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                    ← Changer de source
                </button>

                <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                        {SOURCE_TYPE_LABELS[effectiveSource.type]}
                    </span>
                    {effectiveSource.label !== SOURCE_TYPE_LABELS[effectiveSource.type] && (
                        <span className="text-xs font-semibold text-gray-700 dark:text-gray-200 truncate max-w-[200px]">
                            {effectiveSource.label}
                        </span>
                    )}
                </div>
            </div>

            {/* D4 : Indication et inversion Thème <-> Liste pour la saisie libre */}
            {source.allowModeToggle && (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-200 flex items-center justify-between gap-2 flex-wrap">
                    <span>
                        {effectiveSource.type === 'list'
                            ? 'Texte interprété comme une liste (lu tel quel).'
                            : 'Texte interprété comme un thème (phrases générées par l’IA).'}
                    </span>
                    <button
                        type="button"
                        onClick={() =>
                            setModeOverride(effectiveSource.type === 'list' ? 'theme' : 'list')
                        }
                        className="font-bold underline hover:opacity-80 shrink-0"
                    >
                        {effectiveSource.type === 'list'
                            ? 'Traiter comme un thème (IA)'
                            : 'Lire tel quel comme une liste'}
                    </button>
                </div>
            )}

            {/* Voix */}
            <div className="flex flex-col items-center">
                <button
                    ref={voiceBtnRef}
                    type="button"
                    onClick={() => setShowVoicePopover((p) => !p)}
                    aria-expanded={showVoicePopover}
                    aria-haspopup="dialog"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-700 text-xs text-gray-600 dark:text-gray-300 hover:bg-primary/10 hover:text-primary transition-all"
                >
                    <i className="fas fa-microphone-alt text-primary text-[10px]" aria-hidden="true" />
                    <span className="truncate max-w-[200px]">
                        {selectedVoice?.name || 'Voix par défaut'}
                    </span>
                    <i
                        className={`fas fa-chevron-${showVoicePopover ? 'up' : 'down'} text-[9px] text-gray-400`}
                        aria-hidden="true"
                    />
                </button>
                <AnchoredPopover
                    anchorRef={voiceBtnRef}
                    isOpen={showVoicePopover}
                    onClose={() => setShowVoicePopover(false)}
                    align="center"
                    width={270}
                    ariaLabel="Voix disponibles"
                    className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-2xl shadow-2xl p-2 max-h-64 overflow-y-auto"
                >
                    {sortedVoices.length === 0 ? (
                        <p className="text-xs text-gray-500 p-2 text-center">
                            Aucune voix système trouvée pour cette langue.
                        </p>
                    ) : (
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
                    )}
                </AnchoredPopover>
            </div>

            {/* R5 : Alerte si aucune voix pour la langue */}
            {noVoiceAvailable && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                    <span>
                        <i className="fas fa-exclamation-triangle mr-1.5" aria-hidden="true" />
                        Aucune voix disponible pour <strong>{targetLangName}</strong>.
                    </span>
                    <button
                        type="button"
                        onClick={() => setShowVoicePopover(true)}
                        className="underline font-bold shrink-0"
                    >
                        Choisir une voix
                    </button>
                </div>
            )}

            {/* État de génération IA pour un thème */}
            {isGenerating && (
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center space-y-3">
                    <i className="fas fa-spinner fa-spin text-2xl text-primary" aria-hidden="true" />
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                        Génération des phrases pour « {effectiveSource.label} »...
                    </p>
                    <button
                        type="button"
                        onClick={handleBack}
                        className="px-4 py-1.5 rounded-xl text-xs font-bold border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                        Annuler
                    </button>
                </div>
            )}

            {/* R2 : Échec de la génération IA */}
            {!isGenerating && genError && (
                <div className="rounded-2xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-4 space-y-3 text-xs text-red-700 dark:text-red-300">
                    <p className="font-semibold">{genError}</p>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={runThemeGeneration}
                            className="px-3 py-1.5 rounded-xl font-bold bg-red-600 text-white hover:bg-red-700"
                        >
                            Réessayer
                        </button>
                        <button
                            type="button"
                            onClick={handleBack}
                            className="px-3 py-1.5 rounded-xl font-bold border border-red-300 dark:border-red-700 hover:bg-red-100 dark:hover:bg-red-900/40"
                        >
                            ← Changer de source
                        </button>
                    </div>
                </div>
            )}

            {/* Plafond 200 */}
            {!isGenerating && !genError && parsedSync.truncatedCount > 0 && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                    Les 200 premières phrases ont été retenues ({parsedSync.truncatedCount} phrase
                    {parsedSync.truncatedCount > 1 ? 's' : ''} en excédent ignorée
                    {parsedSync.truncatedCount > 1 ? 's' : ''}).
                </div>
            )}

            {/* Décalage possible de langue */}
            {!isGenerating && !genError && mismatchHint && (
                <div className="rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-3 py-2 text-xs text-blue-800 dark:text-blue-200">
                    <i className="fas fa-info-circle mr-1.5" aria-hidden="true" />
                    Le texte semble contenir du <strong>{mismatchHint}</strong> alors que la langue active est{' '}
                    <strong>{targetLangName}</strong>. Vérifiez la langue avant de démarrer.
                </div>
            )}

            {/* Aperçu des phrases (D5) */}
            {!isGenerating && !genError && (
                items.length > 0 || hasEdits ? (
                    <EditablePhraseList
                        items={items}
                        excludedIds={excludedIds}
                        onChangeExcludedIds={setExcludedIds}
                        hasEdits={hasEdits}
                        onDeleteItem={deleteItem}
                        onAddItem={addItem}
                        onApplyRawText={applyRawEditor}
                        onResetEdits={resetEdits}
                        summaryCountText={`${includedExercises.length} / ${exercisePhrases.length} phrase${exercisePhrases.length > 1 ? 's' : ''}`}
                        durationLabel={formatEstDuration(estimatedSec)}
                        headerSummaryPrefix={
                            introPhrase ? (
                                <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold">
                                    Intro +
                                </span>
                            ) : undefined
                        }
                        headerExtraActions={
                            introEndIndex >= 0 ? (
                                <button
                                    type="button"
                                    onClick={() => setIntroEndIndex(-1)}
                                    className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-semibold"
                                >
                                    Retirer l’intro
                                </button>
                            ) : undefined
                        }
                        isRowHighlighted={(_, idx) => introEndIndex >= 0 && idx <= introEndIndex}
                        renderRowBadge={(_, idx) =>
                            introEndIndex >= 0 && idx <= introEndIndex ? (
                                <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold align-middle">
                                    Intro
                                </span>
                            ) : undefined
                        }
                        renderRowExtraActions={(_, idx) => {
                            const isIntroBoundary = idx === introEndIndex;
                            return (
                                <button
                                    type="button"
                                    onClick={() => setIntroEndIndex(isIntroBoundary ? -1 : idx)}
                                    title="Définir toutes les lignes jusqu'ici comme introduction (lue en une seule fois, sans répétition ni temps de réponse)"
                                    className={`px-1.5 py-0.5 rounded text-[10px] transition-colors ${
                                        isIntroBoundary
                                            ? 'bg-amber-500 text-white font-bold'
                                            : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300'
                                    }`}
                                >
                                    Intro jusqu'ici
                                </button>
                            );
                        }}
                    />
                ) : (
                    /* R1 : Aucune phrase exploitable */
                    <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-3 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
                        <span>Aucune phrase exploitable détectée dans ce contenu.</span>
                        <button
                            type="button"
                            onClick={handleBack}
                            className="font-bold underline shrink-0"
                        >
                            ← Changer de source
                        </button>
                    </div>
                )
            )}

            {/* Réglages : temps de réponse, répétitions, débit (Lent / Normal / Rapide) */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800/50 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">
                            Temps de réponse
                        </label>
                        <div className="grid grid-cols-3 gap-1">
                            {(
                                [
                                    { id: 'calm', label: 'Calme' },
                                    { id: 'normal', label: 'Normal' },
                                    { id: 'fast', label: 'Rapide' },
                                ] as const
                            ).map((r) => (
                                <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => updatePrefs({ rhythm: r.id })}
                                    className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                        prefs.rhythm === r.id
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    {r.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">
                            Répétitions par phrase
                        </label>
                        <div className="grid grid-cols-3 gap-1">
                            {([1, 2, 3] as const).map((rep) => (
                                <button
                                    key={rep}
                                    type="button"
                                    onClick={() => updatePrefs({ repetitions: rep })}
                                    className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                        prefs.repetitions === rep
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    ×{rep}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">
                            Débit de la voix
                        </label>
                        <div className="grid grid-cols-3 gap-1">
                            {RATE_CHOICES.map((choice) => (
                                <button
                                    key={choice.id}
                                    type="button"
                                    onClick={() => updatePrefs({ rate: choice.value })}
                                    className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                        prefs.rate === choice.value
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                                    }`}
                                >
                                    {choice.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {hasTranslations && (
                    <div className="pt-1">
                        <label className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={prefs.showTranslation}
                                onChange={(e) => updatePrefs({ showTranslation: e.target.checked })}
                                className="rounded accent-primary"
                            />
                            Afficher la traduction
                        </label>
                    </div>
                )}
            </div>

            {/* CTA Démarrer */}
            <button
                type="button"
                disabled={!canStart}
                onClick={() =>
                    onLaunch({
                        phrases: includedExercises,
                        introPhrase,
                        rate: prefs.rate,
                        rhythm: prefs.rhythm,
                        repetitions: prefs.repetitions,
                        showTranslation: prefs.showTranslation,
                    })
                }
                className={`w-full py-4 rounded-2xl font-bold text-base shadow-lg flex items-center justify-center gap-3 transition-all ${
                    !canStart
                        ? 'bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
                        : 'bg-gradient-to-r from-primary to-indigo-600 text-white hover:opacity-90'
                }`}
            >
                <i className="fas fa-play" aria-hidden="true" />
                <span>
                    {hasPlayableContent
                        ? `Démarrer (${introPhrase ? 'Intro + ' : ''}${includedExercises.length} phrase${includedExercises.length > 1 ? 's' : ''}, ${formatEstDuration(estimatedSec)})`
                        : 'Démarrer'}
                </span>
            </button>
        </div>
    );
};
