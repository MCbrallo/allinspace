/**
 * Shared CelesTrak SATCAT helpers · cached fetch, by-NORAD lookup,
 * launch-site / status code expansions and the constellation-family
 * detection used by both the country dossier and the satellite detail.
 *
 * Keeping these in one place means a single network round-trip per
 * session and one canonical place to add new families or sites.
 */

export type SatOrbitClass = 'LEO' | 'MEO' | 'GEO' | 'HEO' | 'UNK';

export interface SatcatEntry {
    name: string;
    norad: string;
    launch: string;
    orbit: SatOrbitClass;
    period?: number;
    inclination?: number;
    apogee?: number;
    perigee?: number;
    launchSite?: string;
    rcs?: number;
    status?: string;
}

export interface SatcatPayload {
    byIso: Record<string, { count: number; sats: SatcatEntry[] }>;
    total: number;
    /** Provenance of this census · 'celestrak' is the live SATCAT (the
     *  single source of truth for "on orbit" everywhere); 'gcat-local'
     *  is the bundled offline fallback served only when CelesTrak is
     *  unreachable, and must be labelled as such. */
    source?: 'celestrak' | 'gcat-local' | 'none';
    /** ISO timestamp of the real fetch / fallback build. */
    fetchedAt?: string;
    /** Snapshot date of the underlying data when not live (GCAT). */
    dataDate?: string;
}

/** One canonical "on orbit" provenance label shared by every dossier
 *  surface (Industry card, Activity card, Compact tile) so the same
 *  country never shows two different numbers or two different sources.
 *  Live CelesTrak is the single source; the bundled GCAT snapshot is
 *  shown ONLY as a clearly labelled offline fallback. */
export function satcatProvenance(payload: SatcatPayload | null | undefined): string {
    if (!payload) return 'CelesTrak SATCAT';
    if (payload.source === 'gcat-local') {
        return `offline GCAT snapshot${payload.dataDate ? ` · ${payload.dataDate}` : ''} · CelesTrak unavailable`;
    }
    const date = payload.fetchedAt ? payload.fetchedAt.slice(0, 10) : null;
    return `${date ? `as of ${date} · ` : ''}CelesTrak SATCAT`;
}

/** Process-level promise cache so the JSON is fetched once per session. */
const SATCAT_CACHE: { p: Promise<SatcatPayload | null> | null } = { p: null };
const COUNTS_CACHE: { p: Promise<SatcatPayload | null> | null } = { p: null };
const COUNTRY_CACHE = new Map<string, Promise<SatcatPayload | null>>();

const get = (url: string) =>
    fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null);

/**
 * The whole census · every satellite record for every country, 2.8 MB.
 *
 * Only the NORAD reverse lookup needs this. Everything else asks for a shape:
 * the globe's density overlay wants 208 integers and the country cards want
 * one country. All three come from the same server-side cache, so they cannot
 * disagree.
 */
export function fetchSatcat(): Promise<SatcatPayload | null> {
    if (!SATCAT_CACHE.p) SATCAT_CACHE.p = get('/api/satcat');
    return SATCAT_CACHE.p;
}

/** Counts per country and nothing else · a few KB instead of 2.8 MB. */
export function fetchSatcatCounts(): Promise<SatcatPayload | null> {
    if (!COUNTS_CACHE.p) COUNTS_CACHE.p = get('/api/satcat?shape=counts');
    return COUNTS_CACHE.p;
}

/** One satellite by NORAD id, returned under its owner's ISO. The reverse
 *  lookup used to pull the entire census to find a single record. */
export function fetchSatcatByNorad(norad: string | number): Promise<SatcatPayload | null> {
    const key = String(norad || '');
    if (!key) return Promise.resolve(null);
    if (!NORAD_FETCH.has(key)) NORAD_FETCH.set(key, get(`/api/satcat?norad=${encodeURIComponent(key)}`));
    return NORAD_FETCH.get(key)!;
}
const NORAD_FETCH = new Map<string, Promise<SatcatPayload | null>>();

/** One country's slice. Cached per ISO for the session. */
export function fetchSatcatCountry(iso3: string): Promise<SatcatPayload | null> {
    const key = (iso3 || '').toUpperCase();
    if (!key) return Promise.resolve(null);
    if (!COUNTRY_CACHE.has(key)) COUNTRY_CACHE.set(key, get(`/api/satcat?iso=${encodeURIComponent(key)}`));
    return COUNTRY_CACHE.get(key)!;
}

/** Reverse-lookup: NORAD ID → { owner ISO3, entry } across every country.
 *  Built lazily, once per session, on first call. */
let NORAD_INDEX: Map<string, { iso3: string; entry: SatcatEntry }> | null = null;

