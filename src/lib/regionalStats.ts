import { ATLAS_INDEX } from './atlasIndex';
import { resolveByISO3 } from './countryRegistry';
import genderGapData from './database/genderGap.worldbank.json';

/**
 * Regional and world averages for the dossier KPIs — lets a country be
 * read against its peers.
 *
 * Payload · the region / world averages used to iterate the full
 * 4.2 MB `audited_dump.json` (ALL_PROFILES) in the client. They now read
 * the precomputed per-country KPI block from `atlas_index.json` (~140 KB),
 * which `scripts/build_atlas_index.js` derives with this exact `kpisOf`
 * logic — so the averages stay byte-identical while the dump becomes
 * server-only. `kpisOf` / `kpiSourceTitle` still operate on a full
 * dossier object (the one CountryDetail fetches from /api/country/[iso3])
 * so per-country source attribution is unchanged.
 */

/** World Bank labor-force participation gender gap, keyed by ISO3.
 *  Ingested by scripts/ingest_worldbank_gender.js · 226 countries
 *  covered. Used by kpisOf() to fill the "GENDER
 *  GAP" KPI tile when the dossier's gender_context_note prose does
 *  not surface a structured percentage-point number (which it
 *  almost never does · the prose-regex extract returned 0 / 208
 *  before this proxy landed). See docs/DATA-GAPS.md for the
 *  rationale (WEF GGGR was blocked at 403, WB is policy-clean). */
const GENDER_GAP: Record<string, { gapPp: number; year: number }> =
    genderGapData as unknown as Record<string, { gapPp: number; year: number }>;

export interface KpiStats {
    medianAge: number | null;
    under25: number | null;
    literacy: number | null;
    internet: number | null;
    genderGap: number | null;
}

const num = (s: string | undefined, re: RegExp): number | null => {
    const m = s?.match(re);
    return m ? parseFloat(m[1]) : null;
};

/** First regex (in order) that yields a number from the text. */
const firstNum = (s: string | undefined, res: RegExp[]): number | null => {
    for (const re of res) {
        const v = num(s, re);
        if (v != null && isFinite(v)) return v;
    }
    return null;
};

/** Extract the five KPI figures from a resolved dossier entry. The
 *  Gender Gap field follows a three-step fallback:
 *
 *    1 · structured `demographics.gender_gap_index` if present
 *        (none in the dump today, here for future-proofing)
 *    2 · World Bank labor-force participation gap (proxy, 226-country
 *        coverage from the 2026-05-25 ingest)
 *    3 · regex extract from prose · the historical extractor that
 *        worked for ~0 countries on its own
 */
export function kpisOf(d: any): KpiStats {
    const dem = d?.demographics || {};
    const wbGender = d?.iso3 ? GENDER_GAP[d.iso3] : undefined;
    return {
        medianAge: dem.median_age_float ?? d?.population?.median_age
            ?? num(dem.age_profile_note, /median age[^0-9]*(\d+\.?\d*)/i),
        // "Under-25 share ≈18%", "28% under 25", "Youth (under-25) ≈17%", "Under-25: 30%"
        under25: dem.under_25_pct ?? d?.population?.youth_share_pct ?? firstNum(dem.age_profile_note, [
            /under[\s-]?25[^%0-9]*?(\d+(?:\.\d+)?)\s*%/i,
            /(\d+(?:\.\d+)?)\s*%[^%]*?under[\s-]?25/i,
            /youth[^%0-9]*?(\d+(?:\.\d+)?)\s*%/i,
            /(\d+(?:\.\d+)?)\s*%\s*under/i,
        ]),
        literacy: dem.literacy_pct ?? num(dem.education_note, /literacy[^0-9]*(\d+\.?\d*)\s*%/i),
        internet: d?.internet?.users_pct ?? null,
        genderGap: dem.gender_gap_index
            ?? (wbGender ? wbGender.gapPp : null)
            ?? num(dem.gender_context_note, /(\d+(?:\.\d+)?)\s*(?:pp|percentage)/i),
    };
}

