// ---------------------------------------------------------------------------
// services/aiErrorMessages.ts — Module d'erreurs IA explicites
//
// Types et libellés de fournisseur (étape B3).
// Classification (classifyAIError, étape B4).
// Construction des messages utilisateurs (toUserFacingError, étape B5).
// Sanitisation des détails techniques (sanitizeTechnicalDetails, étape B6).
// ---------------------------------------------------------------------------

import { AIRequestError } from './conversationService';

// ---------------------------------------------------------------------------
// Types et libellés (B3)
// ---------------------------------------------------------------------------

export type AIErrorCode =
  // — appel IA —
  | 'MISSING_API_KEY' | 'MISSING_MODEL' | 'LOCAL_URL_MISSING'
  | 'INVALID_API_KEY' | 'QUOTA_EXCEEDED' | 'MODEL_NOT_FOUND' | 'BAD_REQUEST'
  | 'PROVIDER_UNAVAILABLE' | 'NETWORK_OFFLINE' | 'NETWORK_ERROR' | 'LOCAL_SERVER_UNREACHABLE'
  // — réponse de l'IA —
  | 'EMPTY_RESPONSE' | 'NO_JSON' | 'RESPONSE_TRUNCATED' | 'INVALID_JSON'
  | 'INVALID_STRUCTURE' | 'EMPTY_CONTENT'
  // — import —
  | 'SOURCE_EMPTY' | 'SOURCE_TOO_SHORT' | 'FILE_EMPTY' | 'FILE_TOO_LARGE'
  | 'FILE_WRONG_TYPE' | 'FILE_UNREADABLE' | 'JSON_FILE_INVALID'
  | 'UNKNOWN';

export type AIErrorAction = 'retry' | 'open-settings' | 'use-as-is';

export interface UserFacingError {
  code: AIErrorCode;
  title: string;            // court : « Clé API manquante »
  reason: string;           // pourquoi ça a échoué, en une ou deux phrases
  advice?: string;          // ce que l'utilisateur peut faire
  actions: AIErrorAction[]; // boutons proposés par la bannière
  technical?: string;       // détail brut nettoyé, ≤ 300 caractères, replié par défaut
}

/** Libellés lisibles des fournisseurs (interpolés dans les messages). */
export const PROVIDER_LABELS: Record<string, string> = {
    gemini: "Gemini",
    openai: "OpenAI",
    anthropic: "Anthropic",
    mistral: "Mistral",
    openrouter: "OpenRouter",
    local: "Serveur local",
};

// ---------------------------------------------------------------------------
// Classification (B4)
// ---------------------------------------------------------------------------

/**
 * Classifie une erreur IA en AIErrorCode.
 * Priorité : pré-vérifications (contexte) > statut HTTP (AIRequestError) > texte du message.
 */
