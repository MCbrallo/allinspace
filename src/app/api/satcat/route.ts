import { NextResponse } from 'next/server';

/* ──────────────────────────────────────────────────────────────
   /api/satcat — satellites in orbit, by operating country.
   Cross-references CelesTrak's SATCAT (the full satellite catalogue)
   and groups active payloads by owner. Cached in-memory for 24h.

   Fallback · celestrak.org can be unreachable. Instead of a
   502 with an empty byIso, we rebuild the per-country census from
   the local GCAT snapshot (~26 400 records with ownerState+status)
   and label the payload honestly: source 'gcat-local' plus the GCAT
   snapshot date. X-Data-Source makes the path trackable.
   ────────────────────────────────────────────────────────────── */

/** CelesTrak owner code → ISO 3166-1 alpha-3 (single-country owners only). */
const OWNER_TO_ISO3: Record<string, string> = {
    US: 'USA', CIS: 'RUS', PRC: 'CHN', UK: 'GBR', JPN: 'JPN', FR: 'FRA', IND: 'IND',
    GER: 'DEU', IT: 'ITA', CA: 'CAN', SKOR: 'KOR', SPN: 'ESP', AUS: 'AUS', TURK: 'TUR',
    ARGN: 'ARG', ROC: 'TWN', FIN: 'FIN', NOR: 'NOR', ISRA: 'ISR', BRAZ: 'BRA', UAE: 'ARE',
    INDO: 'IDN', SING: 'SGP', SAUD: 'SAU', SWED: 'SWE', THAI: 'THA', EGYP: 'EGY',
    MALA: 'MYS', PAKI: 'PAK', LUXE: 'LUX', GREC: 'GRC', IRAN: 'IRN', POL: 'POL',
    MEX: 'MEX', BEL: 'BEL', DEN: 'DNK', SWTZ: 'CHE', ALG: 'DZA', RWA: 'RWA', NETH: 'NLD',
    CZCH: 'CZE', UKR: 'UKR', KAZ: 'KAZ', NIG: 'NGA', BUL: 'BGR', POR: 'PRT', BELA: 'BLR',
    MA: 'MAR', HUN: 'HUN', RP: 'PHL', CHLE: 'CHL', SAFR: 'ZAF', VTNM: 'VNM', VENZ: 'VEN',
    AZER: 'AZE', ASRA: 'AUT', ECU: 'ECU', PERU: 'PER', ANG: 'AGO', SVN: 'SVN', LTU: 'LTU',
    KWT: 'KWT', COL: 'COL', EST: 'EST', BOL: 'BOL', URY: 'URY', IRAQ: 'IRQ', LAOS: 'LAO',
    BGD: 'BGD', JOR: 'JOR', ETH: 'ETH', NKOR: 'PRK', SVK: 'SVK', HRV: 'HRV', DJI: 'DJI',
    BWA: 'BWA', BHR: 'BHR', NZ: 'NZL', MNE: 'MNE', ROM: 'ROU',
    // 2026-05 expansion — single-country owners verified against the live SATCAT.
    ARM: 'ARM', BHUT: 'BTN', CRI: 'CRI', GHA: 'GHA', GUAT: 'GTM', IRL: 'IRL', KEN: 'KEN',
    LKA: 'LKA', MCO: 'MCO', MDA: 'MDA', MMR: 'MMR', MNG: 'MNG', MUS: 'MUS', NPL: 'NPL',
    PRY: 'PRY', SDN: 'SDN', SEN: 'SEN', SLB: 'SLB', TUN: 'TUN', UGA: 'UGA', VAT: 'VAT', ZWE: 'ZWE',
};

/* GCAT `State` code → ISO-3 · mirrors the curated mapping in
 * src/lib/satellitesByCountry.ts (that module keeps the map private,
 * so the server fallback carries its own copy). Multi-state pseudo
 * codes (I-ESA, I-EU …) are deliberately excluded here: this payload
 * keys strictly by country ISO-3 for the choropleth. */
