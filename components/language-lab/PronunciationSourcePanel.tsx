import React, { useState, useEffect } from 'react';
import {
    UsePronunciationSourceReturn,
    SourcePayload,
    SourceTab,
} from './hooks/usePronunciationSource';
import { JsonKind } from './sourceImportUtils';
import { CoachErrorBanner } from './CoachErrorBanner';
import type { SavedSourceContent } from '../../types';

interface PronunciationSourcePanelProps {
    source: UsePronunciationSourceReturn;
    onAction: (mode: 'native' | 'ai' | 'as-is', payload: SourcePayload) => void;
    isGenerating: boolean;
    onSaveSource?: (payload: SourcePayload) => void;
    savedSources?: SavedSourceContent[];
}

const TYPE_BADGES: Record<JsonKind | 'md' | 'transcript', { label: string; color: string }> = {
    'coach-native':    { label: '✅ Format natif coach',    color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
    'shadowing-native':{ label: '✅ Format natif Shadowing', color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
    'vocab-list':      { label: '📚 Vocabulaire',           color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' },
    'flashcard':       { label: '🃏 Flashcards',            color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' },
    'generic':         { label: '🔍 Inconnu',               color: 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800' },
    'md':              { label: '📄 Fichier .md',           color: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' },
    'transcript':      { label: '📋 Transcript',            color: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' },
};

export const PronunciationSourcePanel: React.FC<PronunciationSourcePanelProps> = ({
    source,
    onAction,
    isGenerating,
    onSaveSource,
    savedSources = [],
}) => {
    const { tab, setTab, file, transcript, json, importError, clearImportError, payload, isNative, charCount, openFilePicker, removeSource, loadSavedSource, clearAll } = source;
    const [justSaved, setJustSaved] = useState(false);

    useEffect(() => {
        setJustSaved(false);
    }, [payload?.label, payload?.text]);

    return (
        <section className="space-y-3">
            {/* Onglets d'import */}
            <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800 pb-1">
                {[
                    { id: 'file', label: '📄 Fichier .md' },
                    { id: 'transcript', label: '📋 Transcript' },
                    { id: 'json', label: '🔧 JSON' },
                ].map((t) => {
                    const active = tab === t.id;
                    return (
                        <button
                            key={t.id}
                            onClick={() => setTab(t.id as SourceTab)}
                            className={`-mb-1 px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
                                active
                                    ? 'border-primary text-primary bg-primary/5 dark:bg-primary/10'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-400'
                            }`}
                        >
                            {t.label}
                        </button>
                    );
                })}
            </div>

            {/* Erreur d'import — même bannière / même format que les erreurs IA (C12) */}
            {importError && (
                <CoachErrorBanner
                    error={importError}
                    onClose={clearImportError}
                />
            )}

            {/* Onglet Fichier .md / .txt */}
            {tab === 'file' && (
                <div className="space-y-3">
                    {!file ? (
                        <>
                            <button
                                onClick={() => openFilePicker('file')}
                                disabled={isGenerating}
                                className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                📁 Choisir un fichier .md ou .txt
                            </button>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Markdown ou texte brut. Titres, gras et liens sont nettoyés automatiquement.
                            </p>
                        </>
                    ) : (
                        <div className="flex items-center gap-3 px-3 py-2 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                            <span className="text-green-600 dark:text-green-400">✅</span>
                            <div>
                                <div className="text-sm font-medium text-gray-900 dark:text-gray-100">{file.name}</div>
                                <div className="text-xs text-gray-500 dark:text-gray-400">{file.preview}</div>
                            </div>
                            <button
                                onClick={() => removeSource('file')}
                                className="ml-auto text-xs text-red-600 dark:text-red-400 hover:underline"
                            >
                                Retirer
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Onglet Transcript */}
            {tab === 'transcript' && (
                <div className="space-y-3">
                    <textarea
                        value={transcript}
                        onChange={(e) => source.setTranscript(e.target.value)}
                        placeholder="Collez ici un transcript (par exemple depuis YouTube : « Ouvrir la transcription » puis copier le texte)"
                        rows={5}
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                        disabled={isGenerating}
                    ></textarea>
                    <div className="flex justify-between items-center text-xs text-gray-500 dark:text-gray-400">
                        <span>{charCount} caractères</span>
                        <span className="text-gray-400">Les lignes d'horodatage (0:12, 1:02:45) sont ignorées.</span>
                    </div>
                </div>
            )}

            {/* Onglet JSON */}
            {tab === 'json' && (
                <div className="space-y-3">
                    {!json ? (
                        <>
                            <button
                                onClick={() => openFilePicker('json')}
                                disabled={isGenerating}
                                className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                📁 Choisir un fichier .json
                            </button>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Formats reconnus : coach natif, Shadowing natif, vocabulaire, flashcards, JSON générique.
                            </p>
                        </>
                    ) : (
                        <div className="px-3 py-2 rounded-lg border rounded-lg bg-gray-50 dark:bg-gray-900/50">
                            <div className="flex items-center gap-2 mb-1">
                                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_BADGES[json.kind].color}`}>
                                    {TYPE_BADGES[json.kind].label}
                                </span>
                                <span className="text-xs text-gray-500 dark:text-gray-400">{json.preview.length} élément(s) détecté(s)</span>
                            </div>
                            <div className="text-xs text-gray-600 dark:text-gray-400 break-all max-h-24 overflow-y-auto">
                                {json.preview.join(', ')}
                            </div>
                            <button
                                onClick={() => removeSource('json')}
                                className="mt-2 text-xs text-red-600 dark:text-red-400 hover:underline"
                            >
                                Changer de fichier
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Actions selon la source */}
            {payload && (
                <div className="pt-3 border-t border-gray-200 dark:border-gray-800 space-y-2">
                    {/* Avertissement de troncature (D11) */}
                    {payload.truncated && payload.kind !== 'coach-native' && payload.kind !== 'shadowing-native' && (
                        <div className="rounded-lg border border-orange-200 dark:border-orange-900/50 bg-orange-50 dark:bg-orange-900/20 p-2">
                            <div className="flex items-start gap-2 text-xs text-orange-800 dark:text-orange-300">
                                <span>⚠️</span>
                                <span>Seuls les 5 000 premiers caractères seront analysés par l'IA.</span>
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                        {isNative ? (
                            <button
                                onClick={() => onAction('native', payload)}
                                disabled={isGenerating}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 dark:bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-60"
                            >
                                Charger directement — pas d'IA nécessaire
                            </button>
                        ) : (
                            <>
                                <button
                                    onClick={() => onAction('ai', payload)}
                                    disabled={isGenerating}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 disabled:opacity-60"
                                >
                                    Générer 10 défis depuis ce contenu
                                </button>
                                <button
                                    onClick={() => onAction('as-is', payload)}
                                    disabled={isGenerating}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-900 disabled:opacity-60"
                                >
                                    Utiliser les phrases telles quelles
                                </button>
                            </>
                        )}
                    </div>

                    {onSaveSource && (
                        <button
                            onClick={() => {
                                onSaveSource(payload);
                                setJustSaved(true);
                            }}
                            disabled={isGenerating || justSaved}
                            className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                                justSaved
                                    ? 'border-emerald-500 text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 cursor-default'
                                    : 'border-primary/40 text-primary hover:bg-primary/10'
                            }`}
                        >
                            {justSaved ? (
                                <><i className="fas fa-check" /> Source sauvegardée dans Mes Leçons</>
                            ) : (
                                <><i className="fas fa-bookmark" /> Sauvegarder cette source</>
                            )}
                        </button>
                    )}
                </div>
            )}

            {savedSources.length > 0 && (
                <div className="pt-3 border-t border-gray-200 dark:border-gray-800 space-y-2 text-left">
                    <div className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        Mes sources sauvegardées ({savedSources.length})
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                        {savedSources.map((s) => (
                            <button
                                key={s.id}
                                onClick={() => loadSavedSource(s)}
                                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-primary text-left transition-colors"
                            >
                                <span className="text-xs font-medium text-gray-800 dark:text-gray-200 truncate">
                                    {s.kind === 'md' ? '📄' : s.kind === 'transcript' ? '📋' : '🔧'} {s.name}
                                </span>
                                <span className="text-[10px] text-gray-400 shrink-0">
                                    {s.charCount} car.
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <button
                onClick={clearAll}
                className="text-xs text-gray-500 dark:text-gray-500/60 hover:text-red-500 dark:hover:text-red-400 underline underline-offset-4"
            >
                Tout retirer
            </button>
        </section>
    );
};
