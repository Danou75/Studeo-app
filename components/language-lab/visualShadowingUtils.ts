// ---------------------------------------------------------------------------
// visualShadowingUtils.ts — Préparation pure du texte pour le Shadowing « Visuel rapide »
// ---------------------------------------------------------------------------

import { detectJsonKind } from './sourceImportUtils';

export const MAX_VISUAL_PHRASES = 200;
const NO_PUNCT_CHUNK_WORDS = 12;

export type VisualSourceKind = 'transcript' | 'list' | 'json';
export type VisualRhythm = 'calm' | 'normal' | 'fast';

export interface VisualPhraseItem {
    id: string;
    text: string;
    translation?: string;
    included: boolean;
}

export interface VisualParseResult {
    items: VisualPhraseItem[];
    totalCount: number;
    truncatedCount: number;
    sourceKind: VisualSourceKind;
}

export const RHYTHM_FACTORS: Record<VisualRhythm, number> = {
    calm: 1.8,
    normal: 1.3,
    fast: 1.0,
};

const RHYTHM_MARGIN_SEC = 0.5;
const MIN_RESPONSE_SEC = 1.5;

// ---------------------------------------------------------------------------
// Helpers internes
// ---------------------------------------------------------------------------

function normalizeForComparison(text: string): string {
    return text
        .replace(/[\u2018\u2019\u02BC`]/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

function stripInlineMarkdown(text: string): string {
    return text
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/_([^_]+)_/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim();
}

function deduplicateConsecutive<T extends { text: string }>(entries: T[]): T[] {
    const out: T[] = [];
    let prevKey = '';
    for (const entry of entries) {
        const key = normalizeForComparison(entry.text);
        if (!key || key === prevKey) continue;
        prevKey = key;
        out.push(entry);
    }
    return out;
}

function buildResult(
    entries: Array<{ text: string; translation?: string }>,
    sourceKind: VisualSourceKind,
): VisualParseResult {
    const cleaned = entries
        .map((e) => ({
            text: e.text.replace(/\s+/g, ' ').trim(),
            translation: e.translation?.replace(/\s+/g, ' ').trim() || undefined,
        }))
        .filter((e) => e.text.length >= 2);

    const deduped = deduplicateConsecutive(cleaned);
    const totalCount = deduped.length;
    const sliced = deduped.slice(0, MAX_VISUAL_PHRASES);
    const truncatedCount = Math.max(0, totalCount - sliced.length);

    return {
        items: sliced.map((e, idx) => ({
            id: `vp-${idx}`,
            text: e.text,
            translation: e.translation,
            included: true,
        })),
        totalCount,
        truncatedCount,
        sourceKind,
    };
}

// ---------------------------------------------------------------------------
// Transcript (en-tête, horodatages, recollement, découpage, doublons)
// ---------------------------------------------------------------------------

const TRANSCRIPT_HEADING_RE = /^##\s+Transcript\b[^\n]*$/im;
const BRACKETED_TIMESTAMP_RE = /\\?\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/g;
const LINE_START_TIMESTAMP_RE = /^\s*\d{1,2}:\d{2}(?::\d{2})?\s*/;
const SENTENCE_SPLIT_RE = /[^.!?…]+[.!?…]*/g;

function chunkWords(line: string, maxWords: number): string[] {
    const words = line.trim().split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) return words.length > 0 ? [words.join(' ')] : [];
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += maxWords) {
        chunks.push(words.slice(i, i + maxWords).join(' '));
    }
    return chunks;
}

/**
 * Prépare un transcript brut pour le mode Visuel rapide :
 * - garde ce qui suit `## Transcript` s'il est présent ;
 * - retire les horodatages (`00:32`, `[00:32]`, `\[00:32]`, `1:02:03`) ;
 * - recolle les lignes et découpe en phrases (ou par groupes de ~12 mots sans ponctuation) ;
 * - fusionne les doublons consécutifs et applique le plafond de 200 phrases.
 */
export function parseVisualTranscript(raw: string): VisualParseResult {
    let body = raw;
    const headingMatch = TRANSCRIPT_HEADING_RE.exec(raw);
    if (headingMatch) {
        body = raw.slice(headingMatch.index + headingMatch[0].length);
    }

    const lines = body
        .split(/\r?\n/)
        .map((line) =>
            stripInlineMarkdown(
                line
                    .replace(BRACKETED_TIMESTAMP_RE, '')
                    .replace(LINE_START_TIMESTAMP_RE, ''),
            ),
        )
        .filter((line) => line.length > 0);

    const joined = lines.join(' ').replace(/\s+/g, ' ').trim();
    if (!joined) return buildResult([], 'transcript');

    const hasPunctuation = /[.!?…]/.test(joined);
    const rawPhrases = hasPunctuation
        ? (joined.match(SENTENCE_SPLIT_RE) || []).map((s) => s.trim())
        : lines.flatMap((line) => chunkWords(line, NO_PUNCT_CHUNK_WORDS));

    return buildResult(
        rawPhrases.map((text) => ({ text })),
        'transcript',
    );
}

// ---------------------------------------------------------------------------
// Listes collées ou .md / .txt
// ---------------------------------------------------------------------------

const TABLE_SEPARATOR_RE = /^\|?\s*[-:]+\s*(\|\s*[-:]+\s*)+\|?$/;
const BULLET_PREFIX_RE = /^[\s]*[-*+•]\s+/;
const NUMBER_PREFIX_RE = /^[\s]*\d+[.)]\s+/;
const PAIR_SEPARATOR_RE = /\s+[—–]\s+|\s+-\s+|\s*:\s+/;

/**
 * Prépare une liste collée ou issue d'un fichier `.md`/`.txt` :
 * une ligne = un élément, sans puces ni numéros, avec reconnaissance
 * des paires `mot — traduction`, `mot : traduction` et tableaux à 2 colonnes.
 */
export function parseVisualList(raw: string): VisualParseResult {
    const cleanedRaw = raw.replace(/```[\s\S]*?```/g, '');
    const entries: Array<{ text: string; translation?: string }> = [];

    for (const rawLine of cleanedRaw.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        if (/^#{1,6}\s+/.test(line) || /^[-*_]{3,}$/.test(line)) continue;
        if (TABLE_SEPARATOR_RE.test(line)) continue;

        // Tableau Markdown à deux colonnes : | mot | traduction |
        if (line.startsWith('|') && line.includes('|', 1)) {
            const cells = line
                .split('|')
                .map((c) => stripInlineMarkdown(c))
                .filter((c) => c.length > 0);
            if (cells.length >= 2) {
                entries.push({ text: cells[0], translation: cells[1] });
                continue;
            }
            if (cells.length === 1) {
                entries.push({ text: cells[0] });
                continue;
            }
        }

        const withoutPrefix = stripInlineMarkdown(
            line.replace(BULLET_PREFIX_RE, '').replace(NUMBER_PREFIX_RE, ''),
        );
        if (!withoutPrefix) continue;

        const sepMatch = PAIR_SEPARATOR_RE.exec(withoutPrefix);
        if (sepMatch && sepMatch.index > 0) {
            const left = withoutPrefix.slice(0, sepMatch.index).trim();
            const right = withoutPrefix.slice(sepMatch.index + sepMatch[0].length).trim();
            if (left && right) {
                entries.push({ text: left, translation: right });
                continue;
            }
        }

        entries.push({ text: withoutPrefix });
    }

    return buildResult(entries, 'list');
}

// ---------------------------------------------------------------------------
// JSON (natif Shadowing, vocabulaire, flashcards)
// ---------------------------------------------------------------------------

function extractFlashcardPair(
    terms: Record<string, string> | undefined,
    targetLang?: string,
): { text: string; translation?: string } | null {
    if (!terms) return null;
    const entries = Object.entries(terms).filter(([, v]) => typeof v === 'string' && v.trim().length > 0);
    if (entries.length === 0) return null;

    if (targetLang) {
        const normTarget = targetLang.toLowerCase().split('-')[0];
        const targetEntry = entries.find(([k]) => k.toLowerCase().split('-')[0] === normTarget);
        if (targetEntry) {
            const other = entries.find(([k]) => k !== targetEntry[0]);
            return { text: targetEntry[1], translation: other?.[1] };
        }
    }

    return { text: entries[0][1], translation: entries[1]?.[1] };
}

/**
 * Importe un JSON (natif Shadowing, vocab-list, flashcards ou générique)
 * sans passer par l'IA.
 */
export function parseVisualJson(rawOrData: string | unknown, targetLang?: string): VisualParseResult {
    let data: any = rawOrData;
    if (typeof rawOrData === 'string') {
        try {
            data = JSON.parse(rawOrData);
        } catch {
            return buildResult([], 'json');
        }
    }
    if (!data || typeof data !== 'object') return buildResult([], 'json');

    const kind = detectJsonKind(data);
    const entries: Array<{ text: string; translation?: string }> = [];

    if (kind === 'shadowing-native') {
        for (const p of data.phrases || []) {
            if (typeof p?.text === 'string') {
                entries.push({ text: p.text, translation: typeof p.translation === 'string' ? p.translation : undefined });
            }
        }
    } else if (kind === 'vocab-list') {
        for (const w of data.words || []) {
            if (typeof w?.word === 'string') {
                entries.push({ text: w.word, translation: typeof w.translation === 'string' ? w.translation : undefined });
            }
        }
        for (const ex of data.expressions || []) {
            if (typeof ex?.expression === 'string') {
                entries.push({
                    text: ex.expression,
                    translation: typeof ex.translation === 'string' ? ex.translation : undefined,
                });
            }
        }
    } else if (kind === 'flashcard') {
        const cards: any[] = Array.isArray(data) ? data : data.cards || [];
        for (const c of cards) {
            const pair = extractFlashcardPair(c?.terms, targetLang);
            if (pair) entries.push(pair);
        }
    } else if (kind === 'coach-native') {
        const arr: any[] = Array.isArray(data.content) ? data.content : data.challenges || [];
        for (const x of arr) {
            const text = x?.text || x?.question;
            if (typeof text === 'string') {
                entries.push({ text, translation: typeof x.translation === 'string' ? x.translation : undefined });
            }
        }
    } else {
        const walk = (o: any, depth = 0) => {
            if (depth > 6 || entries.length >= MAX_VISUAL_PHRASES * 2) return;
            if (typeof o === 'string') {
                entries.push({ text: o });
            } else if (Array.isArray(o)) {
                o.forEach((v) => walk(v, depth + 1));
            } else if (o && typeof o === 'object') {
                Object.values(o).forEach((v) => walk(v, depth + 1));
            }
        };
        walk(data);
    }

    return buildResult(entries, 'json');
}

// ---------------------------------------------------------------------------
// Point d'entrée unifié & estimation de durée
// ---------------------------------------------------------------------------

export function prepareVisualSource(
    raw: string,
    kind?: VisualSourceKind,
    targetLang?: string,
): VisualParseResult {
    const trimmed = raw.trim();
    if (!trimmed) return buildResult([], kind || 'transcript');

    if (kind === 'json') return parseVisualJson(trimmed, targetLang);
    if (kind === 'list') return parseVisualList(trimmed);
    if (kind === 'transcript') return parseVisualTranscript(trimmed);

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
            const parsed = JSON.parse(trimmed);
            return parseVisualJson(parsed, targetLang);
        } catch {
            // Pas du JSON valide : repli sur transcript
        }
    }

    return parseVisualTranscript(trimmed);
}

// ---------------------------------------------------------------------------
// Source commune depuis Labo Shadowing & débits prédéfinis (D7)
// ---------------------------------------------------------------------------

export type LabSourceType = 'theme' | 'list' | 'file' | 'transcript' | 'json';

export interface LabSourcePayload {
    type: LabSourceType;
    /** Texte brut (fichier .md/.txt, transcript, liste collée ou thème) */
    rawText?: string;
    /** Données JSON déjà parsées (pour type === 'json') */
    jsonData?: unknown;
    /** Libellé affiché (nom du fichier, du thème, etc.) */
    label: string;
    /** Langue cible (pour l'extraction de paires dans les flashcards JSON) */
    targetLang?: string;
}

/**
 * Indique si une saisie texte comporte plusieurs lignes non vides (D4 :
 * multiligne = liste lue telle quelle, monoligne = thème à générer par l'IA).
 */
export function isMultilineInput(text: string): boolean {
    return text
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0).length > 1;
}

