import React from 'react';
import { PlaylistItem, SequentialAudioPlayer } from './hooks/useSequentialAudioPlayer';

export const MIN_ITEMS_FOR_PLAY_ALL = 2;

export interface RecordingsPlayAllButtonProps {
    listId: string;
    items: PlaylistItem[];
    player: SequentialAudioPlayer;
    /** Classes Tailwind de dégradé (ex. `from-primary to-indigo-500`) */
    accent?: string;
}

export const RecordingsPlayAllButton: React.FC<RecordingsPlayAllButtonProps> = ({
    listId,
    items,
    player,
    accent = 'from-primary to-indigo-500',
}) => {
    if (items.length < MIN_ITEMS_FOR_PLAY_ALL) {
        return null;
    }

    const isActiveList = player.activeListId === listId && player.status !== 'idle';
    const isPlaying = isActiveList && player.status === 'playing';
    const isPaused = isActiveList && player.status === 'paused';

    const icon = isPlaying ? 'pause' : 'play';
    const label = isPlaying
        ? `Pause · ${player.position}/${player.total}`
        : isPaused
            ? `Reprendre · ${player.position}/${player.total}`
            : `Tout écouter (${items.length})`;

    const ariaLabel = isPlaying
        ? `Mettre en pause la lecture (${player.position} sur ${player.total})`
        : isPaused
            ? `Reprendre la lecture (${player.position} sur ${player.total})`
            : `Tout écouter (${items.length} enregistrements)`;

    return (
        <div className="inline-flex items-center gap-1.5">
            <button
                type="button"
                onClick={() => player.toggle(listId, items)}
                aria-label={ariaLabel}
                aria-pressed={isActiveList}
                className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-sm bg-gradient-to-r ${accent} hover:opacity-95 active:scale-[0.98] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900`}
            >
                <i className={`fas fa-${icon} text-[11px]`} aria-hidden="true" />
                <span aria-live="polite">{label}</span>
            </button>
            {isActiveList && (
                <button
                    type="button"
                    onClick={player.stop}
                    aria-label="Arrêter la lecture"
                    title="Arrêter"
                    className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-200 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/30 dark:hover:text-red-400 border border-gray-200 dark:border-gray-600 active:scale-[0.97] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
                >
                    <i className="fas fa-stop text-[11px]" aria-hidden="true" />
                </button>
            )}
        </div>
    );
};
