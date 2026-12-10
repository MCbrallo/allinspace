'use client';

import { motion } from 'framer-motion';
import { companyFor, tiersFor } from '@/lib/companies';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { useWorkspace } from './workspaceStore';

/**
 * Company / organisation entity surface.
 *
 * Reads from `companyFor(id)` which merges the featured tier over
 * Wikidata. Mirrors SatelliteDetail v2's editorial style: serif
 * name, codes row, chips, hairline-separated sections, definition
 * list for the spec sheet, no tile chrome.
 *
 * Sections (top to bottom)
 *
 *   IDENTITY  · serif name, alt-names italic, chips (kind, country,
 *               tier badge)
 *   ABSTRACT  · one-line Wikidata description (always when present)
 *   SPEC      · definition list · HQ, founded, country, employees,
 *               (defunct year when applicable)
 *   MISSION   · featured-only · curated paragraph + sourced cites
 *   PRODUCTS  · chip cloud of up to 8 products / launchers / sats
 *   LINKS     · website, Wikipedia
 *
 * Hidden when missing data · we never render an empty section. The
 * surface stays compact for organisations with thin Wikidata records.
 */

const TONE = {
    sky:     '#1F3A6B',
    amber:   '#8B4F1A',
    emerald: '#1B5E3F',
    violet:  '#4A2570',
    rose:    '#7E2240',
    slate:   '#475467',
};

const KIND_LABEL: Record<string, string> = {
    manufacturer:    'Aerospace manufacturer',
    launch_provider: 'Launch provider',
    agency:          'Space agency',
};
const KIND_COLOR: Record<string, string> = {
    manufacturer:    TONE.violet,
    launch_provider: TONE.amber,
    agency:          TONE.emerald,
};

/** Tier badge · "Featured" / "Catalogue" / Not in registry. Mirrors
 *  the SatelliteDetail badge so the user reads data depth the same
 *  way across entity types. */
function tierBadge(id: string): { label: string; color: string } {
    const t = tiersFor(id);
    if (t.featured) return { label: 'Featured', color: TONE.emerald };
    if (t.wikidata) return { label: 'Catalogue', color: TONE.sky };
    return { label: 'Not registered', color: TONE.slate };
}

/** Definition-list row · same shape as SatelliteDetail's Row. Lives
 *  at module scope (lint rightly forbids declaring components inside
 *  another component's render body). */
function Row({ term, value, empty }: {
    term: string;
    value: React.ReactNode | null | undefined;
    empty?: string;
}) {
    const isEmpty = value == null || value === '';
    if (isEmpty && !empty) return null;       // hide rows with no value
    return (
        <>
            <dt>{term}</dt>
            <dd className={isEmpty ? 'sd-empty' : ''}>{isEmpty ? empty : value}</dd>
        </>
    );
}

export default function CompanyDetail({ id }: { id: string }) {
    const { select } = useWorkspace();
    const rec = companyFor(id);

    if (!rec) {
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Organisation</p>
                    <p className="ws-panel-sub">Not in catalogue</p>
                </div>
                <div className="ws-panel-body sd">
                    <p className="sd-empty">
                        No record found for id <code>{id}</code>. The pivot link
                        that brought you here may be pointing at a Wikidata entity
                        we have not ingested · re-run npm run ingest:companies to
                        refresh.
                    </p>
                </div>
            </>
        );
    }

    const badge = tierBadge(id);
    const kindLabel = KIND_LABEL[rec.kind] || rec.kind;
    const kindColor = KIND_COLOR[rec.kind] || TONE.slate;
    const country = rec.country ? resolveByISO3(rec.country) : null;
    const iso2 = country?.iso2.toLowerCase() ?? '';

    const pivotToCountry = () => {
        if (!country || !rec.country) return;
        select({ type: 'country', iso3: rec.country, name: country.name });
    };

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Organisation</p>
                <p className="ws-panel-sub">{kindLabel}</p>
            </div>

            <div className="ws-panel-body sd">

                {/* ── Identity ───────────────────────────────────── */}
                <header className="sd-id">
                    <h2 className="sd-name">{rec.name}</h2>
                    {rec.altNames && rec.altNames.length > 0 && (
                        <p className="sd-alt">{rec.altNames.slice(0, 3).join(' · ')}</p>
                    )}
                    <div className="sd-chips">
                        <span className="sd-chip" style={{ ['--chip' as string]: kindColor }}>
                            {kindLabel}
                        </span>
                        {country && (
                            <button
                                type="button"
                                className="sd-chip sd-chip-pivot"
                                onClick={pivotToCountry}
                                title={`Open ${country.name}`}
                                style={{ ['--chip' as string]: TONE.sky }}
                            >
                                {iso2 && (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img className="sd-chip-flag"
                                        src={`https://flagcdn.com/w20/${iso2}.png`}
                                        srcSet={`https://flagcdn.com/w40/${iso2}.png 2x`}
                                        alt="" loading="lazy" decoding="async" />
                                )}
                                {country.name}
                            </button>
                        )}
                        <span className="sd-chip" style={{ ['--chip' as string]: badge.color }}>
                            {badge.label}
                        </span>
                    </div>
                </header>

                {/* ── Abstract (Wikidata short description) ────── */}
                {rec.description && (
                    <p className="sd-abstract">{rec.description}</p>
                )}

                {/* ── Spec sheet · founded / HQ / employees ──── */}
                <motion.section
                    className="sd-section"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                    <h3 className="sd-h" style={{ color: TONE.violet }}>Profile</h3>
                    <dl className="sd-dl">
                        <Row term="Founded" value={rec.foundedYear} empty="Date unknown"/>
                        <Row term="HQ"      value={rec.hq}/>
                        <Row term="People"  value={rec.employees ? rec.employees.toLocaleString('en-US') : null}/>
                        {rec.defunctYear && <Row term="Defunct" value={rec.defunctYear}/>}
                    </dl>
                </motion.section>

                {/* ── Mission narrative · featured only ────────── */}
                {rec.missionNote && (
                    <motion.section
                        className="sd-mission"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.amber }}>Mission</h3>
                        <p className="sd-prose">{rec.missionNote}</p>
                        {rec.sources && rec.sources.length > 0 && (
                            <p className="sd-sources">
                                {rec.sources.map((src, i) => (
                                    <a key={i} href={src.url} target="_blank" rel="noopener noreferrer">
                                        {src.label} ↗
                                    </a>
                                ))}
                            </p>
                        )}
                    </motion.section>
                )}

                {/* ── Products · chip cloud ────────────────────── */}
                {rec.products && rec.products.length > 0 && (
                    <motion.section
                        className="sd-related"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.16, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.rose }}>Key products</h3>
                        <div className="sd-related-list">
                            {rec.products.slice(0, 8).map(p => (
                                <span key={p} className="sd-related-chip sd-related-chip-static">{p}</span>
                            ))}
                        </div>
                    </motion.section>
                )}

                {/* ── External links ───────────────────────────── */}
                {(rec.websiteUrl || rec.wikipediaUrl) && (
                    <nav className="sd-links" aria-label="External links">
                        {rec.websiteUrl && (
                            <a href={rec.websiteUrl} target="_blank" rel="noopener noreferrer">Website ↗</a>
                        )}
                        {rec.wikipediaUrl && (
                            <a href={rec.wikipediaUrl} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}
