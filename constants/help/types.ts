export type HelpLanguage = 'fr' | 'en';

export interface HelpOptionItem {
    name: string;
    description: string;
}

export interface HelpShortcutItem {
    key: string;
    action: string;
}

export interface HelpTroubleshootingItem {
    problem: string;
    solution: string;
}

export interface HelpPlatformNotes {
    mac?: string;
    web?: string;
    iphone?: string;
}

export interface HelpSubModule {
    id: string;
    title: string;
    route?: string;
    keywords: string[];
    /** À quoi ça sert */
    purpose: string;
    /** Y accéder */
    access: string;
    /** Pas à pas */
    steps: string[];
    /** Options */
    options?: HelpOptionItem[];
    /** Raccourcis */
    shortcuts?: HelpShortcutItem[];
    /** Problèmes fréquents */
    troubleshooting?: HelpTroubleshootingItem[];
    /** Différences Mac / Web / iPhone */
    platforms?: HelpPlatformNotes;
}

export interface HelpModule {
    id: string;
    title: string;
    icon: string;
    color: string;
    summary: string;
    subModules: HelpSubModule[];
}

export interface HelpUILabels {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    noResults: string;
    clearSearch: string;
    backToModules: string;
    backToModule: string;
    backToHelp: string;
    openFullGuide: string;
    fullGuideTitle: string;
    fullGuideSubtitle: string;
    tocTitle: string;
    close: string;
    modulesCount: string;
    subModulesCount: string;
    resultsCount: string;
    sections: {
        purpose: string;
        access: string;
        steps: string;
        options: string;
        shortcuts: string;
        troubleshooting: string;
        platforms: string;
    };
    platforms: {
        mac: string;
        web: string;
        iphone: string;
    };
    tipTitle: string;
    tipContent: string;
}

export interface HelpGuideData {
    version: string;
    updatedAt: string;
    ui: HelpUILabels;
    modules: HelpModule[];
}
