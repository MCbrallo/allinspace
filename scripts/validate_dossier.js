#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Dossier contract validator.
 *
 * Runs against `src/lib/database/audited_dump.json` and checks that
 * every country record matches the documented schema. Catches the
 * kinds of drift that bit us during a data audit ·
 * research passes inventing wrong enums, contributors adding a `signed` value
 * where `signed_only` is canonical, fields renamed quietly.
 *
 * Pure JavaScript on purpose · no new dep (no ajv, no zod). The
 * dossier contract is small and the validator is faster to maintain
 * inline than as schema JSON. Run via `node scripts/validate_dossier.js`
 * or the npm script `npm run audit:dossier`.
 *
 * Exit code · 0 if valid, 1 if any violation found. Suitable for CI.
 */

const fs = require('fs');
const path = require('path');

const DUMP = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'audited_dump.json');
const TREATIES = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'treaties.wikidata.json');
const CURATED_STATIONS = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'groundStations.curated.json');

/* ── Contract ─────────────────────────────────────────────────────
 * Lifted from `src/lib/dossierTypes.ts`. The values declared here
 * are the AUTHORITATIVE enumerations · if you ever need to add a new
 * value to the dossier, change the TS type first, then mirror the
 * change here, then run `npm run audit:dossier` to confirm clean. */

const TREATY_STATUS  = ['ratified', 'signed_only', 'no'];
const TREATY_KEYS    = [
    'outer_space_1967',
    'rescue_1968',
    'liability_1972',
    'registration_1975',
    'moon_1979',
];
const CAPABILITY_TIERS = [
    'tier1_leading',
    'tier2_advanced',
    'tier3_emerging',
    'tier4_user',     // passive consumer of space services (the broad
                      // category for most of the world's small states)
    'tier4_nascent',  // early-stage native capability building (Kenya,
                      // Ethiopia, Ghana, Uganda, Rwanda, etc. · 19
                      // countries · distinct from tier4_user by intent)
    'tier5_no_agency',
];
const SUPPORT_LEVELS = ['high', 'moderate', 'low', 'unknown'];

/* ── Field-level checkers ─────────────────────────────────────────
 * Each checker returns null when OK, or a string describing the
 * violation. Country iteration collects every violation and reports
 * them grouped, so one bad country does not hide the next. */

function checkTreaties(iso, dossier) {
    const tr = dossier?.legal_framework?.un_treaties;
    if (!tr || typeof tr !== 'object') {
        return 'legal_framework.un_treaties missing or not an object';
    }
    const errs = [];
    for (const k of TREATY_KEYS) {
        if (!(k in tr)) {
            errs.push(`un_treaties missing required key '${k}'`);
            continue;
        }
        if (!TREATY_STATUS.includes(tr[k])) {
            errs.push(
                `un_treaties.${k} = '${tr[k]}' not in canonical enum ` +
                `{${TREATY_STATUS.join(' | ')}}`
            );
        }
    }
    // Catch extra keys silently · they would indicate a contributor
    // added a new instrument the contract does not know about.
    for (const k of Object.keys(tr)) {
        if (!TREATY_KEYS.includes(k)) {
            errs.push(`un_treaties has unknown key '${k}'`);
        }
    }
    return errs.length ? errs.join('; ') : null;
}

function checkCapabilityTier(iso, dossier) {
    const t = dossier?.space_capability?.capability_tier;
    if (t == null) return 'space_capability.capability_tier missing';
    if (!CAPABILITY_TIERS.includes(t)) {
        return `capability_tier = '${t}' not in canonical enum ` +
            `{${CAPABILITY_TIERS.join(' | ')}}`;
    }
    return null;
}

function checkSupportLevel(iso, dossier) {
    const s = dossier?.space_support?.support_level_estimate;
    if (s == null) return null; // optional · OK to omit
    if (!SUPPORT_LEVELS.includes(s)) {
        return `space_support.support_level_estimate = '${s}' not in ` +
            `canonical enum {${SUPPORT_LEVELS.join(' | ')}}`;
    }
    return null;
}

