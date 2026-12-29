import { useCallback } from 'react';
import {
    PronunciationChallenge,
    ChallengeOptions,
    DialogueOptions,
    calculateSimilarity,
    buildSourceUserPrompt,
    buildChallengesUserPrompt,
    buildDialogueUserPrompt,
    enforceCount,
    mapShadowingPhrasesToChallenges,
    extractJsonObject,
    validatePronunciationContent,
} from '../pronunciationUtils';
import { useLocalStorage } from '../../../hooks/useLocalStorage';
import { useDraftState } from '../../../hooks/useDraftState';
import { draftKey, generationTokenKey, useLabDraftStore } from '../../../stores/useLabDraftStore';
import { splitIntoSentencesDetailed } from '../../language-lab/sourceImportUtils';
import { executeAIRequest, ChatMessage, resolveConfig, AIRequestError } from '../../../services/conversationService';
import { PRONUNCIATION_COACH_PROMPT } from '../../../constants/tutorPrompts';
import { toUserFacingError, classifyAIError, sanitizeTechnicalDetails, UserFacingError, AIErrorCode } from '../../../services/aiErrorMessages';
import type { SourcePayload } from '../../language-lab/hooks/usePronunciationSource';
import type { PronunciationSessionResult } from '../../language-lab/PronunciationRecap';

export interface ChallengePrefs {
    count: 5 | 10 | 15 | 20;
    difficulty: 'easy' | 'medium' | 'hard' | 'progressive';
}

export interface DialoguePrefs {
    exchanges: 3 | 5 | 8 | 12;
    userSpeaker: 'A' | 'B';
    level: 'beginner' | 'intermediate' | 'advanced';
}

