/**
 * Cross-check for the Ask answer.
 *
 * WHY THIS EXISTS · on the first end-to-end run of the migrated route, asked
 * one of the three questions the interface itself suggests, the model
 * answered:
 *
 *   "Six African countries have signed the Artemis Accords: South Africa,
 *    Nigeria, Morocco, Rwanda, Mauritius, and Angola."
 *
 * The table in front of it said seven, and named Botswana and Senegal. South
 * Africa is in that table with artemis_accords = no. So the model dropped two
 * countries that qualify and added one that does not, from data that was
 * complete, correct and immediately above the question, with no internet
 * access and temperature 0.
 *
 * That is the whole argument for this file. The existing guards could not see
 * it: every ISO3 returned was a real country, so the code filter passed them,
 * and "six" is a small number, so the numeric check passed it too. The answer
 * was wrong in the one way that matters here, and it would have been
 * published.
 *
 * WHAT IT DOES · when a question maps onto a predicate this file understands,
 * the set of countries is computed from the data and compared with the set the
 * model returned. A disagreement means the answer is not published.
 *
 * WHAT IT DOES NOT DO · it does not parse every question. Anything it cannot
 * recognise returns null and the answer goes out on the earlier guards alone.
 * This is a floor, not a ceiling: it catches the filter questions, which are
 * the ones the product advertises and the ones a table can settle exactly.
 */

export interface AskRow {
    iso3: string;
    region: string;
    agency: string | null;
    sovereignLaunch: boolean;
    astronauts: number | null;
    artemis: boolean;
    ostRatified: boolean;
    strategyPresent: boolean;
    satellites: number;
    companies: number;
    stations: number;
    hasLaw: boolean | null;
}

interface Predicate {
    id: string;
    re: RegExp;
    test: (r: AskRow) => boolean;
    /** Reads after a count: "7 countries in Africa <label>." */
    label: string;
    /** Set when the predicate has a quantity worth totalling. */
    metric?: (r: AskRow) => number;
    unit?: string;
}

/* Both languages sit in the same pattern. The site is English and the author
 * asks in Spanish, and a vocabulary gap reads to a user exactly like a bug. */
const PREDICATES: Predicate[] = [
    { id: 'artemis', re: /\bartemis\b/i, test: r => r.artemis, label: 'have signed the Artemis Accords' },
    { id: 'astronauts', re: /astronaut|cosmonaut|crewed|astronauta|tripulad/i, test: r => (r.astronauts ?? 0) > 0, label: 'have flown an astronaut', metric: r => r.astronauts ?? 0, unit: 'astronauts flown' },
    { id: 'launch-from-territory', re: /sovereign launch|launch(ed)? from|orbital launch|lanzamiento orbital|lanzado desde/i, test: r => r.sovereignLaunch, label: 'have had an orbital launch from their territory' },
    { id: 'agency', re: /space agency|agencia espacial/i, test: r => !!r.agency, label: 'have a space agency on record' },
    { id: 'strategy', re: /national (space )?strategy|estrategia (espacial|nacional)/i, test: r => r.strategyPresent, label: 'have a published national space strategy' },
    { id: 'ost', re: /outer space treaty|\bost\b|tratado del espacio/i, test: r => r.ostRatified, label: 'have ratified the Outer Space Treaty' },
    { id: 'law', re: /(national )?space law|ley espacial/i, test: r => r.hasLaw === true, label: 'have a national space law' },
    { id: 'satellites', re: /satellite|sat[eé]lite|payload|on orbit|en [oó]rbita/i, test: r => r.satellites > 0, label: 'have at least one satellite on orbit', metric: r => r.satellites, unit: 'satellites on orbit' },
    { id: 'companies', re: /compan(y|ies)|firms?|empresas?/i, test: r => r.companies > 0, label: 'have a catalogued aerospace company', metric: r => r.companies, unit: 'catalogued aerospace companies' },
    { id: 'stations', re: /ground station|estaci[oó]n(es)? terrena/i, test: r => r.stations > 0, label: 'have a catalogued ground station', metric: r => r.stations, unit: 'ground stations' },
];

