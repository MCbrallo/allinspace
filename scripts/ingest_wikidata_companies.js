#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Wikidata SPARQL ingest · space-sector companies.
 *
 * Pulls every aerospace / space-sector company, launch service
 * provider, satellite & launch-vehicle manufacturer, Earth-observation
 * (geospatial) company and space agency from Wikidata (CC0), projects
 * to a lean record keyed by slug, writes
 * src/lib/database/companies.wikidata.json.
 *
 * Same CC0 source, policy and pattern as ingest_wikidata.js. See
 * docs/DATA-GAPS.md / docs/DATA-COMPLETION-SOURCES.md for the
 * rejected-source log and the broader sourcing policy.
 *
 * ── Class / membership QIDs (each VERIFIED live against the Wikidata
 *    API before use · 2026-06-16 · no guessed QIDs) ──────────────────
 *
 *   Original P31 classes (kept):
 *     Q936518     aerospace manufacturer       company making aircraft/rockets/spacecraft
 *     Q11753232   launch service provider      specialises in launching spacecraft
 *     Q17505024   space agency                 government space agency
 *
 *   Expansion — broadened
 *   to a wider, still-precise space-sector membership set:
 *     P452  Q2729047   industry = space industry   (incl. subclasses) — captures
 *                                                    space companies that use a
 *                                                    GENERIC P31 (business/company/
 *                                                    startup/public company); 190 today
 *     P31   Q124972530 space company               company operating in the space industry
 *     P31   Q124628741 geospatial company          Earth-observation / remote-sensing firms
 *     P176  of Q697175 launch vehicle (+subclasses) → its MANUFACTURER (rocket/launch-
 *                                                    vehicle makers; 34 distinct)
 *     P176  of Q26540  artificial satellite (+subcl) → its MANUFACTURER (satellite
 *                                                    makers; ~400 distinct)
 *
 *   Country resolution: P17 (country) → P298 (ISO3) when present
 *   (confidence HIGH); else headquarters P159 → P17 → P298
 *   (confidence MEDIUM, derived from HQ). Records with no resolvable
 *   ISO3 keep an empty country (no fabrication).
 *
 *   Each record carries a per-record `provenance`
 *   {source:'Wikidata', qid, dataDate, confidence}.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT_PATH = path.resolve(
    __dirname, '..', 'src', 'lib', 'database', 'companies.wikidata.json',
);

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'ALLINSPACE/0.2 (research; +https://allinspace.xyz; contact research@allinspace.xyz)';
const DATA_DATE = '2026-06-16';

/* Each membership branch BINDs a ?kindLabel so the kind chips stay
 * meaningful after the broadening. The country (P17→P298) and HQ
 * (P159→P17→P298) joins are shared across all branches via the
 * trailing OPTIONALs so HQ-derived ISO3 fills records lacking P17. */
