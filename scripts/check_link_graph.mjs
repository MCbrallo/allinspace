#!/usr/bin/env node
/**
 * Internal link graph reachability.
 *
 * THE DEFECT. All 208 country dossiers were orphans. No server-rendered link
 * anywhere on the site pointed at any of them, and the /country index that
 * lists all 208 was itself linked from nowhere. The sitemap declared them,
 * which is a hint to a crawler, not a path through the site, and the root
 * redirects to the client-rendered workspace so there was no crawlable
 * entry point at all.
 *
 * WHAT THIS CHECKS. Starting from the public pages, follow only
 * server-rendered <a href> links and see how many of the 208 dossiers can
 * actually be reached. Fails if any is unreachable.
 *
 * Run against a running server:
 *   node scripts/check_link_graph.mjs [--base http://localhost:3000] [--ci]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const argBase = process.argv.indexOf('--base');
const BASE = argBase > -1 ? process.argv[argBase + 1] : 'http://localhost:3000';

const dump = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/lib/database/audited_dump.json'), 'utf8'));
const ALL = new Set(Object.keys(dump).map(k => `/country/${k.toLowerCase()}`));

const SEEDS = ['/sources', '/methodology', '/jurisdiction', '/terms', '/privacy', '/cookies'];
const seen = new Set(), queue = [...SEEDS];
const LINK = /href="(\/[a-z0-9/-]*)"/gi;

while (queue.length) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    let html = '';
    try {
        const r = await fetch(BASE + url, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) continue;
        html = await r.text();
    } catch { continue; }
    for (const m of html.matchAll(LINK)) {
        const href = m[1];
        if (seen.has(href)) continue;
        /* Follow the hub and the dossiers. Everything else is already seeded
         * or is the workspace, which renders its links in the browser. */
        if (href === '/country' || ALL.has(href)) queue.push(href);
    }
}

const reached = [...ALL].filter(u => seen.has(u));
const missing = [...ALL].filter(u => !seen.has(u));
console.log(`link graph · ${reached.length} of ${ALL.size} country dossiers reachable by following links from the public pages`);
if (missing.length) {
    console.error(`\n::error::${missing.length} dossier(s) unreachable: ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? ' …' : ''}`);
    if (process.argv.includes('--ci')) process.exit(1);
    process.exit(1);
}
console.log('No orphan dossiers.');