export function classifyAIError(err: Error, ctx: { provider: string; online?: boolean }): AIErrorCode {
    const provider = ctx.provider;
    const message = err.message || "";
    const lower = message.toLowerCase();

    const isAIRequest = err instanceof AIRequestError;
    const status = isAIRequest ? (err as AIRequestError).status : undefined;

    // 1. Pré-vérification réseau (contexte)
    if (ctx.online === false) return "NETWORK_OFFLINE";

    // 2. Statut HTTP sans ambiguïté (AIRequestError)
    if (status === 401 || status === 403) return "INVALID_API_KEY";
    if (status === 429) return "QUOTA_EXCEEDED";
    if (status === 404) return "MODEL_NOT_FOUND";

    // 3. TypeError réseau / échec de fetch
    const isNetworkError =
        err instanceof TypeError ||
        /failed to fetch|network error|load failed/i.test(lower);
    if (isNetworkError) {
        return provider === "local" ? "LOCAL_SERVER_UNREACHABLE" : "NETWORK_ERROR";
    }

    // 4. Texte du message (corps inclus dans err.message pour AIRequestError)
    // — AVANT le repli 400 → BAD_REQUEST : Gemini renvoie HTTP 400 avec
    //   « API key not valid » dans le corps, qui doit être INVALID_API_KEY (§2.5).
    // Clé manquante
    if (/clé api .+ manquante|api key .+ missing/i.test(lower)) return "MISSING_API_KEY";
    if (lower.includes("clé api") && lower.includes("manquante")) return "MISSING_API_KEY";

    // Clé invalide / refusée
    if (
        /api key not valid|invalid_api_key|incorrect api key|api_key_invalid|permission_denied|unauthorized/.test(lower)
    ) {
        return "INVALID_API_KEY";
    }

    // Quota / limite
    if (/quota|rate limit|resource_exhausted|insufficient_quota|credit/.test(lower)) return "QUOTA_EXCEEDED";

    // Modèle introuvable
    if (/model.*(not found|does not exist|not supported)|not_found/i.test(lower)) return "MODEL_NOT_FOUND";

    // Service indisponible (texte)
    if (/overloaded|unavailable|temporarily/i.test(lower)) return "PROVIDER_UNAVAILABLE";

    // 5. Autres statuts HTTP
    if (status !== undefined) {
        if (status >= 400 && status < 500) return "BAD_REQUEST";
        if (status >= 500) return "PROVIDER_UNAVAILABLE";
    }

    return "UNKNOWN";
}

// ---------------------------------------------------------------------------
// Contexte pour toUserFacingError
// ---------------------------------------------------------------------------

export interface ErrorContext {
    provider: string;
    online?: boolean;
    model?: string;
    fileName?: string;
}

const providerLabel = (provider: string): string =>
    PROVIDER_LABELS[provider.toLowerCase()] || provider;

// ---------------------------------------------------------------------------
// Construction du message utilisateur (B5)
// ---------------------------------------------------------------------------

/**
 * Construit un UserFacingError complet (titre, cause, conseil, actions) à partir
 * d'un AIErrorCode, avec interpolation du fournisseur / modèle / nom de fichier.
 */
