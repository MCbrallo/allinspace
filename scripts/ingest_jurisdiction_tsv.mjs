#!/usr/bin/env node
/**
 * Write the nine-country TSV batch into the dataset.
 *
 * 387 researched rows, on the format the research
 * brief asked for. 148 carry a value, 163 are an argued absence, 76 are
 * a structural not-applicable.
 *
 * ── TWO DIFFERENT OPERATIONS ─────────────────────────────────────────
 *
 * Seven of the nine are skeleton-tier today: SVK SVN HRV LVA ISL CYP MLT.
 * A skeleton fills four cells and gaps the rest, so these are PROMOTIONS
 * into a new researched group, and the four cells the skeleton already
 * holds must be carried across rather than rebuilt. The treaty status,
 * the OECD FDI index and the corporate tax rate each came from a
 * canonical source with its own date, and the TSV does not cover them;
 * dropping them to re-derive would lose sourced data for nothing.
 *
 * Lithuania and Estonia are already researched, in groupI.ts. Those are
 * MERGES, and the rule there is narrow: a cell that is currently a gap
 * may be filled, and a cell that already holds a researched value is
 * left alone. Overwriting somebody's sourced cell with a newer one of
 * unknown relative quality is not an ingest, it is an opinion.
 *
 * ── WHAT IS NOT WRITTEN ──────────────────────────────────────────────
 *
 * A row whose value does not fit the type the schema declares is written
 * as a gap carrying what the source said. Eleven were reconciled first
 * by scripts/normalise_jurisdiction_tsv.mjs, and every one of those
 * conversions is recorded there, including three that are judgements
 * rather than renames.
 *
 * Run · node scripts/ingest_jurisdiction_tsv.mjs [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';

const APPLY = process.argv.includes('--apply');
const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const ROOT = path.join(HERE, '..');
const PROF = path.join(ROOT, 'src', 'lib', 'jurisdiction', 'profiles');
const DATA = path.join(HERE, 'data', 'jurisdiction_tsv_normalised_2026-08-26.json');

const { rows } = JSON.parse(fs.readFileSync(DATA, 'utf8'));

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
    debrisMitigationRule: v => ['binding', 'guidelines', 'none'].includes(v),
};

/* ── the skeleton entries we must not lose ───────────────────────── */
const skelSrc = fs.readFileSync(path.join(PROF, 'groupSkeleton.ts'), 'utf8');
function skeletonEntry(iso) {
    const at = skelSrc.indexOf(`iso3: "${iso}"`);
    if (at < 0) return null;
    const open = skelSrc.lastIndexOf('{', at);
    let depth = 0, end = open;
    for (let i = open; i < skelSrc.length; i++) {
        if (skelSrc[i] === '{') depth++;
        else if (skelSrc[i] === '}') { depth--; if (!depth) { end = i + 1; break; } }
    }
    return { text: skelSrc.slice(open, end), start: open, end };
}
const grab = (t, key) => {
    const m = t.match(new RegExp(`${key}:\\s*(\\{[^}]*\\}|"[^"]*"|[\\d.]+|true|false)`));
    return m ? m[1] : null;
};
const grabSource = (t, key) => {
    const m = t.match(new RegExp(`${key}:\\s*(\\{\\s*label:[\\s\\S]*?\\})`));
    return m ? m[1] : null;
};

const q = s => JSON.stringify(String(s ?? ''));
const src = r => `{ label: ${q(String(r.sourceLabel).slice(0, 200))}, url: ${q(r.sourceUrl)} }`;
const dateOf = r => {
    const m = String(r.dataDate ?? '').match(/\d{4}(-\d{2})?/);
    return m ? m[0] : '2026';
};
const conf = r => (['high', 'medium', 'low'].includes(r.confidence) ? r.confidence : 'medium');
const noteOf = r => {
    const bits = [String(r.note ?? '').trim()];
    if (r.quotedText && String(r.quotedText).trim()) bits.push(`Quoted: "${String(r.quotedText).trim().slice(0, 300)}"`);
    if (r.unit && String(r.unit).trim()) bits.push(`Unit: ${r.unit}.`);
    return bits.filter(Boolean).join(' ').slice(0, 1200);
};

