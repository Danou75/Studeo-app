import { HELP_GUIDE_FR } from './fr';
import { HELP_GUIDE_EN } from './en';
import type { HelpGuideData, HelpLanguage, HelpModule, HelpSubModule } from './types';

export * from './types';

export function getHelpGuide(language: HelpLanguage): HelpGuideData {
    return language === 'en' ? HELP_GUIDE_EN : HELP_GUIDE_FR;
}

export function normalizeSearchText(input: string): string {
    return input
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

export interface HelpSearchResult {
    module: HelpModule;
    subModule: HelpSubModule;
}

export function searchHelpGuide(guide: HelpGuideData, query: string): HelpSearchResult[] {
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) return [];

    const results: HelpSearchResult[] = [];
    for (const module of guide.modules) {
        const moduleText = normalizeSearchText(`${module.title} ${module.summary}`);
        for (const subModule of module.subModules) {
            const parts = [
                moduleText,
                subModule.title,
                subModule.purpose,
                subModule.access,
                subModule.route ?? '',
                ...subModule.keywords,
                ...subModule.steps,
                ...(subModule.options ?? []).map((o) => `${o.name} ${o.description}`),
                ...(subModule.shortcuts ?? []).map((s) => `${s.key} ${s.action}`),
                ...(subModule.troubleshooting ?? []).map((t) => `${t.problem} ${t.solution}`),
                subModule.platforms?.mac ?? '',
                subModule.platforms?.web ?? '',
                subModule.platforms?.iphone ?? '',
            ];
            if (normalizeSearchText(parts.join(' ')).includes(normalizedQuery)) {
                results.push({ module, subModule });
            }
        }
    }

    return results;
}

export function formatUserGuideMarkdown(guide: HelpGuideData): string {
    const lines: string[] = [];
    lines.push(`# ${guide.ui.fullGuideTitle} — Studeo v${guide.version}`);
    lines.push('');
    lines.push(`> *Généré automatiquement depuis \`constants/help/fr.ts\` — Mise à jour : ${guide.updatedAt}*`);
    lines.push('');
    lines.push(`## ${guide.ui.tocTitle}`);
    lines.push('');

    for (const mod of guide.modules) {
        lines.push(`- **${mod.title}**`);
        for (const sub of mod.subModules) {
            lines.push(`  - [${sub.title}](#${sub.id})`);
        }
    }

    for (const mod of guide.modules) {
        lines.push('');
        lines.push('---');
        lines.push('');
        lines.push(`## ${mod.title}`);
        lines.push('');
        lines.push(mod.summary);

        for (const sub of mod.subModules) {
            lines.push('');
            lines.push(`<a id="${sub.id}"></a>`);
            lines.push('');
            lines.push(`### ${sub.title}`);
            if (sub.route) {
                lines.push('');
                lines.push(`*Route : \`${sub.route}\`*`);
            }
            lines.push('');
            lines.push(`**${guide.ui.sections.purpose}** : ${sub.purpose}`);
            lines.push('');
            lines.push(`**${guide.ui.sections.access}** : ${sub.access}`);
            lines.push('');
            lines.push(`**${guide.ui.sections.steps}**`);
            lines.push('');
            sub.steps.forEach((step, idx) => {
                lines.push(`${idx + 1}. ${step}`);
            });

            if (sub.options && sub.options.length > 0) {
                lines.push('');
                lines.push(`**${guide.ui.sections.options}**`);
                lines.push('');
                for (const opt of sub.options) {
                    lines.push(`- **${opt.name}** : ${opt.description}`);
                }
            }

            if (sub.shortcuts && sub.shortcuts.length > 0) {
                lines.push('');
                lines.push(`**${guide.ui.sections.shortcuts}**`);
                lines.push('');
                lines.push('| Touche | Action |');
                lines.push('|---|---|');
                for (const sc of sub.shortcuts) {
                    lines.push(`| \`${sc.key}\` | ${sc.action} |`);
                }
            }

            if (sub.troubleshooting && sub.troubleshooting.length > 0) {
                lines.push('');
                lines.push(`**${guide.ui.sections.troubleshooting}**`);
                lines.push('');
                for (const item of sub.troubleshooting) {
                    lines.push(`- **${item.problem}** ${item.solution}`);
                }
            }

            if (sub.platforms && (sub.platforms.mac || sub.platforms.web || sub.platforms.iphone)) {
                lines.push('');
                lines.push(`**${guide.ui.sections.platforms}**`);
                lines.push('');
                if (sub.platforms.mac) lines.push(`- **${guide.ui.platforms.mac}** : ${sub.platforms.mac}`);
                if (sub.platforms.web) lines.push(`- **${guide.ui.platforms.web}** : ${sub.platforms.web}`);
                if (sub.platforms.iphone) lines.push(`- **${guide.ui.platforms.iphone}** : ${sub.platforms.iphone}`);
            }
        }
    }

    lines.push('');
    return lines.join('\n');
}
