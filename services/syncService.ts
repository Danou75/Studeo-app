import { supabase } from '../services/supabaseClient';
import {
    StudyProgram,
    Lesson,
    SavedSourceContent,
    SavedShadowingSession,
    SavedVocabList,
    ConversationSession,
} from '../types';

/**
 * Fusionne deux listes d'entités par `id` en conservant la version la plus récente.
 * Si `cloud` est vide ou null, retourne `local` inchangé (garde R7).
 */
export function mergeByIdAndTimestamp<T extends { id: string }>(
    local: T[],
    cloud: T[] | null | undefined,
    getTimestamp: (item: T) => number
): T[] {
    if (!cloud || cloud.length === 0) return local;
    const map = new Map<string, T>(local.map(item => [item.id, item]));
    for (const cloudItem of cloud) {
        const localItem = map.get(cloudItem.id);
        if (!localItem || getTimestamp(cloudItem) >= getTimestamp(localItem)) {
            map.set(cloudItem.id, cloudItem);
        }
    }
    return Array.from(map.values());
}

export const syncService = {
    /**
     * Synchronise le profil (Analytics, Gamification, Thème)
     */
    async syncProfile(userId: string, data: {
        theme_mode?: string;
        theme_style?: string;
        gamification_data?: any;
        analytics_data?: any;
        curriculum_suggestions?: any[];
        library_suggestions?: any[];
        quiz_history?: any[];
        persistent_errors?: any;
        last_sync_device?: string;
        known_devices?: string[];
        guest_tutors?: any[];
    }) {
        const { error } = await supabase
            .from('profiles')
            .upsert({
                id: userId,
                ...data,
                updated_at: new Date().toISOString()
            });
        
        if (error) {
            console.error('Sync Profile Error:', error.message);
        }
        return { success: !error, error };
    },

    /**
     * Récupère le profil distant
     */
    async getProfile(userId: string) {
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            // Cache busting
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache')
            .single();
        
        if (error) {
            console.error('Get Profile Error:', error.message);
            return null;
        }
        return data;
    },

    /**
     * Synchronise toutes les flashcards
     */
    async syncFlashcards(userId: string, flashcardSets: Record<string, any[]>) {
        const entries = Object.entries(flashcardSets).map(([name, cards]) => ({
            user_id: userId,
            name,
            cards,
            updated_at: new Date().toISOString()
        }));

        await supabase.from('flashcard_sets').delete().eq('user_id', userId);
        
        const { error } = await supabase
            .from('flashcard_sets')
            .insert(entries);
        
        if (error) {
            console.error('Sync Flashcards Error:', error.message);
        }
        return !error;
    },

    /**
     * Récupère les flashcards distantes
     */
    async getFlashcards(userId: string) {
        const { data, error } = await supabase
            .from('flashcard_sets')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');
        
        if (error) {
            console.error('Get Flashcards Error:', error.message);
            return null;
        }

        return data;
    },

    /**
     * Synchronise les programmes d'étude
     */
    async syncStudyPrograms(userId: string, programs: StudyProgram[]) {
        const entries = programs.map(p => ({
            id: p.id,
            user_id: userId,
            tutor_id: p.tutorId,
            topic: p.topic,
            target_level: p.targetLevel,
            modules: p.modules,
            last_active_at: p.lastActiveAt
        }));

        const { error } = await supabase
            .from('study_programs')
            .upsert(entries);
        
        if (error) console.error('Sync Programs Error:', error.message);
        return !error;
    },

    /**
     * Récupère les programmes distants
     */
    async getStudyPrograms(userId: string) {
        const { data, error } = await supabase
            .from('study_programs')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');
        
        if (error) {
            console.error('Get Programs Error:', error.message);
            return null;
        }

        return data.map(p => ({
            id: p.id,
            tutorId: p.tutor_id,
            topic: p.topic,
            targetLevel: p.target_level,
            modules: p.modules,
            lastActiveAt: p.last_active_at,
            createdAt: p.created_at || p.last_active_at
        })) as StudyProgram[];
    },

    /**
     * Synchronise les cours sauvegardés
     */
    async syncSavedLessons(userId: string, lessons: Lesson[]) {
        const entries = lessons.map(l => ({
            id: l.id,
            user_id: userId,
            topic: l.topic,
            tutor_id: l.tutorId,
            content: l.content,
            flashcards: l.flashcards,
            exercises: l.exercises,
            source: l.source,
            created_at: l.createdAt || new Date().toISOString()
        }));

        const { error } = await supabase
            .from('saved_lessons')
            .upsert(entries);
        
        if (error) console.error('Sync Lessons Error:', error.message);
        return !error;
    },

    /**
     * Récupère les cours distants
     */
    async getSavedLessons(userId: string) {
        const { data, error } = await supabase
            .from('saved_lessons')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');
        
        if (error) {
            console.error('Get Lessons Error:', error.message);
            return null;
        }

        return data.map(l => ({
            id: l.id,
            topic: l.topic,
            tutorId: l.tutor_id,
            content: l.content,
            flashcards: l.flashcards,
            exercises: l.exercises,
            source: l.source,
            createdAt: l.created_at
        })) as Lesson[];
    },

    /**
     * Synchronise les sessions de chat
     */
    async syncChatSessions(userId: string, sessions: any[]) {
        if (!sessions || sessions.length === 0) return true;
        
        const entries = sessions.map(s => ({
            id: s.id,
            user_id: userId,
            tutor_name: s.tutorName,
            tutor_subject: s.tutorSubject,
            messages: s.messages,
            created_at: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
            updated_at: s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt
        }));

        const { error } = await supabase
            .from('chat_sessions')
            .upsert(entries);
        
        if (error) console.error('Sync Chat Error:', error.message);
        return !error;
    },

    /**
     * Récupère les sessions de chat distantes
     */
    async getChatSessions(userId: string) {
        const { data, error } = await supabase
            .from('chat_sessions')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');
        
        if (error) {
            console.error('Get Chat Error:', error.message);
            return null;
        }

        return data.map(s => ({
            id: s.id,
            tutorName: s.tutor_name,
            tutorSubject: s.tutor_subject,
            messages: s.messages,
            createdAt: new Date(s.created_at),
            updatedAt: new Date(s.updated_at)
        }));
    },

    /**
     * Synchronise les sources importées (.md / transcript / json)
     */
    async syncSavedSources(userId: string, sources: SavedSourceContent[]) {
        if (!sources || sources.length === 0) return true;
        const entries = sources.map(s => ({
            id: s.id,
            user_id: userId,
            name: s.name,
            kind: s.kind,
            content: {
                text: s.text,
                json: s.json,
                jsonKind: s.jsonKind,
                charCount: s.charCount,
                language: s.language,
                origin: s.origin,
                tutorId: s.tutorId,
            },
            saved_at: s.savedAt || new Date().toISOString(),
            updated_at: s.updatedAt || s.savedAt || new Date().toISOString(),
        }));

        const { error } = await supabase
            .from('saved_source_contents')
            .upsert(entries);

        if (error) console.error('Sync Saved Sources Error:', error.message);
        return !error;
    },

    /**
     * Récupère les sources importées distantes
     */
    async getSavedSources(userId: string): Promise<SavedSourceContent[] | null> {
        const { data, error } = await supabase
            .from('saved_source_contents')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');

        if (error) {
            console.error('Get Saved Sources Error:', error.message);
            return null;
        }

        return data.map(row => ({
            id: row.id,
            name: row.name,
            kind: row.kind,
            text: row.content?.text ?? '',
            json: row.content?.json,
            jsonKind: row.content?.jsonKind,
            charCount: row.content?.charCount ?? (row.content?.text?.length || 0),
            language: row.content?.language,
            origin: row.content?.origin || 'pronunciation',
            tutorId: row.content?.tutorId,
            savedAt: row.saved_at,
            updatedAt: row.updated_at,
        }));
    },

    /**
     * Synchronise les sessions Shadowing sauvegardées
     */
    async syncSavedShadowingSessions(userId: string, sessions: SavedShadowingSession[]) {
        if (!sessions || sessions.length === 0) return true;
        const entries = sessions.map(s => ({
            id: s.id,
            user_id: userId,
            tutor_id: s.tutorId ?? null,
            theme: s.theme,
            target_language: s.targetLanguage,
            level: s.level,
            phrases: s.phrases,
            phrase_count: s.phraseCount,
            source_mode: s.sourceMode ?? null,
            saved_at: s.savedAt || new Date().toISOString(),
            updated_at: s.savedAt || new Date().toISOString(),
        }));

        const { error } = await supabase
            .from('saved_shadowing_sessions')
            .upsert(entries);

        if (error) console.error('Sync Shadowing Sessions Error:', error.message);
        return !error;
    },

    /**
     * Récupère les sessions Shadowing distantes
     */
    async getSavedShadowingSessions(userId: string): Promise<SavedShadowingSession[] | null> {
        const { data, error } = await supabase
            .from('saved_shadowing_sessions')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');

        if (error) {
            console.error('Get Shadowing Sessions Error:', error.message);
            return null;
        }

        return data.map(row => ({
            id: row.id,
            tutorId: row.tutor_id ?? undefined,
            theme: row.theme,
            targetLanguage: row.target_language,
            level: row.level,
            phrases: row.phrases || [],
            phraseCount: row.phrase_count ?? (row.phrases?.length || 0),
            sourceMode: row.source_mode ?? undefined,
            savedAt: row.saved_at,
        }));
    },

    /**
     * Synchronise les listes de vocabulaire sauvegardées
     */
    async syncSavedVocabLists(userId: string, lists: SavedVocabList[]) {
        if (!lists || lists.length === 0) return true;
        const entries = lists.map(v => ({
            id: v.id,
            user_id: userId,
            tutor_id: v.tutorId ?? null,
            theme: v.theme,
            target_language: v.targetLanguage,
            difficulty: v.difficulty,
            content: {
                words: v.words,
                expressions: v.expressions,
                exercises: v.exercises,
                relatedThemes: v.relatedThemes,
                chatHistory: v.chatHistory,
            },
            word_count: v.wordCount,
            saved_at: v.savedAt || new Date().toISOString(),
            updated_at: v.savedAt || new Date().toISOString(),
        }));

        const { error } = await supabase
            .from('saved_vocab_lists')
            .upsert(entries);

        if (error) console.error('Sync Vocab Lists Error:', error.message);
        return !error;
    },

    /**
     * Récupère les listes de vocabulaire distantes
     */
    async getSavedVocabLists(userId: string): Promise<SavedVocabList[] | null> {
        const { data, error } = await supabase
            .from('saved_vocab_lists')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');

        if (error) {
            console.error('Get Vocab Lists Error:', error.message);
            return null;
        }

        return data.map(row => ({
            id: row.id,
            tutorId: row.tutor_id ?? undefined,
            theme: row.theme,
            targetLanguage: row.target_language,
            difficulty: row.difficulty,
            words: row.content?.words || [],
            expressions: row.content?.expressions || [],
            exercises: row.content?.exercises || [],
            relatedThemes: row.content?.relatedThemes,
            chatHistory: row.content?.chatHistory,
            wordCount: row.word_count ?? (row.content?.words?.length || 0),
            savedAt: row.saved_at,
        }));
    },

    /**
     * Synchronise les sessions de conversation sauvegardées
     */
    async syncSavedConvSessions(userId: string, sessions: ConversationSession[]) {
        if (!sessions || sessions.length === 0) return true;
        const entries = sessions.map(c => ({
            id: c.id,
            user_id: userId,
            tutor_id: c.tutorId,
            tutor_name: c.tutorName,
            language: c.language,
            theme: c.theme,
            content: {
                messages: c.messages,
                summary: c.summary,
                remedialMessages: c.remedialMessages,
            },
            created_at: c.createdAt || new Date().toISOString(),
            last_active_at: c.lastActiveAt || c.createdAt || new Date().toISOString(),
            updated_at: c.lastActiveAt || c.createdAt || new Date().toISOString(),
        }));

        const { error } = await supabase
            .from('saved_conv_sessions')
            .upsert(entries);

        if (error) console.error('Sync Conv Sessions Error:', error.message);
        return !error;
    },

    /**
     * Récupère les sessions de conversation distantes
     */
    async getSavedConvSessions(userId: string): Promise<ConversationSession[] | null> {
        const { data, error } = await supabase
            .from('saved_conv_sessions')
            .select('*')
            .eq('user_id', userId)
            .setHeader('Cache-Control', 'no-cache')
            .setHeader('Pragma', 'no-cache');

        if (error) {
            console.error('Get Conv Sessions Error:', error.message);
            return null;
        }

        return data.map(row => ({
            id: row.id,
            tutorId: row.tutor_id,
            tutorName: row.tutor_name,
            language: row.language,
            theme: row.theme,
            messages: row.content?.messages || [],
            summary: row.content?.summary,
            remedialMessages: row.content?.remedialMessages,
            createdAt: row.created_at,
            lastActiveAt: row.last_active_at,
        }));
    },
};