/**
 * Transforme une source choisie sur l'écran Labo Shadowing en phrases
 * prêtes pour le mode Visuel rapide. Pour `theme`, renvoie un résultat vide
 * (les phrases sont générées de façon asynchrone par l'IA).
 */
export function prepareFromLabSource(source: LabSourcePayload): VisualParseResult {
    switch (source.type) {
        case 'transcript':
            return parseVisualTranscript(source.rawText || '');
        case 'file':
        case 'list':
            return parseVisualList(source.rawText || '');
        case 'json':
            return parseVisualJson(source.jsonData ?? source.rawText ?? '', source.targetLang);
        case 'theme':
        default:
            return buildResult([], 'list');
    }
}

export type VisualRatePreset = 'slow' | 'normal' | 'fast';

export const VISUAL_RATE_PRESETS: Record<VisualRatePreset, number> = {
    slow: 0.70,
    normal: 0.85,
    fast: 1.05,
};

/**
 * Ramène une vitesse enregistrée (ex. ancien curseur 0,65–1,2) au palier
 * Lent / Normal / Rapide le plus proche (D7).
 */
export function snapVisualRate(rate: number | undefined | null): number {
    if (typeof rate !== 'number' || !Number.isFinite(rate)) {
        return VISUAL_RATE_PRESETS.normal;
    }
    let closest = VISUAL_RATE_PRESETS.normal;
    let bestDiff = Infinity;
    for (const preset of Object.values(VISUAL_RATE_PRESETS)) {
        const diff = Math.abs(rate - preset);
        if (diff < bestDiff) {
            bestDiff = diff;
            closest = preset;
        }
    }
    return closest;
}

