import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, clientKey } from '@/lib/rateLimit';

/* ──────────────────────────────────────────────────────────────
   /api/space-news  —  supplemental RSS-based news aggregator
   Whitelist: fetches ONLY feeds whose terms permit
   headline + link aggregation with attribution — official agency
   feeds (public domain / explicitly reusable) plus a handful of
   space-specialist outlets. Google News RSS re-serving and
   restrictive general-press feeds were removed; see
   src/components/workspace/newsSource.ts for the audit list.
   OPTIMIZED: aggressive in-memory cache + per-feed timeouts.
   ────────────────────────────────────────────────────────────── */

interface RSSArticle {
    title: string;
    url: string;
    source: string;
    published_at: string;
    image_url: string;
    /** Deterministic importance score (set during ranking) · higher = more
     *  major. Surfaced so the UI can later badge hard news if it wants. */
    importance?: number;
    /** Coarse importance band derived from the score · 'major' for the
     *  hard-news leaders, 'standard' otherwise. Advisory only. */
    importance_tier?: 'major' | 'standard';
}

/* ── Topic filter · scoped down for the whitelist era ──
   Every whitelisted feed is space-specialist (agency newsrooms or
   dedicated space journalism), so articles from those hosts pass
   unconditionally. A light, word-boundary keyword check remains
   only as a fallback for the rare item whose link points outside
   a whitelisted domain. Word boundaries prevent the old substring
   false positives ("workspace", "aerospace-adjacent earnings"). */
const SPACE_HOSTS = [
    // Specialist outlets (whitelisted feeds)
    'spacenews.com', 'nasaspaceflight.com', 'spaceflightnow.com',
    'universetoday.com',
    // Agencies (whitelisted feeds)
    'nasa.gov', 'jpl.nasa.gov', 'mars.nasa.gov',
    'esa.int', 'jaxa.jp', 'global.jaxa.jp', 'isro.gov.in',
    'dlr.de', 'gov.uk', 'asc-csa.gc.ca',
];
const SPACE_KEYWORDS_LIGHT = [
    'space', 'spacecraft', 'satellite', 'rocket', 'orbit', 'launch',
    'astronaut', 'cosmonaut', 'lunar', 'moon', 'mars', 'asteroid', 'comet',
    'telescope', 'astronomy', 'astrophysics', 'exoplanet', 'galaxy',
    'nasa', 'esa', 'jaxa', 'isro', 'spacex', 'starlink', 'starship',
    'artemis', 'payload', 'propulsion', 'lander', 'rover', 'iss',
];
const SPACE_KEYWORD_RE = new RegExp(`\\b(?:${SPACE_KEYWORDS_LIGHT.join('|')})`, 'i');
function looksSpaceRelated(title: string, url: string): boolean {
    if (!title) return false;
    try {
        const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
        for (const h of SPACE_HOSTS) if (host === h || host.endsWith('.' + h)) return true;
    } catch { /* malformed url · fall through to keyword check */ }
    return SPACE_KEYWORD_RE.test(title);
}

/* ──────────────────────────────────────────────────────────────
   IMPORTANCE RANKING
   The feed used to be ordered by pure recency, so speculative or
   light pieces (the "alien megastructures might be moon dust"
   class, mostly Universe Today explainers) outranked hard news —
   launches, contracts, agency announcements, policy, mission
   milestones. We now score each article deterministically on three transparent signals and sort by importance, then
   recency:

     final = sourceBase + titleSignal + recencyBonus

   Higher wins. The score is attached to each article (importance
   + importance_tier) so the UI can badge majors later without any
   server change.
   ────────────────────────────────────────────────────────────── */

/* Source tier · base weight by publisher. Official agency newsrooms
   and the hard-news specialist outlets (SpaceNews, Spaceflight Now,
   NASASpaceflight) start high; Universe Today — kept for breadth but
   skewing astronomy explainers/listicles — starts low so it has to
   earn the top via a genuinely hard headline. Keyed by the clean
   label emitted by resolveSource(). */
