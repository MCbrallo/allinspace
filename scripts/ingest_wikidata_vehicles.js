#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Wikidata SPARQL ingest (launch vehicles).
 *
 * Pulls every orbital launch vehicle (Q111722634 rocket series +
 * Q60586 carrier rocket + subclasses) from Wikidata, projects to a
 * lean record, writes src/lib/database/launchVehicles.wikidata.json.
 *
 * Coverage (verified 2026-05-25 · 60 distinct vehicles):
 *   Falcon 9 / Falcon Heavy / Starship, Atlas V, Delta IV Heavy,
 *   Vulcan, Ariane 5/6, Vega, Soyuz, Proton, Long March 2/3/5/6/7/8,
 *   PSLV, GSLV, LVM3, H-IIA, H3, Electron, Neutron, etc.
 *
 * License CC0. Source policy clean.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT_PATH = path.resolve(
    __dirname, '..', 'src', 'lib', 'database', 'launchVehicles.wikidata.json',
);
const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)';

const QUERY = `
SELECT ?v ?vLabel ?vDescription
       ?countryQid ?iso3
       ?firstFlight ?retired
       ?heightM ?payloadLeoKg ?payloadGtoKg
       ?manufacturerLabel
       ?wikiLink
       (GROUP_CONCAT(DISTINCT ?altLabel; separator="|") AS ?altLabels)
WHERE {
  { ?v wdt:P31 wd:Q111722634 }
  UNION
  { ?v wdt:P31/wdt:P279* wd:Q60586 }
  OPTIONAL { ?v wdt:P17 ?countryQid.
             OPTIONAL { ?countryQid wdt:P298 ?iso3. } }
  OPTIONAL { ?v wdt:P729 ?firstFlight. }
  OPTIONAL { ?v wdt:P730 ?retired. }
  OPTIONAL { ?v wdt:P2048 ?heightM. }
  OPTIONAL { ?v wdt:P5482 ?payloadLeoKg. }
  OPTIONAL { ?v wdt:P5483 ?payloadGtoKg. }
  OPTIONAL { ?v wdt:P176 ?m.
             ?m rdfs:label ?manufacturerLabel. FILTER(LANG(?manufacturerLabel)="en") }
  OPTIONAL { ?v skos:altLabel ?altLabel. FILTER(LANG(?altLabel)="en") }
  OPTIONAL { ?wikiLink schema:about ?v.
             ?wikiLink schema:isPartOf <https://en.wikipedia.org/>. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
GROUP BY ?v ?vLabel ?vDescription ?countryQid ?iso3 ?firstFlight ?retired
         ?heightM ?payloadLeoKg ?payloadGtoKg ?manufacturerLabel ?wikiLink
`;

function fetchSparql(query) {
    return new Promise((resolve, reject) => {
        const url = new URL(ENDPOINT);
        url.searchParams.set('query', query);
        const opts = { method: 'GET', headers: { 'User-Agent': UA, 'Accept': 'application/sparql-results+json' } };
        process.stdout.write('Querying Wikidata SPARQL ...');
        const t0 = Date.now();
        const req = https.request(url, opts, res => {
            if (res.statusCode !== 200) { reject(new Error(`HTTP ${res.statusCode}`)); return; }
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const buf = Buffer.concat(chunks);
                process.stdout.write(` ${(buf.length / 1024).toFixed(0)} KB in ${Date.now() - t0} ms\n`);
                try { resolve(JSON.parse(buf.toString('utf8'))); } catch (e) { reject(e); }
            });
            res.on('error', reject);
        });
        req.on('error', reject);
        req.end();
    });
}

function normaliseDate(s) {
    if (!s || s.startsWith('-')) return undefined;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

function slugify(label) {
    return label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '').slice(0, 60);
}

async function main() {
    const data = await fetchSparql(QUERY);
    const rows = data?.results?.bindings ?? [];
    console.log(`Returned · ${rows.length.toLocaleString()} rows`);

    const byQid = new Map();
    for (const row of rows) {
        const qid = row.v?.value?.split('/').pop();
        if (!qid) continue;
        if (!byQid.has(qid)) {
            byQid.set(qid, {
                qid,
                label: row.vLabel?.value,
                description: row.vDescription?.value,
                countryQid: row.countryQid?.value?.split('/').pop(),
                iso3: row.iso3?.value,
                firstFlight: normaliseDate(row.firstFlight?.value),
                retired: normaliseDate(row.retired?.value),
                heightM: row.heightM?.value ? parseFloat(row.heightM.value) : undefined,
                payloadLeoKg: row.payloadLeoKg?.value ? parseInt(row.payloadLeoKg.value, 10) : undefined,
                payloadGtoKg: row.payloadGtoKg?.value ? parseInt(row.payloadGtoKg.value, 10) : undefined,
                manufacturers: new Set(),
                wikipediaUrl: row.wikiLink?.value,
                altLabels: row.altLabels?.value ? row.altLabels.value.split('|').filter(Boolean) : [],
            });
        }
        const rec = byQid.get(qid);
        if (row.manufacturerLabel?.value) rec.manufacturers.add(row.manufacturerLabel.value);
    }

    const bySlug = {};
    const slugCounts = new Map();
    for (const rec of byQid.values()) {
        if (!rec.label) continue;
        let base = slugify(rec.label);
        if (!base) base = rec.qid.toLowerCase();
        const n = (slugCounts.get(base) ?? 0) + 1;
        slugCounts.set(base, n);
        const id = n === 1 ? base : `${base}-${n}`;
        bySlug[id] = {
            id,
            wikidataQid: rec.qid,
            name: rec.label,
            altNames: rec.altLabels.slice(0, 5),
            description: rec.description,
            country: rec.iso3,
            countryQid: rec.countryQid,
            firstFlight: rec.firstFlight,
            retiredDate: rec.retired,
            status: rec.retired ? 'retired' : (rec.firstFlight ? 'active' : 'unknown'),
            heightM: rec.heightM,
            payloadLeoKg: rec.payloadLeoKg,
            payloadGtoKg: rec.payloadGtoKg,
            manufacturers: [...rec.manufacturers],
            wikipediaUrl: rec.wikipediaUrl,
        };
    }

    const total = Object.keys(bySlug).length;
    console.log(`Distinct vehicles · ${total.toLocaleString()}`);
    console.log(`  with country     · ${Object.values(bySlug).filter(r => r.country).length}`);
    console.log(`  with first flight· ${Object.values(bySlug).filter(r => r.firstFlight).length}`);
    console.log(`  with payload LEO · ${Object.values(bySlug).filter(r => r.payloadLeoKg != null).length}`);
    console.log(`  with Wikipedia   · ${Object.values(bySlug).filter(r => r.wikipediaUrl).length}`);

    fs.writeFileSync(OUT_PATH, JSON.stringify(bySlug));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
    console.log(`Wrote ${OUT_PATH}  (${sizeKb} KB)`);
}

main().catch(err => {
    console.error('ingest_wikidata_vehicles failed:', err.message);
    process.exit(1);
});