/**
 * Estime la durée de lecture d'une phrase en secondes (~13 caractères/s à vitesse 1.0).
 */
export function estimatePhraseSpeechSeconds(text: string, rate = 0.85): number {
    const safeRate = Math.max(0.4, Math.min(2.0, rate));
    const baseSec = Math.max(0.9, text.trim().length / (13 * safeRate));
    return baseSec;
}

/**
 * Calcule le temps de réponse accordé à l'utilisateur (D5) :
 * durée lue × facteur + 0,5 s, minimum 1,5 s.
 */
export function computeResponseSeconds(speechSec: number, rhythm: VisualRhythm): number {
    return Math.max(MIN_RESPONSE_SEC, speechSec * RHYTHM_FACTORS[rhythm] + RHYTHM_MARGIN_SEC);
}

/**
 * Regroupe les lignes d'introduction (0..introEndIndex) en une seule phrase
 * lue d'un seul tenant, et retourne le reste comme phrases d'exercice.
 */
export function buildVisualIntroAndExercises(
    items: VisualPhraseItem[],
    introEndIndex: number,
): { introPhrase: VisualPhraseItem | null; exercisePhrases: VisualPhraseItem[] } {
    if (introEndIndex < 0 || items.length === 0) {
        return { introPhrase: null, exercisePhrases: items };
    }

    const clampedEnd = Math.min(introEndIndex, items.length - 1);
    const introSlice = items.slice(0, clampedEnd + 1).filter((i) => i.included);
    const exercisePhrases = items.slice(clampedEnd + 1);

    if (introSlice.length === 0) {
        return { introPhrase: null, exercisePhrases };
    }

    const translations = introSlice
        .map((i) => i.translation?.trim())
        .filter((t): t is string => Boolean(t));

    const introPhrase: VisualPhraseItem = {
        id: 'vp-intro',
        text: introSlice.map((i) => i.text.trim()).join(' '),
        translation: translations.length > 0 ? translations.join(' ') : undefined,
        included: true,
    };

    return { introPhrase, exercisePhrases };
}

/**
 * Estime la durée totale de la séance (en secondes) pour les phrases retenues.
 */
export function estimateVisualSessionSeconds(
    items: VisualPhraseItem[],
    opts: { rate: number; rhythm: VisualRhythm; repetitions: number; introText?: string },
): number {
    const active = items.filter((i) => i.included);
    const hasIntro = Boolean(opts.introText && opts.introText.trim().length > 0);
    if (active.length === 0 && !hasIntro) return 0;

    let total = 3; // décompte 3-2-1
    if (hasIntro && opts.introText) {
        total += estimatePhraseSpeechSeconds(opts.introText, opts.rate);
    }
    for (const item of active) {
        const speech = estimatePhraseSpeechSeconds(item.text, opts.rate);
        const response = computeResponseSeconds(speech, opts.rhythm);
        total += (speech + response) * opts.repetitions;
    }
    return Math.round(total);
}
