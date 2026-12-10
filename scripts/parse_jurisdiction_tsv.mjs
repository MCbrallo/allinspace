#!/usr/bin/env node
/**
 * Read the jurisdiction TSVs and check them before anything else
 * looks at them.
 *
 * The research came back on the format the brief asked for. This does the
 * three things that have to happen before a single cell is written:
 *
 *   1. Parse it, and fail loudly on a row that does not have 13 columns,
 *      because a stray tab inside a note silently shifts every value one
 *      place to the left and produces a file that still looks like a file.
 *   2. Check every value against the type the schema declares. Review by eye
 *      misses wrong shapes, because it is not a type checker.
 *   3. Say which countries these are. Seven of the nine are skeleton
 *      profiles and two are already researched, and those need different
 *      treatment: one is a promotion, the other is a merge.
 *
 * Nothing is written here.
 *
 * Run · node scripts/parse_jurisdiction_tsv.mjs <file.tsv> [more.tsv...]
 */
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const ROOT = path.join(HERE, '..');
const files = process.argv.slice(2).filter(a => a.endsWith('.tsv'));
if (!files.length) { console.error('Give me one or more .tsv files.'); process.exit(1); }

const COLS = ['iso3', 'dim', 'field', 'outcome', 'value', 'unit', 'currency',
    'confidence', 'dataDate', 'sourceLabel', 'sourceUrl', 'quotedText', 'note'];

/* the declared type of every field, from schema.ts */
const SHAPE = {
    hasNationalLaw: v => typeof v === 'boolean',
    lawYear: v => Number.isInteger(v) && v > 1900 && v <= 2026,
    regulator: v => typeof v === 'string' && v.length > 2,
    licenceTimelineMonths: v => v && ['median', 'min', 'max'].every(k => typeof v[k] === 'number' && isFinite(v[k])),
    licenceFees: v => v && typeof v.applicationEur === 'number' && typeof v.annualEur === 'number',
    constellationAuthRequired: v => typeof v === 'boolean',
    recentComparableLicences: v => v && typeof v.any === 'boolean' && Array.isArray(v.examples),
    applicableFrameworks: v => Array.isArray(v) && v.every(x => typeof x === 'string'),
    spectrumRegulator: v => typeof v === 'string' && v.length > 2,
    parallelFiling: v => typeof v === 'boolean',
    ituCoordinationMonths: v => typeof v === 'number' && v >= 0,
    processingRoundsBlock: v => typeof v === 'boolean',
    foreignSatMarketAccess: v => typeof v === 'string' && v.length > 2,
    operatorLiability: v => v === 'limited' || v === 'unlimited',
    insuranceRegime: v => ['fixed-minimum', 'formula-per-mission', 'discretionary', 'none'].includes(v),
    fixedMinimumEur: v => typeof v === 'number' && v >= 0,
    stateCapAbove: v => typeof v === 'boolean',
    coveredOperatorExamples: v => Array.isArray(v),
    fullForeignOwnership: v => ['yes', 'restricted', 'no'].includes(v),
    spaceDualUseRestrictions: v => typeof v === 'boolean',
    localDirectorRequired: v => typeof v === 'boolean',
    oecdFdiIndex: v => typeof v === 'number' && v >= 0 && v <= 1,
    corporateTaxNominalPct: v => typeof v === 'number' && v >= 0 && v <= 100,
    corporateTaxEffectivePct: v => typeof v === 'number' && v >= 0 && v <= 100,
    rndIncentive: v => v && typeof v.exists === 'boolean' && typeof v.detail === 'string',
    vatLaunchAndData: v => typeof v === 'string' && v.length > 5,
    doubleTaxTreaties: v => v && ['eu', 'us', 'uk'].every(k => typeof v[k] === 'boolean'),
    spaceGrantProgrammes: v => Array.isArray(v),
    spaceVcRaised24mEur: v => typeof v === 'number' && v >= 0,
    specialisedFunds: v => Number.isInteger(v) && v >= 0,
    publicAnchorInvestor: v => typeof v === 'boolean',
    startupblinkComposite: v => typeof v === 'number',
    engineeringGraduatesAnnual: v => Number.isInteger(v) && v >= 0,
    spaceIndustryHeadcount: v => Number.isInteger(v) && v >= 0,
    seniorEngineerCostEur: v => typeof v === 'number' && v >= 0,
    clusters: v => Array.isArray(v),
    regime: v => typeof v === 'string' && v.length > 2,
    exportApprovalMonths: v => typeof v === 'number' && v >= 0,
    deemedExportProvisions: v => typeof v === 'boolean',
    secondarySanctionsRisk: v => ['low', 'medium', 'high'].includes(v),
    mtcr: v => ['member', 'adherent', 'none'].includes(v),
    wassenaar: v => ['member', 'adherent', 'none'].includes(v),
    launchSiteAccess: v => ['domestic-operational', 'domestic-developing', 'none'].includes(v),
    govProcurementProgramme: v => v && typeof v.exists === 'boolean' && typeof v.detail === 'string',
    anchorCustomerContracts: v => Array.isArray(v),
    unTreaties: v => v && ['outerSpace', 'rescue', 'liability', 'registration', 'moon'].every(k => typeof v[k] === 'boolean'),
    artemisAccords: v => typeof v === 'boolean',
    debrisMitigationRule: v => ['binding', 'guidelines', 'none'].includes(v),
};

