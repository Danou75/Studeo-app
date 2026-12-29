import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { mockExecuteAIRequest } = vi.hoisted(() => ({
    mockExecuteAIRequest: vi.fn(),
}));

vi.mock('../../services/conversationService', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/conversationService')>();
    return {
        ...actual,
        executeAIRequest: mockExecuteAIRequest,
    };
});

import { ShadowingVisualSetup } from '../../components/language-lab/ShadowingVisualSetup';
import { useLabDraftStore } from '../../stores/useLabDraftStore';

const mockVoice = {
    name: 'Alice (Italian)',
    lang: 'it-IT',
    localService: true,
    default: true,
    voiceURI: 'Alice',
} as SpeechSynthesisVoice;

const baseConfig = {
    provider: 'gemini',
    geminiApiKey: 'AIzaFakeKeyForTests1234567890',
    geminiModel: 'gemini-pro',
};

describe('ShadowingVisualSetup — écran simplifié sans onglets de source', () => {
    beforeEach(() => {
        localStorage.clear();
        useLabDraftStore.getState().resetAll();
        mockExecuteAIRequest.mockReset();
    });

    it('affiche le résumé de la source, le bouton retour et les 3 choix de débit sans onglets ni sauvegarde', () => {
        const onBack = vi.fn();
        const onLaunch = vi.fn();

        render(
            <ShadowingVisualSetup
                source={{
                    type: 'transcript',
                    rawText: '[00:05] Buongiorno!\n[00:10] Come stai?',
                    label: 'Transcript',
                }}
                activeLang="it"
                targetLangName="italien"
                level="intermédiaire"
                duration={10}
                config={baseConfig}
                availableVoices={[mockVoice]}
                selectedVoice={mockVoice}
                onSelectVoice={vi.fn()}
                onBack={onBack}
                onLaunch={onLaunch}
            />,
        );

        expect(screen.getByText('← Changer de source')).toBeInTheDocument();
        expect(screen.getByText('Transcript')).toBeInTheDocument();
        expect(screen.queryByText('Sauvegarder cette source')).not.toBeInTheDocument();
        expect(screen.queryByRole('slider')).not.toBeInTheDocument();

        // 3 débits : Lent / Normal / Rapide (défaut Normal = 0.85)
        const lentBtn = screen.getByRole('button', { name: 'Lent' });
        fireEvent.click(lentBtn);
        fireEvent.click(screen.getByRole('button', { name: /Démarrer/i }));

        expect(onLaunch).toHaveBeenCalledTimes(1);
        expect(onLaunch.mock.calls[0][0].rate).toBe(0.7);
        expect(onLaunch.mock.calls[0][0].phrases).toHaveLength(2);

        fireEvent.click(screen.getByText('← Changer de source'));
        expect(onBack).toHaveBeenCalledTimes(1);
    });

    it('génère les phrases par IA pour un thème, gère erreur + Réessayer, puis affiche l’aperçu', async () => {
        mockExecuteAIRequest.mockRejectedValueOnce(new Error('Network fail'));
        mockExecuteAIRequest.mockResolvedValueOnce(
            JSON.stringify({
                phrases: [
                    { text: 'Vorrei un caffè.', translation: 'Je voudrais un café.', priority: true },
                ],
            }),
        );

        render(
            <ShadowingVisualSetup
                source={{
                    type: 'theme',
                    rawText: 'Au café',
                    label: 'Au café',
                }}
                activeLang="it"
                targetLangName="italien"
                level="débutant"
                duration={10}
                config={baseConfig}
                availableVoices={[mockVoice]}
                selectedVoice={mockVoice}
                onSelectVoice={vi.fn()}
                onBack={vi.fn()}
                onLaunch={vi.fn()}
            />,
        );

        // État d'erreur puis Réessayer
        await waitFor(() => {
            expect(screen.getByText(/Impossible de générer les phrases/i)).toBeInTheDocument();
        });
        fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

        await waitFor(() => {
            expect(screen.getByText('Vorrei un caffè.')).toBeInTheDocument();
        });
    });

    it('permet d’inverser une saisie multiligne entre Liste et Thème (D4)', async () => {
        mockExecuteAIRequest.mockResolvedValueOnce(
            JSON.stringify({
                phrases: [{ text: 'Phrase générée par IA.', translation: 'Traduction', priority: true }],
            }),
        );

        render(
            <ShadowingVisualSetup
                source={{
                    type: 'list',
                    rawText: 'Ciao\nBuongiorno',
                    label: 'Liste collée',
                    allowModeToggle: true,
                }}
                activeLang="it"
                targetLangName="italien"
                level="intermédiaire"
                duration={10}
                config={baseConfig}
                availableVoices={[mockVoice]}
                selectedVoice={mockVoice}
                onSelectVoice={vi.fn()}
                onBack={vi.fn()}
                onLaunch={vi.fn()}
            />,
        );

        expect(screen.getByText('Ciao')).toBeInTheDocument();
        expect(screen.getByText('Buongiorno')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Traiter comme un thème/i }));

        await waitFor(() => {
            expect(screen.getByText('Phrase générée par IA.')).toBeInTheDocument();
        });
    });

    it('permet de supprimer, ajouter, éditer en texte brut et réinitialiser les éléments d’un fichier .md', () => {
        const onLaunch = vi.fn();

        render(
            <ShadowingVisualSetup
                source={{
                    type: 'file',
                    rawText: '| Il conto | L’addition |\n|---|---|\n| Un caffè | Un café |',
                    label: 'restaurant',
                }}
                activeLang="it"
                targetLangName="italien"
                level="intermédiaire"
                duration={10}
                config={baseConfig}
                availableVoices={[mockVoice]}
                selectedVoice={mockVoice}
                onSelectVoice={vi.fn()}
                onBack={vi.fn()}
                onLaunch={onLaunch}
            />,
        );

        expect(screen.getByText('Il conto')).toBeInTheDocument();
        expect(screen.getByText('Un caffè')).toBeInTheDocument();

        // Supprimer la première phrase
        fireEvent.click(screen.getByRole('button', { name: 'Supprimer la phrase 1' }));
        expect(screen.queryByText('Il conto')).not.toBeInTheDocument();
        expect(screen.getByText('Un caffè')).toBeInTheDocument();

        // Ajouter une nouvelle phrase avec traduction
        fireEvent.change(screen.getByLabelText('Nouvelle phrase'), {
            target: { value: 'Acqua frizzante' },
        });
        fireEvent.change(screen.getByLabelText('Traduction optionnelle'), {
            target: { value: 'Eau gazeuse' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
        expect(screen.getByText('Acqua frizzante')).toBeInTheDocument();
        expect(screen.getByText('Eau gazeuse')).toBeInTheDocument();

        // Éditer en texte brut
        fireEvent.click(screen.getByRole('button', { name: /Éditer le texte/i }));
        const editor = screen.getByLabelText('Contenu éditable du fichier');
        fireEvent.change(editor, {
            target: { value: '| Buonasera | Bonsoir |\n| Grazie mille | Merci beaucoup |' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
        expect(screen.getByText('Buonasera')).toBeInTheDocument();
        expect(screen.getByText('Grazie mille')).toBeInTheDocument();
        expect(screen.queryByText('Un caffè')).not.toBeInTheDocument();

        // Réinitialiser
        fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
        expect(screen.getByText('Il conto')).toBeInTheDocument();
        expect(screen.getByText('Un caffè')).toBeInTheDocument();
    });

    it('étend l’édition (suppression, ajout, texte brut) aux autres sources comme un transcript', () => {
        render(
            <ShadowingVisualSetup
                source={{
                    type: 'transcript',
                    rawText: '[00:05] Buongiorno!\n[00:10] Come stai?',
                    label: 'Transcript',
                }}
                activeLang="it"
                targetLangName="italien"
                level="intermédiaire"
                duration={10}
                config={baseConfig}
                availableVoices={[mockVoice]}
                selectedVoice={mockVoice}
                onSelectVoice={vi.fn()}
                onBack={vi.fn()}
                onLaunch={vi.fn()}
            />,
        );

        expect(screen.getByRole('button', { name: /Éditer le texte/i })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Supprimer la phrase 1' }));
        expect(screen.queryByText('Buongiorno!')).not.toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Nouvelle phrase'), {
            target: { value: 'Arrivederci!' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
        expect(screen.getByText('Arrivederci!')).toBeInTheDocument();
    });

    it('permet de définir les premières lignes comme introduction via « Intro jusqu’ici » et de la retirer', () => {
        const onLaunch = vi.fn();

        render(
            <ShadowingVisualSetup
                source={{
                    type: 'transcript',
                    rawText: '[00:00] Ciao a tutti.\n[00:03] Benvenuti.\n[00:07] Avete un tavolo?',
                    label: 'Transcript',
                }}
                activeLang="it"
                targetLangName="italien"
                level="intermédiaire"
                duration={10}
                config={baseConfig}
                availableVoices={[mockVoice]}
                selectedVoice={mockVoice}
                onSelectVoice={vi.fn()}
                onBack={vi.fn()}
                onLaunch={onLaunch}
            />,
        );

        const introButtons = screen.getAllByRole('button', { name: "Intro jusqu'ici" });
        // Marque les 2 premières lignes comme introduction
        fireEvent.click(introButtons[1]);

        expect(screen.getByText('Intro +')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retirer l’intro' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Démarrer/i }));
        expect(onLaunch).toHaveBeenCalledTimes(1);
        expect(onLaunch.mock.calls[0][0].introPhrase).toMatchObject({
            id: 'vp-intro',
            text: 'Ciao a tutti. Benvenuti.',
        });
        expect(onLaunch.mock.calls[0][0].phrases.map((p: any) => p.text)).toEqual([
            'Avete un tavolo?',
        ]);

        // Retirer l'intro restaure les 3 phrases d'exercice
        fireEvent.click(screen.getByRole('button', { name: 'Retirer l’intro' }));
        expect(screen.queryByText('Intro +')).not.toBeInTheDocument();
    });
});
