#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * GCAT ingest  foundation.
 *
 * Downloads Jonathan McDowell's General Catalog of Artificial Space
 * Objects (the gold-standard public satellite registry, updated
 * weekly) and projects it to a lean JSON keyed by NORAD catalog
 * number. Output is consumed at runtime by `satelliteFor(noradId)` to
 * enrich CelesTrak SATCAT records with operator, manufacturer, mass
 * and end-of-life date for the long tail of ~18k active objects we
 * do not curate individually.
 *
 * Source · https://planet4589.org/space/gcat/tsv/cat/satcat.tsv
 * (CC-BY 4.0 attribution license · cite Jonathan McDowell, JSR)
 *
 * Run · `npm run ingest:gcat`
 * Output · src/lib/database/satellites.gcat.json (gitignored, regenerate
 * with this script; commit triggers when the schema changes only)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const GCAT_URL = 'https://planet4589.org/space/gcat/tsv/cat/satcat.tsv';
const OUT_PATH = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'satellites.gcat.json');

/* ── Step 1 · download ──────────────────────────────────────────── */

function download(url) {
    return new Promise((resolve, reject) => {
        process.stdout.write(`Fetching ${url} ...`);
        const t0 = Date.now();
        https.get(url, res => {
            if (res.statusCode !== 200) {
                reject(new Error(`HTTP ${res.statusCode}`));
                return;
            }
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const buf = Buffer.concat(chunks);
                process.stdout.write(` ${(buf.length / 1024 / 1024).toFixed(1)} MB in ${Date.now() - t0} ms\n`);
                resolve(buf.toString('utf8'));
            });
            res.on('error', reject);
        }).on('error', reject);
    });
}

/* ── Step 2 · parse GCAT TSV ────────────────────────────────────── */

/**
 * GCAT uses tab-separated columns with padded whitespace inside each
 * cell. We split on tabs, trim every cell, and map by column name from
 * the first header row.
 */
function parseGcat(tsv) {
    const lines = tsv.split('\n');
    let header = null;
    const rows = [];
    for (const raw of lines) {
        if (!raw || raw.startsWith('# Updated')) continue;
        const line = raw.startsWith('#') ? raw.slice(1) : raw;
        const cells = line.split('\t').map(c => c.trim());
        if (!header) {
            header = cells;
            continue;
        }
        if (cells.length < 5) continue;
        const row = {};
        for (let i = 0; i < header.length; i++) row[header[i]] = cells[i] || '';
        rows.push(row);
    }
    return rows;
}

/* ── Step 3 · normalise dates ────────────────────────────────────
 *
 * GCAT uses "1957 Oct  4" or "1957 Oct  4 1933" (date + UTC time) or
 * just "-" when unknown. We project to YYYY-MM-DD when possible,
 * undefined otherwise. Time is dropped · the dossier only displays
 * the date.
 */
const MONTHS = {
    Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
    Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};
function normaliseDate(s) {
    if (!s || s === '-' || s === '?') return undefined;
    const m = s.match(/^(\d{4})\s+([A-Za-z]+)\s+(\d{1,2})/);
    if (!m) return undefined;
    const month = MONTHS[m[2]];
    if (!month) return undefined;
    return `${m[1]}-${month}-${String(m[3]).padStart(2, '0')}`;
}

/* ── Step 4 · map GCAT status code → our SatelliteStatus enum ─── */

const STATUS_MAP = {
    'O':   'operational',
    'OX':  'extended',
    'E':   'non-operational',
    'EX':  'non-operational',
    'D':   'decayed',
    'AO':  'operational',     // attached operational
    'AR':  'non-operational', // attached retired
    'AT':  'operational',     // attached test
    'C':   'non-operational', // captured (returned to Earth)
    'R':   'non-operational', // re-entered
    'L':   'non-operational', // lost
    'X':   'non-operational', // failure / unsuccessful
    'XX':  'non-operational',
    '?':   'unknown',
    '':    'unknown',
};