/* DEFUNCT-STATE CODES ARE DELIBERATELY ABSENT · same fix as
 * scripts/build_atlas_index.js. Mapping 'SU' to RUS folded 984
 * Soviet-era payloads, every one launched between 1957 and 1991, into
 * Russia's ACTIVE satellite count and inflated it from 654 to 1,638. Russia's
 * live fleet is recorded under 'RU'. Keep this map and the build script in
 * sync: if one re-adds a dissolved state, the two surfaces disagree. */
const GCAT_STATE_TO_ISO3: Record<string, string> = {
    US: 'USA', CN: 'CHN', UK: 'GBR', RU: 'RUS', J: 'JPN', F: 'FRA',
    D: 'DEU', 'D-FRG': 'DEU', I: 'ITA', IN: 'IND', CA: 'CAN',
    KR: 'KOR', 'KR-N': 'PRK', AU: 'AUS',
    E: 'ESP', SE: 'SWE', NL: 'NLD', BE: 'BEL', DK: 'DNK', FI: 'FIN', NO: 'NOR',
    CH: 'CHE', AT: 'AUT', PT: 'PRT', IE: 'IRL', LU: 'LUX', L: 'LUX', GR: 'GRC',
    PL: 'POL', CZ: 'CZE', HU: 'HUN', RO: 'ROU', BG: 'BGR', SK: 'SVK', SI: 'SVN',
    HR: 'HRV', EE: 'EST', LV: 'LVA', LT: 'LTU',
    N: 'NOR', S: 'SWE', T: 'THA', B: 'BEL', P: 'PRT', BGN: 'BGR', PK: 'PAK',
    PG: 'PNG', JO: 'JOR', MN: 'MNG', DJ: 'DJI', BW: 'BWA', BH: 'BHR', TN: 'TUN',
    LA: 'LAO', KP: 'PRK', ME: 'MNE', SB: 'SLB', BM: 'BMU',
    IL: 'ISR', SA: 'SAU', AE: 'ARE', UAE: 'ARE', EG: 'EGY', TR: 'TUR', IR: 'IRN',
    QA: 'QAT', KW: 'KWT',
    ZA: 'ZAF', NG: 'NGA', MA: 'MAR', DZ: 'DZA', KE: 'KEN', GH: 'GHA', AO: 'AGO',
    TW: 'TWN', HK: 'HKG', SG: 'SGP', TH: 'THA', ID: 'IDN', MY: 'MYS', PH: 'PHL',
    VN: 'VNM', BD: 'BGD', LK: 'LKA', NZ: 'NZL',
    MX: 'MEX', BR: 'BRA', AR: 'ARG', CL: 'CHL', CO: 'COL', PE: 'PER', VE: 'VEN',
    EC: 'ECU', BO: 'BOL', UY: 'URY',
    UA: 'UKR', BY: 'BLR', KZ: 'KAZ', UZ: 'UZB', AZ: 'AZE', GE: 'GEO', AM: 'ARM',
    TM: 'TKM', KG: 'KGZ', TJ: 'TJK',
};

/** GCAT snapshot date · per src/lib/database/PROVENANCE.md (2026-05
 *  refresh). Update when the catalogue is re-ingested. */
const GCAT_SNAPSHOT_DATE = '2026-05';

interface SatRef {
    name: string;
    norad: string;
    launch: string;
    /** Orbit class derived from the CSV period / apogee / perigee. */
    orbit: 'LEO' | 'MEO' | 'GEO' | 'HEO' | 'UNK';
    period?: number;       // minutes
    inclination?: number;  // degrees
    apogee?: number;       // km
    perigee?: number;      // km
    launchSite?: string;   // CelesTrak launch-site code
    rcs?: number;          // radar cross section, m²
    status?: string;       // CelesTrak operational status code
}
interface CountryStat { count: number; sats: SatRef[] }

