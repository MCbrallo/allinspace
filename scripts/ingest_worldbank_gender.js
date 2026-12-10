#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Gender gap proxy · World Bank labor force participation ingest.
 *
 * Pulls the World Bank's modeled estimate of labor-force participation
 * by sex for every country (~230 of 195+) and computes the gap as
 *   gap_pp = male_participation - female_participation
 *
 * Source · World Bank Indicators API · public, no key required.
 *   SL.TLF.CACT.MA.ZS · Labor force participation rate, male
 *                       (% of male population 15+) · modeled ILO
 *   SL.TLF.CACT.FE.ZS · Labor force participation rate, female
 *
 * This is the proxy chosen because the WEF Global
 * Gender Gap Report (the user-facing reference) is behind a 403 to
 * crawlers and its PDF tables are not machine-readable.
 *
 * Output · src/lib/database/genderGap.worldbank.json
 *   { "USA": { "gapPp": 12.3, "year": 2023, "malePct": 67.7, "femalePct": 55.4 }, ... }
 *
 * Consumed by `kpisOf()` in src/lib/regionalStats.ts as a structured
 * fallback when the dossier's `gender_context_note` prose extract
 * fails (which is almost always · 0 / 208 today). Cite the WB
 * source in the future Sources tab when one of these values feeds
 * the KPI strip.
 *
 * Run · `npm run ingest:gender-gap`
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT_PATH = path.resolve(
    __dirname, '..', 'src', 'lib', 'database', 'genderGap.worldbank.json',
);

const UA = 'ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)';

/** Hit the WB API for one indicator across all countries, latest
 *  value · use `mrv=1` to get the most recent year per country. */
function fetchIndicator(code) {
    return new Promise((resolve, reject) => {
        const url = `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&mrv=1&per_page=500`;
        process.stdout.write(`Fetching ${code} ...`);
        const t0 = Date.now();
        https.get(url, { headers: { 'User-Agent': UA } }, res => {
            if (res.statusCode !== 200) {
                reject(new Error(`HTTP ${res.statusCode}`));
                return;
            }
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const buf = Buffer.concat(chunks);
                process.stdout.write(` ${(buf.length / 1024).toFixed(0)} KB in ${Date.now() - t0} ms\n`);
                try {
                    const parsed = JSON.parse(buf.toString('utf8'));
                    resolve(parsed[1] || []);   // WB returns [meta, rows]
                } catch (e) { reject(e); }
            });
            res.on('error', reject);
        }).on('error', reject);
    });
}

async function main() {
    const [maleRows, femaleRows] = await Promise.all([
        fetchIndicator('SL.TLF.CACT.MA.ZS'),
        fetchIndicator('SL.TLF.CACT.FE.ZS'),
    ]);

    // Index by ISO3 (WB uses .countryiso3code)
    const male = new Map();
    for (const r of maleRows) {
        const iso = r.countryiso3code;
        const v = r.value;
        if (iso && v != null && isFinite(v)) {
            male.set(iso, { value: v, year: parseInt(r.date, 10) });
        }
    }
    const female = new Map();
    for (const r of femaleRows) {
        const iso = r.countryiso3code;
        const v = r.value;
        if (iso && v != null && isFinite(v)) {
            female.set(iso, { value: v, year: parseInt(r.date, 10) });
        }
    }

    // Join · compute gap. We round to 1 decimal place for display
    // parity with the existing prose-extracted values ("4 pp").
    const out = {};
    let withBoth = 0;
    for (const [iso, m] of male) {
        const f = female.get(iso);
        if (!f) continue;
        const gap = Math.round((m.value - f.value) * 10) / 10;
        out[iso] = {
            gapPp: gap,
            malePct: Math.round(m.value * 10) / 10,
            femalePct: Math.round(f.value * 10) / 10,
            // Use the older of the two years as the "as of" reference
            // since the gap reflects the comparison between both.
            year: Math.min(m.year, f.year),
        };
        withBoth++;
    }

    console.log(`Indexed ${withBoth} countries with both male + female values`);
    fs.writeFileSync(OUT_PATH, JSON.stringify(out));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
    console.log(`Wrote ${OUT_PATH}  (${sizeKb} KB)`);

    // Sample readout · sanity check the gap values look right.
    const probes = ['USA', 'ESP', 'IND', 'SAU', 'NOR', 'DZA'];
    console.log('\nSample gaps (positive = men more active in labor force):');
    for (const iso of probes) {
        const r = out[iso];
        if (r) console.log(`  ${iso}  gap ${r.gapPp.toString().padStart(5)} pp  (M ${r.malePct}% / F ${r.femalePct}%, ${r.year})`);
        else console.log(`  ${iso}  · no data`);
    }
}

main().catch(err => {
    console.error('ingest_worldbank_gender failed:', err.message);
    process.exit(1);
});
