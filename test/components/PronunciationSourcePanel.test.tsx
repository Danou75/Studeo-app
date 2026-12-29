import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PronunciationSourcePanel } from '../../components/language-lab/PronunciationSourcePanel';
import { useLabDraftStore } from '../../stores/useLabDraftStore';
import type { UsePronunciationSourceReturn } from '../../components/language-lab/hooks/usePronunciationSource';
import type { UserFacingError } from '../../services/aiErrorMessages';

const makeSource = (overrides: Partial<UsePronunciationSourceReturn> = {}): UsePronunciationSourceReturn => ({
    activeLang: 'en-US',
    tab: 'file',
    setTab: vi.fn(),
    file: null,
    transcript: '',
    setTranscript: vi.fn(),
    json: null,
    importError: null,
    clearImportError: vi.fn(),
    payload: null,
    isNative: false,
    charCount: 0,
    truncated: false,
    openFilePicker: vi.fn(),
    removeSource: vi.fn(),
    loadSavedSource: vi.fn(),
    clearAll: vi.fn(),
    ...overrides,
});

const renderPanel = (
    source: UsePronunciationSourceReturn,
    onAction = vi.fn(),
    isGenerating = false,
) => render(
    <PronunciationSourcePanel source={source} onAction={onAction} isGenerating={isGenerating} />,
);

