import { describe, it, expect, vi, afterEach } from 'vitest';
import {
    parseMdContent,
    detectJsonKind,
    jsonToContextText,
    buildJsonPreview,
    splitIntoSentencesDetailed,
    cleanTranscript,
    splitIntoSentences,
    readTextFile,
    MAX_SOURCE_PHRASES,
} from '../../components/language-lab/sourceImportUtils';

// Tests sur le module partagé extrait du Shadowing (C1 / C2 / C4).
// Les caractères de caractérisation d'origine (A5) vérifient maintenant le
// module réellement importé par le Shadowing et le Coach.

// ---------------------------------------------------------------------------
// parseMdContent
// ---------------------------------------------------------------------------

describe('caractérisation : parseMdContent (Shadowing)', () => {
    it('retire les blocs de code fence', () => {
        expect(parseMdContent('texte ```js\ncode\n``` suite')).toBe('texte suite');
    });

    it('retire le code inline', () => {
        expect(parseMdContent('a `code` b')).toBe('a b');
    });

    it('retire les marques de titre mais garde le texte', () => {
        expect(parseMdContent('# Titre\ncontenu')).toBe('Titre\ncontenu');
    });

    it('décore le gras, l\'italique et le souligné', () => {
        expect(parseMdContent('**gras** et *italique* et _souligné_')).toBe('gras et italique et souligné');
    });

    it('garde le texte des liens, retire le marqueur', () => {
        expect(parseMdContent('[lien](http://exemple.com)')).toBe('lien');
    });

    it('retire les marques de puce mais garde le texte', () => {
        expect(parseMdContent('- item1\n* item2\n+ item3')).toBe('item1\nitem2\nitem3');
    });

    it('retire les marques de liste numérotée mais garde le texte', () => {
        expect(parseMdContent('1. un\n2. deux')).toBe('un\ndeux');
    });

    it('traite les tableaux (| → espace, y compris la ligne de séparateur)', () => {
        expect(parseMdContent('| fr | en |\n|---|---|\n| Bonjour | Hello |')).toBe('fr en \n --- --- \n Bonjour Hello');
    });

    it('réduit les espaces multiples et les sauts de ligne excessifs', () => {
        expect(parseMdContent('a    b\tc\n\n\n\nd')).toBe('a b c\n\nd');
    });

    it('trim les bords et gère la chaîne vide', () => {
        expect(parseMdContent('')).toBe('');
        expect(parseMdContent('   ')).toBe('');
    });
});

// ---------------------------------------------------------------------------
// detectJsonKind
// ---------------------------------------------------------------------------

describe('caractérisation : detectJsonKind (Shadowing)', () => {
    it('reconnaît le format natif (phrases avec text)', () => {
        expect(detectJsonKind({ phrases: [{ text: 'Bonjour' }] })).toBe('shadowing-native');
    });

    it('reconnaît le format natif coach (content ou challenges)', () => {
        expect(detectJsonKind({ content: [{ text: 'Bonjour' }] })).toBe('coach-native');
        expect(detectJsonKind({ challenges: [{ text: 'Bonjour' }] })).toBe('coach-native');
    });

    it('ne reconnaît pas un natif sans phrases[0].text', () => {
        expect(detectJsonKind({ phrases: [] })).toBe('generic');
        expect(detectJsonKind({ phrases: [{}] })).toBe('generic');
    });

    it('reconnaît le vocab-list via words', () => {
        expect(detectJsonKind({ words: [{ word: 'Bonjour' }] })).toBe('vocab-list');
    });

    it('reconnaît le vocab-list via expressions', () => {
        expect(detectJsonKind({ expressions: [{ expression: 'Bonjour' }] })).toBe('vocab-list');
    });

    it('reconnaît le flashcard (tableau de cartes)', () => {
        expect(detectJsonKind([{ terms: { fr: 'Bonjour', en: 'Hello' } }])).toBe('flashcard');
    });

    it('reconnaît le flashcard (objet avec cards)', () => {
        expect(detectJsonKind({ cards: [{ terms: { fr: 'Bonjour' } }] })).toBe('flashcard');
    });

    it('classifie un objet inconnu en generic', () => {
        expect(detectJsonKind({ foo: 'bar' })).toBe('generic');
    });

    it('classifie null et undefined en generic', () => {
        expect(detectJsonKind(null)).toBe('generic');
        expect(detectJsonKind(undefined)).toBe('generic');
    });
});

// ---------------------------------------------------------------------------
// jsonToContextText
// ---------------------------------------------------------------------------