const REGIONS: Record<string, string> = {
    africa: 'Africa', 'áfrica': 'Africa', europe: 'Europe', europa: 'Europe',
    asia: 'Asia', oceania: 'Oceania', 'oceanía': 'Oceania', caribbean: 'Caribbean', caribe: 'Caribbean',
    'north america': 'North America', 'latin america': 'Latin America', latinoam: 'Latin America',
    'middle east': 'Middle East', 'oriente medio': 'Middle East', 'central asia': 'Central Asia',
};

/** A question with a negation reverses its last predicate ("flown astronauts
 *  but has NO launch site"). Detected, but only used to decline: working out
 *  which clause the negation binds to is not something a regex should be
 *  trusted with, and a wrong guess here would reject good answers. */
const NEGATION = /\bno\b|\bnot\b|without|but has|lacks|sin\b|pero no/i;

/**
 * The single country a question is about, or null.
 *
 * Added after the resolver answered "How many aerospace companies does
 * Portugal have?" with the world total, 1,315 across 91 countries. It knew
 * how to scope by region and not by country, so the country name was read as
 * no scope at all and the predicate ran over everything. A confident wrong
 * answer from our own code is worse than the model's, because there is no
 * model to blame and no guard behind it.
 *
 * Two countries named means a comparison, which this returns null for: the
 * model writes those, and it does it well once the table is unambiguous.
 */
function scopedCountry(q: string, names: Map<string, string>): string | null {
    const hits = countryHits(q, names);
    return hits.length === 1 ? hits[0] : null;
}

/** Every country the question names, longest name first so a short name
 *  cannot claim a question about a longer one that contains it. */
