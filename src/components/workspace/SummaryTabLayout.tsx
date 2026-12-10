'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
    FactCard,
    NoteCard,
    STAGGER_CHILDREN,
} from './profile-viz';
import { budgetFor, fmtBudget } from '@/lib/budgetData';
import { companiesForCountry } from '@/lib/companiesByCountry';
import { groundStationsFor } from '@/lib/groundStations';
import type { KpiStats } from '@/lib/regionalStats';

/**
 * Summary tab · 60-second operator briefing.
 *
 * The new top-level entry point into the dossier. Pulls one
 * vital-signs row + risk + partners + strategy across the rest of
 * the tabs so the analyst gets the country in a single screen
 * without recurring drill-downs.
 *
 * Click-through affordances · each section that pulls from another
 * tab carries a "→ <tab>" jump shortcut that switches the dossier
 * to the deeper view (calls `onJumpTo(tab, subTab)`).
 */

const LAYOUT = {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { staggerChildren: STAGGER_CHILDREN } },
} as const;

const CAPABILITY_TIER_MAP: Record<string, { tier: number; label: string }> = {
    tier1_leading:    { tier: 1, label: 'Leading' },
    tier2_advanced:   { tier: 2, label: 'Advanced' },
    tier3_emerging:   { tier: 3, label: 'Emerging' },
    tier4_user:       { tier: 4, label: 'User' },
    tier4_nascent:    { tier: 4, label: 'Nascent' },
    tier5_minimal:    { tier: 5, label: 'Minimal' },
    tier5_no_agency:  { tier: 5, label: 'No agency' },
};

export interface SummaryLayoutProps {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    d: any;
    iso3: string;
    name: string;
    kpi?: KpiStats;
    reg?: KpiStats;
    region?: string;
    onJumpTo: (tab: string, subTab: string) => void;
}

