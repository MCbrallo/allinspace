import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';

// ── Configuration ───────────────────────────────────────────────────────────

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// ── Gemini API call with retries ────────────────────────────────────────────

async function callGemini(prompt: string): Promise<string> {
    const url = `${GEMINI_URL}?key=${GEMINI_API_KEY}`;
    const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 16384,
            responseMimeType: 'application/json',
        },
    };

    for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (res.status === 429 || res.status === 503) {
            const wait = (attempt + 1) * 5000;
            await new Promise(r => setTimeout(r, wait));
            continue;
        }

        if (!res.ok) {
            const body = await res.text();
            throw new Error(`Gemini API error ${res.status}: ${body.slice(0, 200)}`);
        }

        const result = await res.json();
        return result.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    }
    throw new Error('Gemini API unavailable after 3 retries. Please try again in a few minutes.');
}

// ── Prompts ─────────────────────────────────────────────────────────────────

function buildCommsAuditPrompt(countries: string[]): string {
    return `You are a data verification specialist for a space communications simulator app.

For each of these countries: ${countries.join(', ')}

Verify and provide the LATEST official values for COMMUNICATION-related data:
- population_total (World Bank or UN, latest year)
- urbanization_pct (World Bank, latest)
- median_age (CIA Factbook or UN, latest)
- internet_users_pct (ITU or World Bank, latest)
- mobile_penetration_pct (GSMA or ITU, latest)
- press_freedom_score (RSF, 0-100 where lower = worse, latest)
- press_freedom_tier (good/satisfactory/problematic/difficult/very_serious)
- internet_freedom (Freedom House: free/partly_free/not_free)
- official_languages
- trust_in_science_pct (Wellcome or Eurobarometer if available)

Return a JSON array where each element has:
{
    "iso3": "XXX",
    "country_name": "Full Name",
    "audit_type": "communication",
    "latest_data": {
        "population_total": 12345678,
        "population_year": 2024,
        "urbanization_pct": 85.2,
        "median_age": 38,
        "internet_users_pct": 92.3,
        "mobile_penetration_pct": 110.5,
        "press_freedom_score": 78.5,
        "press_freedom_tier": "good",
        "press_freedom_year": 2024,
        "internet_freedom": "free",
        "official_languages": ["English"],
        "trust_in_science_pct": 72
    },
    "data_quality_notes": ["Any notes about data availability or recent methodology changes"]
}

Return ONLY the JSON array, no other text.`;
}

function buildSpaceAuditPrompt(countries: string[]): string {
    return `You are a data verification specialist for a space environment monitoring app.

For each of these countries: ${countries.join(', ')}

Verify and provide the LATEST official values for SPACE-related data:
- space_agency_name (official name of their space agency, if any)
- space_agency_established (year founded)
- capability_tier (launch_capable / satellite_operator / emerging / aware / minimal)
- annual_space_budget_usd (latest available, in millions USD)
- satellites_in_orbit (approximate count of active satellites)
- launch_sites (names of operational launch sites, if any)
- international_memberships (ESA, APSCO, CNES partnerships, etc.)
- notable_missions (1-2 most significant recent missions)
- has_astronaut_program (true/false)
- space_law_framework (comprehensive/basic/minimal/none)

Return a JSON array where each element has:
{
    "iso3": "XXX",
    "country_name": "Full Name",
    "audit_type": "space_environment",
    "latest_data": {
        "space_agency_name": "Agency Name",
        "space_agency_established": 1958,
        "capability_tier": "launch_capable",
        "annual_space_budget_usd_millions": 25000,
        "budget_year": 2024,
        "satellites_in_orbit": 5000,
        "launch_sites": ["Cape Canaveral", "Vandenberg"],
        "international_memberships": ["COPUOS"],
        "notable_missions": ["Artemis I (2022)", "JWST (2021)"],
        "has_astronaut_program": true,
        "space_law_framework": "comprehensive"
    },
    "data_quality_notes": ["Any notes about data availability"]
}

Return ONLY the JSON array, no other text.`;
}

// ── Report generator ────────────────────────────────────────────────────────

interface AuditResult {
    iso3: string;
    country_name: string;
    audit_type: string;
    latest_data: Record<string, unknown>;
    data_quality_notes?: string[];
}

function generateCommsReport(results: AuditResult[]): string {
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);

    let report = `# Communication Platform Audit Report

**Generated:** ${now}
**Model:** ${GEMINI_MODEL}
**Countries audited:** ${results.length}

## Latest Official Communication Data

| Country | Population | Urban% | Med.Age | Internet% | Press Freedom | Internet Freedom |
|---------|-----------|--------|---------|-----------|---------------|-----------------|
`;
    for (const r of results.sort((a, b) => a.iso3.localeCompare(b.iso3))) {
        const d = r.latest_data;
        report += `| ${r.iso3} | ${(d.population_total as number)?.toLocaleString() ?? '?'} (${d.population_year ?? '?'}) | ${d.urbanization_pct ?? '?'}% | ${d.median_age ?? '?'} | ${d.internet_users_pct ?? '?'}% | ${d.press_freedom_score ?? '?'} (${d.press_freedom_tier ?? '?'}) | ${d.internet_freedom ?? '?'} |\n`;
    }

    return report + generateNotes(results);
}

