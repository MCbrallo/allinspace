"use server";

/**
 * DeepSeek client for the Ask feature.
 *
 * WHY NOT THE GEMINI CLIENT · Gemini moved to prepaid credit and the Ask
 * prompt is unusually input-heavy: the whole country table is resent on every
 * question, so input tokens, not output, are the entire bill. DeepSeek prices
 * a cache hit at roughly a thirtieth of a miss, and this prompt is the ideal
 * shape for it: the table is byte-identical between questions and sits in
 * front of the part that changes.
 *
 * NO SDK · the API is OpenAI-format over plain HTTP, so this is a fetch. A
 * dependency here would buy nothing and cost an install.
 *
 * NO NETWORK ACCESS FOR THE MODEL · there are no tools in the request, the
 * same as the Gemini path it replaces. The model sees the table and nothing
 * else. That is not the same as being unable to invent, which is why the
 * route validates the numbers it returns; see validateAnswer there.
 */

const ENDPOINT = 'https://api.deepseek.com/chat/completions';

/**
 * Flash first. This is constrained extraction over a table the prompt already
 * contains, not a reasoning problem, and flash is the cheap tier by an order
 * of magnitude. Pro is the fallback for an overloaded flash, not an upgrade
 * for a harder question.
 */
const MODEL_CHAIN = ['deepseek-v4-flash', 'deepseek-v4-pro'] as const;

const MAX_RETRIES = 2;
const BASE_DELAY_MS = 1000;
/**
 * v4-flash reasons before it answers, and a question that has to total a
 * column takes its time. The first cut allowed 9 s per attempt and "how many
 * satellites does Africa have" aborted on it every time, so the route always
 * fell back and the model never got to answer at all.
 *
 * The route's own ceiling is 60 s, so the budget is spent as a deadline
 * rather than as a fixed ladder: attempts stop when there is no time left for
 * another, which keeps a slow first attempt from starving the retry and keeps
 * the retry from overrunning the route.
 */
const REQUEST_TIMEOUT_MS = 26000;
const TOTAL_BUDGET_MS = 52000;

export interface GroundedResult {
    text: string;
    /** Which model answered, for the server log. */
    model: string;
    /** DeepSeek reports the cache split; a miss on every call means the
     *  prefix is being invalidated and the bill is ~30x what it should be. */
    cacheHitTokens?: number;
    cacheMissTokens?: number;
}

interface ChatResponse {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_cache_hit_tokens?: number; prompt_cache_miss_tokens?: number };
    error?: { message?: string };
}

/**
 * Ask DeepSeek to answer strictly from `systemInstruction`, which carries the
 * data table. Returns the raw assistant text, expected to be JSON.
 *
 * Throws when the key is missing so the route can answer 'not-configured'
 * rather than 'unavailable' · the two are different facts and the interface
 * says different things about them.
 */
export async function generateGrounded(
    userPrompt: string,
    systemInstruction: string,
): Promise<GroundedResult> {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
        throw new Error(
            'DEEPSEEK_API_KEY is not configured. Add it to your environment variables ' +
            '(Vercel: Settings → Environment Variables).',
        );
    }

    let lastError: Error | undefined;
    const deadline = Date.now() + TOTAL_BUDGET_MS;
    /** Time left, capped at one attempt's worth. Null when there is not
     *  enough left to be worth starting another attempt. */
    const slice = (): number | null => {
        const left = deadline - Date.now();
        return left < 2500 ? null : Math.min(left, REQUEST_TIMEOUT_MS);
    };

    for (const model of MODEL_CHAIN) {
        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            const ms = slice();
            if (ms == null) { lastError ??= new Error('out of time'); break; }
            try {
                const res = await fetch(ENDPOINT, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${apiKey}`,
                    },
                    /* The stable half goes in `system` and the volatile half in
                     * `user`. Prefix caching matches from the start of the
                     * serialised prompt, so the table has to sit ahead of the
                     * question or every call is a cache miss. */
                    body: JSON.stringify({
                        model,
                        messages: [
                            { role: 'system', content: systemInstruction },
                            { role: 'user', content: userPrompt },
                        ],
                        temperature: 0,
                        max_tokens: 4096,
                        /* Documented requirement: json_object mode needs the
                         * word "json" present in the prompt, which the system
                         * instruction carries. */
                        response_format: { type: 'json_object' },
                        stream: false,
                    }),
                    signal: AbortSignal.timeout(ms),
                    cache: 'no-store',
                });

                if (!res.ok) {
                    const status = res.status;
                    /* 401 and 403 are a bad key. Retrying cannot fix it and
                     * three rounds of backoff would just delay the honest
                     * answer by ten seconds. */
                    if (status === 401 || status === 403) {
                        throw new Error(`DEEPSEEK_API_KEY rejected (HTTP ${status})`);
                    }
                    if (status === 429 || status >= 500) {
                        lastError = new Error(`HTTP ${status}`);
                        await backoff(attempt);
                        continue;
                    }
                    throw new Error(`DeepSeek HTTP ${status}`);
                }

                const json = (await res.json()) as ChatResponse;
                const text = json.choices?.[0]?.message?.content ?? '';

                /* Documented caveat of json_object mode: the API occasionally
                 * returns empty content. An empty string parses to nothing and
                 * would surface as "could not answer", so it is worth one more
                 * attempt before giving up on this model. */
                if (!text.trim()) {
                    lastError = new Error('empty content');
                    await backoff(attempt);
                    continue;
                }

                return {
                    text,
                    model,
                    cacheHitTokens: json.usage?.prompt_cache_hit_tokens,
                    cacheMissTokens: json.usage?.prompt_cache_miss_tokens,
                };
            } catch (err) {
                const e = err as Error;
                /* A configuration error is final · surface it now. */
                if (/DEEPSEEK_API_KEY/.test(e.message)) throw e;
                lastError = e;
                if (attempt < MAX_RETRIES - 1 && slice() != null) await backoff(attempt);
            }
        }
        if (slice() == null) break;
    }

    throw lastError ?? new Error('DeepSeek request failed');
}

function backoff(attempt: number): Promise<void> {
    const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 400;
    return new Promise(r => setTimeout(r, delay));
}