const parseValue = (raw, field) => {
    const s = String(raw ?? '').trim();
    if (!s) return undefined;
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    if (/^[[{]/.test(s)) { try { return JSON.parse(s); } catch { return { __badJson: s }; } }
    return s;
};

const rows = [];
const malformed = [];
for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l.trim());
    const head = lines[0].split('\t');
    if (head.join(',') !== COLS.join(',')) {
        console.error(`${path.basename(f)} · header is not the 13 columns the brief asked for.`);
        console.error(`  got: ${head.join(' | ')}`);
        process.exit(1);
    }
    lines.slice(1).forEach((l, i) => {
        const c = l.split('\t');
        if (c.length !== COLS.length) { malformed.push(`${path.basename(f)} line ${i + 2} has ${c.length} columns`); return; }
        const r = Object.fromEntries(COLS.map((k, j) => [k, c[j]]));
        r._file = path.basename(f);
        r._line = i + 2;
        rows.push(r);
    });
}

console.log(`files ${files.length} · rows ${rows.length}`);
if (malformed.length) {
    console.error(`\n${malformed.length} malformed row(s) · a stray tab shifts every value left and the file still looks fine:`);
    for (const m of malformed.slice(0, 10)) console.error('   ' + m);
}

const byIso = {};
for (const r of rows) (byIso[r.iso3] ??= []).push(r);
console.log(`countries · ${Object.keys(byIso).join(' ')}`);

const byOutcome = {};
for (const r of rows) byOutcome[r.outcome] = (byOutcome[r.outcome] ?? 0) + 1;
console.log('outcomes ·', JSON.stringify(byOutcome));

/* which of these are skeletons and which are already researched */
const skel = fs.readFileSync(path.join(ROOT, 'src/lib/jurisdiction/profiles/groupSkeleton.ts'), 'utf8');
const skelIsos = new Set([...skel.matchAll(/iso3:\s*"([A-Z]{3})"/g)].map(m => m[1]));
const researched = [];
for (const f of fs.readdirSync(path.join(ROOT, 'src/lib/jurisdiction/profiles'))) {
    if (f === 'groupSkeleton.ts') continue;
    const t = fs.readFileSync(path.join(ROOT, 'src/lib/jurisdiction/profiles', f), 'utf8');
    for (const m of t.matchAll(/iso3:\s*'([A-Z]{3})'/g)) researched.push([m[1], f]);
}
const resMap = Object.fromEntries(researched);
console.log('\nwhere each country lives today ·');
for (const iso of Object.keys(byIso)) {
    const where = skelIsos.has(iso) ? 'skeleton, needs promoting'
        : resMap[iso] ? `already researched in ${resMap[iso]}, needs merging`
            : 'NOT IN THE DATASET AT ALL';
    console.log(`  ${iso} · ${String(byIso[iso].length).padStart(2)} rows · ${where}`);
}

/* shape check on everything claiming a value */
console.log('\nshape check on rows with outcome "found" ·');
const bad = [];
let ok = 0;
for (const r of rows.filter(x => x.outcome === 'found')) {
    const v = parseValue(r.value, r.field);
    const test = SHAPE[r.field];
    if (v === undefined) bad.push({ r, why: 'outcome is found but the value column is empty' });
    else if (v && v.__badJson) bad.push({ r, why: 'value looks like JSON and does not parse' });
    else if (!test) bad.push({ r, why: `no shape rule for ${r.field} · is it a real field?` });
    else if (!test(v)) bad.push({ r, why: 'does not fit the declared type' });
    else ok++;
}
console.log(`  fit the schema · ${ok}`);
console.log(`  do NOT fit     · ${bad.length}`);
for (const b of bad) {
    console.log(`    ${b.r.iso3} ${b.r.dim}.${b.r.field}`);
    console.log(`        ${b.why}`);
    console.log(`        value: ${String(b.r.value).slice(0, 96)}`);
}

const OUT = path.join(HERE, 'data', 'jurisdiction_tsv_parsed_2026-08-26.json');
fs.writeFileSync(OUT, JSON.stringify({ rows, malformed, shapeFailures: bad.map(b => ({ ...b.r, why: b.why })) }, null, 1));
console.log(`\nwritten · ${OUT}`);
