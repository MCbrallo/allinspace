#!/usr/bin/env node
/**
 * Build the country-dossier source index.
 *
 * WHY THIS EXISTS
 *
 * `/sources` claimed the country dossiers rested on three sources. Not
 * as a rounding, as a fact: `sourceRegistry.ts` never read the dossier
 * corpus at all. Its four walkers (jurisdiction, companies, ground
 * stations, budgets) each pass a hard-coded domain literal and none of
 * them can emit 'dossier', so the only rows that carried that domain
 * were three hand-typed entries in a seventeen-row array · World Bank,
 * ITU and RSF. The same mechanism is why Launches read 0.
 *
 * `audited_dump.json` holds 208 dossiers where every field carries its
 * own {title, publisher, url, year, tier, quality, supports}. Eleven and
 * a half thousand citation objects. The page was attributing all of it
 * to three rows.
 *
 * WHAT IT EMITS
 *
 * One row per publisher, not per URL. A publisher is the thing a reader
 * recognises and can judge · "Reporters Without Borders", not four
 * separate index URLs · and it keeps the list at a length a person can
 * actually read. Each row carries its real citation count, its most
 * cited URL, its host, the tiers it was recorded at, and a few example
 * countries.
 *
 * SELF CITATION
 *
 * The corpus cites allinspace.xyz over a thousand times: the platform's
 * own research passes, recorded as sources like any other. That is a
 * real part of where the dossiers come from and hiding it would be the
 * dishonest choice. It is also not a primary source, and letting it sit
 * in a list headed "primary sources" · at the top, since the list sorts
 * by weight · would be a different kind of dishonest. It is flagged
 * `selfResearch` here and the page keeps it apart and out of the count.
 *
 * Run: node scripts/build_dossier_sources.mjs [--check]
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DUMP = join(ROOT, 'src/lib/database/audited_dump.json');
const OUT = join(ROOT, 'src/lib/database/dossierSources.index.json');

/** Hosts that are this platform writing about itself. */
const SELF_HOSTS = new Set(['allinspace.xyz', 'www.allinspace.xyz']);

function host(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); }
    catch { return ''; }
}

/** Collapse the spellings of one publisher onto one key. Deliberately
 *  light: case and surrounding punctuation only. Guessing that two
 *  differently spelled organisations are the same one is how a source
 *  list starts lying. */
function publisherKey(name, h) {
    const n = String(name || '').trim().replace(/\s+/g, ' ');
    if (!n) return `host:${h}`;
    return n.toLowerCase().replace(/[.,;:]+$/, '');
}

function walk(node, visit) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const v of node) walk(v, visit); return; }
    if (typeof node.url === 'string' && /^https?:\/\//i.test(node.url) && (node.title || node.publisher)) {
        visit(node);
    }
    for (const v of Object.values(node)) walk(v, visit);
}

function build() {
    const dump = JSON.parse(readFileSync(DUMP, 'utf8'));
    /** key -> row */
    const byPublisher = new Map();
    let citations = 0;

    for (const [iso3, country] of Object.entries(dump)) {
        walk(country, (c) => {
            const h = host(c.url);
            if (!h) return;
            citations += 1;
            const key = publisherKey(c.publisher, h);
            let row = byPublisher.get(key);
            if (!row) {
                row = {
                    publisher: (c.publisher || h).trim(),
                    host: h,
                    cites: 0,
                    urls: new Map(),
                    countries: new Set(),
                    tiers: new Set(),
                    selfResearch: SELF_HOSTS.has(h),
                };
                byPublisher.set(key, row);
            }
            row.cites += 1;
            row.urls.set(c.url, (row.urls.get(c.url) || 0) + 1);
            row.countries.add(iso3);
            if (Number.isFinite(c.tier)) row.tiers.add(c.tier);
            /* A publisher can appear under more than one host (an index
             * page and a data portal). Keep the one it is cited from
             * most, so the row's link is its commonest home. */
            if (SELF_HOSTS.has(h)) row.selfResearch = true;
        });
    }

    const rows = [...byPublisher.values()].map(r => {
        const topUrl = [...r.urls.entries()].sort((a, b) => b[1] - a[1])[0][0];
        return {
            publisher: r.publisher,
            url: topUrl,
            host: host(topUrl) || r.host,
            cites: r.cites,
            urlCount: r.urls.size,
            countries: [...r.countries].sort().slice(0, 5),
            countryCount: r.countries.size,
            tier: r.tiers.size ? Math.min(...r.tiers) : null,
            ...(r.selfResearch ? { selfResearch: true } : {}),
        };
    }).sort((a, b) => b.cites - a.cites || a.publisher.localeCompare(b.publisher));

    return {
        generatedAt: new Date().toISOString().slice(0, 10),
        source: 'src/lib/database/audited_dump.json',
        countries: Object.keys(dump).length,
        citations,
        publishers: rows.length,
        rows,
    };
}

const built = build();
const json = JSON.stringify(built, null, 1) + '\n';

if (process.argv.includes('--check')) {
    let current = '';
    try { current = readFileSync(OUT, 'utf8'); } catch { /* not built yet */ }
    /* generatedAt moves every day and says nothing about the data, so
     * the gate compares everything else. */
    const strip = (t) => t.replace(/"generatedAt": "[^"]*",?\n?/, '');
    if (strip(current) !== strip(json)) {
        console.error('dossier source index is stale · run: node scripts/build_dossier_sources.mjs');
        process.exit(1);
    }
    console.log(`dossier source index · up to date (${built.publishers} publishers, ${built.citations} citations)`);
    process.exit(0);
}

writeFileSync(OUT, json);
const self = built.rows.filter(r => r.selfResearch);
console.log(`dossier source index · ${built.publishers} publishers from ${built.citations} citations across ${built.countries} dossiers`);
console.log(`  external: ${built.publishers - self.length} publishers`);
console.log(`  own research: ${self.length} row(s), ${self.reduce((n, r) => n + r.cites, 0)} citations`);
console.log(`  top: ${built.rows.slice(0, 5).map(r => `${r.publisher} (${r.cites})`).join(', ')}`);