interface SatcatPayload {
    byIso: Record<string, CountryStat>;
    total: number;
    /** Where this census came from · 'celestrak' (live SATCAT) or
     *  'gcat-local' (bundled GCAT snapshot, upstream unreachable). */
    source: 'celestrak' | 'gcat-local';
    /** ISO timestamp of the real fetch / fallback build. */
    fetchedAt: string;
    /** Snapshot date of the underlying data when not live (GCAT). */
    dataDate?: string;
    /**
     * What this census deliberately left out, so a reader can see the shape
     * of the omission instead of trusting a bare total. `unknownStatus` is the
     * honest cost of the rule: CelesTrak does not state an operational status
     * for these, and "we do not know" is not published as "active".
     */
    excluded?: {
        nonOperational: number;
        unknownStatus: number;
        defunctStatePreSuccession: number;
    };
}

/** Classify the orbit from CelesTrak SATCAT period + apogee/perigee. */
function classifyOrbit(period: number, apogee: number, perigee: number): SatRef['orbit'] {
    if (!isFinite(period) || period <= 0) return 'UNK';
    if (period < 225) return 'LEO';
    if (period > 1500) return 'HEO';
    if (period >= 1300 && period <= 1500) {
        if (apogee > 30000 && perigee > 30000) return 'GEO';
        return 'HEO';
    }
    if (isFinite(apogee) && isFinite(perigee) && (apogee - perigee) > 10000) return 'HEO';
    return 'MEO';
}

const CACHE: { ts: number; data: SatcatPayload | null } = { ts: 0, data: null };
const TTL_MS = 24 * 60 * 60 * 1000;

/* GCAT fallback census · built once per process (the bundled snapshot
 * never changes at runtime), only when upstream first fails. */
let GCAT_FALLBACK: SatcatPayload | null = null;

interface GcatRecord {
    norad?: string;
    name?: string;
    ownerState?: string;
    status?: string;
    launchDate?: string;
}

/** GCAT status string → CelesTrak OPS_STATUS_CODE so downstream
 *  consumers (SAT_STATUS lookups) read one vocabulary. */
const GCAT_STATUS_TO_CODE: Record<string, string> = {
    operational: '+',
    extended: 'X',
};

async function buildGcatFallback(): Promise<SatcatPayload | null> {
    if (GCAT_FALLBACK) return GCAT_FALLBACK;
    try {
        // Lazy import · the 5.8 MB snapshot only loads on the failure path.
        const mod = await import('@/lib/database/satellites.gcat.json');
        const gcat = (mod.default ?? mod) as unknown as Record<string, GcatRecord>;
        const groups = new Map<string, SatRef[]>();
        for (const key in gcat) {
            const rec = gcat[key];
            if (!rec?.ownerState) continue;
            // Operational + extended ≈ "active payload still in orbit".
            if (rec.status !== 'operational' && rec.status !== 'extended') continue;
            const iso = GCAT_STATE_TO_ISO3[rec.ownerState];
            if (!iso) continue;
            const ref: SatRef = {
                name: rec.name || `NORAD ${rec.norad ?? key}`,
                norad: rec.norad || key,
                launch: rec.launchDate || '',
                orbit: 'UNK', // GCAT snapshot carries no orbital elements
                status: GCAT_STATUS_TO_CODE[rec.status] ?? rec.status,
            };
            if (!groups.has(iso)) groups.set(iso, []);
            groups.get(iso)!.push(ref);
        }
        const byIso: Record<string, CountryStat> = {};
        let total = 0;
        for (const [iso, sats] of groups) {
            sats.sort((a, b) => (b.launch > a.launch ? 1 : -1)); // newest first
            byIso[iso] = { count: sats.length, sats };
            total += sats.length;
        }
        GCAT_FALLBACK = {
            byIso,
            total,
            source: 'gcat-local',
            dataDate: GCAT_SNAPSHOT_DATE,
            fetchedAt: new Date().toISOString(),
        };
        return GCAT_FALLBACK;
    } catch {
        return null;
    }
}

