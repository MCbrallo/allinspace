'use server';

/**
 * On demand UI translation through DeepL.
 *
 * Security. Both exported functions are Server Actions, and a
 * Server Action id is published in the client bundle, so anyone who reads the
 * JavaScript can invoke them by POSTing to any route with a `Next-Action`
 * header. The platform audit did exactly that against production with no
 * credentials and got a real DeepL response back, which means an anonymous
 * caller could spend the site's DEEPL_API_KEY quota at will and use the
 * deployment as a free translation proxy.
 *
 * Three guards now stand in front of the upstream call, in the order that
 * costs least first:
 *   1. an allowlist of target languages · the UI offers exactly three,
 *   2. a hard character cap per call,
 *   3. a per process budget on the number of upstream calls per window,
 *      which is deliberately global rather than per IP: a Server Action has
 *      no request object to key on, so the only honest limit is a total one.
 *
 * The cache is checked before any of the paid path, so repeated UI strings,
 * which is what this feature actually serves, never touch the budget.
 * Whenever a guard trips the function returns the original text, which is the
 * same graceful degradation as a missing key: the interface stays in English
 * rather than breaking.
 */

/** Only the languages the picker offers. Anything else is refused. */
const ALLOWED_LANGS = new Set(['es', 'fr', 'pt']);

/** Longest string this feature ever legitimately translates. */
const MAX_CHARS = 1200;

/** Upstream calls allowed per window, across the whole server instance. */
const BUDGET_CALLS = 240;
const BUDGET_WINDOW_MS = 60 * 60 * 1000;

let budgetSpent = 0;
let budgetResetAt = 0;

/** True when an upstream call is allowed, and books it. */
function takeBudget(n = 1): boolean {
    const now = Date.now();
    if (now > budgetResetAt) {
        budgetSpent = 0;
        budgetResetAt = now + BUDGET_WINDOW_MS;
    }
    if (budgetSpent + n > BUDGET_CALLS) return false;
    budgetSpent += n;
    return true;
}

/** Shared entry guard for both actions. Returns false when the call must not
 *  reach DeepL. Cheap checks first so abuse costs nothing. */
function allowed(targetLang: string, chars: number): boolean {
    if (!ALLOWED_LANGS.has(targetLang)) return false;
    if (chars <= 0 || chars > MAX_CHARS) return false;
    return true;
}

// ── Server-side translation cache ────────────────────────────────────────────
const cache = new Map<string, string>();

function cacheKey(text: string, lang: string): string {
  return `${lang}:${text.slice(0, 200)}`;
}

// ── DeepL API Free (500K chars/month) ────────────────────────────────────────
const DEEPL_KEY = process.env.DEEPL_API_KEY || '';
// Free keys use free-api endpoint; Pro keys use api.deepl.com
const DEEPL_BASE = DEEPL_KEY.endsWith(':fx')
  ? 'https://api-free.deepl.com/v2'
  : 'https://api.deepl.com/v2';

export async function translateText(
  text: string,
  targetLang: string
): Promise<string> {
  if (!text || targetLang === 'en') return text;
  if (text.length < 2) return text;

  // Cache first · repeated UI strings never reach the guards or the quota.
  const key = cacheKey(text, targetLang);
  const cached = cache.get(key);
  if (cached) return cached;

  if (!allowed(targetLang, text.length)) return text;
  if (!takeBudget()) return text;

  if (!DEEPL_KEY) {
    console.warn('[Translation] No DEEPL_API_KEY set — returning original text.');
    return text;
  }

  // DeepL uses uppercase language codes; PT needs PT-BR or PT-PT
  const langMap: Record<string, string> = { es: 'ES', fr: 'FR', pt: 'PT-BR' };
  const target = langMap[targetLang] || targetLang.toUpperCase();

  try {
    const res = await fetch(`${DEEPL_BASE}/translate`, {
      method: 'POST',
      headers: {
        'Authorization': `DeepL-Auth-Key ${DEEPL_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: [text.slice(0, 5000)],
        source_lang: 'EN',
        target_lang: target,
      }),
      next: { revalidate: 86400 },
    });

    if (!res.ok) {
      console.error(`[Translation] DeepL error ${res.status}: ${res.statusText}`);
      return text;
    }

    const data = await res.json();
    const translated: string = data?.translations?.[0]?.text;
    if (!translated || translated === text) return text;

    cache.set(key, translated);
    return translated;
  } catch (e) {
    console.error('[Translation] Fetch failed:', e);
    return text;
  }
}

// ── Batch translation (single API call) ──────────────────────────────────────
export async function translateBatch(
  texts: string[],
  targetLang: string
): Promise<string[]> {
  if (targetLang === 'en') return texts;
  if (!DEEPL_KEY) return texts;

  /* Same guards as the single string action. The batch is charged one budget
   * unit per call, not per string, because it is a single upstream request. */
  const totalChars = texts.reduce((n, t) => n + (t ? t.length : 0), 0);
  if (!allowed(targetLang, totalChars)) return texts;
  if (!takeBudget()) return texts;

  const langMap: Record<string, string> = { es: 'ES', fr: 'FR', pt: 'PT-BR' };
  const target = langMap[targetLang] || targetLang.toUpperCase();

  // Separate cached vs uncached
  const results: string[] = new Array(texts.length);
  const uncachedIndices: number[] = [];
  const uncachedTexts: string[] = [];

  texts.forEach((text, i) => {
    if (!text || text.length < 2) {
      results[i] = text;
      return;
    }
    const cached = cache.get(cacheKey(text, targetLang));
    if (cached) {
      results[i] = cached;
    } else {
      uncachedIndices.push(i);
      uncachedTexts.push(text);
    }
  });

  if (uncachedTexts.length === 0) return results;

  try {
    const res = await fetch(`${DEEPL_BASE}/translate`, {
      method: 'POST',
      headers: {
        'Authorization': `DeepL-Auth-Key ${DEEPL_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: uncachedTexts.map(t => t.slice(0, 5000)),
        source_lang: 'EN',
        target_lang: target,
      }),
      next: { revalidate: 86400 },
    });

    if (!res.ok) return texts;

    const data = await res.json();
    data.translations.forEach((item: any, idx: number) => {
      const translated = item?.text;
      const originalIdx = uncachedIndices[idx];
      if (translated && translated !== texts[originalIdx]) {
        results[originalIdx] = translated;
        cache.set(cacheKey(texts[originalIdx], targetLang), translated);
      } else {
        results[originalIdx] = texts[originalIdx];
      }
    });

    return results;
  } catch {
    return texts;
  }
}
