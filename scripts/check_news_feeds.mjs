#!/usr/bin/env node
/**
 * News feed liveness.
 *
 * The Briefing tool merges these RSS feeds. Each has a 3 s timeout so a dead
 * one cannot block the response, which is good engineering and also the reason
 * nobody noticed that several of them stopped resolving: the tool degrades
 * silently, showing fewer sources without ever saying so.
 *
 * This probes each feed the way the route does and reports what actually
 * comes back. Run · node scripts/check_news_feeds.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/app/api/space-news/route.ts'), 'utf8');
const block = src.slice(src.indexOf('const SPACE_RSS_FEEDS'), src.indexOf('export async function GET'));
const feeds = [...block.matchAll(/'(https?:\/\/[^']+)'/g)].map(m => m[1]);

/* A feed whose newest item is older than this has stopped publishing in any
 * sense a news briefing cares about. Set well beyond the route's own 30 day
 * window so a quiet agency newsroom is not mistaken for a dead one: the CSA
 * posts a handful of times a year and is a legitimate source. */
const STALE_FATAL_DAYS = 270;
/** Reported, not failed · a feed this quiet is worth a second look. */
const STALE_WARN_DAYS = 60;

/** Age in days of the most recent dated item, or null when none can be read. */
function newestItemAge(xml) {
    const entries = xml.split(/<(?:item|entry)(?=[\s>])/i).slice(1);
    let newest = null;
    for (const e of entries) {
        for (const tag of ['pubDate', 'published', 'updated', 'dc:date']) {
            const m = e.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
            if (!m) continue;
            const t = new Date(m[1].trim()).getTime();
            if (Number.isFinite(t) && (newest === null || t > newest)) newest = t;
            break;
        }
    }
    return newest === null ? null : (Date.now() - newest) / 86_400_000;
}

console.log(`probing ${feeds.length} feed(s), 8 s timeout each\n`);

/**
 * One bad response is not a dead feed.
 *
 * A live server under momentary load can return a 5xx or an empty body, and
 * this gate read that as "the feed stopped returning items" and failed the
 * build. Same mistake as reading a firewall's 404 as a missing page, and as
 * treating a temporary DNS failure as a dead domain: a single network answer
 * taken as a fact about the resource. A feed is declared dead only when it
 * refuses twice, a couple of seconds apart.
 */
/* States that are an answer, not a failure to answer · retrying them tells
 * us nothing, and the "(twice)" suffix on a merely quiet feed read as if the
 * probe had struggled to reach it. */
const SETTLED = new Set(['ok', 'BLOCK', 'SLOW', 'STALE']);

async function probeTwice(u, probe) {
    const first = await probe(u);
    if (SETTLED.has(first.state)) return first;
    await new Promise(r => setTimeout(r, 2000));
    const second = await probe(u);
    if (SETTLED.has(second.state)) return second;
    return { ...second, detail: `${second.detail} (twice)` };
}

const rows = await Promise.all(feeds.map(u => probeTwice(u, async u => {
    try {
        const r = await fetch(u, {
            redirect: 'follow',
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ALLINSPACE/1.0; +https://allinspace.xyz)' },
            signal: AbortSignal.timeout(8000),
        });
        /* 403 and 429 mean "not to you, not right now", not "gone". Several
         * publishers serve a browser from a home connection and refuse the
         * same request from a datacentre IP: JAXA answers 403 to GitHub's
         * runners while returning 20 items from a laptop. Failing CI on that
         * would train everyone to ignore the gate, which is the failure mode
         * this gate exists to prevent. */
        if (r.status === 403 || r.status === 429) return { u, state: 'BLOCK', detail: `HTTP ${r.status} · refused this client` };
        if (!r.ok) return { u, state: 'DEAD', detail: `HTTP ${r.status}` };
        const body = await r.text();
        const items = (body.match(/<item[\s>]/g) || []).length + (body.match(/<entry[\s>]/g) || []).length;
        if (!items) return { u, state: 'EMPTY', detail: `${body.length} bytes, no <item> or <entry>` };

        /* Returning items is not the same as publishing.
         *
         * This gate asked only whether a feed answers with items, and passed
         * mars.nasa.gov on every run: 200, 25 well-formed items, newest 861
         * days old. A briefing that promises live space news carried 2023
         * Curiosity stories for as long as that went unnoticed, because a
         * feed can be alive and dead at the same time and only one of those
         * was being measured.
         *
         * The route now drops anything older than its window, so a dormant
         * feed is harmless to the reader. It is still worth reporting: it
         * costs a fetch and a timeout slot on every request and it inflates
         * the source list the site shows. */
        const newest = newestItemAge(body);
        if (newest === null) return { u, state: 'ok', detail: `${items} item(s) · undated` };
        const age = Math.round(newest);
        if (age > STALE_FATAL_DAYS) return { u, state: 'STALE', detail: `${items} item(s), newest ${age}d old` };
        if (age > STALE_WARN_DAYS) return { u, state: 'SLOW', detail: `${items} item(s), newest ${age}d old` };
        return { u, state: 'ok', detail: `${items} item(s), newest ${age}d old` };
    } catch (e) {
        return { u, state: 'DEAD', detail: String(e?.cause?.code || e?.name || e).slice(0, 60) };
    }
})));

for (const r of rows.sort((a, b) => a.state.localeCompare(b.state))) {
    console.log(`  ${r.state.padEnd(5)} ${r.detail.padEnd(28)} ${r.u}`);
}
const bad = rows.filter(r => !['ok', 'BLOCK', 'SLOW', 'STALE'].includes(r.state));
const blocked = rows.filter(r => r.state === 'BLOCK');
const slow = rows.filter(r => r.state === 'SLOW');
const stale = rows.filter(r => r.state === 'STALE');
console.log(`\n${rows.filter(r => r.state === 'ok').length} of ${rows.length} live and current · ${bad.length} not returning items`
    + (blocked.length ? ` · ${blocked.length} refused this client (reported, not failed)` : '')
    + (slow.length ? ` · ${slow.length} quiet for over ${STALE_WARN_DAYS}d (reported)` : '')
    + (stale.length ? ` · ${stale.length} publishing nothing for over ${STALE_FATAL_DAYS}d` : ''));

/* --ci fails the build on a feed that has gone dead, so the silent
 * degradation that hid six of seventeen dead feeds cannot recur. A single
 * timeout is a network wobble, not a dead feed, so those are reported and
 * tolerated; an HTTP error or an empty body is not. */
if (process.argv.includes('--ci')) {
    const fatal = bad.filter(r => !/TimeoutError|AbortError|ETIMEDOUT/.test(r.detail));
    if (fatal.length) {
        console.error(`\n::error::${fatal.length} feed(s) stopped returning items. Find the new URL `
            + `or remove the feed and record why in src/components/workspace/newsSource.ts.`);
        process.exit(1);
    }
    /* A feed that answers cleanly and has published nothing in nine months
     * fails too. It is not broken, it is finished, and carrying it makes the
     * source list overstate what the briefing actually draws on. */
    if (stale.length) {
        console.error(`\n::error::${stale.length} feed(s) have published nothing for over ${STALE_FATAL_DAYS} days. `
            + `Remove them and record why in src/components/workspace/newsSource.ts, or point at a live URL.`);
        process.exit(1);
    }
    if (bad.length) console.log('(timeouts only · tolerated)');
}
