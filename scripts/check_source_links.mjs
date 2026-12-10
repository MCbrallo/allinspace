#!/usr/bin/env node
/**
 * Source link liveness check.
 *
 * WHY. The platform's promise is that every figure links its source. A source
 * link that 404s breaks that promise more quietly than a missing one, because
 * the citation is still there and still looks like provenance. The audit found
 * 104 dead URLs across the corpora, including one cited by all 208 dossiers
 * (mtcr.info/partners, a 404 since the site moved to www.mtcr.info/en/...).
 *
 * WHAT IT CHECKS. Every distinct source URL rendered to a user: the dossier
 * dump, the jurisdiction profiles, the featured registries and the source
 * registry module. HEAD first, GET on fallback, redirects followed.
 *
 * WHAT COUNTS AS DEAD. Only 404, 410 and DNS failure. 403 and 429 are
 * reported separately as UNKNOWN and never fail the run: plenty of official
 * sites (OECD, UNOOSA, RSF) block automated agents while being perfectly
 * alive in a browser, and failing CI on those would train everyone to ignore
 * the gate. Timeouts are unknown too.
 *
 * THE BASELINE. Around 200 URLs are already dead, and a gate that fails on
 * all of them from day one is a gate everyone learns to skip. So this works
 * like the eslint ratchet the repo already uses: ci/dead-links.json records
 * the known dead set, the run fails only on a URL that is NEWLY dead, and the
 * baseline is only ever allowed to shrink. Repairing the backlog is separate
 * work; stopping the bleeding is this.
 *
 * Run · node scripts/check_source_links.mjs [--all] [--json] [--write-baseline]
 *       default samples 120 URLs so it is cheap enough for CI;
 *       --all checks every distinct URL.
 * Exits 1 on a dead URL that is not in the baseline.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const ALL = process.argv.includes('--all');
const AS_JSON = process.argv.includes('--json');

const TARGETS = [
    'src/lib/database/audited_dump.json',
    'src/lib/database/treaties.wikidata.json',
    'src/lib/database/featuredTreaties.ts',
    'src/lib/database/featuredLaunches.ts',
    'src/lib/sourceRegistry.ts',
    'src/lib/budgetData.ts',
    'src/lib/groundStations.ts',
];
/* Read the profile directory rather than listing the groups by hand. The
 * hardcoded list stopped at M, so groupN, the seven profiles promoted from
 * skeleton tier in August, was never link-checked at all: 71 source URLs
 * outside the gate because a letter was missing from an array. A gate that
 * only covers the files someone remembered to add is not a gate. */
for (const f of fs.readdirSync(path.join(ROOT, 'src/lib/jurisdiction/profiles')).sort()) {
    if (f.endsWith('.ts')) TARGETS.push(`src/lib/jurisdiction/profiles/${f}`);
}

/* A closing bracket ends a url in prose but not in a Wikipedia title.
 * Excluding ")" outright cut https://en.wikipedia.org/wiki/Ohsumi_(satellite)
 * down to ..._(satellite, which then failed to fetch and was recorded in
 * ci/dead-links.json as a dead page. Three baseline entries were that,
 * not dead links: half a url used as evidence that the data is broken.
 *
 * So brackets are allowed inside, and a trailing run of them is trimmed
 * back until they balance, which is what autolinkers do and what makes
 * "(see https://x.org/a)" and ".../Ohsumi_(satellite)" both come out
 * right. */
const URL_RAW = /https?:\/\/[^\s"'`<>\\]+/g;
const balance = u => {
    let s = u.replace(/[.,;:]+$/, '');
    while (s.endsWith(')') && (s.match(/\(/g) ?? []).length < (s.match(/\)/g) ?? []).length) s = s.slice(0, -1);
    return s;
};
const urls = new Map(); // url -> Set(file)

for (const rel of TARGETS) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, 'utf8');
    for (const raw of text.match(URL_RAW) || []) {
        const u = balance(raw);
        /* Template literals are not URLs. `https://www.wikidata.org/wiki/${...}`
         * was being probed as written and reported dead, which it is, as a
         * string that never reaches a user in that form. */
        if (u.includes('${')) continue;
        if (!urls.has(u)) urls.set(u, new Set());
        urls.get(u).add(rel);
    }
}

let list = [...urls.keys()].sort();
if (!ALL) {
    /* Deterministic spread rather than a random sample, so the same run is
     * repeatable and a fix is verifiable. */
    const step = Math.max(1, Math.floor(list.length / 120));
    list = list.filter((_, i) => i % step === 0).slice(0, 120);
}

