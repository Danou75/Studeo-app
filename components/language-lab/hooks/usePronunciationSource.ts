import { useCallback, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useDraftState } from '../../../hooks/useDraftState';
import { draftKey } from '../../../stores/useLabDraftStore';
import {
    readTextFile,
    parseMdContent,
    cleanTranscript,
    detectJsonKind,
    buildJsonPreview,
    jsonToContextText,
    JsonKind,
    ImportErrorCode,
    SOURCE_IMPORT_MAX_CHARS,
} from '../sourceImportUtils';
import { toUserFacingError, UserFacingError } from '../../../services/aiErrorMessages';
import type { SavedSourceContent } from '../../../types';
import type { VisualPhraseItem } from '../visualShadowingUtils';

export function toSavedSourceContent(
    payload: SourcePayload,
    options: { origin: 'pronunciation' | 'shadowing'; language?: string; tutorId?: string }
): SavedSourceContent {
    const now = new Date().toISOString();
    const kind: SavedSourceContent['kind'] =
        payload.kind === 'md' || payload.kind === 'transcript' ? payload.kind : 'json';

    return {
        id: uuidv4(),
        name: payload.label || (kind === 'transcript' ? `Transcript du ${new Date().toLocaleDateString('fr-FR')}` : 'Source sans titre'),
        kind,
        text: payload.text,
        json: payload.json,
        jsonKind: kind === 'json' ? payload.kind : undefined,
        charCount: payload.text.length,
        language: options.language,
        origin: options.origin,
        tutorId: options.tutorId,
        savedAt: now,
        updatedAt: now,
    };
}

export type SourceTab = 'file' | 'transcript' | 'json';

export interface SourceFile {
    name: string;
    text: string;
    rawText?: string;
    preview: string;
}

export interface SourceJson {
    name: string;
    data: any;
    kind: JsonKind;
    preview: string[];
}

// Contrat §2.7 du SPEC Modif2 (SourcePayload)
// importError est un UserFacingError : même format que les erreurs IA (C12).
export interface SourcePayload {
    kind: JsonKind | 'md' | 'transcript';
    label: string;
    text: string;
    rawText?: string;
    json?: unknown;
    editedItems?: VisualPhraseItem[];
    truncated: boolean;
}

export interface UsePronunciationSourceReturn {
    activeLang: string;
    tab: SourceTab;
    setTab: (tab: SourceTab) => void;
    file: SourceFile | null;
    transcript: string;
    setTranscript: (text: string) => void;
    json: SourceJson | null;
    importError: UserFacingError | null;
    clearImportError: () => void;
    payload: SourcePayload | null;
    isNative: boolean;
    charCount: number;
    truncated: boolean;
    openFilePicker: (tab: SourceTab) => void;
    removeSource: (tab: SourceTab) => void;
    loadSavedSource: (saved: SavedSourceContent) => void;
    clearAll: () => void;
}

