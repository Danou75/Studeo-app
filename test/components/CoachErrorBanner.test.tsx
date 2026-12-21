import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CoachErrorBanner } from '../../components/language-lab/CoachErrorBanner';
import type { UserFacingError } from '../../services/aiErrorMessages';

const baseError: UserFacingError = {
    code: 'INVALID_API_KEY',
    title: 'Clé API refusée',
    reason: 'Gemini a rejeté la clé (invalide, expirée, ou sans droit sur ce modèle).',
    advice: 'Vérifiez la clé dans les Réglages.',
    actions: ['retry', 'open-settings', 'use-as-is'],
    technical: 'Gemini Error: 401 Unauthorized',
};

describe('CoachErrorBanner (B13/D3)', () => {
    it('affiche titre, cause et conseil avec role="alert"', () => {
        render(<CoachErrorBanner error={baseError} onClose={vi.fn()} />);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Clé API refusée');
        expect(alert).toHaveTextContent('Gemini a rejeté la clé');
        expect(alert).toHaveTextContent('Vérifiez la clé dans les Réglages.');
    });

    it('affiche les détails techniques repliés par défaut', () => {
        render(<CoachErrorBanner error={baseError} onClose={vi.fn()} />);

        const alert = screen.getByRole('alert');
        const details = alert.querySelector('details');
        expect(details).not.toBeNull();
        expect(details).not.toHaveAttribute('open');
        expect(details).toHaveTextContent('Détails techniques');
        expect(details).toHaveTextContent('Gemini Error: 401 Unauthorized');
    });

    it('ne rend pas la section détails sans technical', () => {
        const { technical, ...withoutTechnical } = baseError;
        render(<CoachErrorBanner error={withoutTechnical} onClose={vi.fn()} />);

        expect(screen.getByRole('alert').querySelector('details')).toBeNull();
    });

    it('affiche les boutons correspondant aux actions et déclenche les callbacks', () => {
        const onRetry = vi.fn();
        const onOpenSettings = vi.fn();
        const onUseAsIs = vi.fn();
        const onClose = vi.fn();

        render(
            <CoachErrorBanner
                error={baseError}
                onRetry={onRetry}
                onOpenSettings={onOpenSettings}
                onUseAsIs={onUseAsIs}
                onClose={onClose}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ouvrir les Réglages' }));
        fireEvent.click(screen.getByRole('button', { name: 'Utiliser tel quel' }));

        expect(onRetry).toHaveBeenCalledTimes(1);
        expect(onOpenSettings).toHaveBeenCalledTimes(1);
        expect(onUseAsIs).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: "Fermer le message d'erreur" }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('ne propose le bouton "Utiliser tel quel" que si le callback est fourni (source chargée)', () => {
        render(<CoachErrorBanner error={baseError} onRetry={vi.fn()} onClose={vi.fn()} />);

        expect(screen.queryByRole('button', { name: 'Utiliser tel quel' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    });

    it('ne rend que les boutons des actions présentes dans error.actions', () => {
        const error: UserFacingError = { ...baseError, actions: ['retry'] };
        render(
            <CoachErrorBanner
                error={error}
                onRetry={vi.fn()}
                onOpenSettings={vi.fn()}
                onUseAsIs={vi.fn()}
                onClose={vi.fn()}
            />,
        );

        expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Ouvrir les Réglages' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Utiliser tel quel' })).toBeNull();
    });
});