const SOURCE_BASE: Record<string, number> = {
    // Hard-news specialists · industry of record + launch desks
    'SpaceNews': 9,
    'Spaceflight Now': 9,
    'NASASpaceflight': 8,
    // Official agency newsrooms · announcements, contracts, missions
    'NASA': 7,
    'NASA JPL': 7,
    'NASA Mars': 6,
    'ESA': 7,
    'JAXA': 6,
    'ISRO': 6,
    'DLR': 6,
    'UK Space Agency': 6,
    'Canadian Space Agency': 6,
    // Kept, ranked down · astronomy/explainer skew (CC BY 4.0)
    'Universe Today': 1,
};
const SOURCE_BASE_DEFAULT = 4;

/* Hard-news signals · presence in the TITLE raises importance. Each
   entry is [pattern, weight]. Patterns are word-boundary anchored
   where sensible to avoid substring noise. These are the markers of
   the stories that go on top: launches, money, contracts,
   agency action, mission milestones, crewed ops, anomalies. */
const HARD_SIGNALS: Array<[RegExp, number]> = [
    [/\b(launch|launches|launched|liftoff|lift-off)\b/i, 5],
    [/\b(contract|awarded|awards|wins?|selects?|selected|signs?|signed|deal)\b/i, 5],
    [/\$|\b(billion|million)\b/i, 4],
    [/\b(crew|crewed|astronauts?|cosmonauts?|taikonauts?)\b/i, 3],
    [/\b(dock(s|ed|ing)?|undock(s|ed|ing)?|berth(s|ed|ing)?)\b/i, 3],
    [/\b(land(s|ed|ing)?|touchdown|splashdown|splashes down)\b/i, 3],
    [/\b(deploy(s|ed|ment)?|separat(es|ed|ion))\b/i, 3],
    [/\b(anomaly|failure|failed|scrub(bed)?|aborts?|aborted|explos|mishap)\b/i, 4],
    [/\b(milestone|first(-ever)?|record|completes?|completed|achieves?)\b/i, 3],
    [/\b(mission|orbit|orbital|payload|satellite|satellites|spacecraft|probe|rover|lander)\b/i, 2],
    [/\b(policy|budget|funding|approves?|approved|agreement|treaty|partnership)\b/i, 3],
    // Agency / major-programme names in the title itself
    [/\b(NASA|ESA|JAXA|ISRO|CNSA|Roscosmos|DLR|CNES|Space Force|Pentagon)\b/, 3],
    [/\b(Artemis|Starship|Falcon|Vulcan|Ariane|Soyuz|SLS|Dragon|Starliner|Crew Dragon)\b/, 2],
    [/\b(SpaceX|Blue Origin|Rocket Lab|ULA|Boeing|Lockheed|Northrop|Firefly|Sierra Space)\b/, 2],
];

/* Speculative / soft / listicle signals · presence in the TITLE
   LOWERS importance. These catch the explainer + clickbait register
   flagged ones ("best place to look for alien megastructures
   might be moon dust", "what would happen if the sun stopped"). */