export async function lookupByNorad(noradId: string | number):
    Promise<{ iso3: string; entry: SatcatEntry } | null> {
    const key = String(noradId);
    if (NORAD_INDEX) return NORAD_INDEX.get(key) ?? null;
    const data = await fetchSatcat();
    if (!data) return null;
    const idx = new Map<string, { iso3: string; entry: SatcatEntry }>();
    for (const [iso3, group] of Object.entries(data.byIso)) {
        for (const entry of group.sats) idx.set(entry.norad, { iso3, entry });
    }
    NORAD_INDEX = idx;
    return idx.get(key) ?? null;
}

/* ── Lookup tables ─────────────────────────────────────────────── */

/** Human-readable labels for the four orbit classes used in the UI. */
export const ORBIT_LABEL: Record<SatOrbitClass, string> = {
    LEO: 'Low Earth orbit',
    MEO: 'Medium Earth orbit',
    GEO: 'Geostationary orbit',
    HEO: 'High / eccentric orbit',
    UNK: 'Orbit unknown',
};

/** CelesTrak launch-site code → human-readable name. */
export const LAUNCH_SITES: Record<string, string> = {
    AFETR: 'Cape Canaveral, USA', AFWTR: 'Vandenberg, USA', KSCUT: 'Uchinoura, Japan',
    KWAJ: 'Kwajalein, Marshall Islands', PMRF: 'Pacific Missile Range, USA',
    SEAL: 'Sea Launch, Pacific', SADC: 'Sriharikota, India', SRI: 'Sriharikota, India',
    TANSC: 'Tanegashima, Japan', TYSC: 'Tanegashima, Japan',
    TSC: 'Baikonur, Kazakhstan', PLMSC: 'Plesetsk, Russia', KYMSC: 'Kapustin Yar, Russia',
    VOSC: 'Vostochny, Russia', SVOB: 'Svobodny, Russia',
    JSC: 'Jiuquan, China', TSLC: 'Taiyuan, China', XSC: 'Xichang, China', WSC: 'Wenchang, China',
    KOU: 'Kourou, French Guiana', KOUR: 'Kourou, French Guiana',
    SMTS: 'Semnan, Iran', SNS: 'Naro, South Korea', NSLP: 'Naro, South Korea',
    MARS: 'Wallops, USA', WLP: 'Wallops, USA', WLS: 'Wallops, USA',
    OREN: 'Orenburg, Russia', YUN: 'Yunsong / Sohae, North Korea',
    YAVN: 'Yavne / Palmachim, Israel', SHAR: 'Sriharikota, India',
    AFGSC: 'Cape Canaveral, USA', RLLC: 'Rocket Lab Mahia, New Zealand',
    OMSC: 'Mahia, New Zealand', BARI: 'Bari, Italy', SMLA: 'Mojave, USA',
};

/** CelesTrak operational-status code → label. */
export const SAT_STATUS: Record<string, string> = {
    '+': 'Operational', '-': 'Non-operational', P: 'Partially operational',
    B: 'Backup / Standby', S: 'Spare', X: 'Extended mission',
    D: 'Decayed', '?': 'Status unknown',
};

/* ── Constellation / operator family detection ────────────────── */

const SAT_FAMILIES: { name: string; test: (n: string) => boolean }[] = [
    { name: 'Starlink',   test: n => n.startsWith('STARLINK') },
    { name: 'OneWeb',     test: n => n.startsWith('ONEWEB') },
    { name: 'Iridium',    test: n => n.startsWith('IRIDIUM') },
    { name: 'Globalstar', test: n => n.startsWith('GLOBALSTAR') },
    { name: 'Orbcomm',    test: n => n.startsWith('ORBCOMM') },
    { name: 'Planet',     test: n => /^(FLOCK|SKYSAT|PELICAN|TANAGER|DOVE)/.test(n) },
    { name: 'Spire',      test: n => n.startsWith('LEMUR') || n.startsWith('SPIRE') },
    { name: 'O3b / SES',  test: n => n.startsWith('O3B') || n.startsWith('SES-') },
    { name: 'Navigation', test: n => /^(GPS|NAVSTAR|GALILEO|BEIDOU|GLONASS|GSAT|QZS|NAVIC|IRNSS)/.test(n) },
    { name: 'Qianfan',    test: n => n.startsWith('QIANFAN') },
    { name: 'Yaogan',     test: n => n.startsWith('YAOGAN') },
    { name: 'Cosmos',     test: n => n.startsWith('COSMOS') },
];

export function familyOf(name: string): string {
    const n = name.toUpperCase();
    for (const f of SAT_FAMILIES) if (f.test(n)) return f.name;
    return 'Other satellites';
}
