/**
 * Source registry · aggregates every primary source cited across the
 * dataset into a single, dedupable list. Powers the public /sources page
 * and surfaces the platform's provenance principle.
 *
 * Coverage in this version:
 *   · Jurisdiction profiles (every cell with a source)
 *   · Company ecosystem (sourceUrl per entry)
 *   · Ground stations (source per station)
 *   · Government budgets (source per row)
 *
 * Pending: spaceProfiles tier 1/2/3 sources.
 * Pure function, no IO. Safe to call from a server component.
 */

import { JURISDICTIONS } from './jurisdiction';
import type { JurisdictionProfile, SourceRef } from './jurisdiction/schema';
import { COMPANIES } from './ecosystemData';
import { GROUND_STATIONS } from './groundStationsCurated';
import { allBudgets } from './budgetData';
import DOSSIER_SOURCES from './database/dossierSources.index.json';

export type SourceDomain =
    | 'jurisdiction' | 'companies' | 'groundStations' | 'budgets'
    | 'dossier' | 'satellites' | 'launches' | 'spaceports' | 'vehicles' | 'treaties' | 'demographics';

export interface SourceRecord {
    /** Canonical key (lowercased, trailing slash removed, fragment stripped). */
    url: string;
    /** First-seen URL kept for display so links work as cited. */
    canonicalUrl: string;
    /** Human label as cited; first occurrence wins, longest label kept. */
    label: string;
    /** Domains that cite this source. */
    domains: SourceDomain[];
    /** How many cells / records cite this source. */
    cites: number;
    /** Most recent dataDate among citing cells (YYYY or YYYY-MM). */
    lastDataDate?: string;
    /** Most recent verification date among citing cells (YYYY-MM or YYYY-MM-DD). */
    lastVerified?: string;
    /** Up to five entity ids that cite this source (countries, companies, station names...). */
    exampleEntities: string[];
    /** True when this is the platform citing its own research passes.
     *  Kept, because it is a real part of where the dossiers come from
     *  and hiding it would be the dishonest choice; kept APART, because
     *  it is not a primary source and letting it head a list called
     *  "primary sources" would be a different kind of dishonest. */
    selfResearch?: boolean;
    /** How many distinct URLs this publisher was cited at, and across how
     *  many dossiers · a publisher row stands for many citations. */
    urlCount?: number;
    entityCount?: number;
    /** Evidence tier, 1 official to 4 inferred · the strongest (lowest)
     *  tier this source was cited at. Every row of the dossier index has
     *  carried this since the index was built and the registry dropped it
     *  on the floor, so the one page whose job is "how good is this?"
     *  could not answer it. The vocabulary is SourcesTabView's. */
    tier?: number;
}

export interface RegistrySummary {
    /** External primary sources · excludes the platform's own research. */
    totalSources: number;
    totalCites: number;
    byDomain: Record<SourceDomain, number>;
    /** External sources only, sorted by weight. */
    sources: SourceRecord[];
    /** The platform's own research passes, listed separately. */
    selfResearch: SourceRecord[];
    selfResearchCites: number;
    /** How many external sources sit at each evidence tier, and how many
     *  carry no tier at all. A registry exists to answer "how good is
     *  this", and until now the page could only answer "how much". */
    byTier: { tier1: number; tier2: number; tier3plus: number; untiered: number };
    /** When the dossier index was generated · a registry with no build
     *  date is asking to be trusted. */
    generatedAt: string;
}

/* ── Internals ─────────────────────────────────────────────────────── */

function normaliseUrl(url: string): string {
    return url.trim().toLowerCase().split('#')[0].replace(/\/+$/, '');
}

function isCellWithSource(x: unknown): x is { source: SourceRef | null; dataDate: string | null; verified: string | null } {
    if (typeof x !== 'object' || x === null) return false;
    const r = x as Record<string, unknown>;
    return 'confidence' in r && 'source' in r;
}

