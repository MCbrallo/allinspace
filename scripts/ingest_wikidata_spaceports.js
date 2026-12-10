#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Wikidata SPARQL ingest (spaceports).
 *
 * Pulls every launch facility (Q194188 spaceport + subclasses) from
 * Wikidata, projects to a lean record, writes
 * src/lib/database/spaceports.wikidata.json.
 *
 * Same CC0 source, same policy, same pattern as ingest_wikidata.js
 * and ingest_wikidata_companies.js.
 *
 * Coverage (verified 2026-05-25 · 107 distinct launch facilities):
 *   Baikonur, Cape Canaveral, KSC, Vandenberg, Wallops, Kourou,
 *   Jiuquan, Wenchang, Taiyuan, Xichang, Tanegashima, Uchinoura,
 *   Sriharikota, Plesetsk, Vostochny, Sohae, etc.
 *
 * Output per spaceport:
 *   id            slug
 *   wikidataQid
 *   name
 *   altNames[]    SATCAT codes + acronyms (KSC, CCAFS, etc.)
 *   country       ISO3
 *   countryQid
 *   lat, lng      parsed from Wikidata Point WKT
 *   operators[]   multiple per spaceport (Cape Canaveral has both
 *                 USSF and NASA tenant operators)
 *   establishedYear
 *   wikipediaUrl
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT_PATH = path.resolve(
    __dirname, '..', 'src', 'lib', 'database', 'spaceports.wikidata.json',
);

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)';

const QUERY = `
SELECT ?sp ?spLabel ?spDescription
       ?countryQid ?iso3
       ?coords ?inception
       ?operatorLabel
       ?wikiLink
       (GROUP_CONCAT(DISTINCT ?altLabel; separator="|") AS ?altLabels)
WHERE {
  ?sp wdt:P31/wdt:P279* wd:Q194188.
  OPTIONAL { ?sp wdt:P17 ?countryQid.
             OPTIONAL { ?countryQid wdt:P298 ?iso3. } }
  OPTIONAL { ?sp wdt:P625 ?coords. }
  OPTIONAL { ?sp wdt:P571 ?inception. }
  OPTIONAL { ?sp wdt:P137 ?op.
             ?op rdfs:label ?operatorLabel. FILTER(LANG(?operatorLabel)="en") }
  OPTIONAL { ?sp skos:altLabel ?altLabel. FILTER(LANG(?altLabel)="en") }
  OPTIONAL { ?wikiLink schema:about ?sp.
             ?wikiLink schema:isPartOf <https://en.wikipedia.org/>. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
GROUP BY ?sp ?spLabel ?spDescription ?countryQid ?iso3 ?coords ?inception ?operatorLabel ?wikiLink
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

/** Parse Wikidata's Point WKT "Point(-80.6041 28.6082)" → { lat, lng }.
 *  Note WKT order is lng-lat, not lat-lng. */
function parsePoint(s) {
    if (!s) return null;
    const m = s.match(/Point\(([-\d.]+)\s+([-\d.]+)\)/);
    if (!m) return null;
    return { lng: parseFloat(m[1]), lat: parseFloat(m[2]) };
}

function normaliseYear(s) {
    if (!s || s.startsWith('-')) return undefined;
    const m = s.match(/^(\d{4})/);
    return m ? parseInt(m[1], 10) : undefined;
}

function slugify(label) {
    return label
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
}

async function main() {
    const data = await fetchSparql(QUERY);
    const rows = data?.results?.bindings ?? [];
    console.log(`Returned · ${rows.length.toLocaleString()} rows`);

    const byQid = new Map();
    for (const row of rows) {
        const qid = row.sp?.value?.split('/').pop();
        if (!qid) continue;
        if (!byQid.has(qid)) {
            const pt = parsePoint(row.coords?.value);
            byQid.set(qid, {
                qid,
                label: row.spLabel?.value,
                description: row.spDescription?.value,
                countryQid: row.countryQid?.value?.split('/').pop(),
                iso3: row.iso3?.value,
                lat: pt?.lat,
                lng: pt?.lng,
                establishedYear: normaliseYear(row.inception?.value),
                wikipediaUrl: row.wikiLink?.value,
                operators: new Set(),
                altLabels: row.altLabels?.value ? row.altLabels.value.split('|').filter(Boolean) : [],
            });
        }
        const rec = byQid.get(qid);
        if (row.operatorLabel?.value) rec.operators.add(row.operatorLabel.value);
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
            lat: rec.lat,
            lng: rec.lng,
            establishedYear: rec.establishedYear,
            operators: [...rec.operators],
            wikipediaUrl: rec.wikipediaUrl,
        };
    }

    const total = Object.keys(bySlug).length;
    const withCoords = Object.values(bySlug).filter(r => r.lat != null && r.lng != null).length;
    const withCountry = Object.values(bySlug).filter(r => r.country).length;
    const withOps = Object.values(bySlug).filter(r => r.operators.length > 0).length;
    const withWiki = Object.values(bySlug).filter(r => r.wikipediaUrl).length;

    console.log(`Distinct spaceports · ${total.toLocaleString()}`);
    console.log(`  with coordinates · ${withCoords.toLocaleString()}`);
    console.log(`  with country     · ${withCountry.toLocaleString()}`);
    console.log(`  with operators   · ${withOps.toLocaleString()}`);
    console.log(`  with Wikipedia   · ${withWiki.toLocaleString()}`);

    fs.writeFileSync(OUT_PATH, JSON.stringify(bySlug));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
    console.log(`Wrote ${OUT_PATH}  (${sizeKb} KB)`);
}

main().catch(err => {
    console.error('ingest_wikidata_spaceports failed:', err.message);
    process.exit(1);
});
