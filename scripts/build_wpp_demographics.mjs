#!/usr/bin/env node
/**
 * Build scripts/data/wpp2023_median_under25.json from the two official
 * United Nations World Population Prospects CSV releases.
 *
 * Kept separate from the ingest so the ingest is deterministic and
 * offline · this is the only step that touches the network, and the
 * file it writes is committed so the result can be reproduced and
 * audited without a 46 MB download.
 *
 * Median age is quoted verbatim from the demographic-indicators file.
 * The under-25 share is computed from the five-year age groups as
 * (0-4 + 5-9 + 10-14 + 15-19 + 20-24) / total, because the UN publishes
 * the distribution and not the ratio.
 *
 * The CSV reader is quote-aware on purpose. Several Location values
 * carry a comma inside quotes ("China, Hong Kong SAR"), and splitting on
 * commas shifts every column to the right of it · on a first pass that
 * silently dropped Hong Kong, Macao and Taiwan and read the wrong column
 * for every other row with a comma in its name.
 *
 * Source · United Nations, Department of Economic and Social Affairs,
 * Population Division (2024). World Population Prospects 2024, Online
 * Edition. Files under population.un.org, standard "Medium" projection.
 *
 * Run · node scripts/build_wpp_demographics.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { Readable } from 'node:stream';

const YEAR = '2023';
const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const OUT = path.join(HERE, 'data', 'wpp2023_median_under25.json');

const BASE = 'https://population.un.org/wpp/assets/Excel%20Files/'
    + '1_Indicator%20(Standard)/CSV_FILES/';
const INDICATORS = BASE + 'WPP2024_Demographic_Indicators_Medium.csv.gz';
const BY_AGE = BASE + 'WPP2024_PopulationByAge5GroupSex_Medium.csv.gz';

/** Quote-aware CSV line reader · see the note above on why. */
function parseLine(line) {
    const out = [];
    let cur = '', inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
            if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQuotes = false; }
            else cur += ch;
        } else if (ch === '"') inQuotes = true;
        else if (ch === ',') { out.push(cur); cur = ''; }
        else cur += ch;
    }
    out.push(cur);
    return out;
}

async function eachRow(url, onHeader, onRow) {
    process.stdout.write('  fetching ' + url.split('/').pop() + ' ... ');
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (ALL IN SPACE data build)' } });
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    console.log(`${(buf.length / 1e6).toFixed(1)} MB`);
    /* Readable.from(buffer) walks the buffer byte by byte · wrap it in an
     * array so the stream sees one chunk, then gunzip on the way through. */
    const rl = readline.createInterface({
        input: Readable.from([buf]).pipe(zlib.createGunzip()),
        crlfDelay: Infinity,
    });
    let header = null;
    for await (const line of rl) {
        if (!header) { header = parseLine(line); onHeader(header); continue; }
        onRow(parseLine(line));
    }
}

const out = {};

/* ── median age ──────────────────────────────────────────────────── */
{
    let iISO, iTime, iMedian;
    await eachRow(INDICATORS,
        h => { iISO = h.indexOf('ISO3_code'); iTime = h.indexOf('Time'); iMedian = h.indexOf('MedianAgePop'); },
        f => {
            if (f[iTime] !== YEAR) return;
            const iso = f[iISO];
            if (!iso) return;
            const v = parseFloat(f[iMedian]);
            if (!Number.isFinite(v)) return;
            (out[iso] ??= {}).median = v;
        });
}

/* ── under-25 share ──────────────────────────────────────────────── */
{
    let iISO, iTime, iStart, iPop;
    const tot = {}, u25 = {};
    await eachRow(BY_AGE,
        h => {
            iISO = h.indexOf('ISO3_code'); iTime = h.indexOf('Time');
            iStart = h.indexOf('AgeGrpStart'); iPop = h.indexOf('PopTotal');
        },
        f => {
            if (f[iTime] !== YEAR) return;
            const iso = f[iISO];
            if (!iso) return;
            const pop = parseFloat(f[iPop]);
            if (!Number.isFinite(pop)) return;
            tot[iso] = (tot[iso] ?? 0) + pop;
            if (parseInt(f[iStart], 10) < 25) u25[iso] = (u25[iso] ?? 0) + pop;
        });
    for (const iso of Object.keys(tot)) {
        if (tot[iso] > 0) (out[iso] ??= {}).under25 = 100 * (u25[iso] ?? 0) / tot[iso];
    }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({
    revision: 'World Population Prospects 2024',
    variant: 'Medium',
    year: Number(YEAR),
    retrieved: '2026-08-20',
    publisher: 'United Nations, Department of Economic and Social Affairs, Population Division',
    values: out,
}, null, 1));

const n = Object.keys(out).length;
const withBoth = Object.values(out).filter(v => v.median != null && v.under25 != null).length;
console.log(`\nWrote ${n} entities (${withBoth} with both cells) to ${path.relative(process.cwd(), OUT)}`);
