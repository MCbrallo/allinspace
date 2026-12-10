import { NextResponse } from 'next/server';
import { launchesByVehicle, launchesBySpaceport, launchFor } from '@/lib/launches';

/* ──────────────────────────────────────────────────────────────
   /api/launches-by?vehicle=<id>&limit=8
   /api/launches-by?spaceport=<id|code>&limit=8

   Payload · the "notable launches" chip clouds on the launch
   vehicle and spaceport fichas used to pivot the 2.92 MB GCAT launch
   catalogue into the browser (launchesByVehicle/launchesBySpaceport +
   per-slug launchFor). This route resolves the slug→mission pairs
   server-side and returns just `[{ id, mission }]`, so the catalogue
   stays server-only. The result depends on the query string, so the
   route is dynamic; the underlying data is static per build, so the
   response carries long cache headers (CDN-cacheable per query).
   ────────────────────────────────────────────────────────────── */

export async function GET(req: Request) {
    const url = new URL(req.url);
    const vehicle = url.searchParams.get('vehicle');
    const spaceport = url.searchParams.get('spaceport');
    const limitRaw = parseInt(url.searchParams.get('limit') || '8', 10);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 50) : 8;

    let slugs: string[] = [];
    if (vehicle) slugs = launchesByVehicle(vehicle, limit);
    else if (spaceport) slugs = launchesBySpaceport(spaceport, limit);
    else return NextResponse.json({ error: 'vehicle or spaceport required' }, { status: 400 });

    const launches = slugs
        .map(slug => {
            const l = launchFor(slug);
            return l ? { id: l.id, mission: l.mission } : null;
        })
        .filter((x): x is { id: string; mission: string } => x != null);

    return NextResponse.json(
        { launches },
        {
            headers: {
                'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
            },
        },
    );
}
