/**
 * News geo-anchor · best-effort country lookup from a news story.
 *
 * Resolution chain · stops at the first hit:
 *   1. Title keywords · agency / company / mission / spaceport / country
 *   2. URL host · known publisher domains and country-coded TLDs
 *
 * Returns null when nothing matches · the caller MUST NOT randomise a
 * fallback. The product's contract is "where the story is FROM" ·
 * surfacing a wrong location is worse than not flying the map.
 *
 * Used by the Briefing tool (`BriefingNewsWindow`, `WorkspaceGlobe`).
 */

import { CAPITALS } from '@/lib/capitals';

/* ── Title keyword anchors ──────────────────────────────────────
 * Lower-case substring match against the story title. Order matters
 * because the first match wins · put long, specific needles BEFORE
 * short ones to avoid wrong-country claims (e.g. "China" before
 * "Chinese"; "spacex" before any generic "x" thing). */
const TITLE_ANCHORS: { needle: string; iso3: string }[] = [
    // ── Agencies & national operators ──────────────────────────
    { needle: 'spacex',         iso3: 'USA' },
    { needle: 'rocket lab',     iso3: 'NZL' },
    { needle: 'roscosmos',      iso3: 'RUS' },
    { needle: 'jaxa',           iso3: 'JPN' },
    { needle: 'isro',           iso3: 'IND' },
    { needle: 'cnsa',           iso3: 'CHN' },
    { needle: 'casc',           iso3: 'CHN' },
    { needle: 'kari',           iso3: 'KOR' },
    { needle: 'add solid',      iso3: 'KOR' },
    { needle: 'agency for defense development', iso3: 'KOR' },
    { needle: 'asi ',           iso3: 'ITA' },
    { needle: 'cnes',           iso3: 'FRA' },
    { needle: 'uk space agency', iso3: 'GBR' },
    { needle: 'ukspace',        iso3: 'GBR' },
    { needle: 'dlr ',           iso3: 'DEU' },
    { needle: 'asal',           iso3: 'DZA' },
    { needle: 'mbrsc',          iso3: 'ARE' },
    { needle: 'spaceil',        iso3: 'ISR' },
    { needle: 'european space agency', iso3: 'FRA' },
    { needle: ' esa ',          iso3: 'FRA' },
    { needle: 'european space', iso3: 'FRA' },
    { needle: 'nasa',           iso3: 'USA' },

    // ── US commercial space companies ──────────────────────────
    { needle: 'starship',       iso3: 'USA' },
    { needle: 'starlink',       iso3: 'USA' },
    { needle: 'falcon 9',       iso3: 'USA' },
    { needle: 'falcon heavy',   iso3: 'USA' },
    { needle: 'crew dragon',    iso3: 'USA' },
    { needle: 'dragon ',        iso3: 'USA' },
    { needle: 'blue origin',    iso3: 'USA' },
    { needle: 'new glenn',      iso3: 'USA' },
    { needle: 'new shepard',    iso3: 'USA' },
    { needle: 'boeing',         iso3: 'USA' },
    { needle: 'lockheed martin', iso3: 'USA' },
    { needle: 'northrop grumman', iso3: 'USA' },
    { needle: 'cygnus',         iso3: 'USA' },
    { needle: 'antares',        iso3: 'USA' },
    { needle: 'united launch alliance', iso3: 'USA' },
    { needle: ' ula ',          iso3: 'USA' },
    { needle: 'atlas v',        iso3: 'USA' },
    { needle: 'vulcan centaur', iso3: 'USA' },
    { needle: 'firefly aerospace', iso3: 'USA' },
    { needle: 'firefly ',       iso3: 'USA' },
    { needle: 'relativity space', iso3: 'USA' },
    { needle: 'terran ',        iso3: 'USA' },
    { needle: 'sierra space',   iso3: 'USA' },
    { needle: 'dream chaser',   iso3: 'USA' },
    { needle: 'axiom space',    iso3: 'USA' },
    { needle: 'vast space',     iso3: 'USA' },
    { needle: 'voyager space',  iso3: 'USA' },
    { needle: 'stoke space',    iso3: 'USA' },
    { needle: 'astra space',    iso3: 'USA' },
    { needle: 'planet labs',    iso3: 'USA' },
    { needle: 'maxar',          iso3: 'USA' },
    { needle: 'iridium',        iso3: 'USA' },
    { needle: 'viasat',         iso3: 'USA' },
    { needle: 'capella space',  iso3: 'USA' },
    { needle: 'umbra space',    iso3: 'USA' },
    { needle: 'spire global',   iso3: 'USA' },
    { needle: 'amazon kuiper',  iso3: 'USA' },
    { needle: 'project kuiper', iso3: 'USA' },
    { needle: 'amazon leo',     iso3: 'USA' },
    { needle: 'crew-',          iso3: 'USA' },
    { needle: 'starliner',      iso3: 'USA' },

    // ── European commercial / multinational ────────────────────
    { needle: 'arianespace',    iso3: 'FRA' },
    { needle: 'ariane 6',       iso3: 'FRA' },
    { needle: 'ariane ',        iso3: 'FRA' },
    { needle: 'vega ',          iso3: 'ITA' },
    { needle: 'avio ',          iso3: 'ITA' },
    { needle: 'oneweb',         iso3: 'GBR' },
    { needle: 'eutelsat',       iso3: 'FRA' },
    { needle: 'thales alenia',  iso3: 'FRA' },
    { needle: 'airbus space',   iso3: 'FRA' },
    { needle: 'isar aerospace', iso3: 'DEU' },
    { needle: 'rfa one',        iso3: 'DEU' },
    { needle: 'orbex ',         iso3: 'GBR' },
    { needle: 'pld space',      iso3: 'ESP' },
    { needle: 'miura ',         iso3: 'ESP' },

    // ── Chinese launch families ────────────────────────────────
    { needle: 'long march',     iso3: 'CHN' },
    { needle: 'tianzhou',       iso3: 'CHN' },
    { needle: 'shenzhou',       iso3: 'CHN' },
    { needle: 'tiangong',       iso3: 'CHN' },
    { needle: 'chang\'e',       iso3: 'CHN' },
    { needle: 'change-',        iso3: 'CHN' },
    { needle: 'zhuque',         iso3: 'CHN' },
    { needle: 'kuaizhou',       iso3: 'CHN' },
    { needle: 'galactic energy', iso3: 'CHN' },
    { needle: 'ceres-1',        iso3: 'CHN' },

    // ── Russian launch families ────────────────────────────────
    { needle: 'soyuz',          iso3: 'RUS' },
    { needle: 'proton-m',       iso3: 'RUS' },
    { needle: 'proton m',       iso3: 'RUS' },
    { needle: 'angara',         iso3: 'RUS' },
    { needle: 'progress ',      iso3: 'RUS' },

    // ── Indian launch families ─────────────────────────────────
    { needle: 'chandrayaan',    iso3: 'IND' },
    { needle: 'gaganyaan',      iso3: 'IND' },
    { needle: 'aditya',         iso3: 'IND' },
    { needle: 'pslv',           iso3: 'IND' },
    { needle: 'gslv',           iso3: 'IND' },
    { needle: 'lvm3',           iso3: 'IND' },

    // ── Japanese launch families ───────────────────────────────
    { needle: 'h3 ',            iso3: 'JPN' },
    { needle: 'h-iia',          iso3: 'JPN' },
    { needle: 'epsilon',        iso3: 'JPN' },

    // ── US flagship missions ───────────────────────────────────
    { needle: 'artemis',        iso3: 'USA' },
    { needle: 'orion ',         iso3: 'USA' },
    { needle: 'gateway',        iso3: 'USA' },
    { needle: 'james webb',     iso3: 'USA' },
    { needle: 'hubble',         iso3: 'USA' },
    { needle: 'voyager 1',      iso3: 'USA' },
    { needle: 'voyager 2',      iso3: 'USA' },
    { needle: 'parker solar',   iso3: 'USA' },

    // ── Long country names first ───────────────────────────────
    { needle: 'united states',  iso3: 'USA' },
    { needle: 'united kingdom', iso3: 'GBR' },
    { needle: 'united arab emirates', iso3: 'ARE' },
    { needle: 'south korea',    iso3: 'KOR' },
    { needle: 'north korea',    iso3: 'PRK' },
    { needle: 'south african',  iso3: 'ZAF' },
    { needle: 'south africa',   iso3: 'ZAF' },
    { needle: 'new zealand',    iso3: 'NZL' },
    { needle: 'saudi arabia',   iso3: 'SAU' },
    { needle: 'czech republic', iso3: 'CZE' },

    // ── Short country names and adjectives ─────────────────────
    { needle: 'american',       iso3: 'USA' },
    { needle: 'chinese',        iso3: 'CHN' },
    { needle: 'china',          iso3: 'CHN' },
    { needle: 'russian',        iso3: 'RUS' },
    { needle: 'russia',         iso3: 'RUS' },
    { needle: 'japanese',       iso3: 'JPN' },
    { needle: 'japan',          iso3: 'JPN' },
    { needle: 'indian space',   iso3: 'IND' },
    { needle: 'india',          iso3: 'IND' },
    { needle: 'french',         iso3: 'FRA' },
    { needle: 'france',         iso3: 'FRA' },
    { needle: 'german',         iso3: 'DEU' },
    { needle: 'germany',        iso3: 'DEU' },
    { needle: 'spanish',        iso3: 'ESP' },
    { needle: 'spain',          iso3: 'ESP' },
    { needle: 'italian',        iso3: 'ITA' },
    { needle: 'italy',          iso3: 'ITA' },
    { needle: 'brazilian',      iso3: 'BRA' },
    { needle: 'brazil',         iso3: 'BRA' },
    { needle: 'canadian',       iso3: 'CAN' },
    { needle: 'canada',         iso3: 'CAN' },
    { needle: 'mexican',        iso3: 'MEX' },
    { needle: 'mexico',         iso3: 'MEX' },
    { needle: 'australian',     iso3: 'AUS' },
    { needle: 'australia',      iso3: 'AUS' },
    { needle: 'argentine',      iso3: 'ARG' },
    { needle: 'argentina',      iso3: 'ARG' },
    { needle: 'turkish',        iso3: 'TUR' },
    { needle: 'turkey',         iso3: 'TUR' },
    { needle: 'iranian',        iso3: 'IRN' },
    { needle: 'iran ',          iso3: 'IRN' },
    { needle: 'israeli',        iso3: 'ISR' },
    { needle: 'israel',         iso3: 'ISR' },
    { needle: 'egyptian',       iso3: 'EGY' },
    { needle: 'egypt',          iso3: 'EGY' },
    { needle: 'norwegian',      iso3: 'NOR' },
    { needle: 'norway',         iso3: 'NOR' },
    { needle: 'swedish',        iso3: 'SWE' },
    { needle: 'sweden',         iso3: 'SWE' },
    { needle: 'finnish',        iso3: 'FIN' },
    { needle: 'finland',        iso3: 'FIN' },
    { needle: 'polish',         iso3: 'POL' },
    { needle: 'poland',         iso3: 'POL' },
    { needle: 'ukrainian',      iso3: 'UKR' },
    { needle: 'ukraine',        iso3: 'UKR' },
    { needle: 'kazakh',         iso3: 'KAZ' },
    { needle: 'singapore',      iso3: 'SGP' },
    { needle: 'philippines',    iso3: 'PHL' },
    { needle: 'filipino',       iso3: 'PHL' },
    { needle: 'vietnam',        iso3: 'VNM' },
    { needle: 'thailand',       iso3: 'THA' },
    { needle: 'malaysia',       iso3: 'MYS' },
    { needle: 'indonesia',      iso3: 'IDN' },
    { needle: 'nigeria',        iso3: 'NGA' },
    { needle: 'kenya',          iso3: 'KEN' },

    // ── Spaceports and well-known launch sites ─────────────────
    { needle: 'baikonur',       iso3: 'KAZ' },
    { needle: 'vandenberg',     iso3: 'USA' },
    { needle: 'kennedy space center', iso3: 'USA' },
    { needle: 'cape canaveral', iso3: 'USA' },
    { needle: 'starbase',       iso3: 'USA' },
    { needle: 'boca chica',     iso3: 'USA' },
    { needle: 'wallops',        iso3: 'USA' },
    { needle: 'wenchang',       iso3: 'CHN' },
    { needle: 'jiuquan',        iso3: 'CHN' },
    { needle: 'taiyuan',        iso3: 'CHN' },
    { needle: 'xichang',        iso3: 'CHN' },
    { needle: 'sriharikota',    iso3: 'IND' },
    { needle: 'tanegashima',    iso3: 'JPN' },
    { needle: 'uchinoura',      iso3: 'JPN' },
    { needle: 'kourou',         iso3: 'GUF' },
    { needle: 'french guiana',  iso3: 'GUF' },
    { needle: 'mahia',          iso3: 'NZL' },
    { needle: 'naro',           iso3: 'KOR' },
    { needle: 'plesetsk',       iso3: 'RUS' },
    { needle: 'vostochny',      iso3: 'RUS' },
];

