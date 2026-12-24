import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PronunciationRecap } from '../../components/language-lab/PronunciationRecap';

vi.mock('../../components/language-lab/celebrations', () => ({
    celebrate: vi.fn(),
}));

describe('PronunciationRecap', () => {
    beforeEach(() => {
        localStorage.setItem('pronunciation_shortcuts_seen', 'true');
    });

    it('affiche la moyenne, les pires phrases (< 70) et le bouton Répéter', () => {
        const onRepeatWeakest = vi.fn();
        const onRestartAll = vi.fn();
        const onFinish = vi.fn();

        render(
            <PronunciationRecap
                results={[
                    { index: 0, text: 'Phrase parfaite', score: 95, skipped: false },
                    { index: 1, text: 'Phrase difficile', score: 45, skipped: false },
                    { index: 2, text: 'Phrase passée', score: null, skipped: true },
                ]}
                totalChallenges={3}
                onRepeatWeakest={onRepeatWeakest}
                onRestartAll={onRestartAll}
                onFinish={onFinish}
            />
        );

        expect(screen.getByText('70%')).toBeInTheDocument();
        expect(screen.getByText('Phrase difficile')).toBeInTheDocument();
        expect(screen.getByText(/1 passée/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Répéter les plus faibles/ }));
        expect(onRepeatWeakest).toHaveBeenCalledTimes(1);
    });

    it('masque le bouton Répéter si toutes les phrases sont >= 70', () => {
        render(
            <PronunciationRecap
                results={[
                    { index: 0, text: 'Très bien', score: 85, skipped: false },
                    { index: 1, text: 'Parfait', score: 95, skipped: false },
                ]}
                totalChallenges={2}
                onRepeatWeakest={vi.fn()}
                onRestartAll={vi.fn()}
                onFinish={vi.fn()}
            />
        );

        expect(screen.queryByText(/Répéter les plus faibles/)).not.toBeInTheDocument();
        expect(screen.getByText(/70% ou plus/)).toBeInTheDocument();
    });

    it('affiche — comme moyenne si tout a été passé (R5)', () => {
        render(
            <PronunciationRecap
                results={[{ index: 0, text: 'Ignorée', score: null, skipped: true }]}
                totalChallenges={1}
                onRepeatWeakest={vi.fn()}
                onRestartAll={vi.fn()}
                onFinish={vi.fn()}
            />
        );

        expect(screen.getByText('—')).toBeInTheDocument();
    });
});
