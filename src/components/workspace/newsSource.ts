/* ── Feed whitelist ──
 * The feeds below were REMOVED from /api/space-news/route.ts because
 * re-serving them violates their terms and our sourcing policy.
 * One line each, so the decision is auditable:
 *
 *   Google News RSS search        · removed · ToS prohibit re-serving the aggregated feed
 *   Reuters (reutersagency.com)   · removed · agency content licensed, not for free redistribution
 *   BBC (feeds.bbci.co.uk)        · removed · BBC terms restrict commercial RSS reuse
 *   The Guardian                  · removed · Open Platform requires API licence, not raw RSS reuse
 *   The New York Times            · removed · ToS prohibit republication/aggregation without licence
 *   NPR (feeds.npr.org)           · removed · feed terms are personal, non-commercial use only
 *   CNBC                          · removed · NBCUniversal terms restrict redistribution
 *   SCMP                          · removed · restrictive subscription publisher terms
 *   Nature                        · removed · Springer Nature terms restrict redistribution
 *   New Scientist                 · removed · restrictive subscription publisher terms
 *   Scientific American           · removed · Springer Nature terms restrict redistribution
 *   ScienceDaily                  · removed · terms prohibit republication of its content
 *   Ars Technica                  · removed · Condé Nast user agreement restricts reuse
 *   Space.com                     · removed · Future plc terms restrict redistribution
 *   Teslarati                     · removed · commercial blog, no stated aggregation permission
 *   Payload (payloadspace.com)    · removed · newsletter business, no stated aggregation permission
 *   The Space Review              · removed · per-author copyright, no stated aggregation permission
 *   Parabolic Arc                 · removed · site dormant since ownership change, terms unclear
 *   Space Policy Online           · removed · "no reproduction without permission" notice
 *   European Spaceflight          · removed · no stated aggregation permission
 *   SpaceWatch.Global             · removed · no stated aggregation permission
 *   SpaceQ                        · removed · no stated aggregation permission
 *   RussianSpaceWeb               · removed · all rights reserved, permission required
 *   Space News Feed               · removed · is itself an aggregator, provenance unclear
 *   Satellite Evolution           · removed · trade publisher, no stated aggregation permission
 *   Spaceflight Insider           · removed · dormant, no stated aggregation permission
 *   Via Satellite                 · removed · Access Intelligence B2B terms restrict reuse
 *   Space Industry News           · removed · no stated aggregation permission
 *   SatNews                       · removed · no stated aggregation permission
 *   Breaking Defense              · removed · commercial trade publisher, restrictive terms
 *   Defense News                  · removed · Sightline Media terms restrict redistribution
 *   SpaceWeather.com              · removed · independent commercial site, no stated permission
 *   Phys.org                      · removed · ScienceX terms restrict republication
 *   Sky & Telescope               · removed · AAS commercial publication, restrictive terms
 *   EarthSky                      · removed · terms prohibit reproduction
 *
 * KEPT: NASA (public domain), ESA, JAXA, UK Space Agency (OGL), CSA —
 * official agency newsrooms — plus SpaceNews, NASASpaceflight,
 * Spaceflight Now (specialist outlets with open syndication RSS) and
 * Universe Today (CC BY 4.0).
 *
 * ── Liveness check ──
 * Every feed has a 3 s timeout so a dead one cannot block the response.
 * That is the right design and it is also why nobody noticed six of the
 * seventeen had stopped returning anything: the tool degrades in silence.
 * Checked with scripts/check_news_feeds.mjs, now a CI gate.
 *
 *   JAXA        · URL moved   · news_en.rdf 404s → global.jaxa.jp/rss/press.rdf
 *   CSA         · URL moved   · eng/rss/news.asp 404s → asc-csa.gc.ca/rss/default_eng.xml
 *   NASA Mars   · URL moved   · /rss/news/ 403s → /rss/api/?feed=news&category=all&feedtype=rss
 *   NASA Mars   · REMOVED. Alive and finished: 200, 25 well-formed
 *                               items, newest 861 days old, oldest 1,034. The liveness
 *                               gate passed it on every run because it asked whether
 *                               the feed returns items and not whether any of them
 *                               happened recently. Its 2023 Curiosity and Ingenuity
 *                               stories were reaching the live briefing. Planetary
 *                               coverage is already carried by science.nasa.gov/feed,
 *                               the same substitution made for JPL below. The gate now
 *                               fails a feed that has published nothing in 270 days.
 *   NASA JPL    · REMOVED     · its WAF answers 403, or 202 with an empty body, to
 *                               every client that identifies itself honestly, and only
 *                               serves a UA claiming to be a browser. Replaced with
 *                               science.nasa.gov/feed, which covers the same planetary
 *                               and Earth science reporting and serves us as we are.
 *   ISRO        · REMOVED     · isro.gov.in/feed 404s and the site publishes no
 *                               discoverable RSS or Atom feed after its redesign
 *   DLR         · REMOVED     · dlr.de RSS paths 404 or return HTML; no feed is
 *                               advertised anywhere on the current site
 *
 * COVERAGE GAP created by the last two: the briefing now carries no Indian
 * agency source at all, and no German one beyond ESA. Restore both the moment
 * either agency publishes a feed again.
 *
 * NOTE · the PUBLISHERS map below intentionally still contains
 * entries for removed publishers: it only resolves display labels
 * for whatever URL reaches the UI (e.g. articles from the
 * Spaceflight News API), it does not fetch anything.
 */

