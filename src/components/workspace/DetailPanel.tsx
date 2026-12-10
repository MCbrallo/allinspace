'use client';

import { useEffect, useMemo, useState, type ReactNode, type CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { useWorkspace, type CompanyLite } from './workspaceStore';
import companyLogosRaw from '@/lib/database/companyLogos.json';
import PanelShell from './PanelShell';
import CountryModal from './CountryModal';

/* CountryDetail pulls recharts (~1.7 MB) and the dossier registry. Most
 * /explore sessions never select a country, so we keep it lazy. Only
 * the expanded modal renders it · the compact floating card uses the
 * synchronous CountryCompact bento below, which never needs charts. */
const CountryDetail = dynamic(() => import('./CountryDetail'), {
    ssr: false,
    loading: () => <div className="ws-detail-loading" aria-busy="true" />,
});
/* Compact summary card · header + 5-KPI strip (reused from the dossier
 * header byte-for-byte) plus a bento grid of seven curated tiles. Lives
 * in the floating right panel by default; the user opens the full
 * tabbed dossier via the "Open full dossier" link inside, which flips
 * rightPanel.wide = true and routes the next render through the
 * CountryModal branch below. Synchronous import · tiny bundle. */
import CountryCompact from './CountryCompact';
/* Satellite detail  redesign. Consumes the merged
 * satelliteFor() record (FEATURED / GCAT / SATCAT tiers) and renders
 * Identity + Live + Mission + Spacecraft + Catalogues sections in the
 * bento visual language. */
import SatelliteDetail from './SatelliteDetail';
/* Company / organisation detail. Consumes
 * companyFor(id) which merges featured curation over the Wikidata
 * ingest. Renders an editorial ficha mirroring SatelliteDetail. */
import CompanyDetail from './CompanyDetail';
/* Spaceport detail. Reads from
 * spaceportFor(id) backed by the Wikidata spaceports ingest. */
import SpaceportDetail from './SpaceportDetail';
/* Launch vehicle detail. */
import LaunchVehicleDetail from './LaunchVehicleDetail';
/* Treaty / international instrument detail · Tier 3. Reads from
 * `treatyFor(id)` which merges curated copy with the dossier
 * derived signatory list plus optional Wikidata enrichment. */
import TreatyDetail from './TreatyDetail';
/* Launch event detail · Tier 3. One ficha per orbital / deep space
 * launch event. Reads from `launchFor(id)`, the merge of featured
 * curation over the GCAT catalogue tier (7 300 records). */
import LaunchDetailEntity from './LaunchDetail';
/* Compare 2-5 countries side by side. Light dossier read (no recharts)
 * but still benefits from being lazy · most sessions never enter compare. */
const CountryCompareDetail = dynamic(() => import('./CountryCompareDetail'), {
    ssr: false,
    loading: () => <div className="ws-detail-loading" aria-busy="true" />,
});
import {
    jurisdictionFor, allJurisdictions, rankJurisdictions, DIMENSIONS, topContributors,
    type Cell, type DimensionScore,
} from '@/lib/jurisdiction';
import { DIMENSION_FIELDS, formatCellValue } from '@/lib/jurisdiction/fields';
import { budgetFor, fmtBudget, TIER_LABEL, TIER_COLOR } from '@/lib/budgetData';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { orbitColor as orbitColorOf } from '@/lib/orbitalUtils';

/**
 * Polymorphic detail panel · routes to the right renderer for whatever is
 * selected. Stays hidden entirely until there is a selection worth detail.
 */

/* SatelliteDetail moved to its own file (./SatelliteDetail.tsx) as
 * part of the Phase 2.1 redesign · it now consumes the merged
 * satelliteFor() record across the FEATURED / GCAT / SATCAT tiers
 * instead of querying SATCAT inline. The DetailPanel router below
 * uses the imported component directly. */

/* The pre-P0.3 SatelliteCompareDetail card was removed in the
 * cleanup · its `satelliteCompare` selection variant had no
 * producer anywhere in the codebase. If Compare grows a satellite
 * mode in the future, re-introduce the variant in workspaceStore +
 * a fresh card here. */

/* ── Ground-station card ───────────────────────────────────────── */

function GroundStationDetail({ gs }: {
    gs: {
        name: string; operator: string; location: string; lat: number; lng: number;
        bands?: string; sourceLabel?: string; sourceUrl?: string;
    };
}) {
    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Ground station</p>
                <p className="ws-panel-sub">Earth-segment infrastructure</p>
            </div>
            <div className="ws-panel-body ws-cd">
                <div className="ws-cd-head">
                    <h2 className="ws-cd-name">{gs.name}</h2>
                    <div className="ws-cd-meta">
                        <span>{gs.operator}</span>
                    </div>
                </div>
                <div className="ws-cd-section" data-open="true">
                    <div className="ws-cd-secbody">
                        {gs.location && (
                            <div className="ws-cd-row">
                                <span className="ws-cd-rk">Location</span>
                                <span className="ws-cd-rv">{gs.location}</span>
                            </div>
                        )}
                        {gs.bands && (
                            <div className="ws-cd-row">
                                <span className="ws-cd-rk">Bands / role</span>
                                <span className="ws-cd-rv">{gs.bands}</span>
                            </div>
                        )}
                        <div className="ws-cd-row">
                            <span className="ws-cd-rk">Coordinates</span>
                            <span className="ws-cd-rv">{gs.lat.toFixed(4)}°, {gs.lng.toFixed(4)}°</span>
                        </div>
                    </div>
                </div>
                {gs.sourceUrl && (
                    <a className="ws-cd-link" href={gs.sourceUrl} target="_blank" rel="noopener noreferrer">
                        {gs.sourceLabel || 'Open the operator record'} ↗
                    </a>
                )}
                {gs.lat != null && gs.lng != null && (
                    <a className="ws-cd-link" href={`https://www.google.com/maps/@${gs.lat},${gs.lng},14z`}
                        target="_blank" rel="noopener noreferrer">
                        Open on Google Maps ↗
                    </a>
                )}
            </div>
        </>
    );
}

