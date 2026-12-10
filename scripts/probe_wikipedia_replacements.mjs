/* Six jurisdiction cells cite Wikipedia, which the published source
 * priority list does not include. Before converting them to gaps, look
 * for the primary source each one is standing in for, and check whether
 * the page actually carries the claim rather than assuming it does. */
import fs from 'node:fs';

const CANDIDATES = [
    { key: 'IND.talent.clusters', url: 'https://www.isro.gov.in/Centres.html', want: ['Vikram Sarabhai', 'Satish Dhawan', 'Space Applications Centre'] },
    { key: 'IND.talent.clusters.alt', url: 'https://www.isro.gov.in/', want: ['Vikram Sarabhai', 'Satish Dhawan'] },
    { key: 'DZA.talent.clusters', url: 'https://www.asal.dz/', want: ['Arzew', 'Oran', 'Alger'] },
    { key: 'ARG.launchAccess.anchor', url: 'https://www.arsat.com.ar/', want: ['ARSAT-1', 'ARSAT', 'INVAP'] },
    { key: 'IRN.tax.vat', url: 'https://www.intamedia.ir/', want: ['ارزش افزوده'] },
    { key: 'HUN.talent.headcount', url: 'https://space.gov.hu/en', want: ['space'] },
];
const out = {};
for (const c of CANDIDATES) {
    try {
        const r = await fetch(c.url, { headers: { 'user-agent': 'Mozilla/5.0' }, redirect: 'follow', signal: AbortSignal.timeout(40000) });
        const t = r.ok ? await r.text() : '';
        const hits = c.want.filter(w => t.includes(w));
        out[c.key] = { url: c.url, status: r.status, bytes: t.length, carries: hits, missing: c.want.filter(w => !hits.includes(w)) };
    } catch (e) { out[c.key] = { url: c.url, status: null, error: String(e.message ?? e).slice(0, 70) }; }
    console.log(`${c.key.padEnd(28)} ${JSON.stringify(out[c.key])}`);
    await new Promise(r => setTimeout(r, 1500));
}
fs.writeFileSync(new URL('./data/wikipedia_replacement_probe.json', import.meta.url), JSON.stringify(out, null, 1));
