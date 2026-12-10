import { NextResponse } from 'next/server';
import { rateLimit, clientKey } from '@/lib/rateLimit';
import { generateGrounded as deepseekGrounded } from '@/lib/deepseekClient';
import { generateGrounded as geminiGrounded } from '@/lib/geminiClient';
import { ATLAS_INDEX } from '@/lib/atlasIndex';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { allJurisdictions } from '@/lib/jurisdiction';
import { activeSatellitesFor } from '@/lib/satellitesByCountry';
import { companiesForCountry } from '@/lib/companiesByCountry';
import { groundStationsFor } from '@/lib/groundStations';
import { budgetFor } from '@/lib/budgetData';
import { disagreement, deterministicAnswer, type AskRow } from '@/lib/askPredicates';
import { resolveCountryDossier } from '@/lib/dossierResolver';

/* ══════════════════════════════════════════════════════════════
   Natural-language "Ask" search — grounded, anti-fabrication.

   The model is a LANGUAGE LAYER and nothing else. It answers from a table
   built here out of the platform's own sourced indexes, with no tools, no
   search and temperature 0, and must return strict JSON {answer, iso3s}.

   Four guards, because they catch different things:
     · no tools in the request  · it cannot look anything up
     · iso3s filtered           · a hallucinated country code cannot reach
                                  the interface
     · disagreement()           · a country set the data does not support
     · validateAnswer()         · a number the table cannot account for

   The last two are the ones that matter. Cutting a model off from the
   internet does not stop it inventing: the training data is inside the
   weights, and "use only the DATA block" is an instruction, not a barrier.
   Asked for the African Artemis signatories with the answer in front of it,
   it named South Africa, which the table marks as not a signatory, and
   dropped Botswana and Senegal, which it marks as signatories. Every code it
   returned was a real country, so the code filter passed them all.

   When a guard fires the reader gets the resolver's answer instead, which is
   the same fact in plainer words, and the honest failure only when there is
   no resolver answer to give.

   Honest states: { status:'ok', answer, iso3s } · { status:'not-configured' }
   when no provider key is set · { status:'unavailable' } on any other failure,
   including an answer that failed validation.
   ══════════════════════════════════════════════════════════════ */

/* An aggregate question makes the model read 208 rows and add a column, and
 * on a reasoning model that runs past thirty seconds. The alternative was to
 * hand it the sums precomputed, which was rejected: the model should
 * answer, not read out an answer we already had. So it gets the time instead. */
export const maxDuration = 60;

/* ── The table ────────────────────────────────────────────────
 * One line per country.
 *
 * The original shape repeated a label in front of every value on every row:
 * "orbital launch has taken place from its territory: " 208 times, and a
 * 53-character parenthetical after it 208 times. Roughly 10,000 of the
 * block's 16,800 tokens were labels, which is to say 60% of every bill was
 * spent restating the schema once per country.
 *
 * The saving is not only money. A shorter stable prefix is a prefix that
 * stays in the provider's context cache, and the economics of this route
 * depend on the table being byte-identical between questions.
 *
 * ── Why key=value and not bare CSV ──
 *
 * The first cut of this was positional CSV, sixteen columns wide, and it read
 * beautifully and cost almost nothing. It also made the model misread the
 * table. Asked to compare Spain and Portugal it answered "47 vs 3" satellites
 * where the data says 52 and 8, and gave Portugal 50 aerospace companies
 * where the data says 3. Portugal's "3" for satellites is its company count:
 * the columns had slid.
 *
 * That is a format defect, not a model defect. Many cells are legitimately
 * empty, so rows carried runs of ",,," and staying aligned meant counting
 * commas across sixteen positions on every row. Naming each field removes the
 * counting entirely, and dropping empty fields means a blank costs nothing
 * instead of costing a comma that has to be counted.
 *
 * The keys are short because they repeat 208 times. The legend lives in the
 * system prompt, stated once.
 */