export function toUserFacingError(
    code: AIErrorCode,
    ctx: ErrorContext,
    rawDetail?: string
): UserFacingError {
    const provider = providerLabel(ctx.provider);
    const model = ctx.model ? ` « ${ctx.model} »` : "";
    const fileName = ctx.fileName ? ` « ${ctx.fileName} »` : "";

    const base: UserFacingError = {
        code,
        title: "",
        reason: "",
        actions: [],
    };

    switch (code) {
        case "MISSING_API_KEY":
            base.title = "Clé API manquante";
            base.reason = `Aucune clé n'est renseignée pour ${provider}, l'IA ne peut donc pas être appelée.`;
            base.advice = "Ajoutez votre clé dans les Réglages, ou choisissez un autre fournisseur.";
            base.actions = ["open-settings"];
            break;

        case "MISSING_MODEL":
            base.title = "Modèle non choisi";
            base.reason = `Aucun modèle n'est sélectionné pour ${provider}.`;
            base.advice = "Choisissez un modèle dans les Réglages.";
            base.actions = ["open-settings"];
            break;

        case "LOCAL_URL_MISSING":
            base.title = "Adresse du serveur local manquante";
            base.reason = `Le fournisseur « Serveur local » n'a pas d'URL configurée.`;
            base.advice = "Renseignez l'adresse (ex. Ollama ou LM Studio) dans les Réglages.";
            base.actions = ["open-settings"];
            break;

        case "NETWORK_OFFLINE":
            base.title = "Pas de connexion Internet";
            base.reason = `L'appareil semble hors ligne ; l'IA ne peut pas être jointe.`;
            base.advice = `Reconnectez-vous puis réessayez. Si votre contenu est importé, vous pouvez l'utiliser tel quel.`;
            base.actions = ["retry", "use-as-is"];
            break;

        case "INVALID_API_KEY":
            base.title = "Clé API refusée";
            base.reason = `${provider} a rejeté la clé (invalide, expirée, ou sans droit sur ce modèle).`;
            base.advice = "Vérifiez la clé dans les Réglages.";
            base.actions = ["open-settings", "retry"];
            break;

        case "QUOTA_EXCEEDED":
            base.title = "Quota ou limite de requêtes atteint";
            base.reason = `${provider} refuse de nouvelles requêtes : quota quotidien épuisé ou trop d'appels rapprochés.`;
            base.advice = "Patientez quelques minutes, vérifiez votre quota, ou changez de fournisseur.";
            base.actions = ["retry", "open-settings", "use-as-is"];
            break;

        case "MODEL_NOT_FOUND":
            base.title = "Modèle introuvable";
            base.reason = `Le modèle${model} n'existe pas chez ${provider} ou n'est pas accessible avec cette clé.`;
            base.advice = "Choisissez un autre modèle dans les Réglages.";
            base.actions = ["open-settings"];
            break;

        case "BAD_REQUEST":
            base.title = "Requête refusée par l'IA";
            base.reason = `${provider} a refusé la demande (paramètres ou contenu non acceptés).`;
            base.advice = "Réessayez ; si le problème persiste, changez de modèle.";
            base.actions = ["retry", "open-settings"];
            break;

        case "PROVIDER_UNAVAILABLE":
            base.title = "Service IA indisponible";
            base.reason = `${provider} est momentanément surchargé ou en panne.`;
            base.advice = "Réessayez dans un instant, ou changez de fournisseur.";
            base.actions = ["retry", "use-as-is"];
            break;

        case "NETWORK_ERROR":
            base.title = "Connexion à l'IA impossible";
            base.reason = `La requête vers ${provider} n'a pas abouti (connexion coupée, réseau ou pare-feu qui bloque).`;
            base.advice = "Vérifiez votre connexion puis réessayez.";
            base.actions = ["retry", "use-as-is"];
            break;

        case "LOCAL_SERVER_UNREACHABLE":
            base.title = "Serveur local injoignable";
            base.reason = `Aucune réponse à l'adresse configurée. Le serveur (Ollama, LM Studio…) n'est sans doute pas démarré.`;
            base.advice = "Lancez le serveur local, vérifiez l'adresse et le port dans les Réglages.";
            base.actions = ["retry", "open-settings"];
            break;

        case "EMPTY_RESPONSE":
            base.title = "Réponse vide de l'IA";
            base.reason = `${provider} n'a renvoyé aucun texte. Cela arrive quand le contenu est bloqué par les filtres de sécurité du modèle.`;
            base.advice = "Réessayez, reformulez le sujet, ou changez de modèle.";
            base.actions = ["retry"];
            break;

        case "NO_JSON":
            base.title = "Réponse inexploitable";
            base.reason = "L'IA a répondu par du texte libre au lieu du format attendu.";
            base.advice = "Réessayez ; un modèle plus récent respecte mieux le format.";
            base.actions = ["retry", "open-settings"];
            break;

        case "RESPONSE_TRUNCATED":
            base.title = "Réponse coupée";
            base.reason = "L'IA a été interrompue avant la fin (limite de longueur du modèle), le résultat est incomplet.";
            base.advice = "Réessayez, utilisez un contenu plus court, ou changez de modèle.";
            base.actions = ["retry", "use-as-is"];
            break;

        case "INVALID_JSON":
            base.title = "Réponse mal formée";
            base.reason = "L'IA a renvoyé un JSON invalide, impossible à lire.";
            base.advice = "Réessayez.";
            base.actions = ["retry"];
            break;

        case "INVALID_STRUCTURE":
            base.title = "Format de réponse inattendu";
            base.reason = "Le JSON reçu ne contient pas la liste de phrases attendue.";
            base.advice = "Réessayez, ou changez de modèle.";
            base.actions = ["retry", "open-settings"];
            break;

        case "EMPTY_CONTENT":
            base.title = "Aucune phrase générée";
            base.reason = "L'IA a répondu, mais sans aucune phrase utilisable.";
            base.advice = `Réessayez ; avec un contenu importé, vérifiez qu'il contient du texte exploitable.`;
            base.actions = ["retry", "use-as-is"];
            break;

        case "SOURCE_EMPTY":
            base.title = "Contenu vide";
            base.reason = "Il n'y a aucun texte à partir duquel générer des phrases.";
            base.advice = "Importez un fichier, collez un transcript ou chargez un JSON.";
            base.actions = [];
            break;

        case "SOURCE_TOO_SHORT":
            base.title = "Contenu trop court";
            base.reason = "Le texte (moins de 10 caractères) est insuffisant pour générer des phrases.";
            base.advice = "Ajoutez du contenu.";
            base.actions = [];
            break;

        case "FILE_EMPTY":
            base.title = "Fichier vide";
            base.reason = `${fileName} ne contient aucun texte.`;
            base.advice = "Choisissez un autre fichier.";
            base.actions = [];
            break;

        case "FILE_TOO_LARGE":
            base.title = "Fichier trop volumineux";
            base.reason = `${fileName} dépasse la taille maximale de 1 Mo.`;
            base.advice = "Extrayez la partie à travailler dans un fichier plus petit.";
            base.actions = [];
            break;

        case "FILE_WRONG_TYPE":
            base.title = "Type de fichier non pris en charge";
            base.reason = `${fileName} n'est pas un fichier .md / .txt / .json.`;
            base.advice = "Choisissez un fichier du bon type.";
            base.actions = [];
            break;

        case "FILE_UNREADABLE":
            base.title = "Fichier illisible";
            base.reason = "Le fichier n'a pas pu être lu (corrompu, encodage inattendu ou accès refusé).";
            base.advice = "Réessayez ou enregistrez-le en UTF-8.";
            base.actions = [];
            break;

        case "JSON_FILE_INVALID":
            base.title = "JSON invalide";
            base.reason = rawDetail
                ? `${fileName} n'est pas un JSON valide (${(sanitizeTechnicalDetails(rawDetail) || '').slice(0, 120)}).`
                : `${fileName} n'est pas un JSON valide.`;
            base.advice = "Corrigez le fichier ou exportez-le à nouveau.";
            base.actions = [];
            break;

        case "UNKNOWN":
        default:
            base.title = "Échec de la génération";
            base.reason = "Une erreur inattendue s'est produite.";
            base.advice = "Réessayez. Les détails techniques ci-dessous peuvent aider à comprendre.";
            base.actions = ["retry"];
            break;
    }

    if (rawDetail) {
        base.technical = sanitizeTechnicalDetails(rawDetail);
    }

    return base;
}

