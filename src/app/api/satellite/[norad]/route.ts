import { NextResponse } from 'next/server';
import { satelliteFor, tiersFor, relatedByOperator, satNameFor } from '@/lib/satellites';
import { launchesBySatellite } from '@/lib/launches';

/* ──────────────────────────────────────────────────────────────
   /api/satellite/[norad] — one satellite's merged entity record.

   G4 payload diet · `satellites.ts` (5.75 MB GCAT + 1.3 MB Wikidata +
   0.5 MB NORAD→vehicle map) and `launches.ts` (2.92 MB GCAT launches)
   are now SERVER-ONLY. SatelliteDetail used to import them directly,
   shipping all three catalogues to the browser. This route does the
   merge server-side and returns just the one record the ficha needs,
   plus the small derived bits (tier flags, related operators, the
   deploying launch) so the client makes a single round trip.

   `satelliteFor` performs a live SATCAT lookup, so the response is not
   build-static · short s-maxage with SWR keeps it cheap without going
   stale on the live orbit fields.
   ────────────────────────────────────────────────────────────── */

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ norad: string }> },
) {
    const { norad } = await params;
    const key = String(norad || '').trim();
    if (!/^\d+$/.test(key)) {
        return NextResponse.json({ error: 'invalid norad' }, { status: 400 });
    }

    const record = await satelliteFor(key);
    const tiers = tiersFor(key);
    // Related satellites sharing an operator · resolve display names here
    // so the client chip cloud needs no second catalogue lookup.
    const related = relatedByOperator(key, 5).map(n => ({ norad: n, name: satNameFor(n) }));
    // The launch that deployed this payload (null for most catalogue sats).
    const launch = record?.norad ? launchesBySatellite(String(record.norad)) : null;

    return NextResponse.json(
        { record, tiers, related, launch },
        {
            headers: {
                'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
            },
        },
    );
}