/** Field key → what it means, rendered into the prompt once. */
const LEGEND: Array<[string, string]> = [
    ['rg', 'macro region'],
    ['ag', 'space agency'],
    ['lau', 'an orbital launch has occurred from this territory (does not imply the state operates the vehicle)'],
    ['ast', 'people from this country who have flown in space'],
    ['astnames', 'their names, up to twelve; a longer roster is truncated and says so'],
    ['astsel', 'selected or reserve astronauts who have NOT flown; never counted in ast'],
    ['art', 'Artemis Accords signatory'],
    ['ost', 'Outer Space Treaty status'],
    ['str', 'national space strategy status'],
    ['sat', 'satellites on orbit'],
    ['co', 'catalogued aerospace companies'],
    ['gs', 'catalogued ground stations'],
    ['bud', 'annual government space budget, millions of US dollars'],
    ['law', 'national space law'],
    ['own', 'full foreign ownership permitted'],
    ['site', 'launch site access'],
];

/** One `key=value` pair, or nothing at all when the value is a genuine blank. */
function kv(key: string, v: unknown): string | null {
    if (v == null || v === '') return null;
    const s = String(v).replace(/[|=\n]/g, ' ').trim();
    return s ? `${key}=${s}` : null;
}

/** The row shape the cross-check needs, plus the columns the numeric
 *  validator totals. One structure so the two guards cannot drift apart. */
type Row = AskRow & { name: string; budget: number | null };

interface Table {
    csv: string; rows: Row[]; isos: Set<string>; census: string;
    names: Map<string, string>;
}

/* Rebuilt only when the satellite census changes, which is at most every
 * COUNTS_TTL_MS. Every rebuild is a cache miss at the provider, so the TTL is
 * deliberately long: a table that changes every minute costs ~30x more to
 * send than one that holds still. */
const COUNTS_TTL_MS = 30 * 60 * 1000;
let TABLE: Table | null = null;
let TABLE_BUILT_AT = 0;

function buildTable(satCounts: Record<string, number> | null, census: string): Table {
    const jur = new Map(allJurisdictions().map(p => [p.iso3, p] as const));
    const lines: string[] = [];
    const rows: Row[] = [];
    const isos = new Set<string>();

    for (const [iso3, e] of Object.entries(ATLAS_INDEX)) {
        const reg = resolveByISO3(iso3);
        const name = reg?.name ?? iso3;
        isos.add(iso3);

        /* Live census when we have it, bundled GCAT snapshot otherwise. This
         * is the same precedence the country cards use, so Ask and the card
         * for the same country cannot disagree. */
        const satellites = satCounts ? (satCounts[iso3] ?? 0) : activeSatellitesFor(iso3);
        const companies = companiesForCountry(iso3).length;
        const stations = groundStationsFor(iso3).length;
        const budget = budgetFor(iso3)?.budgetUsd ?? null;
        /* ── Who has actually flown ──
         *
         * atlas_index carries one number, astronautsCount, and the table used
         * to publish it under the label "astronauts flown". It is not that.
         * Spain's 3 are Pedro Duque, who flew in 1998, and two people selected
         * in 2022 who have not been to space, so Ask answered "Spain has flown
         * 3 astronauts" and was wrong by two. 31 people across 15 countries are
         * in that position, and for India, the UAE, Sweden, Switzerland and
         * Czechia it is half the roster or more.
         *
         * The roster itself settles it: 430 of the 459 carry a mission, 27 have
         * a note that says they have not flown, and 2 are ambiguous. Having
         * flown a mission is the signal, and the two counts are now separate
         * fields so neither can be read as the other.
         *
         * The names go in because the dossier has had them all along and the
         * table did not, so a question as ordinary as "who are the Spanish
         * astronauts" could not be answered from data sitting one import away. */
        const roster = (resolveCountryDossier(iso3)?.people?.astronauts ?? []) as Array<{
            name?: string; missions?: string[]; note?: string;
        }>;
        const hasFlown = (a: { missions?: string[] }) => !!a.missions?.length;
        const flownList = roster.filter(hasFlown);
        const selectedOnly = roster.length - flownList.length;
        /* Fall back to the atlas count only when there is no roster to read,
         * so a country with names is never described by a number that
         * disagrees with them. */
        const astronauts = roster.length ? flownList.length : (e.astronautsCount ?? null);
        const ASTRONAUT_NAME_CAP = 12;
        const astNames = flownList.length && flownList.length <= ASTRONAUT_NAME_CAP
            ? flownList.map(a => a.name).filter(Boolean).join('; ')
            : flownList.length > ASTRONAUT_NAME_CAP
                ? flownList.slice(0, ASTRONAUT_NAME_CAP).map(a => a.name).filter(Boolean).join('; ')
                    + `; and ${flownList.length - ASTRONAUT_NAME_CAP} more not listed here`
                : null;

        const j = jur.get(iso3);
        const law = j?.licensing?.hasNationalLaw?.value;
        const own = j?.ownership?.fullForeignOwnership?.value;
        const site = j?.launchAccess?.launchSiteAccess?.value;

        lines.push([
            `${iso3} ${name}`,
            kv('rg', reg?.macro_region),
            kv('ag', e.agencyName),
            kv('lau', e.sovereignLaunch ? 'yes' : 'no'),
            kv('ast', astronauts),
            kv('astnames', astNames),
            kv('astsel', selectedOnly || null),
            kv('art', e.artemisMember ? 'yes' : 'no'),
            kv('ost', e.ost),
            kv('str', e.strategyStatus),
            kv('sat', satellites),
            kv('co', companies),
            kv('gs', stations),
            kv('bud', budget == null ? null : Math.round(budget / 1e6)),
            kv('law', law == null ? null : (law ? 'yes' : 'no')),
            kv('own', own),
            kv('site', site),
        ].filter(Boolean).join(' | '));

        rows.push({
            iso3, name, region: reg?.macro_region ?? '',
            agency: e.agencyName ?? null,
            sovereignLaunch: !!e.sovereignLaunch,
            astronauts,
            artemis: !!e.artemisMember,
            ostRatified: /ratified/i.test(String(e.ost ?? '')),
            strategyPresent: e.strategyStatus === 'present',
            satellites, companies, stations,
            hasLaw: law == null ? null : !!law,
            budget,
        });
    }
    const names = new Map(rows.map(r => [r.iso3, r.name] as const));
    return { csv: lines.join('\n'), rows, isos, census, names };
}