const SECTOR_LABEL: Record<string, string> = {
    launch: 'Launch & Propulsion',
    manufacturing: 'Satellite Manufacturing',
    earth_observation: 'Earth Observation',
    ground_comms: 'Ground & Comms',
    deep_space: 'Deep Space & R&D',
};

/**
 * Company logo, with a monogram when there is no logo to show.
 *
 * This used to request logo.clearbit.com first and fall back to a favicon on
 * error. Clearbit's free logo API was discontinued after the HubSpot
 * acquisition and the host no longer answers at all: every request failed at
 * the connection, and the domain was never in the CSP's img-src either, so it
 * was blocked as well as dead. Every company row therefore made a doomed
 * request and depended on an error handler to recover, and when that recovery
 * did not land the user saw a broken-image icon.
 *
 * Now it asks the favicon service directly, which is verified reachable and
 * allowed by the CSP, and anything that fails from here renders the company's
 * initials rather than a broken image. A monogram is a poorer logo; a broken
 * icon is not a logo at all.
 */
/** Wikidata P154 logos, resolved to Commons thumbnails at build time by
 *  scripts/build_company_logos.mjs. Keyed by normalised company name. */
const COMPANY_LOGOS = companyLogosRaw as unknown as {
    byId: Record<string, string>;
    byName: Record<string, string>;
};

const normName = (s: string) => s.toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function Logo({ url, size, name }: { url: string; size: number; name?: string }) {
    /* Four sources, tried in order, and the last one always works.
     *
     * 1 · the real logo from Wikidata P154, resolved to a Commons thumbnail
     *     at build time. Only 114 of the 1,288 companies this panel draws
     *     match one, but it is an actual logo rather than a favicon, so it
     *     goes first.
     * 2 · Google's favicon service · resolved an icon for 68% of the 1,186
     *     distinct company domains when measured against the real list.
     * 3 · DuckDuckGo's · 43%, and it catches domains Google misses.
     * 4 · the company's initials. Never a broken-image icon.
     *
     * Both favicon services need their hosts in the CSP, and Google needs
     * TWO: it answers with a 301 to t0.gstatic.com, and a CSP checks the
     * redirect target as well as the first hop. Allowing only www.google.com
     * is what made every logo vanish, with nothing in the console to show for
     * it because the first hop succeeded.
     */
    const [stage, setStage] = useState(0);
    let domain = '';
    try { domain = new URL(url).hostname.replace('www.', ''); } catch { /* no url on record */ }

    const chain = [
        name ? COMPANY_LOGOS.byName[normName(name)] : undefined,
        domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : undefined,
        domain ? `https://icons.duckduckgo.com/ip3/${domain}.ico` : undefined,
    ].filter(Boolean) as string[];
    const src = chain[stage];

    const monogram = (name ?? domain)
        .split(/[\s.-]+/).filter(Boolean).slice(0, 2)
        .map(w => w[0]?.toUpperCase() ?? '').join('');

    return (
        <div className="ws-logo" style={{ width: size, height: size }}>
            {src ? (
                <img
                    key={src}
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={() => setStage(s => s + 1)}
                />
            ) : (
                <span className="ws-logo-mono" style={{ fontSize: Math.round(size * 0.38) }} aria-hidden>
                    {monogram || '·'}
                </span>
            )}
        </div>
    );
}

