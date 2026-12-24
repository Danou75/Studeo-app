import React from 'react';
import { KbdHint } from './ShortcutsHelp';

export interface AutoAdvanceBarProps {
    remainingMs: number;
    totalMs: number;
    onPause: () => void;
}

/**
 * Barre de compte à rebours avant passage automatique à la phrase suivante (D1, D2, D6).
 * Respecte `prefers-reduced-motion` (affiche le décompte textuel sans animation fluide).
 */
export const AutoAdvanceBar: React.FC<AutoAdvanceBarProps> = ({
    remainingMs,
    totalMs,
    onPause,
}) => {
    const seconds = Math.max(1, Math.ceil(remainingMs / 1000));
    const percent = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));

    return (
        <div
            className="w-full mb-4 px-3 py-2 rounded-xl bg-primary/5 dark:bg-primary/10 border border-primary/20 space-y-1.5"
            aria-live="polite"
        >
            <div className="flex items-center justify-between text-xs font-medium text-gray-600 dark:text-gray-300">
                <span>
                    <i className="fas fa-forward text-primary mr-1.5" />
                    Phrase suivante dans <strong>{seconds} s</strong>…
                </span>
                <button
                    type="button"
                    onClick={onPause}
                    aria-keyshortcuts="p"
                    className="px-2 py-0.5 rounded-md bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-primary text-gray-700 dark:text-gray-200 font-bold flex items-center gap-1 transition-colors focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <i className="fas fa-pause text-[10px]" /> Pause <KbdHint>P</KbdHint>
                </button>
            </div>
            <div className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden motion-reduce:hidden">
                <div
                    className="h-full bg-primary transition-[width] duration-100 ease-linear"
                    style={{ width: `${percent}%` }}
                />
            </div>
        </div>
    );
};
