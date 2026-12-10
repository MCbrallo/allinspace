import { NextResponse } from 'next/server';
import { launchFor, tiersFor } from '@/lib/launches';

/* ──────────────────────────────────────────────────────────────
   /api/launch/[id] — one launch event's merged record.

   G4 payload diet · `launches.ts` imports the 2.92 MB GCAT launch
   catalogue, so it is now SERVER-ONLY. LaunchDetail fetches the single
   record (featured ∪ catalogue merge) plus its tier flags here instead
   of bundling the catalogue. The underlying data is static per build,
   so the response carries long cache headers (CDN-cacheable per id).
   ────────────────────────────────────────────────────────────── */

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const { id } = await params;
    const slug = String(id || '').trim();
    if (!slug) {
        return NextResponse.json({ error: 'missing id' }, { status: 400 });
    }
    const record = launchFor(slug);
    const tiers = tiersFor(slug);
    return NextResponse.json(
        { record, tiers },
        {
            headers: {
                'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
            },
        },
    );
}
