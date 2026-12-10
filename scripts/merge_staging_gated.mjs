#!/usr/bin/env node
/**
 * Gated staging → curated merge.
 *
 * This is the gated companion to `scripts/merge_staging_groundstations.js`.
 * That earlier script consolidated ALL of A1/A2/B1/B2 into
 * `groundStations.curated.json` (277 stations) BEFORE the Phase-S2 spot-check
 * gate existed — it merged high, medium, low and tier-5 Wikipedia-fallback
 * rows indiscriminately.
 *
 * The rule for this merge is high confidence only:
 * only NEW, high-confidence, fully-provenanced rows merge; everything that is
 * already present, weak, name-only, or belongs to another data layer stays
 * out and is documented as an honest empty.
 *
 * This script is therefore deliberately conservative and ADDITIVE-ONLY. It:
 *   1. loads the existing curated set (the prior partial merge) as the
 *      baseline that already ships;
 *   2. loads the Tier-1 inline roster names from `src/lib/groundStations.ts`;
 *   3. walks A1/A2/B1/B2 staging rows and, for each, decides:
 *        · already in curated (by name-key OR ~5 km + operator proximity) → skip
 *        · already in the inline Tier-1 roster → skip
 *        · duplicate within this run → skip
 *        · NEW and confidence:"high" + source.tier:1 → MERGE candidate
 *        · NEW but medium/low/tier-5 → DEFER (honest-empty, logged)
 *   4. writes ONLY genuinely-new high/tier-1 rows into curated.json,
 *      preserving every existing row. It never deletes and never relaxes the
 *      gate to inflate coverage.
 *
 * ITU earth-station rows (C1, lat/lng intentionally null) are NOT consumed —
 * they must never become map pins. UNOOSA registry rows (C1) and spaceports
 * (A3) belong to other layers and are not stations. C2 is a reconciliation
 * working set. All four are out of scope for this merge by design.
 *
 * Run · node scripts/merge_staging_gated.mjs        (report only, --dry by default)
 *       node scripts/merge_staging_gated.mjs --write (write new rows if any)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DB = path.join(ROOT, 'src', 'lib', 'database');
const STAGING = path.join(DB, '_staging');
const CURATED = path.join(DB, 'groundStations.curated.json');
const RESOLVER = path.join(ROOT, 'src', 'lib', 'groundStations.ts');

const WRITE = process.argv.includes('--write');
const GROUPS = ['A1', 'A2', 'B1', 'B2'];

function norm(s) {
    return String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function haversineKm(aLat, aLng, bLat, bLng) {
    if ([aLat, aLng, bLat, bLng].some((x) => typeof x !== 'number')) return Infinity;
    const R = 6371;
    const t = (x) => (x * Math.PI) / 180;
    const dLat = t(bLat - aLat);
    const dLng = t(bLng - aLng);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(t(aLat)) * Math.cos(t(bLat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

/* Existing curated baseline (the prior partial merge that already ships). */
const curated = JSON.parse(fs.readFileSync(CURATED, 'utf8'));
const curatedByIso = {};
for (const [iso, list] of Object.entries(curated.stations)) {
    curatedByIso[iso] = list.map((s) => ({
        name: norm(s.name),
        op: norm(s.operator),
        lat: s.lat,
        lng: s.lng,
    }));
}

