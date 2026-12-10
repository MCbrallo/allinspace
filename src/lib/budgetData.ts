/**
 * Government space budgets tracker · a curated, sourced dataset of annual
 * national space spending, with two structured fallbacks for countries
 * that lack a curated entry:
 *
 *   1. Curated · the BUDGETS array below, hand-sourced from official
 *      agency budgets and the Novaspace report.
 *   2. OECD GBARD · `budgets.oecd.json`, ingested by
 *      scripts/ingest_budgets_oecd.js. Civil R&D allocations only,
 *      NABS11 ("Exploration and exploitation of space"), USD PPP.
 *      Covers ~40 OECD and partner economies.
 *   3. Wikidata · `budgets.wikidata.json`, ingested by
 *      scripts/ingest_budgets_wikidata.js. Sparse · only ~3 useful
 *      records today, but the wiring is in place.
 *
 * The fallback mirrors the genderGap chain in src/lib/regionalStats.ts.
 * Curated entries are never overridden by fallbacks.
 */

import oecdBudgetsRaw from './database/budgets.oecd.json';
import wikidataBudgetsRaw from './database/budgets.wikidata.json';

export type BudgetTier = 'leading' | 'major' | 'developing' | 'emerging';
export type BudgetTrend = 'rising' | 'stable' | 'falling';
export type Confidence = 'high' | 'medium' | 'low';

export interface CountryBudget {
    iso3: string;
    name: string;
    /** Annual government space budget, US dollars. */
    budgetUsd: number;
    /**
     * Share of GDP, percent.
     *
     * SENTINEL · 0 means NOT MEASURED, not "zero percent". Only the curated
     * entries below carry a real share; the OECD GBARD and Wikidata
     * fallbacks set 0 because neither source derives one. Every consumer
     * MUST guard with `pctGdp > 0` and render a dash otherwise. The Atlas
     * metric missed this guard and painted 28 countries as
     * "Under 0.10%" of GDP on a figure nobody measured.
     */
    pctGdp: number;
    agency: string;
    year: number;
    trend: BudgetTrend;
    tier: BudgetTier;
    confidence: Confidence;
    note: string;
    source: { label: string; url: string };
}

export const TIER_LABEL: Record<BudgetTier, string> = {
    leading: 'Leading spender',
    major: 'Major spender',
    developing: 'Developing spender',
    emerging: 'Emerging spender',
};

export const TIER_COLOR: Record<BudgetTier, string> = {
    leading: '#5B45B0',
    major: '#7C5CE6',
    developing: '#A99BE8',
    emerging: '#D6CFF0',
};

export const BUDGET_NO_DATA = '#E8E6E1';

