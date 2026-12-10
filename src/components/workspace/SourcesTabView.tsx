'use client';

import type { DossierSource } from '@/lib/dossierTypes';

/**
 * Sources tab · the dossier's grouped bibliography.
 *
 * Replaces the old header "Sources" button + modal-only overlay and the
 * inline Context list. Every source that feeds THIS country's dossier
 * is aggregated, grouped by the section it backs, de-duplicated, and
 * sorted Tier 1 first. Each row shows title · publisher · year, a
 * token-based tier chip (NOT the legacy navy SourceBadge), the claim it
 * supports, and a "View origin ↗" link.
 *
 * This is the one place vertical scroll is allowed — it's a reference
 * list and lives inside `.ws-panel-body`, which already scrolls.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface SourcesTabViewProps {
    d: any;
    name: string;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Ordered section list · label + the source(s) it pulls from the
 *  dossier. Each entry resolves to zero or more DossierSource objects. */
const TIER_LABEL: Record<number, string> = {
    1: 'Tier 1 · official',
    2: 'Tier 2 · survey',
    3: 'Tier 3 · curated',
    4: 'Tier 4 · inferred',
};
/** Accent tint per tier · token-based, radius 7. NOT the
 *  legacy SourceBadge navy/blue. */
const TIER_ACCENT: Record<number, string> = {
    1: 'emerald',
    2: 'sky',
    3: 'slate',
    4: 'amber',
};

type RawSource = DossierSource | undefined | null;

function arr(x: unknown): DossierSource[] {
    if (!x) return [];
    return (Array.isArray(x) ? x : [x]).filter(Boolean) as DossierSource[];
}

/** Normalise a completion-cell source ({label,url,dataDate,confidence}) into
 *  the DossierSource shape the bibliography renders, so the World Bank GDP and
 *  literacy citations surface in the Sources tab like every other source. */
function cell2src(x: unknown, supports: string): DossierSource | null {
    if (!x || typeof x !== 'object') return null;
    const c = x as { label?: string; title?: string; publisher?: string; url?: string; dataDate?: string; year?: number | string };
    if (!c.url) return null;
    const yr = c.year ?? (typeof c.dataDate === 'string' ? c.dataDate.slice(0, 4) : undefined);
    return {
        title: c.title || c.label || c.publisher || c.url,
        publisher: c.publisher || c.label,
        url: c.url, year: yr as number | string | undefined,
        tier: 1, quality: 'official_data', supports,
    } as DossierSource;
}

export function SourcesTabView({ d, name }: SourcesTabViewProps) {
    /* Ordered sections · drop empties, dedupe within a section by
     * url||title, sort each section Tier 1 first. */
    const sections: Array<{ label: string; sources: RawSource[] }> = [
        { label: 'Population',                sources: [d.population?.source] },
        { label: 'Demographics',              sources: [d.demographics?.source] },
        { label: 'GDP per capita',            sources: [cell2src((d as { gdp_per_capita_source?: unknown }).gdp_per_capita_source, 'GDP per capita (current US$)')] },
        { label: 'Literacy',                  sources: [cell2src((d.demographics as { literacy_source?: unknown } | undefined)?.literacy_source, 'adult literacy rate')] },
        { label: 'Internet',                  sources: [d.internet?.source] },
        { label: 'Languages',                 sources: [d.languages?.source] },
        { label: 'Communities',               sources: d.communities?.sources ?? [] },
        { label: 'Communication environment', sources: d.communication_environment?.sources ?? [] },
        { label: 'Trust',                     sources: [d.trust?.survey_source] },
        { label: 'Space support',             sources: d.space_support?.sources ?? [] },
        { label: 'Space capability',          sources: [d.space_capability?.source] },
        { label: 'Legal framework',           sources: d.legal_framework?.sources ?? [] },
        { label: 'EO relevance',              sources: [d.eo_relevance?.source] },
        { label: 'Media landscape',           sources: d.media_landscape?.sources ?? [] },
        { label: 'National strategy',         sources: d.national_strategy?.sources ?? [] },
        { label: 'Launch centres',            sources: d.launch_centres?.sources ?? [] },
        { label: 'Space culture',             sources: d.space_culture?.sources ?? [] },
        { label: 'People',                    sources: d.people?.sources ?? [] },
    ];

    const groups = sections
        .map(s => {
            const flat = s.sources.flatMap(arr).filter(src => src && (src.url || src.title));
            const unique = Array.from(new Map(flat.map(src => [src.url || src.title, src])).values());
            unique.sort((a, b) => (a.tier ?? 9) - (b.tier ?? 9));
            return { label: s.label, sources: unique };
        })
        .filter(g => g.sources.length > 0);

    /* Evidence-base rollup · unique across the whole dossier + tier
     * counts for the summary band. */
    const allUnique = Array.from(
        new Map(groups.flatMap(g => g.sources).map(s => [s.url || s.title, s])).values()
    );
    const tierCount = (t: number) => allUnique.filter(s => s.tier === t).length;

    if (allUnique.length === 0) {
        return (
            <div className="ev-bib-empty">
                <p className="ev-bib-empty-title">No sources catalogued yet</p>
                <p className="ev-bib-empty-sub">
                    This dossier draws on regional defaults · per-field attributions for {name} are pending.
                </p>
            </div>
        );
    }

    return (
        <div className="ev-bib2">
            {/* Summary band */}
            <div className="ev-bib-summary">
                <span className="ev-bib-summary-n">{allUnique.length}</span>
                <span className="ev-bib-summary-l">
                    unique source{allUnique.length === 1 ? '' : 's'}
                    <span className="ev-bib-summary-roll">
                        {tierCount(1)} Tier 1 official · {tierCount(2)} Tier 2 survey · {tierCount(3) + tierCount(4)} curated
                    </span>
                </span>
            </div>

            {groups.map(g => (
                <div key={g.label} className="ev-bib-group">
                    <p className="ev-bib-group-h">{g.label}</p>
                    {g.sources.map((s, i) => (
                        <div key={(s!.url || s!.title) + i} className="ev-bib-row">
                            <div className="ev-bib-row-head">
                                <span className="ev-bib-row-title">{s!.title || s!.publisher}</span>
                                {s!.tier != null && (
                                    <span className={`ev-bib-tier ev-bib-tier-${TIER_ACCENT[s!.tier] ?? 'slate'}`}>
                                        {TIER_LABEL[s!.tier] ?? `Tier ${s!.tier}`}
                                    </span>
                                )}
                            </div>
                            <p className="ev-bib-row-meta">
                                {s!.publisher ? s!.publisher : ''}{s!.year ? ` · ${s!.year}` : ''}
                            </p>
                            {s!.supports && (
                                <p className="ev-bib-supports">Backs · {s!.supports}</p>
                            )}
                            {s!.url && (
                                <a className="ev-bib-row-link" href={s!.url} target="_blank" rel="noopener noreferrer">
                                    View origin ↗
                                </a>
                            )}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}
