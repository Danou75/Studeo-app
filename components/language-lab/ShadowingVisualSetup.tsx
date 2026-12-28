import React, { useEffect, useMemo, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
    VisualPhraseItem,
    VisualRhythm,
    estimateVisualSessionSeconds,
    prepareVisualSource,
} from './visualShadowingUtils';
import { detectJsonKind, readTextFile } from './sourceImportUtils';
import { sortVoicesLocalFirst } from './ShadowingVisualPlayer';
import { AnchoredPopover } from '../ui/AnchoredPopover';
import { useDraftState } from '../../hooks/useDraftState';
import { draftKey } from '../../stores/useLabDraftStore';
import { useToast } from '../../contexts/ToastContext';
import { SavedSourceContent } from '../../types';

type VisualSourceTab = 'transcript' | 'list' | 'file' | 'json';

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
    rate: 0.85,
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
            rate: typeof parsed.rate === 'number' && parsed.rate >= 0.5 && parsed.rate <= 1.5 ? parsed.rate : 0.85,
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

// Heuristique légère pour signaler un éventuel décalage de langue (R10)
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

export interface VisualLaunchPayload {
    phrases: VisualPhraseItem[];
    rate: number;
    rhythm: VisualRhythm;
    repetitions: number;
    showTranslation: boolean;
}

interface ShadowingVisualSetupProps {
    activeLang: string;
    targetLangName: string;
    tutorId?: string;
    availableVoices: SpeechSynthesisVoice[];
    selectedVoice: SpeechSynthesisVoice | null;
    onSelectVoice: (voice: SpeechSynthesisVoice) => void;
    onLaunch: (payload: VisualLaunchPayload) => void;
    onSaveSourceContent?: (source: SavedSourceContent) => void;
    initialSourceContent?: SavedSourceContent;
}

