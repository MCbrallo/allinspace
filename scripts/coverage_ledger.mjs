#!/usr/bin/env node
/**
 * Coverage ledger.
 *
 * Product policy: "static but honest". The dossier shows real coverage
 * per metric and never fakes a value. Today the UI never tells the user
 * that, say, space budgets are populated for only 46 of the 208 dossier
 * countries. This script measures that truth at build time and emits
 * `src/lib/database/coverage.json`, which the dossier surfaces as quiet
 * "N of 208 · why" badges.
 *
 * For each major metric it walks the SAME data the dossier reads and
 * counts, across the 208 dossier countries, how many have:
 *
 *   - real     · specific data attributed to that country
 *   - fallback · a regional / cross-dataset fallback used in its place
 *   - empty    · honest empty (no data, shown as such)
 *
 * Sources walked (read-only):
 *   - src/lib/database/audited_dump.json    (the 208-country dossier)
 *   - src/lib/budgetData.ts curated + budgets.oecd.json + budgets.wikidata.json
 *   - src/lib/jurisdiction/profiles/group*.ts
 *   - src/lib/groundStations.ts inline + groundStations.{curated,wikidata,satnogs}.json
 *   - src/lib/database/satellites.gcat.json via the OWNER_STATE_TO_ISO3 map
 *   - src/lib/database/treaties.wikidata.json
 *
 * No dependencies · node 20+. Idempotent · safe to run in build.
 * Run: `node scripts/coverage_ledger.mjs`.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const db = join(root, 'src', 'lib', 'database');

/** Read a JSON file, stripping a leading UTF-8 BOM (Windows editors). */
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
const readText = (p) => readFileSync(p, 'utf8');

/* ── The 208 dossier countries · the denominator for every metric ─── */
const dump = readJson(join(db, 'audited_dump.json'));
const DOSSIER_ISOS = Object.keys(dump);
const TOTAL = DOSSIER_ISOS.length; // 208
const inDossier = new Set(DOSSIER_ISOS);

/* ── Budget · curated (budgetData.ts) + OECD GBARD + Wikidata ──────── */
function budgetIsoSet() {
    const ts = readText(join(root, 'src', 'lib', 'budgetData.ts'));
    const curated = new Set([...ts.matchAll(/iso3:\s*'([A-Z]{3})'/g)].map((m) => m[1]));
    const oecd = readJson(join(db, 'budgets.oecd.json'));
    const wd = readJson(join(db, 'budgets.wikidata.json'));
    const all = new Set([...curated, ...Object.keys(oecd), ...Object.keys(wd)]);
    return { all, curated, oecd: new Set(Object.keys(oecd)), wd: new Set(Object.keys(wd)) };
}

/* ── Jurisdiction · hand-built researched profiles across group A–M.
 *    Counts the RESEARCHED tier only · the skeleton tier (groupSkeleton)
 *    is deliberately excluded so the ledger's "jurisdiction_score" keeps
 *    meaning "fully researched profile", matching the note it ships. ── */