function countryHits(q: string, names: Map<string, string>): string[] {
    const hits: string[] = [];
    /* Longest name first so "Guinea" cannot claim a question about Papua New
     * Guinea, and so "Congo" does not shadow "Democratic Republic of the
     * Congo". */
    const byLength = [...names.entries()].sort((a, b) => b[1].length - a[1].length);
    let rest = q;
    for (const [iso3, name] of byLength) {
        if (name.length < 4) continue;
        const re = new RegExp(`\\b${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
        if (re.test(rest)) {
            hits.push(iso3);
            rest = rest.replace(re, ' ');   // consumed, so it cannot match twice
            if (hits.length > 2) break;     // enough to know it is not a lookup
        }
    }
    return hits;
}

export interface CrossCheck {
    /** The ISO3 set the data supports, sorted. */
    expected: string[];
    /** Which predicate was recognised, for the log. */
    predicate: string;
    /** The region the question scoped to, when it named one. */
    region: string | null;
    /** The matching rows, ordered by the metric when there is one. */
    matched: AskRow[];
    /** The predicate that matched, for building the sentence. */
    def: Predicate;
}

/** Is the question asking for a total rather than a list. */
const IS_TOTAL = /how many|how much|cu[aá]nt|total|combined|altogether|entera|en total/i;

/** Names in the order the answer should read them. */
function nameOf(iso: string, names: Map<string, string>): string {
    return names.get(iso) ?? iso;
}

/**
 * The country set a question implies, or null when this file cannot settle it.
 * Null is the common case and is not a failure.
 */
export function crossCheck(question: string, rows: AskRow[]): CrossCheck | null {
    const q = question.toLowerCase();

    /* One predicate only. Two or more means a compound question whose logic
     * (and or, and any negation) a pattern list cannot be trusted to
     * reconstruct, so it declines rather than guessing. */
    const hits = PREDICATES.filter(p => p.re.test(q));
    if (hits.length !== 1) return null;
    if (NEGATION.test(q)) return null;

    let scoped = rows;
    let region: string | null = null;
    for (const [k, v] of Object.entries(REGIONS)) {
        if (q.includes(k)) { region = v; scoped = rows.filter(r => r.region === v); break; }
    }

    const def = hits[0];
    const matched = scoped.filter(def.test);
    if (def.metric) matched.sort((a, b) => def.metric!(b) - def.metric!(a));

    return {
        expected: matched.map(r => r.iso3).sort(),
        predicate: def.id,
        region,
        matched,
        def,
    };
}

/**
 * Answer the question from the table, with no model in the path.
 *
 * Preferred over asking a model whenever it applies, for three reasons that
 * all point the same way: it cannot be wrong about the set, it costs nothing,
 * and it works with no API key configured at all. The model is left for the
 * questions this cannot settle.
 *
 * Returns null when the question is not one this file understands.
 */
export function deterministicAnswer(
    question: string, rows: AskRow[], names: Map<string, string>,
): { answer: string; iso3s: string[]; predicate: string } | null {
    const cc = crossCheck(question, rows);
    if (!cc) return null;

    const { matched, def, region } = cc;

    /* A question naming one country is a lookup on that row, not a survey. */
    if (!region) {
        const only = scopedCountry(question.toLowerCase(), names);
        if (only) {
            const row = rows.find(r => r.iso3 === only);
            if (!row) return null;
            const label = nameOf(only, names);
            if (def.metric) {
                const n = def.metric(row);
                return {
                    answer: `${label} has ${n.toLocaleString('en-US')} ${def.unit}.`,
                    iso3s: [only], predicate: def.id,
                };
            }
            /* The labels are written for a plural subject ("have signed"),
             * because that is how they read after a count. One country needs
             * the singular. */
            const singular = def.label.replace(/^have /, 'has ');
            return {
                answer: def.test(row)
                    ? `Yes. ${label} ${singular}.`
                    : `No. The indexed data does not show that ${label} ${singular}.`,
                iso3s: [only], predicate: def.id,
            };
        }
    }

    const scope = region ? ` in ${region}` : '';
    const iso3s = matched.map(r => r.iso3).slice(0, 30);

    if (!matched.length) {
        return {
            answer: `No country${scope} ${def.label} in the indexed data.`,
            iso3s: [], predicate: def.id,
        };
    }

    /* A total was asked for and this predicate has a quantity to total. */
    if (def.metric && IS_TOTAL.test(question)) {
        const total = matched.reduce((s, r) => s + def.metric!(r), 0);
        const top = matched.slice(0, 5)
            .map(r => `${nameOf(r.iso3, names)} ${def.metric!(r)}`).join(', ');
        return {
            answer: `${total.toLocaleString('en-US')} ${def.unit}${scope}, across `
                + `${matched.length} countr${matched.length === 1 ? 'y' : 'ies'}. Led by ${top}.`,
            iso3s, predicate: def.id,
        };
    }

    const shown = matched.slice(0, 12).map(r => nameOf(r.iso3, names)).join(', ');
    const rest = matched.length - Math.min(matched.length, 12);
    return {
        answer: `${matched.length} countr${matched.length === 1 ? 'y' : 'ies'}${scope} `
            + `${def.label}: ${shown}${rest > 0 ? `, and ${rest} more` : ''}.`,
        iso3s, predicate: def.id,
    };
}

/**
 * Compare the model's country set with the one the data supports.
 * Returns a reason string when they disagree, null when they agree or when
 * the question could not be settled here.
 */
export function disagreement(
    question: string, isos: string[], rows: AskRow[], names: Map<string, string>,
): string | null {
    /* A question that names specific countries is a lookup or a comparison,
     * not a survey, so the survey set is the wrong thing to check it against.
     * Comparing "Spain and Portugal" to every country with a satellite would
     * reject a perfectly good answer. */
    if (countryHits(question.toLowerCase(), names).length > 0) return null;

    const cc = crossCheck(question, rows);
    if (!cc) return null;

    /* The route caps the model at 30 codes, so a legitimately larger set
     * arrives truncated. Comparing a truncated list against a full one would
     * reject correct answers, so above the cap only membership is checked. */
    const got = new Set(isos);
    const exp = new Set(cc.expected);
    const wrong = [...got].filter(i => !exp.has(i));
    if (wrong.length) {
        return `${cc.predicate}: returned ${wrong.slice(0, 5).join(', ')} which the data does not support`;
    }
    if (cc.expected.length <= 30 && got.size !== exp.size) {
        const missing = cc.expected.filter(i => !got.has(i));
        return `${cc.predicate}: expected ${exp.size} countries, got ${got.size}`
            + (missing.length ? ` (missing ${missing.slice(0, 5).join(', ')})` : '');
    }
    return null;
}