export function SummaryLayoutV2({ d, iso3, name, onJumpTo }: SummaryLayoutProps) {
    const stations = useMemo(() => groundStationsFor(iso3), [iso3]);
    const companies = useMemo(() => companiesForCountry(iso3), [iso3]);
    const budget = useMemo(() => budgetFor(iso3), [iso3]);

    const tierKey = d.space_capability?.capability_tier;
    const tierInfo = tierKey ? CAPABILITY_TIER_MAP[tierKey] : undefined;
    const sovereign = d.launch_centres?.sovereign_launch_capable;
    const agencyName = d.space_capability?.agency_name;
    const agencyYear = d.space_capability?.agency_established;
    const popTotal = d.population?.total;
    const formatPop = (n: number): string => {
        if (n >= 1e9) return `${(n / 1e9).toFixed(2)} B`;
        if (n >= 1e6) return `${(n / 1e6).toFixed(1)} M`;
        if (n >= 1e3) return `${Math.round(n / 1e3)} K`;
        return n.toLocaleString('en-US');
    };

    /* Tier inline-dots value · same widget pattern used in Capability /
     * Technical · five dots filled to N, label next to the number. */
    const tierValue = tierInfo ? (
        <span style={{ display: 'inline-flex', alignItems: 'baseline' }}>
            <span>{tierInfo.tier}</span>
            <span className="pv-tier-dots" aria-label={`Tier ${tierInfo.tier} of 5`}>
                {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className="pv-tier-dot" data-on={i < tierInfo.tier ? 'true' : undefined} />
                ))}
            </span>
            <span style={{ marginLeft: 10, fontFamily: 'var(--sans)', fontSize: 12, fontWeight: 600, color: 'var(--ink-dim)', letterSpacing: '0.02em' }}>
                {tierInfo.label}
            </span>
        </span>
    ) : '—';

    /* Top 3 risks · pulled from risks.key_risks, link to Context/Risk
     * for the full radar. */
    const risks: string[] = (d.risks?.key_risks ?? []).slice(0, 3);
    /* Top 3 partners · companies registry sliced to 3, link to
     * Industry/Companies for the full list. */
    const topCompanies = companies.slice(0, 3);

    const strategy = d.national_strategy?.summary_one_line;
    const strategySource = d.national_strategy?.url
        ? { label: d.national_strategy.document_title
            ? `${d.national_strategy.document_title}${d.national_strategy.publication_year ? ' · ' + d.national_strategy.publication_year : ''}`
            : 'National strategy document',
            url: d.national_strategy.url }
        : 'National strategy document';

    return (
        <motion.div className="pv-rows" {...LAYOUT}>
            {/* Row 1 · vital signs · five operator-relevant KPIs */}
            <div className="pv-row">
                <FactCard
                    col={3}
                    eyebrow="Space capability"
                    value={tierValue}
                    caption={tierInfo ? `${name} · Tier ${tierInfo.tier} of 5` : 'Capability not classified'}
                    source={{ label: 'UNOOSA World Space Agencies', url: 'https://www.unoosa.org/oosa/en/ourwork/spaceagencies.html' }}
                    onClick={() => onJumpTo('Capability', 'Technical')}
                    onClickHint="See capability detail"
                />
                <FactCard
                    col={2}
                    eyebrow="Sovereign launch"
                    value={sovereign === true ? 'Yes' : sovereign === false ? 'No' : '—'}
                    caption={sovereign ? 'Domestic orbital access' : 'Foreign launcher dependency'}
                    onClick={() => onJumpTo('Industry', 'Infrastructure')}
                    onClickHint="View pads on map"
                />
                <FactCard
                    col={2}
                    eyebrow="Ground stations"
                    value={stations.length}
                    unit={stations.length === 1 ? 'site' : 'sites'}
                    caption="Indexed in dossier"
                    onClick={() => onJumpTo('Industry', 'Infrastructure')}
                    onClickHint="View on map"
                />
                <FactCard
                    col={3}
                    eyebrow={budget ? `Annual budget · ${budget.year}` : 'Annual budget'}
                    value={budget ? fmtBudget(budget.budgetUsd) : '—'}
                    /* The caption names the body the budget belongs to. It used
                     * to fall back to "Not on record for this country" whether
                     * or not a budget existed, so Chile printed $1M with a line
                     * underneath denying it. The two cases now read differently:
                     * a figure with no named body says which piece is missing. */
                    caption={budget?.agency
                        || (budget ? 'Funding body not on record' : 'Not on record for this country')}
                    source={budget?.source.url
                        ? { label: budget.source.label, url: budget.source.url }
                        : 'Space Foundation + OECD GBARD'}
                    onClick={() => onJumpTo('Economy', 'Space economy')}
                    onClickHint="See economy detail"
                />
                <FactCard
                    col={2}
                    eyebrow="Population"
                    value={popTotal ? formatPop(popTotal) : '—'}
                    caption={d.population?.year ? `As of ${d.population.year}` : 'Total resident'}
                    source={d.population?.source?.publisher ?? 'World Bank WDI'}
                />
            </div>

            {/* Row 2 · strategy headline (full width) */}
            {strategy && (
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow={agencyName
                            ? `Strategy · ${agencyName}${agencyYear ? ' (est. ' + agencyYear + ')' : ''}`
                            : 'National space strategy'}
                        body={strategy}
                        source={strategySource}
                        accent="violet"
                    />
                </div>
            )}

            {/* Row 3 · top risks + top partners side by side */}
            {(risks.length > 0 || topCompanies.length > 0) && (
                <div className="pv-row">
                    {risks.length > 0 && (
                        <div className="pv-bulletlist pv-c6">
                            <p className="pv-bulletlist-title" style={{ color: '#9F3F22' }}>
                                Key risks · top {risks.length}
                            </p>
                            <ul className="pv-bulletlist-items">
                                {risks.map((r, i) => (
                                    <li key={i}>
                                        <span className="pv-bulletlist-marker" style={{ background: '#9F3F22' }} aria-hidden />
                                        <span className="pv-bulletlist-label">{r}</span>
                                    </li>
                                ))}
                            </ul>
                            <p className="pv-bulletlist-source">
                                <button
                                    type="button"
                                    onClick={() => onJumpTo('Context', 'Risk')}
                                    style={{
                                        background: 'transparent', border: 0,
                                        color: 'var(--gold)', fontFamily: 'var(--sans)',
                                        fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                                        textTransform: 'uppercase', cursor: 'pointer', padding: 0,
                                    }}
                                >
                                    → Full risk radar
                                </button>
                            </p>
                        </div>
                    )}
                    {topCompanies.length > 0 && (
                        <div className={`pv-bulletlist pv-c${risks.length > 0 ? 6 : 12}${risks.length > 0 ? ' pv-divide-l' : ''}`}>
                            <p className="pv-bulletlist-title">
                                Local partners · top {topCompanies.length} of {companies.length}
                            </p>
                            <ul className="pv-bulletlist-items">
                                {topCompanies.map((c, i) => (
                                    <li key={c.id ?? i}>
                                        <span className="pv-bulletlist-marker" style={{ background: '#7C5CE6' }} aria-hidden />
                                        <span className="pv-bulletlist-label">
                                            {c.websiteUrl ? (
                                                <a
                                                    href={c.websiteUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{ color: 'inherit', textDecoration: 'none' }}
                                                >
                                                    {c.name}
                                                </a>
                                            ) : c.name}
                                            {c.locationName && (
                                                <span style={{
                                                    marginLeft: 8,
                                                    fontFamily: 'var(--sans)',
                                                    fontSize: 11,
                                                    fontWeight: 500,
                                                    color: 'var(--ink-faint)',
                                                }}>
                                                    · {c.locationName}
                                                </span>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <p className="pv-bulletlist-source">
                                <button
                                    type="button"
                                    onClick={() => onJumpTo('Industry', 'Companies')}
                                    style={{
                                        background: 'transparent', border: 0,
                                        color: 'var(--gold)', fontFamily: 'var(--sans)',
                                        fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                                        textTransform: 'uppercase', cursor: 'pointer', padding: 0,
                                    }}
                                >
                                    → All {companies.length} companies
                                </button>
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* Row 4 · country summary as editorial note · pulls
                from `communities.summary` which carries the country's
                geopolitical positioning. Provides immediate
                situational context the vital-signs row can't. */}
            {d.communities?.summary && (
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow="Country positioning"
                        body={d.communities.summary}
                        source="Dossier · MRG / regional analysts"
                        accent="slate"
                    />
                </div>
            )}
        </motion.div>
    );
}
