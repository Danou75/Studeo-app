import { useState, useRef, useEffect, useCallback } from 'react';
import { generateFlashcardsWithAI } from '../../../services/aiCardGenerator';
import { AIGenerationConfig, Flashcard, Tutor } from '../../../types';
import { useShadowingRecorder } from './useShadowingRecorder';
import { useDraftState } from '../../../hooks/useDraftState';
import { draftKey, generationTokenKey, useLabDraftStore } from '../../../stores/useLabDraftStore';

interface UseStudyModeProps {
    t: (key: string, opts?: any) => string;
    showToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
    activeLang: string;
    config: any;
    tutor: Tutor | null;
    onAddCards: (cards: Flashcard[], listName?: string) => void;
}

export const useStudyMode = ({ t, showToast, activeLang, config, tutor, onAddCards }: UseStudyModeProps) => {
    const [audioBlob, setAudioBlob] = useDraftState<Blob | null>(draftKey('etude', activeLang, 'audioBlob'), null);
    const [studyScript, setStudyScript] = useDraftState<string>(draftKey('etude', activeLang, 'script'), '');
    const [studyPlaybackRate, setStudyPlaybackRate] = useDraftState<number>(draftKey('etude', activeLang, 'playbackRate'), 1.0);
    const [shadowBlob, setShadowBlob] = useDraftState<Blob | null>(draftKey('etude', activeLang, 'shadowBlob'), null);
    const [isAnalyzingScript] = useDraftState<boolean>(draftKey('etude', activeLang, 'isAnalyzing'), false);

    const [studyAudioSrc, setStudyAudioSrcState] = useState<string | null>(null);
    const [restoredShadowAudioSrc, setRestoredShadowAudioSrc] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement>(null);

    const handleRecordingBlob = useCallback((blob: Blob | null) => {
        useLabDraftStore.getState().setDraft(draftKey('etude', activeLang, 'shadowBlob'), blob);
    }, [activeLang]);

    const {
        isRecordingShadow,
        shadowAudioSrc: liveShadowAudioSrc,
        setShadowAudioSrc: setLiveShadowAudioSrc,
        startShadowRecording,
        stopShadowRecording,
        releaseMicrophone,
    } = useShadowingRecorder(showToast, t, handleRecordingBlob);

    // Recréer et libérer l'URL objet de l'audio d'étude à partir du Blob conservé en mémoire
    useEffect(() => {
        if (!audioBlob) {
            setStudyAudioSrcState(null);
            return;
        }
        const url = URL.createObjectURL(audioBlob);
        setStudyAudioSrcState(url);
        return () => {
            URL.revokeObjectURL(url);
        };
    }, [audioBlob]);

    // Recréer et libérer l'URL objet de l'enregistrement de l'élève à partir du Blob conservé
    useEffect(() => {
        if (!shadowBlob) {
            setRestoredShadowAudioSrc(null);
            return;
        }
        const url = URL.createObjectURL(shadowBlob);
        setRestoredShadowAudioSrc(url);
        return () => {
            URL.revokeObjectURL(url);
        };
    }, [shadowBlob]);

    // Réappliquer la vitesse de lecture au retour sur l'onglet
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = studyPlaybackRate;
        }
    }, [studyPlaybackRate, studyAudioSrc]);

    // Arrêter proprement micro et lecture audio au démontage
    useEffect(() => {
        const audioEl = audioRef.current;
        return () => {
            audioEl?.pause();
            releaseMicrophone();
        };
    }, [releaseMicrophone]);

    const setStudyAudioSrc = useCallback((src: string | null) => {
        if (src === null) {
            setAudioBlob(null);
            setShadowBlob(null);
            setLiveShadowAudioSrc(null);
            setStudyAudioSrcState(null);
        } else {
            setStudyAudioSrcState(src);
        }
    }, [setAudioBlob, setShadowBlob, setLiveShadowAudioSrc]);

    const resetStudyDraft = useCallback(() => {
        releaseMicrophone();
        useLabDraftStore.getState().resetZone('etude', activeLang);
        setLiveShadowAudioSrc(null);
        setStudyAudioSrcState(null);
        setRestoredShadowAudioSrc(null);
    }, [activeLang, releaseMicrophone, setLiveShadowAudioSrc]);

    const handleAnalyzeScript = async () => {
        if (!studyScript.trim()) {
            showToast(t('lab.study.placeholder'), 'warning');
            return;
        }

        const token = generationTokenKey('etude', activeLang);
        const genId = useLabDraftStore.getState().beginGeneration(token);
        const analyzingKey = draftKey('etude', activeLang, 'isAnalyzing');
        useLabDraftStore.getState().setDraft(analyzingKey, true);

        try {
            const currentLang = activeLang;
            const targetLang = currentLang.split('-')[0]; // ex: 'it'
            const sourceLang = 'fr';

            const aiConfig: AIGenerationConfig = {
                topic: t('lab.study.analyseTopic', { name: tutor?.name || 'Labo' }),
                sourceLang: sourceLang,
                targetLang: targetLang,
                count: 10,
                difficulty: 'intermediate',
                context: studyScript,
                provider: config.provider,
                apiKey: config.provider === 'gemini' ? config.geminiApiKey :
                        config.provider === 'openai' ? config.openaiApiKey :
                        config.provider === 'anthropic' ? config.anthropicApiKey :
                        config.provider === 'mistral' ? config.mistralApiKey :
                        config.provider === 'openrouter' ? config.openrouterApiKey : undefined,
                modelName: config.provider === 'gemini' ? config.geminiModel :
                           config.provider === 'openai' ? config.openaiModel :
                           config.provider === 'anthropic' ? config.anthropicModel :
                           config.provider === 'mistral' ? config.mistralModel :
                           config.provider === 'openrouter' ? (config.openrouterModel || 'openai/gpt-4o') : config.localModelName,
                apiUrl: config.localApiUrl
            };

            const cards = await generateFlashcardsWithAI(aiConfig, tutor?.id);
            if (!useLabDraftStore.getState().isGenerationCurrent(token, genId)) return;

            if (cards && cards.length > 0) {
                const targetSet = t('lab.study.vocabSet', { lang: targetLang.toUpperCase() });
                onAddCards(cards, targetSet);
                showToast(t('lab.study.analyseSuccess', { count: cards.length, name: targetSet }), 'success');
            } else {
                showToast(t('lab.study.noVocab'), 'info');
            }
        } catch (err) {
            if (!useLabDraftStore.getState().isGenerationCurrent(token, genId)) return;
            console.error("Erreur analyse script:", err);
            showToast(t('lab.study.analyseError'), 'error');
        } finally {
            if (useLabDraftStore.getState().isGenerationCurrent(token, genId)) {
                useLabDraftStore.getState().setDraft(analyzingKey, false);
            }
        }
    };

    const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setAudioBlob(file);
        }
    };

    return {
        studyAudioSrc,
        setStudyAudioSrc,
        studyScript,
        setStudyScript,
        studyPlaybackRate,
        setStudyPlaybackRate,
        audioRef,
        isAnalyzingScript,
        handleAnalyzeScript,
        handleAudioUpload,
        isRecordingShadow,
        shadowAudioSrc: restoredShadowAudioSrc ?? liveShadowAudioSrc,
        startShadowRecording,
        stopShadowRecording,
        resetStudyDraft,
    };
};
