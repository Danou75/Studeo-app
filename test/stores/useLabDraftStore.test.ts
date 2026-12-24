import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLabDraftStore, draftKey, generationTokenKey } from '../../stores/useLabDraftStore';
import { useDraftState } from '../../hooks/useDraftState';

describe('useLabDraftStore', () => {
    it('sépare les brouillons par langue et par zone', () => {
        const store = useLabDraftStore.getState();
        store.setDraft(draftKey('coach', 'en-US', 'theme'), 'Travel');
        store.setDraft(draftKey('coach', 'it-IT', 'theme'), 'Cucina');
        store.setDraft(draftKey('vocab', 'en-US', 'theme'), 'Weather');

        expect(store.getDraft<string>(draftKey('coach', 'en-US', 'theme'))).toEqual({
            found: true,
            value: 'Travel',
        });
        expect(store.getDraft<string>(draftKey('coach', 'it-IT', 'theme'))).toEqual({
            found: true,
            value: 'Cucina',
        });
        expect(store.getDraft<string>(draftKey('vocab', 'en-US', 'theme'))).toEqual({
            found: true,
            value: 'Weather',
        });
    });

    it('distingue une valeur absente d’une chaîne vide ou null (R6)', () => {
        const store = useLabDraftStore.getState();
        const key = draftKey('vocab', 'fr-FR', 'customTheme');

        expect(store.getDraft<string>(key)).toEqual({ found: false });

        store.setDraft(key, '');
        expect(store.getDraft<string>(key)).toEqual({ found: true, value: '' });

        store.setDraft(draftKey('etude', 'fr-FR', 'audioBlob'), null);
        expect(store.getDraft<Blob | null>(draftKey('etude', 'fr-FR', 'audioBlob'))).toEqual({
            found: true,
            value: null,
        });
    });

    it('réinitialise uniquement la zone/langue ciblée et invalide les générations en cours', () => {
        const store = useLabDraftStore.getState();
        const enToken = generationTokenKey('coach', 'en-US');
        const itToken = generationTokenKey('coach', 'it-IT');

        const enGen = store.beginGeneration(enToken);
        const itGen = store.beginGeneration(itToken);

        store.setDraft(draftKey('coach', 'en-US', 'theme'), 'Airport');
        store.setDraft(draftKey('coach', 'it-IT', 'theme'), 'Ristorante');

        store.resetZone('coach', 'en-US');

        expect(store.getDraft(draftKey('coach', 'en-US', 'theme'))).toEqual({ found: false });
        expect(store.getDraft(draftKey('coach', 'it-IT', 'theme'))).toEqual({
            found: true,
            value: 'Ristorante',
        });
        expect(store.isGenerationCurrent(enToken, enGen)).toBe(false);
        expect(store.isGenerationCurrent(itToken, itGen)).toBe(true);
    });

    it('efface tous les brouillons et invalide toutes les générations lors de resetAll (D14)', () => {
        const store = useLabDraftStore.getState();
        const token = generationTokenKey('vocab', 'en-US');
        const gen = store.beginGeneration(token);

        store.setDraft('lab:global:mode', 'vocabulary');
        store.setDraft(draftKey('vocab', 'en-US', 'customTheme'), 'Music');

        store.resetAll();

        expect(store.getDraft('lab:global:mode')).toEqual({ found: false });
        expect(store.getDraft(draftKey('vocab', 'en-US', 'customTheme'))).toEqual({ found: false });
        expect(store.isGenerationCurrent(token, gen)).toBe(false);
    });

    it('ignore un résultat de génération tardif après une nouvelle génération ou un reset', () => {
        const store = useLabDraftStore.getState();
        const token = generationTokenKey('shadowing', 'it-IT');

        const firstGen = store.beginGeneration(token);
        const secondGen = store.beginGeneration(token);

        expect(store.isGenerationCurrent(token, firstGen)).toBe(false);
        expect(store.isGenerationCurrent(token, secondGen)).toBe(true);
    });
});

describe('useDraftState', () => {
    it('conserve la valeur entre démontage et remontage, y compris une chaîne vidée volontairement', () => {
        const key = draftKey('vocab', 'it-IT', 'customTheme');
        const { result, unmount } = renderHook(() => useDraftState(key, 'Valeur initiale'));

        expect(result.current[0]).toBe('Valeur initiale');

        act(() => {
            result.current[1]('La cucina');
        });
        unmount();

        const second = renderHook(() => useDraftState(key, 'Valeur initiale'));
        expect(second.result.current[0]).toBe('La cucina');

        // Vidage volontaire : doit rester vide au remontage suivant
        act(() => {
            second.result.current[1]('');
        });
        second.unmount();

        const third = renderHook(() => useDraftState(key, 'Valeur initiale'));
        expect(third.result.current[0]).toBe('');
    });

    it('bascule proprement quand la clé change (changement de langue)', () => {
        const { result, rerender } = renderHook(
            ({ lang }) => useDraftState(draftKey('etude', lang, 'script'), ''),
            { initialProps: { lang: 'en-US' } },
        );

        act(() => {
            result.current[1]('Hello world');
        });
        expect(result.current[0]).toBe('Hello world');

        rerender({ lang: 'it-IT' });
        expect(result.current[0]).toBe('');

        act(() => {
            result.current[1]('Ciao mondo');
        });

        rerender({ lang: 'en-US' });
        expect(result.current[0]).toBe('Hello world');

        rerender({ lang: 'it-IT' });
        expect(result.current[0]).toBe('Ciao mondo');
    });
});
