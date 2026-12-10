#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * S3 · staging → production merge for ground stations.
 *
 * The S-phase scraping fleet (A1, A2, B1, B2) produced ~278 curated
 * ground-station records across 32 operator files in
 * `src/lib/database/_staging/`. This script consolidates them into a
 * single shipping artifact `groundStations.curated.json` consumed by
 * `groundStationsFor(iso3)` in `src/lib/groundStations.ts`.
 *
 * Staging groups consumed:
 *   · A1 · Official agency networks (NASA DSN/NSN, ESA ESTRACK,
 *          JAXA, ISRO, ASI, CNES, CSA, DLR, UKSA)
 *   · A2 · Spacefaring agency in-house stations (CNSA, Roscosmos,
 *          KARI, KACST, ISA, MBRSC)
 *   · B1 · Commercial ground operators (KSAT, SSC, AWS, Azure,
 *          Atlas, Viasat, Leaf, RBC)
 *   · B2 · Satellite operator gateways (SES, Intelsat, Eutelsat,
 *          Inmarsat, Telesat, Hispasat, AsiaSat, ABS)
 *
 * Output schema matches `src/lib/groundStations.ts:GroundStation`:
 *   { name, operator, location, bands?, source, lat?, lng? }
 *
 * Dedup strategy: by (iso3, normalised(name)) · same name in the
 * same country is treated as the same station and the first record
 * wins. Cross-source overlap is expected (eg ESTRACK Kourou ≈ CNES
 * Kourou) so this is conservative.
 *
 * Run · `node scripts/merge_staging_groundstations.js`
 */

const fs = require('fs');
const path = require('path');

const STAGING_DIR = path.resolve(__dirname, '..', 'src', 'lib', 'database', '_staging');
const OUT_PATH   = path.resolve(__dirname, '..', 'src', 'lib', 'database', 'groundStations.curated.json');

/* Groups to consume. Order matters for tier preference: A1 (official
 * agencies) wins over B2 (satellite operators) on name conflicts. */
const GROUPS = ['A1', 'A2', 'B1', 'B2'];

function normaliseName(s) {
    return String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function readJsonFiles(dir) {
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
    const records = [];
    for (const f of files) {
        const fp = path.join(dir, f);
        try {
            const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
            const arr = Array.isArray(data) ? data : [];
            for (const rec of arr) records.push({ ...rec, _file: f });
        } catch (err) {
            console.warn(`  · skipped ${f}: ${err.message}`);
        }
    }
    return records;
}

/* Project a staging record to the production GroundStation shape. */
function project(rec, group) {
    if (!rec || !rec.name || !rec.iso3) return null;
    /* bands · can be a string or string[] in staging · normalise to
     * a single string for the production schema. */
    let bands;
    if (Array.isArray(rec.bands)) bands = rec.bands.join(' · ');
    else if (typeof rec.bands === 'string') bands = rec.bands;
    /* Locate location · use explicit `location` if present, else
     * derive from `notes` or the antenna inventory site. Falls back
     * to a lat/lng caption like the SatNOGS fallback does. */
    let location = rec.location || rec.site || rec.city || rec.country_name;
    if (!location && typeof rec.lat === 'number' && typeof rec.lng === 'number') {
        location = `Lat ${rec.lat.toFixed(2)}, lng ${rec.lng.toFixed(2)}`;
    } else if (!location) {
        location = rec.iso3;
    }
    /* source · keep the upstream object when present, else build a
     * synthetic one tagging the operator + group. */
    const sourceObj = rec.source && rec.source.url
        ? { label: rec.source.label || `${rec.operator} · ${group}`, url: rec.source.url }
        : { label: `${rec.operator || 'Curated dossier'} · ${group}`, url: '' };

    return {
        _iso3: String(rec.iso3).toUpperCase(),
        name: String(rec.name).trim(),
        operator: String(rec.operator || 'Operator not published').trim(),
        location: String(location).trim(),
        bands: bands || undefined,
        source: sourceObj,
        lat: typeof rec.lat === 'number' ? rec.lat : undefined,
        lng: typeof rec.lng === 'number' ? rec.lng : undefined,
    };
}

function main() {
    const byIso = {};
    const dedup = new Set();
    let groupCounts = {};

    for (const g of GROUPS) {
        const dir = path.join(STAGING_DIR, g);
        if (!fs.existsSync(dir)) {
            console.warn(`  · ${g} directory missing, skipping`);
            continue;
        }
        const records = readJsonFiles(dir);
        let kept = 0;
        let dup  = 0;
        for (const raw of records) {
            const proj = project(raw, g);
            if (!proj) continue;
            const key = `${proj._iso3}:${normaliseName(proj.name)}`;
            if (dedup.has(key)) { dup++; continue; }
            dedup.add(key);
            const iso = proj._iso3;
            delete proj._iso3;
            (byIso[iso] = byIso[iso] || []).push(proj);
            kept++;
        }
        groupCounts[g] = { files: records.length > 0 ? new Set(records.map(r => r._file)).size : 0, kept, dup };
        console.log(`${g}: ${kept} records added · ${dup} dedup skips`);
    }

    /* Stable sort within each country · by operator then name. */
    for (const iso of Object.keys(byIso)) {
        byIso[iso].sort((a, b) =>
            a.operator.localeCompare(b.operator) || a.name.localeCompare(b.name));
    }

    const total = Object.values(byIso).reduce((s, arr) => s + arr.length, 0);
    const countries = Object.keys(byIso).length;

    const out = {
        meta: {
            generatedAt: new Date().toISOString(),
            groups: GROUPS,
            groupCounts,
            stations: total,
            countries,
            schema: 'GroundStation[] indexed by ISO3 alpha-3',
            license: 'Per-source · see each record.source for attribution',
            license_note: 'Aggregated from public operator filings, agency websites and intergovernmental rosters · CC BY 4.0 where the upstream license is open, fair use citation otherwise',
        },
        stations: byIso,
    };

    fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(0);
    console.log(`\nWrote ${OUT_PATH}  (${sizeKb} KB)`);
    console.log(`Total · ${total} stations across ${countries} countries`);
}

main();
