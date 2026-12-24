import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from './ui/Button';
import { useTranslation } from '../contexts/LanguageContext';
import {
    getHelpGuide,
    searchHelpGuide,
    HelpGuideData,
    HelpModule,
    HelpSubModule,
} from '../constants/help';

interface HelpModalProps {
    isOpen: boolean;
    onClose: () => void;
}

type HelpView =
    | { kind: 'home' }
    | { kind: 'module'; moduleId: string }
    | { kind: 'submodule'; moduleId: string; subModuleId: string }
    | { kind: 'full-guide' };

const SubModuleSheet: React.FC<{
    subModule: HelpSubModule;
    guide: HelpGuideData;
}> = ({ subModule, guide }) => {
    const labels = guide.ui.sections;
    const hasOptions = Boolean(subModule.options && subModule.options.length > 0);
    const hasShortcuts = Boolean(subModule.shortcuts && subModule.shortcuts.length > 0);
    const hasTroubleshooting = Boolean(
        subModule.troubleshooting && subModule.troubleshooting.length > 0,
    );
    const hasPlatforms = Boolean(
        subModule.platforms &&
            (subModule.platforms.mac || subModule.platforms.web || subModule.platforms.iphone),
    );

    return (
        <div className="space-y-4">
            {/* À quoi ça sert */}
            <section className="p-4 rounded-xl bg-background border border-border/60">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-1.5 flex items-center gap-2">
                    <i className="fas fa-info-circle" /> {labels.purpose}
                </h4>
                <p className="text-sm text-text leading-relaxed">{subModule.purpose}</p>
            </section>

            {/* Y accéder */}
            <section className="p-4 rounded-xl bg-background border border-border/60">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-1.5 flex items-center gap-2">
                    <i className="fas fa-compass" /> {labels.access}
                </h4>
                <p className="text-sm text-text leading-relaxed">{subModule.access}</p>
                {subModule.route && (
                    <span className="inline-block mt-2 px-2 py-0.5 rounded bg-primary/10 text-primary font-mono text-[11px]">
                        {subModule.route}
                    </span>
                )}
            </section>

            {/* Pas à pas */}
            <section className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-2 px-1">
                    <i className="fas fa-list-ol" /> {labels.steps}
                </h4>
                <ol className="space-y-2">
                    {subModule.steps.map((step, idx) => (
                        <li
                            key={idx}
                            className="p-3.5 rounded-xl bg-background border border-border/60 flex gap-3 items-start"
                        >
                            <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                                {idx + 1}
                            </span>
                            <span className="text-sm text-text leading-relaxed flex-1">{step}</span>
                        </li>
                    ))}
                </ol>
            </section>

            {/* Options */}
            {hasOptions && (
                <section className="p-4 rounded-xl bg-background border border-border/60">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-2 flex items-center gap-2">
                        <i className="fas fa-sliders-h" /> {labels.options}
                    </h4>
                    <dl className="space-y-2">
                        {subModule.options!.map((opt) => (
                            <div key={opt.name} className="text-sm">
                                <dt className="font-semibold text-text">{opt.name}</dt>
                                <dd className="text-text-muted leading-relaxed">{opt.description}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            )}

            {/* Raccourcis */}
            {hasShortcuts && (
                <section className="p-4 rounded-xl bg-background border border-border/60 overflow-x-auto">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-2 flex items-center gap-2">
                        <i className="fas fa-keyboard" /> {labels.shortcuts}
                    </h4>
                    <table className="w-full text-sm text-left">
                        <tbody>
                            {subModule.shortcuts!.map((sc) => (
                                <tr key={sc.key} className="border-b border-border/40 last:border-0">
                                    <td className="py-1.5 pr-3 whitespace-nowrap">
                                        <kbd className="px-2 py-0.5 rounded bg-background-tertiary border border-border font-mono text-xs font-semibold text-text">
                                            {sc.key}
                                        </kbd>
                                    </td>
                                    <td className="py-1.5 text-text-muted">{sc.action}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            )}

            {/* Problèmes fréquents */}
            {hasTroubleshooting && (
                <section className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2 flex items-center gap-2">
                        <i className="fas fa-wrench" /> {labels.troubleshooting}
                    </h4>
                    <div className="space-y-2.5">
                        {subModule.troubleshooting!.map((item) => (
                            <div key={item.problem} className="text-sm">
                                <p className="font-semibold text-text">{item.problem}</p>
                                <p className="text-text-muted leading-relaxed mt-0.5">{item.solution}</p>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Différences Mac / Web / iPhone */}
            {hasPlatforms && (
                <section className="p-4 rounded-xl bg-background border border-border/60">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-2 flex items-center gap-2">
                        <i className="fas fa-laptop" /> {labels.platforms}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        {subModule.platforms!.mac && (
                            <div className="p-3 rounded-lg bg-background-secondary border border-border/50">
                                <p className="font-bold text-text mb-1 flex items-center gap-1.5">
                                    <i className="fab fa-apple" /> {guide.ui.platforms.mac}
                                </p>
                                <p className="text-text-muted leading-relaxed">{subModule.platforms!.mac}</p>
                            </div>
                        )}
                        {subModule.platforms!.web && (
                            <div className="p-3 rounded-lg bg-background-secondary border border-border/50">
                                <p className="font-bold text-text mb-1 flex items-center gap-1.5">
                                    <i className="fas fa-globe" /> {guide.ui.platforms.web}
                                </p>
                                <p className="text-text-muted leading-relaxed">{subModule.platforms!.web}</p>
                            </div>
                        )}
                        {subModule.platforms!.iphone && (
                            <div className="p-3 rounded-lg bg-background-secondary border border-border/50">
                                <p className="font-bold text-text mb-1 flex items-center gap-1.5">
                                    <i className="fas fa-mobile-alt" /> {guide.ui.platforms.iphone}
                                </p>
                                <p className="text-text-muted leading-relaxed">{subModule.platforms!.iphone}</p>
                            </div>
                        )}
                    </div>
                </section>
            )}
        </div>
    );
};

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
    const { language } = useTranslation();
    const guide = useMemo(
        () => getHelpGuide(language === 'en' ? 'en' : 'fr'),
        [language],
    );
    const [view, setView] = useState<HelpView>({ kind: 'home' });
    const [searchQuery, setSearchQuery] = useState('');
    const [mobileTocOpen, setMobileTocOpen] = useState(false);
    const contentScrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    useEffect(() => {
        contentScrollRef.current?.scrollTo?.({ top: 0 });
    }, [view]);

    const searchResults = useMemo(
        () => searchHelpGuide(guide, searchQuery),
        [guide, searchQuery],
    );

    if (!isOpen) return null;

    const currentModule: HelpModule | undefined =
        view.kind === 'module' || view.kind === 'submodule'
            ? guide.modules.find((m) => m.id === view.moduleId)
            : undefined;

    const currentSubModule: HelpSubModule | undefined =
        view.kind === 'submodule' && currentModule
            ? currentModule.subModules.find((s) => s.id === view.subModuleId)
            : undefined;

    const isSearching = searchQuery.trim().length > 0;

    const scrollToGuideAnchor = (id: string) => {
        const el = document.getElementById(`help-guide-${id}`);
        el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        setMobileTocOpen(false);
    };

    const renderHome = () => (
        <>
            <div className="p-4 md:p-6 border-b border-border bg-background-tertiary shrink-0 space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20 shrink-0">
                            <i className="fas fa-question-circle text-lg" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-lg md:text-xl font-bold text-text truncate">
                                {guide.ui.title}
                            </h2>
                            <p className="text-[11px] md:text-xs text-text-muted truncate">
                                {guide.ui.subtitle}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={guide.ui.close}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-background transition-colors shrink-0"
                    >
                        <i className="fas fa-times" />
                    </button>
                </div>

                {/* Search bar */}
                <div className="relative">
                    <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-xs" />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={guide.ui.searchPlaceholder}
                        aria-label={guide.ui.searchPlaceholder}
                        className="w-full pl-9 pr-16 py-2 rounded-xl border border-border bg-background text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    {isSearching && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-primary hover:underline"
                        >
                            {guide.ui.clearSearch}
                        </button>
                    )}
                </div>
            </div>

            <div
                ref={contentScrollRef}
                className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 bg-gradient-to-b from-background-secondary to-background min-h-0"
            >
                {isSearching ? (
                    <div className="space-y-3">
                        <p className="text-xs font-semibold text-text-muted">
                            {guide.ui.resultsCount.replace('{count}', String(searchResults.length))}
                        </p>
                        {searchResults.length === 0 ? (
                            <div className="p-8 rounded-xl border border-dashed border-border text-center text-sm text-text-muted">
                                <i className="fas fa-search text-2xl opacity-40 mb-2 block" />
                                {guide.ui.noResults}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {searchResults.map(({ module, subModule }) => (
                                    <button
                                        key={`${module.id}-${subModule.id}`}
                                        type="button"
                                        onClick={() =>
                                            setView({
                                                kind: 'submodule',
                                                moduleId: module.id,
                                                subModuleId: subModule.id,
                                            })
                                        }
                                        className="w-full text-left p-4 rounded-xl bg-background border border-border/60 hover:border-primary/40 hover:shadow-sm transition-all"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-sm text-text">
                                                {subModule.title}
                                            </span>
                                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                                                {module.title}
                                            </span>
                                        </div>
                                        <p className="text-xs text-text-muted mt-1 line-clamp-2">
                                            {subModule.purpose}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                            {guide.modules.map((mod) => (
                                <button
                                    key={mod.id}
                                    type="button"
                                    onClick={() => setView({ kind: 'module', moduleId: mod.id })}
                                    className="text-left p-4 rounded-xl bg-background border border-border/60 hover:border-primary/40 hover:shadow-md transition-all group"
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                                            <i
                                                className={`fas ${mod.icon} ${mod.color} group-hover:scale-110 transition-transform`}
                                            />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-bold text-sm text-text group-hover:text-primary transition-colors">
                                                {mod.title}
                                            </h3>
                                            <p className="text-xs text-text-muted mt-1 leading-relaxed">
                                                {mod.summary}
                                            </p>
                                            <p className="text-[11px] font-medium text-primary mt-2">
                                                {guide.ui.subModulesCount.replace(
                                                    '{count}',
                                                    String(mod.subModules.length),
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>

                        <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
                            <h4 className="flex items-center gap-2 font-bold text-primary text-sm mb-1">
                                <i className="fas fa-lightbulb" /> {guide.ui.tipTitle}
                            </h4>
                            <p className="text-xs text-text-muted leading-relaxed">
                                {guide.ui.tipContent}
                            </p>
                        </div>

                        <div className="p-4 rounded-xl bg-gradient-to-r from-primary/10 to-success/10 border border-primary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h4 className="flex items-center gap-2 font-bold text-primary text-sm">
                                    <i className="fas fa-book" /> {guide.ui.fullGuideTitle}
                                </h4>
                                <p className="text-xs text-text-muted mt-0.5">
                                    {guide.ui.fullGuideSubtitle}
                                </p>
                            </div>
                            <Button
                                onClick={() => setView({ kind: 'full-guide' })}
                                variant="primary"
                                size="sm"
                                className="shrink-0"
                            >
                                <i className="fas fa-book-open mr-2" />
                                {guide.ui.openFullGuide}
                            </Button>
                        </div>
                    </>
                )}
            </div>

            <div className="p-3 md:p-4 border-t border-border bg-background-tertiary flex justify-center shrink-0">
                <Button onClick={onClose} variant="primary" className="rounded-xl px-10">
                    {guide.ui.close}
                </Button>
            </div>
        </>
    );

    const renderModule = (mod: HelpModule) => (
        <>
            <div className="p-4 md:p-6 border-b border-border bg-background-tertiary shrink-0">
                <div className="flex items-center justify-between mb-3">
                    <button
                        type="button"
                        onClick={() => setView({ kind: 'home' })}
                        className="flex items-center gap-2 text-primary text-xs md:text-sm font-medium hover:underline"
                    >
                        <i className="fas fa-arrow-left" /> {guide.ui.backToModules}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={guide.ui.close}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-background transition-colors"
                    >
                        <i className="fas fa-times" />
                    </button>
                </div>
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <i className={`fas ${mod.icon} ${mod.color} text-lg`} />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-lg md:text-2xl font-bold text-text truncate">{mod.title}</h2>
                        <p className="text-xs md:text-sm text-text-muted mt-0.5">{mod.summary}</p>
                    </div>
                </div>
            </div>

            <div
                ref={contentScrollRef}
                className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3 bg-gradient-to-b from-background-secondary to-background min-h-0"
            >
                {mod.subModules.map((sub) => (
                    <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                            setView({ kind: 'submodule', moduleId: mod.id, subModuleId: sub.id })
                        }
                        className="w-full text-left p-4 rounded-xl bg-background border border-border/60 hover:border-primary/40 hover:shadow-sm transition-all flex items-center gap-3"
                    >
                        <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-sm text-text">{sub.title}</h3>
                            <p className="text-xs text-text-muted mt-1 line-clamp-2">{sub.purpose}</p>
                        </div>
                        <i className="fas fa-chevron-right text-xs text-primary/60 shrink-0" />
                    </button>
                ))}
            </div>

            <div className="p-3 md:p-4 border-t border-border bg-background-tertiary flex justify-between shrink-0">
                <Button onClick={() => setView({ kind: 'home' })} variant="secondary" size="sm">
                    <i className="fas fa-arrow-left mr-2" /> {guide.ui.backToModules}
                </Button>
                <Button onClick={onClose} variant="primary" size="sm">
                    {guide.ui.close}
                </Button>
            </div>
        </>
    );

    const renderSubModule = (mod: HelpModule, sub: HelpSubModule) => (
        <>
            <div className="p-4 md:p-6 border-b border-border bg-background-tertiary shrink-0">
                <div className="flex items-center justify-between mb-3 gap-2">
                    <div className="flex items-center gap-3 flex-wrap text-xs md:text-sm font-medium">
                        <button
                            type="button"
                            onClick={() => setView({ kind: 'home' })}
                            className="text-text-muted hover:text-primary transition-colors"
                        >
                            {guide.ui.backToModules}
                        </button>
                        <span className="text-text-muted">/</span>
                        <button
                            type="button"
                            onClick={() => setView({ kind: 'module', moduleId: mod.id })}
                            className="flex items-center gap-1.5 text-primary hover:underline"
                        >
                            <i className="fas fa-arrow-left text-[10px]" /> {mod.title}
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={guide.ui.close}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-background transition-colors shrink-0"
                    >
                        <i className="fas fa-times" />
                    </button>
                </div>
                <h2 className="text-lg md:text-2xl font-bold text-text">{sub.title}</h2>
            </div>

            <div
                ref={contentScrollRef}
                className="flex-1 overflow-y-auto p-4 md:p-6 bg-gradient-to-b from-background-secondary to-background min-h-0"
            >
                <div className="max-w-3xl mx-auto">
                    <SubModuleSheet subModule={sub} guide={guide} />
                </div>
            </div>

            <div className="p-3 md:p-4 border-t border-border bg-background-tertiary flex justify-between shrink-0">
                <Button
                    onClick={() => setView({ kind: 'module', moduleId: mod.id })}
                    variant="secondary"
                    size="sm"
                >
                    <i className="fas fa-arrow-left mr-2" /> {guide.ui.backToModule}
                </Button>
                <Button onClick={onClose} variant="primary" size="sm">
                    {guide.ui.close}
                </Button>
            </div>
        </>
    );

    const renderFullGuide = () => (
        <>
            <div className="p-4 md:p-6 border-b border-border bg-background-tertiary shrink-0">
                <div className="flex items-center justify-between mb-2">
                    <button
                        type="button"
                        onClick={() => setView({ kind: 'home' })}
                        className="flex items-center gap-2 text-primary text-xs md:text-sm font-medium hover:underline"
                    >
                        <i className="fas fa-arrow-left" /> {guide.ui.backToHelp}
                    </button>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setMobileTocOpen((v) => !v)}
                            className="md:hidden px-2.5 py-1 rounded-lg bg-background border border-border text-xs font-semibold text-text flex items-center gap-1.5"
                        >
                            <i className="fas fa-bars text-[10px]" /> {guide.ui.tocTitle}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={guide.ui.close}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-background transition-colors"
                        >
                            <i className="fas fa-times" />
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white shrink-0">
                        <i className="fas fa-book" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-lg md:text-xl font-bold text-text truncate">
                            {guide.ui.fullGuideTitle}
                        </h2>
                        <p className="text-xs text-text-muted truncate">
                            Studeo v{guide.version} • {guide.updatedAt}
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
                {/* 2-level Table of Contents (collapsible on mobile) */}
                <nav
                    aria-label={guide.ui.tocTitle}
                    className={`${
                        mobileTocOpen ? 'block max-h-60 border-b' : 'hidden'
                    } md:block md:w-64 md:max-h-none md:border-b-0 md:border-r border-border bg-background overflow-y-auto p-3 shrink-0`}
                >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-2 px-2">
                        {guide.ui.tocTitle}
                    </p>
                    <ul className="space-y-2 text-xs">
                        {guide.modules.map((mod) => (
                            <li key={mod.id}>
                                <button
                                    type="button"
                                    onClick={() => scrollToGuideAnchor(mod.id)}
                                    className="w-full text-left font-bold text-text hover:text-primary px-2 py-1 rounded transition-colors"
                                >
                                    {mod.title}
                                </button>
                                <ul className="pl-3 mt-0.5 space-y-0.5 border-l border-border/60 ml-2">
                                    {mod.subModules.map((sub) => (
                                        <li key={sub.id}>
                                            <button
                                                type="button"
                                                onClick={() => scrollToGuideAnchor(sub.id)}
                                                className="w-full text-left text-text-muted hover:text-primary px-2 py-1 rounded transition-colors"
                                            >
                                                {sub.title}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ul>
                </nav>

                {/* Continuous reading content */}
                <div
                    ref={contentScrollRef}
                    className="flex-1 overflow-y-auto p-4 md:p-8 bg-gradient-to-b from-background-secondary to-background min-h-0"
                >
                    <div className="max-w-3xl mx-auto space-y-10">
                        {guide.modules.map((mod) => (
                            <section
                                key={mod.id}
                                id={`help-guide-${mod.id}`}
                                className="space-y-6 scroll-mt-4"
                            >
                                <div className="border-b border-border pb-3">
                                    <h2 className="text-xl md:text-2xl font-black text-text flex items-center gap-2.5">
                                        <i className={`fas ${mod.icon} ${mod.color}`} />
                                        {mod.title}
                                    </h2>
                                    <p className="text-sm text-text-muted mt-1">{mod.summary}</p>
                                </div>

                                {mod.subModules.map((sub) => (
                                    <article
                                        key={sub.id}
                                        id={`help-guide-${sub.id}`}
                                        className="space-y-3 scroll-mt-4"
                                    >
                                        <h3 className="text-lg font-bold text-text">{sub.title}</h3>
                                        <SubModuleSheet subModule={sub} guide={guide} />
                                    </article>
                                ))}
                            </section>
                        ))}
                    </div>
                </div>
            </div>

            <div className="p-3 md:p-4 border-t border-border bg-background-tertiary flex justify-between shrink-0">
                <Button onClick={() => setView({ kind: 'home' })} variant="secondary" size="sm">
                    <i className="fas fa-arrow-left mr-2" /> {guide.ui.backToHelp}
                </Button>
                <Button onClick={onClose} variant="primary" size="sm">
                    {guide.ui.close}
                </Button>
            </div>
        </>
    );

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={guide.ui.title}
            className="fixed inset-0 z-[100] flex items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="bg-background-secondary w-full h-full sm:h-[85vh] sm:max-w-5xl sm:rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden">
                {view.kind === 'full-guide'
                    ? renderFullGuide()
                    : view.kind === 'submodule' && currentModule && currentSubModule
                        ? renderSubModule(currentModule, currentSubModule)
                        : view.kind === 'module' && currentModule
                            ? renderModule(currentModule)
                            : renderHome()}
            </div>
        </div>
    );
};