describe('PronunciationSourcePanel (C8/D3)', () => {
    beforeEach(() => {
        useLabDraftStore.getState().resetAll();
    });

    it('affiche les trois onglets Fichier .md / Transcript / JSON', () => {
        renderPanel(makeSource());

        expect(screen.getByRole('button', { name: /Fichier \.md/ })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Transcript/ })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /JSON/ })).toBeInTheDocument();
    });

    it('onglet fichier vide : ouvre le sélecteur au clic', () => {
        const openFilePicker = vi.fn();
        renderPanel(makeSource({ openFilePicker }));

        const btn = screen.getByRole('button', { name: /Choisir un fichier \.md ou \.txt/ });
        fireEvent.click(btn);
        expect(openFilePicker).toHaveBeenCalledWith('file');
    });

    it('onglet fichier chargé : nom, aperçu et bouton Retirer', () => {
        const removeSource = vi.fn();
        renderPanel(makeSource({
            file: { name: 'Mon document', text: 'Contenu complet', preview: 'Contenu complet' },
            removeSource,
        }));

        expect(screen.getByText('Mon document')).toBeInTheDocument();
        expect(screen.getByText('Contenu complet')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Retirer' }));
        expect(removeSource).toHaveBeenCalledWith('file');
    });

    it('onglet Transcript : zone de collage, compteur et setTranscript', () => {
        const setTranscript = vi.fn();
        renderPanel(makeSource({ tab: 'transcript', transcript: 'abc', charCount: 3, setTranscript }));

        const textarea = screen.getByRole('textbox');
        expect(textarea).toHaveValue('abc');
        expect(screen.getByText('3 caractères')).toBeInTheDocument();

        fireEvent.change(textarea, { target: { value: 'nouveau texte' } });
        expect(setTranscript).toHaveBeenCalledWith('nouveau texte');
    });

    it('onglet JSON chargé : badge de type, aperçu et « Changer de fichier »', () => {
        const removeSource = vi.fn();
        renderPanel(makeSource({
            tab: 'json',
            json: {
                name: 'coach.json',
                data: { content: [{ text: 'Bonjour' }] },
                kind: 'coach-native',
                preview: ['Bonjour', 'Hello'],
            },
            removeSource,
        }));

        expect(screen.getByText('✅ Format natif coach')).toBeInTheDocument();
        expect(screen.getByText('Bonjour, Hello')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Changer de fichier' }));
        expect(removeSource).toHaveBeenCalledWith('json');
    });

    it('source native : un seul bouton « Charger directement — pas d\'IA nécessaire »', () => {
        const onAction = vi.fn();
        const payload = { kind: 'coach-native' as const, label: 'coach.json', text: '', truncated: false };
        renderPanel(makeSource({ tab: 'json', payload, isNative: true }), onAction);

        expect(screen.queryByRole('button', { name: /Générer 10 défis/ })).toBeNull();
        const btn = screen.getByRole('button', { name: /Charger directement/ });
        fireEvent.click(btn);
        expect(onAction).toHaveBeenCalledWith('native', payload);
    });

    it('source non native : « Générer 10 défis » et « Utiliser les phrases telles quelles »', () => {
        const onAction = vi.fn();
        const payload = {
            kind: 'md' as const,
            label: 'Mon fichier',
            text: 'Contenu du fichier assez long.',
            truncated: false,
        };
        renderPanel(makeSource({ payload, isNative: false }), onAction);

        fireEvent.click(screen.getByRole('button', { name: /Générer 10 défis depuis ce contenu/ }));
        expect(onAction).toHaveBeenCalledWith('ai', payload);

        fireEvent.click(screen.getByRole('button', { name: /Utiliser les phrases telles quelles/ }));
        expect(onAction).toHaveBeenCalledWith('as-is', payload);
    });

    it('affiche l\'avertissement de troncature quand payload.truncated', () => {
        const payload = {
            kind: 'md' as const,
            label: 'long.md',
            text: 'x'.repeat(5000),
            truncated: true,
        };
        renderPanel(makeSource({ payload }));

        expect(screen.getByText(/Seuls les 5 000 premiers caractères seront analysés par l'IA/)).toBeInTheDocument();
    });

    it('branche importError sur CoachErrorBanner (role=alert) et consomme clearImportError', () => {
        const importError: UserFacingError = {
            code: 'FILE_EMPTY',
            title: 'Fichier vide',
            reason: '« vide.md » ne contient aucun texte.',
            advice: 'Choisissez un autre fichier.',
            actions: [],
        };
        const clearImportError = vi.fn();
        renderPanel(makeSource({ importError, clearImportError }));

        expect(screen.getByRole('alert')).toHaveTextContent('Fichier vide');
        fireEvent.click(screen.getByRole('button', { name: "Fermer le message d'erreur" }));
        expect(clearImportError).toHaveBeenCalledTimes(1);
    });

    it('désactive les actions quand isGenerating est vrai', () => {
        const payload = { kind: 'md' as const, label: 'x', text: 'Contenu assez long.', truncated: false };
        renderPanel(makeSource({ payload }), vi.fn(), true);

        expect(screen.getByRole('button', { name: /Générer 10 défis/ })).toBeDisabled();
        expect(screen.getByRole('button', { name: /Utiliser les phrases telles quelles/ })).toBeDisabled();
    });

    it('« Tout retirer » appelle clearAll', () => {
        const clearAll = vi.fn();
        renderPanel(makeSource({ clearAll }));

        fireEvent.click(screen.getByRole('button', { name: 'Tout retirer' }));
        expect(clearAll).toHaveBeenCalledTimes(1);
    });

    it('permet de supprimer, ajouter, éditer en texte brut et réinitialiser les phrases avant lancement', () => {
        const onAction = vi.fn();
        const payload = {
            kind: 'md' as const,
            label: 'notes.md',
            text: 'First sentence.\nSecond sentence.',
            rawText: 'First sentence.\nSecond sentence.',
            truncated: false,
        };
        renderPanel(makeSource({ tab: 'file', payload }), onAction);

        expect(screen.getByText('First sentence.')).toBeInTheDocument();
        expect(screen.getByText('Second sentence.')).toBeInTheDocument();

        // Supprimer la première phrase
        fireEvent.click(screen.getByRole('button', { name: 'Supprimer la phrase 1' }));
        expect(screen.queryByText('First sentence.')).not.toBeInTheDocument();

        // Ajouter une nouvelle phrase
        fireEvent.change(screen.getByLabelText('Nouvelle phrase'), {
            target: { value: 'Third sentence.' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
        expect(screen.getByText('Third sentence.')).toBeInTheDocument();

        // Lancer "Utiliser les phrases telles quelles" -> envoie les phrases éditées
        fireEvent.click(screen.getByRole('button', { name: /Utiliser les phrases telles quelles/ }));
        expect(onAction).toHaveBeenCalledTimes(1);
        expect(onAction.mock.calls[0][0]).toBe('as-is');
        expect(onAction.mock.calls[0][1].editedItems.map((i: any) => i.text)).toEqual([
            'Second sentence.',
            'Third sentence.',
        ]);

        // Éditer en texte brut puis réinitialiser
        fireEvent.click(screen.getByRole('button', { name: /Éditer le texte/i }));
        fireEvent.change(screen.getByLabelText('Contenu éditable du fichier'), {
            target: { value: 'Custom line.' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
        expect(screen.getByText('Custom line.')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
        expect(screen.getByText('First sentence.')).toBeInTheDocument();
    });
});
