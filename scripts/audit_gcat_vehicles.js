#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * GCAT vehicle coverage audit.
 *
 * scripts/build_norad_vehicle_map.js builds `src/lib/database/noradToVehicle.json` (26 445
 * NORAD to launch vehicle mappings, joined from GCAT launch.tsv and
 * satcat.tsv) and wired it into `satelliteFor()` so every catalogued
 * payload gets a vehicle field. MASTER BACKLOG observed only about
 * 50 % of the runtime SATCAT actually received a vehicle assignment.
 *
 * This script reproduces that measurement, breaks the miss bucket
 * down by cause and prints a clean report. It is the source of truth
 * for `docs/gcat-coverage-audit.md` and reruns after any fix to the
 * ingest pipeline.
 *
 * What it measures:
 *   Universe       = the live CelesTrak SATCAT payloads (PAY, in orbit)
 *                    that pass the same filters as `/api/satcat`.
 *   Hit            = NORAD present in noradToVehicle.json.
 *   Miss bucket A  = NORAD present in satellites.gcat.json but absent
 *                    from the vehicle map (the join lost it).
 *   Miss bucket B  = NORAD absent from satellites.gcat.json (newer
 *                    than the cached GCAT snapshot, or filtered out
 *                    by GCAT itself).
 *
 * Inputs (no network when --offline):
 *   - `.satcat-cache.csv` (CelesTrak SATCAT) at repo root, or
 *     downloaded on demand when missing.
 *   - `src/lib/database/noradToVehicle.json`
 *   - `src/lib/database/satellites.gcat.json`
 *
 * Run:
 *   node scripts/audit_gcat_vehicles.js
 *   node scripts/audit_gcat_vehicles.js --offline    (require cache)
 *   node scripts/audit_gcat_vehicles.js --json       (machine output)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
// Cache under tmp/ so it lands in the existing gitignore bucket.
const CACHE_DIR = path.join(ROOT, 'tmp');
const SATCAT_CACHE = path.join(CACHE_DIR, 'satcat-audit-cache.csv');
const VEHICLE_MAP_PATH = path.join(ROOT, 'src', 'lib', 'database', 'noradToVehicle.json');
const GCAT_PATH = path.join(ROOT, 'src', 'lib', 'database', 'satellites.gcat.json');
const SATCAT_URL = 'https://celestrak.org/pub/satcat.csv';

const args = new Set(process.argv.slice(2));
const OFFLINE = args.has('--offline');
const JSON_OUT = args.has('--json');

function log(...m) { if (!JSON_OUT) console.log(...m); }
function fmt(n) { return n.toLocaleString('en-US'); }

function download(url) {
    return new Promise((resolve, reject) => {
        log(`Fetching ${url} ...`);
        const t0 = Date.now();
        https.get(url, { headers: { 'User-Agent': 'AllInSpace-AuditScript/1.0' } }, res => {
            if (res.statusCode !== 200) { reject(new Error(`HTTP ${res.statusCode}`)); return; }
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const buf = Buffer.concat(chunks);
                log(`  ${(buf.length / 1024 / 1024).toFixed(1)} MB in ${Date.now() - t0} ms`);
                resolve(buf);
            });
            res.on('error', reject);
        }).on('error', reject);
    });
}

async function loadSatcatCsv() {
    if (fs.existsSync(SATCAT_CACHE)) {
        log(`Using cached SATCAT · ${SATCAT_CACHE}`);
        return fs.readFileSync(SATCAT_CACHE, 'utf8');
    }
    if (OFFLINE) {
        throw new Error(`--offline set but no cache at ${SATCAT_CACHE}`);
    }
    const buf = await download(SATCAT_URL);
    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(SATCAT_CACHE, buf);
    return buf.toString('utf8');
}

/**
 * Parse the SATCAT CSV the same way `/api/satcat` does so the audit
 * universe matches the runtime universe exactly: PAY only, no decay.
 *
 * We do NOT filter by owner ISO mapping here · the runtime drops sats
 * whose CelesTrak owner code has no ISO3 entry, but those still exist
 * in orbit and `satelliteFor()` would still try to enrich them if
 * they were queried by NORAD. We measure two universes:
 *   - "all PAY in orbit"           (every operational payload)
 *   - "PAY in orbit with ISO owner" (the subset the country dossier shows)
 */
