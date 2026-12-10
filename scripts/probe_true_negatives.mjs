#!/usr/bin/env node
/**
 * Why is this field blank? Ask the publisher.
 *
 * Phase 0 of the content plan turns silent blanks into stated facts. The
 * plan's own draft proposed one sentence per family: "the World Bank
 * publishes no literacy rate for high income countries". That sentence
 * is false for some of the forty it would have covered. Djibouti, Fiji
 * and Micronesia are on the list and none of them is high income, and
 * seven more are territories the World Bank does not cover at all.
 *
 * Writing one blanket reason over forty countries would have been the
 * same defect as the survey disclaimer stamped onto Monaco's Monte Carlo
 * entry: a true sentence applied to rows it is not true of.
 *
 * So each country is asked about individually, against the publisher's
 * own API, and the answer separates three states:
 *
 *   never_published   the series returns no observation at all, ever
 *   stale_only        observations exist but all are older than the cut
 *   we_missed_it      a recent observation exists and we do not carry it
 *
 * Only the third is a gap. The first two are facts, and each gets a
 * reason written from what the API actually returned rather than from
 * an assumption about the country's income group.
 *
 * Run · node scripts/probe_true_negatives.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const DUMP = path.join(HERE, '..', 'src', 'lib', 'database', 'audited_dump.json');
const OUT = path.join(HERE, 'data', 'true_negatives_2026-08-25.json');
const dump = JSON.parse(fs.readFileSync(DUMP, 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SERIES = {
    literacy: { code: 'SE.ADT.LITR.ZS', field: c => c.demographics?.literacy_pct },
    gdp: { code: 'NY.GDP.PCAP.CD', field: c => c.gdp_per_capita },
};

async function wb(iso3, code) {
    const u = `https://api.worldbank.org/v2/country/${iso3}/indicator/${code}?format=json&per_page=200`;
    for (let a = 0; a < 3; a++) {
        try {
            const r = await fetch(u, { signal: AbortSignal.timeout(40000) });
            if (r.status === 429 || r.status >= 500) { await sleep(5000 * (a + 1)); continue; }
            const j = await r.json();
            if (!Array.isArray(j)) return { error: 'unexpected body' };
            if (j[0]?.message) return { unknownCountry: true, message: j[0].message[0]?.value ?? '' };
            const rows = (j[1] ?? []).filter(x => x.value != null);
            return { observations: rows.length, latest: rows[0] ? { year: +rows[0].date, value: rows[0].value } : null };
        } catch { await sleep(4000); }
    }
    return { error: 'no answer after three tries' };
}

/* Controls · a country the series certainly covers, and a code that
 * cannot exist. Without the second, an API that answers every request
 * with an empty list would report the whole world as never published. */
const ctlGood = await wb('BRA', SERIES.literacy.code);
const ctlBad = await wb('BRA', 'NO.SUCH.INDICATOR.XX');
console.log(`control · BRA literacy observations ${ctlGood.observations ?? 'ERR'} · nonsense indicator ${JSON.stringify(ctlBad).slice(0, 70)}`);
if (!(ctlGood.observations > 0)) { console.error('The World Bank is not answering usefully. Writing nothing.'); process.exit(1); }
if (ctlBad.observations > 0) { console.error('A nonsense indicator returned data; the query proves nothing. Writing nothing.'); process.exit(1); }

const CUTOFF = 2010;
const out = {};
for (const [name, s] of Object.entries(SERIES)) {
    const missing = Object.keys(dump).filter(i => s.field(dump[i]) == null);
    console.log(`\n${name} · ${missing.length} dossiers carry no figure`);
    out[name] = {};
    let never = 0, stale = 0, missed = 0, unknown = 0, err = 0;
    for (const iso of missing) {
        const r = await wb(iso, s.code);
        let state;
        if (r.error) { state = 'could_not_ask'; err++; }
        else if (r.unknownCountry) { state = 'not_a_world_bank_economy'; unknown++; }
        else if (!r.observations) { state = 'never_published'; never++; }
        else if (r.latest.year < CUTOFF) { state = 'stale_only'; stale++; }
        else { state = 'we_missed_it'; missed++; }
        out[name][iso] = { state, ...r };
        await sleep(350);
    }
    console.log(`    not a World Bank economy · ${unknown}`);
    console.log(`    never published          · ${never}`);
    console.log(`    only pre-${CUTOFF} data      · ${stale}`);
    console.log(`    RECENT DATA WE MISSED    · ${missed}`);
    console.log(`    could not ask            · ${err}`);
    if (missed) console.log(`      ${Object.entries(out[name]).filter(([, v]) => v.state === 'we_missed_it').map(([k, v]) => `${k}(${v.latest.year})`).join(' ')}`);
    if (stale) console.log(`      stale: ${Object.entries(out[name]).filter(([, v]) => v.state === 'stale_only').map(([k, v]) => `${k}(${v.latest.year})`).join(' ')}`);
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`\nwritten · ${OUT}`);
