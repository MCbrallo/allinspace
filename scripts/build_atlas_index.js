#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Atlas + KPI + treaty client index builder.
 *
 * The audited country dossier (`audited_dump.json`, ~4.2 MB) used to be
 * imported into the CLIENT bundle three ways:
 *   1. metrics.ts  · the Atlas choropleth classify()/display() functions
 *   2. regionalStats.ts · region / world KPI averages
 *   3. treaties.ts · per-country treaty signatory lists
 *
 * None of those need the whole dump · they each touch a small, fixed
 * subset of fields per country. This script projects that subset into a
 * compact client-safe artifact so the full 4.2 MB dump can stay
 * SERVER-ONLY (read by /api/country/[iso3] and RSC) while the workspace
 * still paints the choropleth, computes peer averages, and lists treaty
 * signatories without shipping the dump to the browser.
 *
 * Output · src/lib/database/atlas_index.json
 *   {
 *     "USA": {
 *        // Atlas choropleth inputs (metrics.ts)
 *        popTotal, popMedianAge, urbanizationPct, agencyName,
 *        sovereignLaunch, astronautsCount (null = not indexed),
 *        artemisMember, artemisSignedDate, ost, liability,
 *        instTrust, mediaTrust, langComplexity, strategyStatus, mobilePct,
 *        // KPI inputs (regionalStats.ts kpisOf)
 *        kpi: { medianAge, under25, literacy, internet, genderGap },
 *        // Treaty signatory inputs (treaties.ts)
 *        lf: { un_treaties:{...}, artemis_accords:{member,signed_date},
 *              mtcr:{member,joined_year}, hcoc:{member,subscribed_date} }
 *     }, ...
 *   }
 *
 * The KPI block is precomputed with the SAME extraction logic as
 * regionalStats.kpisOf so region/world averages are byte-identical to
 * the pre-diet behaviour (including the World Bank gender-gap proxy).
 *
 * Run · `npm run build:atlas-index`  (also safe to run ad-hoc)
 * Re-run whenever audited_dump.json or genderGap.worldbank.json change.
 */

const fs = require('fs');
const path = require('path');

const DB = path.resolve(__dirname, '..', 'src', 'lib', 'database');
const DUMP_PATH = path.join(DB, 'audited_dump.json');
const GENDER_PATH = path.join(DB, 'genderGap.worldbank.json');
const GCAT_SATS_PATH = path.join(DB, 'satellites.gcat.json');
const OUT_PATH = path.join(DB, 'atlas_index.json');
const SAT_COUNTS_PATH = path.join(DB, 'sat_counts_by_country.json');

const dump = JSON.parse(fs.readFileSync(DUMP_PATH, 'utf8'));
const genderGap = JSON.parse(fs.readFileSync(GENDER_PATH, 'utf8'));

