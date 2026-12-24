import '@testing-library/jest-dom';
import { afterEach, vi } from 'vitest';
import { useLabDraftStore } from '../stores/useLabDraftStore';

afterEach(() => {
    useLabDraftStore.getState().resetAll();
});

// Mock idb-keyval : jsdom n'implémente pas IndexedDB. Sans ce mock, les stores
// Zustand persistés (flashcards, gamification, quiz, study content) produisent
// des unhandled rejections « indexedDB is not defined » à chaque écriture.
vi.mock('idb-keyval', () => ({
    get: vi.fn(async () => undefined),
    set: vi.fn(async () => undefined),
    del: vi.fn(async () => undefined),
    clear: vi.fn(async () => undefined),
}));

// Mock localStorage for tests
class LocalStorageMock {
    private store: Record<string, string> = {};

    clear() {
        this.store = {};
    }

    getItem(key: string) {
        return this.store[key] || null;
    }

    setItem(key: string, value: string) {
        this.store[key] = value.toString();
    }

    removeItem(key: string) {
        delete this.store[key];
    }

    get length() {
        return Object.keys(this.store).length;
    }

    key(index: number) {
        const keys = Object.keys(this.store);
        return keys[index] || null;
    }
}

global.localStorage = new LocalStorageMock() as Storage;
