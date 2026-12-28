import { executeAIRequest, resolveConfig, ChatMessage } from '../../services/conversationService';

export interface ShadowingPhrase {
    id: string;
    text: string;
    translation: string;
    phonetic?: string;
    priority: boolean;
    isRepetition?: boolean;
}

export type SessionDuration = 10 | 15 | 20;
export type ShadowingLevel = 'débutant' | 'intermédiaire' | 'avancé';

export const DURATION_TO_PHRASE_COUNT: Record<SessionDuration, number> = { 10: 12, 15: 18, 20: 24 };
export const DURATION_TO_BASE_PHRASES: Record<SessionDuration, number> = { 10: 8, 15: 12, 20: 16 };

const LANG_NAME_MAP: Record<string, string> = {
    en: 'anglais',
    it: 'italien',
    es: 'espagnol',
    pt: 'portugais',
    de: 'allemand',
    tr: 'turc',
    fr: 'français',
};

export function getShadowingTargetLangName(activeLang: string): string {
    return LANG_NAME_MAP[activeLang.split('-')[0].toLowerCase()] || activeLang;
}

export const buildShadowingSystemPrompt = (targetLang: string): string => `
Tu es un expert en linguistique appliquée et en techniques de shadowing pour l'apprentissage des langues.
Langue cible : ${targetLang}.

RÔLE : Générer des expressions optimisées pour l'entraînement au shadowing — prosodie, rythme et intonation naturels.

RÈGLES :
1. Retourne UNIQUEMENT un objet JSON valide, sans markdown ni texte autour.
2. Phrases naturelles de locuteur natif, style oral (contractions, liaisons).
3. Varie les structures : affirmations, questions, exclamations, négations.
4. Marque "priority": true pour les 3–4 expressions les plus fréquentes et pédagogiques (méritant répétition).
5. "phonetic" optionnel mais bienvenu pour les sons complexes.

FORMAT JSON STRICT :
{
  "theme": "...",
  "targetLanguage": "${targetLang}",
  "level": "débutant|intermédiaire|avancé",
  "phrases": [
    {
      "text": "Phrase naturelle en ${targetLang}",
      "translation": "Traduction française naturelle",
      "phonetic": "Transcription phonétique optionnelle",
      "priority": true
    }
  ]
}
`;

export const buildShadowingUserPrompt = (
    theme: string,
    level: ShadowingLevel,
    count: number,
): string => {
    const levelDesc = {
        'débutant': `Niveau DÉBUTANT (A1–A2) : phrases COURTES (3–7 mots), vocabulaire très fréquent, structures simples.`,
        'intermédiaire': `Niveau INTERMÉDIAIRE (B1–B2) : phrases MOYENNES (8–14 mots), expressions idiomatiques, rythme naturel.`,
        'avancé': `Niveau AVANCÉ (C1) : phrases LONGUES et complexes (15+ mots), tournures natives, rythme soutenu.`,
    }[level];

    return `Génère EXACTEMENT ${count} expressions pour le thème : "${theme}".
${levelDesc}

Marque "priority": true sur les ${Math.max(3, Math.ceil(count * 0.35))} expressions les plus utiles — celles que l'apprenant doit maîtriser et que l'on répétera en fin de session.

Retourne le JSON strictement conforme au format.`;
};

export const buildShadowingContextUserPrompt = (
    context: string,
    count: number,
    level: ShadowingLevel,
    sourceLabel: string,
): string => {
    const levelDesc = {
        'débutant': 'Niveau DÉBUTANT (A1–A2) : phrases COURTES (3–7 mots).',
        'intermédiaire': 'Niveau INTERMÉDIAIRE (B1–B2) : phrases MOYENNES (8–14 mots).',
        'avancé': 'Niveau AVANCÉ (C1) : phrases LONGUES (15+ mots).',
    }[level];

    return `Source : ${sourceLabel}
${levelDesc}

VOICI LE CONTENU SOURCE :
---
${context.substring(0, 5000)}
---

Instructions :
- Extrais ou adapte les expressions les plus naturelles et phonétiquement intéressantes.
- Génère EXACTEMENT ${count} phrases idiomatiques optimisées pour le shadowing.
- Marque "priority": true sur les ${Math.max(3, Math.ceil(count * 0.35))} expressions les plus utiles.
- Respecte la langue du contenu source.

Retourne le JSON strictement conforme au format.`;
};

export function parseShadowingPhrasesResponse(raw: string): ShadowingPhrase[] {
    let jsonStr = '';
    const codeBlock = raw.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (codeBlock) jsonStr = codeBlock[1];
    if (!jsonStr) {
        const m = raw.match(/\{[\s\S]*\}/);
        if (m) jsonStr = m[0];
    }
    if (!jsonStr) throw new Error('Pas de JSON valide.');

    const parsed = JSON.parse(jsonStr);
    return (parsed.phrases ?? [])
        .map((p: any, i: number) => ({
            id: `phrase-${i}`,
            text: String(p.text ?? ''),
            translation: String(p.translation ?? ''),
            phonetic: p.phonetic ? String(p.phonetic) : undefined,
            priority: p.priority === true,
            isRepetition: false,
        }))
        .filter((p: ShadowingPhrase) => p.text.trim().length > 0);
}

export interface GenerateShadowingParams {
    theme: string;
    level: ShadowingLevel;
    targetLangName: string;
    baseCount: number;
    config: any;
    sourceContext?: { text: string; label: string };
}

/**
 * Génère les phrases de shadowing via l'IA pour les deux modes (Classique et Visuel rapide).
 */
export async function generateShadowingPhrases({
    theme,
    level,
    targetLangName,
    baseCount,
    config,
    sourceContext,
}: GenerateShadowingParams): Promise<ShadowingPhrase[]> {
    const messages: ChatMessage[] = [
        { role: 'system', content: buildShadowingSystemPrompt(targetLangName) },
        {
            role: 'user',
            content: sourceContext
                ? buildShadowingContextUserPrompt(sourceContext.text, baseCount, level, sourceContext.label)
                : buildShadowingUserPrompt(theme, level, baseCount),
        },
    ];

    const { apiKey, modelName, apiUrl } = resolveConfig(config);
    const raw = await executeAIRequest(messages, config.provider, apiKey, modelName, apiUrl);
    return parseShadowingPhrasesResponse(raw);
}