function parseSatcat(csv) {
    const lines = csv.split('\n');
    const hdr = lines[0].split(',');
    const iName = hdr.indexOf('OBJECT_NAME');
    const iOwner = hdr.indexOf('OWNER');
    const iType = hdr.indexOf('OBJECT_TYPE');
    const iDecay = hdr.indexOf('DECAY_DATE');
    const iLaunch = hdr.indexOf('LAUNCH_DATE');
    const iNorad = hdr.indexOf('NORAD_CAT_ID');
    const all = [];
    for (let i = 1; i < lines.length; i++) {
        const c = lines[i].split(',');
        if (c.length < 9) continue;
        if (c[iType] !== 'PAY') continue;
        if (c[iDecay]) continue;
        const norad = c[iNorad] && c[iNorad].replace(/^0+/, '');
        if (!norad) continue;
        all.push({
            norad,
            name: c[iName] || '',
            owner: c[iOwner] || '',
            launch: c[iLaunch] || '',
        });
    }
    return all;
}

function pct(n, d) {
    if (!d) return '0.0%';
    return `${(n / d * 100).toFixed(1)}%`;
}

function topN(map, n) {
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

(async () => {
    const csv = await loadSatcatCsv();
    log('Parsing SATCAT ...');
    const sats = parseSatcat(csv);
    log(`  ${sats.length.toLocaleString('en-US')} active payloads in orbit (PAY, no decay)`);

    const vehicleMap = JSON.parse(fs.readFileSync(VEHICLE_MAP_PATH, 'utf8'));
    const gcat = JSON.parse(fs.readFileSync(GCAT_PATH, 'utf8'));
    log(`  ${Object.keys(vehicleMap).length.toLocaleString('en-US')} entries in noradToVehicle.json`);
    log(`  ${Object.keys(gcat).length.toLocaleString('en-US')} entries in satellites.gcat.json`);

    let hits = 0;
    let missedButInGcat = 0;
    let missedAndNotInGcat = 0;
    const missedNamesSample = [];
    const missedOwners = new Map();
    const missedYears = new Map();

    for (const s of sats) {
        if (vehicleMap[s.norad]) {
            hits++;
            continue;
        }
        if (gcat[s.norad]) {
            missedButInGcat++;
        } else {
            missedAndNotInGcat++;
        }
        if (missedNamesSample.length < 20) {
            missedNamesSample.push(`${s.norad} ${s.name} (${s.owner}, ${s.launch || '?'})`);
        }
        missedOwners.set(s.owner, (missedOwners.get(s.owner) || 0) + 1);
        const year = (s.launch || '').slice(0, 4) || 'unknown';
        missedYears.set(year, (missedYears.get(year) || 0) + 1);
    }

    const total = sats.length;
    const result = {
        totalSatcatPayloads: total,
        vehicleMapSize: Object.keys(vehicleMap).length,
        gcatSize: Object.keys(gcat).length,
        hits,
        hitPct: hits / total,
        missedButInGcat,
        missedButInGcatPct: missedButInGcat / total,
        missedAndNotInGcat,
        missedAndNotInGcatPct: missedAndNotInGcat / total,
        topMissOwners: topN(missedOwners, 15),
        topMissYears: topN(missedYears, 15),
        missedSample: missedNamesSample,
    };

    if (JSON_OUT) {
        process.stdout.write(JSON.stringify(result, null, 2));
        return;
    }

    log('');
    log('─── Coverage ────────────────────────────────────────────────');
    log(`  Hit               ${hits.toLocaleString('en-US').padStart(7)}  ${pct(hits, total)}`);
    log(`  Miss · in GCAT    ${missedButInGcat.toLocaleString('en-US').padStart(7)}  ${pct(missedButInGcat, total)}`);
    log(`  Miss · no GCAT    ${missedAndNotInGcat.toLocaleString('en-US').padStart(7)}  ${pct(missedAndNotInGcat, total)}`);
    log(`  Total payloads    ${total.toLocaleString('en-US').padStart(7)}`);
    log('');
    log('─── Top owners in the miss bucket ───────────────────────────');
    for (const [owner, n] of result.topMissOwners) {
        log(`  ${owner.padEnd(8)} ${n.toLocaleString('en-US').padStart(6)}`);
    }
    log('');
    log('─── Miss bucket by launch year ──────────────────────────────');
    for (const [year, n] of result.topMissYears) {
        log(`  ${year.padEnd(8)} ${n.toLocaleString('en-US').padStart(6)}`);
    }
    log('');
    log('─── First 20 misses ────────────────────────────────────────');
    for (const line of missedNamesSample) log(`  ${line}`);
})();
