import React from 'react';
import { PronunciationChallenge, getTurnRole } from './pronunciationUtils';

export interface DialogueHistoryProps {
    challenges: PronunciationChallenge[];
    currentIndex: number;
    userSpeaker: 'A' | 'B';
}

/**
 * Historique compact des 3 dernières répliques (D13 / D-V10).
 * A = bleu + icône user + gauche ; B = rouge + icône comment-dots + droite.
 */
export const DialogueHistory: React.FC<DialogueHistoryProps> = ({
    challenges,
    currentIndex,
    userSpeaker,
}) => {
    const start = Math.max(0, currentIndex - 3);
    const items = challenges.slice(start, currentIndex);

    if (items.length === 0) return null;

    return (
        <div className="w-full space-y-1.5 px-1" aria-label="Historique récent du dialogue">
            {items.map((item, idx) => {
                const absIndex = start + idx;
                const speaker = item.speaker ?? (absIndex % 2 === 0 ? 'A' : 'B');
                const role = getTurnRole(item, userSpeaker);
                const isA = speaker === 'A';
                const label = role === 'user' ? `${speaker} — Vous` : `${speaker} — Interlocuteur`;

                return (
                    <div
                        key={`${absIndex}-${item.text.slice(0, 16)}`}
                        className={`flex ${isA ? 'justify-start' : 'justify-end'}`}
                    >
                        <div
                            className={`max-w-[85%] px-3 py-1.5 rounded-2xl text-xs border ${
                                isA
                                    ? 'bg-blue-50/80 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/50 text-blue-900 dark:text-blue-200 rounded-bl-sm'
                                    : 'bg-red-50/80 dark:bg-red-900/20 border-red-200 dark:border-red-800/50 text-red-900 dark:text-red-200 rounded-br-sm'
                            }`}
                        >
                            <span className="font-bold mr-1.5 inline-flex items-center gap-1 opacity-80">
                                <i className={`fas ${isA ? 'fa-user' : 'fa-comment-dots'} text-[10px]`} />
                                {label} :
                            </span>
                            <span>{item.text}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
