/* An archived capture for every dead source link, where one exists.
 *
 * 145 cited URLs are dead. A dead citation breaks the platform's promise more
 * quietly than a missing one, because the link is still there and still looks
 * like provenance. The honest repair is not to find a different page that
 * says something similar: it is to point at a capture of the document that
 * was actually cited, so the reader sees what the figure was taken from.
 *
 * Uses the CDX API, one request per URL. Not the availability endpoint: that
 * one rate-limits under load and returns an empty body when it does, which
 * reads as "never archived" and would quietly retire recoverable citations.
 * CDX answers with a row per capture or nothing at all, and a rate limit
 * comes back as an HTTP error we can tell apart from an empty result.
 *
 * Controls: a URL that is certainly archived must come back with captures,
 * and one that cannot exist must come back with none. If either fails the
 * run writes nothing, because then "no capture" means nothing.
 *
 * Run · node scripts/find_archived_sources.mjs [--limit N]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const BASELINE = path.join(ROOT, 'ci', 'dead-links.json');
const OUT = path.join(ROOT, 'docs', 'archived-sources.json');

const argv = process.argv.slice(2);
const LIMIT = Number((argv[argv.indexOf('--limit') + 1]) || 0);

const UA = 'all-in-space/1.0 (link repair; michaelcebralclase@gmail.com)';
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Returns { state, captures } where state is one of:
 *   'found'    at least one capture, newest first
 *   'none'     asked successfully, the archive holds nothing
 *   'blocked'  could not ask, so nothing may be concluded */
async function captures(url) {
    const q = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(url)}`
        + '&output=json&fl=timestamp,original,statuscode&filter=statuscode:200&collapse=timestamp:6&limit=-5';
    try {
        const r = await fetch(q, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(45000) });
        if (r.status === 429 || r.status === 503) return { state: 'blocked', why: `HTTP ${r.status}` };
        if (!r.ok) return { state: 'blocked', why: `HTTP ${r.status}` };
        const text = await r.text();
        if (!text.trim()) return { state: 'none' };
        let rows;
        try { rows = JSON.parse(text); } catch { return { state: 'blocked', why: 'CDX returned something that is not JSON' }; }
        const body = rows.slice(1);              // first row is the header
        if (!body.length) return { state: 'none' };
        return {
            state: 'found',
            captures: body.map(([ts, original]) => ({
                timestamp: ts,
                year: ts.slice(0, 4),
                url: `https://web.archive.org/web/${ts}/${original}`,
            })).reverse(),
        };
    } catch (e) {
        return { state: 'blocked', why: String(e.cause?.code || e.name).slice(0, 60) };
    }
}

// ── controls ─────────────────────────────────────────────────────────────
await sleep(700);
const mustFind = await captures('https://www.nasa.gov/');
await sleep(700);
const mustNot = await captures('https://zzqxwv-not-a-real-domain-8817.example/nothing-here');
console.log(`control · a certainly archived URL: ${mustFind.state} · an impossible one: ${mustNot.state}`);
if (mustFind.state !== 'found') { console.error('The archive did not return captures for a URL it certainly holds. Writing nothing.'); process.exit(1); }
if (mustNot.state === 'found') { console.error('The archive returned captures for a URL that cannot exist. Writing nothing.'); process.exit(1); }
console.log();

const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
let urls = base.urls;
if (LIMIT) urls = urls.slice(0, LIMIT);
console.log(`${urls.length} dead source URLs to look for in the archive\n`);

/* Checkpoint every answer as it arrives. The archive was taking fifteen
 * seconds a request when this was written and occasionally timing out, so a
 * full pass is half an hour of waiting; losing all of it to one interruption
 * would be silly. A 'blocked' result is deliberately NOT kept, because it
 * records that we could not ask rather than anything about the URL. */
const CKPT = path.join(ROOT, '.cache', 'archive-lookup.json');
fs.mkdirSync(path.dirname(CKPT), { recursive: true });
const seen = fs.existsSync(CKPT) ? JSON.parse(fs.readFileSync(CKPT, 'utf8')) : {};

const results = [];
let n = 0, reused = 0;
for (const url of urls) {
    n++;
    if (seen[url]) { results.push({ url, ...seen[url] }); reused++; continue; }
    await sleep(700);                            // the archive asks for restraint
    let r = await captures(url);
    if (r.state === 'blocked') {                 // one retry, longer pause
        await sleep(4000);
        r = await captures(url);
    }
    results.push({ url, ...r });
    if (r.state !== 'blocked') {
        seen[url] = r;
        fs.writeFileSync(CKPT, JSON.stringify(seen));
    }
    if (n % 20 === 0) console.error(`    ... ${n}/${urls.length}`);
}
if (reused) console.log(`${reused} answers reused from a previous run\n`);

const by = s => results.filter(r => r.state === s);
console.log(`── ${results.length} checked ──────────────────────────────`);
console.log(`  ${String(by('found').length).padStart(4)}  recoverable · the archive holds a capture`);
console.log(`  ${String(by('none').length).padStart(4)}  never archived`);
console.log(`  ${String(by('blocked').length).padStart(4)}  could not ask · says nothing either way`);

fs.writeFileSync(OUT, JSON.stringify({
    checkedAt: '2026-08-26',
    controls: { mustFind: mustFind.state, mustNot: mustNot.state },
    note: 'A capture is a repair for the citation, not a replacement source: it shows the reader the document the figure was taken from. "blocked" is not a finding.',
    counts: { found: by('found').length, none: by('none').length, blocked: by('blocked').length },
    results,
}, null, 1));
console.log(`\nwritten to docs/archived-sources.json`);