interface UsePronunciationCoachProps {
    activeLang: string;
    config: any;
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const usePronunciationCoach = ({ activeLang, config, showToast }: UsePronunciationCoachProps) => {
    const k = (field: string) => draftKey('coach', activeLang, field);
    const genToken = generationTokenKey('coach', activeLang);
    const writeDraft = useCallback(<T,>(field: string, value: T) => {
        useLabDraftStore.getState().setDraft<T>(draftKey('coach', activeLang, field), value);
    }, [activeLang]);

    const [pronunciationChallenges, setPronunciationChallenges] = useDraftState<PronunciationChallenge[]>(k('challenges'), []);
    const [pronunciationType, setPronunciationType] = useDraftState<'challenges' | 'dialogue'>(k('type'), 'challenges');
    const [currentChallengeIndex, setCurrentChallengeIndex] = useDraftState<number>(k('currentIndex'), 0);
    const [pronunciationResult, setPronunciationResult] = useDraftState<{score: number, feedback: string} | null>(k('result'), null);
    const [isGeneratingChallenges] = useDraftState<boolean>(k('isGenerating'), false);

    // Préférences persistées (D23) — thème/sujet conservés en brouillon mémoire pendant la navigation
    const [challengePrefs, setChallengePrefs] = useLocalStorage<ChallengePrefs>(
        'pronunciation_challenge_prefs',
        { count: 10, difficulty: 'progressive' }
    );
    const [dialoguePrefs, setDialoguePrefs] = useLocalStorage<DialoguePrefs>(
        'pronunciation_dialogue_prefs',
        { exchanges: 5, userSpeaker: 'A', level: 'intermediate' }
    );

    const [challengeTheme, setChallengeTheme] = useDraftState<string>(k('challengeTheme'), '');
    const [showChallengeSettings, setShowChallengeSettings] = useDraftState<boolean>(k('showChallengeSettings'), false);
    const [dialogueTopic, setDialogueTopic] = useDraftState<string>(k('dialogueTopic'), '');
    const [showTopicInput, setShowTopicInput] = useDraftState<boolean>(k('showTopicInput'), false);

    const [generationError, setGenerationError] = useDraftState<UserFacingError | null>(k('generationError'), null);
    const [sessionResults, setSessionResults] = useDraftState<PronunciationSessionResult[]>(k('sessionResults'), []);
    const [sessionFinished, setSessionFinished] = useDraftState<boolean>(k('sessionFinished'), false);
    const [noSpeech, setNoSpeech] = useDraftState<boolean>(k('noSpeech'), false);

    const dialogueLevel = dialoguePrefs.level;
    const setDialogueLevel = (level: DialoguePrefs['level']) =>
        setDialoguePrefs((prev) => ({ ...prev, level }));

    const clearGenerationError = () => setGenerationError(null);
    const clearNoSpeech = () => setNoSpeech(false);

    /**
     * Mémorise la dernière demande de génération (avec ses options) pour permettre
     * l'action "Réessayer" à l'identique (D24).
     */
    type LastGenerationRequest =
        | { kind: 'challenges'; mode: 'challenges'; options: ChallengeOptions }
        | { kind: 'dialogue'; mode: 'dialogue'; options: DialogueOptions }
        | { kind: 'source'; mode: 'ai' | 'as-is'; payload: SourcePayload };

    const [lastGenerationRequestState, setLastGenerationRequestState] = useDraftState<LastGenerationRequest | null>(k('lastRequest'), null);
    const lastGenerationRequest = { current: lastGenerationRequestState };

    const retryLastGeneration = async () => {
        const req = useLabDraftStore.getState().getDraft<LastGenerationRequest | null>(k('lastRequest'));
        const reqValue = req.found ? req.value : lastGenerationRequestState;
        if (!reqValue) return;
        writeDraft('isGenerating', true);
        if (reqValue.kind === 'challenges') {
            await generatePronunciationChallenges('challenges', reqValue.options);
        } else if (reqValue.kind === 'dialogue') {
            await generatePronunciationChallenges('dialogue', reqValue.options);
        } else if (reqValue.kind === 'source') {
            await generateFromSource(reqValue.mode, reqValue.payload);
        }
    };

    /**
     * Classe une exception IA, la stocke dans generationError et affiche un toast court.
     * Le code peut être passé explicitement pour les erreurs de validation de réponse
     * (EMPTY_RESPONSE, NO_JSON, ...), qui ne viennent pas d'une exception HTTP.
     * Le détail technique est nettoyé (secrets masqués) avant log et affichage.
     */
    const handleGenerationError = (err: unknown, provider: string, online: boolean, explicitCode?: AIErrorCode) => {
        const code = explicitCode ?? classifyAIError(err as Error, { provider, online });
        const rawDetail = err instanceof AIRequestError
            ? (err.body ?? err.message)
            : (err instanceof Error ? err.message : String(err));
        const { modelName } = resolveConfig(config);
        const userError = toUserFacingError(code, { provider, online, model: modelName }, rawDetail);
        writeDraft('generationError', userError);
        showToast(userError.title, 'error');
        console.error(`[${code}] ${sanitizeTechnicalDetails(rawDetail) ?? ''}`.trim());
    };

    /**
     * Détermine le code d'erreur quand aucun JSON exploitable n'a été extrait (§2.5) :
     * - NO_JSON : aucune accolade ouvrante dans la réponse ;
     * - RESPONSE_TRUNCATED : réponse non terminée par « } » (coupée par max_tokens) ;
     * - INVALID_JSON : réponse terminée mais JSON syntaxiquement invalide.
     */
    const classifyMissingJson = (fullResponse: string): AIErrorCode => {
        const trimmed = fullResponse.trim();
        if (!trimmed.includes('{')) return 'NO_JSON';
        if (!trimmed.endsWith('}')) return 'RESPONSE_TRUNCATED';
        return 'INVALID_JSON';
    };

    /**
     * Pré-vérifications avant tout appel IA (SPEC §2.7).
     * Retourne un UserFacingError si une vérification échoue (pas de requête envoyée), sinon null.
     */
    const runPreChecks = (provider: string, apiKey: string, model: string, url: string): UserFacingError | null => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            return toUserFacingError('NETWORK_OFFLINE', { provider, online: false });
        }
        if (provider !== 'local' && !apiKey) {
            return toUserFacingError('MISSING_API_KEY', { provider });
        }
        if (!model) {
            return toUserFacingError('MISSING_MODEL', { provider, model });
        }
        if (provider === 'local' && !url) {
            return toUserFacingError('LOCAL_URL_MISSING', { provider });
        }
        return null;
    };

    const generatePronunciationChallenges = async (
        mode: 'challenges' | 'dialogue' = 'challenges',
        explicitOptions?: ChallengeOptions | DialogueOptions
    ) => {
        const genId = useLabDraftStore.getState().beginGeneration(genToken);
        const isCurrent = () => useLabDraftStore.getState().isGenerationCurrent(genToken, genId);

        writeDraft('isGenerating', true);
        writeDraft('challenges', []);
        writeDraft('sessionResults', []);
        writeDraft('sessionFinished', false);
        writeDraft('noSpeech', false);
        writeDraft('generationError', null);

        const resolvedChallengeOpts: ChallengeOptions =
            mode === 'challenges' && explicitOptions && 'difficulty' in explicitOptions
                ? explicitOptions
                : {
                    theme: challengeTheme.trim() || undefined,
                    count: challengePrefs.count,
                    difficulty: challengePrefs.difficulty,
                };

        const resolvedDialogueOpts: DialogueOptions =
            mode === 'dialogue' && explicitOptions && 'exchanges' in explicitOptions
                ? explicitOptions
                : {
                    topic: dialogueTopic.trim() || undefined,
                    exchanges: dialoguePrefs.exchanges,
                    level: dialoguePrefs.level,
                    userSpeaker: dialoguePrefs.userSpeaker,
                };

        if (mode === 'challenges') {
            setLastGenerationRequestState({ kind: 'challenges', mode: 'challenges', options: resolvedChallengeOpts });
        } else {
            setLastGenerationRequestState({ kind: 'dialogue', mode: 'dialogue', options: resolvedDialogueOpts });
        }

        try {
            const systemPrompt = PRONUNCIATION_COACH_PROMPT;
            const userPrompt = mode === 'challenges'
                ? buildChallengesUserPrompt({ langName: activeLang, ...resolvedChallengeOpts })
                : buildDialogueUserPrompt({ langName: activeLang, ...resolvedDialogueOpts });

            const messages: ChatMessage[] = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ];

            let fullResponse = "";

            const { apiKey, modelName: model, apiUrl: url } = resolveConfig(config);

            const preCheck = runPreChecks(config.provider, apiKey || '', model || '', url || '');
            if (preCheck) {
                writeDraft('generationError', preCheck);
                showToast(preCheck.title, 'error');
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

             fullResponse = await executeAIRequest(
                messages,
                config.provider,
                apiKey,
                model,
                url
            );
            if (!isCurrent()) return;

            // Validation de la réponse IA — fin de l'échec silencieux
            const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
            if (fullResponse.trim() === '') {
                handleGenerationError(new Error('Réponse vide de l\'IA'), config.provider, online, 'EMPTY_RESPONSE');
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

            const json = extractJsonObject(fullResponse);
            if (!json) {
                const missingJsonCode = classifyMissingJson(fullResponse);
                handleGenerationError(new Error('Aucun JSON dans la réponse de l\'IA'), config.provider, online, missingJsonCode);
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

            const validation = validatePronunciationContent(json);
            if (validation.error) {
                handleGenerationError(new Error(validation.error), config.provider, online, validation.error);
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

            // Contrôle du nombre (D19, D22) & difficulté forcée (D22)
            let finalItems = validation.valid;
            const isDialogueResult =
                mode === 'dialogue' ||
                json?.type === 'dialogue' ||
                finalItems.some((c) => c.role !== undefined);

            if (mode === 'challenges' && !isDialogueResult) {
                const { items, received } = enforceCount(finalItems, resolvedChallengeOpts.count);
                finalItems = items;
                if (resolvedChallengeOpts.difficulty !== 'progressive') {
                    finalItems = finalItems.map((c) => ({
                        ...c,
                        difficulty: resolvedChallengeOpts.difficulty as 'easy' | 'medium' | 'hard',
                    }));
                }
                if (received < resolvedChallengeOpts.count) {
                    showToast(
                        `L'IA a généré ${received} défi${received > 1 ? 's' : ''} au lieu de ${resolvedChallengeOpts.count}.`,
                        'info'
                    );
                }
            } else if (mode === 'dialogue') {
                const expectedTurns = resolvedDialogueOpts.exchanges * 2;
                const { items, received } = enforceCount(finalItems, expectedTurns);
                finalItems = items;
                if (received < expectedTurns) {
                    showToast(
                        `L'IA a généré ${received} réplique${received > 1 ? 's' : ''} au lieu de ${expectedTurns}.`,
                        'info'
                    );
                }
                // Aligner les rôles sur userSpeaker si souhaité (D12)
                if (resolvedDialogueOpts.userSpeaker === 'B') {
                    finalItems = finalItems.map((c, idx) => {
                        const speaker = c.speaker ?? (idx % 2 === 0 ? 'A' : 'B');
                        return {
                            ...c,
                            speaker,
                            role: speaker === 'B' ? 'user' : 'ai',
                        };
                    });
                }
            }

            writeDraft('challenges', finalItems);
            writeDraft('type', isDialogueResult ? 'dialogue' : 'challenges');
            writeDraft('currentIndex', 0);
            writeDraft('result', null);
            writeDraft('showChallengeSettings', false);
            writeDraft('showTopicInput', false);
        } catch (e) {
            if (!isCurrent()) return;
            const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
            handleGenerationError(e, config.provider, online);
        } finally {
            if (isCurrent()) {
                writeDraft('isGenerating', false);
            }
        }
    };

    const generateFromSource = async (mode: 'native' | 'ai' | 'as-is', payload: SourcePayload) => {
        const genId = useLabDraftStore.getState().beginGeneration(genToken);
        const isCurrent = () => useLabDraftStore.getState().isGenerationCurrent(genToken, genId);

        writeDraft('isGenerating', true);
        writeDraft('challenges', []);
        writeDraft('sessionResults', []);
        writeDraft('sessionFinished', false);
        writeDraft('type', 'challenges');
        writeDraft('currentIndex', 0);
        writeDraft('result', null);
        writeDraft('generationError', null);

        // Mémoriser pour "Réessayer" (uniquement les demandes qui passent par l'IA ou "telles quelles")
        if (mode !== 'native') {
            setLastGenerationRequestState({ kind: 'source', mode, payload });
        }

        // Validation du contenu importé : SOURCE_EMPTY / SOURCE_TOO_SHORT (§2.6, C12)
        if (mode !== 'native' && (!payload.editedItems || payload.editedItems.length === 0)) {
            const sourceText = (payload.text || '').trim();
            const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
            if (sourceText.length === 0) {
                handleGenerationError(new Error('Contenu vide'), config.provider, online, 'SOURCE_EMPTY');
                writeDraft('isGenerating', false);
                return;
            }
            if (sourceText.length < 10) {
                handleGenerationError(new Error('Contenu trop court'), config.provider, online, 'SOURCE_TOO_SHORT');
                writeDraft('isGenerating', false);
                return;
            }
        }

        try {
            // « Utiliser les phrases telles quelles » — pas d'IA (D6)
            if (mode === 'as-is') {
                if (payload.editedItems && payload.editedItems.length > 0) {
                    writeDraft(
                        'challenges',
                        payload.editedItems.map((item) => ({
                            text: item.text,
                            translation: item.translation,
                            difficulty: undefined,
                        })),
                    );
                    return;
                }
                const { phrases, ignored } = splitIntoSentencesDetailed(payload.text);
                writeDraft('challenges', phrases.map((p) => ({ text: p, difficulty: undefined })));
                if (ignored > 0) {
                    showToast(
                        `${ignored} phrase${ignored > 1 ? 's' : ''} ignorée${ignored > 1 ? 's' : ''}`,
                        'info',
                    );
                }
                return;
            }

            // Chargement direct des JSON natifs — pas d'IA (D7)
            if (mode === 'native') {
                if (payload.kind === 'shadowing-native') {
                    const phrases = (payload.json as any)?.phrases || [];
                    const mapped = mapShadowingPhrasesToChallenges(phrases);
                    if (payload.editedItems) {
                        const byText = new Map(mapped.map((c) => [c.text, c]));
                        writeDraft(
                            'challenges',
                            payload.editedItems.map((item) => byText.get(item.text) ?? {
                                text: item.text,
                                translation: item.translation,
                            }),
                        );
                    } else {
                        writeDraft('challenges', mapped);
                    }
                } else if (payload.kind === 'coach-native') {
                    const data = payload.json as any;
                    const arr: any[] = Array.isArray(data.content) ? data.content : (data.challenges || []);
                    const validItems = arr.filter((c: any) => typeof c?.text === 'string' && c.text.trim().length > 0);
                    // Modif 4 (D12) : dialogue natif sans role → alternance user/IA (speaker A/B)
                    const isDialogue = data.type === 'dialogue' ||
                        validItems.some((c: any) => c.role !== undefined || c.speaker !== undefined);
                    const challenges = validItems.map((c: any, i: number) => ({
                        text: c.text,
                        phonetic: c.phonetic,
                        focus: c.focus,
                        difficulty: c.difficulty,
                        translation: c.translation,
                        speaker: c.speaker ?? (isDialogue ? (i % 2 === 0 ? 'A' : 'B') : undefined),
                        role: c.role ?? (isDialogue ? (i % 2 === 0 ? 'user' : 'ai') : undefined),
                    }));
                    if (payload.editedItems && !isDialogue) {
                        const byText = new Map(challenges.map((c) => [c.text, c]));
                        writeDraft(
                            'challenges',
                            payload.editedItems.map((item) => byText.get(item.text) ?? {
                                text: item.text,
                                translation: item.translation,
                            }),
                        );
                    } else {
                        writeDraft('challenges', challenges);
                    }
                    if (isDialogue) writeDraft('type', 'dialogue');
                }
                return;
            }

            // Génération IA depuis la source importée (D6)
            const systemPrompt = PRONUNCIATION_COACH_PROMPT;
            const { userPrompt } = buildSourceUserPrompt({
                langName: activeLang,
                label: payload.label,
                text: payload.text,
                count: 10,
            });

            const messages: ChatMessage[] = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
            ];

            const { apiKey, modelName: model, apiUrl: url } = resolveConfig(config);

            const preCheck = runPreChecks(config.provider, apiKey || '', model || '', url || '');
            if (preCheck) {
                writeDraft('generationError', preCheck);
                showToast(preCheck.title, 'error');
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

            const fullResponse = await executeAIRequest(messages, config.provider, apiKey || '', model || '', url || '');
            if (!isCurrent()) return;

            // Validation de la réponse IA — fin de l'échec silencieux
            const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
            if (fullResponse.trim() === '') {
                handleGenerationError(new Error('Réponse vide de l\'IA'), config.provider, online, 'EMPTY_RESPONSE');
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

            const json = extractJsonObject(fullResponse);
            if (!json) {
                const missingJsonCode = classifyMissingJson(fullResponse);
                handleGenerationError(new Error('Aucun JSON dans la réponse de l\'IA'), config.provider, online, missingJsonCode);
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

            const validation = validatePronunciationContent(json);
            if (validation.error) {
                handleGenerationError(new Error(validation.error), config.provider, online, validation.error);
                writeDraft('isGenerating', false);
                writeDraft('currentIndex', 0);
                writeDraft('result', null);
                return;
            }

            writeDraft('challenges', validation.valid);
            writeDraft('type', 'challenges');
            writeDraft('currentIndex', 0);
            writeDraft('result', null);
        } catch (e) {
            if (!isCurrent()) return;
            const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
            handleGenerationError(e, config.provider, online);
        } finally {
            if (isCurrent()) {
                writeDraft('isGenerating', false);
            }
        }
    };

    const upsertSessionResult = (entry: PronunciationSessionResult) => {
        setSessionResults(prev => {
            const filtered = prev.filter(r => r.index !== entry.index);
            return [...filtered, entry].sort((a, b) => a.index - b.index);
        });
    };

    const verifyPronunciation = (transcript: string) => {
        if (!pronunciationChallenges[currentChallengeIndex]) return;
        const target = pronunciationChallenges[currentChallengeIndex].text;
        const similarity = calculateSimilarity(target, transcript);
        let feedback = "";
        let score = Math.round(similarity * 100);
        
        if (score >= 90) feedback = "Excellent ! 🌟";
        else if (score >= 70) feedback = "Très bien ! 👍";
        else if (score >= 50) feedback = "Pas mal, encore un effort. 🤔";
        else feedback = "Essaie encore. 🎧";
        
        setPronunciationResult({ score, feedback });
        setNoSpeech(false);
        upsertSessionResult({
            index: currentChallengeIndex,
            text: target,
            score,
            skipped: false,
        });
    };

    const nextChallenge = () => {
        setPronunciationResult(null);
        setNoSpeech(false);
        if (currentChallengeIndex < pronunciationChallenges.length - 1) {
            setCurrentChallengeIndex(prev => (prev as number) + 1);
        } else {
            setSessionFinished(true);
        }
    };

    const skipChallenge = () => {
        const current = pronunciationChallenges[currentChallengeIndex];
        if (!current) return;
        upsertSessionResult({
            index: currentChallengeIndex,
            text: current.text,
            score: null,
            skipped: true,
        });
        nextChallenge();
    };

    const repeatWeakest = () => {
        const weakIndices = new Set(
            sessionResults
                .filter(r => !r.skipped && r.score !== null && r.score < 70)
                .sort((a, b) => (a.score ?? 100) - (b.score ?? 100))
                .slice(0, 5)
                .map(r => r.index)
        );
        const weakChallenges = pronunciationChallenges.filter((_, idx) => weakIndices.has(idx));
        if (weakChallenges.length === 0) return;

        setPronunciationChallenges(weakChallenges);
        setPronunciationType('challenges');
        setCurrentChallengeIndex(0);
        setPronunciationResult(null);
        setSessionResults([]);
        setSessionFinished(false);
    };

    const restartSession = () => {
        setCurrentChallengeIndex(0);
        setPronunciationResult(null);
        setSessionResults([]);
        setSessionFinished(false);
    };

    const quitPronunciation = () => {
        useLabDraftStore.getState().bumpGeneration(genToken);
        writeDraft('isGenerating', false);
        writeDraft('challenges', []);
        writeDraft('currentIndex', 0);
        writeDraft('result', null);
        writeDraft('sessionResults', []);
        writeDraft('sessionFinished', false);
        writeDraft('noSpeech', false);
        writeDraft('attempt', 0);
    };

    return {
        generationError,
        clearGenerationError,
        noSpeech,
        setNoSpeech,
        clearNoSpeech,
        pronunciationChallenges,
        setPronunciationChallenges,
        pronunciationType,
        setPronunciationType,
        currentChallengeIndex,
        setCurrentChallengeIndex,
        pronunciationResult,
        setPronunciationResult,
        sessionResults,
        sessionFinished,
        isGeneratingChallenges,
        challengePrefs,
        setChallengePrefs,
        challengeTheme,
        setChallengeTheme,
        showChallengeSettings,
        setShowChallengeSettings,
        dialoguePrefs,
        setDialoguePrefs,
        dialogueTopic,
        setDialogueTopic,
        dialogueLevel,
        setDialogueLevel,
        showTopicInput,
        setShowTopicInput,
        generatePronunciationChallenges,
        generateFromSource,
        verifyPronunciation,
        nextChallenge,
        skipChallenge,
        repeatWeakest,
        restartSession,
        quitPronunciation,
        lastGenerationRequest,
        retryLastGeneration,
    };
};
