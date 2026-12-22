// ---------------------------------------------------------------------------
// sourceImportUtils.ts — Fonctions pures partagées d'import de contenu
//
// Extrait à l'identique du Shadowing (ShadowingLabTab.tsx) pour éviter une
// troisième copie dans le Coach de prononciation. Comportement du Shadowing
// préservé (tests de caractérisation : test/utils/sourceImportUtils.test.ts).
//
// Nouveaux types reconnus (coach) : 'coach-native' et 'shadowing-native'
// (chargement direct sans IA) ; 'vocab-list', 'flashcard', 'generic' passent
// par l'IA ou par "telles quelles" (D6, D7, §2.8).
// ---------------------------------------------------------------------------

export type JsonKind =
  | 'coach-native'   // { type?, content: [...] } ou { challenges: [...] }
  | 'shadowing-native' // { phrases: [{ text, … }] }
  | 'vocab-list'     // { words: [...], expressions: [...] }
  | 'flashcard'      // [{ terms: {...} }] ou { cards: [...] }
  | 'generic';       // objet inconnu : toutes les chaînes vont à l'IA

// ---------------------------------------------------------------------------
// Markdown → texte plat (copie à l'identique du Shadowing)
// ---------------------------------------------------------------------------

export function parseMdContent(raw: string): string {
    return raw
        .replace(/```[\s\S]*?```/g, '').replace(/`[^`]+`/g, '')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/_([^_]+)_/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^[\s]*[-*+]\s+/gm, '').replace(/^[\s]*\d+\.\s+/gm, '')
        .replace(/\|/g, ' ').replace(/^[-*_]{3,}$/gm, '')
        .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------------------------------------------------------------------------
// Détection du type de JSON
// ---------------------------------------------------------------------------

export function detectJsonKind(data: any): JsonKind {
    // coach-native : { type, content } ou { challenges }
    if (data && !Array.isArray(data)) {
        if ((data.content && Array.isArray(data.content)) ||
            (data.challenges && Array.isArray(data.challenges))) {
            return 'coach-native';
        }
        if (data.type === 'dialogue' && Array.isArray(data.content)) {
            return 'coach-native';
        }
    }
    // shadowing-native : { phrases: [{ text, … }] }
    if (Array.isArray(data?.phrases) && typeof data.phrases[0]?.text === 'string') return 'shadowing-native';
    // vocab-list : { words } ou { expressions }
    if ((Array.isArray(data?.words) && data.words.length > 0) ||
        (Array.isArray(data?.expressions) && data.expressions.length > 0)) return 'vocab-list';
    // flashcard : [{ terms }] ou { cards: [{ terms }] }
    const cards = Array.isArray(data) ? data : data?.cards;
    if (Array.isArray(cards) && cards?.[0]?.terms) return 'flashcard';
    return 'generic';
}

// ---------------------------------------------------------------------------
// JSON → texte de contexte pour l'IA (copie à l'identique du Shadowing)
// ---------------------------------------------------------------------------

export function jsonToContextText(data: any, kind: JsonKind): string {
    if (kind === 'vocab-list') {
        const lines: string[] = [];
        if (data.theme) lines.push(`# ${data.theme}\n`);
        (data.words || []).forEach((w: any) => {
            lines.push(`- **${w.word}** — ${w.translation}`);
            if (w.example) lines.push(`  *${w.example}*`);
        });
        (data.expressions || []).forEach((ex: any) => {
            lines.push(`- **${ex.expression}** — ${ex.translation}`);
            if (ex.example) lines.push(`  *${ex.example}*`);
        });
        return lines.join('\n');
    }
    if (kind === 'flashcard') {
        const arr: any[] = Array.isArray(data) ? data : (data.cards || []);
        return arr.slice(0, 120).map((c: any) => {
            const v = (Object.values(c.terms || {}) as string[]).filter(Boolean);
            return v.length >= 2 ? `- **${v[0]}** — ${v[1]}` : `- ${v.join(' ')}`;
        }).join('\n');
    }
    // coach-native / shadowing-native / generic : marche récursive sur les chaînes
    const strs: string[] = [];
    const walk = (o: any, d = 0) => {
        if (d > 6 || strs.length > 300) return;
        if (typeof o === 'string' && o.length > 2 && o.length < 400) strs.push(o);
        else if (Array.isArray(o)) o.forEach(v => walk(v, d + 1));
        else if (typeof o === 'object' && o) Object.values(o).forEach(v => walk(v, d + 1));
    };
    walk(data);
    return strs.map(s => `- ${s}`).join('\n');
}

// ---------------------------------------------------------------------------
// Aperçu JSON (extraite de la logique inline du Shadowing)
// ---------------------------------------------------------------------------

export interface JsonPreview {
    kind: JsonKind;
    items: string[];   // premiers éléments lisibles, pour l'affichage
}

