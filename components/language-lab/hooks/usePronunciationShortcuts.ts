import { useEffect, useRef } from 'react';

export interface UsePronunciationShortcutsOptions {
    enabled: boolean;
    bindings: Record<string, (e: KeyboardEvent) => void>;
}

function isEditableElement(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    if (target.isContentEditable) return true;
    return false;
}

/**
 * Raccourcis clavier globaux pour le Coach de prononciation (D7–D9).
 * - Ignore Ctrl / Cmd / Alt.
 * - Ignore les saisies dans input / textarea / select / contenteditable.
 * - Insensible à la casse pour les lettres (compatible QWERTY et AZERTY).
 * - Appelle preventDefault() sur les touches traitées pour éviter les doublons
 *   avec les boutons focalisés (Espace / Entrée).
 */
export function usePronunciationShortcuts({ enabled, bindings }: UsePronunciationShortcutsOptions) {
    const bindingsRef = useRef(bindings);
    bindingsRef.current = bindings;

    useEffect(() => {
        if (!enabled || typeof window === 'undefined') return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (isEditableElement(e.target)) return;

            const rawKey = e.key;
            const normalizedKey = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;
            const handler = bindingsRef.current[normalizedKey] ?? bindingsRef.current[rawKey];

            if (handler) {
                e.preventDefault();
                handler(e);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [enabled]);
}
