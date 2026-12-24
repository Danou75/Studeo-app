import React from 'react';
import type { ChallengePrefs } from './hooks/usePronunciationCoach';

const THEME_SUGGESTIONS = ['Voyage', 'Restaurant', 'Travail', 'Quotidien', 'Santé', 'Technologie'];
const COUNTS: ChallengePrefs['count'][] = [5, 10, 15, 20];
const DIFFICULTIES: { id: ChallengePrefs['difficulty']; label: string }[] = [
    { id: 'easy', label: '🌱 Facile' },
    { id: 'medium', label: '📚 Moyen' },
    { id: 'hard', label: '🎓 Difficile' },
    { id: 'progressive', label: '📈 Progressive' },
];

export interface ChallengeSettingsPanelProps {
    theme: string;
    setTheme: (theme: string) => void;
    prefs: ChallengePrefs;
    setPrefs: (prefs: ChallengePrefs | ((prev: ChallengePrefs) => ChallengePrefs)) => void;
    isGenerating: boolean;
    onGenerate: () => void;
    onCancel: () => void;
}

export const ChallengeSettingsPanel: React.FC<ChallengeSettingsPanelProps> = ({
    theme,
    setTheme,
    prefs,
    setPrefs,
    isGenerating,
    onGenerate,
    onCancel,
}) => {
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !isGenerating) {
            e.preventDefault();
            onGenerate();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
        }
    };

    return (
        <div
            onKeyDown={handleKeyDown}
            className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg flex flex-col gap-3 border border-primary/30 animate-fade-in-up w-full sm:w-96 text-left"
        >
            <div>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    Thème (optionnel) :
                </label>
                <input
                    type="text"
                    maxLength={80}
                    autoFocus
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    placeholder="Ex: Au restaurant, Voyage, Entretien..."
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary outline-none bg-gray-50 dark:bg-gray-700 text-sm"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                    {THEME_SUGGESTIONS.map((s) => (
                        <button
                            key={s}
                            type="button"
                            onClick={() => setTheme(theme === s ? '' : s)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors border ${
                                theme === s
                                    ? 'bg-primary text-white border-primary'
                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-transparent hover:bg-gray-200 dark:hover:bg-gray-600'
                            }`}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    Nombre de défis :
                </label>
                <div className="grid grid-cols-4 gap-2">
                    {COUNTS.map((c) => (
                        <button
                            key={c}
                            type="button"
                            onClick={() => setPrefs((prev) => ({ ...prev, count: c }))}
                            className={`py-2 rounded-lg text-sm font-bold transition-colors ${
                                prefs.count === c
                                    ? 'bg-primary text-white'
                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                            }`}
                        >
                            {c}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    Difficulté :
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {DIFFICULTIES.map((d) => (
                        <button
                            key={d.id}
                            type="button"
                            onClick={() => setPrefs((prev) => ({ ...prev, difficulty: d.id }))}
                            className={`py-2 rounded-lg text-sm font-bold transition-colors ${
                                prefs.difficulty === d.id
                                    ? 'bg-primary text-white'
                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                            }`}
                        >
                            {d.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex gap-2 mt-2">
                <button
                    type="button"
                    onClick={onCancel}
                    className="flex-1 py-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-sm font-bold"
                >
                    Annuler
                </button>
                <button
                    type="button"
                    onClick={onGenerate}
                    disabled={isGenerating}
                    className="flex-1 py-2 bg-primary text-white rounded-lg text-sm font-bold hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                    {isGenerating ? <i className="fas fa-spinner fa-spin" /> : 'Générer'}
                </button>
            </div>
        </div>
    );
};
