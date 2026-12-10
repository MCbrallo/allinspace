#!/usr/bin/env node
/**
 * Reconcile the TSV vocabulary with the schema's.
 *
 * 137 of the 148 researched values fit the type the schema declares. The
 * other 11 are not bad research: they are the same fact said in a
 * different vocabulary, mostly because three batches were written by
 * three runs that each chose their own key names.
 *
 * Every conversion below changes what a researcher wrote, so every one
 * of them is named here, with what it was and why the mapping is
 * faithful. Two are NOT mechanical and are called out as judgements.
 *
 * Run · node scripts/normalise_jurisdiction_tsv.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const IN = path.join(HERE, 'data', 'jurisdiction_tsv_parsed_2026-08-26.json');
const OUT = path.join(HERE, 'data', 'jurisdiction_tsv_normalised_2026-08-26.json');
const D = JSON.parse(fs.readFileSync(IN, 'utf8'));

const log = [];
const note = (r, what) => log.push(`${r.iso3} ${r.dim}.${r.field} · ${what}`);

/* ── the conversions ─────────────────────────────────────────────── */
const CONVERT = {
    /* Batch 2 and 3 wrote the treaty flags as euComparator / unitedKingdom /
     * unitedStates. The schema calls them eu / us / uk and means the same
     * three things. A pure rename. */
    doubleTaxTreaties: (v, r) => {
        if (v && 'euComparator' in v) {
            note(r, 'renamed euComparator/unitedKingdom/unitedStates to eu/us/uk');
            return { eu: !!v.euComparator, us: !!v.unitedStates, uk: !!v.unitedKingdom };
        }
        return v;
    },

    /* The schema stores an incentive as { exists, detail }. Three batches
     * returned the RATES instead, which is more information than the field
     * holds, so the rates move into detail rather than being dropped. */
    rndIncentive: (v, r) => {
        if (v && typeof v.exists === 'boolean') return v;
        if (v === 'none') {
            note(r, 'the string "none" became { exists: false } with the finding kept in detail');
            return { exists: false, detail: 'No expenditure-based R&D tax incentive was available in the cited year.' };
        }
        if (v && typeof v === 'object') {
            const bits = Object.entries(v).map(([k, x]) => `${k}: ${x}`).join('; ');
            note(r, `rates object moved into detail · ${bits}`);
            return { exists: true, detail: bits };
        }
        return v;
    },

    /* "non_member" is the schema's "none". A rename. */
    wassenaar: (v, r) => {
        if (v === 'non_member') { note(r, '"non_member" became "none"'); return 'none'; }
        if (v === 'applicant') {
            /* JUDGEMENT, not a rename. The schema has member / adherent /
             * none and no applicant. Cyprus has applied and is not a
             * participant, so "none" is the true answer to the question the
             * field asks; the applicant status would be lost, so it is
             * pushed into the note by the caller. */
            note(r, 'JUDGEMENT · "applicant" is not in the schema vocabulary; recorded as "none" because Cyprus is not a participating state, with the application kept in the note');
            return 'none';
        }
        return v;
    },

    /* "binding-law" is the schema's "binding". */
    debrisMitigationRule: (v, r) => {
        if (v === 'binding-law') { note(r, '"binding-law" became "binding"'); return 'binding'; }
        return v;
    },

    /* The schema's four regimes are fixed-minimum, formula-per-mission,
     * discretionary and none. Cyprus mandates insurance and sets its terms
     * inside each individual authorisation, which is what "discretionary"
     * means here: set case by case with no fixed amount or formula. */
    insuranceRegime: (v, r) => {
        if (v === 'mandatory-individualized') {
            note(r, 'JUDGEMENT · "mandatory-individualized" mapped to "discretionary", the schema term for insurance set case by case with no fixed amount or formula');
            return 'discretionary';
        }
        return v;
    },

    /* A bare number where NumRange wants three. Cyprus publishes a single
     * statutory ceiling of three months and no observed distribution, which
     * is exactly the case Slovenia's researcher handled by putting the one
     * published figure in all three slots and saying so. */
    licenceTimelineMonths: (v, r) => {
        if (typeof v === 'number') {
            note(r, `JUDGEMENT · a single published ceiling of ${v} months put in median, min and max, as Slovenia's researcher did for the same shape of source`);
            return { median: v, min: v, max: v };
        }
        return v;
    },
};

const parseValue = raw => {
    const s = String(raw ?? '').trim();
    if (!s) return undefined;
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    if (/^[[{]/.test(s)) { try { return JSON.parse(s); } catch { return undefined; } }
    return s;
};

let converted = 0;
for (const r of D.rows) {
    if (r.outcome !== 'found') continue;
    const v = parseValue(r.value);
    const fn = CONVERT[r.field];
    if (!fn) { r._value = v; continue; }
    const before = JSON.stringify(v);
    const next = fn(v, r);
    r._value = next;
    if (JSON.stringify(next) !== before) converted++;
}

console.log(`rows ${D.rows.length} · values converted ${converted}`);
console.log('\nevery change, one line each ·');
for (const l of log) console.log('  ' + l);

fs.writeFileSync(OUT, JSON.stringify({ rows: D.rows, conversions: log }, null, 1));
console.log(`\nwritten · ${OUT}`);