function checkArtemis(iso, dossier) {
    const a = dossier?.legal_framework?.artemis_accords;
    if (!a) return 'legal_framework.artemis_accords missing';
    if (typeof a.member !== 'boolean') {
        return `artemis_accords.member must be boolean, got ${typeof a.member}`;
    }
    if (a.member && !a.signed_date) {
        return 'artemis_accords.member=true but signed_date missing';
    }
    return null;
}

/*
 * Source years. A bulk refresh once stamped source.year=2026
 * on dated publications ("World Press Freedom Index 2023" shown as 2026).
 * The displayed year is the data vintage we promise to be honest about, so
 * this gate locks the fix: no source may be future dated, and when a source
 * title carries its own year(s) the stamped year must be one of them. Living
 * databases with no year in the title are exempt (an access year is honest).
 */
const BUILD_YEAR = new Date().getFullYear();
const SRC_YEAR_RE = /\b(19|20)\d{2}\b/g;

function checkSourceYears(iso, dossier) {
    let violation = null;
    const walk = (node) => {
        if (violation || !node || typeof node !== 'object') return;
        if ('year' in node && node.year != null &&
            ('title' in node || 'publisher' in node || 'url' in node)) {
            const y = Number(node.year);
            if (Number.isFinite(y)) {
                const text = `${node.title || ''} ${node.publisher || ''}`;
                const titleYears = (text.match(SRC_YEAR_RE) || []).map(Number);
                const namedInTitle = titleYears.includes(y);
                // A future dated year is wrong unless the title names it (a
                // forward-looking document like "Strategy 2030").
                if (y > BUILD_YEAR && !namedInTitle) {
                    violation = `future dated source year ${y} ("${String(node.title || node.publisher).slice(0, 50)}")`;
                    return;
                }
                // Bulk-stamp signature: a year at or beyond the build year
                // whose title proves an OLDER edition ("...Report 2023"
                // stamped 2026). An older release lag (2020 census, year 2021)
                // is legitimate and exempt because y < BUILD_YEAR.
                if (titleYears.length && y >= BUILD_YEAR &&
                    !namedInTitle && Math.max(...titleYears) < y) {
                    violation = `source year ${y} stamped over an older edition (title year ${Math.max(...titleYears)}) — bulk-stamp corruption ("${String(node.title || node.publisher).slice(0, 50)}")`;
                }
            }
        }
        for (const k of Object.keys(node)) walk(node[k]);
    };
    walk(dossier);
    return violation;
}

/*
 * Demographic / press-freedom completion-cell gate · per country.
 *
 * The data-completion ingests (scripts/ingest_demographics_gaps.mjs
 * and scripts/ingest_press_freedom.mjs) write sourced Cells into audited_dump.json:
 *   · gdp_per_capita_source                         (top-level)
 *   · demographics.literacy_source
 *   · demographics.median_age_source
 *   · communication_environment.press_freedom_source
 * Each is a Cell {label, url, dataDate, confidence}. This gate fails the build
 * if any such Cell is missing label/url/dataDate/confidence, has a malformed or
 * future dataDate, or an out-of-enum confidence. It mirrors the BUILD_YEAR
 * future-date guard and the DATE_RE / CONFIDENCE_ENUM rules used by the
 * treaties + ground-station file-level gates below.
 *
 * Pre-existing cells without a `*_source` block are exempt — the gate only
 * scrutinises the Cells a completion ingest actually produced.
 */
const COMPLETION_SOURCE_PATHS = [
    ['gdp_per_capita_source',                           (d) => d?.gdp_per_capita_source],
    ['demographics.literacy_source',                    (d) => d?.demographics?.literacy_source],
    ['demographics.median_age_source',                  (d) => d?.demographics?.median_age_source],
    ['communication_environment.press_freedom_source',  (d) => d?.communication_environment?.press_freedom_source],
];

