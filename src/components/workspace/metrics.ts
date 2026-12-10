import { atlasFor } from '@/lib/atlasIndex';
import { activeSatellitesFor } from '@/lib/satellitesByCountry';
import { groundStationsFor } from '@/lib/groundStations';
import { budgetFor } from '@/lib/budgetData';
import { jurisdictionFor, reviewTier } from '@/lib/jurisdiction';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { CAPITALS } from '@/lib/capitals';
import { COUNTRY_CENTROIDS } from '@/lib/countryCentroids';

/**
 * Country metrics that colour the globe. The Information department
 * surfaces these as a classed choropleth: every country falls into one
 * of a small set of named categories with its own colour, and the
 * legend renders those categories. Metrics are organised into thematic
 * groups so the picker can stay readable as we add more.
 *
 * Adding a metric:
 *  1) declare its categories (`MetricCategory[]`),
 *  2) write `classify(iso3) → number` that maps any country to one of
 *     those category indices (always valid · unknowns fold into the
 *     "No data" tail bucket),
 *  3) write `display(iso3) → string` for the detail surfaces,
 *  4) drop it into the right `METRIC_GROUPS` bucket.
 *
 * Every metric uses data already in the repo · all of it through the
 * compact `atlas_index.json` projection of the dossier dump (so the
 * 5.8 MB dump stays server-only · G4 payload diet), plus `budgetData`,
 * `groundStations`, jurisdiction profiles and the country registry.
 * `map_index.json` was retired: it had no generator, had
 * been frozen since May, and was painting fabricated and stale values
 * (see the MapEntry comment below).
 *
 * Note · the full per-country dossier is no longer reachable from the
 * client through this module. Components that render a single country's
 * complete dossier fetch it from `/api/country/[iso3]`; the choropleth
 * here only ever needs the precomputed classify inputs in the atlas
 * index, never the whole record.
 */

/**
 * Compact per-country record for the classed metrics.
 *
 * these six fields used to come from
 * `map_index.json`, a file frozen with NO generator script.
 * The dossier was corrected twice after that date and the index never
 * followed, so the choropleth painted:
 *   · a confident press-freedom band for 30 entities whose own dossier says
 *     "RSF does not publish an index score for this entity" · fabrication,
 *   · a WRONG band for 64 more (the United States painted satisfactory when
 *     RSF 2026 rates it problematic; India difficult when it is very serious),
 *   · a stale literacy figure for 111 countries.
 * The shape is kept so every metric body below reads unchanged, but the
 * values now project from `atlas_index.json`, which is regenerated from the
 * dossier by `npm run build:atlas-index`. A null field means the dossier has
 * no value and the metric MUST fall into its "No data" bucket.
 */
interface MapEntry {
    /** Press-freedom band · null where RSF does not rank the entity. */
    p?: string;
    /** Internet penetration, percent. */
    n?: number;
    /** Space capability tier key. */
    c?: string;
    /** Trust in science band. */
    t?: string;
    median_age?: number;
    literacy_pct?: number;
}
function entryFor(iso3: string): MapEntry | undefined {
    const a = atlasFor(iso3);
    if (!a) return undefined;
    return {
        p: a.pressFreedomTier ?? undefined,
        n: a.kpi?.internet ?? undefined,
        c: a.capabilityTier ?? undefined,
        t: a.scienceTrust ?? undefined,
        median_age: a.kpi?.medianAge ?? a.popMedianAge ?? undefined,
        literacy_pct: a.kpi?.literacy ?? undefined,
    };
}

// ── Common palettes · ColorBrewer 5-class sequential, dark → light ──
//
// Each palette is designed for perceptual uniformity: every step has
// roughly the same visual distance from its neighbour, so a discrete
// classification reads as a clear ordered ramp instead of "two darks,
// then three near-identical pales" (which was the previous failure
// mode). Source: https://colorbrewer2.org · 5-class sequential schemes.
const SEQ_GREEN  = ['#00441B', '#238B45', '#74C476', '#BAE4B3', '#E0F3DB'];
const SEQ_BLUE   = ['#08306B', '#2171B5', '#6BAED6', '#BDD7E7', '#DEEBF7'];
const SEQ_VIOLET = ['#3F007D', '#6A51A3', '#9E9AC8', '#CBC9E2', '#EFEDF5'];
const SEQ_AMBER  = ['#7F2704', '#D94801', '#F16913', '#FDAE6B', '#FDD9B4'];
// Divergent RSF · good → problematic → difficult, with "No data" tail.
const DIV_RSF    = ['#10B981', '#F59E0B', '#EF4444', '#D8D6D0'];
// Sentinel for "no data" buckets · slightly darker than before so the
// hatched no-data swatch reads as a real distinct category instead of
// blending into the page background.
const NO_DATA    = '#D8D6D0';
export const NO_DATA_COLOR = NO_DATA;

// ── Types ────────────────────────────────────────────────────────────
export interface MetricCategory {
    label: string;
    short: string;
    color: string;
}

export interface MetricDef {
    id: string;
    label: string;
    /** One-line tooltip / blurb shown in the picker. */
    blurb: string;
    /** Concise citation of the primary data source (publisher + product).
     *  Surfaced in the picker so the user can see provenance at a glance
     *  · pairs with the full source registry in the dossier card. */
    source: string;
    categories: MetricCategory[];
    classify: (iso3: string) => number;
    display: (iso3: string) => string;
}

export interface MetricGroup {
    id: string;
    label: string;
    desc: string;
    metrics: MetricDef[];
}