function CountryCompaniesDetail({ data }: {
    data: { name: string; companies: CompanyLite[] };
}) {
    const [open, setOpen] = useState<CompanyLite | null>(null);

    if (open) {
        return (
            <>
                <div className="ws-panel-head">
                    <button type="button" className="a-back ws-back" onClick={() => setOpen(null)}
                        aria-label={`Back to ${data.name}`}>
                        <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                        <span>{data.name}</span>
                    </button>
                    <p className="ws-panel-title" style={{ marginTop: 8 }}>Company</p>
                </div>
                <div className="ws-panel-body ws-cd">
                    <div className="ws-co-detail">
                        <Logo url={open.websiteUrl} size={52} name={open.name} />
                        <div>
                            <h2 className="ws-co-bigname">{open.name}</h2>
                            <span className="ws-co-sector">{SECTOR_LABEL[open.sectorId] || open.sectorId}</span>
                        </div>
                    </div>
                    <div className="ws-cd-grid">
                        <div className="ws-cd-cell" style={{ gridColumn: 'span 2' }}>
                            <span className="ws-cd-cv" style={{ fontSize: 13 }}>{open.locationName}</span>
                            <span className="ws-cd-cl">Location</span>
                        </div>
                        <div className="ws-cd-cell">
                            <span className="ws-cd-cv">{open.foundedYear}</span>
                            <span className="ws-cd-cl">Founded</span>
                        </div>
                        <div className="ws-cd-cell">
                            <span className="ws-cd-cv" style={{ fontSize: 13 }}>{open.employeeRange || ' · '}</span>
                            <span className="ws-cd-cl">Team size</span>
                        </div>
                    </div>
                    <p className="ws-ctry-narr">{open.description}</p>
                    {open.websiteUrl && (
                        <a className="ws-cd-link" href={open.websiteUrl} target="_blank" rel="noopener noreferrer">
                            Visit website ↗
                        </a>
                    )}
                </div>
            </>
        );
    }

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Companies</p>
                <p className="ws-panel-sub">
                    {data.name} · {data.companies.length} compan{data.companies.length > 1 ? 'ies' : 'y'}
                </p>
            </div>
            <div className="ws-panel-body">
                <div className="ws-co-list">
                    {data.companies.map(c => (
                        <button key={c.name} className="ws-co-row" onClick={() => setOpen(c)}>
                            <Logo url={c.websiteUrl} size={32} name={c.name} />
                            <span className="ws-co-main">
                                <span className="ws-co-name">{c.name}</span>
                                <span className="ws-co-sector">{SECTOR_LABEL[c.sectorId] || c.sectorId}</span>
                            </span>
                            <span className="ws-co-arrow">›</span>
                        </button>
                    ))}
                </div>
            </div>
        </>
    );
}

/* ── Jurisdiction detail · the ten-dimension country file ──────────── */

const CONF_LABEL: Record<string, string> = {
    high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence',
    gap: 'Research gap', 'not-applicable': 'Not applicable',
};

/** Lowercase ISO 3166-1 alpha-2 for flag lookups, '' when unknown. */
const iso2of = (iso3: string): string => resolveByISO3(iso3)?.iso2.toLowerCase() ?? '';

/** Plain coverage line for an expanded dimension · what actually scored it. */
function coverageText(ds: DimensionScore): string {
    const scored = ds.metrics.filter(m => m.score != null).length;
    const gaps = ds.metrics.filter(m => m.isGap).length;
    const na = ds.metrics.filter(m => m.notApplicable).length;
    const parts = [`${scored} of ${ds.metrics.length} metrics scored`];
    if (gaps) parts.push(`${gaps} gap${gaps > 1 ? 's' : ''}`);
    if (na) parts.push(`${na} not applicable`);
    return parts.join(' · ');
}

