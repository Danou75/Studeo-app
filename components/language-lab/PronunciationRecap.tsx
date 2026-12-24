import React, { useEffect, useRef } from 'react';
import { celebrate } from './celebrations';
import { KbdHint, ShortcutsHelp } from './ShortcutsHelp';

export interface PronunciationSessionResult {
    index: number;
    text: string;
    score: number | null;
    skipped: boolean;
}

export interface PronunciationRecapProps {
    results: PronunciationSessionResult[];
    totalChallenges: number;
    onRepeatWeakest: () => void;
    onRestartAll: () => void;
    onFinish: () => void;
    shortcutsHelpOpen?: boolean;
    onCloseShortcutsHelp?: () => void;
}

export const PronunciationRecap: React.FC<PronunciationRecapProps> = ({
    results,
    totalChallenges,
    onRepeatWeakest,
    onRestartAll,
    onFinish,
    shortcutsHelpOpen,
    onCloseShortcutsHelp,
}) => {
    const scored = results.filter((r): r is PronunciationSessionResult & { score: number } => r.score !== null && !r.skipped);
    const skippedCount = results.filter((r) => r.skipped).length;
    const answeredCount = scored.length;

    const average = answeredCount > 0
        ? Math.round(scored.reduce((acc, r) => acc + r.score, 0) / answeredCount)
        : null;

    // Distribution
    const excellent = scored.filter((r) => r.score >= 90).length;
    const good = scored.filter((r) => r.score >= 70 && r.score < 90).length;
    const medium = scored.filter((r) => r.score >= 50 && r.score < 70).length;
    const weak = scored.filter((r) => r.score < 50).length;

    // 5 pires phrases (< 70), triées croissant
    const weakest = [...scored]
        .filter((r) => r.score < 70)
        .sort((a, b) => a.score - b.score)
        .slice(0, 5);

    useEffect(() => {
        if (average !== null && average >= 80) {
            celebrate(average, { isRecap: true });
        }
    }, [average]);

    const repeatBtnRef = useRef<HTMLButtonElement>(null);
    const finishBtnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (weakest.length > 0) {
            repeatBtnRef.current?.focus();
        } else {
            finishBtnRef.current?.focus();
        }
    }, [weakest.length]);

    return (
        <div className="flex-1 flex flex-col items-center justify-start pt-4 max-w-2xl mx-auto w-full overflow-y-auto min-h-0 px-2 pb-10">
            <div className="w-full flex justify-end mb-2 px-1">
                <ShortcutsHelp
                    screen="recap"
                    isOpenExternal={shortcutsHelpOpen}
                    onCloseExternal={onCloseShortcutsHelp}
                />
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 sm:p-8 shadow-xl w-full border border-gray-100 dark:border-gray-700 space-y-6 animate-fade-in-up">
                <div className="text-center space-y-2">
                    <div className="text-5xl">
                        {average === null ? '📋' : average >= 80 ? '🏆' : average >= 60 ? '👏' : '💪'}
                    </div>
                    <h2 className="text-2xl font-extrabold">Récapitulatif de la session</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        {answeredCount} répondue{answeredCount > 1 ? 's' : ''}
                        {skippedCount > 0 ? ` · ${skippedCount} passée${skippedCount > 1 ? 's' : ''}` : ''}
                        {` · ${totalChallenges} au total`}
                    </p>
                </div>

                {/* Moyenne */}
                <div className="bg-gray-50 dark:bg-gray-900/60 rounded-2xl p-5 text-center border border-gray-100 dark:border-gray-700">
                    <div className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-bold mb-1">
                        Score moyen
                    </div>
                    <div className={`text-4xl font-extrabold ${
                        average === null
                            ? 'text-gray-400'
                            : average >= 80
                                ? 'text-green-500'
                                : average >= 60
                                    ? 'text-yellow-500'
                                    : 'text-orange-500'
                    }`}>
                        {average !== null ? `${average}%` : '—'}
                    </div>
                </div>

                {/* Distribution */}
                {answeredCount > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                        <div className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 rounded-xl p-3">
                            <div className="text-lg font-bold">{excellent}</div>
                            <div>Excellent (≥90%)</div>
                        </div>
                        <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-xl p-3">
                            <div className="text-lg font-bold">{good}</div>
                            <div>Très bien (70–89%)</div>
                        </div>
                        <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300 rounded-xl p-3">
                            <div className="text-lg font-bold">{medium}</div>
                            <div>Moyen (50–69%)</div>
                        </div>
                        <div className="bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300 rounded-xl p-3">
                            <div className="text-lg font-bold">{weak}</div>
                            <div>Faible (&lt;50%)</div>
                        </div>
                    </div>
                )}

                {/* Pires phrases ou félicitations */}
                {weakest.length > 0 ? (
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                            <i className="fas fa-bullseye text-orange-500" />
                            Phrases à retravailler ({weakest.length})
                        </h3>
                        <ul className="space-y-2">
                            {weakest.map((item) => (
                                <li
                                    key={`${item.index}-${item.text}`}
                                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-orange-50/70 dark:bg-orange-900/15 border border-orange-200/70 dark:border-orange-800/40"
                                >
                                    <span className="text-sm text-gray-800 dark:text-gray-200 line-clamp-2">
                                        {item.text}
                                    </span>
                                    <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300">
                                        {item.score}%
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : answeredCount > 0 ? (
                    <div className="rounded-2xl p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/40 text-center text-sm text-green-700 dark:text-green-300 font-medium">
                        🎉 Félicitations ! Toutes vos phrases notées sont à 70% ou plus.
                    </div>
                ) : null}

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    {weakest.length > 0 && (
                        <button
                            ref={repeatBtnRef}
                            onClick={onRepeatWeakest}
                            aria-keyshortcuts="r"
                            className="flex-1 py-3 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold shadow transition-colors flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-400"
                        >
                            <i className="fas fa-redo" /> Répéter les plus faibles <KbdHint>R</KbdHint>
                        </button>
                    )}
                    <button
                        onClick={onRestartAll}
                        aria-keyshortcuts="n"
                        className="flex-1 py-3 px-4 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 font-bold transition-colors flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                    >
                        <i className="fas fa-sync-alt" /> Recommencer tout <KbdHint>N</KbdHint>
                    </button>
                    <button
                        ref={finishBtnRef}
                        onClick={onFinish}
                        aria-keyshortcuts="Enter Escape"
                        className="flex-1 py-3 px-4 rounded-xl bg-primary hover:opacity-90 text-white font-bold shadow transition-colors flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                    >
                        <i className="fas fa-check" /> Terminer <KbdHint>Entrée</KbdHint>
                    </button>
                </div>
            </div>
        </div>
    );
};