export function buildJsonPreview(data: any, kind: JsonKind): JsonPreview {
    let items: string[] = [];
    if (kind === 'coach-native') {
        const arr: any[] = Array.isArray(data.content) ? data.content : (data.challenges || []);
        items = arr.slice(0, 4).map((x: any) => x?.text || x?.question || String(x));
    } else if (kind === 'shadowing-native') {
        items = (data.phrases || []).slice(0, 4).map((p: any) => p.text);
    } else if (kind === 'vocab-list') {
        items = [
            ...(data.words || []).slice(0, 2).map((w: any) => w.word),
            ...(data.expressions || []).slice(0, 2).map((x: any) => x.expression),
        ];
    } else if (kind === 'flashcard') {
        const c: any[] = Array.isArray(data) ? data : (data.cards || []);
        items = c.slice(0, 4).map((x: any) => (Object.values(x.terms || {})[0] as string) || '');
    } else {
        // generic : marche récursive limitée
        const s: string[] = [];
        const w = (o: any, d = 0) => {
            if (d > 3 || s.length > 4) return;
            if (typeof o === 'string' && o.length > 2) s.push(o);
            else if (Array.isArray(o)) o.forEach(x => w(x, d + 1));
            else if (typeof o === 'object' && o) Object.values(o).forEach(v => w(v, d + 1));
        };
        w(data); items = s.slice(0, 4);
    }
    return { kind, items: items.filter(Boolean) };
}

// ---------------------------------------------------------------------------
// Lecture de fichier d'import (FileReader) avec validations (C2)
// ---------------------------------------------------------------------------

export const MAX_IMPORT_SIZE = 1024 * 1024; // 1 Mo (R5, V9)
export const SOURCE_IMPORT_MAX_CHARS = 5000; // plafond envoyé à l'IA (D11)

export type ImportErrorCode = 'FILE_TOO_LARGE' | 'FILE_WRONG_TYPE' | 'FILE_EMPTY' | 'FILE_UNREADABLE' | 'JSON_FILE_INVALID';

export interface ImportError {
    code: ImportErrorCode;
    message: string;
}

export interface FileReadResult {
    text: string;
    error: ImportError | null;
}

const ACCEPTED_EXTENSIONS = ['.md', '.txt', '.json'];

export function readTextFile(file: File): Promise<FileReadResult> {
    return new Promise((resolve) => {
        // 1. taille (avant lecture, R5)
        if (file.size > MAX_IMPORT_SIZE) {
            resolve({
                text: '',
                error: {
                    code: 'FILE_TOO_LARGE',
                    message: `« ${file.name} » dépasse la taille maximale de 1 Mo.`,
                },
            });
            return;
        }
        // 2. type (R6)
        const name = file.name.toLowerCase();
        if (!ACCEPTED_EXTENSIONS.some(ext => name.endsWith(ext))) {
            resolve({
                text: '',
                error: {
                    code: 'FILE_WRONG_TYPE',
                    message: `« ${file.name} » n'est pas un fichier ${ACCEPTED_EXTENSIONS.join(' / ')}.`,
                },
            });
            return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const raw = (ev.target?.result as string) || '';
            // 3. illisible : caractère de remplacement U+FFFD en masse (R6)
            const replacementCount = (raw.match(/\uFFFD/g) || []).length;
            if (replacementCount > 0 && replacementCount / raw.length > 0.05) {
                resolve({
                    text: '',
                    error: {
                        code: 'FILE_UNREADABLE',
                        message: `Le fichier « ${file.name} » n'a pas pu être lu (encodage inattendu ou corrompu).`,
                    },
                });
                return;
            }
            // 4. vide (R7)
            if (raw.trim().length === 0) {
                resolve({
                    text: '',
                    error: {
                        code: 'FILE_EMPTY',
                        message: `« ${file.name} » ne contient aucun texte.`,
                    },
                });
                return;
            }
            resolve({ text: raw, error: null });
        };
        reader.onerror = () => {
            resolve({
                text: '',
                error: {
                    code: 'FILE_UNREADABLE',
                    message: `Le fichier « ${file.name} » n'a pas pu être lu.`,
                },
            });
        };
        reader.readAsText(file);
    });
}

// ---------------------------------------------------------------------------
// Nettoyage d'un transcript collé (horodatages YouTube, lignes vides) (C2)
// ---------------------------------------------------------------------------

const TIMESTAMP_PREFIX = /^\d{1,2}:\d{2}(:\d{2})?\s*/;

export function cleanTranscript(raw: string): string {
    return raw
        .split('\n')
        .map((line) => line.replace(TIMESTAMP_PREFIX, '').trim())
        .filter((line) => line.length > 0)
        .join('\n');
}

// ---------------------------------------------------------------------------
// Découpage en phrases sans lookbehind (D10, R12, R13)
// ---------------------------------------------------------------------------

export const MAX_SOURCE_PHRASES = 75;

const SENTENCE_SPLIT = /[^.!?…\n]+[.!?…]*/g;

export function splitIntoSentences(text: string): string[] {
    return splitIntoSentencesDetailed(text).phrases;
}

export interface SplitSentencesResult {
    phrases: string[];
    ignored: number; // trop courtes, trop longues, doublons ou au-delà du plafond MAX_SOURCE_PHRASES
}

/**
 * Découpage détaillé (R13) : renvoie les phrases retenues et le nombre de
 * phrases ignorées (longueur hors 3–200, doublons, plafond MAX_SOURCE_PHRASES).
 * Sans lookbehind (D10).
 */
export function splitIntoSentencesDetailed(text: string): SplitSentencesResult {
    const candidates = (text.match(SENTENCE_SPLIT) || []).map((p) => p.trim());
    const lengthOk = candidates.filter((p) => p.length >= 3 && p.length <= 200);

    const seen = new Set<string>();
    const unique: string[] = [];
    for (const p of lengthOk) {
        if (!seen.has(p)) {
            seen.add(p);
            unique.push(p);
        }
    }

    const phrases = unique.slice(0, MAX_SOURCE_PHRASES);
    const ignored = candidates.length - phrases.length;
    return { phrases, ignored };
}

