import React from 'react';
import { UserFacingError } from '../../services/aiErrorMessages';

interface CoachErrorBannerProps {
    error: UserFacingError;
    onRetry?: () => void;
    onOpenSettings?: () => void;
    onUseAsIs?: () => void;
    onClose: () => void;
}

const ACTION_LABELS: Record<string, string> = {
    retry: 'Réessayer',
    'open-settings': 'Ouvrir les Réglages',
    'use-as-is': 'Utiliser tel quel',
};

const ACTION_VARIANTS: Record<string, string> = {
    retry: 'bg-primary text-white hover:bg-primary/90',
    'open-settings': 'border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800/50',
    'use-as-is': 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40',
};

export const CoachErrorBanner: React.FC<CoachErrorBannerProps> = ({
    error,
    onRetry,
    onOpenSettings,
    onUseAsIs,
    onClose,
}) => {
    const [detailsOpen, setDetailsOpen] = React.useState(false);

    return (
        <section
            role="alert"
            aria-live="polite"
            className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-900/20 p-4 mb-4"
        >
            <div className="flex">
                {/* Icône */}
                <div className="flex-shrink-0">⚠️</div>

                {/* Contenu */}
                <div className="ml-3 flex-1">
                    <h3 className="text-sm font-medium text-red-800 dark:text-red-400">
                        {error.title}
                    </h3>
                    <div className="mt-0.5 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                        {error.reason}
                    </div>
                    {error.advice && (
                        <div className="mt-1 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                            {error.advice}
                        </div>
                    )}

                    {/* Détails techniques repliables (D16) */}
                    {error.technical && (
                        <details
                            className="mt-2 text-xs text-gray-500 dark:text-gray-400"
                            open={detailsOpen}
                            onToggle={() => setDetailsOpen(!detailsOpen)}
                        >
                            <summary className="cursor-pointer flex items-center gap-1 decoration-red-400/30 text-red-600 dark:text-red-400 hover:decoration-red-400">
                                {detailsOpen ? '◁' : '▷'} Détails techniques
                            </summary>
                            <pre className="mt-1 bg-gray-100 dark:bg-gray-900/50 p-2 rounded border border-gray-200 dark:border-gray-800 break-all whitespace-pre-wrap overflow-x-auto max-h-40">
                                {error.technical}
                            </pre>
                        </details>
                    )}

                    {/* Boutons d'action */}
                    <div className="mt-3 flex flex-wrap gap-2">
                        {error.actions.includes('retry') && onRetry && (
                            <button
                                onClick={onRetry}
                                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${ACTION_VARIANTS.retry}`}
                            >
                                {ACTION_LABELS.retry}
                            </button>
                        )}
                        {error.actions.includes('open-settings') && onOpenSettings && (
                            <button
                                onClick={onOpenSettings}
                                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${ACTION_VARIANTS['open-settings']}`}
                            >
                                {ACTION_LABELS['open-settings']}
                            </button>
                        )}
                        {error.actions.includes('use-as-is') && onUseAsIs && (
                            <button
                                onClick={onUseAsIs}
                                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${ACTION_VARIANTS['use-as-is']}`}
                            >
                                {ACTION_LABELS['use-as-is']}
                            </button>
                        )}
                    </div>
                </div>

                {/* Fermer ✕ */}
                <div className="ml-auto pl-3 flex-shrink-0">
                    <button
                        onClick={onClose}
                        className="rounded p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 focus:outline-none focus:ring-2 focus:ring-red-400/30"
                        aria-label="Fermer le message d'erreur"
                    >
                        ✕
                    </button>
                </div>
            </div>
        </section>
    );
};
