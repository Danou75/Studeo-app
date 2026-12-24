import { create } from 'zustand';

export type DraftZone = 'lab' | 'etude' | 'coach' | 'shadowing' | 'vocab';

export type DraftLookup<T> = { found: true; value: T } | { found: false };

export function draftKey(zone: DraftZone, lang: string, field: string): string {
    return `${zone}:${lang}:${field}`;
}

export function generationTokenKey(zone: DraftZone, lang?: string): string {
    return lang ? `${zone}:${lang}` : zone;
}

interface LabDraftState {
    /** Brouillons stockés uniquement en mémoire (jamais persistés sur disque). */
    drafts: Record<string, unknown>;
    /** Numéro de génération courant par zone/langue, incrémenté à chaque réinitialisation. */
    generations: Record<string, number>;

    getDraft: <T>(key: string) => DraftLookup<T>;
    setDraft: <T>(
        key: string,
        value: T | ((prev: T) => T),
        fallbackInitial?: T | (() => T),
    ) => void;
    removeDraft: (key: string) => void;
    resetZone: (zone: DraftZone, lang?: string) => void;
    resetAll: () => void;

    beginGeneration: (tokenKey: string) => number;
    bumpGeneration: (tokenKey: string) => void;
    isGenerationCurrent: (tokenKey: string, id: number) => boolean;
}

const hasOwn = Object.prototype.hasOwnProperty;

function resolveFallback<T>(fallback?: T | (() => T)): T {
    return typeof fallback === 'function' ? (fallback as () => T)() : (fallback as T);
}

export const useLabDraftStore = create<LabDraftState>()((set, get) => ({
    drafts: {},
    generations: {},

    getDraft: <T>(key: string): DraftLookup<T> => {
        const { drafts } = get();
        if (hasOwn.call(drafts, key)) {
            return { found: true, value: drafts[key] as T };
        }
        return { found: false };
    },

    setDraft: <T>(
        key: string,
        value: T | ((prev: T) => T),
        fallbackInitial?: T | (() => T),
    ) => {
        set((state) => {
            const prevValue = hasOwn.call(state.drafts, key)
                ? (state.drafts[key] as T)
                : resolveFallback(fallbackInitial);
            const nextValue =
                typeof value === 'function'
                    ? (value as (prev: T) => T)(prevValue)
                    : value;
            return {
                drafts: {
                    ...state.drafts,
                    [key]: nextValue,
                },
            };
        });
    },

    removeDraft: (key: string) => {
        set((state) => {
            if (!hasOwn.call(state.drafts, key)) return state;
            const next = { ...state.drafts };
            delete next[key];
            return { drafts: next };
        });
    },

    resetZone: (zone: DraftZone, lang?: string) => {
        const prefix = lang ? `${zone}:${lang}:` : `${zone}:`;
        const genPrefix = lang ? `${zone}:${lang}` : zone;
        set((state) => {
            const nextDrafts: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(state.drafts)) {
                if (!k.startsWith(prefix)) {
                    nextDrafts[k] = v;
                }
            }
            const nextGenerations: Record<string, number> = { ...state.generations };
            nextGenerations[genPrefix] = (nextGenerations[genPrefix] ?? 0) + 1;
            if (!lang) {
                for (const key of Object.keys(nextGenerations)) {
                    if (key.startsWith(`${zone}:`)) {
                        nextGenerations[key] = (nextGenerations[key] ?? 0) + 1;
                    }
                }
            }
            return { drafts: nextDrafts, generations: nextGenerations };
        });
    },

    resetAll: () => {
        set((state) => {
            const nextGenerations: Record<string, number> = {};
            for (const [k, v] of Object.entries(state.generations)) {
                nextGenerations[k] = v + 1;
            }
            return { drafts: {}, generations: nextGenerations };
        });
    },

    beginGeneration: (tokenKey: string) => {
        let nextId = 1;
        set((state) => {
            nextId = (state.generations[tokenKey] ?? 0) + 1;
            return {
                generations: {
                    ...state.generations,
                    [tokenKey]: nextId,
                },
            };
        });
        return nextId;
    },

    bumpGeneration: (tokenKey: string) => {
        set((state) => ({
            generations: {
                ...state.generations,
                [tokenKey]: (state.generations[tokenKey] ?? 0) + 1,
            },
        }));
    },

    isGenerationCurrent: (tokenKey: string, id: number) => {
        return (get().generations[tokenKey] ?? 0) === id;
    },
}));
