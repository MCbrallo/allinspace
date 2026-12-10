"use server";

import { GoogleGenAI } from "@google/genai";

// Lazily created so a missing API key fails with a clear message at call time
// rather than producing an obscure error deep inside the SDK.
let _genAI: GoogleGenAI | null = null;

function getGenAI(): GoogleGenAI {
    if (_genAI) return _genAI;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error(
            "GEMINI_API_KEY is not configured. Add it to your environment variables " +
            "(Vercel: Settings → Environment Variables)."
        );
    }
    _genAI = new GoogleGenAI({ apiKey });
    return _genAI;
}

// Model fallback chain — if one is overloaded, try the next
const MODEL_CHAIN = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
];

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 2000;

/**
 * Generate content using Gemini with Google Search grounding.
 * Includes automatic retry with exponential backoff and model fallback.
 */
export async function generateWithSearch(
    userPrompt: string,
    systemInstruction: string
): Promise<{ text: string; groundingMetadata?: unknown }> {

    /** Shape of the errors the GenAI SDK may throw — only the fields we read. */
    type GeminiError = { status?: number; httpStatusCode?: number; message?: string };
    let lastError: GeminiError | undefined;

    for (const model of MODEL_CHAIN) {
        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            try {
                const response = await getGenAI().models.generateContent({
                    model,
                    contents: userPrompt,
                    config: {
                        systemInstruction,
                        tools: [{ googleSearch: {} }],
                        temperature: 0.7,
                        maxOutputTokens: 16000,
                    },
                });

                const text = response.text || "";
                const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
                return { text, groundingMetadata };

            } catch (err) {
                const e = err as GeminiError;
                lastError = e;
                const status = e?.status || e?.httpStatusCode || e?.message?.match(/(\d{3})/)?.[1];

                // Only retry on transient errors (429 rate limit, 503 unavailable, 500 internal)
                if (status == 429 || status == 503 || status == 500) {
                    const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 1000;
                    console.warn(`[Gemini] ${model} returned ${status}, retrying in ${Math.round(delay)}ms...`);
                    await new Promise(r => setTimeout(r, delay));
                    continue;
                }

                // Non-retryable error (404 model not found, 400 bad request, etc.)
                console.error(`[Gemini] ${model} failed with non-retryable error:`, e?.message || err);
                break; // Move to next model in the chain
            }
        }

        console.warn(`[Gemini] ${model} exhausted all retries, trying next model...`);
    }

    // All models and retries exhausted
    throw new Error(
        `All Gemini models failed after retries. Last error: ${lastError?.message || JSON.stringify(lastError)}`
    );
}

/**
 * Grounded structured generation · NO Google Search tool and temperature 0, so
 * the model answers ONLY from the dataset passed in the prompt and never
 * invents facts from the open web. Asks for a JSON response. Used by the
 * natural-language "Ask" search so it stays inside the platform's sourced
 * data (anti-fabrication). Same retry + model-fallback as generateWithSearch.
 */
export async function generateGrounded(
    userPrompt: string,
    systemInstruction: string,
): Promise<string> {
    type GeminiError = { status?: number; httpStatusCode?: number; message?: string };
    let lastError: GeminiError | undefined;

    for (const model of MODEL_CHAIN) {
        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
            try {
                const response = await getGenAI().models.generateContent({
                    model,
                    contents: userPrompt,
                    config: {
                        systemInstruction,
                        temperature: 0,
                        // Gemini 2.5 thinking tokens count against the output
                        // budget · with thinking on, a question that needs some
                        // reasoning can spend the whole budget thinking and
                        // return an EMPTY answer. This is a structured-extraction
                        // task, so disable thinking and give a generous ceiling.
                        thinkingConfig: { thinkingBudget: 0 },
                        maxOutputTokens: 4096,
                        responseMimeType: 'application/json',
                    },
                });
                return response.text || '';
            } catch (err) {
                const e = err as GeminiError;
                lastError = e;
                const status = e?.status || e?.httpStatusCode || e?.message?.match(/(\d{3})/)?.[1];
                if (status == 429 || status == 503 || status == 500) {
                    const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 1000;
                    await new Promise(r => setTimeout(r, delay));
                    continue;
                }
                break;
            }
        }
    }
    throw new Error(
        `All Gemini models failed after retries. Last error: ${lastError?.message || JSON.stringify(lastError)}`,
    );
}