/* Tier-1 inline roster names (parsed from the resolver). */
const ts = fs.readFileSync(RESOLVER, 'utf8');
const seg = ts.slice(
    ts.indexOf('export const GROUND_STATIONS'),
    ts.indexOf('/* ── Fallback'),
);
const inline = new Set();
const isoRe = /^\s{4}([A-Z]{3}):\s*\[/gm;
const isoPos = [];
let m;
while ((m = isoRe.exec(seg))) isoPos.push([m[1], m.index]);
for (let i = 0; i < isoPos.length; i++) {
    const [iso, start] = isoPos[i];
    const end = i + 1 < isoPos.length ? isoPos[i + 1][1] : seg.length;
    const block = seg.slice(start, end);
    for (const nm of block.matchAll(/name:\s*["']([^"']+)["']/g)) {
        inline.add(iso + ':' + norm(nm[1]));
    }
}

function alreadyPresent(iso, r) {
    const nm = norm(r.name);
    if (inline.has(iso + ':' + nm)) return 'inline-tier1';
    const list = curatedByIso[iso] || [];
    if (list.some((s) => s.name === nm)) return 'curated-name';
    const opn = norm(r.operator);
    if (
        list.some(
            (s) =>
                haversineKm(r.lat, r.lng, s.lat, s.lng) <= 5 &&
                (s.op.includes(opn) || (opn && opn.includes(s.op))),
        )
    ) {
        return 'curated-proximity';
    }
    return null;
}

const seenThisRun = new Set();
const summary = {};
const newRows = {}; // iso -> [GroundStation]

for (const g of GROUPS) {
    const dir = path.join(STAGING, g);
    const s = { parked: 0, present: 0, dupRun: 0, mergedNew: 0, deferredWeak: 0, deferredNew: [] };
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
        const arr = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (!Array.isArray(arr)) continue;
        for (const r of arr) {
            if (!r.name || !r.iso3) continue;
            s.parked++;
            const iso = String(r.iso3).toUpperCase();
            if (alreadyPresent(iso, r)) { s.present++; continue; }
            const key = iso + ':' + norm(r.name);
            if (seenThisRun.has(key)) { s.dupRun++; continue; }
            seenThisRun.add(key);
            const tier = r.source && r.source.tier;
            if (r.confidence === 'high' && tier === 1) {
                s.mergedNew++;
                const proj = {
                    name: String(r.name).trim(),
                    operator: String(r.operator || 'Operator not published').trim(),
                    location: String(r.location || r.site || r.city || iso).trim(),
                    source: { label: r.source.label, url: r.source.url || '' },
                    dataDate: (r.source.fetched_at || '').slice(0, 10) || undefined,
                    confidence: 'high',
                };
                if (typeof r.lat === 'number') proj.lat = r.lat;
                if (typeof r.lng === 'number') proj.lng = r.lng;
                if (Array.isArray(r.bands) && r.bands.length) proj.bands = r.bands.join(' · ');
                else if (typeof r.bands === 'string') proj.bands = r.bands;
                (newRows[iso] = newRows[iso] || []).push(proj);
            } else {
                s.deferredWeak++;
                s.deferredNew.push(`${iso} · ${r.name} [${r.confidence},t${tier}]`);
            }
        }
    }
    summary[g] = s;
}

const totalNew = Object.values(newRows).reduce((a, l) => a + l.length, 0);

console.log('Gated merge · A1/A2/B1/B2 (stations only)\n');
for (const g of GROUPS) {
    const s = summary[g];
    console.log(
        `${g}: parked=${s.parked} already-present=${s.present} dup-in-run=${s.dupRun} ` +
        `NEW-merged(high/t1)=${s.mergedNew} NEW-deferred(weak)=${s.deferredWeak}`,
    );
    for (const d of s.deferredNew) console.log(`    defer · ${d}`);
}
console.log(`\nTotal NEW high/tier-1 rows to merge: ${totalNew}`);

if (totalNew === 0) {
    console.log('Nothing new passes the gate · every station row is already in the curated set.');
    console.log('Curated file left untouched (additive merge, no deletions).');
    process.exit(0);
}

if (!WRITE) {
    console.log('\n(dry run · re-run with --write to merge the rows above)');
    process.exit(0);
}

for (const [iso, rows] of Object.entries(newRows)) {
    const list = (curated.stations[iso] = curated.stations[iso] || []);
    for (const r of rows) list.push(r);
    list.sort((a, b) => a.operator.localeCompare(b.operator) || a.name.localeCompare(b.name));
}
const total = Object.values(curated.stations).reduce((a, l) => a + l.length, 0);
curated.meta.generatedAt = new Date().toISOString();
curated.meta.stations = total;
curated.meta.countries = Object.keys(curated.stations).length;
curated.meta.gate = 'high-confidence/tier-1 only · additive';
fs.writeFileSync(CURATED, JSON.stringify(curated, null, 2));
console.log(`\nWrote ${CURATED} · ${total} stations across ${curated.meta.countries} countries`);