// ── Helpers ──────────────────────────────────────────────────────────
const CAP_TIER: Record<string, number> = {
    tier1_leading: 0,
    tier2_advanced: 1,
    tier3_emerging: 2,
    tier4_user: 3, tier4_nascent: 3,
    tier5_no_agency: 4, tier5_minimal: 4,
};
const TRUST_RANK: Record<string, number> = { high: 0, moderate: 1, low: 2 };

function fmtPop(n: number): string {
    if (n >= 1e9) return `${(n / 1e9).toFixed(1)} B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)} M`;
    if (n >= 1e3) return `${Math.round(n / 1e3)} K`;
    return String(n);
}

// ── Metric definitions ─────────────────────────────────────────────────

const M_SPACE_CAPABILITY: MetricDef = {
    id: 'space_capability',
    label: 'Space capability',
    blurb: 'Government / national programme maturity tier.',
    source: 'UNOOSA World Space Agencies + per-country dossier',
    categories: [
        { label: 'Tier 1 · Leading', short: 'Tier 1', color: SEQ_GREEN[0] },
        { label: 'Tier 2 · Advanced', short: 'Tier 2', color: SEQ_GREEN[1] },
        { label: 'Tier 3 · Emerging', short: 'Tier 3', color: SEQ_GREEN[2] },
        { label: 'Tier 4 · Nascent', short: 'Tier 4', color: SEQ_GREEN[3] },
        { label: 'Tier 5 · Minimal', short: 'Tier 5', color: SEQ_GREEN[4] },
    ],
    classify: iso3 => {
        const c = entryFor(iso3)?.c;
        return c && c in CAP_TIER ? CAP_TIER[c] : 4;
    },
    display: iso3 => {
        const c = entryFor(iso3)?.c;
        return c ? c.replace(/_/g, ' ').replace(/tier\s*/i, 'Tier ') : '—';
    },
};