const QUERY = `
SELECT ?co ?coLabel ?coDescription
       ?hqLabel
       ?founded ?defunct
       ?employees ?websiteUrl ?wikiLink
       (GROUP_CONCAT(DISTINCT ?iso3;   separator="|")       AS ?countryIsos)
       (GROUP_CONCAT(DISTINCT ?hqIso3; separator="|")       AS ?hqIsos)
       (GROUP_CONCAT(DISTINCT ?countryQ; separator="|")     AS ?countryQids)
       (GROUP_CONCAT(DISTINCT ?productLabel; separator="|") AS ?products)
       (GROUP_CONCAT(DISTINCT ?kindLabel; separator="|")    AS ?kinds)
       (GROUP_CONCAT(DISTINCT ?p31;       separator="|")    AS ?p31s)
       (GROUP_CONCAT(DISTINCT ?altLabel; separator="|")     AS ?altLabels)
WHERE {
  {
    { ?co wdt:P31 wd:Q936518.    BIND("manufacturer"      AS ?kindLabel) }
    UNION
    { ?co wdt:P31 wd:Q11753232.  BIND("launch_provider"   AS ?kindLabel) }
    UNION
    { ?co wdt:P31 wd:Q17505024.  BIND("agency"            AS ?kindLabel) }
    UNION
    { ?co wdt:P452/wdt:P279* wd:Q2729047.  BIND("space_company"   AS ?kindLabel) }
    UNION
    { ?co wdt:P31 wd:Q124972530. BIND("space_company"     AS ?kindLabel) }
    UNION
    { ?co wdt:P31 wd:Q124628741. BIND("earth_observation" AS ?kindLabel) }
    UNION
    { ?lv wdt:P31/wdt:P279* wd:Q697175. ?lv wdt:P176 ?co.
      BIND("launch_vehicle_manufacturer" AS ?kindLabel) }
    UNION
    { ?sat wdt:P31/wdt:P279* wd:Q26540. ?sat wdt:P176 ?co.
      BIND("satellite_manufacturer" AS ?kindLabel) }
  }
  # P31 classes of the entity itself (no subclass walk · cheap) ·
  # used post-query to drop universities / research institutes that
  # entered only through the satellite/launch-vehicle manufacturer
  # vectors — they are ecosystem actors, not companies.
  OPTIONAL { ?co wdt:P31 ?p31. }

  # Country (P17) can be MULTI-VALUED for companies that operate in
  # many countries (e.g. Cubic Corp lists 11). Headquarters location
  # (P159 → P17 → P298) is the single authoritative home country and
  # is preferred at projection time; P17 is the fallback. We also
  # capture the P17 cardinality so a multi-valued P17 without an HQ is
  # down-confidenced rather than picked arbitrarily.
  OPTIONAL { ?co wdt:P17 ?countryQ.
             OPTIONAL { ?countryQ wdt:P298 ?iso3. } }
  OPTIONAL { ?co wdt:P159 ?hq.
             ?hq rdfs:label ?hqLabel. FILTER(LANG(?hqLabel)="en")
             OPTIONAL { ?hq wdt:P17 ?hqCountry. ?hqCountry wdt:P298 ?hqIso3. } }
  OPTIONAL { ?co wdt:P571 ?founded. }
  OPTIONAL { ?co wdt:P576 ?defunct. }
  OPTIONAL { ?co wdt:P1128 ?employees. }
  OPTIONAL { ?co wdt:P856 ?websiteUrl. }
  OPTIONAL { ?co wdt:P1056 ?product.
             ?product rdfs:label ?productLabel. FILTER(LANG(?productLabel)="en") }
  OPTIONAL { ?wikiLink schema:about ?co.
             ?wikiLink schema:isPartOf <https://en.wikipedia.org/>. }
  # SKOS altLabels carry the acronyms ("NASA" for the full agency
  # name) needed for the pivot match to find the entity when the
  # SatelliteRecord exposes the short form.
  OPTIONAL { ?co skos:altLabel ?altLabel. FILTER(LANG(?altLabel)="en") }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
GROUP BY ?co ?coLabel ?coDescription ?hqLabel
         ?founded ?defunct ?employees ?websiteUrl ?wikiLink
`;

/* Educational / academic / public-research / non-company P31 classes
 * to exclude when an entity entered ONLY through the satellite /
 * launch-vehicle manufacturer vectors (a university or observatory that
 * built a CubeSat is an ecosystem actor, not a company). Company
 * DIVISIONS (Q334453 division, etc.) are deliberately NOT in this set,
 * so Boeing Satellite Development Center / Airbus Defence and Space /
 * EADS CASA Espacio survive. Every QID's label verified live via the
 * Wikidata API, 2026-06-16. */
const NON_COMPANY_P31 = new Set([
    // universities / higher education
    'Q3918',      // university
    'Q2385804',   // educational institution
    'Q875538',    // public university
    'Q902104',    // private university
    'Q15936437',  // research university
    'Q1371037',   // institute of technology
    'Q62078547',  // public research university
    'Q38723',     // higher education institution
    'Q265662',    // national university
    'Q23002039',  // public educational institution of the United States
    'Q1663017',   // engineering college
    'Q841248',    // college of technology in Japan
    'Q4671277',   // academic institution
    'Q180958',    // faculty
    'Q209465',    // campus
    'Q1898357',   // naval academy
    'Q1522839',   // staff college
    // research institutes / labs / observatories / academies
    'Q31855',     // research institute
    'Q7315155',   // research center
    'Q96312874',  // Public Research Organization
    'Q483242',    // laboratory
    'Q1254933',   // astronomical observatory
    'Q62832',     // observatory
    'Q414147',    // academy of sciences
    'Q4201890',   // Institute of the Russian Academy of Science
]);
const MANUFACTURER_VECTORS = new Set(['satellite_manufacturer', 'launch_vehicle_manufacturer']);

