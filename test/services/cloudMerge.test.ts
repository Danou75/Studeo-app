import { describe, it, expect } from 'vitest';
import { mergeByIdAndTimestamp } from '../../services/syncService';

interface Item {
    id: string;
    name: string;
    updatedAt: string;
}

describe('mergeByIdAndTimestamp (syncService / R7)', () => {
    const getTs = (i: Item) => new Date(i.updatedAt).getTime();

    it('conserve le local intact si le cloud est vide ou null (garde R7)', () => {
        const local: Item[] = [{ id: '1', name: 'Local', updatedAt: '2026-12-22T10:00:00Z' }];
        expect(mergeByIdAndTimestamp(local, [], getTs)).toEqual(local);
        expect(mergeByIdAndTimestamp(local, null, getTs)).toEqual(local);
    });

    it('fusionne par id en conservant la version la plus récente', () => {
        const local: Item[] = [
            { id: '1', name: 'Local Newer', updatedAt: '2026-12-22T12:00:00Z' },
            { id: '2', name: 'Local Older', updatedAt: '2026-12-22T09:00:00Z' },
        ];
        const cloud: Item[] = [
            { id: '1', name: 'Cloud Older', updatedAt: '2026-12-22T10:00:00Z' },
            { id: '2', name: 'Cloud Newer', updatedAt: '2026-12-22T11:00:00Z' },
            { id: '3', name: 'Cloud Only', updatedAt: '2026-12-22T08:00:00Z' },
        ];

        const merged = mergeByIdAndTimestamp(local, cloud, getTs);
        expect(merged).toHaveLength(3);
        expect(merged.find(i => i.id === '1')?.name).toBe('Local Newer');
        expect(merged.find(i => i.id === '2')?.name).toBe('Cloud Newer');
        expect(merged.find(i => i.id === '3')?.name).toBe('Cloud Only');
    });
});