/* ── Step 5 · project + key (NORAD primary, JCAT fallback) ────────
 *
 * Bug history · this script previously keyed by Satcat (NORAD) alone
 * and DROPPED ~2173 payload records on every run:
 *  · records with `Satcat = '-'` (NNA "No Nominal Assignment", NSO
 *    "Non-Standard Orbit" sub-payloads, hosted instruments) were
 *    rejected entirely at the `if (!norad || norad === '-')` guard.
 *  · records that legitimately share a NORAD with a parent (deployment
 *    frames, sub-satellites) were silently overwritten by the
 *    last-writer in the `byNorad` map.
 *
 * Fix · use GCAT's own catalog identifier `Jcat` (always unique,
 * always present in the TSV) as the storage key whenever the row
 * does not carry a usable NORAD. Records that DO have a NORAD keep
 * the old key shape so the `satelliteFor(noradId)` consumer keeps
 * working unchanged. The output now contains both classes:
 *
 *   { "25544":     {...},   ← NORAD-keyed (CelesTrak-compatible)
 *     "JCAT:S00123": {...} } ← JCAT-keyed (rescued NNA/NSO records)
 *
 * Iterating `Object.values()` gives the full catalogue (no losses);
 * the NORAD lookup path is unchanged for callers using CelesTrak ids.
 */

function project(row) {
    // Skip rocket bodies, debris, fragments, components · payloads only.
    // GCAT Type codes: P=payload, R=rocket, D=debris, F=fragment, C=component.
    const type = String(row.Type || '').trim();
    if (!type.startsWith('P')) return null;

    const noradRaw = String(row.Satcat || '').trim();
    const jcat = String(row.Jcat || '').trim();
    // A "real" NORAD is non-empty, non-dash, and made up of digits
    // (after stripping leading zeros). Everything else falls through
    // to the JCAT path.
    const noradStripped = noradRaw.replace(/^0+/, '');
    const isRealNorad = noradStripped && noradStripped !== '-' && /^\d+$/.test(noradStripped);

    let key;
    let norad;
    if (isRealNorad) {
        key = noradStripped;
        norad = noradStripped;
    } else if (jcat && jcat !== '-') {
        key = `JCAT:${jcat}`;
        norad = undefined;
    } else {
        return null; // neither NORAD nor JCAT · cannot index
    }

    const massNum = parseFloat(String(row.Mass || '').trim());
    return {
        _key: key,
        norad,
        jcat: jcat && jcat !== '-' ? jcat : undefined,
        cospar: row.Piece || undefined,
        name: row.PLName || row.Name || '',
        operator: row.Owner && row.Owner !== '-' ? row.Owner : undefined,
        ownerState: row.State && row.State !== '-' ? row.State : undefined,
        manufacturer: row.Manufacturer && row.Manufacturer !== '-' ? row.Manufacturer : undefined,
        bus: row.Bus && row.Bus !== '-' ? row.Bus : undefined,
        launchDate: normaliseDate(row.LDate),
        endOfLifeDate: normaliseDate(row.DDate),
        status: STATUS_MAP[String(row.Status || '').trim()] || 'unknown',
        massKg: isFinite(massNum) && massNum > 0 ? massNum : undefined,
        altNames: row.AltNames && row.AltNames !== '-' ? row.AltNames : undefined,
    };
}

/* ── Runner ───────────────────────────────────────────────────── */

async function main() {
    const tsv = await download(GCAT_URL);
    console.log('Parsing TSV ...');
    const rows = parseGcat(tsv);
    console.log(`  ${rows.length.toLocaleString()} GCAT rows total`);

    const byKey = {};
    let keptNorad = 0;
    let keptJcat  = 0;
    for (const row of rows) {
        const rec = project(row);
        if (!rec) continue;
        // GCAT may emit several rows per JCAT/NORAD when the catalog
        // has revisions over time; prefer the row with a launch date,
        // then the row with operational status.
        const key = rec._key;
        delete rec._key;
        const prior = byKey[key];
        const replace = !prior
            || (!prior.launchDate && rec.launchDate)
            || (prior.status === 'unknown' && rec.status && rec.status !== 'unknown');
        if (replace) {
            const wasNew = !prior;
            byKey[key] = rec;
            if (wasNew) {
                if (key.startsWith('JCAT:')) keptJcat++;
                else                          keptNorad++;
            }
        }
    }

    const total = keptNorad + keptJcat;
    console.log(`  ${total.toLocaleString()} payloads kept after filtering`);
    console.log(`    · ${keptNorad.toLocaleString()} keyed by NORAD (CelesTrak-compatible)`);
    console.log(`    · ${keptJcat.toLocaleString()} keyed by JCAT prefix (rescued NNA/NSO/sub-payload records)`);

    fs.writeFileSync(OUT_PATH, JSON.stringify(byKey));
    const sizeMb = (fs.statSync(OUT_PATH).size / 1024 / 1024).toFixed(2);
    console.log(`Wrote ${OUT_PATH}  (${sizeMb} MB)`);
}

main().catch(err => {
    console.error('ingest_gcat failed:', err.message);
    process.exit(1);
});