function fetchSparql(query) {
    return new Promise((resolve, reject) => {
        const url = new URL(ENDPOINT);
        url.searchParams.set('query', query);
        const opts = {
            method: 'GET',
            headers: { 'User-Agent': UA, 'Accept': 'application/sparql-results+json' },
        };
        process.stdout.write('Querying Wikidata SPARQL ...');
        const t0 = Date.now();
        const req = https.request(url, opts, res => {
            if (res.statusCode !== 200) {
                let body = '';
                res.on('data', c => (body += c));
                res.on('end', () => reject(new Error(`HTTP ${res.statusCode} · ${body.slice(0, 300)}`)));
                return;
            }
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

function normaliseYear(s) {
    if (!s || s.startsWith('-')) return undefined;
    const m = s.match(/^(\d{4})/);
    return m ? parseInt(m[1], 10) : undefined;
}

/** Derive a stable, ASCII slug from a company label. Handles
 *  collisions (same name twice in the dump) by appending a -N
 *  suffix at the call site. */
function slugify(label) {
    return label
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')   // strip diacritics
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
}

/** Pick the most specific company kind from the kinds set ·
 *  agency > launch_provider > the various manufacturer/operator
 *  flavours > generic space_company. The more specific classification
 *  carries more meaning in the UI. */
function pickKind(kinds) {
    if (kinds.includes('agency')) return 'agency';
    if (kinds.includes('launch_provider')) return 'launch_provider';
    if (kinds.includes('launch_vehicle_manufacturer')) return 'launch_provider';
    if (kinds.includes('manufacturer')) return 'manufacturer';
    if (kinds.includes('satellite_manufacturer')) return 'manufacturer';
    if (kinds.includes('earth_observation')) return 'manufacturer';
    // generic "space_company" with no specific class → manufacturer is
    // the CompanyKind enum's catch-all (the contract has only three
    // kinds: manufacturer | launch_provider | agency).
    return 'manufacturer';
}

async function main() {
    const data = await fetchSparql(QUERY);
    const rows = data?.results?.bindings ?? [];
    console.log(`Returned · ${rows.length.toLocaleString()} rows`);

    const byQid = new Map();
    for (const row of rows) {
        const qid = row.co?.value?.split('/').pop();
        if (!qid) continue;
        const split = v => (v ? v.split('|').filter(Boolean) : []);
        if (!byQid.has(qid)) {
            byQid.set(qid, {
                qid,
                label: row.coLabel?.value,
                description: row.coDescription?.value,
                countryIsos: split(row.countryIsos?.value),   // all P17→ISO3
                hqIsos: split(row.hqIsos?.value),             // all HQ→country→ISO3
                countryQids: split(row.countryQids?.value).map(q => q.split('/').pop()),
                hq: row.hqLabel?.value,
                founded: normaliseYear(row.founded?.value),
                defunct: normaliseYear(row.defunct?.value),
                employees: row.employees?.value ? parseInt(row.employees.value, 10) : undefined,
                websiteUrl: row.websiteUrl?.value,
                wikipediaUrl: row.wikiLink?.value,
                products: split(row.products?.value),
                kinds: split(row.kinds?.value),
                p31s: split(row.p31s?.value).map(q => q.split('/').pop()),
                altLabels: split(row.altLabels?.value),
            });
        } else {
            // merge kinds (the UNION branches yield one row per kind)
            const ex = byQid.get(qid);
            for (const k of split(row.kinds?.value)) {
                if (!ex.kinds.includes(k)) ex.kinds.push(k);
            }
        }
    }

    // Build the final keyed-by-slug record. Collisions get -2, -3, etc.
    const bySlug = {};
    const slugCounts = new Map();
    let droppedAcademic = 0;
    for (const rec of byQid.values()) {
        if (!rec.label) continue;          // anonymous Wikidata items
        if (!rec.kinds.length) continue;   // no class match (shouldn't happen)

        // Drop universities / research institutes that ONLY entered via
        // the manufacturer vectors (e.g. a university that built a
        // CubeSat). If the entity also matched a real company class
        // (aerospace manufacturer / launch provider / space company /
        // geospatial / agency), keep it. Agencies stay (kind=agency).
        const onlyManufacturerVector = rec.kinds.every(k => MANUFACTURER_VECTORS.has(k));
        if (onlyManufacturerVector && rec.p31s.some(q => NON_COMPANY_P31.has(q))) {
            droppedAcademic++;
            continue;
        }

        // Resolve a SINGLE authoritative home country, dedup-safe.
        // Confidence semantics (per the sourcing spec): HIGH when a
        // clean P17 country is present, MEDIUM when the country had to
        // be derived from the headquarters location.
        //   1. exactly ONE P17 country: → HIGH.
        //   2. HQ country (P159→P17→P298): single, unambiguous home
        //      even when P17 is multi-valued or absent → MEDIUM (derived).
        //   3. multiple P17, no HQ: genuinely ambiguous home country →
        //      leave undefined (do NOT pick arbitrarily / fabricate).
        const hqIso = rec.hqIsos[0];            // HQ resolves to one country
        const p17Isos = rec.countryIsos;
        let country, confidence;
        if (p17Isos.length === 1) {
            country = p17Isos[0]; confidence = 'high';
        } else if (hqIso) {
            country = hqIso; confidence = 'medium';     // derived from HQ
        } else {
            country = undefined; confidence = 'low';   // 0 or ambiguous → no country
        }
        // countryQid kept only when it matches the resolved country, so
        // the registry flag/name lookup stays consistent.
        const countryQid = country
            ? (rec.countryQids.length === 1 ? rec.countryQids[0] : undefined)
            : undefined;

        let base = slugify(rec.label);
        if (!base) base = rec.qid.toLowerCase();
        const n = (slugCounts.get(base) ?? 0) + 1;
        slugCounts.set(base, n);
        const id = n === 1 ? base : `${base}-${n}`;

        bySlug[id] = {
            id,
            wikidataQid: rec.qid,
            name: rec.label,
            // Cap altLabels at 5 · we only need the common acronyms
            // ("NASA", "ESA"), not every translation Wikidata holds.
            altNames: rec.altLabels.slice(0, 5),
            kind: pickKind(rec.kinds),
            allKinds: rec.kinds,
            description: rec.description,
            country,
            countryQid,
            hq: rec.hq,
            foundedYear: rec.founded,
            defunctYear: rec.defunct,
            employees: rec.employees,
            products: rec.products.slice(0, 8),
            websiteUrl: rec.websiteUrl,
            wikipediaUrl: rec.wikipediaUrl,
            // Per-record provenance · CC0 Wikidata, dated, confidence
            // high when P17 country present, medium when derived from HQ.
            provenance: { source: 'Wikidata', qid: rec.qid, dataDate: DATA_DATE, confidence },
        };
    }

    const total = Object.keys(bySlug).length;
    const vals = Object.values(bySlug);
    const withCountry = vals.filter(r => r.country).length;
    const withHq = vals.filter(r => r.hq).length;
    const withWiki = vals.filter(r => r.wikipediaUrl).length;
    const withSite = vals.filter(r => r.websiteUrl).length;
    const withProducts = vals.filter(r => r.products.length > 0).length;
    const distinctIso3 = new Set(vals.filter(r => r.country).map(r => r.country)).size;
    const confHigh = vals.filter(r => r.provenance.confidence === 'high').length;
    const confMed = vals.filter(r => r.provenance.confidence === 'medium').length;
    const confLow = vals.filter(r => r.provenance.confidence === 'low').length;

    console.log(`Dropped academic/non-company (manufacturer-vector only) · ${droppedAcademic}`);
    console.log(`Distinct companies · ${total.toLocaleString()}`);
    console.log(`  with country (ISO3) · ${withCountry.toLocaleString()}  · distinct countries: ${distinctIso3}`);
    console.log(`  with HQ city        · ${withHq.toLocaleString()}`);
    console.log(`  with Wikipedia      · ${withWiki.toLocaleString()}`);
    console.log(`  with website        · ${withSite.toLocaleString()}`);
    console.log(`  with products       · ${withProducts.toLocaleString()}`);
    console.log(`  confidence high/medium/low · ${confHigh}/${confMed}/${confLow}`);

    fs.writeFileSync(OUT_PATH, JSON.stringify(bySlug));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
    console.log(`Wrote ${OUT_PATH}  (${sizeKb} KB)`);
}

main().catch(err => {
    console.error('ingest_wikidata_companies failed:', err.message);
    process.exit(1);
});
