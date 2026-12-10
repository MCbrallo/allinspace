#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * GCAT launches → NORAD-to-vehicle map.
 *
 * Joins GCAT's launch.tsv (every launch ever attempted, with the
 * launch vehicle type) with satcat.tsv (every catalogued object,
 * with its parent Launch_Tag) to produce a lean NORAD-keyed map of
 * launch vehicle types. Output is consumed at runtime by
 * satelliteFor() to populate the launchVehicle field on sats that
 * the curated Featured tier and Wikidata don't already cover.
 *
 * This is the policy-clean way to extend Vehicle-
 * pivot coverage from ~15 featured sats to thousands. GCAT is
 * licensed CC-BY 4.0 (Jonathan McDowell, JSR).
 *
 * Output · src/lib/database/noradToVehicle.json
 *   { "25544": "Proton-K", "20580": "Shuttle", ... }
 *
 * Run · `npm run ingest:vehicle-mappings`
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const LAUNCHES_URL = 'https://planet4589.org/space/gcat/tsv/launch/launch.tsv';
const SATCAT_URL   = 'https://planet4589.org/space/gcat/tsv/cat/satcat.tsv';
const OUT_PATH = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'noradToVehicle.json');

function download(url) {
    return new Promise((resolve, reject) => {
        process.stdout.write(`Fetching ${url} ...`);
        const t0 = Date.now();
        https.get(url, res => {
            if (res.statusCode !== 200) { reject(new Error(`HTTP ${res.statusCode}`)); return; }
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

/** GCAT TSV parser · same minimal approach as ingest_gcat.js · split
 *  on tabs, trim every cell, map by column name from the header. */
function parseGcat(tsv) {
    const lines = tsv.split('\n');
    let header = null;
    const rows = [];
    for (const raw of lines) {
        if (!raw || raw.startsWith('# Updated')) continue;
        const line = raw.startsWith('#') ? raw.slice(1) : raw;
        const cells = line.split('\t').map(c => c.trim());
        if (!header) { header = cells; continue; }
        if (cells.length < 5) continue;
        const row = {};
        for (let i = 0; i < header.length; i++) row[header[i]] = cells[i] || '';
        rows.push(row);
    }
    return rows;
}

async function main() {
    const [launchTsv, satcatTsv] = await Promise.all([
        download(LAUNCHES_URL),
        download(SATCAT_URL),
    ]);

    console.log('Parsing launches.tsv ...');
    const launches = parseGcat(launchTsv);
    console.log(`  ${launches.length.toLocaleString()} launches`);

    // launchTag → LV_Type (the launch vehicle name)
    const launchByTag = new Map();
    let launchesWithLv = 0;
    for (const r of launches) {
        const tag = r.Launch_Tag;
        const lv = r.LV_Type;
        if (!tag || !lv || lv === '-') continue;
        launchByTag.set(tag, lv);
        launchesWithLv++;
    }
    console.log(`  ${launchesWithLv.toLocaleString()} have an LV_Type`);

    console.log('Parsing satcat.tsv ...');
    const sats = parseGcat(satcatTsv);
    console.log(`  ${sats.length.toLocaleString()} satcat rows`);

    // NORAD → vehicle
    const byNorad = {};
    let matched = 0;
    for (const r of sats) {
        // Only payloads · we don't pivot rocket bodies or debris
        const type = String(r.Type || '').trim();
        if (!type.startsWith('P')) continue;
        const norad = String(r.Satcat || '').replace(/^0+/, '') || r.Satcat;
        if (!norad || norad === '-') continue;
        const tag = r.Launch_Tag;
        if (!tag) continue;
        const lv = launchByTag.get(tag);
        if (!lv) continue;
        // Keep first hit · multiple satcat rows can share a NORAD when
        // the catalogue tracks revisions (we did the same dedupe in
        // ingest_gcat.js).
        if (!byNorad[norad]) {
            byNorad[norad] = lv;
            matched++;
        }
    }

    console.log(`Matched · ${matched.toLocaleString()} NORADs got a launch vehicle`);

    fs.writeFileSync(OUT_PATH, JSON.stringify(byNorad));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
    console.log(`Wrote ${OUT_PATH}  (${sizeKb} KB)`);
}

main().catch(err => {
    console.error('build_norad_vehicle_map failed:', err.message);
    process.exit(1);
});
