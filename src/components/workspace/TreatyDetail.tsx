'use client';

import { motion } from 'framer-motion';
import { treatyFor, tiersFor } from '@/lib/treaties';
import { COVERAGE_TOTAL } from '@/lib/coverage';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { useWorkspace } from './workspaceStore';

/**
 * Treaty / international instrument entity surface · Tier 3.
 *
 * Reads from treatyFor(id) which merges the featured curation with the
 * dossier-derived signatory list (and the optional Wikidata date
 * enrichment). Mirrors the SatelliteDetail / CompanyDetail / SpaceportDetail
 * editorial pattern: serif name, codes row, chips, hairline-separated
 * sections, no tile chrome.
 *
 * Sections (top to bottom)
 *
 *   IDENTITY   · serif name, formal title (italic alt), kind chip,
 *                year chip, depositary chip when available
 *   ABSTRACT   · curated 2-3 paragraph description (the editorial copy)
 *   PROFILE    · definition list · Year, Articles, Depositary, Opened at
 *   STATUS     · ratification summary · "N states have ratified, M more
 *                have signed without ratifying"
 *   SIGNATORIES · scrollable flag-chip cloud of the ratified states.
 *                 Each chip pivots to the country dossier. Signed-only
 *                 states render below in a muted second row.
 *   LINKS      · Full text · Wikipedia
 *
 * Empty handling · informal regimes (MTCR, HCoC) have no article count
 * or depositary in the canonical sense; their PROFILE rows hide
 * cleanly. The signatories block always renders for the 8 catalogued
 * instruments because the dossier registry guarantees coverage.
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
    un_treaty:           'UN treaty',
    informal_instrument: 'Informal instrument',
};
const KIND_COLOR: Record<string, string> = {
    un_treaty:           TONE.violet,
    informal_instrument: TONE.amber,
};

function Row({ term, value, empty }: {
    term: string;
    value: React.ReactNode | null | undefined;
    empty?: string;
}) {
    const isEmpty = value == null || value === '';
    if (isEmpty && !empty) return null;
    return (
        <>
            <dt>{term}</dt>
            <dd className={isEmpty ? 'sd-empty' : ''}>{isEmpty ? empty : value}</dd>
        </>
    );
}

export default function TreatyDetail({ id }: { id: string }) {
    const { select } = useWorkspace();
    const rec = treatyFor(id);

    if (!rec) {
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Treaty</p>
                    <p className="ws-panel-sub">Not in catalogue</p>
                </div>
                <div className="ws-panel-body sd">
                    <p className="sd-empty">
                        No record found for id <code>{id}</code>. The eight
                        instruments catalogued are listed in
                        src/lib/database/featuredTreaties.ts.
                    </p>
                </div>
            </>
        );
    }

    const t = tiersFor(id);
    const kindLabel = KIND_LABEL[rec.kind] || rec.kind;
    const kindColor = KIND_COLOR[rec.kind] || TONE.slate;

    const ratified = rec.signatories.filter(s => s.status === 'ratified');
    const signedOnly = rec.signatories.filter(s => s.status === 'signed_only');

    /* Format the description as paragraphs · the featured copy uses \n\n
     * separators so the prose breathes in the ficha. */
    const paragraphs = rec.description.split(/\n\n+/);

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Treaty</p>
                <p className="ws-panel-sub">{kindLabel}</p>
            </div>

            <div className="ws-panel-body sd">

                {/* ── Identity ──────────────────────────────────── */}
                <header className="sd-id">
                    <h2 className="sd-name">{rec.name}</h2>
                    {rec.altNames && rec.altNames.length > 0 && (
                        <p className="sd-alt">{rec.altNames[0]}</p>
                    )}
                    <div className="sd-chips">
                        <span className="sd-chip" style={{ ['--chip' as string]: kindColor }}>
                            {kindLabel}
                        </span>
                        <span className="sd-chip" style={{ ['--chip' as string]: TONE.amber }}>
                            {rec.year}
                        </span>
                        {rec.shortName && (
                            <span className="sd-chip" style={{ ['--chip' as string]: TONE.slate }}>
                                {rec.shortName}
                            </span>
                        )}
                        {t.featured && (
                            <span className="sd-chip" style={{ ['--chip' as string]: TONE.emerald }}>
                                Featured
                            </span>
                        )}
                    </div>
                </header>

                {/* ── Abstract · the editorial paragraphs ───────── */}
                <motion.section
                    className="sd-section"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                    {paragraphs.map((p, i) => (
                        <p key={i} className={i === 0 ? 'sd-abstract' : 'sd-prose'}>{p}</p>
                    ))}
                </motion.section>

                {/* ── Profile · structured fields ───────────────── */}
                <motion.section
                    className="sd-section"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.06, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                    <h3 className="sd-h" style={{ color: TONE.violet }}>Profile</h3>
                    <dl className="sd-dl">
                        <Row term="Opened"     value={rec.year}/>
                        <Row term="Articles"   value={rec.articles}/>
                        <Row term="Depositary" value={rec.deposited}/>
                        <Row term="Opened at"  value={rec.openedAt}/>
                    </dl>
                </motion.section>

                {/* ── Status summary ────────────────────────────── */}
                <motion.section
                    className="sd-section"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                    <h3 className="sd-h" style={{ color: TONE.rose }}>Status</h3>
                    {/* Say which universe this counts.
                        The prose above quotes UNOOSA's worldwide figure, "with 115
                        ratifications". This number is derived from the dossier and
                        counts only the countries the platform holds a record for. Both
                        are true and they are not the same number, and printing them
                        unqualified one after the other made the panel read as though it
                        were contradicting itself. */}
                    <p className="sd-prose">
                        <strong>{ratified.length}</strong> of the {COVERAGE_TOTAL} countries in this dossier
                        {rec.kind === 'un_treaty' ? ' have ratified' : ' have joined'} this instrument
                        {signedOnly.length > 0 && (
                            <> · <strong>{signedOnly.length}</strong> further {signedOnly.length === 1 ? 'has' : 'have'} signed only</>
                        )}. The worldwide total quoted above is UNOOSA&apos;s and covers every state, including
                        those outside this dossier.
                    </p>
                </motion.section>

                {/* ── Signatories · ratified chips ──────────────── */}
                {ratified.length > 0 && (
                    <motion.section
                        className="sd-related"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.18, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.emerald }}>
                            {rec.kind === 'un_treaty' ? 'Ratifying states' : 'Participating states'}
                        </h3>
                        <div className="sd-related-list">
                            {ratified.map(s => {
                                const country = resolveByISO3(s.iso3);
                                if (!country) return null;
                                const iso2 = country.iso2.toLowerCase();
                                const title = s.ratifiedDate
                                    ? `${country.name} · ratified ${s.ratifiedDate}`
                                    : s.signedDate
                                        ? `${country.name} · signed ${s.signedDate}`
                                        : country.name;
                                return (
                                    <button
                                        key={s.iso3}
                                        type="button"
                                        className="sd-related-chip"
                                        onClick={() => select({ type: 'country', iso3: s.iso3, name: country.name })}
                                        title={title}
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img className="sd-chip-flag"
                                            src={`https://flagcdn.com/w20/${iso2}.png`}
                                            srcSet={`https://flagcdn.com/w40/${iso2}.png 2x`}
                                            alt="" loading="lazy" decoding="async" />
                                        {country.name}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.section>
                )}

                {/* ── Signed-only · muted second row ──────────────── */}
                {signedOnly.length > 0 && (
                    <motion.section
                        className="sd-related"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.22, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.slate }}>Signed without ratification</h3>
                        <div className="sd-related-list">
                            {signedOnly.map(s => {
                                const country = resolveByISO3(s.iso3);
                                if (!country) return null;
                                const iso2 = country.iso2.toLowerCase();
                                return (
                                    <button
                                        key={s.iso3}
                                        type="button"
                                        className="sd-related-chip"
                                        style={{ opacity: 0.65 }}
                                        onClick={() => select({ type: 'country', iso3: s.iso3, name: country.name })}
                                        title={country.name}
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img className="sd-chip-flag"
                                            src={`https://flagcdn.com/w20/${iso2}.png`}
                                            srcSet={`https://flagcdn.com/w40/${iso2}.png 2x`}
                                            alt="" loading="lazy" decoding="async" />
                                        {country.name}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.section>
                )}

                {/* ── Sources line · sits above external links ──── */}
                {rec.sources.length > 0 && (
                    <p className="sd-sources">
                        {rec.sources.map((src, i) => (
                            <a key={i} href={src.url} target="_blank" rel="noopener noreferrer">
                                {src.label} ↗
                            </a>
                        ))}
                    </p>
                )}

                {/* ── External links ──────────────────────────────── */}
                {(rec.fullTextUrl || rec.wikipediaUrl) && (
                    <nav className="sd-links" aria-label="External links">
                        {rec.fullTextUrl && (
                            <a href={rec.fullTextUrl} target="_blank" rel="noopener noreferrer">Full text ↗</a>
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