/**
 * The satellite census, from the same endpoint the country cards read.
 *
 * A relative fetch has no meaning on the server, so the origin comes from the
 * incoming request. If the call fails the table falls back to the bundled
 * GCAT index rather than to zeros: a blank is a blank, but a fabricated zero
 * would read as "this country has no satellites".
 */
async function getTable(origin: string): Promise<Table> {
    if (TABLE && Date.now() - TABLE_BUILT_AT < COUNTS_TTL_MS) return TABLE;

    let counts: Record<string, number> | null = null;
    let census = 'bundled GCAT snapshot (operational and extended payloads)';
    try {
        const r = await fetch(`${origin}/api/satcat?shape=counts`, {
            signal: AbortSignal.timeout(6000),
            cache: 'no-store',
        });
        if (r.ok) {
            const p = await r.json() as {
                byIso?: Record<string, { count?: number }>;
                source?: string; fetchedAt?: string;
            };
            if (p.byIso && p.source && p.source !== 'gcat-local') {
                counts = Object.fromEntries(
                    Object.entries(p.byIso).map(([k, v]) => [k, v?.count ?? 0]),
                );
                census = `CelesTrak SATCAT, active payloads, as of ${String(p.fetchedAt ?? '').slice(0, 10)}`;
            }
        }
    } catch { /* fall through to the bundled snapshot */ }

    TABLE = buildTable(counts, census);
    TABLE_BUILT_AT = Date.now();
    return TABLE;
}

function systemFor(t: Table): string {
    return `You are the search assistant for ALL IN SPACE, a sourced space-intelligence platform.
Answer questions about countries' space programmes USING ONLY the DATA table below.

Hard rules:
- Use ONLY the table. Never use outside knowledge and never invent facts or numbers. If the table cannot answer, say so plainly.
- An empty cell is an honest gap, not a zero. "no" and absent values are negatives or gaps. Do not guess past them.
- Every number you state must be a value in the table or a total you computed from it. Never state a figure you cannot point at.
- Answer in 1 to 3 sentences, specific and neutral. State counts when relevant. No hyphens or dashes.
- Return strict json only, this exact shape: {"answer": string, "iso3s": string[]}. iso3s are the ISO3 codes your answer is about, most relevant first, at most 30. Use [] if none.

Field keys, stated once and used on every row:
${LEGEND.map(([k, d]) => `- ${k} = ${d}`).join('\n')}

Notes on the data:
- sat is ${t.census}.
- A field that is absent from a row is an honest gap. It is not a zero.
- rg is the platform's macro region. Russia is grouped under Europe.

DATA (one country per line, "ISO3 Name" then key=value pairs separated by |):
${t.csv}`;
}

