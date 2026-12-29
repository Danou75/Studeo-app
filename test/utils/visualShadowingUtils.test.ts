import { describe, it, expect } from 'vitest';
import {
    MAX_VISUAL_PHRASES,
    VISUAL_RATE_PRESETS,
    buildVisualIntroAndExercises,
    parseVisualTranscript,
    parseVisualList,
    parseVisualJson,
    prepareVisualSource,
    prepareFromLabSource,
    isMultilineInput,
    snapVisualRate,
    estimateVisualSessionSeconds,
} from '../../components/language-lab/visualShadowingUtils';

// Extrait réaliste inspiré du transcript exemple ("Speak Italian AT THE RESTAURANT")
const SAMPLE_TRANSCRIPT = `# Speak Italian AT THE RESTAURANT
Chaîne : Italian Automatico
URL : https://youtu.be/CKEFesjR-4U

## Transcript

\\[00:00] Ciao a tutti e benvenuti in questo nuovo video.
\\[00:05] Oggi impariamo le frasi utili al ristorante.
\\[00:32] Avete un tavolo libero?
\\[00:36] Avete un tavolo libero?
\\[00:40] Vorrei prenotare un tavolo
\\[00:42] per due persone.
\\[00:45] Vorrei prenotare un tavolo per due persone.
\\[00:50] C'è un tavolo fuori?
\\[00:54] C’è un tavolo fuori?
\\[01:02:03] Il conto, per favore.
\\[01:02:08] Il conto, per favore.
\\[01:02:15] Grazie mille e buona giornata!`;

describe('visualShadowingUtils — parseVisualTranscript', () => {
    it('retire l’en-tête avant ## Transcript et les horodatages \\[mm:ss] / [hh:mm:ss]', () => {
        const res = parseVisualTranscript(SAMPLE_TRANSCRIPT);
        const texts = res.items.map((i) => i.text);

        expect(texts.some((t) => t.includes('Italian Automatico'))).toBe(false);
        expect(texts.some((t) => t.includes('https://'))).toBe(false);
        expect(texts.some((t) => /\d{2}:\d{2}/.test(t))).toBe(false);
    });

    it('recolle les lignes d’une même phrase à cheval sur deux horodatages', () => {
        const res = parseVisualTranscript(SAMPLE_TRANSCRIPT);
        const texts = res.items.map((i) => i.text);

        expect(texts).toContain('Vorrei prenotare un tavolo per due persone.');
    });

    it('fusionne les doublons consécutifs y compris avec apostrophe droite vs courbe et casse', () => {
        const res = parseVisualTranscript(SAMPLE_TRANSCRIPT);
        const texts = res.items.map((i) => i.text);

        expect(texts).toEqual([
            'Ciao a tutti e benvenuti in questo nuovo video.',
            'Oggi impariamo le frasi utili al ristorante.',
            'Avete un tavolo libero?',
            'Vorrei prenotare un tavolo per due persone.',
            "C'è un tavolo fuori?",
            'Il conto, per favore.',
            'Grazie mille e buona giornata!',
        ]);
        expect(res.items.every((i) => i.included)).toBe(true);
    });

    it('gère aussi les horodatages nus (00:32) et entre crochets simples ([00:32])', () => {
        const raw = `00:10 Buongiorno!\n[00:15] Come stai?\n01:02:03 Bene, grazie.`;
        const res = parseVisualTranscript(raw);
        expect(res.items.map((i) => i.text)).toEqual([
            'Buongiorno!',
            'Come stai?',
            'Bene, grazie.',
        ]);
    });

    it('découpe un transcript sans ponctuation par lignes puis en groupes d’environ 12 mots (R3)', () => {
        const longLine =
            'uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici';
        const raw = `00:00 prima riga corta\n00:05 ${longLine}`;
        const res = parseVisualTranscript(raw);
        expect(res.items.map((i) => i.text)).toEqual([
            'prima riga corta',
            'uno due tre quattro cinque sei sette otto nove dieci undici dodici',
            'tredici quattordici quindici sedici',
        ]);
    });

    it('applique le plafond de 200 phrases et signale l’excédent (R2)', () => {
        const sentences = Array.from({ length: 215 }, (_, idx) => `Frase numero ${idx + 1}.`).join('\n');
        const res = parseVisualTranscript(sentences);

        expect(MAX_VISUAL_PHRASES).toBe(200);
        expect(res.items).toHaveLength(200);
        expect(res.totalCount).toBe(215);
        expect(res.truncatedCount).toBe(15);
    });
});