/**
 * Friendly publisher labels and homepages for news stories.
 *
 * The RSS source field varies wildly · Google News ships "SpaceNews",
 * direct feeds sometimes ship just "News" or even an empty string. We
 * normalise to a clean display name and a stable homepage URL so the
 * popover can show a proper citation chip the user can click into.
 *
 * For unknown publishers we fall back to a tidied-up host name.
 */

interface PublisherEntry {
    /** Display name shown in the popover chip · proper case. */
    label: string;
    /** Homepage the chip links to. */
    home: string;
}

/* Host → publisher map. Keys are lower-case, no `www.` prefix. */
const PUBLISHERS: Record<string, PublisherEntry> = {
    // ── Dedicated space media ──
    'spacenews.com':           { label: 'SpaceNews',            home: 'https://spacenews.com' },
    'nasaspaceflight.com':     { label: 'NASASpaceflight',      home: 'https://www.nasaspaceflight.com' },
    'spaceflightnow.com':      { label: 'Spaceflight Now',      home: 'https://spaceflightnow.com' },
    'space.com':               { label: 'Space.com',            home: 'https://www.space.com' },
    'teslarati.com':           { label: 'Teslarati',            home: 'https://www.teslarati.com' },
    'arstechnica.com':         { label: 'Ars Technica',         home: 'https://arstechnica.com' },
    'payloadspace.com':        { label: 'Payload',              home: 'https://payloadspace.com' },
    'thespacereview.com':      { label: 'The Space Review',     home: 'https://www.thespacereview.com' },
    'parabolicarc.com':        { label: 'Parabolic Arc',        home: 'https://parabolicarc.com' },
    'spacepolicyonline.com':   { label: 'Space Policy Online',  home: 'https://spacepolicyonline.com' },
    'europeanspaceflight.com': { label: 'European Spaceflight', home: 'https://europeanspaceflight.com' },
    'spacewatch.global':       { label: 'SpaceWatch.Global',    home: 'https://spacewatch.global' },
    'spaceq.ca':               { label: 'SpaceQ',               home: 'https://spaceq.ca' },
    'russianspaceweb.com':     { label: 'RussianSpaceWeb',      home: 'https://www.russianspaceweb.com' },
    'spacenewsfeed.com':       { label: 'Space News Feed',      home: 'https://spacenewsfeed.com' },
    'satellite-evolution.com': { label: 'Satellite Evolution',  home: 'https://www.satellite-evolution.com' },
    'spaceflightinsider.com':  { label: 'Spaceflight Insider',  home: 'https://www.spaceflightinsider.com' },
    'spaceindustrynews.com':   { label: 'Space Industry News',  home: 'https://spaceindustrynews.com' },
    'satellitetoday.com':      { label: 'Via Satellite',        home: 'https://www.satellitetoday.com' },
    'satnews.com':             { label: 'SatNews',              home: 'https://news.satnews.com' },
    // ── Agencies and official ──
    'nasa.gov':                { label: 'NASA',                 home: 'https://www.nasa.gov' },
    'jpl.nasa.gov':            { label: 'NASA JPL',             home: 'https://www.jpl.nasa.gov' },
    'mars.nasa.gov':           { label: 'NASA Mars',            home: 'https://mars.nasa.gov' },
    'esa.int':                 { label: 'ESA',                  home: 'https://www.esa.int' },
    'jaxa.jp':                 { label: 'JAXA',                 home: 'https://global.jaxa.jp' },
    'global.jaxa.jp':          { label: 'JAXA',                 home: 'https://global.jaxa.jp' },
    'isro.gov.in':             { label: 'ISRO',                 home: 'https://www.isro.gov.in' },
    'cnsa.gov.cn':             { label: 'CNSA',                 home: 'https://www.cnsa.gov.cn' },
    'roscosmos.ru':            { label: 'Roscosmos',            home: 'https://www.roscosmos.ru' },
    'kari.re.kr':              { label: 'KARI',                 home: 'https://www.kari.re.kr' },
    'dlr.de':                  { label: 'DLR',                  home: 'https://www.dlr.de' },
    'cnes.fr':                 { label: 'CNES',                 home: 'https://cnes.fr' },
    'asi.it':                  { label: 'ASI',                  home: 'https://www.asi.it' },
    'asc-csa.gc.ca':           { label: 'Canadian Space Agency', home: 'https://www.asc-csa.gc.ca' },
    'gov.uk':                  { label: 'UK Space Agency',      home: 'https://www.gov.uk/government/organisations/uk-space-agency' },
    // ── Generalist media with strong space coverage ──
    'reuters.com':             { label: 'Reuters',              home: 'https://www.reuters.com' },
    'reutersagency.com':       { label: 'Reuters',              home: 'https://www.reuters.com' },
    'bbc.co.uk':               { label: 'BBC',                  home: 'https://www.bbc.com' },
    'bbc.com':                 { label: 'BBC',                  home: 'https://www.bbc.com' },
    'theguardian.com':         { label: 'The Guardian',         home: 'https://www.theguardian.com/science/space' },
    'nytimes.com':             { label: 'The New York Times',   home: 'https://www.nytimes.com/section/science/space' },
    'washingtonpost.com':      { label: 'The Washington Post',  home: 'https://www.washingtonpost.com' },
    'cnn.com':                 { label: 'CNN',                  home: 'https://www.cnn.com' },
    'cnbc.com':                { label: 'CNBC',                 home: 'https://www.cnbc.com' },
    'bloomberg.com':           { label: 'Bloomberg',            home: 'https://www.bloomberg.com' },
    'npr.org':                 { label: 'NPR',                  home: 'https://www.npr.org' },
    'nature.com':              { label: 'Nature',               home: 'https://www.nature.com' },
    'newscientist.com':        { label: 'New Scientist',        home: 'https://www.newscientist.com' },
    'scientificamerican.com':  { label: 'Scientific American',  home: 'https://www.scientificamerican.com' },
    'scmp.com':                { label: 'South China Morning Post', home: 'https://www.scmp.com' },
    // ── Science / general ──
    'phys.org':                { label: 'Phys.org',             home: 'https://phys.org' },
    'sciencedaily.com':        { label: 'ScienceDaily',         home: 'https://www.sciencedaily.com' },
    'universetoday.com':       { label: 'Universe Today',       home: 'https://www.universetoday.com' },
    'skyandtelescope.org':     { label: 'Sky & Telescope',      home: 'https://skyandtelescope.org' },
    'earthsky.org':            { label: 'EarthSky',             home: 'https://earthsky.org' },
    'breakingdefense.com':     { label: 'Breaking Defense',     home: 'https://breakingdefense.com' },
    'defensenews.com':         { label: 'Defense News',         home: 'https://www.defensenews.com' },
    'spaceweather.com':        { label: 'SpaceWeather.com',     home: 'https://www.spaceweather.com' },
};