function addToMap(
    map: Map<string, SourceRecord>,
    s: SourceRef,
    domain: SourceDomain,
    entityId: string,
    dataDate: string | null | undefined,
    verified: string | null | undefined,
) {
    if (!s || !s.url || typeof s.url !== 'string') return;
    const key = normaliseUrl(s.url);
    if (!key) return;
    const existing = map.get(key);
    const dd = dataDate || undefined;
    const vv = verified || undefined;
    if (existing) {
        existing.cites += 1;
        if (!existing.domains.includes(domain)) existing.domains.push(domain);
        if (existing.exampleEntities.length < 5 && !existing.exampleEntities.includes(entityId)) {
            existing.exampleEntities.push(entityId);
        }
        if (dd && (!existing.lastDataDate || dd > existing.lastDataDate)) existing.lastDataDate = dd;
        if (vv && (!existing.lastVerified || vv > existing.lastVerified)) existing.lastVerified = vv;
        // Prefer the longer human label (usually more informative).
        if (s.label && s.label.length > existing.label.length) existing.label = s.label;
    } else {
        map.set(key, {
            url: key,
            canonicalUrl: s.url,
            label: s.label || s.url,
            domains: [domain],
            cites: 1,
            lastDataDate: dd,
            lastVerified: vv,
            exampleEntities: [entityId],
        });
    }
}

/* ── Walkers ───────────────────────────────────────────────────────── */

const DIM_KEYS: (keyof JurisdictionProfile)[] = [
    'licensing', 'spectrum', 'liability', 'ownership', 'tax',
    'capital', 'talent', 'exportControl', 'launchAccess', 'governance',
];

function walkJurisdictions(map: Map<string, SourceRecord>): void {
    for (const profile of JURISDICTIONS) {
        for (const dimKey of DIM_KEYS) {
            const dim = profile[dimKey];
            if (typeof dim !== 'object' || dim === null) continue;
            for (const value of Object.values(dim)) {
                if (isCellWithSource(value) && value.source) {
                    addToMap(map, value.source, 'jurisdiction', profile.iso3, value.dataDate, value.verified);
                }
            }
        }
        // Optional non-cell source (insurance formula reference).
        const formula = (profile.liability as { formulaReference?: SourceRef }).formulaReference;
        if (formula && typeof formula === 'object' && typeof formula.url === 'string') {
            addToMap(map, formula, 'jurisdiction', profile.iso3, null, null);
        }
    }
}

function walkCompanies(map: Map<string, SourceRecord>): void {
    for (const c of COMPANIES) {
        if (!c.sourceUrl) continue;
        addToMap(
            map,
            { label: c.name, url: c.sourceUrl },
            'companies',
            c.id,
            undefined,
            c.lastVerified,
        );
    }
}

function walkGroundStations(map: Map<string, SourceRecord>): void {
    for (const [iso3, stations] of Object.entries(GROUND_STATIONS)) {
        for (const station of stations) {
            if (station.source && station.source.url) {
                addToMap(map, station.source, 'groundStations', iso3, undefined, undefined);
            }
        }
    }
}

function walkBudgets(map: Map<string, SourceRecord>): void {
    for (const row of allBudgets()) {
        if (row.source && row.source.url) {
            addToMap(map, row.source, 'budgets', row.iso3, String(row.year), undefined);
        }
    }
}

/**
 * Dataset-level provenance · the canonical primary sources behind the data
 * that the per-record walkers above do not surface: the dossier statistical
 * publishers (World Bank, ITU, RSF, UNESCO, UNOOSA) and the operational
 * catalogues (GCAT, Wikidata, SatNOGS, OECD, CelesTrak). Every dataset the
 * UI displays therefore appears on /sources with a clickable, verifiable
 * link. `cites` reflects the record/cell count each source backs (from the
 * last census) so the registry's weighting stays honest.
 */