/** One sourced datum inside an expanded dimension. */
function JpField({ label, cell }: { label: string; cell: Cell<unknown> }) {
    const na = cell.confidence === 'not-applicable';
    const value = na ? 'Not applicable' : formatCellValue(cell.value);
    return (
        <div className="jp-field" data-conf={cell.confidence}>
            <div className="jp-field-top">
                <span className="jp-field-label">{label}</span>
                <span className="jp-field-conf" data-c={cell.confidence}>
                    {CONF_LABEL[cell.confidence] ?? cell.confidence}
                </span>
            </div>
            <p className="jp-field-value">{value}</p>
            {cell.note && <p className="jp-field-note">{cell.note}</p>}
            {cell.source && (
                <a className="jp-field-src" href={cell.source.url} target="_blank" rel="noopener noreferrer">
                    {cell.source.label} ↗
                </a>
            )}
            {(cell.dataDate || cell.verified) && (
                <p className="jp-field-meta">
                    {cell.dataDate && `Data ${cell.dataDate}`}
                    {cell.dataDate && cell.verified && ' · '}
                    {cell.verified && `Checked ${cell.verified}`}
                </p>
            )}
        </div>
    );
}

/**
 * A country's full jurisdiction file · a scannable hero, then the ten
 * dimensions as an accordion. Each dimension shows its weighted score at a
 * glance and opens to its sourced, dated, confidence-rated data on demand.
 */
