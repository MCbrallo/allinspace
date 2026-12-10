import { NextResponse } from 'next/server';
import { resolveCountryDossier } from '@/lib/dossierResolver';

/* ──────────────────────────────────────────────────────────────
   /api/country/[iso3] — one country's full audited dossier.

   Payload · the 4.2 MB `audited_dump.json` used to ship to
   the browser inside the `use client` graph (via dossierResolver →
   metrics.dossierFor → CountryDetail). It is now server-only: this
   route is the single client-facing door to a country's complete
   profile, and the workspace dossier components fetch ONE country on
   selection instead of bundling all 208.

   The data is static per build, so the response is immutable for the
   lifetime of the deploy · long cache headers + force-static.
   ────────────────────────────────────────────────────────────── */

export const dynamic = 'force-static';

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ iso3: string }> },
) {
    const { iso3 } = await params;
    const code = (iso3 || '').toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
        return NextResponse.json({ error: 'invalid iso3' }, { status: 400 });
    }
    // resolveCountryDossier always returns a non-empty profile (regional
    // fallback when no specific record), so there is no 404 path here.
    const dossier = resolveCountryDossier(code);
    return NextResponse.json(dossier, {
        headers: {
            'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
        },
    });
}