export const usePronunciationSource = (activeLang = 'default'): UsePronunciationSourceReturn => {
    const [tab, setTab] = useDraftState<SourceTab>(draftKey('coach', activeLang, 'sourceTab'), 'file');
    const [file, setFile] = useDraftState<SourceFile | null>(draftKey('coach', activeLang, 'sourceFile'), null);
    const [transcript, setTranscript] = useDraftState<string>(draftKey('coach', activeLang, 'sourceTranscript'), '');
    const [json, setJson] = useDraftState<SourceJson | null>(draftKey('coach', activeLang, 'sourceJson'), null);
    const [importError, setImportError] = useDraftState<UserFacingError | null>(draftKey('coach', activeLang, 'sourceImportError'), null);

    const clearImportError = useCallback(() => setImportError(null), []);

    // Construit un UserFacingError pour un code d'import (FILE_*, JSON_FILE_INVALID)
    // — même format que les erreurs de génération IA (C12).
    const toImportError = useCallback((
        code: ImportErrorCode,
        fileName: string,
        rawDetail?: string,
    ): UserFacingError => toUserFacingError(code, { provider: '', fileName }, rawDetail), []);

    // ── Sélecteur de fichier (créé temporairement dans le DOM) ──
    const openFilePicker = useCallback((chosenTab: SourceTab) => {
        setImportError(null);
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = chosenTab === 'json' ? '.json' : '.md,.txt';
        const handleChange = (e: Event) => {
            const selectedFile = (e.target as HTMLInputElement).files?.[0];
            if (!selectedFile) return;
            readTextFile(selectedFile).then((result) => {
                if (result.error) {
                    setImportError(toImportError(result.error.code, selectedFile.name, result.error.message));
                    return;
                }
                if (chosenTab === 'json') {
                    try {
                        const data = JSON.parse(result.text);
                        const kind = detectJsonKind(data);
                        const preview = buildJsonPreview(data, kind);
                        setJson({ name: selectedFile.name, data, kind, preview: preview.items });
                    } catch (parseError) {
                        const detail = parseError instanceof Error ? parseError.message : undefined;
                        setImportError(toImportError('JSON_FILE_INVALID', selectedFile.name, detail));
                    }
                } else {
                    const text = parseMdContent(result.text);
                    if (text.trim().length === 0) {
                        // R7 : fichier sans texte utile après nettoyage Markdown
                        setImportError(toImportError('FILE_EMPTY', selectedFile.name));
                        return;
                    }
                    setFile({
                        name: selectedFile.name.replace(/\.(md|txt)$/i, ''),
                        text,
                        rawText: result.text,
                        preview: text.slice(0, 300) + (text.length > 300 ? '…' : ''),
                    });
                }
            });
        };
        input.addEventListener('change', handleChange, { once: true });
        document.body.appendChild(input);
        input.click();
        document.body.removeChild(input);
    }, [toImportError]);

    // ── Payload calculé selon l'onglet actif ──
    const payload = useMemo((): SourcePayload | null => {
        if (tab === 'file' && file) {
            return {
                kind: 'md',
                label: file.name,
                text: file.text,
                rawText: file.rawText ?? file.text,
                truncated: file.text.length > SOURCE_IMPORT_MAX_CHARS,
            };
        }
        if (tab === 'transcript' && transcript.trim().length > 0) {
            const clean = cleanTranscript(transcript);
            return {
                kind: 'transcript',
                label: 'Transcript',
                text: clean,
                rawText: transcript,
                truncated: clean.length > SOURCE_IMPORT_MAX_CHARS,
            };
        }
        if (tab === 'json' && json) {
            const context = jsonToContextText(json.data, json.kind);
            return {
                kind: json.kind,
                label: json.name,
                text: context,
                json: json.data,
                truncated: context.length > SOURCE_IMPORT_MAX_CHARS,
            };
        }
        return null;
    }, [tab, file, transcript, json]);

    const isNative = useMemo(() => {
        return tab === 'json' && json !== null &&
            (json.kind === 'coach-native' || json.kind === 'shadowing-native');
    }, [tab, json]);

    const charCount = useMemo(() => payload?.text.length ?? 0, [payload]);
    const truncated = useMemo(() => payload?.truncated ?? false, [payload]);

    const removeSource = useCallback((chosenTab: SourceTab) => {
        if (chosenTab === 'file') setFile(null);
        else if (chosenTab === 'transcript') setTranscript('');
        else if (chosenTab === 'json') setJson(null);
    }, []);

    const loadSavedSource = useCallback((saved: SavedSourceContent) => {
        setImportError(null);
        if (saved.kind === 'md') {
            setTab('file');
            setFile({
                name: saved.name,
                text: saved.text,
                rawText: saved.text,
                preview: saved.text.slice(0, 300) + (saved.text.length > 300 ? '…' : ''),
            });
        } else if (saved.kind === 'transcript') {
            setTab('transcript');
            setTranscript(saved.text);
        } else if (saved.kind === 'json') {
            setTab('json');
            const data = saved.json ?? {};
            const kind = detectJsonKind(data);
            const preview = buildJsonPreview(data, kind);
            setJson({ name: saved.name, data, kind, preview: preview.items });
        }
    }, []);

    const clearAll = useCallback(() => {
        setFile(null);
        setTranscript('');
        setJson(null);
        setImportError(null);
    }, []);

    return {
        activeLang,
        tab,
        setTab,
        file,
        transcript,
        setTranscript,
        json,
        importError,
        clearImportError,
        payload,
        isNative,
        charCount,
        truncated,
        openFilePicker,
        removeSource,
        loadSavedSource,
        clearAll,
    };
};