describe('visualShadowingUtils — parseVisualList', () => {
    it('retire les puces et numéros et reconnaît mot — traduction et mot : traduction', () => {
        const raw = [
            '- **Il conto** — L’addition',
            '* Prenotare : Réserver',
            '1. Un tavolo per due',
            '2) Acqua frizzante — Eau gazeuse',
        ].join('\n');

        const res = parseVisualList(raw);
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'Il conto', translation: 'L’addition' },
            { text: 'Prenotare', translation: 'Réserver' },
            { text: 'Un tavolo per due', translation: undefined },
            { text: 'Acqua frizzante', translation: 'Eau gazeuse' },
        ]);
    });

    it('reconnaît un tableau Markdown à deux colonnes en ignorant la ligne de séparation', () => {
        const raw = [
            '| Avete un tavolo? | Avez-vous une table ? |',
            '|---|---|',
            '| Il menù, per favore | Le menu, s’il vous plaît |',
        ].join('\n');

        const res = parseVisualList(raw);
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'Avete un tavolo?', translation: 'Avez-vous une table ?' },
            { text: 'Il menù, per favore', translation: 'Le menu, s’il vous plaît' },
        ]);
    });
});

describe('visualShadowingUtils — parseVisualJson', () => {
    it('importe le JSON natif Shadowing avec texte et traduction', () => {
        const json = JSON.stringify({
            phrases: [
                { text: 'Buonasera!', translation: 'Bonsoir !' },
                { text: 'Un caffè, per favore.' },
            ],
        });
        const res = parseVisualJson(json);
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'Buonasera!', translation: 'Bonsoir !' },
            { text: 'Un caffè, per favore.', translation: undefined },
        ]);
    });

    it('importe un JSON vocab-list (words et expressions)', () => {
        const json = JSON.stringify({
            words: [{ word: 'cameriere', translation: 'serveur' }],
            expressions: [{ expression: 'Posso avere il conto?', translation: 'Puis-je avoir l’addition ?' }],
        });
        const res = parseVisualJson(json);
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'cameriere', translation: 'serveur' },
            { text: 'Posso avere il conto?', translation: 'Puis-je avoir l’addition ?' },
        ]);
    });

    it('importe un JSON flashcards en privilégiant la langue cible si précisée', () => {
        const json = JSON.stringify({
            cards: [
                { terms: { fr: 'Bonjour', it: 'Buongiorno' } },
                { terms: { fr: 'Merci', it: 'Grazie' } },
            ],
        });
        const res = parseVisualJson(json, 'it');
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'Buongiorno', translation: 'Bonjour' },
            { text: 'Grazie', translation: 'Merci' },
        ]);
    });
});

describe('visualShadowingUtils — prepareVisualSource & estimation', () => {
    it('détecte automatiquement un JSON valide', () => {
        const res = prepareVisualSource('{"phrases":[{"text":"Ciao!"}]}');
        expect(res.sourceKind).toBe('json');
        expect(res.items).toHaveLength(1);
    });

    it('estime la durée de séance selon les phrases retenues, le rythme et les répétitions', () => {
        const res = parseVisualTranscript('Avete un tavolo libero?\nIl conto, per favore.');
        const secsNormal = estimateVisualSessionSeconds(res.items, {
            rate: 0.85,
            rhythm: 'normal',
            repetitions: 2,
        });
        const secsCalm = estimateVisualSessionSeconds(res.items, {
            rate: 0.85,
            rhythm: 'calm',
            repetitions: 2,
        });
        expect(secsNormal).toBeGreaterThan(0);
        expect(secsCalm).toBeGreaterThan(secsNormal);
    });
});