function checkDemographicCompletionCells(iso, dossier) {
    const errs = [];
    for (const [label, getter] of COMPLETION_SOURCE_PATHS) {
        const src = getter(dossier);
        if (src == null) continue; // cell not produced for this country · exempt
        if (typeof src !== 'object') {
            errs.push(`${label}: source must be an object`);
            continue;
        }
        if (!src.label) errs.push(`${label}: missing label`);
        if (!src.url)   errs.push(`${label}: missing url`);
        if (!src.dataDate) {
            errs.push(`${label}: missing dataDate`);
        } else if (!DATE_RE.test(src.dataDate)) {
            errs.push(`${label}: dataDate '${src.dataDate}' is not YYYY-MM-DD`);
        } else {
            const y = Number(src.dataDate.slice(0, 4));
            if (Number.isFinite(y) && y > BUILD_YEAR) {
                errs.push(`${label}: future dataDate '${src.dataDate}' (build year ${BUILD_YEAR})`);
            } else if (new Date(src.dataDate).getTime() > Date.now()) {
                errs.push(`${label}: future dataDate '${src.dataDate}'`);
            }
        }
        if (!src.confidence) {
            errs.push(`${label}: missing confidence`);
        } else if (!CONFIDENCE_ENUM.includes(src.confidence)) {
            errs.push(`${label}: confidence '${src.confidence}' not in {${CONFIDENCE_ENUM.join(' | ')}}`);
        }
    }
    return errs.length ? errs.join('; ') : null;
}

const CHECKERS = [
    ['treaties',       checkTreaties],
    ['capability_tier',checkCapabilityTier],
    ['support_level',  checkSupportLevel],
    ['artemis',        checkArtemis],
    ['source_years',   checkSourceYears],
    ['demographic_cells', checkDemographicCompletionCells],
];

/*
 * Completion-cell gate · the verification gate for completion ingests.
 *
 * Any signatory entry written by a completion ingest into treaties.wikidata.json
 * must be a fully-traceable Cell: a non-future `source.dataDate`, a
 * `source.url` + `source.label`, and a `confidence` in {high,medium,low}.
 * Pre-existing Wikidata-shaped entries (Artemis Accords: bare `{iso3}` /
 * `{iso3, signedDate}` with no `source` block) are exempt — the gate only
 * scrutinises the enriched cells a completion ingest produced (detected by the
 * presence of a `source` object). This reuses the BUILD_YEAR future-date guard
 * and the walk()-style recursion from checkSourceYears.
 *
 * Returns an array of violation strings (empty when clean).
 */
