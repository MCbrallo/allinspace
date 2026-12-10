import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';

/**
 * Reject URLs that point at the local machine or private network ranges,
 * to prevent this fetch proxy from being used for SSRF (e.g. probing internal
 * services or the cloud metadata endpoint).
 */
function isPublicHttpUrl(raw: string): boolean {
    let u: URL;
    try {
        u = new URL(raw);
    } catch {
        return false;
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;

    const host = u.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.localhost') || host === '0.0.0.0' || host === '[::1]' || host === '::1') {
        return false;
    }

    // IPv4 literal in a private / loopback / link-local range
    const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (v4) {
        const [a, b] = [Number(v4[1]), Number(v4[2])];
        if (a === 10 || a === 127 || a === 0) return false;
        if (a === 192 && b === 168) return false;
        if (a === 172 && b >= 16 && b <= 31) return false;
        if (a === 169 && b === 254) return false; // link-local + cloud metadata
        if (a >= 224) return false;               // multicast / reserved
    }

    // IPv6 unique-local (fc00::/7) and link-local (fe80::/10)
    if (host.startsWith('[fc') || host.startsWith('[fd') || host.startsWith('[fe8') ||
        host.startsWith('[fe9') || host.startsWith('[fea') || host.startsWith('[feb')) {
        return false;
    }

    return true;
}

/**
 * GET /api/admin/check-feed?url=... — Admin-only RSS feed health checker.
 * Verifies the caller is an admin and that the target URL is a public host
 * before proxying the request.
 */
export async function GET(req: NextRequest) {
    const admin = await requireAdmin(req);
    if (!admin.ok) return admin.response;

    const url = req.nextUrl.searchParams.get('url');
    if (!url) {
        return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
    }
    if (!isPublicHttpUrl(url)) {
        return NextResponse.json(
            { status: 'error', error: 'URL must be a public http(s) address.' },
            { status: 400 }
        );
    }

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const res = await fetch(url, {
            signal: controller.signal,
            redirect: 'manual', // do not follow redirects into private hosts
            headers: {
                'User-Agent': 'SpaceCommSimulator/1.0 FeedHealthChecker',
                'Accept': 'application/rss+xml, application/xml, text/xml, */*',
            },
        });
        clearTimeout(timeout);

        // Check if we got a valid response with XML-like content
        const contentType = res.headers.get('content-type') || '';
        const text = await res.text();
        const hasXml = text.includes('<rss') || text.includes('<feed') || text.includes('<channel') || text.includes('<?xml');

        return NextResponse.json({
            status: res.ok && hasXml ? 'ok' : res.ok ? 'warning' : 'error',
            httpStatus: res.status,
            contentType,
            hasValidFeed: hasXml,
            itemCount: (text.match(/<item[\s>]/g) || text.match(/<entry[\s>]/g) || []).length,
            byteLength: text.length,
        });
    } catch (e: unknown) {
        const err = e as { name?: string; message?: string };
        return NextResponse.json({
            status: 'error',
            error: err.name === 'AbortError' ? 'Timeout (8s)' : (err.message || 'Fetch failed'),
        });
    }
}
