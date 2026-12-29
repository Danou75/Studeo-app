import React, { useMemo, useState } from 'react';
import { VisualPhraseItem } from './visualShadowingUtils';

export interface EditablePhraseListProps {
    items: VisualPhraseItem[];
    excludedIds: string[];
    onChangeExcludedIds: (ids: string[]) => void;
    hasEdits: boolean;
    onDeleteItem: (id: string) => void;
    onAddItem: (text: string, translation?: string) => void;
    onApplyRawText: (rawText: string) => void;
    onResetEdits: () => void;
    /** Compteur affiché dans l'en-tête (par défaut : inclus / total) */
    summaryCountText?: string;
    /** Durée ou information complémentaire affichée à côté du compteur */
    durationLabel?: string;
    /** Préfixe de compteur (ex. badge "Intro +") */
    headerSummaryPrefix?: React.ReactNode;
    /** Actions supplémentaires dans l'en-tête (ex. "Retirer l'intro") */
    headerExtraActions?: React.ReactNode;
    /** Mise en valeur optionnelle d'une ligne (ex. lignes d'introduction) */
    isRowHighlighted?: (item: VisualPhraseItem, index: number) => boolean;
    /** Badge optionnel affiché devant le texte d'une ligne */
    renderRowBadge?: (item: VisualPhraseItem, index: number) => React.ReactNode;
    /** Boutons d'action supplémentaires sur chaque ligne */
    renderRowExtraActions?: (item: VisualPhraseItem, index: number) => React.ReactNode;
}

/**
 * Aperçu éditable partagé (Shadowing Visuel rapide & Coach de prononciation) :
 * cocher/décocher, « Commencer ici » / « Arrêter ici », suppression, ajout,
 * édition en texte brut et réinitialisation.
 */
export const EditablePhraseList: React.FC<EditablePhraseListProps> = ({
    items,
    excludedIds,
    onChangeExcludedIds,
    hasEdits,
    onDeleteItem,
    onAddItem,
    onApplyRawText,
    onResetEdits,
    summaryCountText,
    durationLabel,
    headerSummaryPrefix,
    headerExtraActions,
    isRowHighlighted,
    renderRowBadge,
    renderRowExtraActions,
}) => {
    const [isEditingRaw, setIsEditingRaw] = useState(false);
    const [rawDraft, setRawDraft] = useState('');
    const [newItemText, setNewItemText] = useState('');
    const [newItemTranslation, setNewItemTranslation] = useState('');

    const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);
    const includedCount = useMemo(
        () => items.filter((i) => !excludedSet.has(i.id)).length,
        [items, excludedSet],
    );

    const toggleItem = (id: string) => {
        onChangeExcludedIds(
            excludedSet.has(id)
                ? excludedIds.filter((x) => x !== id)
                : [...excludedIds, id],
        );
    };

    const startHere = (index: number) => {
        const beforeIds = items.slice(0, index).map((i) => i.id);
        const afterExcluded = excludedIds.filter((id) => {
            const idx = items.findIndex((i) => i.id === id);
            return idx >= index;
        });
        onChangeExcludedIds(Array.from(new Set([...beforeIds, ...afterExcluded])));
    };

    const stopHere = (index: number) => {
        const afterIds = items.slice(index + 1).map((i) => i.id);
        const beforeExcluded = excludedIds.filter((id) => {
            const idx = items.findIndex((i) => i.id === id);
            return idx <= index;
        });
        onChangeExcludedIds(Array.from(new Set([...beforeExcluded, ...afterIds])));
    };

    const openRawEditor = () => {
        const lines = items.map((item) =>
            item.translation ? `| ${item.text} | ${item.translation} |` : item.text,
        );
        setRawDraft(lines.join('\n'));
        setIsEditingRaw(true);
    };

    const handleApplyRaw = () => {
        onApplyRawText(rawDraft);
        setIsEditingRaw(false);
    };

    const handleReset = () => {
        onResetEdits();
        setIsEditingRaw(false);
    };

    const handleAddSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const text = newItemText.trim();
        if (!text) return;
        const translation = newItemTranslation.trim() || undefined;
        onAddItem(text, translation);
        setNewItemText('');
        setNewItemTranslation('');
    };

    const countLabel =
        summaryCountText ??
        `${includedCount} / ${items.length} phrase${items.length > 1 ? 's' : ''}`;

    return (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/70 overflow-hidden text-left">
            <div className="px-3 py-2.5 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold text-gray-700 dark:text-gray-200">
                    {headerSummaryPrefix}
                    {countLabel}
                    {durationLabel && (
                        <>
                            {' · '}
                            <span className="text-primary">{durationLabel}</span>
                        </>
                    )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {!isEditingRaw && headerExtraActions}
                    {!isEditingRaw && (
                        <button
                            type="button"
                            onClick={openRawEditor}
                            className="text-[11px] px-2 py-0.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 font-semibold"
                        >
                            <i className="fas fa-pen mr-1 text-[9px]" aria-hidden="true" />
                            Éditer le texte
                        </button>
                    )}
                    {hasEdits && !isEditingRaw && (
                        <button
                            type="button"
                            onClick={handleReset}
                            className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-semibold"
                        >
                            Réinitialiser
                        </button>
                    )}
                    {!isEditingRaw && items.length > 0 && (
                        <>
                            <button
                                type="button"
                                onClick={() => onChangeExcludedIds([])}
                                className="text-[11px] text-primary hover:underline font-semibold"
                            >
                                Tout cocher
                            </button>
                            <span className="text-gray-300">|</span>
                            <button
                                type="button"
                                onClick={() => onChangeExcludedIds(items.map((i) => i.id))}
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
                            onClick={handleApplyRaw}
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
                            {items.map((item, idx) => {
                                const isIncluded = !excludedSet.has(item.id);
                                const highlighted = isRowHighlighted?.(item, idx) ?? false;
                                return (
                                    <div
                                        key={item.id}
                                        className={`px-3 py-2 flex items-start gap-2.5 text-xs ${
                                            highlighted ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''
                                        } ${isIncluded ? '' : 'opacity-45'}`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isIncluded}
                                            onChange={() => toggleItem(item.id)}
                                            className="mt-0.5 rounded accent-primary"
                                            aria-label={`Inclure la phrase ${idx + 1}`}
                                        />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-gray-800 dark:text-gray-100 break-words">
                                                {renderRowBadge?.(item, idx)}
                                                {item.text}
                                            </p>
                                            {item.translation && (
                                                <p className="text-[11px] text-gray-400 dark:text-gray-500 truncate">
                                                    {item.translation}
                                                </p>
                                            )}
                                        </div>
                                        <div className="shrink-0 flex items-center gap-1 flex-wrap justify-end">
                                            {renderRowExtraActions?.(item, idx)}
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
                                            <button
                                                type="button"
                                                onClick={() => onDeleteItem(item.id)}
                                                title="Supprimer cet élément"
                                                aria-label={`Supprimer la phrase ${idx + 1}`}
                                                className="px-1.5 py-0.5 rounded text-[10px] text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                            >
                                                <i className="fas fa-trash-alt" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="px-3 py-4 text-center text-xs text-gray-400 dark:text-gray-500">
                            Aucun élément. Ajoutez une phrase ci-dessous ou cliquez sur « Éditer le texte ».
                        </div>
                    )}

                    <form
                        onSubmit={handleAddSubmit}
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
                </>
            )}
        </div>
    );
};