const SOFT_SIGNALS: Array<[RegExp, number]> = [
    [/\b(could|might|may|maybe|perhaps|possibly|seems?|appears?)\b/i, -4],
    [/\bbest (place|way|time|spot)s? to\b/i, -6],
    [/\bwhat (if|would|could|happens?)\b/i, -6],
    [/\b(alien|aliens|megastructure|extraterrestrial|ufo|uap)\b/i, -5],
    [/\b\d+\s+(ways?|things?|reasons?|facts?|times?|places?)\b/i, -5], // listicles
    [/\b(ways? to|things? (you|we)|reasons? (why|to))\b/i, -4],
    [/\b(explained|explainer|guide to|here'?s (how|why|what)|everything you)\b/i, -3],
    [/\b(stunning|amazing|incredible|mysterious|weird|strange|bizarre|surprising)\b/i, -3],
    [/\b(should|would|imagine|wonder|what'?s next)\b/i, -2],
    [/\?$/, -2], // headline phrased as an open question
];

/* ── AGE ────────────────────────────────────────────
   Two defects lived here and they compounded.

   There was no maximum age. A feed that stops publishing keeps being
   fetched, keeps parsing, and keeps offering its last articles for
   ever. mars.nasa.gov is the extreme case: it answers 200 with 25
   well-formed items whose NEWEST is 861 days old. The liveness gate in
   CI passed it every time, because the gate asks whether a feed returns
   items and not whether any of them happened recently.

   And recency could not sink anything. The old bonus ran +3 to 0 over
   ten days and never went below zero, so a 2023 story with strong hard
   signals outscored today's. The briefing showed "Testing seasons lead
   up to Ariane 6 first launch" from December 2023 in its top fifteen,
   between a 9h ago launch and a 4d ago contract. That is what made the
   dates read as random: they were, because the list is ranked and the
   ranking ignored time past day ten.

   Now: anything past the window is dropped before ranking, and age
   carries a real penalty inside the window. */

/** General feed: nothing older than this is a news story. */
const MAX_AGE_DAYS = 30;
/**
 * Country feed: a small space programme can go months without coverage,
 * and erasing its only story to enforce a news window would be worse
 * than showing a dated one. The client already prints the age of every
 * row, so an older country story is labelled, not disguised. The
 * generic fallback set is still held to MAX_AGE_DAYS.
 */
const MAX_AGE_DAYS_COUNTRY = 365;

/** Age in days, or null when the timestamp cannot be read. */
function ageDaysOf(publishedAt: string): number | null {
    const t = new Date(publishedAt).getTime();
    if (!Number.isFinite(t)) return null;
    return (Date.now() - t) / 86_400_000;
}

/**
 * Recency term · rewards fresh and PENALISES old, which the previous
 * bonus never did. +4 today, 0 at two weeks, down to -6 at the thirty
 * day edge. The penalty is deliberately large enough to outweigh the
 * biggest hard-news bonus (+5 for a launch), so a month-old launch
 * story cannot sit above today's on signal strength alone.
 */
function recencyBonus(publishedAt: string): number {
    const ageDays = ageDaysOf(publishedAt);
    if (ageDays === null) return 0;
    if (ageDays <= 0) return 4;
    if (ageDays <= 14) return 4 * (1 - ageDays / 14);
    return Math.max(-6, -6 * ((ageDays - 14) / 16));
}

/** Deterministic importance score for an article · sourceBase +
 *  title signals + recency bonus. No network. */
function importanceScore(a: RSSArticle): number {
    let score = SOURCE_BASE[a.source] ?? SOURCE_BASE_DEFAULT;
    const title = a.title || '';
    for (const [re, w] of HARD_SIGNALS) if (re.test(title)) score += w;
    for (const [re, w] of SOFT_SIGNALS) if (re.test(title)) score += w;
    score += recencyBonus(a.published_at);
    return score;
}

/** Escape a term for use inside a RegExp. */
function escapeRe(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True when an article's title or URL carries any of the country's
 *  space terms. Title matching is word-boundary anchored so a short
 *  term (e.g. "uk", "chad") doesn't match a substring inside an
 *  unrelated word; URL matching uses a hyphenated/loose contains since
 *  slugs don't carry word boundaries. */
function articleMatchesTerms(a: RSSArticle, terms: string[]): boolean {
    if (terms.length === 0) return false;
    const title = (a.title || '').toLowerCase();
    const url = (a.url || '').toLowerCase();
    for (const term of terms) {
        if (!term) continue;
        const re = new RegExp(`\\b${escapeRe(term)}\\b`, 'i');
        if (re.test(title)) return true;
        if (term.length >= 4 && url.includes(term.replace(/[\s’']/g, '-'))) return true;
        if (term.length >= 4 && url.includes(term.replace(/[\s’']/g, ''))) return true;
    }
    return false;
}

/**
 * Take the top `limit` articles without letting one desk own the page.
 *
 * Ranking alone produced a briefing whose first thirteen rows were seven
 * Spaceflight Now items, four of them consecutive Starlink launches. Each
 * one scores highly and correctly: a launch is hard news. Thirteen rows of
 * the same launch desk is still a worse briefing than the same thirteen
 * slots spread across the agencies and the trade press, because the reader
 * learns the same fact four times.
 *
 * This walks the ranked list in order and defers an article once its source
 * has already placed its share, rather than dropping it. Deferred articles
 * are appended in rank order at the end, so nothing is lost and the ordering
 * within a source never changes. With fewer sources than the cap implies,
 * the cap simply never binds.
 */
function spreadBySource(ranked: RSSArticle[], limit: number): RSSArticle[] {
    const sources = new Set(ranked.map(a => a.source)).size;
    if (sources <= 1) return ranked.slice(0, limit);

    /* Two rules, both applied while walking the ranked list in order:
     *   · a source places at most `cap` articles on the page
     *   · a source places at most MAX_RUN in a row
     * The second is what the reader actually feels. The first six rows
     * were four consecutive Starlink launches from one desk; capping the
     * total alone would have left them exactly where they were, just with
     * fewer of them further down. */
    const MAX_RUN = 2;
    const cap = Math.max(3, Math.ceil(limit / 3));

    const pending = [...ranked];
    const out: RSSArticle[] = [];
    const used = new Map<string, number>();
    let lastSource: string | null = null;
    let run = 0;

    while (out.length < limit && pending.length > 0) {
        /* The best remaining article that breaks neither rule. */
        let pick = pending.findIndex(a => {
            if ((used.get(a.source) ?? 0) >= cap) return false;
            return !(a.source === lastSource && run >= MAX_RUN);
        });
        /* Nothing qualifies · relax the run rule before the total cap, so
         * a page with few sources still fills rather than truncating. */
        if (pick === -1) pick = pending.findIndex(a => (used.get(a.source) ?? 0) < cap);
        if (pick === -1) pick = 0;

        const [a] = pending.splice(pick, 1);
        used.set(a.source, (used.get(a.source) ?? 0) + 1);
        run = a.source === lastSource ? run + 1 : 1;
        lastSource = a.source;
        out.push(a);
    }
    return out;
}

/* Articles at or above this score are tagged 'major'. Tuned so a
   hard-news headline from any source, or any decent headline from a
   tier-1 source, clears the bar, while bare agency housekeeping and
   Universe Today explainers fall to 'standard'. */
const MAJOR_THRESHOLD = 11;

// ── In-memory cache (survives across requests within same serverless instance) ──
interface NewsResponse {
    count: number;
    results: RSSArticle[];
    /** True ONLY when no country-specific story matched and the results
     *  are generic major space news. The UI must never present a
     *  fallback payload as the country's own coverage. */
    fallback: boolean;
    /** How many articles actually matched the country's terms. 0 with
     *  fallback:true means "no country coverage in the current window";
     *  the UI should say so plainly rather than mislabel the generic set.
     *  Undefined for non-country (general) requests. */
    countryMatched?: number;
    /**
     * When this payload was assembled from the feeds. The client used to
     * substitute its own clock (`json.fetchedAt ?? new Date()`), so a
     * response served from the two minute cache reported itself as
     * fetched at the moment of the request and the freshness caption
     * could never fire. It is emitted here so the age shown is the age
     * of the data.
     */
    fetchedAt: string;
    /** The age window these results were drawn from, in days. */
    windowDays: number;
    /** How many candidates were dropped for falling outside that window. */
    droppedForAge: number;
}
const CACHE = new Map<string, { data: NewsResponse; ts: number }>();
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

/**
 * Fetch with timeout — kills slow feeds after 3 seconds.
 *
 * The User-Agent matters. Requests with none get 202 and an empty body from
 * jpl.nasa.gov, which read here as "the feed returned nothing" and silently
 * dropped every JPL story. Identifying ourselves, with a contact URL so an
 * operator who dislikes the traffic can find us, returns 100 items.
 */
const UA = 'Mozilla/5.0 (compatible; ALLINSPACE/1.0; +https://allinspace.xyz)';

async function fetchWithTimeout(url: string, timeoutMs = 3000): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            cache: 'no-store',
            headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.8' },
        });
        return res;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Lightweight feed XML → articles parser (no dependencies).
 *
 * Handles the three syndication formats the sources actually use, which the
 * previous version did not. It split on the literal string '<item>', so:
 *
 *   · RSS 2.0     worked          <item>
 *   · RSS 1.0     produced zero   <item rdf:about="…">   · JAXA
 *   · Atom        produced zero   <entry>                · UK Space Agency, CSA
 *
 * Three feeds were therefore live, fetched, parsed and silently discarded on
 * every request, which is how the UK Space Agency and Canada disappeared from
 * a briefing that still listed them as sources.
 *
 * Atom also differs in the two fields that matter: the date is <updated> or
 * <published> rather than <pubDate>, and the link is an href attribute on a
 * <link> element rather than its text content.
 */
function splitEntries(xml: string): string[] {
    /* <item …> and <entry …>, with or without attributes. */
    const parts = xml.split(/<(?:item|entry)(?=[\s>])/i).slice(1);
    return parts.map(p => p.replace(/^[^>]*>/, ''));
}

function parseRSS(xml: string): RSSArticle[] {
    const articles: RSSArticle[] = [];
    const items = splitEntries(xml);

    for (const item of items) {
        const title = extractTag(item, 'title')?.replace(/ - .*$/, '') || '';
        /* Atom carries the target in an attribute; prefer rel="alternate"
         * so a rel="self" or rel="edit" link is never mistaken for it. */
        const url = extractTag(item, 'link') || atomLink(item) || '';
        const pubDate = extractTag(item, 'pubDate')
            || extractTag(item, 'published')
            || extractTag(item, 'updated')
            || extractTag(item, 'dc:date')
            || '';
        const source = resolveSource(item, url);
        const image_url = extractAttr(item, 'media:content', 'url')
            || extractAttr(item, 'enclosure', 'url')
            || '';

        if (!title || !url) continue;

        /* A date the parser cannot read used to become `new Date()`, which
         * stamped the article as breaking news at the moment of the request.
         * That is a fabricated timestamp, it would survive any age window,
         * and it collects the full recency bonus. An article with no usable
         * date is dropped instead. Across the fifteen whitelisted feeds this
         * currently costs nothing: none of them ships an undated item.
         *
         * The old line also called .toISOString() on the result directly, so
         * an unparsable date threw a RangeError inside the per-feed promise
         * and the .catch() below discarded THE WHOLE FEED silently. One bad
         * item could take out a publisher. */
        const iso = toIso(pubDate);
        if (!iso) continue;

        articles.push({
            title: decodeHTMLEntities(title),
            url,
            source: decodeHTMLEntities(source),
            published_at: iso,
            image_url,
        });
    }
    return articles;
}

/** ISO string for a feed date, or null when it cannot be read. Never throws. */
function toIso(raw: string): string | null {
    if (!raw) return null;
    const t = new Date(raw).getTime();
    if (!Number.isFinite(t)) return null;
    /* A feed clock ahead of ours, or a scheduled post, would otherwise
     * rank first for ever on the freshness term. Tolerate a day of skew
     * and reject beyond it. */
    if (t > Date.now() + 86_400_000) return null;
    return new Date(t).toISOString();
}

/**
 * The href of an Atom entry's alternate link · the human readable page.
 *
 * An entry can carry several <link> elements (alternate, self, edit,
 * enclosure) and attribute order is not fixed, so this reads each one and
 * picks by rel rather than trusting a single regex. rel is optional and
 * defaults to alternate per RFC 4287, so a bare <link href="…"/> counts.
 */
function atomLink(item: string): string | null {
    for (const m of item.matchAll(/<link\b([^>]*)\/?>/gi)) {
        const attrs = m[1];
        const rel = attrs.match(/\brel="([^"]*)"/i)?.[1]?.toLowerCase();
        if (rel && rel !== 'alternate') continue;
        const href = attrs.match(/\bhref="([^"]*)"/i)?.[1];
        if (href) return href;
    }
    return null;
}

function extractTag(xml: string, tag: string): string | null {
    const cdataRe = new RegExp(`<${tag}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</${tag}>`, 'i');
    const cdataMatch = xml.match(cdataRe);
    if (cdataMatch) return cdataMatch[1].trim();
    const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
    const match = xml.match(re);
    return match ? match[1].trim() : null;
}

function extractAttr(xml: string, tag: string, attr: string): string | null {
    const re = new RegExp(`<${tag}[^>]*${attr}="([^"]*)"`, 'i');
    const match = xml.match(re);
    return match ? match[1] : null;
}

/* ── Source resolution ──
   Some feeds (SpaceNews) ship junk inside <source>: the inner CDATA is
   a tracking string like "0?ds=true&seed=…", NOT a publisher name. The
   real publisher lives in the <source url="…"> attribute, or — failing
   that — in the article link host. So we resolve in that order and only
   fall back to the inner text / title-derived name when no host is
   available, rejecting anything that looks like a query string. */
function resolveSource(item: string, articleUrl: string): string {
    const fromAttr = labelForHost(hostOf(extractAttr(item, 'source', 'url')));
    if (fromAttr) return fromAttr;
    const fromLink = labelForHost(hostOf(articleUrl));
    if (fromLink) return fromLink;
    const inner = (extractTag(item, 'source') || '').trim();
    if (inner && !looksLikeJunkSource(inner)) return inner;
    return extractSourceFromTitle(item);
}

/** A <source> inner value that is really a tracking fragment, not a
 *  publisher name (e.g. "0?ds=true&seed=…"). */
function looksLikeJunkSource(s: string): boolean {
    return /[?&=]/.test(s) || /^\d/.test(s);
}

/** Hostname (lower-case, no leading www.) of a URL · null when unparsable. */
function hostOf(url: string | null): string | null {
    if (!url) return null;
    try {
        return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
        return null;
    }
}

/* Publisher labels for the whitelisted feed hosts · kept in step with
   the canonical map in src/components/workspace/newsSource.ts so the
   API emits a clean label that the UI then resolves identically. */
const SOURCE_LABELS: Record<string, string> = {
    'spacenews.com': 'SpaceNews',
    'nasaspaceflight.com': 'NASASpaceflight',
    'spaceflightnow.com': 'Spaceflight Now',
    'universetoday.com': 'Universe Today',
    'nasa.gov': 'NASA',
    'jpl.nasa.gov': 'NASA JPL',
    'mars.nasa.gov': 'NASA Mars',
    'esa.int': 'ESA',
    'jaxa.jp': 'JAXA',
    'global.jaxa.jp': 'JAXA',
    'isro.gov.in': 'ISRO',
    'dlr.de': 'DLR',
    'gov.uk': 'UK Space Agency',
    'asc-csa.gc.ca': 'Canadian Space Agency',
};

/** Clean publisher label for a host · matches the longest registered
 *  suffix (blogs.nasa.gov → nasa.gov), else tidies the bare host. Null
 *  when no host is known so the caller can fall back. */
function labelForHost(host: string | null): string | null {
    if (!host) return null;
    const direct = SOURCE_LABELS[host];
    if (direct) return direct;
    for (const key of Object.keys(SOURCE_LABELS)) {
        if (host.endsWith('.' + key)) return SOURCE_LABELS[key];
    }
    const stripped = host.replace(/^(news|blog|blogs|feed|feeds|rss|m)\./, '');
    return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

function extractSourceFromTitle(item: string): string {
    const full = extractTag(item, 'title') || '';
    const match = full.match(/ - ([^-]+)$/);
    return match ? match[1].trim() : 'News';
}

function decodeHTMLEntities(str: string): string {
    return str
        // Numeric entities first · &#8217; (decimal) and &#x2019; (hex)
        .replace(/&#x([0-9a-f]+);/gi, (m, hex) => safeCodePoint(parseInt(hex, 16), m))
        .replace(/&#(\d+);/g, (m, dec) => safeCodePoint(parseInt(dec, 10), m))
        // Named entities · &amp; last so double-encoded input stays literal
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&');
}

/** Convert a numeric code point to a character; return the raw entity on invalid input. */
function safeCodePoint(cp: number, fallback: string): string {
    if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff) return fallback;
    try { return String.fromCodePoint(cp); } catch { return fallback; }
}

/* ── Whitelisted space news feeds  sourcing policy ──
   Only two tiers remain:
   Tier 1 · official agency newsrooms. Content is public domain
            (NASA) or explicitly reusable with attribution (ESA,
            DLR, UK OGL, CSA, JAXA, ISRO government newsrooms).
   Tier 2 · space-specialist outlets that publish open RSS feeds
            for syndication and whose terms permit headline + link
            aggregation with attribution. Universe Today licenses
            its content CC BY 4.0.
   Everything else (Google News re-serving, general press, trade
   press with restrictive terms) was removed — the audit list with
   per-feed reasons lives in src/components/workspace/newsSource.ts.
   Each feed has a 3 s timeout (handled below) so a dead source
   never blocks the response. */
const SPACE_RSS_FEEDS = [
    // ── Tier 1 · official agency feeds (public domain / reusable) ──
    'https://www.nasa.gov/rss/dyn/breaking_news.rss',       // NASA · USA · public domain
    'https://www.nasa.gov/feed/',                           // NASA · general
    'https://blogs.nasa.gov/artemis/feed/',                 // NASA · Artemis
    'https://blogs.nasa.gov/spacestation/feed/',            // NASA · ISS
    'https://science.nasa.gov/feed/',                       // NASA Science · planetary, Earth, astrophysics
    /* NASA Mars · REMOVED. The feed is alive and useless: it
     * answers 200 with 25 well-formed items whose newest is 861 days old
     * and whose oldest is 1,034. It passed the CI liveness gate on every
     * run and contributed nothing but 2023 Curiosity and Ingenuity
     * stories to a live briefing. Its subject matter is already covered
     * by science.nasa.gov/feed, which is the substitution the JPL removal
     * made for the same reason. Restore it if it starts publishing:
     *   https://mars.nasa.gov/rss/api/?feed=news&category=all&feedtype=rss */
    'https://www.esa.int/rssfeed/Our_Activities/Space_News', // ESA · Europe
    'https://www.esa.int/rssfeed/Newsroom',                 // ESA · Newsroom
    'https://global.jaxa.jp/rss/press.rdf',                 // JAXA · Japan (English press releases)
    'https://www.gov.uk/government/organisations/uk-space-agency.atom', // UK Space Agency · OGL
    'https://www.asc-csa.gc.ca/rss/default_eng.xml',        // CSA · Canada (Atom)
    // ── Tier 2 · space-specialist media · open syndication feeds ──
    'https://spacenews.com/feed/',                          // USA · industry of record
    'https://www.nasaspaceflight.com/feed/',                // USA · launch coverage
    'https://spaceflightnow.com/feed/',                     // USA · launch coverage
    'https://www.universetoday.com/feed/',                  // Canada · astronomy · CC BY 4.0
];

export async function GET(request: NextRequest) {
    const rl = rateLimit(`space-news:${clientKey(request)}`, 30, 60_000);
    if (!rl.allowed) {
        return NextResponse.json(
            { count: 0, results: [], error: 'Rate limit exceeded. Please slow down.' },
            { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
        );
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || 'space';
    /* Country-scoped feed (dossier Activity tab) · the client passes a
     * `terms` param: a `;`-joined list of phrases that count as "about
     * this country's space activity" (country name + demonym + national
     * agency + major companies / launch vehicles · see
     * src/lib/countrySpaceTerms.ts). A relevant headline rarely carries
     * the bare country name — it says "CNES", "Ariane 6" or "Kourou" —
     * so we match ANY of the terms rather than the country name alone.
     * When no country-specific story is found we fall back to the most
     * important recent MAJOR space news so the tab is never empty (the
     * client frames it honestly as general coverage). */
    const termsParam = (searchParams.get('terms') || '').trim();
    const countryTerms = termsParam
        ? termsParam.split(';').map(t => t.trim().toLowerCase()).filter(Boolean)
        : [];
    // Served volume · default 60 useful stories , hard
    // ceiling 100. The per-feed fan-out below (PER_FEED) is what actually
    // governs how many candidates the strong sources contribute.
    const limit = Math.min(parseInt(searchParams.get('limit') || '60'), 100);

    // ── Check cache first ──
    const cacheKey = `${query}__${termsParam}__${limit}`;
    const cached = CACHE.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
        return NextResponse.json(cached.data);
    }

    try {
        const allArticles: RSSArticle[] = [];
        const seenUrls = new Set<string>();
        const fetches: Promise<RSSArticle[]>[] = [];

        /* Country scoping now happens AFTER ranking (see below) using the
         * relaxed `terms` list, so the per-feed fetch keeps every fresh
         * article. This lets the fallback-to-major path see the full
         * candidate pool when no country-specific story exists. */
        const isSpecificCountry = countryTerms.length > 0;

        /* Google News RSS re-serving was removed · its terms
         * do not permit redistributing the aggregated feed. */

        /* Per-feed fan-out · how many recent items we pull from each
         * whitelisted feed before ranking. Lifted 10 → 16 so the
         * strong sources (SpaceNews, Spaceflight Now, agencies) are well
         * represented in the candidate pool and a real launch/contract
         * isn't dropped just because a feed posted several items the same
         * day. RSS items arrive newest-first, so this keeps the freshest
         * 16 per source. */
        const PER_FEED = 16;

        // Whitelisted space RSS feeds — 3s timeout per feed
        for (const rssUrl of SPACE_RSS_FEEDS) {
            fetches.push(
                fetchWithTimeout(rssUrl, 3000)
                    /* Force UTF-8 decode rather than trusting the server's
                     * charset header · some feeds mis-declare it and r.text()
                     * then turns the curly apostrophe (’) into mojibake
                     * ("NASAâs"). Every whitelisted feed is UTF-8. */
                    .then(r => r.ok ? r.arrayBuffer().then(buf => new TextDecoder('utf-8').decode(buf)) : '')
                    .then(xml => {
                        if (!xml) return [];
                        /* Keep every fresh item · country scoping is applied
                         * after ranking so the fallback can see the pool. */
                        return parseRSS(xml).slice(0, PER_FEED);
                    })
                    .catch(() => [] as RSSArticle[])
            );
        }


        const results = await Promise.all(fetches);

        /* Age gate · applied before ranking, so a dormant feed's back
         * catalogue never competes with this week's news. The country
         * window is wider on purpose (see MAX_AGE_DAYS_COUNTRY). */
        const ageCap = isSpecificCountry ? MAX_AGE_DAYS_COUNTRY : MAX_AGE_DAYS;
        let droppedForAge = 0;

        for (const batch of results) {
            for (const a of batch) {
                if (seenUrls.has(a.url)) continue;
                /* Topic gate · whitelisted hosts pass directly; the
                 * light keyword fallback only guards the rare item
                 * whose link points outside a whitelisted domain. */
                if (!looksSpaceRelated(a.title, a.url)) continue;
                const age = ageDaysOf(a.published_at);
                if (age === null || age > ageCap) { droppedForAge++; continue; }
                seenUrls.add(a.url);
                allArticles.push(a);
            }
        }

        /* Rank by importance, then recency. Score every article
         * once, tag it (importance + importance_tier) so the UI can
         * badge majors later, then sort: higher score first; ties broken
         * by newest published_at. This pushes launches, contracts,
         * agency announcements, policy and mission milestones to the top
         * and sinks speculative/listicle explainers — without dropping
         * any source. */
        for (const a of allArticles) {
            const s = importanceScore(a);
            a.importance = Math.round(s * 100) / 100;
            a.importance_tier = s >= MAJOR_THRESHOLD ? 'major' : 'standard';
        }
        allArticles.sort((a, b) => {
            const byScore = (b.importance ?? 0) - (a.importance ?? 0);
            if (byScore !== 0) return byScore;
            return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
        });

        /* Country scoping (relaxed) · keep articles whose title or URL
         * carries ANY of the country's space terms — name, demonym,
         * national agency, major companies / launch vehicles. Matching
         * uses word-ish boundaries on the title to avoid substring noise
         * (so "Chad" doesn't match "orchard"). When the match is empty we
         * fall back to the top MAJOR space stories and flag `fallback`
         * so the client frames them honestly as general coverage. */
        let scoped = allArticles;
        let fallback = false;
        let countryMatched: number | undefined;
        if (isSpecificCountry) {
            const matched = allArticles.filter(a => articleMatchesTerms(a, countryTerms));
            countryMatched = matched.length;
            if (matched.length > 0) {
                /* Real country coverage exists · return ONLY the matched
                 * articles. fallback stays false so the UI renders them as
                 * the country's own stories. */
                scoped = matched;
                fallback = false;
            } else {
                /* No country-specific story in the current window · return
                 * generic major space news but flag it UNAMBIGUOUSLY so the
                 * UI renders an honest "no country coverage" state and never
                 * mislabels these as the country's. countryMatched stays 0.
                 *
                 * The fallback is held to the GENERAL window: the wider
                 * country window exists so a country's own thin coverage
                 * survives, not so generic filler can be a year old. */
                fallback = true;
                const fresh = allArticles.filter(a => {
                    const age = ageDaysOf(a.published_at);
                    return age !== null && age <= MAX_AGE_DAYS;
                });
                scoped = fresh.filter(a => a.importance_tier === 'major');
                if (scoped.length === 0) scoped = fresh;
                if (scoped.length === 0) scoped = allArticles;
            }
        }

        const responseData: NewsResponse = {
            count: scoped.length,
            results: spreadBySource(scoped, limit),
            fallback,
            ...(isSpecificCountry ? { countryMatched } : {}),
            fetchedAt: new Date().toISOString(),
            windowDays: ageCap,
            droppedForAge,
        };
        CACHE.set(cacheKey, { data: responseData, ts: Date.now() });
        return NextResponse.json(responseData);
    } catch {
        return NextResponse.json({ count: 0, results: [] }, { status: 500 });
    }
}