describe('visualShadowingUtils — prepareFromLabSource (source commune)', () => {
    it('prépare un transcript via parseVisualTranscript', () => {
        const res = prepareFromLabSource({
            type: 'transcript',
            rawText: '[00:05] Buongiorno!\n[00:10] Come stai?',
            label: 'Transcript',
        });
        expect(res.sourceKind).toBe('transcript');
        expect(res.items.map((i) => i.text)).toEqual(['Buongiorno!', 'Come stai?']);
    });

    it('prépare un fichier .md brut en conservant les traductions de tableau', () => {
        const rawMd = '| Il conto | L’addition |\n|---|---|\n| Un caffè | Un café |';
        const res = prepareFromLabSource({
            type: 'file',
            rawText: rawMd,
            label: 'restaurant',
        });
        expect(res.sourceKind).toBe('list');
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'Il conto', translation: 'L’addition' },
            { text: 'Un caffè', translation: 'Un café' },
        ]);
    });

    it('prépare une liste collée dans le presse-papiers', () => {
        const res = prepareFromLabSource({
            type: 'list',
            rawText: '- Ciao — Salut\n- Grazie : Merci',
            label: 'Liste collée',
        });
        expect(res.sourceKind).toBe('list');
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'Ciao', translation: 'Salut' },
            { text: 'Grazie', translation: 'Merci' },
        ]);
    });

    it('prépare un objet JSON déjà parsé (natif, vocabulaire ou flashcards)', () => {
        const res = prepareFromLabSource({
            type: 'json',
            jsonData: { cards: [{ terms: { fr: 'Merci', it: 'Grazie' } }] },
            label: 'flashcards',
            targetLang: 'it',
        });
        expect(res.sourceKind).toBe('json');
        expect(res.items.map(({ text, translation }) => ({ text, translation }))).toEqual([
            { text: 'Grazie', translation: 'Merci' },
        ]);
    });

    it('renvoie un résultat vide pour un thème (géré par génération IA)', () => {
        const res = prepareFromLabSource({
            type: 'theme',
            rawText: 'Commander au restaurant',
            label: 'Commander au restaurant',
        });
        expect(res.items).toHaveLength(0);
    });
});

describe('visualShadowingUtils — isMultilineInput & snapVisualRate', () => {
    it('distingue une saisie monoligne (thème) d’une saisie multiligne (liste)', () => {
        expect(isMultilineInput('Au restaurant')).toBe(false);
        expect(isMultilineInput('  Au restaurant  \n\n')).toBe(false);
        expect(isMultilineInput('Il conto\nUn caffè')).toBe(true);
    });

    it('ramène toute vitesse enregistrée au palier Lent / Normal / Rapide le plus proche (D7)', () => {
        expect(snapVisualRate(undefined)).toBe(VISUAL_RATE_PRESETS.normal);
        expect(snapVisualRate(0.65)).toBe(VISUAL_RATE_PRESETS.slow);
        expect(snapVisualRate(0.70)).toBe(VISUAL_RATE_PRESETS.slow);
        expect(snapVisualRate(0.85)).toBe(VISUAL_RATE_PRESETS.normal);
        expect(snapVisualRate(0.90)).toBe(VISUAL_RATE_PRESETS.normal);
        expect(snapVisualRate(1.05)).toBe(VISUAL_RATE_PRESETS.fast);
        expect(snapVisualRate(1.20)).toBe(VISUAL_RATE_PRESETS.fast);
    });
});

describe('visualShadowingUtils — buildVisualIntroAndExercises', () => {
    const items = [
        { id: 'vp-0', text: 'Ciao a tutti.', translation: 'Salut à tous.', included: true },
        { id: 'vp-1', text: 'Benvenuti.', translation: 'Bienvenue.', included: true },
        { id: 'vp-2', text: 'Ignorée.', included: false },
        { id: 'vp-3', text: 'Avete un tavolo?', translation: 'Avez-vous une table ?', included: true },
    ];

    it('retourne introPhrase=null quand introEndIndex < 0', () => {
        const res = buildVisualIntroAndExercises(items, -1);
        expect(res.introPhrase).toBeNull();
        expect(res.exercisePhrases).toHaveLength(4);
    });

    it('regroupe les lignes cochées 0..introEndIndex en une seule phrase d’intro et garde la suite', () => {
        const res = buildVisualIntroAndExercises(items, 2);
        expect(res.introPhrase).toEqual({
            id: 'vp-intro',
            text: 'Ciao a tutti. Benvenuti.',
            translation: 'Salut à tous. Bienvenue.',
            included: true,
        });
        expect(res.exercisePhrases.map((i) => i.id)).toEqual(['vp-3']);
    });

    it('ajoute uniquement le temps de lecture (1×, 0 s de réponse) de l’intro dans estimateVisualSessionSeconds', () => {
        const exercises = [items[3]];
        const withoutIntro = estimateVisualSessionSeconds(exercises, {
            rate: 0.85,
            rhythm: 'normal',
            repetitions: 2,
        });
        const withIntro = estimateVisualSessionSeconds(exercises, {
            rate: 0.85,
            rhythm: 'normal',
            repetitions: 2,
            introText: 'Ciao a tutti. Benvenuti.',
        });
        expect(withIntro).toBeGreaterThan(withoutIntro);
    });
});
