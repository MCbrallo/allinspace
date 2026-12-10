/**
 * Companies-by-country helper · filters the COMPANIES dataset by the
 * country whose name or aliases appear in `locationName`. Stop-gap until
 * every CompanyDef in `ecosystemData.ts` carries an explicit iso3 field
 * (ingest cleanup, separate task).
 *
 * Two callers today: the redesigned country card's Industry tab, and the
 * future OverlayRail Companies catalogue tool.
 */

import { COMPANIES, SECTORS, type CompanyDef, type SectorDef } from './ecosystemData';
import { getAllCountriesByRegion } from './countryRegistry';

/* Pattern → ISO3 map · curated against the locationName free-text strings
 * currently in the dataset. Order matters: more specific patterns first
 * so that "United Kingdom" doesn't match the "United" prefix of "United
 * States". */
const COUNTRY_HINTS: Array<[RegExp, string]> = [
    [/united kingdom|england|scotland|wales|\buk\b/i, 'GBR'],
    [/united states|usa\b|u\.s\.a|\bu\.?s\.?\b/i, 'USA'],
    [/germany|deutschland/i, 'DEU'],
    [/france/i, 'FRA'],
    [/italy/i, 'ITA'],
    [/spain/i, 'ESP'],
    [/portugal/i, 'PRT'],
    [/netherlands/i, 'NLD'],
    [/belgium/i, 'BEL'],
    [/switzerland/i, 'CHE'],
    [/austria/i, 'AUT'],
    [/poland/i, 'POL'],
    [/sweden/i, 'SWE'],
    [/norway/i, 'NOR'],
    [/finland/i, 'FIN'],
    [/denmark/i, 'DNK'],
    [/ireland/i, 'IRL'],
    [/luxembourg/i, 'LUX'],
    [/czech/i, 'CZE'],
    [/greece/i, 'GRC'],
    [/romania/i, 'ROU'],
    [/bulgaria/i, 'BGR'],
    [/hungary/i, 'HUN'],
    [/lithuania/i, 'LTU'],
    [/estonia/i, 'EST'],
    [/latvia/i, 'LVA'],
    [/turkey|türkiye/i, 'TUR'],
    [/india/i, 'IND'],
    [/china/i, 'CHN'],
    [/japan/i, 'JPN'],
    [/south korea|republic of korea|\bkorea\b/i, 'KOR'],
    [/singapore/i, 'SGP'],
    [/malaysia/i, 'MYS'],
    [/indonesia/i, 'IDN'],
    [/philippines/i, 'PHL'],
    [/vietnam/i, 'VNM'],
    [/thailand/i, 'THA'],
    [/taiwan/i, 'TWN'],
    [/australia/i, 'AUS'],
    [/new zealand/i, 'NZL'],
    [/canada/i, 'CAN'],
    [/mexico/i, 'MEX'],
    [/brazil/i, 'BRA'],
    [/argentina/i, 'ARG'],
    [/chile/i, 'CHL'],
    [/colombia/i, 'COL'],
    [/peru/i, 'PER'],
    [/south africa/i, 'ZAF'],
    [/nigeria/i, 'NGA'],
    [/kenya/i, 'KEN'],
    [/rwanda/i, 'RWA'],
    [/egypt/i, 'EGY'],
    [/algeria/i, 'DZA'],
    [/morocco/i, 'MAR'],
    [/israel/i, 'ISR'],
    [/iran/i, 'IRN'],
    [/saudi arabia/i, 'SAU'],
    [/united arab emirates|\buae\b/i, 'ARE'],
    [/qatar/i, 'QAT'],
    [/russia/i, 'RUS'],
    [/ukraine/i, 'UKR'],
    [/kazakhstan/i, 'KAZ'],
    /* 44 companies were unattributed because their
     * locationName referenced countries not yet in the hint table.
     * Patterns added below cover the gaps surfaced by that pass. */
    [/ethiopia/i, 'ETH'],
    [/ecuador/i, 'ECU'],
    [/uganda/i, 'UGA'],
    [/oman/i, 'OMN'],
    [/tunisia/i, 'TUN'],
    [/senegal/i, 'SEN'],
    [/bolivia/i, 'BOL'],
    [/paraguay/i, 'PRY'],
    [/uruguay/i, 'URY'],
    [/cyprus/i, 'CYP'],
    [/c[oô]te d'?ivoire|ivory coast/i, 'CIV'],
    [/cameroon/i, 'CMR'],
    [/angola/i, 'AGO'],
    [/zimbabwe/i, 'ZWE'],
    [/togo/i, 'TGO'],
    [/ghana/i, 'GHA'],
    [/tanzania/i, 'TZA'],
];

/**
 * Normalise a free-text location before matching.
 *
 * the hint table matched raw strings, so a single
 * typographic difference silently dropped a company from its country. The
 * clearest case: the Côte d'Ivoire pattern spells the apostrophe as U+0027
 * while the dataset writes the typographic U+2019, so an entire country
 * attributed nowhere. Folding diacritics and quote characters first fixes
 * that whole class rather than one country at a time.
 */
function normaliseLocation(loc: string): string {
    return loc
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')   // strip combining accents
        .replace(/[‘’ʼ′`]/g, "'")  // curly and prime quotes
        .replace(/[‐-―]/g, '-')  // typographic dashes
        .toLowerCase();
}

/**
 * Registry fallback · every country name from `countryRegistry`, longest
 * first so "Guinea-Bissau" wins over "Guinea" and "South Africa" over
 * "Africa". Built lazily, once. This is what catches the countries nobody
 * remembered to add a hint pattern for; the hint table above still runs
 * first because it carries the aliases a plain name match cannot know
 * (UK, UAE, Ivory Coast, Deutschland).
 */
let REGISTRY_NAMES: Array<[string, string]> | null = null;
function registryNames(): Array<[string, string]> {
    if (REGISTRY_NAMES) return REGISTRY_NAMES;
    const pairs: Array<[string, string]> = [];
    for (const list of Object.values(getAllCountriesByRegion())) {
        for (const entry of list) pairs.push([normaliseLocation(entry.name), entry.iso3]);
    }
    pairs.sort((a, b) => b[0].length - a[0].length);
    REGISTRY_NAMES = pairs;
    return pairs;
}

function isoFromLocation(loc: string | undefined): string | null {
    if (!loc) return null;
    const norm = normaliseLocation(loc);
    for (const [re, iso3] of COUNTRY_HINTS) {
        if (re.test(norm)) return iso3;
    }
    for (const [name, iso3] of registryNames()) {
        /* Word-boundary match so "Chad" does not fire inside "Chadwick"
         * and "Oman" does not fire inside "Romania". */
        if (name.length >= 4 && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(norm)) {
            return iso3;
        }
    }
    return null;
}

/* Memoised single pass over COMPANIES → { iso3: CompanyDef[] }. The map
 * is built once and reused across renders / countries; subsequent calls
 * to `companiesForCountry` are O(1) lookups. */
let INDEX: Map<string, CompanyDef[]> | null = null;

function buildIndex(): Map<string, CompanyDef[]> {
    if (INDEX) return INDEX;
    const m = new Map<string, CompanyDef[]>();
    for (const c of COMPANIES) {
        const iso3 = isoFromLocation(c.locationName);
        if (!iso3) continue;
        const list = m.get(iso3) ?? [];
        list.push(c);
        m.set(iso3, list);
    }
    // Stable order per country: oldest first, then alphabetical · keeps
    // the established players (NASA, ESA, SpaceX, etc.) near the top.
    for (const list of m.values()) {
        list.sort((a, b) => (a.foundedYear || 9999) - (b.foundedYear || 9999) || a.name.localeCompare(b.name));
    }
    INDEX = m;
    return m;
}

export function companiesForCountry(iso3: string): CompanyDef[] {
    return buildIndex().get(iso3.toUpperCase()) ?? [];
}

export function sectorById(id: string): SectorDef | null {
    return SECTORS.find(s => s.id === id) ?? null;
}

export interface SectorBreakdown { sector: SectorDef; count: number }

export function sectorBreakdown(iso3: string): SectorBreakdown[] {
    const list = companiesForCountry(iso3);
    const counts = new Map<string, number>();
    for (const c of list) counts.set(c.sectorId, (counts.get(c.sectorId) ?? 0) + 1);
    return SECTORS
        .map(s => ({ sector: s, count: counts.get(s.id) ?? 0 }))
        .filter(b => b.count > 0)
        .sort((a, b) => b.count - a.count);
}