const BUDGETS: CountryBudget[] = [
    {
        iso3: 'USA', name: 'United States', budgetUsd: 77_000_000_000, pctGdp: 0.26, agency: 'NASA, Space Force, NRO', year: 2026, trend: 'rising', tier: 'leading', confidence: 'high',
        note: 'The world\'s largest space budget. NASA civil programmes plus Department of Defense, Space Force and national intelligence space spending.',
        source: { label: 'Space Foundation · The Space Report', url: 'https://www.spacefoundation.org/space-economy/' },
    },
    {
        iso3: 'CHN', name: 'China', budgetUsd: 22_000_000_000, pctGdp: 0.12, agency: 'CNSA, PLA Aerospace Force', year: 2026, trend: 'rising', tier: 'leading', confidence: 'medium',
        note: 'Second-largest space spender. China does not publish a disaggregated figure; derived from the Euroconsult / Novaspace estimate.',
        source: { label: 'Novaspace · Government Space Programs', url: 'https://nova.space/report/government-space-programs/' },
    },
    {
        iso3: 'RUS', name: 'Russia', budgetUsd: 5_600_000_000, pctGdp: 0.27, agency: 'Roscosmos', year: 2026, trend: 'stable', tier: 'major', confidence: 'medium',
        note: 'Civil and military space spending. Defence accounts for the majority of the total.',
        source: { label: 'UNOOSA · National Space Law', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/nationalspacelaw/index.html' },
    },
    {
        iso3: 'JPN', name: 'Japan', budgetUsd: 4_200_000_000, pctGdp: 0.10, agency: 'JAXA', year: 2026, trend: 'rising', tier: 'major', confidence: 'high',
        note: 'Civil and defence space budget, including supplementary appropriations.',
        source: { label: 'Cabinet Office · Space Policy', url: 'https://www8.cao.go.jp/space/' },
    },
    {
        iso3: 'FRA', name: 'France', budgetUsd: 4_100_000_000, pctGdp: 0.13, agency: 'CNES', year: 2026, trend: 'rising', tier: 'major', confidence: 'high',
        note: 'CNES national budget plus France\'s ESA contribution · the largest in Europe.',
        source: { label: 'CNES', url: 'https://cnes.fr/en' },
    },
    {
        iso3: 'DEU', name: 'Germany', budgetUsd: 2_700_000_000, pctGdp: 0.061, agency: 'DLR', year: 2026, trend: 'stable', tier: 'major', confidence: 'high',
        note: 'DLR national programme plus Germany\'s ESA contribution.',
        source: { label: 'DLR', url: 'https://www.dlr.de/en' },
    },
    {
        iso3: 'ITA', name: 'Italy', budgetUsd: 2_800_000_000, pctGdp: 0.12, agency: 'ASI', year: 2026, trend: 'rising', tier: 'major', confidence: 'medium',
        note: 'ASI national programme plus Italy\'s ESA contribution · the third-largest in Europe.',
        source: { label: 'Novaspace · Government Space Programs', url: 'https://nova.space/report/government-space-programs/' },
    },
    {
        iso3: 'IND', name: 'India', budgetUsd: 1_600_000_000, pctGdp: 0.038, agency: 'ISRO', year: 2026, trend: 'rising', tier: 'developing', confidence: 'high',
        note: 'Department of Space allocation from the Indian Union Budget.',
        source: { label: 'Indian Union Budget · Department of Space', url: 'https://www.indiabudget.gov.in' },
    },
    {
        iso3: 'GBR', name: 'United Kingdom', budgetUsd: 1_500_000_000, pctGdp: 0.044, agency: 'UK Space Agency', year: 2026, trend: 'stable', tier: 'developing', confidence: 'high',
        note: 'UK Space Agency budget plus the UK\'s ESA contribution.',
        source: { label: 'UK Space Agency', url: 'https://www.gov.uk/government/organisations/uk-space-agency' },
    },
    {
        iso3: 'KOR', name: 'South Korea', budgetUsd: 770_000_000, pctGdp: 0.042, agency: 'KASA', year: 2026, trend: 'rising', tier: 'developing', confidence: 'high',
        note: 'Budget of the Korea AeroSpace Administration, established in 2024.',
        source: { label: 'Korea AeroSpace Administration', url: 'https://www.kasa.go.kr' },
    },
    {
        iso3: 'ESP', name: 'Spain', budgetUsd: 700_000_000, pctGdp: 0.043, agency: 'Spanish Space Agency', year: 2026, trend: 'rising', tier: 'developing', confidence: 'medium',
        note: 'Spanish space spending, mostly the national ESA contribution, coordinated by the new Spanish Space Agency.',
        source: { label: 'Agencia Espacial Española', url: 'https://www.aee.gob.es' },
    },
    {
        iso3: 'ARE', name: 'United Arab Emirates', budgetUsd: 550_000_000, pctGdp: 0.10, agency: 'UAE Space Agency', year: 2026, trend: 'rising', tier: 'developing', confidence: 'medium',
        note: 'A fast-growing programme spanning Earth observation, lunar and Mars missions.',
        source: { label: 'UAE Space Agency', url: 'https://www.space.gov.ae' },
    },
    {
        iso3: 'CAN', name: 'Canada', budgetUsd: 500_000_000, pctGdp: 0.022, agency: 'Canadian Space Agency', year: 2026, trend: 'stable', tier: 'developing', confidence: 'medium',
        note: 'Canadian Space Agency budget · robotics, Earth observation and Artemis participation.',
        source: { label: 'Canadian Space Agency', url: 'https://www.asc-csa.gc.ca' },
    },
    {
        iso3: 'IRN', name: 'Iran', budgetUsd: 400_000_000, pctGdp: 0.09, agency: 'Iranian Space Agency', year: 2026, trend: 'stable', tier: 'emerging', confidence: 'low',
        note: 'Estimated civil and military space spending. Iran does not publish a transparent figure.',
        source: { label: 'Novaspace · Government Space Programs', url: 'https://nova.space/report/government-space-programs/' },
    },
    {
        iso3: 'BRA', name: 'Brazil', budgetUsd: 350_000_000, pctGdp: 0.016, agency: 'Brazilian Space Agency', year: 2026, trend: 'stable', tier: 'emerging', confidence: 'medium',
        note: 'Brazilian Space Agency budget · Earth observation and the Alcântara launch site.',
        source: { label: 'Agência Espacial Brasileira', url: 'https://www.gov.br/aeb/' },
    },
    {
        iso3: 'ISR', name: 'Israel', budgetUsd: 180_000_000, pctGdp: 0.032, agency: 'Israel Space Agency', year: 2026, trend: 'stable', tier: 'emerging', confidence: 'medium',
        note: 'Civil space budget of the Israel Space Agency; military space spending is separate and classified.',
        source: { label: 'Israel Space Agency', url: 'https://www.space.gov.il/en' },
    },
    {
        iso3: 'AUS', name: 'Australia', budgetUsd: 400_000_000, pctGdp: 0.022, agency: 'Australian Space Agency', year: 2026, trend: 'rising', tier: 'emerging', confidence: 'medium',
        note: 'Australian Space Agency programmes plus broader civil space investment.',
        source: { label: 'Australian Space Agency', url: 'https://www.space.gov.au' },
    },
    {
        iso3: 'LUX', name: 'Luxembourg', budgetUsd: 80_000_000, pctGdp: 0.09, agency: 'Luxembourg Space Agency', year: 2026, trend: 'rising', tier: 'emerging', confidence: 'medium',
        note: 'Small in absolute terms but a leading per-capita spender and the European hub for space resources.',
        source: { label: 'Luxembourg Space Agency', url: 'https://space-agency.public.lu' },
    },
];

const BY_ISO: Record<string, CountryBudget> =
    Object.fromEntries(BUDGETS.map(b => [b.iso3, b]));

/* ---------- fallback layer · OECD GBARD ---------- */

interface OecdBudgetRow {
    iso3: string;
    budgetUsdMillionsPpp: number;
    year: number;
    measure: string;
    objective: string;
    objectiveLabel: string;
    unit: string;
    source: string;
}

const OECD_BY_ISO: Record<string, OecdBudgetRow> =
    oecdBudgetsRaw as unknown as Record<string, OecdBudgetRow>;

/** Country names for OECD members that we present in the bento tile
 *  when the curated set has no entry. We do not need a full
 *  country-name lookup here · only the OECD members that GBARD
 *  reports. ISO3 fallthrough handles any new joiner. */
const OECD_COUNTRY_NAME: Record<string, string> = {
    AUS: 'Australia', AUT: 'Austria', BEL: 'Belgium', BGR: 'Bulgaria',
    CAN: 'Canada', CHE: 'Switzerland', CHL: 'Chile', COL: 'Colombia',
    CZE: 'Czechia', DEU: 'Germany', DNK: 'Denmark', ESP: 'Spain',
    EST: 'Estonia', FIN: 'Finland', FRA: 'France', GBR: 'United Kingdom',
    GRC: 'Greece', HRV: 'Croatia', HUN: 'Hungary', IRL: 'Ireland',
    ISL: 'Iceland', ISR: 'Israel', ITA: 'Italy', JPN: 'Japan',
    KOR: 'South Korea', LTU: 'Lithuania', LUX: 'Luxembourg',
    LVA: 'Latvia', MEX: 'Mexico', NLD: 'Netherlands', NOR: 'Norway',
    POL: 'Poland', PRT: 'Portugal', ROU: 'Romania', SVK: 'Slovakia',
    SVN: 'Slovenia', SWE: 'Sweden', TUR: 'Turkey', TWN: 'Taiwan',
    USA: 'United States',
};

/** Map an OECD GBARD row into the CountryBudget shape used by the UI.
 *  The note makes clear this is civil R&D only · the curated entries
 *  cover the full national programme where it is known. */
function oecdToBudget(row: OecdBudgetRow): CountryBudget {
    return {
        iso3: row.iso3,
        name: OECD_COUNTRY_NAME[row.iso3] ?? row.iso3,
        budgetUsd: Math.round(row.budgetUsdMillionsPpp * 1_000_000),
        pctGdp: 0,        // not derived from GBARD · UI shows a dash
        agency: '',       // OECD GBARD is funder-side, not agency-specific
        year: row.year,
        trend: 'stable',
        tier: tierFromBudget(row.budgetUsdMillionsPpp * 1_000_000),
        confidence: 'medium',
        note: 'OECD GBARD figure · civil R&D allocations for space '
            + '(NABS11). This is the comparable cross-country measure and '
            + 'excludes operations, infrastructure and defence space '
            + 'spending. The total national space programme is typically '
            + 'larger.',
        source: {
            label: 'OECD · GBARD by socio-economic objective',
            url: 'https://data-explorer.oecd.org/?fs[0]=Topic%2C0%7CScience%252C%20technology%20and%20innovation%23STI%23',
        },
    };
}

/* ---------- fallback layer · Wikidata ---------- */

interface WikidataBudgetRow {
    iso3: string;
    agency: string;
    agencyQid: string;
    budgetUsd: number;
    currency: string;
    originalAmount: number;
    year: number;
    wikidataQid: string;
}

const WIKIDATA_BY_ISO: Record<string, WikidataBudgetRow> =
    wikidataBudgetsRaw as unknown as Record<string, WikidataBudgetRow>;

function wikidataToBudget(row: WikidataBudgetRow): CountryBudget {
    return {
        iso3: row.iso3,
        name: OECD_COUNTRY_NAME[row.iso3] ?? row.iso3,
        budgetUsd: row.budgetUsd,
        pctGdp: 0,
        agency: row.agency,
        year: row.year,
        trend: 'stable',
        tier: tierFromBudget(row.budgetUsd),
        confidence: 'low',
        note: `Wikidata budget statement for ${row.agency} `
            + `(${row.originalAmount.toLocaleString()} ${row.currency}, ${row.year}). `
            + 'Converted to USD at the 2025 average rate.',
        source: {
            label: 'Wikidata · P2769 (budget)',
            url: `https://www.wikidata.org/wiki/${row.wikidataQid}`,
        },
    };
}

/** Convert a USD amount to a coarse tier so the choropleth can shade
 *  fallback entries consistently with the curated ones. */
function tierFromBudget(usd: number): BudgetTier {
    if (usd >= 20_000_000_000) return 'leading';
    if (usd >= 2_000_000_000) return 'major';
    if (usd >= 400_000_000) return 'developing';
    return 'emerging';
}

/* ---------- public API ---------- */

/** Look up a country budget · curated, then OECD GBARD, then Wikidata.
 *  Curated entries are never replaced by a fallback. */
export function budgetFor(iso3: string): CountryBudget | null {
    if (!iso3) return null;
    const key = iso3.toUpperCase();
    const curated = BY_ISO[key];
    if (curated) return curated;
    const oecd = OECD_BY_ISO[key];
    if (oecd) return oecdToBudget(oecd);
    const wd = WIKIDATA_BY_ISO[key];
    if (wd) return wikidataToBudget(wd);
    return null;
}

/** Every covered country, ranked by annual budget. Includes OECD
 *  GBARD fallbacks for countries with no curated entry. */
export function allBudgets(): CountryBudget[] {
    const out: CountryBudget[] = [...BUDGETS];
    const seen = new Set(BUDGETS.map(b => b.iso3));
    for (const iso of Object.keys(OECD_BY_ISO)) {
        if (seen.has(iso)) continue;
        out.push(oecdToBudget(OECD_BY_ISO[iso]));
        seen.add(iso);
    }
    for (const iso of Object.keys(WIKIDATA_BY_ISO)) {
        if (seen.has(iso)) continue;
        out.push(wikidataToBudget(WIKIDATA_BY_ISO[iso]));
        seen.add(iso);
    }
    return out.sort((a, b) => b.budgetUsd - a.budgetUsd);
}

export function fmtBudget(usd: number): string {
    if (usd >= 1e9) return `$${(usd / 1e9).toFixed(usd >= 1e10 ? 0 : 1)}B`;
    if (usd >= 1e6) return `$${(usd / 1e6).toFixed(0)}M`;
    return `$${usd.toLocaleString()}`;
}
