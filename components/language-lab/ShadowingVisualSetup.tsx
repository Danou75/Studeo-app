import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    LabSourcePayload,
    VISUAL_RATE_PRESETS,
    VisualPhraseItem,
    VisualRhythm,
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
    const [lastSourceKey, setLastSourceKey] = useDraftState<string>(k('lastSourceKey'), '');

    // Édition locale pour les fichiers .md / .txt (supprimer / ajouter / éditer le texte)
    const [editedFileItems, setEditedFileItems] = useDraftState<VisualPhraseItem[] | null>(
        k('editedFileItems'),
        null,
    );
    const [editedFileKey, setEditedFileKey] = useDraftState<string>(k('editedFileKey'), '');
    const [isEditingRaw, setIsEditingRaw] = useState(false);
    const [rawDraft, setRawDraft] = useState('');
    const [newItemText, setNewItemText] = useState('');
    const [newItemTranslation, setNewItemTranslation] = useState('');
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
            setEditedFileItems(null);
            setEditedFileKey('');
            setIsEditingRaw(false);
        }
        if (lastSourceKey !== currentSourceKey) {
            setLastSourceKey(currentSourceKey);
        }
    }, [currentSourceKey, lastSourceKey, setExcludedIds, setEditedFileItems, setEditedFileKey, setLastSourceKey]);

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

    const isFileSource = effectiveSource.type === 'file';
    const hasFileEdits = isFileSource && editedFileKey === currentSourceKey && editedFileItems !== null;

    const parsedSync = useMemo(() => {
        if (effectiveSource.type === 'theme') {
            return {
                items: generatedKey === currentSourceKey && generatedItems ? generatedItems : [],
                truncatedCount: 0,
            };
        }
        if (hasFileEdits && editedFileItems) {
            return {
                items: editedFileItems,
                truncatedCount: 0,
            };
        }
        return prepareFromLabSource(effectiveSource);
    }, [effectiveSource, generatedKey, currentSourceKey, generatedItems, hasFileEdits, editedFileItems]);

    const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

    const items = useMemo(
        () => parsedSync.items.map((item) => ({ ...item, included: !excludedSet.has(item.id) })),
        [parsedSync.items, excludedSet],
    );

    const includedItems = useMemo(() => items.filter((i) => i.included), [items]);
    const hasTranslations = useMemo(() => items.some((i) => Boolean(i.translation)), [items]);

    const estimatedSec = useMemo(
        () =>
            estimateVisualSessionSeconds(items, {
                rate: prefs.rate,
                rhythm: prefs.rhythm,
                repetitions: prefs.repetitions,
            }),
        [items, prefs.rate, prefs.rhythm, prefs.repetitions],
    );

    const mismatchHint = useMemo(
        () => detectLikelyMismatch(includedItems, activeLang),
        [includedItems, activeLang],
    );

    const sortedVoices = useMemo(() => sortVoicesLocalFirst(availableVoices), [availableVoices]);
    const noVoiceAvailable = availableVoices.length === 0;
    const canStart = !isGenerating && !genError && includedItems.length > 0 && !noVoiceAvailable;

    const toggleItem = (id: string) => {
        setExcludedIds(
            excludedSet.has(id) ? excludedIds.filter((x) => x !== id) : [...excludedIds, id],
        );
    };

    const startHere = (index: number) => {
        const beforeIds = items.slice(0, index).map((i) => i.id);
        const afterExcluded = excludedIds.filter((id) => {
            const idx = items.findIndex((i) => i.id === id);
            return idx >= index;
        });
        setExcludedIds(Array.from(new Set([...beforeIds, ...afterExcluded])));
    };

    const stopHere = (index: number) => {
        const afterIds = items.slice(index + 1).map((i) => i.id);
        const beforeExcluded = excludedIds.filter((id) => {
            const idx = items.findIndex((i) => i.id === id);
            return idx <= index;
        });
        setExcludedIds(Array.from(new Set([...beforeExcluded, ...afterIds])));
    };

    const deleteItem = (id: string) => {
        if (!isFileSource) return;
        const base = hasFileEdits && editedFileItems ? editedFileItems : parsedSync.items;
        const next = base.filter((i) => i.id !== id);
        setEditedFileItems(next);
        setEditedFileKey(currentSourceKey);
        if (excludedSet.has(id)) {
            setExcludedIds(excludedIds.filter((x) => x !== id));
        }
    };

    const addItem = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!isFileSource) return;
        const text = newItemText.trim();
        if (!text) return;
        const translation = newItemTranslation.trim() || undefined;
        customItemSeqRef.current += 1;
        const base = hasFileEdits && editedFileItems ? editedFileItems : parsedSync.items;
        const nextItem: VisualPhraseItem = {
            id: `vp-custom-${Date.now()}-${customItemSeqRef.current}`,
            text,
            translation,
            included: true,
        };
        setEditedFileItems([...base, nextItem]);
        setEditedFileKey(currentSourceKey);
        setNewItemText('');
        setNewItemTranslation('');
    };

    const openRawEditor = () => {
        const lines = items.map((item) =>
            item.translation ? `| ${item.text} | ${item.translation} |` : item.text,
        );
        setRawDraft(lines.join('\n'));
        setIsEditingRaw(true);
    };

    const applyRawEditor = () => {
        const result = parseVisualList(rawDraft);
        setEditedFileItems(result.items);
        setEditedFileKey(currentSourceKey);
        setExcludedIds([]);
        setIsEditingRaw(false);
    };

    const resetFileEdits = () => {
        setEditedFileItems(null);
        setEditedFileKey('');
        setExcludedIds([]);
        setIsEditingRaw(false);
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
                items.length > 0 || isFileSource ? (
                    <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/70 overflow-hidden">
                        <div className="px-3 py-2.5 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="font-bold text-gray-700 dark:text-gray-200">
                                {includedItems.length} / {items.length} phrase{items.length > 1 ? 's' : ''} ·{' '}
                                <span className="text-primary">{formatEstDuration(estimatedSec)}</span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                {isFileSource && !isEditingRaw && (
                                    <button
                                        type="button"
                                        onClick={openRawEditor}
                                        className="text-[11px] px-2 py-0.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 font-semibold"
                                    >
                                        <i className="fas fa-pen mr-1 text-[9px]" aria-hidden="true" />
                                        Éditer le texte
                                    </button>
                                )}
                                {hasFileEdits && !isEditingRaw && (
                                    <button
                                        type="button"
                                        onClick={resetFileEdits}
                                        className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-semibold"
                                    >
                                        Réinitialiser
                                    </button>
                                )}
                                {!isEditingRaw && items.length > 0 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setExcludedIds([])}
                                            className="text-[11px] text-primary hover:underline font-semibold"
                                        >
                                            Tout cocher
                                        </button>
                                        <span className="text-gray-300">|</span>
                                        <button
                                            type="button"
                                            onClick={() => setExcludedIds(items.map((i) => i.id))}
                                            className="text-[11px] text-gray-500 hover:underline"
                                        >
                                            Tout décocher
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        {isEditingRaw ? (
                            <div className="p-3 space-y-2.5">
                                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                    Une phrase par ligne (format{' '}
                                    <code className="text-[10px] bg-gray-100 dark:bg-gray-700 px-1 rounded">
                                        phrase
                                    </code>{' '}
                                    ou{' '}
                                    <code className="text-[10px] bg-gray-100 dark:bg-gray-700 px-1 rounded">
                                        | phrase | traduction |
                                    </code>
                                    ).
                                </p>
                                <textarea
                                    rows={8}
                                    value={rawDraft}
                                    onChange={(e) => setRawDraft(e.target.value)}
                                    aria-label="Contenu éditable du fichier"
                                    className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-2.5 text-xs font-mono text-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-primary/40 outline-none"
                                />
                                <div className="flex items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsEditingRaw(false)}
                                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                                    >
                                        Annuler
                                    </button>
                                    <button
                                        type="button"
                                        onClick={applyRawEditor}
                                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:opacity-90"
                                    >
                                        Appliquer
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {items.length > 0 ? (
                                    <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700/60">
                                        {items.map((item, idx) => (
                                            <div
                                                key={item.id}
                                                className={`px-3 py-2 flex items-start gap-2.5 text-xs ${
                                                    item.included ? '' : 'opacity-45'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={item.included}
                                                    onChange={() => toggleItem(item.id)}
                                                    className="mt-0.5 rounded accent-primary"
                                                    aria-label={`Inclure la phrase ${idx + 1}`}
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-gray-800 dark:text-gray-100 break-words">
                                                        {item.text}
                                                    </p>
                                                    {item.translation && (
                                                        <p className="text-[11px] text-gray-400 dark:text-gray-500 truncate">
                                                            {item.translation}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => startHere(idx)}
                                                        title="Commencer ici (exclut ce qui précède)"
                                                        className="px-1.5 py-0.5 rounded text-[10px] bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-primary/15 hover:text-primary"
                                                    >
                                                        Commencer ici
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => stopHere(idx)}
                                                        title="Arrêter ici (exclut ce qui suit)"
                                                        className="px-1.5 py-0.5 rounded text-[10px] bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-primary/15 hover:text-primary"
                                                    >
                                                        Arrêter ici
                                                    </button>
                                                    {isFileSource && (
                                                        <button
                                                            type="button"
                                                            onClick={() => deleteItem(item.id)}
                                                            title="Supprimer cet élément"
                                                            aria-label={`Supprimer la phrase ${idx + 1}`}
                                                            className="px-1.5 py-0.5 rounded text-[10px] text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                        >
                                                            <i className="fas fa-trash-alt" aria-hidden="true" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="px-3 py-4 text-center text-xs text-gray-400 dark:text-gray-500">
                                        Aucun élément. Ajoutez une phrase ci-dessous ou cliquez sur « Éditer le texte ».
                                    </div>
                                )}

                                {isFileSource && (
                                    <form
                                        onSubmit={addItem}
                                        className="px-3 py-2.5 bg-gray-50/70 dark:bg-gray-800/60 border-t border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row gap-2"
                                    >
                                        <input
                                            type="text"
                                            value={newItemText}
                                            onChange={(e) => setNewItemText(e.target.value)}
                                            placeholder="Nouvelle phrase ou expression…"
                                            aria-label="Nouvelle phrase"
                                            className="flex-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2.5 py-1.5 text-xs text-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-primary/40 outline-none"
                                        />
                                        <input
                                            type="text"
                                            value={newItemTranslation}
                                            onChange={(e) => setNewItemTranslation(e.target.value)}
                                            placeholder="Traduction (optionnel)"
                                            aria-label="Traduction optionnelle"
                                            className="sm:w-44 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2.5 py-1.5 text-xs text-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-primary/40 outline-none"
                                        />
                                        <button
                                            type="submit"
                                            disabled={!newItemText.trim()}
                                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                                        >
                                            <i className="fas fa-plus mr-1 text-[10px]" aria-hidden="true" />
                                            Ajouter
                                        </button>
                                    </form>
                                )}
                            </>
                        )}
                    </div>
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
                        phrases: includedItems,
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
                    {includedItems.length > 0
                        ? `Démarrer (${includedItems.length} phrase${includedItems.length > 1 ? 's' : ''}, ${formatEstDuration(estimatedSec)})`
                        : 'Démarrer'}
                </span>
            </button>
        </div>
    );
};