/* ── URL host anchors ──────────────────────────────────────────
 * Publisher domain → country. Used when title keywords fail.
 * Includes the major news outlets in our RSS feed list plus a
 * country-code TLD fallback (.fr → FRA, .jp → JPN, etc.). */
const HOST_ANCHORS: { host: string; iso3: string }[] = [
    // ── Dedicated space media ──
    { host: 'spacenews.com',          iso3: 'USA' },
    { host: 'nasaspaceflight.com',    iso3: 'USA' },
    { host: 'spaceflightnow.com',     iso3: 'USA' },
    { host: 'space.com',              iso3: 'USA' },
    { host: 'teslarati.com',          iso3: 'USA' },
    { host: 'arstechnica.com',        iso3: 'USA' },
    { host: 'europeanspaceflight.com', iso3: 'FRA' },
    { host: 'spacepolicyonline.com',  iso3: 'USA' },
    { host: 'spaceflightinsider.com', iso3: 'USA' },
    { host: 'payloadspace.com',       iso3: 'USA' },
    { host: 'parabolicarc.com',       iso3: 'USA' },
    { host: 'spacenewsfeed.com',      iso3: 'GBR' },
    { host: 'thespacereview.com',     iso3: 'USA' },
    { host: 'russianspaceweb.com',    iso3: 'RUS' },
    { host: 'satellite-evolution.com', iso3: 'GBR' },
    { host: 'universetoday.com',      iso3: 'CAN' },
    { host: 'skyandtelescope.org',    iso3: 'USA' },
    { host: 'earthsky.org',           iso3: 'USA' },
    { host: 'scientificamerican.com', iso3: 'USA' },
    { host: 'satellitetoday.com',     iso3: 'USA' },
    { host: 'spaceindustrynews.com',  iso3: 'GBR' },
    { host: 'satnews.com',            iso3: 'USA' },
    { host: 'spacewatch.global',      iso3: 'DEU' },
    { host: 'spaceq.ca',              iso3: 'CAN' },
    { host: 'breakingdefense.com',    iso3: 'USA' },
    { host: 'defensenews.com',        iso3: 'USA' },
    { host: 'spaceweather.com',       iso3: 'USA' },
    { host: 'phys.org',               iso3: 'USA' },
    { host: 'sciencedaily.com',       iso3: 'USA' },
    // ── Agency / official ──
    { host: 'nasa.gov',               iso3: 'USA' },
    { host: 'jpl.nasa.gov',           iso3: 'USA' },
    { host: 'esa.int',                iso3: 'FRA' },
    { host: 'jaxa.jp',                iso3: 'JPN' },
    { host: 'global.jaxa.jp',         iso3: 'JPN' },
    { host: 'isro.gov.in',            iso3: 'IND' },
    { host: 'cnsa.gov.cn',            iso3: 'CHN' },
    { host: 'roscosmos.ru',           iso3: 'RUS' },
    { host: 'kari.re.kr',             iso3: 'KOR' },
    { host: 'dlr.de',                 iso3: 'DEU' },
    { host: 'cnes.fr',                iso3: 'FRA' },
    { host: 'asi.it',                 iso3: 'ITA' },
    { host: 'asc-csa.gc.ca',          iso3: 'CAN' },
    { host: 'gov.uk',                 iso3: 'GBR' },
    // ── Generalist media with known HQ ──
    { host: 'reuters.com',            iso3: 'GBR' },
    { host: 'reutersagency.com',      iso3: 'GBR' },
    { host: 'bbc.co.uk',              iso3: 'GBR' },
    { host: 'bbc.com',                iso3: 'GBR' },
    { host: 'bbci.co.uk',             iso3: 'GBR' },
    { host: 'theguardian.com',        iso3: 'GBR' },
    { host: 'nytimes.com',            iso3: 'USA' },
    { host: 'washingtonpost.com',     iso3: 'USA' },
    { host: 'cnn.com',                iso3: 'USA' },
    { host: 'cnbc.com',               iso3: 'USA' },
    { host: 'bloomberg.com',          iso3: 'USA' },
    { host: 'forbes.com',             iso3: 'USA' },
    { host: 'investing.com',          iso3: 'USA' },
    { host: 'apnews.com',             iso3: 'USA' },
    { host: 'npr.org',                iso3: 'USA' },
    { host: 'nature.com',             iso3: 'GBR' },
    { host: 'newscientist.com',       iso3: 'GBR' },
    { host: 'scmp.com',               iso3: 'HKG' },
];