const PLATFORM_DATASETS: Array<{ url: string; label: string; domain: SourceDomain; cites: number; lastDataDate?: string }> = [
    /* The three dossier rows that used to stand in for the whole corpus
       (World Bank, ITU, RSF, with hand-typed counts) are gone · they are
       walked from the data now, along with the other 1,058. */
    { url: 'https://uis.unesco.org/en/topic/literacy', label: 'UNESCO Institute for Statistics / World Bank — adult literacy rate (SE.ADT.LITR.ZS)', domain: 'demographics', cites: 200, lastDataDate: '2024' },
    { url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/status/index.html', label: 'UNOOSA — Status of International Space-Law Treaties (CRP.9/Rev.1)', domain: 'treaties', cites: 208, lastDataDate: '2026-01-01' },
    { url: 'https://www.nasa.gov/artemis-accords/', label: 'NASA / US Department of State — Artemis Accords signatories', domain: 'treaties', cites: 39, lastDataDate: '2026' },
    { url: 'https://www.mtcr.info/en/partners', label: 'MTCR Secretariat — Missile Technology Control Regime partners', domain: 'treaties', cites: 35, lastDataDate: '2026' },
    { url: 'https://www.hcoc.at/subscribing-states.html', label: 'HCoC Secretariat — Hague Code of Conduct subscribing states', domain: 'treaties', cites: 145, lastDataDate: '2026' },
    // Operational catalogues
    { url: 'https://planet4589.org/space/gcat/', label: 'GCAT — Jonathan C. McDowell General Catalog of Artificial Space Objects (satellites & launches)', domain: 'satellites', cites: 26444, lastDataDate: '2026-05' },
    { url: 'https://celestrak.org/', label: 'CelesTrak SATCAT — live active-satellite catalogue', domain: 'satellites', cites: 208, lastDataDate: '2026-06' },
    /* Launches read 0 · not because nothing sourced them, but because no
       row carried that domain. GCAT backs both (its own label says so, and
       a row sharing a url merges and keeps both domains), and the upcoming
       launches the Briefing tool shows come from Launch Library 2, which
       was not in the registry at all. */
    { url: 'https://planet4589.org/space/gcat/', label: 'GCAT — Jonathan C. McDowell General Catalog of Artificial Space Objects (satellites & launches)', domain: 'launches', cites: 0, lastDataDate: '2026-05' },
    { url: 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/', label: 'Launch Library 2 (The Space Devs) — upcoming orbital launches', domain: 'launches', cites: 30, lastDataDate: '2026-08' },
    { url: 'https://www.wikidata.org/', label: 'Wikidata — satellites, spaceports, launch vehicles & companies (SPARQL)', domain: 'satellites', cites: 7371, lastDataDate: '2026-06' },
    { url: 'https://www.wikidata.org/wiki/Q194188', label: 'Wikidata — spaceports / launch sites (P31 of spaceport)', domain: 'spaceports', cites: 107, lastDataDate: '2026-06' },
    { url: 'https://www.wikidata.org/wiki/Q697175', label: 'Wikidata — launch vehicles', domain: 'vehicles', cites: 60, lastDataDate: '2026-06' },
    { url: 'https://network.satnogs.org/', label: 'SatNOGS Network — amateur ground stations', domain: 'groundStations', cites: 3916, lastDataDate: '2026-06-16' },
    { url: 'https://data-explorer.oecd.org/', label: 'OECD — Government budget allocations for R&D in space (GBARD)', domain: 'budgets', cites: 40, lastDataDate: '2025' },
    { url: 'https://data.worldbank.org/indicator/SL.TLF.CACT.FE.ZS', label: 'World Bank — labour-force participation gender gap', domain: 'demographics', cites: 226, lastDataDate: '2024' },
];

/**
 * The country dossiers · the walker that was missing.
 *
 * `/sources` said three. The corpus holds 11,595 citations across 208
 * dossiers, naming 1,061 publishers at 1,803 distinct URLs, every one of
 * them already carrying a tier and a quality. None of it was read: the
 * four walkers above each pass a hard-coded domain and none can emit
 * 'dossier', so the only rows with that domain were three hand-typed
 * entries in PLATFORM_DATASETS.
 *
 * The index is built at development time by
 * `scripts/build_dossier_sources.mjs`, one row per publisher, so the page
 * imports a 290KB index rather than the 9.3MB dump.
 */
function walkDossiers(map: Map<string, SourceRecord>): void {
    for (const r of DOSSIER_SOURCES.rows) {
        const key = normaliseUrl(r.url);
        if (!key) continue;
        const existing = map.get(key);
        if (existing) {
            existing.cites += r.cites;
            if (!existing.domains.includes('dossier')) existing.domains.push('dossier');
            if (r.publisher.length > existing.label.length) existing.label = r.publisher;
            if (r.selfResearch) existing.selfResearch = true;
            /* Strongest tier wins · a source cited as official somewhere
               does not become a survey because it was also cited loosely. */
            if (typeof r.tier === 'number' && (existing.tier == null || r.tier < existing.tier)) existing.tier = r.tier;
            for (const c of r.countries) {
                if (existing.exampleEntities.length < 5 && !existing.exampleEntities.includes(c)) {
                    existing.exampleEntities.push(c);
                }
            }
        } else {
            map.set(key, {
                url: key,
                canonicalUrl: r.url,
                label: r.publisher,
                domains: ['dossier'],
                cites: r.cites,
                exampleEntities: r.countries.slice(0, 5),
                urlCount: r.urlCount,
                entityCount: r.countryCount,
                ...(typeof r.tier === 'number' ? { tier: r.tier } : {}),
                ...(r.selfResearch ? { selfResearch: true } : {}),
            });
        }
    }
}

function walkDatasets(map: Map<string, SourceRecord>): void {
    for (const d of PLATFORM_DATASETS) {
        // Seed with the dataset's total weight so the registry reflects real scale.
        const key = normaliseUrl(d.url);
        const existing = map.get(key);
        if (existing) {
            existing.cites += d.cites;
            if (!existing.domains.includes(d.domain)) existing.domains.push(d.domain);
            if (d.lastDataDate && (!existing.lastDataDate || d.lastDataDate > existing.lastDataDate)) existing.lastDataDate = d.lastDataDate;
            if (d.label.length > existing.label.length) existing.label = d.label;
        } else {
            map.set(key, { url: key, canonicalUrl: d.url, label: d.label, domains: [d.domain], cites: d.cites, lastDataDate: d.lastDataDate, exampleEntities: [] });
        }
    }
}

/* ── Public API ────────────────────────────────────────────────────── */

let CACHE: RegistrySummary | null = null;

export function collectSources(): RegistrySummary {
    if (CACHE) return CACHE;
    const map = new Map<string, SourceRecord>();
    walkJurisdictions(map);
    walkCompanies(map);
    walkGroundStations(map);
    walkBudgets(map);
    walkDossiers(map);
    walkDatasets(map);

    const all = Array.from(map.values())
        .sort((a, b) => b.cites - a.cites || a.label.localeCompare(b.label));
    const sources = all.filter(s => !s.selfResearch);
    const selfResearch = all.filter(s => s.selfResearch);

    const byDomain: Record<SourceDomain, number> = {
        jurisdiction: 0, companies: 0, groundStations: 0, budgets: 0,
        dossier: 0, satellites: 0, launches: 0, spaceports: 0, vehicles: 0, treaties: 0, demographics: 0,
    };
    /* Counts the EXTERNAL list · the platform's own research passes are
     * listed separately and do not swell a figure headed "primary
     * sources". */
    let totalCites = 0;
    for (const s of sources) {
        totalCites += s.cites;
        for (const d of s.domains) byDomain[d] += 1;
    }

    const byTier = { tier1: 0, tier2: 0, tier3plus: 0, untiered: 0 };
    for (const s of sources) {
        if (s.tier === 1) byTier.tier1 += 1;
        else if (s.tier === 2) byTier.tier2 += 1;
        else if (typeof s.tier === 'number') byTier.tier3plus += 1;
        else byTier.untiered += 1;
    }

    CACHE = {
        totalSources: sources.length,
        totalCites,
        byDomain,
        sources,
        selfResearch,
        selfResearchCites: selfResearch.reduce((n, s) => n + s.cites, 0),
        byTier,
        generatedAt: DOSSIER_SOURCES.generatedAt,
    };
    return CACHE;
}