/**
 * Shape the census to what the caller actually needs.
 *
 * The full payload is 2.8 MB, every satellite record for every country. The
 * satellite density overlay on the globe reads one integer per country from
 * it: 208 numbers, for which it was downloading the whole catalogue. The
 * country cards read a single country's slice. Only the NORAD reverse lookup
 * genuinely needs all of it.
 *
 *   ?shape=counts   → { byIso: { ISO: { count } }, … }   a few KB
 *   ?iso=ESP        → that country's slice only
 *   ?norad=25544    → the one satellite, under its owner's ISO
 *   (no parameter)  → the whole census, unchanged
 *
 * The country and count views are derived from the same cached census, so
 * they cannot disagree with the full one or with each other.
 */
function shapePayload(payload: SatcatPayload, shape: string | null, iso: string | null, norad?: string | null): SatcatPayload {
    if (norad) {
        for (const [k, v] of Object.entries(payload.byIso)) {
            const hit = v.sats.find(x => x.norad === norad);
            if (hit) return { ...payload, byIso: { [k]: { count: v.count, sats: [hit] } } };
        }
        return { ...payload, byIso: {} };
    }
    if (shape === 'counts') {
        const byIso: Record<string, CountryStat> = {};
        for (const [k, v] of Object.entries(payload.byIso)) byIso[k] = { count: v.count, sats: [] };
        return { ...payload, byIso };
    }
    if (iso) {
        const key = iso.toUpperCase();
        const hit = payload.byIso[key];
        return { ...payload, byIso: hit ? { [key]: hit } : {} };
    }
    return payload;
}

function serve(payload: SatcatPayload, extraHeaders: Record<string, string> = {}, req?: Request) {
    let out = payload;
    if (req) {
        const u = new URL(req.url);
        out = shapePayload(payload, u.searchParams.get('shape'), u.searchParams.get('iso'), u.searchParams.get('norad'));
    }
    return NextResponse.json(out, {
        headers: { 'X-Data-Source': payload.source, ...extraHeaders },
    });
}

/** Upstream failed · prefer the last good census, then the local GCAT
 *  snapshot, and only 502 when even the bundled fallback is broken. */
async function serveFallback(req?: Request) {
    if (CACHE.data) return serve(CACHE.data, {}, req);
    const gcat = await buildGcatFallback();
    if (gcat) return serve(gcat, {}, req);
    return NextResponse.json(
        { byIso: {}, total: 0, source: 'none', fetchedAt: new Date().toISOString() },
        { status: 502, headers: { 'X-Data-Source': 'none' } },
    );
}