function PolicyDetail({ iso3, name }: { iso3: string; name: string }) {
    const { weights, setActiveTool, setRightPanel, rightPanel } = useWorkspace();
    const [open, setOpen] = useState<Set<string>>(new Set());

    const p = jurisdictionFor(iso3);
    const { ranked, flagged } = useMemo(() => {
        const r = rankJurisdictions(allJurisdictions(), weights, {});
        return { ranked: r.ranked, flagged: r.flagged };
    }, [weights]);

    if (!p) {
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Jurisdiction profile</p>
                    <p className="ws-panel-sub">{name}</p>
                </div>
                <div className="ws-panel-body">
                    <div className="jp-empty">
                        <p>No jurisdiction profile is curated for {name} yet.</p>
                    </div>
                </div>
            </>
        );
    }

    const rankedEntry = ranked.find(c => c.iso3 === iso3) ?? null;
    const score = rankedEntry ?? flagged.find(c => c.iso3 === iso3) ?? null;
    const rank = rankedEntry ? ranked.indexOf(rankedEntry) + 1 : 0;
    const isFlagged = !!score && score.insufficientData;
    const total = score ? Math.round(score.total) : null;
    const code = iso2of(iso3);
    const contrib = score ? topContributors(score, { maxStrong: 3, maxWeak: 2 }) : { strong: [], weak: [] };

    const toggle = (k: string) => setOpen(s => {
        const n = new Set(s);
        if (n.has(k)) n.delete(k); else n.add(k);
        return n;
    });

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Jurisdiction profile</p>
                <p className="ws-panel-sub">Every datum sourced, dated and confidence rated</p>
            </div>
            <div className="ws-panel-body">
              <div className="jp">
                <div className="jp-hero">
                    <div className="jp-hero-id">
                        {code
                            ? <img className="jp-flag" src={`https://flagcdn.com/w80/${code}.png`} alt="" />
                            : <span className="jp-flag jp-flag-blank" />}
                        <h2 className="ws-cd-name">{p.name}</h2>
                    </div>
                    {rankedEntry && (
                        <p className="jp-rank">
                            Ranked <strong>{rank}</strong> of {ranked.length} for your priorities
                        </p>
                    )}
                    {total != null && (
                        <div className="jp-meter">
                            <span className="jp-meter-num">{total}<i>/100</i></span>
                            <div className="jp-meter-body">
                                <span className="jp-meter-track">
                                    <span className="jp-meter-fill" style={{ width: `${total}%` }} />
                                </span>
                                <span className="jp-meter-cap">Weighted total</span>
                            </div>
                        </div>
                    )}
                    {(contrib.strong.length > 0 || contrib.weak.length > 0) && (
                        <div className="jp-why">
                            {contrib.strong.length > 0 && (
                                <p className="jp-why-row jp-why-strong">
                                    <span className="jp-why-tag">Leads on</span>
                                    <span>{contrib.strong.map(dd => `${dd.label} (${Math.round(dd.score)})`).join(' · ')}</span>
                                </p>
                            )}
                            {contrib.weak.length > 0 && (
                                <p className="jp-why-row jp-why-weak">
                                    <span className="jp-why-tag">Weakest on</span>
                                    <span>{contrib.weak.map(dd => `${dd.label} (${Math.round(dd.score)})`).join(' · ')}</span>
                                </p>
                            )}
                        </div>
                    )}
                    {isFlagged && (
                        <p className="jp-thin-note">
                            Held out of the ranking. Too many gaps in the dimensions you weighted
                            to place {p.name} fairly. The scores below still hold; read the thin
                            dimensions with care.
                        </p>
                    )}
                </div>

                <div className="jp-dims">
                    {DIMENSIONS.map(dim => {
                        const ds = score?.dimensions.find(d => d.key === dim.key) ?? null;
                        const s = ds?.score ?? null;
                        const isOpen = open.has(dim.key);
                        const thin = score?.thinDimensions.includes(dim.key) ?? false;
                        const cov = ds
                            ? { scored: ds.metrics.filter(m => m.score != null).length, total: ds.metrics.length }
                            : null;
                        const dimObj = p[dim.key] as unknown as Record<string, Cell<unknown> | undefined>;
                        return (
                            <div key={dim.key} className="jp-dim" data-open={isOpen}>
                                <button className="jp-dim-head" onClick={() => toggle(dim.key)}>
                                    <span className="jp-dim-chev">›</span>
                                    <span className="jp-dim-name">{dim.label}</span>
                                    {s == null ? (
                                        <span className="jp-dim-na">Not scored</span>
                                    ) : (
                                        <>
                                            {cov && cov.scored < cov.total && (
                                                <span
                                                    className="jp-dim-cov-mini"
                                                    data-thin={thin || undefined}
                                                    title={`Scored from ${cov.scored} of ${cov.total} metrics`}
                                                >
                                                    {cov.scored}/{cov.total}
                                                </span>
                                            )}
                                            <span className="jp-dim-track" data-thin={thin || undefined}>
                                                <span className="jp-dim-fill" style={{ width: `${s}%` }} />
                                            </span>
                                            <span className="jp-dim-score">{Math.round(s)}</span>
                                        </>
                                    )}
                                </button>
                                {isOpen && (
                                    <div className="jp-dim-body">
                                        <p className="jp-dim-blurb">{dim.blurb}</p>
                                        {ds && <p className="jp-dim-cov">{coverageText(ds)}</p>}
                                        <div className="jp-fields">
                                            {DIMENSION_FIELDS[dim.key].map(f => {
                                                const cell = dimObj[f.key];
                                                if (!cell) return null;
                                                return <JpField key={f.key} label={f.label} cell={cell} />;
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
                <button
                    type="button"
                    className="jp-dossier-link"
                    onClick={() => { setActiveTool('atlas'); setRightPanel({ ...rightPanel, wide: true }); }}
                    title={`Switch to the full demographic and capability dossier for ${p.name}`}
                >
                    Open the full country dossier for {p.name} →
                </button>
              </div>
            </div>
        </>
    );
}

/** A country's government space budget · sourced and confidence scored. */
function BudgetDetail({ iso3, name }: { iso3: string; name: string }) {
    const b = budgetFor(iso3);
    if (!b) {
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Government space budget</p>
                    <p className="ws-panel-sub">{name}</p>
                </div>
                <div className="ws-panel-body ws-cd">
                    <p className="ws-ctry-narr">
                        No budget record is curated for {name} yet. The tracker covers the
                        principal space-spending nations and is growing toward full coverage.
                    </p>
                </div>
            </>
        );
    }
    const trend = b.trend === 'rising' ? '↑ Rising' : b.trend === 'falling' ? '↓ Falling' : '→ Stable';
    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Government space budget</p>
                <p className="ws-panel-sub">Curated file · {b.year}</p>
            </div>
            <div className="ws-panel-body ws-cd">
                <div className="ws-cd-head">
                    <h2 className="ws-cd-name">{b.name}</h2>
                    <div className="ws-cd-meta">
                        <span className="ws-pol-badge" style={{ '--m': TIER_COLOR[b.tier] } as CSSProperties}>
                            {TIER_LABEL[b.tier]}
                        </span>
                    </div>
                </div>
                <div className="ws-cd-grid">
                    <div className="ws-cd-cell">
                        <span className="ws-cd-cv">{fmtBudget(b.budgetUsd)}</span>
                        <span className="ws-cd-cl">Annual budget</span>
                    </div>
                    <div className="ws-cd-cell">
                        {/* pctGdp is 0 for the OECD GBARD and Wikidata
                            fallbacks · GBARD publishes no GDP share, so the
                            honest render is a dash, not "0%". */}
                        <span className="ws-cd-cv">{b.pctGdp > 0 ? `${b.pctGdp}%` : '—'}</span>
                        <span className="ws-cd-cl">Share of GDP</span>
                    </div>
                    <div className="ws-cd-cell">
                        <span className="ws-cd-cv" style={{ fontSize: 14 }}>{trend}</span>
                        <span className="ws-cd-cl">Trend</span>
                    </div>
                    <div className="ws-cd-cell">
                        <span className="ws-cd-cv" style={{ fontSize: 14, textTransform: 'capitalize' }}>{b.confidence}</span>
                        <span className="ws-cd-cl">Confidence</span>
                    </div>
                    <div className="ws-cd-cell" style={{ gridColumn: 'span 2' }}>
                        <span className="ws-cd-cv" style={{ fontSize: 13 }}>{b.agency}</span>
                        <span className="ws-cd-cl">Lead agency</span>
                    </div>
                </div>
                <p className="ws-ctry-narr">{b.note}</p>
                <a className="ws-cd-link" href={b.source.url} target="_blank" rel="noopener noreferrer">
                    {b.source.label} ↗
                </a>
            </div>
        </>
    );
}

export default function DetailPanel() {
    const { selection, rightPanel, setRightPanel, activeTool } = useWorkspace();

    /* One-shot route hint cleanup · CountryCompact tiles drop a
     * pendingTab/pendingSubTab into the store when the user clicks a
     * tile so the modal opens straight on that category. We consume
     * them on the render that mounts CountryDetail, then clear them so
     * the next Expand click (corner icon) returns to the default tab.
     *
     * The clear is DEFERRED past the panel cross-fade (round-5 #1).
     * The body lives inside `<AnimatePresence mode="wait">` keyed by
     * `cty:<iso3>:<wide|compact>`, so when a tile flips `wide` true the
     * NEW CountryDetail does not actually mount until the OLD compact
     * card finishes its 180 ms exit. Clearing synchronously here nulled
     * pendingTab BEFORE that mount, so CountryDetail received
     * initialTab=undefined and always landed on Capability. A timeout
     * longer than the transition lets the deep-linked tab mount first. */
    useEffect(() => {
        if (rightPanel.wide && (rightPanel.pendingTab || rightPanel.pendingSubTab || rightPanel.pendingCard)) {
            const t = setTimeout(() => {
                setRightPanel({
                    ...rightPanel,
                    pendingTab: undefined, pendingSubTab: undefined, pendingCard: undefined,
                });
            }, 320);
            return () => clearTimeout(t);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rightPanel.wide, rightPanel.pendingTab, rightPanel.pendingSubTab, rightPanel.pendingCard]);

    if (!selection) return null;

    let body: ReactNode = null;
    // Title shown by the PanelShell · used in the minimized pill and as
    // the close/reopen tooltip. Derived from the selection so a collapsed
    // satellite reads as the satellite's own name, not "Details".
    let title = 'Details';
    /* Pill content · richer than `title` because the collapsed pane is
     * the user's main "what is open?" cue. We render flags for countries,
     * orbit-class dots for satellites, a small badge for compare modes
     * and a glyph for special selections (launches, ground stations). */
    let pillContent: ReactNode = null;

    if (selection.type === 'satellite') {
        body = <SatelliteDetail s={selection} />;
        title = selection.name || 'Satellite';
        const orbitColor = orbitColorOf(selection.orbitType);
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-dot" style={{ background: orbitColor }} aria-hidden />
                <span className="ws-pill-txt">{selection.name || 'Satellite'}</span>
                <span className="ws-pill-sub">NORAD {selection.noradId}</span>
            </span>
        );
    } else if (selection.type === 'countryCompanies') {
        body = <CountryCompaniesDetail data={selection} />;
        title = `${selection.name} · Companies`;
        const iso2 = resolveByISO3(selection.iso3)?.iso2.toLowerCase() ?? '';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                {iso2 && (
                    <img className="ws-pill-flag" src={`https://flagcdn.com/w20/${iso2}.png`}
                        srcSet={`https://flagcdn.com/w40/${iso2}.png 2x`}
                        alt="" loading="lazy" decoding="async" />
                )}
                <span className="ws-pill-txt">{selection.name}</span>
                <span className="ws-pill-sub">{selection.companies.length} companies</span>
            </span>
        );
    } else if (selection.type === 'groundStation') {
        body = <GroundStationDetail gs={selection} />;
        title = selection.name || 'Ground station';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-glyph" aria-hidden>📡</span>
                <span className="ws-pill-txt">{selection.name || 'Ground station'}</span>
            </span>
        );
    } else if (selection.type === 'company') {
        body = <CompanyDetail id={selection.id} />;
        title = selection.name || 'Organisation';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-glyph" aria-hidden>🏢</span>
                <span className="ws-pill-txt">{selection.name || 'Organisation'}</span>
            </span>
        );
    } else if (selection.type === 'spaceport') {
        body = <SpaceportDetail id={selection.id} />;
        title = selection.name || 'Spaceport';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-glyph" aria-hidden>🛰</span>
                <span className="ws-pill-txt">{selection.name || 'Spaceport'}</span>
            </span>
        );
    } else if (selection.type === 'launchVehicle') {
        body = <LaunchVehicleDetail id={selection.id} />;
        title = selection.name || 'Launch vehicle';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-glyph" aria-hidden>🚀</span>
                <span className="ws-pill-txt">{selection.name || 'Launch vehicle'}</span>
            </span>
        );
    } else if (selection.type === 'treaty') {
        body = <TreatyDetail id={selection.id} />;
        title = selection.name || 'Treaty';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-glyph" aria-hidden>⚖</span>
                <span className="ws-pill-txt">{selection.name || 'Treaty'}</span>
            </span>
        );
    } else if (selection.type === 'launchEvent') {
        body = <LaunchDetailEntity id={selection.id} />;
        title = selection.name || 'Launch';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-glyph" aria-hidden>📅</span>
                <span className="ws-pill-txt">{selection.name || 'Launch'}</span>
            </span>
        );
    } else if (selection.type === 'country') {
        /* Country routing
         *   expanded modal  → full CountryDetail (tabs)
         *   floating panel  → CountryCompact bento summary
         *
         * The compact card holds the floating panel to a single screen
         * with no scroll. The modal still mounts the full tabbed view
         * (and the Generate-report CTA) so analyst workflows are intact.
         *
         * When a CountryCompact tile is clicked we set rightPanel.wide
         * = true alongside pendingTab + pendingSubTab in the store. The
         * modal mounts CountryDetail with those hints so the user lands
         * directly on the category the tile represented (Capability,
         * Industry, etc.). We clear the hints inside a layout effect
         * below so a later corner-icon Expand returns to Profile.
         *
         * The v1 PolicyDetail / BudgetDetail panels (gated on the now
         * removed `mode === 'policy'` / `'budgets'` branches) were
         * unreachable after the v2 sweep; their content moves into the
         * CountryDetail Capability / Economy tabs in P2.3. */
        if (activeTool === 'jurisdiction') {
            /* In the Jurisdiction tool a country opens its self-contained
             * regulatory-readiness file (the ten sourced dimensions + treaty
             * posture), NOT the generic demographic dossier. The dossier is
             * one cross-link away via the footer button in PolicyDetail. */
            body = <PolicyDetail iso3={selection.iso3} name={selection.name} />;
        } else if (rightPanel.wide) {
            body = (
                <CountryDetail
                    iso3={selection.iso3}
                    name={selection.name}
                    initialTab={rightPanel.pendingTab}
                    initialSubTab={rightPanel.pendingSubTab}
                    initialCard={rightPanel.pendingCard}
                />
            );
        } else {
            body = <CountryCompact iso3={selection.iso3} name={selection.name} />;
        }
        title = selection.name || 'Country';
        const iso2 = resolveByISO3(selection.iso3)?.iso2.toLowerCase() ?? '';
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                {iso2 && (
                    <img className="ws-pill-flag" src={`https://flagcdn.com/w20/${iso2}.png`}
                        srcSet={`https://flagcdn.com/w40/${iso2}.png 2x`}
                        alt="" loading="lazy" decoding="async" />
                )}
                <span className="ws-pill-txt">{selection.name}</span>
            </span>
        );
    } else if (selection.type === 'countryCompare') {
        /* The ficha renders its own instructional empty state below 2
         * picks, so the panel mounts for any pick count · the
         * title and pill just stay plural-honest about it. */
        const n = selection.iso3s.length;
        body = <CountryCompareDetail iso3s={selection.iso3s} names={selection.names} />;
        title = n >= 2 ? `Compare · ${n} countries` : 'Compare';
        /* Stack the first three flags as a mini fan; show the count to the
         * right. Reads as "I have N countries open" at a glance. */
        const flags = selection.iso3s.slice(0, 3).map(iso => ({
            iso,
            iso2: resolveByISO3(iso)?.iso2.toLowerCase() ?? '',
        }));
        pillContent = (
            <span className="ws-panel-pill-l ws-pill-rich">
                <span className="ws-pill-flags" aria-hidden>
                    {flags.map(f => (
                        f.iso2 ? (
                            <img key={f.iso} src={`https://flagcdn.com/w20/${f.iso2}.png`}
                                srcSet={`https://flagcdn.com/w40/${f.iso2}.png 2x`}
                                alt="" loading="lazy" decoding="async" />
                        ) : (
                            <span key={f.iso} className="ws-pill-flags-blank" />
                        )
                    ))}
                </span>
                {n > 0 && <span className="ws-pill-badge">{n}</span>}
                <span className="ws-pill-txt">
                    {n === 0 ? 'Compare' : n === 1 ? 'country' : 'countries'}
                </span>
            </span>
        );
    }
    if (!body) return null;

    /* Country + Expanded · route the same body into the centred modal
     * with backdrop blur, instead of the floating right panel. Every
     * other selection type stays in the floating PanelShell. */
    if (selection.type === 'country' && rightPanel.wide) {
        return <CountryModal>{body}</CountryModal>;
    }

    /* For country selections, expose an Expand toggle in the PanelShell
     * action cluster so it sits visually with Minimize and Close. */
    const extraActions = selection.type === 'country' ? (
        <button
            type="button"
            className="ws-panel-btn ws-panel-expand"
            onClick={() => setRightPanel({ ...rightPanel, wide: true })}
            title="Expand to modal view"
            aria-label="Expand to modal view"
        >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden>
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
        </button>
    ) : undefined;

    /* Stable key per entity selection so AnimatePresence can detect
     * the transition and cross-fade between fichas. Built from the
     * type plus whatever identity field that type carries · NORAD,
     * ISO3, slug, name. Without a stable key the panel re-renders
     * in-place without animation. */
    const animKey =
        selection.type === 'satellite'        ? `sat:${selection.noradId}` :
        selection.type === 'country'          ? `cty:${selection.iso3}:${rightPanel.wide ? 'wide' : 'compact'}` :
        selection.type === 'company'          ? `co:${selection.id}` :
        selection.type === 'spaceport'        ? `sp:${selection.id}` :
        selection.type === 'launchVehicle'    ? `lv:${selection.id}` :
        selection.type === 'treaty'           ? `tr:${selection.id}` :
        selection.type === 'launchEvent'      ? `le:${selection.id}` :
        selection.type === 'countryCompare'   ? `ctycmp:${selection.iso3s.join(',')}` :
        selection.type === 'countryCompanies' ? `cocty:${selection.iso3}` :
        selection.type === 'groundStation'    ? `gs:${selection.name}` :
        'unknown';

    return (
        <PanelShell title={title} pillContent={pillContent} extraActions={extraActions}>
            <aside className="ws-panel ws-detail" data-seltype={selection.type}>
                {/* mode="wait" keeps the new ficha out until the old
                    one has faded · prevents stacked content during
                    the 180 ms cross-fade. Tiny horizontal shift makes
                    the transition feel like the next ficha is sliding
                    in from the right rather than just appearing. */}
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={animKey}
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -6 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        /* flex + minHeight 0, NOT height 100% · a percentage
                           here resolves against the aside before its
                           max-height clamp, so the wrapper overflowed the
                           capped panel and .ws-panel-body never shrank ·
                           the profile below the fold was clipped with no
                           scroll (owner bug report 2026 08 18). As a
                           shrinkable flex item the body's own overflow-y
                           engages. */
                        style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}
                    >
                        {body}
                    </motion.div>
                </AnimatePresence>
            </aside>
        </PanelShell>
    );
}

/* The orbit colour table that used to sit here is in `@/lib/orbitalUtils`
   with the other four · see the note on ORBIT_COLORS. Its docblock here
   claimed both "keep in sync with ORBIT_COLORS" and "the sanctioned
   orbit-class hex set", and matched neither. */
