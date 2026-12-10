#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * GCAT launch.tsv → slim per-launch catalogue.
 *
 * Parses Jonathan McDowell's GCAT launch.tsv (every launch event the
 * catalogue tracks, ~75 837 rows in May 2026) into a lean per-launch
 * JSON consumed by src/lib/launches.ts. The output is used as the
 * second tier behind featuredLaunches.ts · the catalogue gives broad
 * coverage, the featured layer gives editorial depth.
 *
 * We filter to orbital attempts only (LaunchCode starts with 'O').
 * The full TSV includes sounding rockets, missile tests, anti-satellite
 * shots and reentry trials · ~68 700 rows that don't pivot to a
 * spacecraft or satellite. Keeping only orbital launches drops the
 * output from ~11 MB to under 2 MB and keeps the entity model honest:
 * a "Launch" in this app is a launch-to-orbit attempt.
 *
 * Source · https://planet4589.org/space/gcat/data/tables/launch.tsv
 * License · CC BY 4.0 (Jonathan McDowell, JSR · per GCAT terms).
 *
 * Output · src/lib/database/launches.gcat.json
 *   {
 *     "1969-053A": {
 *       "id": "apollo-11-1969-07-16",
 *       "launchTag": "1969-053A",
 *       "mission": "Apollo 11",
 *       ...
 *     },
 *     ...
 *   }
 *
 * Run · `npm run ingest:gcat-launches`
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const LAUNCHES_URL = 'https://planet4589.org/space/gcat/tsv/launch/launch.tsv';
const SATCAT_URL   = 'https://planet4589.org/space/gcat/tsv/cat/satcat.tsv';
const OUT_PATH = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'launches.gcat.json');
const VEHICLES_PATH = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'launchVehicles.wikidata.json');
const SPACEPORTS_PATH = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'spaceports.wikidata.json');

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

/** GCAT TSV parser · split on tabs, trim every cell, map by column
 *  name from the header. Header line in the TSV is prefixed with '#'. */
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

/** Slugify a string · lowercase, ASCII, hyphenated. Used for the
 *  launch record id (mission + date). */
function slugify(s) {
    return s
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
}

