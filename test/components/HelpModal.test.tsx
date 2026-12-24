import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
    getHelpGuide,
    searchHelpGuide,
    formatUserGuideMarkdown,
} from '../../constants/help';
import { HelpModal } from '../../components/HelpModal';

vi.mock('../../contexts/LanguageContext', () => ({
    useTranslation: () => ({
        language: 'fr',
        t: (k: string) => k,
    }),
}));

describe('Données du centre d’aide (FR & EN)', () => {
    const fr = getHelpGuide('fr');
    const en = getHelpGuide('en');

    it('FR et EN ont exactement les mêmes identifiants de modules et de sous-modules', () => {
        expect(fr.modules.map((m) => m.id)).toEqual(en.modules.map((m) => m.id));
        expect(fr.modules.length).toBe(7);

        fr.modules.forEach((modFr, idx) => {
            const modEn = en.modules[idx];
            expect(modFr.subModules.map((s) => s.id)).toEqual(
                modEn.subModules.map((s) => s.id),
            );
        });
    });

    it('aucune rubrique obligatoire n’est vide (FR et EN)', () => {
        for (const guide of [fr, en]) {
            for (const mod of guide.modules) {
                expect(mod.title.trim().length).toBeGreaterThan(0);
                expect(mod.summary.trim().length).toBeGreaterThan(0);
                expect(mod.subModules.length).toBeGreaterThan(0);

                for (const sub of mod.subModules) {
                    expect(sub.title.trim().length).toBeGreaterThan(0);
                    expect(sub.purpose.trim().length).toBeGreaterThan(0);
                    expect(sub.access.trim().length).toBeGreaterThan(0);
                    expect(sub.steps.length).toBeGreaterThan(0);
                    expect(sub.keywords.length).toBeGreaterThan(0);
                }
            }
        }
    });

    it('recherche insensible à la casse et aux accents', () => {
        const res1 = searchHelpGuide(fr, 'PARAMETRES');
        const res2 = searchHelpGuide(fr, 'paramètres');
        expect(res1.length).toBeGreaterThan(0);
        expect(res1.map((r) => r.subModule.id)).toEqual(res2.map((r) => r.subModule.id));

        const resPronun = searchHelpGuide(fr, 'defis');
        expect(resPronun.some((r) => r.subModule.id === 'lab-pronunciation')).toBe(true);

        expect(searchHelpGuide(fr, 'zzzz-inexistant-1234')).toEqual([]);
    });

    it('GUIDE_UTILISATEUR.md est synchronisé avec constants/help/fr.ts', () => {
        const fileContent = readFileSync(resolve(process.cwd(), 'GUIDE_UTILISATEUR.md'), 'utf-8');
        expect(fileContent).toBe(formatUserGuideMarkdown(fr));
    });
});

describe('HelpModal UI', () => {
    it('ouvre sur les 7 modules, permet la recherche et la navigation', () => {
        const onClose = vi.fn();
        render(<HelpModal isOpen={true} onClose={onClose} />);

        expect(screen.getByText('0. Premiers pas')).toBeInTheDocument();
        expect(screen.getByText('1. Paramètres')).toBeInTheDocument();
        expect(screen.getByText('6. Carte du Savoir & Statistiques')).toBeInTheDocument();

        // Recherche sans résultat
        const input = screen.getByRole('searchbox');
        fireEvent.change(input, { target: { value: 'introuvable-xyz' } });
        expect(screen.getByText('Aucun résultat ne correspond à votre recherche.')).toBeInTheDocument();

        // Recherche avec accents ignorés
        fireEvent.change(input, { target: { value: 'prononciation' } });
        fireEvent.click(screen.getByText('Coach de prononciation'));

        // Fiche détaillée D5 affichée
        expect(screen.getByText('À quoi ça sert')).toBeInTheDocument();
        expect(screen.getByText('Y accéder')).toBeInTheDocument();
        expect(screen.getByText('Pas à pas')).toBeInTheDocument();
        expect(screen.getByText('Raccourcis')).toBeInTheDocument();

        // Fermeture par Échap
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('ouvre le guide complet avec sommaire à deux niveaux', () => {
        render(<HelpModal isOpen={true} onClose={vi.fn()} />);
        fireEvent.click(screen.getByRole('button', { name: /Guide complet/i }));

        expect(screen.getByRole('navigation', { name: 'Sommaire' })).toBeInTheDocument();
        expect(screen.getByText('Guide utilisateur complet')).toBeInTheDocument();
    });
});