/* ── Answer validation ────────────────────────────────────────
 *
 * Every number in the sentence has to be accountable to the table. The
 * allowlist is built from the data, not from a guess about what sounds
 * plausible:
 *
 *   · any value that literally appears in a numeric column
 *   · any column total over the countries the answer is about
 *   · any column total over the whole table (world figures)
 *   · the size of the answer's own country set
 *   · any number no larger than that set size, which is the only range a
 *     sub-count or a percentage can occupy
 *
 * The last rule is where this is deliberately lenient. "of which three have a
 * launch site" is a claim we cannot recompute without knowing the model's
 * filter, and rejecting every answer that contains one would break the
 * feature to prevent a class of error that stays small by construction: a
 * sub-count can never exceed the set it comes from. The figures worth
 * guarding are the large ones, and those must be pointed at.
 */
function validateAnswer(answer: string, isos: string[], t: Table): string | null {
    const stated = [...answer.matchAll(/\d[\d,.]*/g)]
        .map(m => Number(m[0].replace(/,/g, '').replace(/\.$/, '')))
        .filter(n => Number.isFinite(n));
    if (!stated.length) return null;

    const set = new Set(isos);
    const picked = t.rows.filter(r => set.has(r.iso3));
    const allowed = new Set<number>();

    const cols = ['satellites', 'companies', 'stations', 'astronauts'] as const;

    /* An answer about one or two named countries is making claims about THOSE
     * rows, so it is checked against those rows only. Widening the allowlist
     * to the whole table would accept any number that happens to appear
     * against some other country, which is exactly how "Spain has 47
     * satellites" passed while the table said 52: 47 is a real figure
     * somewhere in the table, just not Spain's. */
    const narrow = picked.length > 0 && picked.length <= 3;
    const scopeRows = narrow ? picked : t.rows;

    for (const r of scopeRows) {
        for (const c of cols) if (r[c] != null) allowed.add(r[c] as number);
        if (r.budget != null) allowed.add(Math.round(r.budget / 1e6));
    }
    for (const c of cols) {
        allowed.add(picked.reduce((s, r) => s + (r[c] ?? 0), 0));
        allowed.add(t.rows.reduce((s, r) => s + (r[c] ?? 0), 0));
    }

    /* Region subtotals. Without these the check rejected "360 ground stations
     * in Europe", which is exactly right: the answer's own country list is
     * capped at 30 codes and Europe has 37 with a station, so the total could
     * not be reproduced from the codes that came back, and the world total is
     * a different number. A regional question is the single most natural
     * thing to ask this dataset and it was the one shape the guard could not
     * verify. */
    const regions = new Set(t.rows.map(r => r.region).filter(Boolean));
    for (const rg of regions) {
        const inRegion = t.rows.filter(r => r.region === rg);
        for (const c of cols) allowed.add(inRegion.reduce((s, r) => s + (r[c] ?? 0), 0));
        allowed.add(Math.round(inRegion.reduce((s, r) => s + (r.budget ?? 0), 0) / 1e6));
        allowed.add(inRegion.length);
        for (const c of cols) allowed.add(inRegion.filter(r => (r[c] ?? 0) > 0).length);
    }
    allowed.add(Math.round(picked.reduce((s, r) => s + (r.budget ?? 0), 0) / 1e6));
    allowed.add(picked.length);
    allowed.add(t.rows.length);

    /* Below the ceiling a number may be a sub-count or a percentage, which
     * cannot be recomputed here. In the narrow case there is no sub-count to
     * make room for, so the ceiling drops to the set size and every stated
     * figure has to be one of those countries' own. */
    const ceiling = narrow ? picked.length : Math.max(picked.length, 100);
    for (const n of stated) {
        if (allowed.has(n)) continue;
        if (n <= ceiling) continue;   // sub-count or percentage range
        return `${n} is not in the table and is not a total of it`;
    }
    return null;
}