/** Country-coded TLD → ISO3 · last-line guess when neither the
 *  title nor the explicit host list matched. */
const TLD_ANCHORS: Record<string, string> = {
    us:  'USA', com: '',    // .com is too generic, skip
    uk:  'GBR', fr:  'FRA', de:  'DEU', es:  'ESP', it:  'ITA',
    nl:  'NLD', be:  'BEL', se:  'SWE', no:  'NOR', fi:  'FIN',
    dk:  'DNK', pl:  'POL', cz:  'CZE', ch:  'CHE', at:  'AUT',
    ru:  'RUS', ua:  'UKR', kz:  'KAZ',
    jp:  'JPN', cn:  'CHN', kr:  'KOR', in:  'IND', sg:  'SGP',
    au:  'AUS', nz:  'NZL', ca:  'CAN', mx:  'MEX', br:  'BRA',
    ar:  'ARG', cl:  'CHL',
    il:  'ISR', ae:  'ARE', sa:  'SAU', tr:  'TUR', ir:  'IRN',
    eg:  'EGY', za:  'ZAF', ng:  'NGA', ke:  'KEN',
};

export interface NewsAnchor {
    iso3: string;
    lat: number;
    lng: number;
}

/** Best-effort geo anchor for a news headline. Returns null when
 *  neither the title nor the URL host resolve · the caller must
 *  not invent a random fallback in that case. */
export function anchorNews(title: string, url?: string): NewsAnchor | null {
    if (title) {
        const t = ' ' + title.toLowerCase() + ' ';
        for (const { needle, iso3 } of TITLE_ANCHORS) {
            if (t.includes(needle)) {
                const cap = CAPITALS[iso3];
                if (cap) return { iso3, lat: cap[0], lng: cap[1] };
            }
        }
    }
    if (url) {
        const host = parseHost(url);
        if (host) {
            for (const { host: h, iso3 } of HOST_ANCHORS) {
                if (host === h || host.endsWith('.' + h)) {
                    const cap = CAPITALS[iso3];
                    if (cap) return { iso3, lat: cap[0], lng: cap[1] };
                }
            }
            /* Last shot · country-coded TLD. */
            const dot = host.lastIndexOf('.');
            if (dot >= 0) {
                const tld = host.slice(dot + 1);
                const iso3 = TLD_ANCHORS[tld];
                if (iso3) {
                    const cap = CAPITALS[iso3];
                    if (cap) return { iso3, lat: cap[0], lng: cap[1] };
                }
            }
        }
    }
    return null;
}

function parseHost(url: string): string | null {
    try {
        return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
        return null;
    }
}