// ---------------------------------------------------------------------------
// Sanitisation des détails techniques (B6)
// ---------------------------------------------------------------------------

/**
 * Masque les secrets (clés API, Bearer, sk-..., AIza...) et tronque à 300 caractères
 * pour éviter toute fuite de clé dans les messages d'erreur affichés à l'utilisateur
 * ou dans les logs de l'interface.
 */
export function sanitizeTechnicalDetails(raw: string | undefined): string | undefined {
    if (!raw) return raw;

    let cleaned = raw
        // Authorization headers: Bearer <token>
        .replace(/Authorization:\s*Bearer\s+\S+/gi, 'Authorization: [REDACTED]')
        // sk-… (OpenAI-style keys)
        .replace(/sk-[A-Za-z0-9]{20,}/g, '[REDACTED]')
        // AIza… (Google API keys)
        .replace(/AIza[A-Za-z0-9_\-]{20,}/g, '[REDACTED]')
        // key=… dans les URL (Gemini) — on garde le séparateur ? ou &
        .replace(/([?&])key=[^&]+/g, '$1key=[REDACTED]')
        // clés génériques "key = …" ou "apiKey=…"
        .replace(/([?&]|api[_-]?key\s*[:=]\s*)[A-Za-z0-9_\-]{16,}/gi, '$1[REDACTED]');

    // Troncature à 300 caractères maximum
    if (cleaned.length > 300) {
        cleaned = cleaned.slice(0, 299) + '…';
    }
    return cleaned;
}