describe('caractérisation : jsonToContextText (Shadowing)', () => {
    it('formate un vocab-list avec theme, words et expressions', () => {
        const data = {
            theme: 'Salutations',
            words: [{ word: 'Bonjour', translation: 'Hello' }],
            expressions: [{ expression: 'Comment ça va', translation: 'How are you' }],
        };
        expect(jsonToContextText(data, 'vocab-list')).toBe(
            '# Salutations\n\n- **Bonjour** — Hello\n- **Comment ça va** — How are you'
        );
    });

    it('formate un flashcard sous forme de tableau (limité à 120)', () => {
        const data = [
            { terms: { fr: 'Bonjour', en: 'Hello' } },
            { terms: { fr: 'Merci', en: 'Thanks' } },
        ];
        expect(jsonToContextText(data, 'flashcard')).toBe(
            '- **Bonjour** — Hello\n- **Merci** — Thanks'
        );
    });

    it('formate un generic en marchant récursivement les chaînes', () => {
        const data = { a: 'une chaîne', b: { c: 'autre', d: { e: 'encore une' } } };
        expect(jsonToContextText(data, 'generic')).toBe(
            '- une chaîne\n- autre\n- encore une'
        );
    });

    it('ignore les chaînes trop courtes / trop longues et la profondeur > 6 (generic)', () => {
        const data = { a: 'ab', b: 'x'.repeat(401), c: { d: { e: { f: { g: { h: { i: 'profondeur 7' } } } } } } };
        expect(jsonToContextText(data, 'generic')).toBe('');
    });
});

// ---------------------------------------------------------------------------
// cleanTranscript
// ---------------------------------------------------------------------------

describe('cleanTranscript (nouveau)', () => {
    it('ignore les lignes d\'horodatage seules', () => {
        expect(cleanTranscript('0:12\n1:02:45\nBonjour le monde')).toBe('Bonjour le monde');
    });

    it('retire le préfixe horodatage d\'une ligne et garde le texte', () => {
        expect(cleanTranscript('0:12 Bonjour le monde\n1:05 Comment ça va ?')).toBe('Bonjour le monde\nComment ça va ?');
    });

    it('ignore les lignes vides', () => {
        expect(cleanTranscript('Bonjour\n\n\nLe monde')).toBe('Bonjour\nLe monde');
    });

    it('gère la chaîne vide', () => {
        expect(cleanTranscript('')).toBe('');
    });
});

// ---------------------------------------------------------------------------
// splitIntoSentences (sans lookbehind, D10)
// ---------------------------------------------------------------------------

describe('splitIntoSentencesDetailed (R13)', () => {
    it('compte les phrases ignorées (longueur, doublons, plafond)', () => {
        const text = 'a. Hello. Hello. ' + 'x'.repeat(201) + '. Bonjour.';
        const { phrases, ignored } = splitIntoSentencesDetailed(text);
        expect(phrases).toEqual(['Hello.', 'Bonjour.']);
        expect(ignored).toBe(3);
    });

    it(`plafonne à ${MAX_SOURCE_PHRASES} phrases et compte le surplus comme ignoré`, () => {
        const text = Array.from({ length: 80 }, (_, i) => `Phrase ${i}.`).join(' ');
        const { phrases, ignored } = splitIntoSentencesDetailed(text);
        expect(phrases).toHaveLength(MAX_SOURCE_PHRASES);
        expect(ignored).toBe(80 - MAX_SOURCE_PHRASES);
    });

    it('compte correctement les phrases ignorées pour 76 et 200 phrases', () => {
        const text76 = Array.from({ length: 76 }, (_, i) => `Phrase ${i}.`).join(' ');
        const res76 = splitIntoSentencesDetailed(text76);
        expect(res76.phrases).toHaveLength(MAX_SOURCE_PHRASES);
        expect(res76.ignored).toBe(76 - MAX_SOURCE_PHRASES);

        const text200 = Array.from({ length: 200 }, (_, i) => `Phrase ${i}.`).join(' ');
        const res200 = splitIntoSentencesDetailed(text200);
        expect(res200.phrases).toHaveLength(MAX_SOURCE_PHRASES);
        expect(res200.ignored).toBe(200 - MAX_SOURCE_PHRASES);
    });
});

describe('splitIntoSentences (nouveau)', () => {
    it('découpe sur . ! ? … et retours à la ligne', () => {
        expect(splitIntoSentences('Bonjour le monde. Comment ça va? Très bien…')).toEqual(
            ['Bonjour le monde.', 'Comment ça va?', 'Très bien…']
        );
    });

    it('filtre les phrases trop courtes (< 3) et trop longues (> 200)', () => {
        // 'a.' (2 chars) filtré ; 'BB.' (3 chars) conservé ; le très long filtré
        expect(splitIntoSentences('a. BB. ' + 'x'.repeat(201) + '. Une phrase de longueur normale ici.')).toEqual(
            ['BB.', 'Une phrase de longueur normale ici.']
        );
    });

    it('dédouble les phrases identiques', () => {
        expect(splitIntoSentences('Même phrase. Même phrase. Autre.')).toEqual(['Même phrase.', 'Autre.']);
    });

    it(`plafonne à ${MAX_SOURCE_PHRASES} phrases`, () => {
        const long = 'Phrase. '.repeat(85);
        expect(splitIntoSentences(long).length).toBeLessThanOrEqual(MAX_SOURCE_PHRASES);
    });

    it('n\'utilise pas de lookbehind (compatible Safari ancien)', () => {
        // Si une regex à lookbehind était utilisée, cette entrée pourrait planter certains moteurs.
        expect(() => splitIntoSentences('Test. Deuxième? Troisième.')).not.toThrow();
    });

    it('gère la chaîne vide', () => {
        expect(splitIntoSentences('')).toEqual([]);
    });
});