let shapeFails = 0;
function cellFor(r) {
    if (r.outcome === 'not_applicable') return `notApplicable(${q(noteOf(r) || 'Structurally does not exist for this jurisdiction.')})`;
    if (r.outcome === 'no_published_source') return `gap(${q(noteOf(r) || 'No published source found.')})`;
    const v = r._value;
    const test = SHAPE[r.field];
    if (v === undefined || !test || !test(v)) {
        shapeFails++;
        return `gap(${q(`Researched and not published, because the answer does not fit this field's declared type. `
            + `What the source gives: ${String(r.value).slice(0, 300)} `
            + `Source: ${r.sourceLabel} ${r.sourceUrl}. ${noteOf(r)}`.slice(0, 1200))})`;
    }
    return `cell(${JSON.stringify(v)}, ${q(conf(r))}, ${q(dateOf(r))}, ${src(r)}, ${q(noteOf(r))})`;
}

const DIMS = {
    licensing: ['hasNationalLaw', 'lawYear', 'regulator', 'licenceTimelineMonths', 'licenceFees', 'constellationAuthRequired', 'recentComparableLicences', 'applicableFrameworks'],
    spectrum: ['spectrumRegulator', 'parallelFiling', 'ituCoordinationMonths', 'processingRoundsBlock', 'foreignSatMarketAccess'],
    liability: ['operatorLiability', 'insuranceRegime', 'fixedMinimumEur', 'stateCapAbove', 'coveredOperatorExamples'],
    ownership: ['fullForeignOwnership', 'spaceDualUseRestrictions', 'localDirectorRequired', 'oecdFdiIndex'],
    tax: ['corporateTaxNominalPct', 'corporateTaxEffectivePct', 'rndIncentive', 'vatLaunchAndData', 'doubleTaxTreaties', 'spaceGrantProgrammes'],
    capital: ['spaceVcRaised24mEur', 'specialisedFunds', 'publicAnchorInvestor', 'startupblinkComposite'],
    talent: ['engineeringGraduatesAnnual', 'spaceIndustryHeadcount', 'seniorEngineerCostEur', 'clusters'],
    exportControl: ['regime', 'exportApprovalMonths', 'deemedExportProvisions', 'secondarySanctionsRisk', 'mtcr', 'wassenaar'],
    launchAccess: ['launchSiteAccess', 'govProcurementProgramme', 'anchorCustomerContracts'],
    governance: ['unTreaties', 'artemisAccords', 'debrisMitigationRule'],
};

const NAMES = { SVK: 'Slovakia', SVN: 'Slovenia', HRV: 'Croatia', LVA: 'Latvia', ISL: 'Iceland', CYP: 'Cyprus', MLT: 'Malta' };
const PROMOTE = Object.keys(NAMES);
const MERGE = ['LTU', 'EST'];

const byIso = {};
for (const r of rows) ((byIso[r.iso3] ??= {})[`${r.dim}.${r.field}`] = r);

/* ── build the new researched group ──────────────────────────────── */
const blocks = [];
for (const iso of PROMOTE) {
    const skel = skeletonEntry(iso);
    if (!skel) { console.error(`${iso} is not in groupSkeleton.ts; refusing to guess its treaty and tax cells.`); process.exit(1); }
    const treaties = grab(skel.text, 'treaties');
    const treatySource = grabSource(skel.text, 'treatySource');
    const treatyDate = grab(skel.text, 'treatyDate');
    const fdiIndex = grab(skel.text, 'fdiIndex');
    const fdiSource = grabSource(skel.text, 'fdiSource');
    const fdiDate = grab(skel.text, 'fdiDate');
    const taxPct = grab(skel.text, 'taxPct');
    const taxSource = grabSource(skel.text, 'taxSource');
    const taxDate = grab(skel.text, 'taxDate');
    const artemis = grab(skel.text, 'artemis');
    const artemisSource = grabSource(skel.text, 'artemisSource');
    const artemisDate = grab(skel.text, 'artemisDate');
    if (!treaties || !treatySource) { console.error(`${iso}: could not read the skeleton's treaty cell; refusing to drop sourced data.`); process.exit(1); }

    const CARRIED = {
        unTreaties: `cell(${treaties}, 'high', ${treatyDate ?? "'2026'"}, ${treatySource}, "Ratification or accession of the five UN outer-space treaties per UNOOSA. Carried across from the skeleton-tier record when this profile was promoted on 2026-08-26.")`,
        artemisAccords: artemis && artemisSource
            ? `cell(${artemis}, 'high', ${artemisDate ?? treatyDate ?? "'2026'"}, ${artemisSource}, "Carried across from the skeleton-tier record on promotion, 2026-08-26.")`
            : `gap("Artemis Accords signatory status was not established at skeleton tier and the 2026-08-26 research batch did not cover it.")`,
        oecdFdiIndex: fdiIndex && fdiSource
            ? `cell(${fdiIndex}, 'high', ${fdiDate ?? treatyDate ?? "'2026'"}, ${fdiSource}, "OECD FDI Regulatory Restrictiveness Index, 0 open to 1 closed. Carried across from the skeleton-tier record on promotion, 2026-08-26.")`
            : `gap("The OECD FDI Restrictiveness Index does not cover this country.")`,
        corporateTaxNominalPct: taxPct && taxSource
            ? `cell(${taxPct}, 'medium', ${taxDate ?? treatyDate ?? "'2026'"}, ${taxSource}, "Statutory headline corporate income tax rate. Carried across from the skeleton-tier record on promotion, 2026-08-26.")`
            : `gap("No officially sourced corporate tax rate was established at skeleton tier.")`,
        corporateTaxEffectivePct: taxPct && taxSource
            ? `cell(${taxPct}, 'medium', ${taxDate ?? treatyDate ?? "'2026'"}, ${taxSource}, "Statutory headline rate used as a documented proxy; the effective rate is not separately modelled. Carried across on promotion, 2026-08-26.")`
            : `gap("No officially sourced corporate tax rate was established at skeleton tier.")`,
    };

    const dims = [];
    for (const [dim, fields] of Object.entries(DIMS)) {
        const lines = [];
        for (const f of fields) {
            if (CARRIED[f]) { lines.push(`            ${f}: ${CARRIED[f]},`); continue; }
            const r = byIso[iso]?.[`${dim}.${f}`];
            if (!r) { lines.push(`            ${f}: gap("Not covered by the 2026-08-26 research batch."),`); continue; }
            lines.push(`            ${f}: ${cellFor(r)},`);
        }
        dims.push(`        ${dim}: {\n${lines.join('\n')}\n        },`);
    }
    blocks.push(`    {\n        iso3: '${iso}', name: '${NAMES[iso]}', revision: '2026-08-tsv',\n${dims.join('\n')}\n    },`);
}