const M_CONNECTIVITY: MetricDef = {
    id: 'connectivity',
    label: 'Connectivity',
    blurb: 'Internet penetration, percent of population.',
    source: 'ITU Global Connectivity Report 2023',
    categories: [
        { label: 'Above 90%', short: '90%+', color: SEQ_BLUE[0] },
        { label: '70% to 90%', short: '70–90%', color: SEQ_BLUE[1] },
        { label: '50% to 70%', short: '50–70%', color: SEQ_BLUE[2] },
        { label: 'Under 50%', short: '<50%', color: SEQ_BLUE[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const n = entryFor(iso3)?.n;
        if (n == null) return 4;
        if (n > 90) return 0;
        if (n > 70) return 1;
        if (n > 50) return 2;
        return 3;
    },
    display: iso3 => {
        const n = entryFor(iso3)?.n;
        return n != null ? `${n}% online` : '—';
    },
};

const M_PRESS_FREEDOM: MetricDef = {
    id: 'press_freedom',
    label: 'Press freedom',
    blurb: 'Press freedom climate, collapsed to 3 bands. 30 entities RSF does not rank show as no data, never as a band.',
    source: 'RSF · World Press Freedom Index 2026',
    categories: [
        { label: 'Good / Satisfactory', short: 'Good', color: DIV_RSF[0] },
        { label: 'Problematic', short: 'Problematic', color: DIV_RSF[1] },
        { label: 'Difficult / Very serious', short: 'Difficult', color: DIV_RSF[2] },
        { label: 'No data', short: 'No data', color: DIV_RSF[3] },
    ],
    classify: iso3 => {
        const p = entryFor(iso3)?.p;
        if (p === 'good' || p === 'satisfactory') return 0;
        if (p === 'problematic') return 1;
        if (p === 'difficult' || p === 'very_serious') return 2;
        return 3;
    },
    display: iso3 => {
        const p = entryFor(iso3)?.p;
        return p ? p.replace(/_/g, ' ').replace(/\b\w/, c => c.toUpperCase()) : '—';
    },
};

const M_TRUST_SCIENCE: MetricDef = {
    id: 'trust_science',
    label: 'Trust in science',
    blurb: 'Survey-derived trust in scientific institutions.',
    source: 'Wellcome Global Monitor 2020 + World Values Survey',
    categories: [
        { label: 'High', short: 'High', color: SEQ_VIOLET[0] },
        { label: 'Moderate', short: 'Moderate', color: SEQ_VIOLET[2] },
        { label: 'Low', short: 'Low', color: SEQ_VIOLET[4] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const t = entryFor(iso3)?.t;
        if (t === 'high') return 0;
        if (t === 'moderate') return 1;
        if (t === 'low') return 2;
        return 3;
    },
    display: iso3 => entryFor(iso3)?.t ?? '—',
};

const M_POPULATION: MetricDef = {
    id: 'population',
    label: 'Population',
    blurb: 'Total population, latest available year.',
    source: 'World Bank · World Development Indicators 2023',
    categories: [
        { label: 'Above 100 M', short: '100M+', color: SEQ_BLUE[0] },
        { label: '25 to 100 M', short: '25–100M', color: SEQ_BLUE[1] },
        { label: '5 to 25 M', short: '5–25M', color: SEQ_BLUE[2] },
        { label: 'Under 5 M', short: '<5M', color: SEQ_BLUE[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const p = atlasFor(iso3)?.popTotal;
        if (p == null) return 4;
        if (p > 100e6) return 0;
        if (p > 25e6) return 1;
        if (p > 5e6) return 2;
        return 3;
    },
    display: iso3 => {
        const p = atlasFor(iso3)?.popTotal;
        return p != null ? fmtPop(p) : '—';
    },
};

const M_MEDIAN_AGE: MetricDef = {
    id: 'median_age',
    label: 'Median age',
    blurb: 'Demographic centre of gravity · years.',
    source: 'UN DESA World Population Prospects 2024',
    categories: [
        { label: 'Under 25 (very young)', short: '<25', color: SEQ_GREEN[0] },
        { label: '25 to 35 (young)', short: '25–35', color: SEQ_GREEN[1] },
        { label: '35 to 42 (mature)', short: '35–42', color: SEQ_GREEN[2] },
        { label: 'Above 42 (ageing)', short: '42+', color: SEQ_GREEN[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const a = entryFor(iso3)?.median_age ?? atlasFor(iso3)?.popMedianAge;
        if (a == null) return 4;
        if (a < 25) return 0;
        if (a < 35) return 1;
        if (a < 42) return 2;
        return 3;
    },
    display: iso3 => {
        const a = entryFor(iso3)?.median_age ?? atlasFor(iso3)?.popMedianAge;
        return a != null ? `${a.toFixed(1)} years` : '—';
    },
};

const M_URBANIZATION: MetricDef = {
    id: 'urbanization',
    label: 'Urbanisation',
    blurb: 'Share of population living in urban areas.',
    source: 'World Bank · World Development Indicators 2023',
    categories: [
        { label: 'Above 80%', short: '80%+', color: SEQ_AMBER[0] },
        { label: '60% to 80%', short: '60–80%', color: SEQ_AMBER[1] },
        { label: '40% to 60%', short: '40–60%', color: SEQ_AMBER[2] },
        { label: 'Under 40%', short: '<40%', color: SEQ_AMBER[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const u = atlasFor(iso3)?.urbanizationPct;
        if (u == null) return 4;
        if (u > 80) return 0;
        if (u > 60) return 1;
        if (u > 40) return 2;
        return 3;
    },
    display: iso3 => {
        const u = atlasFor(iso3)?.urbanizationPct;
        return u != null ? `${u.toFixed(0)}% urban` : '—';
    },
};

const M_LITERACY: MetricDef = {
    id: 'literacy',
    label: 'Literacy',
    blurb: 'Adult literacy rate, percent.',
    source: 'UNESCO Institute for Statistics + World Bank WDI',
    categories: [
        { label: '95% or higher', short: '95%+', color: SEQ_GREEN[0] },
        { label: '85% to 95%', short: '85–95%', color: SEQ_GREEN[1] },
        { label: '70% to 85%', short: '70–85%', color: SEQ_GREEN[2] },
        { label: 'Under 70%', short: '<70%', color: SEQ_GREEN[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const v = entryFor(iso3)?.literacy_pct ?? null;
        if (v == null) return 4;
        if (v >= 95) return 0;
        if (v >= 85) return 1;
        if (v >= 70) return 2;
        return 3;
    },
    display: iso3 => {
        const v = entryFor(iso3)?.literacy_pct;
        return v != null ? `${v.toFixed(0)}% literate` : '—';
    },
};

/**
 * Does this country hold a national body responsible for space.
 *
 * The dossier's `agency_name` is a free-form string, so countries with no
 * dedicated agency carry sentinels like "None", "No agency", "(In
 * Formation)", "Handled by …". Reading only that string is not enough, and it
 * produced a contradiction the platform shipped: nine countries were painted
 * "has a space agency: Yes" while the SAME dataset classified them
 * `tier5_no_agency`, documented in dossierTypes.ts as "no civilian space
 * institution at all". Among them Georgia's Abastumani Astrophysical
 * Observatory, founded 1932, Kuwait's general science research institute, and
 * Yemen's NCOM, whose own record reads "nominal, non functional during
 * conflict". A reader on /country/GEO saw the observatory named as the agency
 * and "No civilian space institution" as the tier, on one page.
 *
 * The classification is now the authority, in three steps:
 *   1. `tier5_no_agency` is decisive · the dataset says there is no
 *      institution, so nothing can be painted as one.
 *   2. `agency_kind` rules out the arrangements that are definitionally not a
 *      national body of the country's own: `in_formation` (does not exist
 *      yet), `proxy` (the role sits with a telecom or ministry department),
 *      `host` (hosts another state's facility), `none`.
 *   3. the string sentinels remain as a last net for records whose
 *      `agency_kind` is missing.
 *
 * `institute` and `other` are deliberately KEPT: Germany's DLR is tagged
 * `other` and Morocco's CRTS `institute`, and both genuinely are the national
 * space body. Excluding those kinds wholesale would trade one false answer
 * for another.
 */
function hasRealAgency(
    name: string | undefined | null,
    kind?: string | null,
    tier?: string | null,
): boolean {
    if (tier === 'tier5_no_agency') return false;
    if (kind === 'none' || kind === 'in_formation' || kind === 'proxy' || kind === 'host') return false;
    if (!name) return false;
    const l = name.toLowerCase().trim();
    if (l === 'none' || l.startsWith('none ') || l.startsWith('none(')) return false;
    if (l.startsWith('no ')) return false;          // "No agency", "No dedicated", "No standalone"
    if (l.includes('in formation')) return false;   // still being set up
    if (l.startsWith('handled by')) return false;   // role assigned to another ministry
    if (l.startsWith('multiple national')) return false; // Antarctica
    return true;
}

/** Read the agency predicate for a country from the atlas index. */
function countryHasAgency(iso3: string): boolean {
    const a = atlasFor(iso3);
    return hasRealAgency(a?.agencyName, a?.agencyKind, a?.capabilityTier);
}

const M_HAS_AGENCY: MetricDef = {
    id: 'has_agency',
    label: 'National space body',
    blurb: 'Holds a national body responsible for space. Excludes countries the dossier classes as having no civilian space institution.',
    source: 'UNOOSA World Space Agencies + per-country verification',
    categories: [
        { label: 'Yes', short: 'Yes', color: SEQ_VIOLET[0] },
        { label: 'No', short: 'No', color: SEQ_VIOLET[3] },
    ],
    classify: iso3 => countryHasAgency(iso3) ? 0 : 1,
    display: iso3 => {
        const a = atlasFor(iso3);
        return countryHasAgency(iso3) ? (a?.agencyName as string) : 'No national space body';
    },
};

const M_SOVEREIGN_LAUNCH: MetricDef = {
    id: 'sovereign_launch',
    label: 'Orbital launch site',
    /* The old label and blurb ("Sovereign
     * launch · Can place payloads in orbit from its own territory") claimed
     * more than the datum carries, and the flag itself had been hand set true
     * for five countries with no orbital launch site at all, including three
     * whose own centre records contained nothing but orbital_planned and
     * suborbital entries. The flag is now derived from those records: true
     * means an orbital launch has actually taken place from the territory,
     * which is what the data can support. It deliberately does NOT assert
     * that the state operates the vehicle: Baikonur is Kazakh territory
     * flown by Russia, and Mahia is flown by a US company. */
    blurb: 'An orbital launch has taken place from this territory. Does not imply the state operates the vehicle.',
    source: 'Per country launch centre records, derived from GCAT McDowell launch catalogue + UNOOSA registry',
    categories: [
        { label: 'Yes', short: 'Yes', color: SEQ_AMBER[0] },
        { label: 'No', short: 'No', color: SEQ_AMBER[3] },
    ],
    classify: iso3 => atlasFor(iso3)?.sovereignLaunch ? 0 : 1,
    display: iso3 => atlasFor(iso3)?.sovereignLaunch ? 'Yes' : 'No',
};

const M_GROUND_STATIONS: MetricDef = {
    id: 'ground_stations',
    label: 'Ground stations',
    blurb: 'Indexed ground stations (TT&C, gateways) on territory.',
    source: 'Operator filings (KSAT, SSC, AWS, ESTRACK, NSN, DSN, ISTRAC…) + SatNOGS',
    categories: [
        { label: '20 or more', short: '20+', color: SEQ_BLUE[0] },
        { label: '5 to 20', short: '5–20', color: SEQ_BLUE[1] },
        { label: '1 to 5', short: '1–5', color: SEQ_BLUE[2] },
        { label: 'None indexed', short: '0', color: SEQ_BLUE[3] },
    ],
    classify: iso3 => {
        const n = groundStationsFor(iso3).length;
        if (n >= 20) return 0;
        if (n >= 5) return 1;
        if (n >= 1) return 2;
        return 3;
    },
    display: iso3 => `${groundStationsFor(iso3).length} indexed`,
};

const M_ASTRONAUTS: MetricDef = {
    id: 'astronauts',
    label: 'Astronauts',
    blurb: 'Nationals who have reached space.',
    source: 'NASA, ESA, Roscosmos, JAXA, CSA, CNSA, ISRO, KARI + ASE directory',
    categories: [
        { label: '20 or more', short: '20+', color: SEQ_VIOLET[0] },
        { label: '5 to 20', short: '5–20', color: SEQ_VIOLET[1] },
        { label: '1 to 5', short: '1–5', color: SEQ_VIOLET[2] },
        { label: 'None known', short: '0', color: SEQ_VIOLET[3] },
        { label: 'Not indexed', short: 'Not indexed', color: NO_DATA },
    ],
    classify: iso3 => {
        /* Distinguish "we catalogued this country and found zero
         * astronauts" (the dossier carries an empty array) from "we
         * never indexed this country" (the field is undefined). The
         * former is honest data, the latter shouldn't masquerade as
         * a real zero. */
        const n = atlasFor(iso3)?.astronautsCount;
        if (n == null) return 4;
        if (n >= 20) return 0;
        if (n >= 5) return 1;
        if (n >= 1) return 2;
        return 3;
    },
    display: iso3 => {
        const n = atlasFor(iso3)?.astronautsCount;
        if (n == null) return 'Not indexed';
        return `${n} indexed`;
    },
};

const M_ARTEMIS: MetricDef = {
    id: 'artemis',
    label: 'Artemis Accords',
    blurb: 'Signatory status of the NASA-led Artemis Accords.',
    source: 'NASA Artemis Accords official roster',
    categories: [
        { label: 'Signed', short: 'Signed', color: SEQ_VIOLET[0] },
        { label: 'Not signed', short: 'No', color: SEQ_VIOLET[3] },
    ],
    classify: iso3 => atlasFor(iso3)?.artemisMember ? 0 : 1,
    display: iso3 => {
        const a = atlasFor(iso3);
        if (!a?.artemisMember) return 'Not signed';
        return a.artemisSignedDate ? `Signed ${a.artemisSignedDate}` : 'Signed';
    },
};

const M_OST: MetricDef = {
    id: 'outer_space_treaty',
    label: 'Outer Space Treaty',
    blurb: 'Status under the 1967 Outer Space Treaty.',
    source: 'UNOOSA Treaty Status Database',
    categories: [
        { label: 'Ratified', short: 'Ratified', color: SEQ_GREEN[0] },
        { label: 'Signed only', short: 'Signed', color: SEQ_GREEN[2] },
        { label: 'Not party', short: 'No', color: SEQ_GREEN[3] },
    ],
    classify: iso3 => {
        const s = atlasFor(iso3)?.ost;
        if (s === 'ratified') return 0;
        if (s === 'signed_only') return 1;
        return 2;
    },
    display: iso3 => {
        const s = atlasFor(iso3)?.ost;
        return s ? s.replace(/_/g, ' ') : '—';
    },
};

const M_LIABILITY: MetricDef = {
    id: 'liability_convention',
    label: 'Liability Convention',
    blurb: 'Status under the 1972 Liability Convention.',
    source: 'UNOOSA Treaty Status Database',
    categories: [
        { label: 'Ratified', short: 'Ratified', color: SEQ_GREEN[0] },
        { label: 'Signed only', short: 'Signed', color: SEQ_GREEN[2] },
        { label: 'Not party', short: 'No', color: SEQ_GREEN[3] },
    ],
    classify: iso3 => {
        const s = atlasFor(iso3)?.liability;
        if (s === 'ratified') return 0;
        if (s === 'signed_only') return 1;
        return 2;
    },
    display: iso3 => {
        const s = atlasFor(iso3)?.liability;
        return s ? s.replace(/_/g, ' ') : '—';
    },
};

/**
 * The five instruments the dossier has always carried and the Atlas never
 * painted. No new data was needed: `atlas_index.lf`
 * already holds a per-country status for all 208 on each of them, so the
 * Treaties group goes from 3 instruments to 8 by definition alone.
 *
 * `unTreatyMetric` builds the three UN ones off one shared shape · they
 * classify identically and only differ in which key they read.
 */
function unTreatyMetric(
    id: string, label: string, key: 'rescue_1968' | 'registration_1975' | 'moon_1979',
    blurb: string,
): MetricDef {
    const statusOf = (iso3: string) => atlasFor(iso3)?.lf?.un_treaties?.[key] ?? null;
    return {
        id, label, blurb,
        source: 'UNOOSA Treaty Status Database',
        categories: [
            { label: 'Ratified', short: 'Ratified', color: SEQ_GREEN[0] },
            { label: 'Signed only', short: 'Signed', color: SEQ_GREEN[2] },
            { label: 'Not party', short: 'No', color: SEQ_GREEN[3] },
            { label: 'No data', short: 'No data', color: NO_DATA },
        ],
        classify: iso3 => {
            const s = statusOf(iso3);
            if (s === 'ratified') return 0;
            if (s === 'signed_only') return 1;
            if (s === 'no') return 2;
            /* Absence is NOT a "no" · every country carries an explicit
             * status today, but the tail keeps the two distinguishable if
             * a future ingest ever leaves one blank. */
            return 3;
        },
        display: iso3 => {
            const s = statusOf(iso3);
            return s ? s.replace(/_/g, ' ') : '—';
        },
    };
}

const M_RESCUE = unTreatyMetric(
    'rescue_agreement', 'Rescue Agreement', 'rescue_1968',
    'Status under the 1968 Rescue Agreement · duty to rescue astronauts and return space objects.',
);
const M_REGISTRATION = unTreatyMetric(
    'registration_convention', 'Registration Convention', 'registration_1975',
    'Status under the 1975 Registration Convention · duty to register space objects with the UN.',
);
const M_MOON = unTreatyMetric(
    'moon_agreement', 'Moon Agreement', 'moon_1979',
    'Status under the 1979 Moon Agreement · no major spacefaring state has ratified it.',
);

const M_MTCR: MetricDef = {
    id: 'mtcr',
    label: 'MTCR partner',
    blurb: 'Partner of the Missile Technology Control Regime · export controls on launch technology.',
    source: 'MTCR official partners list',
    categories: [
        { label: 'Partner', short: 'Partner', color: SEQ_AMBER[1] },
        { label: 'Not a partner', short: 'No', color: SEQ_AMBER[4] },
    ],
    classify: iso3 => atlasFor(iso3)?.lf?.mtcr?.member ? 0 : 1,
    display: iso3 => {
        const m = atlasFor(iso3)?.lf?.mtcr;
        if (!m?.member) return 'Not a partner';
        return m.joined_year ? `Partner since ${m.joined_year}` : 'Partner';
    },
};

const M_HCOC: MetricDef = {
    id: 'hcoc',
    label: 'HCoC subscriber',
    blurb: 'Subscriber to the Hague Code of Conduct · advance notification of launches.',
    source: 'HCoC official subscribing states list',
    categories: [
        { label: 'Subscriber', short: 'Subscriber', color: SEQ_BLUE[1] },
        { label: 'Not a subscriber', short: 'No', color: SEQ_BLUE[4] },
    ],
    classify: iso3 => atlasFor(iso3)?.lf?.hcoc?.member ? 0 : 1,
    display: iso3 => {
        const h = atlasFor(iso3)?.lf?.hcoc;
        if (!h?.member) return 'Not a subscriber';
        return h.subscribed_date ? `Subscribed ${h.subscribed_date}` : 'Subscriber';
    },
};

/**
 * Live datasets the picker never exposed. Same
 * story as the treaties above: the data was already indexed, only the
 * metric definition was missing.
 */
const M_SATELLITES: MetricDef = {
    id: 'satellites',
    label: 'Active satellites',
    blurb: 'Operational payloads attributed to the country as owner state.',
    source: 'GCAT (Jonathan McDowell) · operational and extended payloads',
    categories: [
        { label: '500 or more', short: '500+', color: SEQ_BLUE[0] },
        { label: '50 to 500', short: '50–500', color: SEQ_BLUE[1] },
        { label: '10 to 50', short: '10–50', color: SEQ_BLUE[2] },
        { label: '1 to 10', short: '1–10', color: SEQ_BLUE[3] },
        { label: 'None attributed', short: 'None', color: NO_DATA },
    ],
    classify: iso3 => {
        const n = activeSatellitesFor(iso3);
        if (n >= 500) return 0;
        if (n >= 50) return 1;
        if (n >= 10) return 2;
        if (n >= 1) return 3;
        return 4;
    },
    display: iso3 => {
        const n = activeSatellitesFor(iso3);
        return n > 0 ? `${n.toLocaleString('en-US')} operational` : 'None attributed';
    },
};

const M_GENDER_GAP: MetricDef = {
    id: 'gender_gap',
    label: 'Gender gap',
    blurb: 'Labour force participation gap between men and women, percentage points.',
    source: 'World Bank · ILO modelled estimates',
    categories: [
        { label: 'Under 10 points', short: '<10', color: SEQ_GREEN[0] },
        { label: '10 to 25 points', short: '10–25', color: SEQ_GREEN[2] },
        { label: 'Above 25 points', short: '25+', color: SEQ_GREEN[4] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const g = atlasFor(iso3)?.kpi?.genderGap;
        if (g == null) return 3;
        if (g < 10) return 0;
        if (g <= 25) return 1;
        return 2;
    },
    display: iso3 => {
        const g = atlasFor(iso3)?.kpi?.genderGap;
        return g != null ? `${g} point gap` : '—';
    },
};

const M_UNDER_25: MetricDef = {
    id: 'under_25',
    label: 'Under 25s',
    blurb: 'Share of the population under 25 · the audience a space programme recruits from.',
    source: 'World Bank · World Development Indicators',
    categories: [
        { label: 'Above 50%', short: '50%+', color: SEQ_AMBER[0] },
        { label: '35% to 50%', short: '35–50%', color: SEQ_AMBER[1] },
        { label: '25% to 35%', short: '25–35%', color: SEQ_AMBER[2] },
        { label: 'Under 25%', short: '<25%', color: SEQ_AMBER[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const u = atlasFor(iso3)?.kpi?.under25;
        if (u == null) return 4;
        if (u > 50) return 0;
        if (u > 35) return 1;
        if (u > 25) return 2;
        return 3;
    },
    display: iso3 => {
        const u = atlasFor(iso3)?.kpi?.under25;
        return u != null ? `${u}% under 25` : '—';
    },
};

const M_BUDGET_TIER: MetricDef = {
    id: 'budget_tier',
    label: 'Budget tier',
    blurb: 'Government space spending classification.',
    source: 'Space Foundation, Novaspace, OECD GBARD + agency budget releases',
    categories: [
        { label: 'Leading', short: 'Leading', color: SEQ_AMBER[0] },
        { label: 'Major', short: 'Major', color: SEQ_AMBER[1] },
        { label: 'Developing', short: 'Developing', color: SEQ_AMBER[2] },
        { label: 'Emerging', short: 'Emerging', color: SEQ_AMBER[3] },
        { label: 'Not indexed', short: 'Not indexed', color: NO_DATA },
    ],
    classify: iso3 => {
        const b = budgetFor(iso3);
        if (!b) return 4;
        switch (b.tier) {
            case 'leading': return 0;
            case 'major': return 1;
            case 'developing': return 2;
            case 'emerging': return 3;
        }
        return 4;
    },
    display: iso3 => {
        const b = budgetFor(iso3);
        return b ? `${b.tier} · $${(b.budgetUsd / 1e9).toFixed(1)} B` : '—';
    },
};

const M_BUDGET_PCT_GDP: MetricDef = {
    id: 'budget_pct_gdp',
    label: 'Budget · % GDP',
    blurb: 'Space budget as a share of national GDP.',
    source: 'Space Foundation, Novaspace, OECD GBARD ÷ World Bank GDP',
    categories: [
        { label: 'Above 0.30%', short: '0.30%+', color: SEQ_AMBER[0] },
        { label: '0.10% to 0.30%', short: '0.10–0.30%', color: SEQ_AMBER[1] },
        { label: 'Under 0.10%', short: '<0.10%', color: SEQ_AMBER[2] },
        { label: 'Not indexed', short: 'Not indexed', color: NO_DATA },
    ],
    classify: iso3 => {
        const b = budgetFor(iso3);
        /* the OECD GBARD and Wikidata fallbacks
         * carry no GDP share, and used to arrive here as a literal 0. With
         * no zero branch that fell through to "Under 0.10%", so 28 countries
         * were painted a confident band for a figure nobody measured. A
         * missing share is now the honest "Not indexed" tail. */
        if (!b || !b.pctGdp) return 3;
        if (b.pctGdp >= 0.30) return 0;
        if (b.pctGdp >= 0.10) return 1;
        return 2;
    },
    display: iso3 => {
        const b = budgetFor(iso3);
        return b && b.pctGdp ? `${b.pctGdp.toFixed(2)}% of GDP` : '—';
    },
};

/* Two tiers of profile exist and they are not remotely the same thing. A
 * researched profile carries ten dimensions, each with a source, a date and a
 * confidence rating. A skeleton carries three (treaty status, FDI openness,
 * effective tax) and gaps everywhere else. this metric folded
 * both into "Yes · Documented" and painted them the same colour, so the map
 * showed the same depth of knowledge for Luxembourg and for Kyrgyzstan. The
 * three classes cost nothing and say what is actually known. */
const M_HAS_JURISDICTION: MetricDef = {
    id: 'has_jurisdiction',
    label: 'Jurisdiction indexed',
    blurb: 'Depth of the commercial space regulatory profile on file.',
    source: 'ALL IN SPACE jurisdiction registry (per-cell citations)',
    categories: [
        { label: 'Researched · ten dimensions', short: 'Researched', color: SEQ_VIOLET[0] },
        { label: 'Skeleton · treaty, FDI and tax only', short: 'Skeleton', color: SEQ_VIOLET[2] },
        { label: 'No profile', short: 'None', color: SEQ_VIOLET[4] },
    ],
    classify: iso3 => {
        const p = jurisdictionFor(iso3);
        if (!p) return 2;
        return reviewTier(p) === 'skeleton' ? 1 : 0;
    },
    display: iso3 => {
        const p = jurisdictionFor(iso3);
        if (!p) return '—';
        return reviewTier(p) === 'skeleton'
            ? 'Skeleton · 3 of 10 dimensions'
            : 'Researched · 10 of 10 dimensions';
    },
};

const REGION_ORDER = [
    'North America', 'Latin America', 'Caribbean', 'Europe',
    'Africa', 'Middle East', 'Central Asia', 'Asia', 'Oceania',
];
const REGION_COLORS: Record<string, string> = {
    'North America': '#2D6CA8',  // steel blue
    'Latin America': '#E5773C',  // terracotta orange
    'Caribbean':     '#E15D90',  // rose pink
    'Europe':        '#33C0D6',  // cyan
    'Africa':        '#B23A2E',  // burgundy
    'Middle East':   '#D8A540',  // golden amber
    'Central Asia':  '#A86CD9',  // lavender
    'Asia':          '#7C5CE6',  // brand violet
    'Oceania':       '#5BAE5B',  // forest green
};
const REGION_SHORT: Record<string, string> = {
    'North America': 'N. America',
    'Latin America': 'Lat. America',
    'Caribbean':     'Caribbean',
    'Europe':        'Europe',
    'Africa':        'Africa',
    'Middle East':   'M. East',
    'Central Asia':  'C. Asia',
    'Asia':          'Asia',
    'Oceania':       'Oceania',
};
const M_REGION: MetricDef = {
    id: 'region',
    label: 'Macro region',
    blurb: 'UN macro region grouping.',
    source: 'UN Statistics Division M49 Standard + ISO 3166',
    categories: [
        ...REGION_ORDER.map(r => ({
            label: r, short: REGION_SHORT[r], color: REGION_COLORS[r],
        })),
        { label: 'Not indexed', short: 'Not indexed', color: NO_DATA },
    ],
    classify: iso3 => {
        const r = resolveByISO3(iso3)?.macro_region as string | undefined;
        const idx = r ? REGION_ORDER.indexOf(r) : -1;
        return idx >= 0 ? idx : REGION_ORDER.length;
    },
    display: iso3 => (resolveByISO3(iso3)?.macro_region as string | undefined) ?? 'Not indexed',
};

const M_EQUATOR: MetricDef = {
    id: 'equator_proximity',
    label: 'Equatorial proximity',
    blurb: 'Country centroid latitude · close to equator = GEO launch advantage.',
    source: 'Natural Earth country polygon centroids',
    categories: [
        { label: 'Within 10°', short: '≤10°', color: SEQ_AMBER[0] },
        { label: '10° to 30°', short: '10–30°', color: SEQ_AMBER[1] },
        { label: '30° to 50°', short: '30–50°', color: SEQ_AMBER[2] },
        { label: 'Above 50°', short: '>50°', color: SEQ_AMBER[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        // Prefer polygon centroid (more representative for large countries
        // that span the equator, e.g. Brazil, Indonesia). Fall back to
        // capital lat only when the country isn't in the geojson (small
        // islands and city-states).
        const key = iso3.toUpperCase();
        const c = COUNTRY_CENTROIDS[key] ?? CAPITALS[key];
        if (!c) return 4;
        const a = Math.abs(c[0]);
        if (a <= 10) return 0;
        if (a <= 30) return 1;
        if (a <= 50) return 2;
        return 3;
    },
    display: iso3 => {
        const key = iso3.toUpperCase();
        const c = COUNTRY_CENTROIDS[key];
        if (c) return `${c[0].toFixed(1)}° centroid lat.`;
        const cap = CAPITALS[key];
        return cap ? `${cap[0].toFixed(1)}° capital lat.` : '—';
    },
};

const M_INST_TRUST: MetricDef = {
    id: 'inst_trust',
    label: 'Institutional trust',
    blurb: 'Survey-derived trust in government and institutions.',
    source: 'World Values Survey + regional barometers (Afro, Arab, Asian, Latino, LAPOP)',
    categories: [
        { label: 'High', short: 'High', color: SEQ_VIOLET[0] },
        { label: 'Moderate', short: 'Moderate', color: SEQ_VIOLET[2] },
        { label: 'Low', short: 'Low', color: SEQ_VIOLET[4] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const t = atlasFor(iso3)?.instTrust;
        return t && t in TRUST_RANK ? TRUST_RANK[t] : 3;
    },
    display: iso3 => atlasFor(iso3)?.instTrust ?? '—',
};

const M_MEDIA_TRUST: MetricDef = {
    id: 'media_trust',
    label: 'Media trust',
    blurb: 'Survey-derived trust in mass media outlets.',
    source: 'World Values Survey + regional barometers (Afro, Arab, Asian, Latino, LAPOP)',
    /* Palette aligned with the other two trust metrics so all three
     * read on one shared violet ramp · the previous SEQ_BLUE choice
     * here was inconsistent with Trust in science and Institutional
     * trust. */
    categories: [
        { label: 'High', short: 'High', color: SEQ_VIOLET[0] },
        { label: 'Moderate', short: 'Moderate', color: SEQ_VIOLET[2] },
        { label: 'Low', short: 'Low', color: SEQ_VIOLET[4] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const t = atlasFor(iso3)?.mediaTrust;
        return t && t in TRUST_RANK ? TRUST_RANK[t] : 3;
    },
    display: iso3 => atlasFor(iso3)?.mediaTrust ?? '—',
};

const M_LANG_COMPLEXITY: MetricDef = {
    id: 'lang_complexity',
    label: 'Language complexity',
    blurb: 'Delivery complexity from the dossier language section.',
    source: 'UNESCO World Atlas of Languages',
    categories: [
        { label: 'Low', short: 'Low', color: SEQ_GREEN[0] },
        { label: 'Medium', short: 'Medium', color: SEQ_GREEN[1] },
        { label: 'High', short: 'High', color: SEQ_GREEN[2] },
        { label: 'Very high', short: 'V. high', color: SEQ_GREEN[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const c = atlasFor(iso3)?.langComplexity;
        if (c === 'low') return 0;
        if (c === 'medium') return 1;
        if (c === 'high') return 2;
        if (c === 'very_high') return 3;
        return 4;
    },
    display: iso3 => atlasFor(iso3)?.langComplexity?.replace('_', ' ') ?? '—',
};

const M_STRATEGY: MetricDef = {
    id: 'national_strategy',
    label: 'National space strategy',
    blurb: 'Has a documented national space strategy.',
    source: 'Per-country official strategy releases (UNOOSA index + agency PDFs)',
    categories: [
        { label: 'Published document', short: 'Published', color: SEQ_VIOLET[0] },
        { label: 'Embedded in broader plan', short: 'Embedded', color: SEQ_VIOLET[2] },
        { label: 'Not applicable / none', short: 'None', color: SEQ_VIOLET[3] },
    ],
    classify: iso3 => {
        const s = atlasFor(iso3)?.strategyStatus;
        if (s === 'present') return 0;
        if (s === 'embedded') return 1;
        return 2;
    },
    display: iso3 => {
        const s = atlasFor(iso3)?.strategyStatus;
        if (s === 'present') return 'Published document';
        if (s === 'embedded') return 'Embedded in broader plan';
        return 'Not applicable';
    },
};

const M_MOBILE: MetricDef = {
    id: 'mobile',
    label: 'Mobile penetration',
    blurb: 'Mobile subscriptions per 100 inhabitants.',
    source: 'ITU Mobile-Cellular Subscriptions 2023',
    categories: [
        { label: 'Above 110%', short: '110%+', color: SEQ_BLUE[0] },
        { label: '80% to 110%', short: '80–110%', color: SEQ_BLUE[1] },
        { label: '50% to 80%', short: '50–80%', color: SEQ_BLUE[2] },
        { label: 'Under 50%', short: '<50%', color: SEQ_BLUE[3] },
        { label: 'No data', short: 'No data', color: NO_DATA },
    ],
    classify: iso3 => {
        const v = atlasFor(iso3)?.mobilePct;
        if (v == null) return 4;
        if (v > 110) return 0;
        if (v > 80) return 1;
        if (v > 50) return 2;
        return 3;
    },
    display: iso3 => {
        const v = atlasFor(iso3)?.mobilePct;
        return v != null ? `${v.toFixed(0)} per 100` : '—';
    },
};

// ── Grouped catalogue ────────────────────────────────────────────────

export const METRIC_GROUPS: MetricGroup[] = [
    {
        id: 'space',
        label: 'Space programme',
        desc: 'Capability, agencies, hardware footprint.',
        metrics: [
            M_SPACE_CAPABILITY,
            M_HAS_AGENCY,
            M_SOVEREIGN_LAUNCH,
            M_SATELLITES,
            M_GROUND_STATIONS,
            M_ASTRONAUTS,
            M_STRATEGY,
        ],
    },
    {
        id: 'agreements',
        label: 'Treaties & accords',
        desc: 'International framework membership.',
        metrics: [
            M_ARTEMIS,
            M_OST,
            M_RESCUE,
            M_LIABILITY,
            M_REGISTRATION,
            M_MOON,
            M_MTCR,
            M_HCOC,
        ],
    },
    {
        id: 'economy',
        label: 'Budget & economy',
        desc: 'Government spending on space.',
        metrics: [
            M_BUDGET_TIER,
            M_BUDGET_PCT_GDP,
            M_HAS_JURISDICTION,
        ],
    },
    {
        id: 'demographics',
        label: 'Demographics',
        desc: 'Population structure and society.',
        metrics: [
            M_POPULATION,
            M_MEDIAN_AGE,
            M_UNDER_25,
            M_URBANIZATION,
            M_LITERACY,
            M_GENDER_GAP,
        ],
    },
    {
        id: 'connectivity',
        label: 'Connectivity & media',
        desc: 'Networks, media, public trust.',
        metrics: [
            M_CONNECTIVITY,
            M_MOBILE,
            M_PRESS_FREEDOM,
            M_TRUST_SCIENCE,
            M_INST_TRUST,
            M_MEDIA_TRUST,
            M_LANG_COMPLEXITY,
        ],
    },
    {
        id: 'geography',
        label: 'Geography',
        desc: 'Region and orbital launch relevance.',
        metrics: [
            M_REGION,
            M_EQUATOR,
        ],
    },
];

export const METRICS: MetricDef[] = METRIC_GROUPS.flatMap(g => g.metrics);
export const METRIC_BY_ID: Record<string, MetricDef> =
    Object.fromEntries(METRICS.map(m => [m.id, m]));

// ── Public API ──────────────────────────────────────────────────────

export function getCategory(iso3: string, metricId: string): number {
    const m = METRIC_BY_ID[metricId];
    if (!m || !iso3) return -1;
    try {
        return m.classify(iso3);
    } catch {
        return -1;
    }
}

function hexToRgb(h: string): [number, number, number] {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function metricColor(
    metricId: string,
    categoryIndex: number,
    hover: boolean,
    selected: boolean,
): string {
    const m = METRIC_BY_ID[metricId];
    const cat = m?.categories[categoryIndex];
    const hex = cat ? cat.color : NO_DATA_COLOR;
    const [r, g, b] = hexToRgb(hex);
    let a = 0.85;
    if (hover) a = Math.min(1, a + 0.13);
    if (selected) a = 1;
    return `rgba(${r},${g},${b},${a})`;
}
