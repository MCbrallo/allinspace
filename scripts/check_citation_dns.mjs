#!/usr/bin/env node
/**
 * Does every cited hostname exist at all?.
 *
 * WP7a turned up ecuadorencifras.gob.pe, carrying three Ecuadorian
 * citations on a hostname that has never existed: the citation meant
 * .ec and someone typed .pe. Nothing in the pipeline could catch that,
 * because every reachability check this programme has run so far has
 * been an HTTP fetch, and a fetch failure is ambiguous. A 403 means the
 * site refused us. A timeout means very little. Seven false negatives
 * this week came from reading those as absence.
 *
 * A name that does not resolve is different in kind. NXDOMAIN is not a
 * refusal, a rate limit or a geoblock; it is the public DNS saying the
 * name has no owner. That is the one signal in this whole programme
 * that can be read as real absence, so it is worth sweeping for.
 *
 * ── THE CONTROL THAT MATTERS ─────────────────────────────────────────
 *
 * A good control here is not the live host. It is the dead one. Many
 * consumer resolvers, captive portals and ISP "search" services answer
 * every query, including nonsense, with an address of their own. Under
 * one of those, a sweep for NXDOMAIN returns a clean zero and looks
 * like proof that every citation is fine. So a name that must not
 * resolve is queried first, and if it does resolve the sweep refuses to
 * write anything at all.
 *
 * A single NXDOMAIN is also not enough on its own: resolvers fail
 * transiently. Each failing name is retried against a second and third
 * resolver before it is recorded.
 *
 * Run · node scripts/check_citation_dns.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const DUMP = path.join(HERE, '..', 'src', 'lib', 'database', 'audited_dump.json');
const OUT = path.join(HERE, 'data', 'dns_sweep_2026-08-25.json');
const dump = JSON.parse(fs.readFileSync(DUMP, 'utf8'));

/* every hostname anyone is cited by, with the citations riding on it */
const hosts = {};
for (const [iso, c] of Object.entries(dump)) {
    const walk = (node, p) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) return node.forEach(x => walk(x, p));
        if (typeof node.url === 'string' && /^https?:/.test(node.url)) {
            try {
                const h = new URL(node.url).hostname.replace(/^www\./, '');
                const g = (hosts[h] ??= { host: h, n: 0, isos: new Set(), titles: new Set(), paths: new Set() });
                g.n++; g.isos.add(iso);
                const t = String(node.title ?? node.label ?? '').trim();
                if (t) g.titles.add(t.slice(0, 70));
                g.paths.add(p.replace(/\.\d+/g, ''));
            } catch { }
        }
        for (const [k, v] of Object.entries(node)) walk(v, p ? p + '.' + k : k);
    };
    walk(c, '');
}
const names = Object.keys(hosts).sort();
console.log(`distinct cited hostnames · ${names.length} carrying ${Object.values(hosts).reduce((s, g) => s + g.n, 0)} citations`);

/* controls · one name that must resolve, one that must not */
const RESOLVERS = [null, ['1.1.1.1'], ['8.8.8.8']];
async function lookup(name, at) {
    const r = new dns.Resolver();
    if (at) r.setServers(at);
    const q = at ? r : dns;
    try { const a = await q.resolve4(name); return { ok: a.length > 0, code: null }; }
    catch (e) {
        if (e.code === 'ENODATA') {                      // no A record, but the name exists
            try { await (at ? r : dns).resolve6(name); return { ok: true, code: null }; }
            catch (e6) { return { ok: false, code: e6.code }; }
        }
        return { ok: false, code: e.code };
    }
}

const MUST_RESOLVE = 'nasa.gov';
const MUST_NOT = 'no-such-host-allinspace-control-6f3a9c.example.invalid';
const alive = await lookup(MUST_RESOLVE);
const dead = await lookup(MUST_NOT);
console.log(`control · ${MUST_RESOLVE} resolves ${alive.ok} · ${MUST_NOT} resolves ${dead.ok} (${dead.code})`);
if (!alive.ok) { console.error('The resolver cannot reach DNS at all. Writing nothing.'); process.exit(1); }
if (dead.ok) {
    console.error('A name that cannot exist resolved anyway, so this resolver answers everything '
        + 'and a sweep for NXDOMAIN would return a meaningless zero. Writing nothing.');
    process.exit(1);
}

/* the sweep */
const results = [];
let done = 0, gone = 0, other = 0;
const queue = [...names];
async function worker() {
    while (queue.length) {
        const name = queue.shift();
        let verdict = 'resolves', code = null;
        const first = await lookup(name);
        if (!first.ok) {
            /* never trust one resolver on a negative */
            const second = await lookup(name, RESOLVERS[1]);
            const third = second.ok ? null : await lookup(name, RESOLVERS[2]);
            if (!second.ok && !third.ok) {
                code = first.code;
                verdict = (first.code === 'ENOTFOUND' || first.code === 'ENODATA') ? 'does_not_exist' : 'resolver_error';
                verdict === 'does_not_exist' ? gone++ : other++;
            }
        }
        const g = hosts[name];
        results.push({
            host: name, verdict, code, citations: g.n,
            countries: [...g.isos], titles: [...g.titles].slice(0, 4), paths: [...g.paths].slice(0, 4),
        });
        if (++done % 200 === 0) console.error(`  ${done}/${names.length} · missing ${gone} · resolver errors ${other}`);
    }
}
await Promise.all(Array.from({ length: 12 }, worker));

results.sort((a, b) => b.citations - a.citations);
fs.writeFileSync(OUT, JSON.stringify(results.filter(r => r.verdict !== 'resolves'), null, 1));

console.log(`\n${done} hostnames queried`);
console.log(`  resolve                       · ${done - gone - other}`);
console.log(`  do not exist (three resolvers)· ${gone}`);
console.log(`  resolver error, inconclusive  · ${other}`);
const missing = results.filter(r => r.verdict === 'does_not_exist');
console.log(`\ncitations riding on a hostname that does not exist · ${missing.reduce((s, r) => s + r.citations, 0)}`);
for (const r of missing) console.log(`  ${String(r.citations).padStart(3)}  ${r.host}  [${r.countries.join(' ')}]  ${r.titles[0] ?? ''}`);