function generateSpaceReport(results: AuditResult[]): string {
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);

    let report = `# Space Environment Audit Report

**Generated:** ${now}
**Model:** ${GEMINI_MODEL}
**Countries audited:** ${results.length}

## Latest Official Space Data

| Country | Agency | Est. | Tier | Budget (M$) | Satellites | Astronaut Prog. |
|---------|--------|------|------|-------------|------------|-----------------|
`;
    for (const r of results.sort((a, b) => a.iso3.localeCompare(b.iso3))) {
        const d = r.latest_data;
        report += `| ${r.iso3} | ${d.space_agency_name ?? '—'} | ${d.space_agency_established ?? '—'} | ${d.capability_tier ?? '?'} | ${d.annual_space_budget_usd_millions ?? '?'} | ${d.satellites_in_orbit ?? '?'} | ${d.has_astronaut_program ? 'Yes' : 'No'} |\n`;
    }

    return report + generateNotes(results);
}

function generateNotes(results: AuditResult[]): string {
    let notes = '\n## Notes\n\n';
    for (const r of results) {
        if (r.data_quality_notes && r.data_quality_notes.length > 0) {
            notes += `**${r.iso3} (${r.country_name}):** ${r.data_quality_notes.join(' ')}\n\n`;
        }
    }
    notes += '\n---\n*Compare these values against your dossier profiles to identify any outdated or incorrect data.*\n';
    return notes;
}

// ── API Route Handler ───────────────────────────────────────────────────────

export const maxDuration = 60;

export async function POST(req: Request) {
    const admin = await requireAdmin(req);
    if (!admin.ok) return admin.response;

    if (!GEMINI_API_KEY) {
        return NextResponse.json(
            { error: 'Audit failed', output: '', message: 'GEMINI_API_KEY not configured. Add it in Vercel Settings → Environment Variables.' },
            { status: 500 }
        );
    }

    try {
        const body = await req.json().catch(() => ({}));
        const countries: string[] = body.countries || ['USA', 'GBR', 'FRA', 'DEU', 'JPN'];
        const auditType: string = body.type || 'communication'; // 'communication' | 'space_environment'

        // Limit to 10 countries max per request
        const sample = countries.slice(0, 10);

        const logs: string[] = [];
        logs.push(`Audit type: ${auditType === 'space_environment' ? 'Space Environment' : 'Communication Platform'}`);
        logs.push(`Countries: ${sample.join(', ')}`);
        logs.push(`Model: ${GEMINI_MODEL}`);
        logs.push('Sending to Gemini API...');

        const prompt = auditType === 'space_environment'
            ? buildSpaceAuditPrompt(sample)
            : buildCommsAuditPrompt(sample);

        const responseText = await callGemini(prompt);

        if (!responseText) {
            return NextResponse.json(
                { error: 'Audit failed', output: logs.join('\n'), message: 'Empty response from Gemini API' },
                { status: 500 }
            );
        }

        let results: AuditResult[] = [];
        const sanitized = responseText.replace(/,\s*([}\]])/g, '$1');

        // Try direct parse first
        try {
            results = JSON.parse(sanitized);
        } catch {
            // Try closing truncated brackets
            let fixed = sanitized;
            const openBrackets = (fixed.match(/\[/g) || []).length - (fixed.match(/\]/g) || []).length;
            const openBraces = (fixed.match(/\{/g) || []).length - (fixed.match(/\}/g) || []).length;
            if (openBraces > 0) fixed += '}'.repeat(openBraces);
            if (openBrackets > 0) fixed += ']'.repeat(openBrackets);
            // Remove trailing comma before closing bracket
            fixed = fixed.replace(/,\s*\]/g, ']');
            try {
                results = JSON.parse(fixed);
            } catch {
                // Extract individual complete objects
                const objectMatches = sanitized.matchAll(/\{\s*"iso3"\s*:\s*"[A-Z]{3}"[\s\S]*?"data_quality_notes"\s*:\s*\[[\s\S]*?\]\s*\}/g);
                for (const m of objectMatches) {
                    try {
                        const obj = JSON.parse(m[0]);
                        results.push(obj);
                    } catch { /* skip malformed */ }
                }
            }
        }

        if (results.length === 0) {
            logs.push('Warning: Could not parse any country data from response');
            return NextResponse.json({
                success: true,
                output: logs.join('\n') + '\n\nRaw response:\n' + responseText.slice(0, 4000),
                message: 'Audit complete (raw output — could not parse structured data)',
            });
        }

        logs.push(`Received data for ${results.length}/${sample.length} countries${results.length < sample.length ? ' (response truncated, partial results)' : ''}`);

        const report = auditType === 'space_environment'
            ? generateSpaceReport(results)
            : generateCommsReport(results);

        return NextResponse.json({
            success: true,
            output: logs.join('\n') + '\n\n' + report,
            message: 'Audit complete',
        });
    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        return NextResponse.json(
            { error: 'Audit failed', output: '', message: msg },
            { status: 500 }
        );
    }
}
