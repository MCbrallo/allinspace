#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Wikidata SPARQL ingest  fourth tier.
 *
 * Pulls structured satellite data from Wikidata for every artificial
 * satellite that has a NORAD catalog number declared. Wikidata is
 * licenced CC0 (public domain dedication), the SPARQL endpoint is
 * public and welcomes structured queries, and a single request
 * returns thousands of records · the polar opposite of scraping a
 * private hobby site (see DATA-GAPS.md for the Gunter rejection).
 *
 * Output · src/lib/database/satellites.wikidata.json keyed by NORAD.
 * Fields per record:
 *   - label            human-friendly satellite name
 *   - cospar           international designator (more precise than GCAT)
 *   - massKg           launch mass in kg (authoritative · operator-sourced)
 *   - launchDate       ISO YYYY-MM-DD
 *   - operators[]      operator org names in full (e.g. "Goddard Space
 *                      Flight Center" not the GCAT acronym "GSFC")
 *   - manufacturers[]  manufacturer org names in full
 *   - wikipediaUrl     English Wikipedia article URL when present
 *
 * Multiple rows per satellite are deduped (the same sat can list 2-3
 * operators across the partnership), kept as an array.
 *
 * Run · `npm run ingest:wikidata`
 *
 * Source · Wikidata · https://www.wikidata.org/
 *   License · CC0 1.0 (public domain dedication)
 *   Endpoint · https://query.wikidata.org/sparql
 *   Policy · https://www.wikidata.org/wiki/Wikidata:Data_access
 *   User-Agent required by the endpoint · we identify the project.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT_PATH = path.resolve(
    __dirname, '..', 'src', 'lib', 'database', 'satellites.wikidata.json',
);

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)';

/**
 * One query · returns every satellite with a NORAD id plus its
 * optional structured properties. OPTIONALs mean a missing field
 * (e.g. no manufacturer declared) does not drop the whole row.
 * `wdt:P377` is NORAD, `wdt:P247` COSPAR, `wdt:P2067` mass in kg,
 * `wdt:P619` spacecraft launch date, `wdt:P137` operator, `wdt:P176`
 * manufacturer. The wikiLink trick pulls the English Wikipedia URL
 * when an article exists.
 */
const QUERY = `
SELECT ?sat ?satLabel ?norad ?cospar ?mass ?launchDate ?operatorLabel ?manufacturerLabel ?wikiLink
WHERE {
  ?sat wdt:P377 ?norad.
  OPTIONAL { ?sat wdt:P247 ?cospar. }
  OPTIONAL { ?sat wdt:P2067 ?mass. }
  OPTIONAL { ?sat wdt:P619 ?launchDate. }
  OPTIONAL {
    ?sat wdt:P137 ?operator.
    ?operator rdfs:label ?operatorLabel.
    FILTER(LANG(?operatorLabel) = "en")
  }
  OPTIONAL {
    ?sat wdt:P176 ?manufacturer.
    ?manufacturer rdfs:label ?manufacturerLabel.
    FILTER(LANG(?manufacturerLabel) = "en")
  }
  OPTIONAL {
    ?wikiLink schema:about ?sat.
    ?wikiLink schema:isPartOf <https://en.wikipedia.org/>.
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
`;

function fetchSparql(query) {
    return new Promise((resolve, reject) => {
        const url = new URL(ENDPOINT);
        url.searchParams.set('query', query);
        const opts = {
            method: 'GET',
            headers: {
                'User-Agent': UA,
                'Accept': 'application/sparql-results+json',
            },
        };
        process.stdout.write('Querying Wikidata SPARQL ...');
        const t0 = Date.now();
        const req = https.request(url, opts, res => {
            if (res.statusCode !== 200) {
                reject(new Error(`HTTP ${res.statusCode} from Wikidata`));
                return;
            }
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const buf = Buffer.concat(chunks);
                process.stdout.write(` ${(buf.length / 1024).toFixed(0)} KB in ${Date.now() - t0} ms\n`);
                try {
                    resolve(JSON.parse(buf.toString('utf8')));
                } catch (e) {
                    reject(e);
                }
            });
            res.on('error', reject);
        });
        req.on('error', reject);
        req.end();
    });
}

/** Normalise an ISO timestamp like "2021-12-25T00:00:00Z" to a clean
 *  YYYY-MM-DD launch date. Wikidata also yields rough dates with a
 *  leading hyphen for BCE entries · those are not real satellites and
 *  get dropped. */
function normaliseDate(s) {
    if (!s || s.startsWith('-')) return undefined;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

function project(bindings) {
    const byNorad = {};
    for (const row of bindings) {
        const norad = row.norad?.value;
        if (!norad) continue;
        // NORAD ids in the SATCAT we already ship are bare integers
        // without zero-padding. Normalise so the join key matches.
        const key = String(parseInt(norad, 10));
        if (!byNorad[key]) {
            byNorad[key] = {
                norad: key,
                label: row.satLabel?.value,
                cospar: row.cospar?.value,
                massKg: row.mass?.value ? Math.round(parseFloat(row.mass.value)) : undefined,
                launchDate: normaliseDate(row.launchDate?.value),
                operators: new Set(),
                manufacturers: new Set(),
                wikipediaUrl: row.wikiLink?.value,
            };
        }
        const rec = byNorad[key];
        if (row.operatorLabel?.value)     rec.operators.add(row.operatorLabel.value);
        if (row.manufacturerLabel?.value) rec.manufacturers.add(row.manufacturerLabel.value);
        // Wikipedia link can appear on any row · keep the first non-null.
        if (!rec.wikipediaUrl && row.wikiLink?.value) rec.wikipediaUrl = row.wikiLink.value;
    }
    // Convert Sets to arrays · JSON-serialisable.
    for (const k of Object.keys(byNorad)) {
        byNorad[k].operators = [...byNorad[k].operators];
        byNorad[k].manufacturers = [...byNorad[k].manufacturers];
    }
    return byNorad;
}

async function main() {
    const data = await fetchSparql(QUERY);
    const rows = data?.results?.bindings ?? [];
    console.log(`Returned · ${rows.length.toLocaleString()} rows`);

    const byNorad = project(rows);
    const sats = Object.keys(byNorad).length;
    const withMass = Object.values(byNorad).filter(r => r.massKg != null).length;
    const withWiki = Object.values(byNorad).filter(r => r.wikipediaUrl).length;
    const withOps  = Object.values(byNorad).filter(r => r.operators.length > 0).length;

    console.log(`Deduped satellites · ${sats.toLocaleString()}`);
    console.log(`  with mass        · ${withMass.toLocaleString()}`);
    console.log(`  with Wikipedia   · ${withWiki.toLocaleString()}`);
    console.log(`  with operator(s) · ${withOps.toLocaleString()}`);

    fs.writeFileSync(OUT_PATH, JSON.stringify(byNorad));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
    console.log(`Wrote ${OUT_PATH}  (${sizeKb} KB)`);
}

main().catch(err => {
    console.error('ingest_wikidata failed:', err.message);
    process.exit(1);
});