const CONFIDENCE_ENUM = ['high', 'medium', 'low'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function checkCompletionCells() {
    const violations = [];
    if (!fs.existsSync(TREATIES)) return violations; // treaties file optional
    let data;
    try {
        data = JSON.parse(fs.readFileSync(TREATIES, 'utf8'));
    } catch (e) {
        return [`treaties.wikidata.json is not valid JSON: ${e.message}`];
    }
    for (const [slug, rec] of Object.entries(data)) {
        const sigs = rec && rec.signatories;
        if (!Array.isArray(sigs)) continue;
        sigs.forEach((s, i) => {
            // Only enforce on completion-ingest cells (those carrying a source
            // block). Bare {iso3} / {iso3,signedDate} Wikidata cells are exempt.
            if (!s || typeof s !== 'object' || !('source' in s)) return;
            const at = `${slug}.signatories[${i}] (${s.iso3 || '??'})`;
            const src = s.source;
            if (!src || typeof src !== 'object') {
                violations.push(`${at}: source must be an object`);
                return;
            }
            if (!src.url)   violations.push(`${at}: missing source.url`);
            if (!src.label) violations.push(`${at}: missing source.label`);
            if (!src.dataDate) {
                violations.push(`${at}: missing source.dataDate`);
            } else if (!DATE_RE.test(src.dataDate)) {
                violations.push(`${at}: source.dataDate '${src.dataDate}' is not YYYY-MM-DD`);
            } else {
                const y = Number(src.dataDate.slice(0, 4));
                if (Number.isFinite(y) && y > BUILD_YEAR) {
                    violations.push(`${at}: future dataDate '${src.dataDate}' (build year ${BUILD_YEAR})`);
                }
                // Full-date future guard (within the build year).
                if (new Date(src.dataDate).getTime() > Date.now()) {
                    violations.push(`${at}: future dataDate '${src.dataDate}'`);
                }
            }
            if (!s.confidence) {
                violations.push(`${at}: missing confidence`);
            } else if (!CONFIDENCE_ENUM.includes(s.confidence)) {
                violations.push(`${at}: confidence '${s.confidence}' not in {${CONFIDENCE_ENUM.join(' | ')}}`);
            }
        });
    }
    return violations;
}

/*
 * Ground-station layer gate · the station-side companion to
 * checkCompletionCells. Guards `groundStations.curated.json` (the S3-merged
 * agency + commercial-operator roster, Tier 2 in src/lib/groundStations.ts).
 *
 * Hard invariants (fail the build):
 *   · file is valid JSON with the `{ meta, stations }` wrapper;
 *   · `stations` is an ISO3-keyed map of arrays;
 *   · every station row carries a non-empty `source.label` (the visible
 *     attribution the dossier promises);
 *   · IF a row carries a `dataDate` it must be YYYY-MM-DD and non-future
 *     (the future-date rule); IF it carries a `confidence` it must be
 *     in {high,medium,low}.
 *
 * Note on scope: the GroundStation contract (src/lib/groundStations.ts) does
 * NOT require per-row dataDate/confidence — those live in the `_staging`
 * provenance. This gate therefore validates source integrity and any
 * Cell-style fields a future "muy seguro" merge chooses to carry, without
 * retroactively failing the pre-existing rows that ship with `{label,url}`
 * sources only. It mirrors the BUILD_YEAR future-date guard above.
 *
 * Returns an array of violation strings (empty when clean).
 */
function checkGroundStationsCurated() {
    const violations = [];
    if (!fs.existsSync(CURATED_STATIONS)) return violations; // optional
    let data;
    try {
        data = JSON.parse(fs.readFileSync(CURATED_STATIONS, 'utf8'));
    } catch (e) {
        return [`groundStations.curated.json is not valid JSON: ${e.message}`];
    }
    if (!data || typeof data.stations !== 'object' || data.stations === null) {
        return ['groundStations.curated.json: missing `stations` map'];
    }
    for (const [iso, list] of Object.entries(data.stations)) {
        if (!Array.isArray(list)) {
            violations.push(`stations.${iso}: not an array`);
            continue;
        }
        list.forEach((s, i) => {
            const at = `stations.${iso}[${i}] (${(s && s.name) || '??'})`;
            if (!s || typeof s !== 'object') {
                violations.push(`${at}: not an object`);
                return;
            }
            if (!s.source || typeof s.source !== 'object') {
                violations.push(`${at}: missing source object`);
            } else if (!s.source.label) {
                violations.push(`${at}: missing source.label`);
            }
            if ('dataDate' in s && s.dataDate != null) {
                if (!DATE_RE.test(s.dataDate)) {
                    violations.push(`${at}: source dataDate '${s.dataDate}' is not YYYY-MM-DD`);
                } else if (new Date(s.dataDate).getTime() > Date.now()) {
                    violations.push(`${at}: future dataDate '${s.dataDate}'`);
                }
            }
            if ('confidence' in s && s.confidence != null &&
                !CONFIDENCE_ENUM.includes(s.confidence)) {
                violations.push(`${at}: confidence '${s.confidence}' not in {${CONFIDENCE_ENUM.join(' | ')}}`);
            }
        });
    }
    return violations;
}

/* ── Runner ───────────────────────────────────────────────────── */

function main() {
    const raw = fs.readFileSync(DUMP, 'utf8');
    const db = JSON.parse(raw);
    const isoList = Object.keys(db);

    const violations = [];
    for (const iso of isoList) {
        for (const [name, fn] of CHECKERS) {
            const err = fn(iso, db[iso]);
            if (err) violations.push({ iso, check: name, err });
        }
    }

    // File-level gate · completion cells in treaties.wikidata.json.
    for (const err of checkCompletionCells()) {
        violations.push({ iso: 'treaties.wikidata.json', check: 'completion_cells', err });
    }

    // File-level gate · curated ground-station layer.
    for (const err of checkGroundStationsCurated()) {
        violations.push({ iso: 'groundStations.curated.json', check: 'station_cells', err });
    }

    console.log(`Dossier validation · ${isoList.length} countries audited`);
    console.log(`Checks · ${CHECKERS.map(c => c[0]).join(', ')}, completion_cells, station_cells`);

    if (violations.length === 0) {
        console.log('\n✓ No violations · contract holds across the dump.');
        process.exit(0);
    }

    console.log(`\n✗ ${violations.length} violation(s) found:\n`);
    for (const v of violations) {
        console.log(`  ${v.iso} · [${v.check}] ${v.err}`);
    }
    process.exit(1);
}

main();