/** Normalise a name for index lookup (lowercase, no punctuation). */
function normalise(s) {
    return s
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[.,'"’]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Convert a GCAT Launch_Date string to ISO 8601. GCAT carries dates
 *  in several shapes:
 *   "1969 Jul 16 1332"        full timestamp HHMM UTC
 *   "1969 Jul 16 1332:00"     timestamp with seconds
 *   "1969 Jul 16"             date only
 *   "1969 Jul"                month only · returns first-of-month
 *   "1969"                    year only · returns Jan 1
 *  Approximate flags ("?", "0500?") get stripped before parsing. */
const MONTHS = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};
function gcatDateToIso(raw) {
    if (!raw) return null;
    let s = raw.replace(/\?/g, '').trim();
    if (!s) return null;
    const parts = s.split(/\s+/);
    const year = parts[0];
    if (!/^\d{4}$/.test(year)) return null;
    const mon = parts[1] ? MONTHS[parts[1].toLowerCase()] : null;
    if (!mon) return `${year}-01-01`;
    const day = parts[2] && /^\d{1,2}$/.test(parts[2]) ? parts[2].padStart(2, '0') : '01';
    const base = `${year}-${mon}-${day}`;
    const time = parts[3];
    if (time && /^\d{4}(?::\d{2})?$/.test(time)) {
        const hh = time.slice(0, 2);
        const mm = time.slice(2, 4);
        const ss = time.length >= 7 ? time.slice(5, 7) : '00';
        return `${base}T${hh}:${mm}:${ss}Z`;
    }
    return base;
}

/** GCAT LaunchCode → our (category, status). The code is two chars:
 *  first = category (O orbital, S sounding, M missile, A air-launch,
 *  Y dummy, T tactical, etc.), second = outcome (S success, F failure,
 *  E explosion / partial, U unknown). */
function classifyLaunchCode(code) {
    if (!code || code === '-') return { category: 'test', status: 'unknown' };
    const cat = code[0];
    const out = code[1] || '?';
    let category = 'test';
    if (cat === 'O') category = 'orbital';
    else if (cat === 'D') category = 'deep_space';
    else if (cat === 'M') category = 'suborbital';
    else if (cat === 'A') category = 'test';
    let status = 'unknown';
    if (out === 'S') status = 'success';
    else if (out === 'F') status = 'failure';
    else if (out === 'E') status = 'partial';
    else if (out === 'P') status = 'partial';
    return { category, status };
}

/** Build a name → slug index from the launchVehicles catalogue so we
 *  can attach a vehicleId to each launch record. Mirrors the index
 *  build in src/lib/launchVehicles.ts. */
function buildVehicleIndex(vehicles) {
    const exact = new Map();
    const prefixes = [];
    for (const [id, rec] of Object.entries(vehicles)) {
        const add = raw => {
            if (!raw) return;
            const n = normalise(raw);
            if (n && !exact.has(n)) exact.set(n, id);
            const tokens = n.split(' ');
            if (tokens.length >= 2) {
                prefixes.push({ prefix: tokens.slice(0, 2).join(' '), id });
            }
        };
        add(rec.name);
        (rec.altNames || []).forEach(add);
    }
    prefixes.sort((a, b) => b.prefix.length - a.prefix.length);
    return { exact, prefixes };
}
function lookupVehicle(idx, name) {
    if (!name) return null;
    const n = normalise(name);
    const exact = idx.exact.get(n);
    if (exact) return exact;
    for (const { prefix, id } of idx.prefixes) {
        if (n.startsWith(prefix + ' ') || n === prefix) return id;
    }
    return null;
}

/** Build a code → slug index from the spaceports catalogue. */
function buildSpaceportIndex(spaceports) {
    const code = new Map();
    const name = new Map();
    for (const [id, rec] of Object.entries(spaceports)) {
        const add = raw => {
            if (!raw) return;
            const n = normalise(raw);
            if (n && !name.has(n)) name.set(n, id);
            const upper = raw.trim().toUpperCase();
            if (/^[A-Z0-9]{2,6}$/.test(upper) && !code.has(upper)) code.set(upper, id);
        };
        add(rec.name);
        (rec.altNames || []).forEach(add);
    }
    return { code, name };
}
function lookupSpaceport(idx, gcatSite) {
    if (!gcatSite) return null;
    const c = idx.code.get(gcatSite.trim().toUpperCase());
    if (c) return c;
    return idx.name.get(normalise(gcatSite)) || null;
}

async function main() {
    const [launchTsv, satcatTsv] = await Promise.all([
        download(LAUNCHES_URL),
        download(SATCAT_URL),
    ]);

    console.log('Parsing launch.tsv ...');
    const launches = parseGcat(launchTsv);
    console.log(`  ${launches.length.toLocaleString()} total launch events`);

    console.log('Parsing satcat.tsv ...');
    const sats = parseGcat(satcatTsv);
    console.log(`  ${sats.length.toLocaleString()} satcat rows`);

    // Index payload NORADs by their parent launch tag · used to attach
    // a payload list to each catalogue record.
    const payloadsByTag = new Map();
    for (const r of sats) {
        const type = String(r.Type || '').trim();
        if (!type.startsWith('P')) continue;
        const tag = r.Launch_Tag;
        if (!tag) continue;
        const norad = String(r.Satcat || '').replace(/^0+/, '') || r.Satcat;
        if (!norad || norad === '-') continue;
        if (!payloadsByTag.has(tag)) payloadsByTag.set(tag, []);
        payloadsByTag.get(tag).push(norad);
    }
    console.log(`  ${payloadsByTag.size.toLocaleString()} launches carry at least one payload NORAD`);

    // Load the cross-reference catalogues for vehicle / spaceport ids.
    const vehicles = JSON.parse(fs.readFileSync(VEHICLES_PATH, 'utf8'));
    const spaceports = JSON.parse(fs.readFileSync(SPACEPORTS_PATH, 'utf8'));
    const vehicleIdx = buildVehicleIndex(vehicles);
    const spaceportIdx = buildSpaceportIndex(spaceports);

    // Build the catalogue keyed by launch_tag. Filter to orbital
    // attempts only · pivot value comes from the satellite linkage,
    // and the orbital subset is what carries that linkage.
    const out = {};
    const usedSlugs = new Set();
    let kept = 0;
    let orbital = 0;
    let withVehicle = 0;
    let withSite = 0;
    let withPayload = 0;

    for (const r of launches) {
        const code = String(r.LaunchCode || '').trim();
        // Keep orbital ('O*') and deep-space ('D*') attempts. Deep
        // space launches (Apollo, Voyager, planetary probes) carry
        // 'DS' and would be dropped by an orbital-only filter.
        if (!code.startsWith('O') && !code.startsWith('D')) continue;
        orbital++;

        const tag = String(r.Launch_Tag || '').trim();
        if (!tag) continue;

        const lv = String(r.LV_Type || '').trim();
        const variant = String(r.Variant || '').trim();
        const flight = String(r.Flight || '').trim();
        const mission = String(r.Mission || '').trim();
        const flightId = String(r.Flight_ID || '').trim();

        // Build a display mission name · prefer Flight (the popular
        // designation like "Apollo 11"), fall back to Mission (the
        // engineering serial like "Apollo CM-107"), then FlightCode,
        // then Flight_ID, then the tag itself.
        const cleanField = v => (v && v !== '-') ? v : '';
        const missionName =
            cleanField(flight) ||
            cleanField(mission) ||
            cleanField(String(r.FlightCode || '').trim()) ||
            cleanField(flightId) ||
            `Launch ${tag}`;

        const dateRaw = String(r.Launch_Date || '').trim();
        const isoDate = gcatDateToIso(dateRaw);
        if (!isoDate) continue;

        const vehicleName = lv && lv !== '-'
            ? (variant && variant !== '-' ? `${lv} ${variant}` : lv)
            : 'Unknown vehicle';
        const vehicleId = lookupVehicle(vehicleIdx, lv) || lookupVehicle(vehicleIdx, vehicleName);
        if (vehicleId) withVehicle++;

        const siteCode = cleanField(String(r.Launch_Site || '').trim());
        const pad = cleanField(String(r.Launch_Pad || '').trim());
        const siteId = lookupSpaceport(spaceportIdx, siteCode);
        if (siteId) withSite++;
        const siteName = siteCode && pad ? `${siteCode} · ${pad}` : siteCode;

        const { category, status } = classifyLaunchCode(code);

        const payloadNorads = payloadsByTag.get(tag);
        if (payloadNorads && payloadNorads.length) withPayload++;

        // Slug · mission slug + date. Disambiguate with the tag if a
        // collision happens (multiple launches on the same day with
        // the same name don't really happen but be defensive).
        const dateSlug = isoDate.slice(0, 10);
        let slug = `${slugify(missionName)}-${dateSlug}`;
        if (usedSlugs.has(slug)) slug = `${slug}-${slugify(tag)}`;
        usedSlugs.add(slug);

        out[tag] = {
            id: slug,
            launchTag: tag,
            mission: missionName,
            date: isoDate,
            vehicleId: vehicleId || undefined,
            vehicleName,
            siteCode: siteCode || undefined,
            siteId: siteId || undefined,
            siteName: siteName || undefined,
            operator: cleanField(String(r.Agency || '').trim()) || undefined,
            category,
            status,
            payloadNorads: payloadNorads && payloadNorads.length ? payloadNorads : undefined,
            sources: [
                { label: 'GCAT · launch.tsv', url: 'https://planet4589.org/space/gcat/data/tables/launch.tsv' },
            ],
        };
        kept++;
    }

    console.log(`Orbital attempts · ${orbital.toLocaleString()}`);
    console.log(`Kept · ${kept.toLocaleString()}`);
    console.log(`  with matched vehicle  · ${withVehicle.toLocaleString()}`);
    console.log(`  with matched site     · ${withSite.toLocaleString()}`);
    console.log(`  with at least one payload NORAD · ${withPayload.toLocaleString()}`);

    fs.writeFileSync(OUT_PATH, JSON.stringify(out));
    const sizeMb = (fs.statSync(OUT_PATH).size / 1024 / 1024).toFixed(2);
    console.log(`Wrote ${OUT_PATH}  (${sizeMb} MB)`);
}

main().catch(err => {
    console.error('ingest_launches_gcat failed:', err.message);
    process.exit(1);
});