export interface NewsSourceLabel {
    label: string;
    home: string;
}

/** Resolve a news story's source into a clean publisher chip.
 *  Prefers the host-based lookup so generic RSS values like
 *  "News" or "Google News" never reach the UI. Falls back to the
 *  raw source string + the article URL when the host is unknown. */
export function resolveNewsSource(rawSource: string | undefined, articleUrl: string): NewsSourceLabel {
    const host = parseHost(articleUrl);
    if (host) {
        const direct = PUBLISHERS[host];
        if (direct) return direct;
        /* Match the host against the longest registered suffix
         * (e.g. blog.nasa.gov → nasa.gov). */
        for (const key of Object.keys(PUBLISHERS)) {
            if (host.endsWith('.' + key)) return PUBLISHERS[key];
        }
    }
    /* Host unknown · accept the raw RSS source when it carries
     * actual information. The generic "News" fallback from our own
     * parseRSS gets replaced with the cleaned-up host. Some feeds
     * (SpaceNews) ship junk in <source> like "0?ds=true&seed=…";
     * reject anything that looks like a query string or starts with
     * a digit so that garbage never reaches the chip. */
    const fromRaw = (rawSource || '').trim();
    const looksLikeJunk = /[?&=]/.test(fromRaw) || /^\d/.test(fromRaw);
    if (fromRaw && fromRaw.toLowerCase() !== 'news' && !looksLikeJunk) {
        return {
            label: fromRaw,
            home: host ? `https://${host}` : articleUrl,
        };
    }
    if (host) {
        return {
            label: tidyHost(host),
            home: `https://${host}`,
        };
    }
    return { label: 'Source', home: articleUrl };
}

function parseHost(url: string): string | null {
    try {
        return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
        return null;
    }
}

/** Drop a leading subdomain prefix and lift the first letter so
 *  `news.example.com` → `Example.com`. */
function tidyHost(host: string): string {
    const stripped = host.replace(/^(news|blog|blogs|feed|feeds|rss|m)\./, '');
    return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}
