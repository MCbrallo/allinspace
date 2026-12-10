#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Wikidata SPARQL ingest  / Tier 3 treaties.
 *
 * Pulls per-treaty signatory data from Wikidata via P1891 (signatory)
 * for the eight space-law instruments tracked by the platform:
 *
 *   Outer Space Treaty 1967           · Q256608
 *   Rescue Agreement 1968             · Q742575
 *   Liability Convention 1972         · Q1367747
 *   Registration Convention 1975      · Q7309441
 *   Moon Agreement 1979               · Q281140
 *   Artemis Accords 2020              · Q94568413
 *   MTCR 1987                         · Q1072120
 *   Hague Code of Conduct 2002        · Q1566329
 *
 * QIDs verified 2026-05-26 via wbsearchentities.
 *
 * Coverage caveat
 * ----------------
 * P1891 is well-populated for the Artemis Accords (40 signatories on
 * Wikidata at time of ingest) but sparse-to-empty for the five UN
 * treaties and MTCR / HCoC. Wikidata also does not carry per-country
 * ratification status for the UN treaties (signed vs ratified vs no).
 *
 * For the UN treaties + MTCR + HCoC, src/lib/treaties.ts derives the
 * signatory list from the country dossier registry (audited_dump.json)
 * which already encodes that status per country, sourced from UNOOSA /
 * MTCR Secretariat / HCoC Secretariat. The Wikidata layer is layered
 * on top to provide signing dates where available.
 *
 * Output shape · per-treaty signatory list with optional dates:
 *
 *   {
 *     "outer-space-treaty": {
 *       qid: "Q256608",
 *       signatories: [
 *         { iso3: "USA", signedDate: "1967-01-27", ratifiedDate: "1967-10-10" },
 *         ...
 *       ]
 *     },
 *     ...
 *   }
 *
 * License · Wikidata CC0 (public domain dedication). Documented in
 * src/lib/database/PROVENANCE.md and docs/sources_treaties.md.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT_PATH = path.resolve(
    __dirname, '..', 'src', 'lib', 'database', 'treaties.wikidata.json',
);

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)';

/* Treaty slug → Wikidata QID. Slug matches FEATURED_TREATIES keys.
 * Verified via wbsearchentities 2026-05-26. */
const TREATY_QIDS = {
    'outer-space-treaty':       'Q256608',
    'rescue-agreement':         'Q742575',
    'liability-convention':     'Q1367747',
    'registration-convention':  'Q7309441',
    'moon-agreement':           'Q281140',
    'artemis-accords':          'Q94568413',
    'mtcr':                     'Q1072120',
    'hcoc':                     'Q1566329',
};

/* Query 1 · P1891 (signatory) on the treaty side.
 *   ?treaty wdt:P1891 ?country     gives the bare list
 *   ?treaty p:P1891 ?statement     lets us pick up qualifier dates
 *   ?statement pq:P585             point in time (signature date)
 * Returns one row per (treaty, country) pair, with an optional date. */
const QUERY = `
SELECT ?treaty ?country ?iso3 ?date WHERE {
  VALUES ?treaty {
    wd:Q256608 wd:Q742575 wd:Q1367747 wd:Q7309441 wd:Q281140
    wd:Q94568413 wd:Q1072120 wd:Q1566329
  }
  ?treaty p:P1891 ?st .
  ?st ps:P1891 ?country .
  OPTIONAL { ?country wdt:P298 ?iso3 . }
  OPTIONAL { ?st pq:P585 ?date . }
}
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

function normaliseDate(raw) {
    if (!raw) return undefined;
    /* Wikidata gives "1967-01-27T00:00:00Z" · keep the date part only. */
    const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : undefined;
}

async function main() {
    const data = await fetchSparql(QUERY);
    const rows = data?.results?.bindings ?? [];
    console.log(`Returned · ${rows.length.toLocaleString()} rows`);

    /* QID → slug, inverse of TREATY_QIDS. */
    const SLUG_OF = Object.fromEntries(
        Object.entries(TREATY_QIDS).map(([slug, qid]) => [qid, slug]),
    );

    const bySlug = {};
    for (const slug of Object.keys(TREATY_QIDS)) {
        bySlug[slug] = { qid: TREATY_QIDS[slug], signatories: [] };
    }

    const seen = new Set();    // dedup (treaty, country) pairs
    for (const row of rows) {
        const tqid = row.treaty?.value?.split('/').pop();
        const slug = SLUG_OF[tqid];
        if (!slug) continue;
        const iso3 = row.iso3?.value;
        if (!iso3) continue;    // skip countries that have no ISO3 on Wikidata
        const key = `${slug}|${iso3}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const sig = { iso3 };
        const d = normaliseDate(row.date?.value);
        if (d) sig.signedDate = d;
        bySlug[slug].signatories.push(sig);
    }

    /* Sort signatory lists alphabetically by iso3 for stable diffs. */
    for (const slug of Object.keys(bySlug)) {
        bySlug[slug].signatories.sort((a, b) => a.iso3.localeCompare(b.iso3));
    }

    /* Report coverage per treaty. */
    console.log('\nPer-treaty Wikidata signatory coverage:');
    for (const [slug, rec] of Object.entries(bySlug)) {
        const dated = rec.signatories.filter(s => s.signedDate).length;
        console.log(`  ${slug.padEnd(28)} · ${String(rec.signatories.length).padStart(3)} signatories · ${dated} with date`);
    }

    fs.writeFileSync(OUT_PATH, JSON.stringify(bySlug, null, 2));
    const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
    console.log(`\nWrote ${OUT_PATH}  (${sizeKb} KB)`);
}

main().catch(err => {
    console.error('ingest_treaties_wikidata failed:', err.message);
    process.exit(1);
});
