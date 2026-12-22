import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useStudyContentStore } from '../../stores/useStudyContentStore';
import type { SavedSourceContent, SavedShadowingSession } from '../../types';

const memoryIdb = new Map<string, string>();
vi.mock('idb-keyval', () => ({
    get: vi.fn(async (key: string) => memoryIdb.get(key)),
    set: vi.fn(async (key: string, val: string) => {
        memoryIdb.set(key, val);
    }),
    del: vi.fn(async (key: string) => {
        memoryIdb.delete(key);
    }),
}));

describe('useStudyContentStore — persistance & réhydratation (G2)', () => {
    beforeEach(() => {
        memoryIdb.clear();
        useStudyContentStore.setState({
            savedSourceContents: [],
            savedShadowingSessions: [],
            _hasHydrated: false,
        });
    });

    it('persiste et réhydrate savedSourceContents et savedShadowingSessions', async () => {
        const src: SavedSourceContent = {
            id: 'src-1',
            name: 'Mon cours',
            kind: 'md',
            text: 'Bonjour le monde',
            charCount: 16,
            origin: 'pronunciation',
            savedAt: '2026-12-22T10:00:00.000Z',
        };
        const shadow: SavedShadowingSession = {
            id: 'sh-1',
            theme: 'Au café',
            targetLanguage: 'en',
            level: 'débutant',
            phrases: [{ text: 'One coffee please', translation: 'Un café svp', priority: false }],
            phraseCount: 1,
            savedAt: '2026-12-22T10:00:00.000Z',
        };

        useStudyContentStore.getState().setSavedSourceContents([src]);
        useStudyContentStore.getState().setSavedShadowingSessions([shadow]);

        // Attendre l'écriture asynchrone dans idb-keyval
        await new Promise((r) => setTimeout(r, 0));
        const rawPersisted = memoryIdb.get('studeo-study-content-storage');
        expect(rawPersisted).toBeDefined();
        expect(rawPersisted).toContain('Mon cours');
        expect(rawPersisted).toContain('Au café');

        // Réinitialiser l'état mémoire sans écraser idb-keyval, puis réhydrater
        useStudyContentStore.setState({
            savedSourceContents: [],
            savedShadowingSessions: [],
            _hasHydrated: false,
        });
        await new Promise((r) => setTimeout(r, 0));
        memoryIdb.set('studeo-study-content-storage', rawPersisted!);

        await useStudyContentStore.persist.rehydrate();

        const state = useStudyContentStore.getState();
        expect(state._hasHydrated).toBe(true);
        expect(state.savedSourceContents).toHaveLength(1);
        expect(state.savedSourceContents[0].name).toBe('Mon cours');
        expect(state.savedShadowingSessions).toHaveLength(1);
        expect(state.savedShadowingSessions[0].theme).toBe('Au café');
    });
});