function jurisdictionIsoSet() {
    const set = new Set();
    for (const g of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M']) {
        const ts = readText(join(root, 'src', 'lib', 'jurisdiction', 'profiles', `group${g}.ts`));
        for (const m of ts.matchAll(/iso3:\s*['"]([A-Za-z]{3})['"]/g)) set.add(m[1].toUpperCase());
    }
    return set;
}

/* Skeleton tier count · read from the generated groupSkeleton.ts so the
 * ledger note can state the honest split without hardcoding it. */
function skeletonCount() {
    const ts = readText(join(root, 'src', 'lib', 'jurisdiction', 'profiles', 'groupSkeleton.ts'));
    return new Set([...ts.matchAll(/iso3:\s*['"]([A-Za-z]{3})['"]/g)].map((m) => m[1])).size;
}

/* ── Ground stations · read the resolved index ─────────────────────
 *
 * This used to replicate the merge: regex the inline roster out of
 * groundStations.ts, then union the curated, Wikidata and SatNOGS files. Two
 * implementations of one rule, and the copy counted every country any raw
 * file mentions rather than the countries the app actually shows, because it
 * had no dedupe and no per-country cap.
 *
 * Splitting groundStations.ts broke the regex silently, which
 * is the honest argument against a second implementation: it did not fail, it
 * just quietly returned one country fewer.
 *
 * The build now emits the resolver's own output to
 * database/groundStations.index.json, so the ledger reads the same answer the
 * user sees. A country "has" ground stations when the resolver returns one. */
function groundStationIsoSet() {
    const idx = readJson(join(db, 'groundStations.index.json'));
    return new Set(Object.keys(idx.byIso || {}).map(k => k.toUpperCase()));
}

/* ── Satellites by owner-state · GCAT operational+extended payloads
 *    projected onto ISO-3. The projection is now precomputed at build
 *    time into sat_counts_by_country.json (the SAME source of truth that
 *    src/lib/satellitesByCountry.ts reads), so the ledger reads that map
 *    directly rather than re-deriving from the stale in-module owner-state
 *    table that no longer exists. ──────────────────────────────────── */
function satelliteOwnerIsoSet() {
    const counts = readJson(join(db, 'sat_counts_by_country.json'));
    const set = new Set();
    for (const [iso, n] of Object.entries(counts)) {
        if (typeof n === 'number' && n > 0) set.add(String(iso).toUpperCase());
    }
    return set;
}

/* ── Treaty signatories · treaties.wikidata.json · count instruments
 *    whose signatory list is populated (vs honest-empty). ──────────── */
function treatySignatoryStatus() {
    const t = readJson(join(db, 'treaties.wikidata.json'));
    const keys = Object.keys(t);
    let populated = 0;
    for (const k of keys) {
        const sig = t[k].signatories || t[k].parties || [];
        if (Array.isArray(sig) && sig.length > 0) populated++;
    }
    return { populated, total: keys.length };
}


/**
 * Does this country hold a national body responsible for space.
 *
 * MUST STAY IDENTICAL to hasRealAgency() in
 * src/components/workspace/metrics.ts. The two surfaces disagreeing is the
 * defect this replaced: the ledger counted a truthy `agency_name` string, so
 * the word "None" counted as coverage and /methodology published "207 of 208",
 * while the Atlas painted 103 from the same dump on the same day.
 *
 * The rule, in order:
 *   1. tier5_no_agency is decisive · the dataset says there is no institution.
 *   2. agency_kind rules out arrangements that are not a national body of this
 *      country's own: none, in_formation (does not exist yet), proxy (the role
 *      sits with a telecom or ministry), host (hosts another state's facility).
 *   3. the free-text sentinels remain as a net for records with no agency_kind.
 * `institute` and `other` are kept on purpose: Germany's DLR is tagged `other`
 * and Morocco's CRTS `institute`, and both genuinely are the national body.
 */
function hasNationalSpaceBody(sc) {
    if (!sc) return false;
    if (sc.capability_tier === 'tier5_no_agency') return false;
    const kind = sc.agency_kind;
    if (kind === 'none' || kind === 'in_formation' || kind === 'proxy' || kind === 'host') return false;
    const name = sc.agency_name;
    if (!name) return false;
    const l = String(name).toLowerCase().trim();
    if (l === 'none' || l.startsWith('none ') || l.startsWith('none(')) return false;
    if (l.startsWith('no ')) return false;
    if (l.includes('in formation')) return false;
    if (l.startsWith('handled by')) return false;
    if (l.startsWith('multiple national')) return false;
    return true;
}

/* ── Dossier-native metrics straight from audited_dump.json ────────── */
function dumpMetrics() {
    let agencyNamed = 0; // space agency
    let nsPresent = 0; // national strategy explicitly present
    let nsEmbedded = 0; // strategy embedded in broader policy (fallback-ish)
    let astroAny = 0; // astronauts roster non-empty
    let launchAny = 0; // launch sites non-empty
    let treatyStatusAny = 0; // un_treaties status block populated
    let capTier = 0; // capability tier assigned
    for (const iso of DOSSIER_ISOS) {
        const c = dump[iso];
        const sc = c.space_capability || {};
        /* Count a BODY, not a string.
         *
         * This was `if (sc.agency_name) agencyNamed++`, a truthy test over a
         * free-text field whose sentinel for "there is no agency" is the word
         * "None". So 39 records reading "None", plus "No agency", "No
         * dedicated agency", "None (French territory)" and a dozen similar,
         * were all counted as coverage. The ledger published "207 of 208
         * countries have a named space body" on /methodology, the one page
         * whose entire purpose is to state coverage honestly, while the
         * dossier's own structured `agency_kind` field records 80 countries
         * with none at all.
         *
         * `agency_kind` is the authority. `none` and `in_formation` are not a
         * body: one does not exist, the other does not exist YET. */
        if (hasNationalSpaceBody(sc)) agencyNamed++;
        if (sc.capability_tier) capTier++;
        const ns = c.national_strategy || {};
        if (ns.status === 'present') nsPresent++;
        else if (ns.status === 'embedded') nsEmbedded++;
        const astro = (c.people && c.people.astronauts) || [];
        if (astro.length) astroAny++;
        const cen = (c.launch_centres && c.launch_centres.centres) || [];
        if (cen.length) launchAny++;
        const tr = (c.legal_framework && c.legal_framework.un_treaties) || {};
        if (Object.keys(tr).length) treatyStatusAny++;
    }
    return { agencyNamed, nsPresent, nsEmbedded, astroAny, launchAny, treatyStatusAny, capTier };
}

/* ── Compute ───────────────────────────────────────────────────────── */
const budget = budgetIsoSet();
const jur = jurisdictionIsoSet();
const gs = groundStationIsoSet();
const sats = satelliteOwnerIsoSet();
const sig = treatySignatoryStatus();
const m = dumpMetrics();

/** How many of a set fall inside the 208 dossier countries. */
const within = (set) => [...set].filter((x) => inDossier.has(x)).length;

/* A metric entry · covered = countries shown a real value; total = 208;
 * note = the honest one-line "why" the badge tooltip reads. */
const metrics = {
    space_budget: {
        label: 'Space budget',
        covered: budget.all.size,
        coveredInDossier: within(budget.all),
        total: TOTAL,
        note: `Curated agency budgets (${budget.curated.size}) plus OECD GBARD (${budget.oecd.size}) and Wikidata (${budget.wd.size}). Countries that do not publish a space budget are left honestly empty, never estimated.`,
    },
    jurisdiction_score: {
        label: 'Jurisdiction score',
        covered: within(jur),
        total: TOTAL,
        note: `${jur.size} countries have a fully researched jurisdiction profile; a further ${skeletonCount()} carry a skeleton tier profile (treaty, tax and FDI only, everything else an explicit gap). Scores are only computed once you set weights.`,
    },
    ground_stations: {
        label: 'Ground stations',
        covered: gs.size,
        coveredInDossier: within(gs),
        total: TOTAL,
        note: `Curated agency and operator rosters completed by SatNOGS and Wikidata sited stations, counted from the resolved index the app itself reads. Lists principal stations, not every antenna; absence means none catalogued. This read 131 until 2026-08-19, when the ledger stopped replicating the merge and started reading its output: the old figure counted every country any raw file mentioned, with no dedupe and no per-country cap, so five of them were never shown to anyone.`,
    },
    satellites_owner_state: {
        label: 'Satellites (owner state)',
        covered: within(sats),
        total: TOTAL,
        note: `${sats.size} owner states attributed from GCAT operational payloads (plus live CelesTrak at runtime). Multi-state operators (e.g. ESA) are bucketed separately, not collapsed into a country.`,
    },
    astronauts: {
        label: 'Astronauts',
        covered: m.astroAny,
        total: TOTAL,
        note: `${m.astroAny} countries have a flown-astronaut roster. The rest have sent no nationals to space and show an honest empty roster.`,
    },
    launch_sites: {
        label: 'Launch sites',
        covered: m.launchAny,
        total: TOTAL,
        note: `${m.launchAny} countries host a catalogued launch centre. Most countries operate no launch site and show none.`,
    },
    space_agency: {
        label: 'Space agency',
        covered: m.agencyNamed,
        total: TOTAL,
        note: `${m.agencyNamed} countries hold a national body responsible for space, counted from the structured agency_kind field rather than from whether a name string is present. The remainder have none, or one that does not exist yet, and are labelled as such.`,
    },
    national_strategy: {
        label: 'National strategy',
        covered: m.nsPresent,
        total: TOTAL,
        note: `${m.nsPresent} countries have a standalone published national space strategy; a further ${m.nsEmbedded} embed it in broader policy. The rest are marked not applicable.`,
    },
    un_treaty_status: {
        label: 'UN treaty status',
        covered: m.treatyStatusAny,
        total: TOTAL,
        note: `Per-country ratification status of the UN space treaties is recorded for all ${m.treatyStatusAny} dossier countries, sourced from UNOOSA.`,
    },
    treaty_signatories: {
        label: 'Treaty signatories',
        covered: sig.populated,
        total: sig.total,
        note: `Full signatory lists are populated for ${sig.populated} of ${sig.total} tracked instruments (the 5 UN space treaties from UNOOSA plus the Artemis Accords). The remaining instruments (MTCR, HCoC) carry per-country status in the dossier but no enumerated signatory list yet.`,
    },
};

const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    total: TOTAL,
    note: 'Coverage measured at build time by scripts/coverage_ledger.mjs. "static but honest": real coverage per metric, never faked.',
    metrics,
};

const outPath = join(db, 'coverage.json');
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');

/* ── Print the table ───────────────────────────────────────────────── */
const rows = Object.values(metrics).map((x) => ({
    Metric: x.label,
    Covered: `${x.covered} of ${x.total}`,
    'In dossier': x.coveredInDossier != null ? `${x.coveredInDossier} of ${TOTAL}` : '—',
}));
console.log(`Coverage ledger · ${TOTAL} dossier countries · ${out.generatedAt}`);
console.table(rows);
console.log(`Wrote ${outPath.replace(root + '\\', '').replace(/\\/g, '/')}`);