const dead = [], unknown = [];
let ok = 0;

async function probe(u) {
    const opts = {
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ALLINSPACE-linkcheck/1.0)' },
        signal: AbortSignal.timeout(20000),
    };
    try {
        let r = await fetch(u, { ...opts, method: 'HEAD' });
        if (r.status === 405 || r.status === 501) r = await fetch(u, { ...opts, method: 'GET' });
        if (r.status === 404 || r.status === 410) {
            /* Do not believe a 404 on the first try.
             *
             * gob.mx answers the SAME url with 200 to a request carrying no
             * User-Agent, 403 to this checker's identified one, and 404 to
             * GitHub's runners. A firewall that returns 404 is indistinguishable
             * from a missing page by status code alone, and CI failed on a live
             * Mexican foreign-ministry page because of it. So a 404 is retried
             * once with no User-Agent at all, which is not pretending to be
             * anything, just asking again more plainly. Only a second refusal
             * counts as dead. */
            const bare = { redirect: 'follow', signal: AbortSignal.timeout(20000) };
            try {
                const again = await fetch(u, { ...bare, method: 'GET' });
                if (again.ok) { ok++; return; }
                if (again.status === 403 || again.status === 429) { unknown.push({ u, status: `${r.status} then ${again.status}` }); return; }
            } catch { /* fall through to dead */ }
            dead.push({ u, status: r.status });
            return;
        }
        if (r.status === 403 || r.status === 429) { unknown.push({ u, status: r.status }); return; }
        ok++;
    } catch (e) {
        const msg = String(e?.cause?.code || e?.name || e);
        /* ENOTFOUND is NXDOMAIN: the name does not exist, which is as dead as
         * a link gets. EAI_AGAIN is the opposite, "temporary failure in name
         * resolution", and it was being treated as identical. That failed CI
         * on sudantv.sd, a domain that resolves perfectly well from another
         * network a minute later. Everything else here is a connection that
         * did not complete, which says nothing about whether the page exists.
         * All of it is reported and none of it fails the run. */
        if (/ENOTFOUND/.test(msg)) dead.push({ u, status: msg });
        else unknown.push({ u, status: msg });
    }
}

/* Bounded concurrency · be a polite client to other people's servers. */
const queue = [...list];
await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) await probe(queue.shift());
}));

if (AS_JSON) {
    console.log(JSON.stringify({ checked: list.length, ok, dead, unknown }, null, 1));
} else {
    console.log(`source links · checked ${list.length} of ${urls.size} distinct${ALL ? '' : ' (sample; pass --all for every URL)'}`);
    console.log(`  ok ${ok} · dead ${dead.length} · unknown ${unknown.length} (403/429/timeout, not failed)`);
    for (const d of dead) {
        console.log(`  DEAD ${d.status} · ${d.u}`);
        for (const f of urls.get(d.u) || []) console.log(`        cited in ${f}`);
    }
}

/* -- Baseline ---------------------------------------------------------- */
const BASELINE = path.join(ROOT, 'ci', 'dead-links.json');
const WRITE = process.argv.includes('--write-baseline');
const NL = String.fromCharCode(10);

if (WRITE) {
    fs.mkdirSync(path.dirname(BASELINE), { recursive: true });
    const body = JSON.stringify({
        note: 'Known dead source URLs. This list may only shrink. A URL that is dead and NOT '
            + 'listed here fails the check. Repair entries and remove them from this file.',
        generated: new Date().toISOString().slice(0, 10),
        urls: dead.map(d => d.u).sort(),
    }, null, 1);
    fs.writeFileSync(BASELINE, body + NL);
    console.log(NL + 'baseline written · ' + dead.length + ' known dead URL(s) -> ci/dead-links.json');
    process.exit(0);
}

let known = new Set();
if (fs.existsSync(BASELINE)) {
    try { known = new Set(JSON.parse(fs.readFileSync(BASELINE, 'utf8')).urls || []); } catch { /* ignore */ }
}
const fresh = dead.filter(d => !known.has(d.u));
const healed = [...known].filter(u => list.includes(u) && !dead.some(d => d.u === u));

if (healed.length) {
    console.log(NL + healed.length + ' baseline URL(s) now resolve · remove them from ci/dead-links.json');
}
if (fresh.length) {
    console.error(NL + fresh.length + ' NEWLY dead URL(s) · not in the baseline:');
    for (const f of fresh) console.error('  ' + f.status + ' · ' + f.u);
    process.exit(1);
}
console.log(NL + 'No newly dead source links.');
process.exit(0);