export async function POST(request: Request) {
    const rl = rateLimit(`ask:${clientKey(request)}`, 12, 60_000);
    if (!rl.allowed) {
        return NextResponse.json(
            { error: 'Rate limit exceeded. Please slow down.' },
            { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
        );
    }

    let body: { question?: unknown; history?: unknown };
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
    const question = String(body?.question ?? '').trim().slice(0, 300);
    if (!question) return NextResponse.json({ error: 'Empty question' }, { status: 400 });

    /* ── The table, built before anything else ──
     *
     * Everything downstream needs it: it is the model's whole context, it is
     * what the guards check an answer against, and it is what the resolver
     * reads when it has to stand in. */
    const origin = new URL(request.url).origin;
    let table: Table;
    try {
        table = await getTable(origin);
    } catch {
        return json({ status: 'unavailable' });
    }

    /* The model writes every answer. The resolver is kept, but demoted: it is
     * the safety net when the model's answer fails a guard, and it is what
     * lets the route answer at all when no key is configured. A template is a
     * worse read than a sentence, and the better choice is the
     * sentence; it stays behind the guards so a wrong sentence still cannot
     * be published. */
    const direct = deterministicAnswer(question, table.rows, table.names);

    const provider = process.env.DEEPSEEK_API_KEY ? 'deepseek'
        : process.env.GEMINI_API_KEY ? 'gemini'
            : null;
    if (!provider) {
        return direct
            ? json({ status: 'ok', answer: direct.answer, iso3s: direct.iso3s })
            : json({ status: 'not-configured' });
    }

    /* Conversation context · the last few turns so follow-ups work ("and which
     * of those have a launch site?"). Trimmed and capped so the prompt stays
     * bounded. The table, not the history, is the source of truth. */
    const history = Array.isArray(body?.history)
        ? (body.history as Array<{ role?: unknown; text?: unknown }>)
            .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
            .slice(-6)
            .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.text).slice(0, 400)}`)
        : [];

    try {
        const system = systemFor(table);
        const convo = history.length ? `Earlier in this conversation:\n${history.join('\n')}\n\n` : '';
        const user = `${convo}QUESTION: ${question}`;

        let raw: string;
        if (provider === 'deepseek') {
            const r = await deepseekGrounded(user, system);
            raw = r.text;
            if (r.cacheMissTokens != null) {
                console.log(`[ask] ${r.model} · cache hit ${r.cacheHitTokens ?? 0} / miss ${r.cacheMissTokens}`);
            }
        } else {
            /* The Gemini client takes the prompt first and puts the whole
             * thing in one turn; the table rides along in the system slot the
             * same way. */
            raw = await geminiGrounded(user, system);
        }

        let parsed: { answer?: string; iso3s?: unknown };
        try {
            parsed = JSON.parse(raw);
        } catch {
            const m = raw.match(/\{[\s\S]*\}/);
            parsed = m ? JSON.parse(m[0]) : {};
        }
        const answer = String(parsed.answer ?? '').trim();
        const iso3s = Array.isArray(parsed.iso3s)
            ? parsed.iso3s.map(s => String(s).toUpperCase()).filter(s => table.isos.has(s)).slice(0, 30)
            : [];
        if (!answer) {
            return direct
                ? json({ status: 'ok', answer: direct.answer, iso3s: direct.iso3s, checked: true })
                : json({ status: 'unavailable' });
        }

        /* Two checks, in order of what they catch. The cross-check settles the
         * country set against the data and is the one that stops a confidently
         * wrong list; the numeric check catches a figure with nothing behind
         * it. Either one failing withholds the answer. */
        const bad = disagreement(question, iso3s, table.rows, table.names)
            ?? validateAnswer(answer, iso3s, table);
        if (bad) {
            /* The reason is logged, never shown: a rising count here means
             * either the model is drifting or the check is too tight, and
             * both are worth knowing. What the reader gets is the resolver's
             * answer when there is one, which is the same fact in plainer
             * words, and the honest failure only when there is not. */
            console.warn(`[ask] model answer withheld · ${bad} · q="${question.slice(0, 80)}"`);
            return direct
                ? json({ status: 'ok', answer: direct.answer, iso3s: direct.iso3s, checked: true })
                : json({ status: 'unavailable' });
        }

        return json({ status: 'ok', answer, iso3s });
    } catch (e) {
        /* The provider being down, rate limited or misconfigured is not a
         * reason to have nothing to say when the table can answer the
         * question on its own. */
        const msg = (e as Error)?.message || '';
        console.warn(`[ask] provider failed · ${msg.slice(0, 160)}`);
        if (direct) return json({ status: 'ok', answer: direct.answer, iso3s: direct.iso3s, checked: true });
        if (/API_KEY/.test(msg)) return json({ status: 'not-configured' });
        return json({ status: 'unavailable' });
    }
}

function json(payload: Record<string, unknown>) {
    return NextResponse.json(payload, { status: 200, headers: { 'Cache-Control': 'no-store' } });
}