/* ── KPI extraction · mirrors regionalStats.kpisOf exactly ────────── */
const num = (s, re) => {
    const m = typeof s === 'string' ? s.match(re) : null;
    return m ? parseFloat(m[1]) : null;
};
const firstNum = (s, res) => {
    for (const re of res) {
        const v = num(s, re);
        if (v != null && isFinite(v)) return v;
    }
    return null;
};
function kpisOf(d) {
    const dem = d?.demographics || {};
    const wbGender = d?.iso3 ? genderGap[d.iso3] : undefined;
    return {
        medianAge: dem.median_age_float ?? d?.population?.median_age
            ?? num(dem.age_profile_note, /median age[^0-9]*(\d+\.?\d*)/i),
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

/* ── Legal-framework subset · mirrors treaties.ts read paths ──────── */
function lfSubset(lf) {
    if (!lf) return undefined;
    const out = {};
    if (lf.un_treaties) out.un_treaties = lf.un_treaties;
    if (lf.artemis_accords) {
        out.artemis_accords = {
            member: !!lf.artemis_accords.member,
            ...(lf.artemis_accords.signed_date ? { signed_date: lf.artemis_accords.signed_date } : {}),
            ...(lf.artemis_accords.order != null ? { order: lf.artemis_accords.order } : {}),
        };
    }
    if (lf.mtcr) {
        out.mtcr = {
            member: !!lf.mtcr.member,
            ...(lf.mtcr.joined_year != null ? { joined_year: lf.mtcr.joined_year } : {}),
        };
    }
    if (lf.hcoc) {
        out.hcoc = {
            member: !!lf.hcoc.member,
            ...(lf.hcoc.subscribed_date ? { subscribed_date: lf.hcoc.subscribed_date } : {}),
        };
    }
    return Object.keys(out).length ? out : undefined;
}

const out = {};
for (const [iso3, d] of Object.entries(dump)) {
    const lf = d.legal_framework;
    const entry = {
        // Atlas choropleth inputs
        popTotal: d.population?.total ?? null,
        popMedianAge: d.population?.median_age ?? null,
        urbanizationPct: d.population?.urbanization_pct ?? null,
        agencyName: d.space_capability?.agency_name ?? null,
        /* The Atlas "has a space agency" metric used to
         * decide from the free-text agency_name alone, which painted Yes for
         * nine countries this same dataset classifies as tier5_no_agency
         * ("no civilian space institution at all"), among them a 1932
         * astronomical observatory and a body whose own record says it is non
         * functional. The metric now reads the classification instead of
         * guessing from a string. */
        agencyKind: d.space_capability?.agency_kind ?? null,
        sovereignLaunch: !!d.launch_centres?.sovereign_launch_capable,
        // null = country never indexed for astronauts; number = real count (incl. 0)
        astronautsCount: Array.isArray(d.people?.astronauts) ? d.people.astronauts.length : null,
        artemisMember: !!lf?.artemis_accords?.member,
        artemisSignedDate: lf?.artemis_accords?.signed_date ?? null,
        ost: lf?.un_treaties?.outer_space_1967 ?? null,
        liability: lf?.un_treaties?.liability_1972 ?? null,
        instTrust: d.trust?.institutional_trust ?? null,
        mediaTrust: d.trust?.media_trust ?? null,
        langComplexity: d.languages?.delivery_complexity ?? null,
        strategyStatus: d.national_strategy?.status ?? null,
        mobilePct: d.media_landscape?.mobile_penetration_pct ?? null,
        /* The three fields that used to come from the frozen map_index.json
         * (no generator, three months behind the dump). That file
         * fabricated a press-freedom band for 30 entities RSF does not rank
         * and disagreed with the dump on 64 more, so metrics.ts now reads
         * these from here instead. `?? null` is load-bearing: a country RSF
         * does not rank MUST arrive as null so the metric can paint "No data"
         * rather than inventing a band. */
        pressFreedomTier: d.communication_environment?.press_freedom_tier ?? null,
        pressFreedomScore: d.communication_environment?.press_freedom_score ?? null,
        scienceTrust: d.trust?.science_trust ?? null,
        capabilityTier: d.space_capability?.capability_tier ?? null,
        // KPI inputs (region/world averages)
        kpi: kpisOf(d),
        // Treaty signatory inputs
        lf: lfSubset(lf),
    };
    out[iso3.toUpperCase()] = entry;
}

fs.writeFileSync(OUT_PATH, JSON.stringify(out));
const bytes = fs.statSync(OUT_PATH).size;
console.log(`atlas_index.json · ${Object.keys(out).length} countries · ${(bytes / 1024).toFixed(1)} KB → ${OUT_PATH}`);

/* ── Active-satellites-by-country counts ──────────────────────────────
 * Precompute the per-ISO3 operational/extended payload count from GCAT
 * so satellitesByCountry.ts can serve the same numbers WITHOUT importing
 * the 5.75 MB satellites.gcat.json into the client bundle. This MUST stay byte-identical to satellitesByCountry.buildIndex:
 * keep OWNER_STATE_TO_ISO3 and the operational/extended filter in sync. */
/* DEFUNCT-STATE CODES ARE DELIBERATELY ABSENT. `SU` used to map to RUS, which folded 984 Soviet-era payloads
 * into Russia's ACTIVE satellite count · 60% of the 1,638 the platform showed.
 * Every one of those 984 launched between 1957 and 1991 (none after), so they
 * are catalogue artefacts of GCAT's status field, not satellites Russia
 * operates today. Russia's defensible active count is 654, and its live fleet
 * is recorded under `RU`. The same reasoning drops 'D-GDR' (0 affected),
 * 'CSSR' and 'CSFR' (1 each). 'D-FRG' is kept: the Federal Republic is the
 * continuing German state, not a dissolved one. Do NOT re-add these codes
 * without also excluding pre-succession launch dates. */
const OWNER_STATE_TO_ISO3 = {
    US: 'USA', CN: 'CHN', UK: 'GBR', RU: 'RUS', J: 'JPN', F: 'FRA',
    D: 'DEU', 'D-FRG': 'DEU', I: 'ITA', IN: 'IND', CA: 'CAN',
    KR: 'KOR', 'KR-N': 'PRK', AU: 'AUS',
    E: 'ESP', SE: 'SWE', NL: 'NLD', BE: 'BEL', DK: 'DNK', FI: 'FIN', NO: 'NOR',
    CH: 'CHE', AT: 'AUT', PT: 'PRT', IE: 'IRL', LU: 'LUX', L: 'LUX', GR: 'GRC',
    PL: 'POL', CZ: 'CZE', HU: 'HUN', RO: 'ROU', BG: 'BGR', SK: 'SVK', SI: 'SVN',
    HR: 'HRV', EE: 'EST', LV: 'LVA', LT: 'LTU',
    N: 'NOR', S: 'SWE', T: 'THA', B: 'BEL', P: 'PRT', BGN: 'BGR', PK: 'PAK',
    PG: 'PNG', JO: 'JOR', MN: 'MNG', DJ: 'DJI', BW: 'BWA', BH: 'BHR', TN: 'TUN',
    LA: 'LAO', KP: 'PRK', ME: 'MNE', SB: 'SLB', BM: 'BMU', RW: 'RWA', MC: 'MCO',
    IL: 'ISR', SA: 'SAU', AE: 'ARE', UAE: 'ARE', EG: 'EGY', TR: 'TUR', IR: 'IRN',
    QA: 'QAT', KW: 'KWT',
    ZA: 'ZAF', NG: 'NGA', MA: 'MAR', DZ: 'DZA', KE: 'KEN', GH: 'GHA', AO: 'AGO',
    TW: 'TWN', HK: 'HKG', SG: 'SGP', TH: 'THA', ID: 'IDN', MY: 'MYS', PH: 'PHL',
    VN: 'VNM', BD: 'BGD', LK: 'LKA', NZ: 'NZL',
    MX: 'MEX', BR: 'BRA', AR: 'ARG', CL: 'CHL', CO: 'COL', PE: 'PER', VE: 'VEN',
    EC: 'ECU', BO: 'BOL', UY: 'URY',
    UA: 'UKR', BY: 'BLR', KZ: 'KAZ', UZ: 'UZB', AZ: 'AZE', GE: 'GEO', AM: 'ARM',
    TM: 'TKM', KG: 'KGZ', TJ: 'TJK',
    'I-ESA': 'ESA', 'I-EU': 'EU', 'I-NATO': 'NATO', 'I-UN': 'UN',
    'I-EUM': 'EUMETSAT', 'I-ARAB': 'ARABSAT', 'I-RASC': 'RASCOM',
};

const gcat = JSON.parse(fs.readFileSync(GCAT_SATS_PATH, 'utf8'));
const counts = {};
for (const key in gcat) {
    const rec = gcat[key];
    if (!rec.ownerState) continue;
    if (rec.status !== 'operational' && rec.status !== 'extended') continue;
    const iso3 = OWNER_STATE_TO_ISO3[rec.ownerState];
    if (!iso3) continue;
    counts[iso3] = (counts[iso3] ?? 0) + 1;
}
fs.writeFileSync(SAT_COUNTS_PATH, JSON.stringify(counts));
const satBytes = fs.statSync(SAT_COUNTS_PATH).size;
console.log(`sat_counts_by_country.json · ${Object.keys(counts).length} states · ${(satBytes / 1024).toFixed(1)} KB → ${SAT_COUNTS_PATH}`);
