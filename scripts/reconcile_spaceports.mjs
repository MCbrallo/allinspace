#!/usr/bin/env node
/**
 * Spaceport ↔ launch-site reconciliation.
 *
 * spaceports.wikidata.json (Wikidata, CC0) and the dump's per-country
 * `launch_centres` are two independent rosters of the same real-world
 * facilities. The audit flagged that they were never reconciled: the
 * spaceport→country join carried one record with a historical Wikidata
 * country code (`SUN`, Soviet Union, Q15180) that resolves to NO modern
 * ISO-3 in countryRegistry, so Sary Shagan — physically in Kazakhstan,
 * per its own Wikidata description — fell out of every per-country join.
 *
 * This script does the SAFE in-repo reconciliation only:
 *   1. Normalises non-spine historical country codes to the modern ISO-3
 *      the facility physically sits in, ONLY where unambiguous. The
 *      original Wikidata code is preserved in `countryWikidata` so no
 *      provenance is lost. (Today: SUN→KAZ for Sary Shagan.)
 *   2. Prints the spaceport↔dump launch_centre coverage diff so the two
 *      rosters can be read side by side.
 *
 * It does NOT delete real records (COD/CUW/PER are genuine if minor sites
 * the dump simply has not catalogued — honest dump gaps, not defects), and
 * it does NOT pull the unmerged `_staging/A3` curated spaceports (Baikonur,
 * Kourou …): that merge is a separate, owner-gated ingest. Idempotent.
 *
 * Run: node scripts/reconcile_spaceports.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const db = join(root, 'src', 'lib', 'database');
const SP = join(db, 'spaceports.wikidata.json');

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));

const sp = readJson(SP);
const dump = readJson(join(db, 'audited_dump.json'));

/* Historical / non-spine Wikidata country code → modern ISO-3, applied
 * per record id where the physical location is unambiguous. Keyed by
 * spaceport id so we never blanket-rewrite a code that is correct on
 * another record. */
const COUNTRY_FIX = {
    // Sary Shagan: Wikidata country = SUN (Soviet Union); the site sits in
    // Kazakhstan (its own description) and Kazakhstan already holds the
    // Baikonur spaceport records → KAZ.
    'sary-shagan': { from: 'SUN', to: 'KAZ' },
};

let normalised = 0;
for (const [id, fix] of Object.entries(COUNTRY_FIX)) {
    const rec = sp[id];
    if (rec && rec.country === fix.from) {
        rec.countryWikidata = fix.from; // preserve original provenance
        rec.country = fix.to;
        normalised++;
    }
}

writeFileSync(SP, JSON.stringify(sp));

/* ── Reconciliation report ─────────────────────────────────────────── */
const spByCountry = new Set(Object.values(sp).map((r) => r.country).filter(Boolean));
const dumpByCountry = new Set();
for (const iso of Object.keys(dump)) {
    const lc = (dump[iso].launch_centres && dump[iso].launch_centres.centres) || [];
    if (lc.length) dumpByCountry.add(iso);
}
const union = new Set([...spByCountry, ...dumpByCountry]);
const inDumpOnly = [...dumpByCountry].filter((c) => !spByCountry.has(c)).sort();
const inSpOnly = [...spByCountry].filter((c) => !dumpByCountry.has(c)).sort();

console.log('Spaceport reconciliation');
console.log(`  spaceport records              · ${Object.keys(sp).length}`);
console.log(`  country codes normalised       · ${normalised}  (${Object.keys(COUNTRY_FIX).join(', ')})`);
console.log(`  spaceport launch-site countries· ${spByCountry.size}`);
console.log(`  dump launch_centre countries   · ${dumpByCountry.size}`);
console.log(`  authoritative union            · ${union.size}`);
console.log(`  dump-only (no WD spaceport)     · ${inDumpOnly.join(', ')}`);
console.log(`  WD-only (no dump launch_centre) · ${inSpOnly.join(', ')}`);
