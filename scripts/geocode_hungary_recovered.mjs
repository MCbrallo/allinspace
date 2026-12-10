/* Coordinates for the three Hungarian companies recovered from the refused pile.
 *
 * Same discipline as the first batch: registered addresses only, resolved
 * against OpenStreetMap, every point checked to fall inside Hungary, and a
 * control address that must NOT resolve. A geocoder that answers everything
 * is a geocoder that invents, and a plausible point is indistinguishable
 * from a correct one once it is drawn on a map.
 */
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const OUT = path.join(HERE, 'data', 'hungary_recovered_geocoded_2026-08-26.json');

const UA = 'all-in-space/1.0 (jurisdiction dataset; michaelcebralclase@gmail.com)';
// Hungary's bounding box. A point outside it is a wrong answer, not a place.
const BOX = { latMin: 45.7, latMax: 48.6, lonMin: 16.1, lonMax: 22.9 };

const TARGETS = [
    { name: 'MATMOD Ltd.', q: 'Kandó Kálmán utca 5, 3534 Miskolc, Hungary', city: 'Miskolc' },
    { name: 'InnoStudio Inc.', q: 'Záhony utca 7, 1031 Budapest, Hungary', city: 'Budapest' },
    { name: 'GeoData Services Ltd.', q: 'Wesselényi utca 16, 1077 Budapest, Hungary', city: 'Budapest' },
];
/* Two controls, matching the first batch. The negative one has to be a street
 * and a town that do not exist, not a real street with an impossible house
 * number: Nominatim deliberately falls back to the street when the number is
 * not in the data, so a bad-number control fails for a reason that says
 * nothing about whether the geocoder invents places. Mine did exactly that on
 * the first run and would have blocked three sound addresses. */
const CONTROL_GOOD = 'Konkoly-Thege Miklós út 29-33, 1121 Budapest';
const CONTROL_BAD = 'Zzqxwv utca 99999, 99999 Nemlétezőváros';

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function geocode(q) {
    const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=hu&q=${encodeURIComponent(q)}`;
    const r = await fetch(u, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) return { state: 'http', why: `HTTP ${r.status}` };
    const j = await r.json();
    if (!j.length) return { state: 'none' };
    const lat = Number(j[0].lat), lon = Number(j[0].lon);
    const inside = lat >= BOX.latMin && lat <= BOX.latMax && lon >= BOX.lonMin && lon <= BOX.lonMax;
    return inside ? { state: 'ok', lat, lon, display: j[0].display_name } : { state: 'outside', lat, lon };
}

/* Controls first, both of them. A geocoder that cannot find a real address is
 * broken; one that finds an imaginary one answers everything, and then no hit
 * below means anything. */
await sleep(1100);
const good = await geocode(CONTROL_GOOD);
await sleep(1100);
const bad = await geocode(CONTROL_BAD);
console.log(`control · real address resolved ${good.state === 'ok'} · imaginary address resolved ${bad.state === 'ok'}`);
if (good.state !== 'ok') { console.error('The geocoder cannot place an address that exists. Writing nothing.'); process.exit(1); }
if (bad.state === 'ok') { console.error('The geocoder placed an imaginary address. Writing nothing.'); process.exit(1); }
console.log();

const points = [];
for (const t of TARGETS) {
    await sleep(1100);
    const g = await geocode(t.q);
    /* The postcode is the cheapest check that the hit is the right street in
     * the right town, and Hungarian postcodes are unique to a district. */
    const pc = t.q.match(/\b\d{4}\b/)?.[0];
    if (g.state === 'ok' && pc && /\b\d{4}\b/.test(g.display) && !g.display.includes(pc)) {
        g.state = 'postcode-mismatch';
        g.why = `resolved to a place whose postcode is not ${pc}`;
    }
    points.push({ ...t, ...g });
    console.log(`  ${g.state === 'ok' ? 'ok  ' : 'FAIL'} ${t.name.padEnd(24)} ${g.state === 'ok' ? `${g.lat.toFixed(4)}, ${g.lon.toFixed(4)}  ${String(g.display).slice(0, 60)}` : g.state}`);
}

fs.writeFileSync(OUT, JSON.stringify({ geocodedAt: "2026-08-26", controls: { good, bad }, points }, null, 1));
console.log(`\n${points.filter(p => p.state === 'ok').length} of ${TARGETS.length} placed · written to ${path.basename(OUT)}`);