export const ShadowingVisualSetup: React.FC<ShadowingVisualSetupProps> = ({
    activeLang,
    targetLangName,
    tutorId,
    availableVoices,
    selectedVoice,
    onSelectVoice,
    onLaunch,
    onSaveSourceContent,
    initialSourceContent,
}) => {
    const { showToast } = useToast();
    const k = (field: string) => draftKey('shadowing', activeLang, `visual_${field}`);

    const [sourceTab, setSourceTab] = useDraftState<VisualSourceTab>(k('sourceTab'), 'transcript');
    const [transcriptText, setTranscriptText] = useDraftState<string>(k('transcriptText'), '');
    const [listText, setListText] = useDraftState<string>(k('listText'), '');
    const [fileText, setFileText] = useDraftState<string>(k('fileText'), '');
    const [fileName, setFileName] = useDraftState<string>(k('fileName'), '');
    const [jsonText, setJsonText] = useDraftState<string>(k('jsonText'), '');
    const [jsonFileName, setJsonFileName] = useDraftState<string>(k('jsonFileName'), '');
    const [excludedIds, setExcludedIds] = useDraftState<string[]>(k('excludedIds'), []);
    const [sourceSaved, setSourceSaved] = useDraftState<boolean>(k('sourceSaved'), false);
    const [loadedId, setLoadedId] = useDraftState<string | null>(k('loadedId'), null);

    const [prefs, setPrefs] = useState<VisualPrefs>(loadPrefs);
    const [showVoicePopover, setShowVoicePopover] = useState(false);
    const [fileError, setFileError] = useState<string | null>(null);

    const voiceBtnRef = useRef<HTMLButtonElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const jsonInputRef = useRef<HTMLInputElement>(null);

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

    // Pré-chargement éventuel depuis Mes Leçons
    useEffect(() => {
        if (!initialSourceContent || initialSourceContent.id === loadedId) return;
        setLoadedId(initialSourceContent.id);
        setExcludedIds([]);
        setSourceSaved(false);
        if (initialSourceContent.kind === 'transcript') {
            setSourceTab('transcript');
            setTranscriptText(initialSourceContent.text);
        } else if (initialSourceContent.kind === 'md') {
            setSourceTab('file');
            setFileName(initialSourceContent.name);
            setFileText(initialSourceContent.text);
        } else if (initialSourceContent.kind === 'json') {
            setSourceTab('json');
            setJsonFileName(initialSourceContent.name);
            setJsonText(
                initialSourceContent.json
                    ? JSON.stringify(initialSourceContent.json)
                    : initialSourceContent.text,
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialSourceContent?.id]);

    const rawActiveText =
        sourceTab === 'transcript'
            ? transcriptText
            : sourceTab === 'list'
            ? listText
            : sourceTab === 'file'
            ? fileText
            : jsonText;

    const parsed = useMemo(() => {
        const kind =
            sourceTab === 'transcript'
                ? 'transcript'
                : sourceTab === 'json'
                ? 'json'
                : 'list';
        return prepareVisualSource(rawActiveText, kind, activeLang);
    }, [rawActiveText, sourceTab, activeLang]);

    const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

    const items = useMemo(
        () => parsed.items.map((item) => ({ ...item, included: !excludedSet.has(item.id) })),
        [parsed.items, excludedSet],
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
    const canStart = includedItems.length > 0 && !noVoiceAvailable;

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

    const handleFileUpload = async (
        e: React.ChangeEvent<HTMLInputElement>,
        mode: 'file' | 'json',
    ) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setFileError(null);

        const res = await readTextFile(file);
        if (res.error) {
            setFileError(res.error.message);
            return;
        }

        setExcludedIds([]);
        setSourceSaved(false);

        if (mode === 'json') {
            try {
                JSON.parse(res.text);
                setJsonText(res.text);
                setJsonFileName(file.name);
            } catch {
                setFileError(`« ${file.name} » n'est pas un JSON valide.`);
            }
        } else {
            setFileText(res.text);
            setFileName(file.name);
        }
    };

    const handleSaveSource = () => {
        if (!onSaveSourceContent || items.length === 0) return;
        const now = new Date().toISOString();
        const kind: SavedSourceContent['kind'] =
            sourceTab === 'json' ? 'json' : sourceTab === 'transcript' ? 'transcript' : 'md';
        let parsedJson: unknown;
        let jsonKind: SavedSourceContent['jsonKind'];
        if (kind === 'json') {
            try {
                parsedJson = JSON.parse(jsonText);
                jsonKind = detectJsonKind(parsedJson);
            } catch {
                parsedJson = undefined;
            }
        }

        const name =
            sourceTab === 'file'
                ? fileName || 'Liste .md/.txt'
                : sourceTab === 'json'
                ? jsonFileName || 'Source JSON'
                : sourceTab === 'list'
                ? `Liste du ${new Date().toLocaleDateString('fr-FR')}`
                : `Transcript du ${new Date().toLocaleDateString('fr-FR')}`;

        onSaveSourceContent({
            id: uuidv4(),
            name,
            kind,
            text: rawActiveText,
            json: parsedJson,
            jsonKind,
            charCount: rawActiveText.length,
            language: activeLang,
            origin: 'shadowing',
            tutorId,
            savedAt: now,
            updatedAt: now,
        });
        setSourceSaved(true);
        showToast('Source sauvegardée dans Mes Leçons !', 'success');
    };

    return (
        <div className="space-y-5">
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

            {/* R4 : Alerte si aucune voix pour la langue */}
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

            {/* Onglets de source */}
            <div>
                <div className="grid grid-cols-4 gap-1.5 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
                    {(
                        [
                            { id: 'transcript', label: 'Transcript', icon: 'closed-captioning' },
                            { id: 'list', label: 'Liste', icon: 'list-ul' },
                            { id: 'file', label: '.md / .txt', icon: 'file-alt' },
                            { id: 'json', label: 'JSON', icon: 'code' },
                        ] as const
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                setSourceTab(t.id);
                                setExcludedIds([]);
                                setSourceSaved(false);
                                setFileError(null);
                            }}
                            className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                sourceTab === t.id
                                    ? 'bg-white dark:bg-gray-700 text-primary shadow-sm'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                            }`}
                        >
                            <i className={`fas fa-${t.icon} text-[11px]`} aria-hidden="true" />
                            <span className="truncate">{t.label}</span>
                        </button>
                    ))}
                </div>

                <div className="mt-3">
                    {sourceTab === 'transcript' && (
                        <textarea
                            rows={5}
                            value={transcriptText}
                            onChange={(e) => {
                                setTranscriptText(e.target.value);
                                setExcludedIds([]);
                                setSourceSaved(false);
                            }}
                            placeholder="Collez ici un transcript (YouTube, avec ou sans horodatages [00:32] ou \[00:32])..."
                            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3 text-xs text-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-primary/40 outline-none"
                        />
                    )}

                    {sourceTab === 'list' && (
                        <textarea
                            rows={5}
                            value={listText}
                            onChange={(e) => {
                                setListText(e.target.value);
                                setExcludedIds([]);
                                setSourceSaved(false);
                            }}
                            placeholder="Une phrase ou expression par ligne (ex. : Avete un tavolo? — Avez-vous une table ?)..."
                            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3 text-xs text-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-primary/40 outline-none"
                        />
                    )}

                    {sourceTab === 'file' && (
                        <div className="space-y-2">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".md,.txt"
                                className="hidden"
                                onChange={(e) => handleFileUpload(e, 'file')}
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full py-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 hover:border-primary hover:text-primary transition-colors"
                            >
                                <i className="fas fa-upload mr-2" aria-hidden="true" />
                                {fileName ? `Fichier : ${fileName} (changer)` : 'Importer un fichier .md ou .txt'}
                            </button>
                        </div>
                    )}

                    {sourceTab === 'json' && (
                        <div className="space-y-2">
                            <input
                                ref={jsonInputRef}
                                type="file"
                                accept=".json"
                                className="hidden"
                                onChange={(e) => handleFileUpload(e, 'json')}
                            />
                            <button
                                type="button"
                                onClick={() => jsonInputRef.current?.click()}
                                className="w-full py-3 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 hover:border-primary hover:text-primary transition-colors"
                            >
                                <i className="fas fa-file-code mr-2" aria-hidden="true" />
                                {jsonFileName ? `JSON : ${jsonFileName} (changer)` : 'Importer un fichier .json'}
                            </button>
                            <textarea
                                rows={3}
                                value={jsonText}
                                onChange={(e) => {
                                    setJsonText(e.target.value);
                                    setExcludedIds([]);
                                    setSourceSaved(false);
                                }}
                                placeholder="Ou collez directement votre JSON (Shadowing, vocabulaire, flashcards)..."
                                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3 text-xs font-mono text-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-primary/40 outline-none"
                            />
                        </div>
                    )}

                    {fileError && (
                        <p className="mt-2 text-xs text-red-500 font-medium">{fileError}</p>
                    )}
                </div>
            </div>

            {/* R2 : Plafond 200 */}
            {parsed.truncatedCount > 0 && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                    Les 200 premières phrases ont été retenues ({parsed.truncatedCount} phrase
                    {parsed.truncatedCount > 1 ? 's' : ''} en excédent ignorée
                    {parsed.truncatedCount > 1 ? 's' : ''}).
                </div>
            )}

            {/* R10 : Décalage possible de langue */}
            {mismatchHint && (
                <div className="rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-3 py-2 text-xs text-blue-800 dark:text-blue-200">
                    <i className="fas fa-info-circle mr-1.5" aria-hidden="true" />
                    Le texte semble contenir du <strong>{mismatchHint}</strong> alors que la langue active est{' '}
                    <strong>{targetLangName}</strong>. Vérifiez la langue avant de démarrer.
                </div>
            )}

            {/* Aperçu des phrases */}
            {items.length > 0 ? (
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/70 overflow-hidden">
                    <div className="px-3 py-2.5 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="font-bold text-gray-700 dark:text-gray-200">
                            {includedItems.length} / {items.length} phrase{items.length > 1 ? 's' : ''} ·{' '}
                            <span className="text-primary">{formatEstDuration(estimatedSec)}</span>
                        </div>
                        <div className="flex items-center gap-2">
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
                        </div>
                    </div>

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
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                rawActiveText.trim().length > 0 && (
                    /* R1 : Aucune phrase exploitable */
                    <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-3 text-xs text-red-700 dark:text-red-300">
                        Aucune phrase exploitable détectée dans ce contenu.
                    </div>
                )
            )}

            {/* Réglages */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800/50 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5">
                            Rythme (temps de réponse)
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
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                        <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 shrink-0">
                            Vitesse : {prefs.rate.toFixed(2)}×
                        </span>
                        <input
                            type="range"
                            min="0.65"
                            max="1.2"
                            step="0.05"
                            value={prefs.rate}
                            onChange={(e) => updatePrefs({ rate: Number(e.target.value) })}
                            className="w-full accent-primary"
                            aria-label="Vitesse de la voix"
                        />
                    </div>

                    {hasTranslations && (
                        <label className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={prefs.showTranslation}
                                onChange={(e) => updatePrefs({ showTranslation: e.target.checked })}
                                className="rounded accent-primary"
                            />
                            Afficher la traduction
                        </label>
                    )}
                </div>
            </div>

            {/* Sauvegarder cette source */}
            {onSaveSourceContent && items.length > 0 && (
                <button
                    type="button"
                    disabled={sourceSaved}
                    onClick={handleSaveSource}
                    className={`w-full py-2.5 rounded-xl font-bold text-xs border transition-all flex items-center justify-center gap-2 ${
                        sourceSaved
                            ? 'border-emerald-500 text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 cursor-default'
                            : 'border-primary/40 text-primary hover:bg-primary/10'
                    }`}
                >
                    {sourceSaved ? (
                        <>
                            <i className="fas fa-check" aria-hidden="true" /> Source sauvegardée !
                        </>
                    ) : (
                        <>
                            <i className="fas fa-bookmark" aria-hidden="true" /> Sauvegarder cette source
                        </>
                    )}
                </button>
            )}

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
