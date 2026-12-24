import React from 'react';
import type { DialoguePrefs } from './hooks/usePronunciationCoach';

const EXCHANGES: { value: DialoguePrefs['exchanges']; label: string }[] = [
    { value: 3, label: 'Court (3)' },
    { value: 5, label: 'Moyen (5)' },
    { value: 8, label: 'Long (8)' },
    { value: 12, label: 'Très long (12)' },
];

export interface DialogueSettingsPanelProps {
    topic: string;
    setTopic: (topic: string) => void;
    prefs: DialoguePrefs;
    setPrefs: (prefs: DialoguePrefs | ((prev: DialoguePrefs) => DialoguePrefs)) => void;
    availableVoices?: SpeechSynthesisVoice[];
    voiceBName?: string;
    onChangeVoiceB?: (name: string) => void;
    isGenerating: boolean;
    onGenerate: () => void;
    onCancel: () => void;
}

export const DialogueSettingsPanel: React.FC<DialogueSettingsPanelProps> = ({
    topic,
    setTopic,
    prefs,
    setPrefs,
    availableVoices = [],
    voiceBName = '',
    onChangeVoiceB,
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
                    Sujet du dialogue (optionnel) :
                </label>
                <input
                    type="text"
                    maxLength={80}
                    autoFocus
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Ex: Au restaurant, Entretien..."
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary outline-none bg-gray-50 dark:bg-gray-700 text-sm"
                />
            </div>

            <div>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    Niveau :
                </label>
                <div className="flex gap-2">
                    {([
                        { id: 'beginner', label: '🌱 Débutant', active: 'bg-green-500 text-white' },
                        { id: 'intermediate', label: '📚 Interm.', active: 'bg-blue-500 text-white' },
                        { id: 'advanced', label: '🎓 Avancé', active: 'bg-primary text-white' },
                    ] as const).map((lvl) => (
                        <button
                            key={lvl.id}
                            type="button"
                            onClick={() => setPrefs((prev) => ({ ...prev, level: lvl.id }))}
                            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                                prefs.level === lvl.id
                                    ? lvl.active
                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                            }`}
                        >
                            {lvl.label}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    Longueur (échanges A/B) :
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {EXCHANGES.map((ex) => (
                        <button
                            key={ex.value}
                            type="button"
                            onClick={() => setPrefs((prev) => ({ ...prev, exchanges: ex.value }))}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                prefs.exchanges === ex.value
                                    ? 'bg-primary text-white'
                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                            }`}
                        >
                            {ex.label}
                        </button>
                    ))}
                </div>
            </div>

            <div>
                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    Je joue le rôle de :
                </label>
                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => setPrefs((prev) => ({ ...prev, userSpeaker: 'A' }))}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                            prefs.userSpeaker === 'A'
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                        }`}
                    >
                        <i className="fas fa-user" /> A (je commence)
                    </button>
                    <button
                        type="button"
                        onClick={() => setPrefs((prev) => ({ ...prev, userSpeaker: 'B' }))}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                            prefs.userSpeaker === 'B'
                                ? 'bg-red-600 text-white'
                                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                        }`}
                    >
                        <i className="fas fa-comment-dots" /> B (j'écoute A)
                    </button>
                </div>
            </div>

            {availableVoices.length > 1 && onChangeVoiceB && (
                <div>
                    <label className="text-sm font-bold text-gray-700 dark:text-gray-300 block mb-1">
                        Voix de l'interlocuteur :
                    </label>
                    <select
                        value={voiceBName}
                        onChange={(e) => onChangeVoiceB(e.target.value)}
                        className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 text-xs outline-none focus:ring-2 focus:ring-primary"
                    >
                        {availableVoices.map((v) => (
                            <option key={v.name} value={v.name}>
                                {v.name} ({v.lang})
                            </option>
                        ))}
                    </select>
                </div>
            )}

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