/** Per KPI source attribution for the country dossier strip. Returns
 *  a hover title string (`<publisher> <year>`) so the user can read
 *  where each figure came from without opening the modal. Falls back
 *  to a sensible default when the per field source is not in the dump.
 *
 *  Used by the country dossier KPI strip (CountryDetail header and the
 *  CountryCompact panel) · keeps the "honest by construction" promise
 *  reachable from every hover, not only from the section level
 *  Bibliography tab. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function kpiSourceTitle(d: any, key: keyof KpiStats): string {
    const dem = d?.demographics || {};
    const internet = d?.internet || {};
    const fmt = (pub: string | undefined, year: number | undefined): string => {
        if (pub && year) return `Source: ${pub} ${year}`;
        if (pub)         return `Source: ${pub}`;
        return 'Source unavailable for this country';
    };
    /* A blank KPI used to say only "—" with "no comparison" beside it,
     * which tells a reader that something is absent and nothing about
     * why. Forty dossiers show no literacy rate and every one of them was
     * checked against the World Bank API: five are not
     * World Bank economies at all and thirty five have the series with no
     * observation ever recorded. None of them is a figure we failed to
     * fetch. Where that reason exists it replaces the source line, because
     * naming the publisher of a figure that does not exist is the less
     * useful of the two things we can say. */
    switch (key) {
        case 'medianAge':
        case 'under25':
        case 'literacy':
            if (key === 'literacy' && dem.literacy_pct == null && dem.literacy_blank_reason)
                return dem.literacy_blank_reason as string;
            return fmt(dem.source?.publisher, dem.source?.year);
        case 'internet':
            return fmt(internet.source?.publisher, internet.source?.year);
        case 'genderGap':
            return 'Source: World Bank · labor force participation gap (SL.TLF.CACT.MA.ZS minus SL.TLF.CACT.FE.ZS). Proxy for the WEF Global Gender Gap Index, which is gated behind a paywall.';
    }
}

function average(entries: KpiStats[]): KpiStats {
    const acc: Record<keyof KpiStats, number[]> = {
        medianAge: [], under25: [], literacy: [], internet: [], genderGap: [],
    };
    for (const k of entries) {
        (Object.keys(acc) as (keyof KpiStats)[]).forEach(key => {
            const v = k[key];
            if (v != null && isFinite(v)) acc[key].push(v);
        });
    }
    const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
    return {
        medianAge: mean(acc.medianAge), under25: mean(acc.under25), literacy: mean(acc.literacy),
        internet: mean(acc.internet), genderGap: mean(acc.genderGap),
    };
}

/**
 * Territories with no civilian resident population, which cannot be averaged
 * with countries and cannot meaningfully be compared against them.
 *
 * Antarctica is filed under the Oceania macro-region in the M49 registry, so
 * its roughly 4,000 seasonal research staff were averaged
 * into Oceania's regional benchmark, and its dossier was then measured
 * against that benchmark. Its own record already says the problem out loud:
 * "No ITU, UNESCO UIS or World Bank statistics apply, Antarctica has no
 * civilian resident population."
 *
 * The list is explicit rather than inferred. A rule such as "population
 * below N" would quietly exclude Tuvalu, Nauru and the Vatican, which are
 * countries with residents and belong in the comparison.
 */
export const NOT_COMPARABLE = new Set(['ATA']);

/** True when this entity can sit in a regional or world average. */
export function isComparable(iso3: string): boolean {
    return !NOT_COMPARABLE.has(iso3);
}

const regionCache = new Map<string, KpiStats>();
let worldCache: KpiStats | null = null;

/** Average KPIs across every country in a macro-region. */
export function regionalAverages(region: string): KpiStats {
    const cached = regionCache.get(region);
    if (cached) return cached;
    const entries = Object.keys(ATLAS_INDEX)
        .filter(iso => resolveByISO3(iso)?.macro_region === region && isComparable(iso))
        .map(iso => ATLAS_INDEX[iso].kpi);
    const stats = average(entries);
    regionCache.set(region, stats);
    return stats;
}

/** Average KPIs across the whole indexed world. */
export function worldAverages(): KpiStats {
    if (worldCache) return worldCache;
    worldCache = average(
        Object.entries(ATLAS_INDEX).filter(([iso]) => isComparable(iso)).map(([, e]) => e.kpi),
    );
    return worldCache;
}