export async function GET(req: Request) {
    if (CACHE.data && Date.now() - CACHE.ts < TTL_MS) {
        return serve(CACHE.data, {}, req);
    }
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 18000);
        const res = await fetch('https://celestrak.org/pub/satcat.csv', {
            signal: ctrl.signal,
            headers: { 'User-Agent': 'AllInSpace-SpaceIntelligence/1.0' },
            next: { revalidate: 86400 },
        });
        clearTimeout(t);
        if (!res.ok) return serveFallback(req);
        const text = await res.text();
        const lines = text.split('\n');
        const hdr = lines[0].split(',');
        const iName = hdr.indexOf('OBJECT_NAME');
        const iOwner = hdr.indexOf('OWNER');
        const iType = hdr.indexOf('OBJECT_TYPE');
        const iDecay = hdr.indexOf('DECAY_DATE');
        const iLaunch = hdr.indexOf('LAUNCH_DATE');
        const iNorad = hdr.indexOf('NORAD_CAT_ID');
        const iPeriod = hdr.indexOf('PERIOD');
        const iIncl = hdr.indexOf('INCLINATION');
        const iApogee = hdr.indexOf('APOGEE');
        const iPerigee = hdr.indexOf('PERIGEE');
        const iSite = hdr.indexOf('LAUNCH_SITE');
        const iRcs = hdr.indexOf('RCS');
        const iStatus = hdr.indexOf('OPS_STATUS_CODE');

        // Defensive · a CDN error page or truncated CSV must not be
        // mistaken for a (near-empty) catalogue.
        if (iName < 0 || iOwner < 0 || iType < 0) return serveFallback(req);

        /* Active payloads still in orbit, grouped by owner.
         *
         * OPS_STATUS_CODE is honoured here. It was parsed into
         * `iStatus` and then never read, so the census counted every
         * undecayed payload as active regardless of whether CelesTrak marks
         * it dead. For Russia that meant 1,714 "on orbit" in the workspace
         * against 654 on the public country page for the same labelled fact,
         * with 1,026 of them launched before 1992 and only 2 of those
         * carrying an operational code.
         *
         * Accepted: + operational, P partially operational, B backup or
         * standby, S spare, X extended mission. Rejected: '-' non
         * operational, and an ABSENT code, because "we do not know" must not
         * be published as "active". Unknowns are counted separately and
         * reported in the payload so the omission is visible rather than
         * silent. */
        const ACTIVE_STATUS = new Set(['+', 'P', 'B', 'S', 'X']);
        let unknownStatus = 0;
        let rejectedDead = 0;
        let rejectedDefunctState = 0;

        const groups = new Map<string, SatRef[]>();
        for (let i = 1; i < lines.length; i++) {
            const c = lines[i].split(',');
            if (c.length < 9 || c[iType] !== 'PAY' || c[iDecay]) continue;

            const status = iStatus >= 0 ? (c[iStatus] || '').trim() : '';
            if (status === '-') { rejectedDead++; continue; }
            if (!ACTIVE_STATUS.has(status)) { unknownStatus++; continue; }

            const iso = OWNER_TO_ISO3[c[iOwner]];
            if (!iso) continue;

            /* CelesTrak's CIS bucket is the whole former Soviet Union, not
             * Russia. Attributing a payload launched before the USSR
             * dissolved to modern Russia is the same error the GCAT path
             * carried under the code 'SU', already corrected there. Anything
             * flown before 1992 under CIS is left out of the country census
             * rather than credited to a state that did not exist yet. */
            if (c[iOwner] === 'CIS') {
                const launchYear = parseInt((c[iLaunch] || '').slice(0, 4), 10);
                if (isFinite(launchYear) && launchYear < 1992) { rejectedDefunctState++; continue; }
            }
            const period = parseFloat(c[iPeriod]);
            const apogee = parseFloat(c[iApogee]);
            const perigee = parseFloat(c[iPerigee]);
            const inclination = parseFloat(c[iIncl]);
            const rcs = iRcs >= 0 ? parseFloat(c[iRcs]) : NaN;
            const ref: SatRef = {
                name: c[iName],
                norad: c[iNorad],
                launch: c[iLaunch] || '',
                orbit: classifyOrbit(period, apogee, perigee),
            };
            if (isFinite(period)) ref.period = Math.round(period * 10) / 10;
            if (isFinite(inclination)) ref.inclination = Math.round(inclination * 10) / 10;
            if (isFinite(apogee)) ref.apogee = Math.round(apogee);
            if (isFinite(perigee)) ref.perigee = Math.round(perigee);
            if (iSite >= 0 && c[iSite]) ref.launchSite = c[iSite];
            if (isFinite(rcs)) ref.rcs = Math.round(rcs * 100) / 100;
            if (iStatus >= 0 && c[iStatus]) ref.status = c[iStatus];
            if (!groups.has(iso)) groups.set(iso, []);
            groups.get(iso)!.push(ref);
        }

        const byIso: Record<string, CountryStat> = {};
        let total = 0;
        for (const [iso, sats] of groups) {
            sats.sort((a, b) => (b.launch > a.launch ? 1 : -1)); // newest first
            byIso[iso] = { count: sats.length, sats };
            total += sats.length;
        }

        // An empty census means the parse failed, not that orbit emptied.
        if (total === 0) return serveFallback(req);

        CACHE.data = {
            byIso, total,
            source: 'celestrak',
            fetchedAt: new Date().toISOString(),
            excluded: {
                nonOperational: rejectedDead,
                unknownStatus,
                defunctStatePreSuccession: rejectedDefunctState,
            },
        };
        CACHE.ts = Date.now();
        return serve(CACHE.data, {
            'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=172800',
        }, req);
    } catch {
        return serveFallback(req);
    }
}
