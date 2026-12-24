import React, { useEffect, useState } from 'react';
import { useLocalStorage } from '../../hooks/useLocalStorage';

export type ShortcutsScreen = 'home' | 'settings' | 'exercise' | 'recap';

const SHORTCUTS_BY_SCREEN: Record<ShortcutsScreen, { key: string; label: string }[]> = {
    home: [
        { key: 'D', label: 'Défis aléatoires' },
        { key: 'O', label: 'Dialogue (Roleplay)' },
        { key: 'C', label: "S'entraîner sur mes contenus" },
        { key: 'A', label: 'Activer / désactiver lecture auto' },
        { key: '?', label: 'Afficher cette aide' },
    ],
    settings: [
        { key: 'Entrée', label: 'Générer' },
        { key: 'Échap', label: 'Fermer / Retour' },
        { key: '?', label: 'Afficher cette aide' },
    ],
    exercise: [
        { key: 'Espace', label: 'Micro (démarrer / arrêter)' },
        { key: 'L', label: 'Lire la phrase modèle' },
        { key: 'Entrée / →', label: 'Suivant / Continuer' },
        { key: 'R', label: 'Réessayer (après résultat)' },
        { key: 'P', label: 'Passer / Pause décompte' },
        { key: 'Échap', label: 'Quitter' },
    ],
    recap: [
        { key: 'R', label: 'Répéter les plus faibles' },
        { key: 'N', label: 'Recommencer tout' },
        { key: 'Entrée / Échap', label: 'Terminer' },
    ],
};

export interface ShortcutsHelpProps {
    screen: ShortcutsScreen;
    isOpenExternal?: boolean;
    onToggleExternal?: () => void;
    onCloseExternal?: () => void;
}

/**
 * Bouton discret + bulle d'aide des raccourcis clavier par écran (D10).
 * S'ouvre une seule fois à la première visite sur desktop (masqué sur écran tactile).
 */
export const ShortcutsHelp: React.FC<ShortcutsHelpProps> = ({
    screen,
    isOpenExternal,
    onToggleExternal,
    onCloseExternal,
}) => {
    const [seen, setSeen] = useLocalStorage<boolean>('pronunciation_shortcuts_seen', false);
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
        if (!isTouch && !seen) {
            if (onToggleExternal) {
                if (!isOpenExternal) onToggleExternal();
            } else {
                setIsOpen(true);
            }
            setSeen(true);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const visible = isOpenExternal ?? isOpen;
    const close = () => {
        setIsOpen(false);
        onCloseExternal?.();
    };
    const toggle = () => {
        if (onToggleExternal) onToggleExternal();
        else if (visible) close();
        else setIsOpen(true);
    };

    const items = SHORTCUTS_BY_SCREEN[screen];

    return (
        <div className="relative inline-block [@media(pointer:coarse)]:hidden">
            <button
                type="button"
                onClick={toggle}
                aria-label="Raccourcis clavier"
                aria-expanded={visible}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-600 dark:text-gray-300 hover:border-primary hover:text-primary transition-colors flex items-center gap-1.5"
            >
                <span aria-hidden="true">⌨️</span>
                <span>Raccourcis</span>
            </button>

            {visible && (
                <div
                    role="dialog"
                    aria-label="Aide des raccourcis clavier"
                    className="absolute right-0 mt-2 w-64 z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl p-3 text-left space-y-2 animate-fade-in-up"
                >
                    <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-1.5">
                        <span className="text-xs font-bold text-gray-700 dark:text-gray-200">
                            Raccourcis clavier
                        </span>
                        <button
                            type="button"
                            onClick={close}
                            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs"
                            aria-label="Fermer l'aide"
                        >
                            <i className="fas fa-times" />
                        </button>
                    </div>
                    <ul className="space-y-1.5">
                        {items.map((it) => (
                            <li key={it.key} className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-gray-600 dark:text-gray-300">{it.label}</span>
                                <kbd className="shrink-0 px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 font-mono text-[10px] font-bold text-gray-700 dark:text-gray-200">
                                    {it.key}
                                </kbd>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export const KbdHint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <kbd className="[@media(pointer:coarse)]:hidden ml-1.5 px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/15 text-[10px] font-mono font-semibold opacity-85">
        {children}
    </kbd>
);
