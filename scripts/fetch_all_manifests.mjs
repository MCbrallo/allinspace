import { readFileSync, writeFileSync } from 'fs';

/* Re-fetch the COMPLETE per-year launch manifest for every country from
   the Launch Library 2 API (production). Attribution is by launch-site
   country — objective, consistent, verifiable. Overwrites the previous
   incomplete sample manifests. No data is fabricated. */

const SITE = { USA: 'usa', CHN: 'chn', JPN: 'jpn', IND: 'ind', KOR: 'kor', GUF: 'fra', RUS: 'rus', KAZ: 'rus' };
const PFX = { usa: 'USA', chn: 'CHN', jpn: 'JPN', ind: 'IND', kor: 'KOR', fra: 'FRA', rus: 'RUS' };
const YEARS = process.argv.slice(2).length
    ? process.argv.slice(2).map(Number)
    : [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2026];
const esc = (v) => JSON.stringify(String(v));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function outcomeOf(a) {
    a = String(a || '').toLowerCase();
    return a.includes('partial') ? 'partial' : a.includes('fail') ? 'failure' : 'success';
}
function toEntry(r) {
    const name = r.name || '';
    const mission = r.mission?.name || name.split('|').pop().trim() || name;
    return {
        date: (r.net || '').slice(0, 10),
        vehicle: r.rocket?.configuration?.name || 'Unknown',
        mission, payload: mission,
        orbit: r.mission?.orbit?.abbrev || r.mission?.orbit?.name || '—',
        outcome: outcomeOf(r.status?.abbrev),
        source_url: r.url || 'https://thespacedevs.com',
    };
}
const line = (e) =>
    `    { date: ${esc(e.date)}, vehicle: ${esc(e.vehicle)}, mission: ${esc(e.mission)}, payload: ${esc(e.payload)}, orbit: ${esc(e.orbit)}, outcome: '${e.outcome}', source_url: ${esc(e.source_url)} },`;

async function fetchYear(y) {
    const all = [];
    let offset = 0;
    for (let page = 0; page < 9; page++) {
        const url = `https://ll.thespacedevs.com/2.2.0/launch/?net__gte=${y}-01-01T00:00:00Z&net__lt=${y + 1}-01-01T00:00:00Z&limit=100&offset=${offset}`;
        const res = await fetch(url, { headers: { 'User-Agent': 'AllInSpace-DataPipeline/1.0' } });
        if (res.status === 429) throw new Error('RATE_LIMIT');
        if (!res.ok) throw new Error(`LL ${res.status}`);
        const j = await res.json();
        all.push(...j.results);
        if (!j.next) break;
        offset += 100;
        await sleep(2500);
    }
    return all;
}

function writeCountryYear(country, year, entries) {
    const pfx = PFX[country];
    const constName = `${pfx}_MANIFEST_${year}`;
    const block = `export const ${constName}: LaunchLogEntry[] = [\n${entries.map(line).join('\n')}\n];`;

    const lf = `src/lib/spaceProfiles/${country}_launches.ts`;
    let ls = readFileSync(lf, 'utf8');
    const re = new RegExp(`export const ${constName}\\s*:\\s*LaunchLogEntry\\[\\][\\s\\S]*?\\n?\\];`, 'm');
    ls = re.test(ls) ? ls.replace(re, block) : ls.replace(/\s*$/, '') + '\n\n' + block + '\n';
    writeFileSync(lf, ls);

    const pf = `src/lib/spaceProfiles/${country}.ts`;
    let p = readFileSync(pf, 'utf8');
    const s = entries.filter(e => e.outcome === 'success').length;
    const f = entries.filter(e => e.outcome === 'failure').length;
    const pa = entries.filter(e => e.outcome === 'partial').length;
    p = p.replace(
        new RegExp(`\\{ year: ${year}, total: \\d+, success: \\d+, failure: \\d+, partial: \\d+,?([^}]*)\\}`),
        (_m, rest) => {
            const nm = String(rest).match(/notes:\s*('(?:[^'\\]|\\.)*')/);
            const notes = nm ? `, notes: ${nm[1]}` : '';
            return `{ year: ${year}, total: ${entries.length}, success: ${s}, failure: ${f}, partial: ${pa}, manifest: ${constName}${notes} }`;
        },
    );
    writeFileSync(pf, p);
    return { total: entries.length, s, f, pa };
}

async function main() {
    const done = [];
    for (const y of YEARS) {
        let launches;
        try {
            launches = await fetchYear(y);
        } catch (e) {
            console.log(`\n${y}: STOPPED — ${e.message}. Years completed: ${done.join(', ')}`);
            return;
        }
        const byC = {};
        for (const r of launches) {
            const c = SITE[r.pad?.location?.country_code];
            if (c) (byC[c] ||= []).push(toEntry(r));
        }
        const parts = [];
        for (const c of Object.keys(byC)) {
            byC[c].sort((a, b) => a.date.localeCompare(b.date));
            const r = writeCountryYear(c, y, byC[c]);
            parts.push(`${c}:${r.total}`);
        }
        done.push(y);
        console.log(`${y} (${launches.length} global) → ${parts.join('  ')}`);
        await sleep(2500);
    }
    console.log(`\nDone. Re-fetched ${done.length} years from Launch Library.`);
}
main().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