// ---------------------------------------------------------------------------
// readTextFile (taille, type, vide, illisible, onerror)
// ---------------------------------------------------------------------------

describe('readTextFile (nouveau)', () => {
    it('rejette un fichier trop gros (> 1 Mo)', async () => {
        const big = 'x'.repeat(1024 * 1024 + 1);
        const file = new File([big], 'gros.md', { type: 'text/markdown' });
        const result = await readTextFile(file);
        expect(result.error?.code).toBe('FILE_TOO_LARGE');
        expect(result.text).toBe('');
    });

    it('rejette un mauvais type (.pdf)', async () => {
        const file = new File(['contenu'], 'doc.pdf', { type: 'application/pdf' });
        const result = await readTextFile(file);
        expect(result.error?.code).toBe('FILE_WRONG_TYPE');
    });

    it('rejette un fichier vide', async () => {
        const file = new File([''], 'vide.md', { type: 'text/markdown' });
        const result = await readTextFile(file);
        expect(result.error?.code).toBe('FILE_EMPTY');
    });

    it('rejette un fichier illisible (U+FFFD en masse)', async () => {
        const file = new File(['\uFFFD'.repeat(20) + 'abc'], 'corrompu.md', { type: 'text/markdown' });
        const result = await readTextFile(file);
        expect(result.error?.code).toBe('FILE_UNREADABLE');
        expect(result.text).toBe('');
    });

    it('gère l\'erreur du FileReader (onerror) → FILE_UNREADABLE', async () => {
        class FailingFileReader {
            onload: ((e: any) => void) | null = null;
            onerror: (() => void) | null = null;
            readAsText() { setTimeout(() => this.onerror && this.onerror(), 0); }
        }
        vi.stubGlobal('FileReader', FailingFileReader as any);
        try {
            const file = new File(['Texte'], 'test.md', { type: 'text/markdown' });
            const result = await readTextFile(file);
            expect(result.error?.code).toBe('FILE_UNREADABLE');
            expect(result.text).toBe('');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('lit un .md valide', async () => {
        const file = new File(['# Titre\n\nContenu du fichier.'], 'test.md', { type: 'text/markdown' });
        const result = await readTextFile(file);
        expect(result.error).toBeNull();
        expect(result.text).toContain('Contenu du fichier');
    });

    it('lit un .txt valide', async () => {
        const file = new File(['Juste du texte.'], 'test.txt', { type: 'text/plain' });
        const result = await readTextFile(file);
        expect(result.error).toBeNull();
        expect(result.text).toBe('Juste du texte.');
    });

    it('lit un .json valide', async () => {
        const file = new File(['{"cle":"valeur"}'], 'test.json', { type: 'application/json' });
        const result = await readTextFile(file);
        expect(result.error).toBeNull();
        expect(result.text).toBe('{"cle":"valeur"}');
    });
});

describe('caractérisation : aperçu JSON (Shadowing)', () => {
    it('prend les 4 premiers textes pour le natif', () => {
        const data = { phrases: [{ text: 'un' }, { text: 'deux' }, { text: 'trois' }, { text: 'quatre' }, { text: 'cinq' }] };
        expect(buildJsonPreview(data, 'shadowing-native').items).toEqual(['un', 'deux', 'trois', 'quatre']);
    });

    it('prend les 4 premiers textes pour le natif coach', () => {
        const data = { content: [{ text: 'un' }, { text: 'deux' }, { text: 'trois' }, { text: 'quatre' }, { text: 'cinq' }] };
        expect(buildJsonPreview(data, 'coach-native').items).toEqual(['un', 'deux', 'trois', 'quatre']);
    });

    it('prend 2 mots + 2 expressions pour le vocab-list', () => {
        const data = {
            words: [{ word: 'a' }, { word: 'b' }, { word: 'c' }],
            expressions: [{ expression: 'x' }, { expression: 'y' }, { expression: 'z' }],
        };
        expect(buildJsonPreview(data, 'vocab-list').items).toEqual(['a', 'b', 'x', 'y']);
    });

    it('prend les 4 premiers premiers termes pour le flashcard', () => {
        const data = [
            { terms: { fr: 'un' } },
            { terms: { fr: 'deux' } },
            { terms: { fr: 'trois' } },
        ];
        expect(buildJsonPreview(data, 'flashcard').items).toEqual(['un', 'deux', 'trois']);
    });

    it('marche récursivement (profondeur 3, max 4) pour le generic', () => {
        const data = { a: 'str1', b: ['str2', 'str3', 'str4', 'str5', 'str6'] };
        expect(buildJsonPreview(data, 'generic').items).toEqual(['str1', 'str2', 'str3', 'str4']);
    });
});