const header = `import { cell, gap, notApplicable, type JurisdictionProfile } from '../schema';

/**
 * Group N: Slovakia, Slovenia, Croatia, Latvia, Iceland, Cyprus, Malta.
 * Researched 2026-08-26, promoted from skeleton tier.
 *
 * Each of these seven held a skeleton profile: four cells from canonical
 * sources and every venture-specific dimension an explicit gap. The
 * research batch of 2026-08-26 filled the rest, so they move up to the
 * researched tier.
 *
 * The four skeleton cells are CARRIED ACROSS rather than rebuilt. The UN
 * treaty status, the OECD FDI index and the corporate tax rate each came
 * from a canonical source with its own date, the batch does not cover
 * them, and re-deriving them would have lost sourced data for nothing.
 *
 * Rows whose value did not fit the type this schema declares are written
 * as gaps carrying what the source said, rather than coerced. The
 * vocabulary reconciliation that preceded this is recorded in
 * scripts/normalise_jurisdiction_tsv.mjs, including three conversions
 * that are judgements rather than renames.
 */
export const GROUP_N: JurisdictionProfile[] = [
`;

const out = header + blocks.join('\n') + '\n];\n';

/* ── the merge into groupI ───────────────────────────────────────── */
let merged = 0, skippedHasValue = 0;
let groupI = fs.readFileSync(path.join(PROF, 'groupI.ts'), 'utf8');
for (const iso of MERGE) {
    const start = groupI.indexOf(`iso3: '${iso}'`);
    if (start < 0) { console.error(`${iso} not found in groupI.ts`); continue; }
    const nxt = groupI.indexOf(`iso3: '`, start + 10);
    const end = nxt < 0 ? groupI.length : nxt;
    let block = groupI.slice(start, end);
    for (const [key, r] of Object.entries(byIso[iso] ?? {})) {
        const field = key.split('.')[1];
        const re = new RegExp(`${field}:\\s*gap\\((?:'(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*"|\\s|\\+)*\\)`);
        if (!re.test(block)) { skippedHasValue++; continue; }
        block = block.replace(re, `${field}: ${cellFor(r)}`);
        merged++;
    }
    groupI = groupI.slice(0, start) + block + groupI.slice(end);
}

console.log(`jurisdiction TSV ingest · ${APPLY ? 'APPLYING' : 'DRY RUN, pass --apply'}`);
console.log(`  promoted from skeleton to researched · ${PROMOTE.length} countries`);
console.log(`  merged into existing researched files · ${merged} cells filled`);
console.log(`  left alone because they already hold a value · ${skippedHasValue}`);
console.log(`  rows written as a gap because the shape did not fit · ${shapeFails}`);

if (!APPLY) { console.log('\nNothing written.'); process.exit(0); }

fs.writeFileSync(path.join(PROF, 'groupN.ts'), out);
fs.writeFileSync(path.join(PROF, 'groupI.ts'), groupI);

/* remove the seven from the skeleton, back to front so offsets hold */
let skel = skelSrc;
const spans = PROMOTE.map(iso => skeletonEntry(iso)).filter(Boolean).sort((a, b) => b.start - a.start);
for (const s of spans) {
    let e = s.end;
    while (e < skel.length && /[,\s]/.test(skel[e])) e++;
    skel = skel.slice(0, s.start) + skel.slice(e);
}
fs.writeFileSync(path.join(PROF, 'groupSkeleton.ts'), skel);

/* register the new group */
const idxPath = path.join(ROOT, 'src', 'lib', 'jurisdiction', 'index.ts');
let idx = fs.readFileSync(idxPath, 'utf8');
if (!idx.includes('groupN')) {
    idx = idx.replace(`import { GROUP_SKELETON }`, `import { GROUP_N } from './profiles/groupN';\nimport { GROUP_SKELETON }`);
    idx = idx.replace(`     ...GROUP_M];`, `     ...GROUP_M, ...GROUP_N];`);
    fs.writeFileSync(idxPath, idx);
}
console.log('\nWritten · groupN.ts, groupI.ts, groupSkeleton.ts, index.ts');
