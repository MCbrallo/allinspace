'use client';

import { anchorNews } from './newsAnchor';
import { formatTMinus } from './BriefingTool';
import type { LaunchItem, NewsItem } from './useBriefingData';

/**
 * The Briefing pins, in one place.
 *
 * Briefing puts two kinds of marker on the world: a rocket on every pad
 * with something queued, and a dot on every country a headline is about.
 * Both were written inside `WorkspaceGlobe`, as vanilla DOM builders for
 * three-globe's `htmlElementsData` layer, and the clustering that feeds
 * them was inline in the same file's `htmlData` memo.
 *
 * So the 2D map had none of it. Not "a simpler version of it" · none.
 * No rockets, no news dots, the hover contract with the feed rows dead
 * at one end, the fly-to-the-pin dead at one end, and two of the five
 * popover kinds (`launch-cluster`, `news-cluster`) unreachable, because
 * the only things that could ever open them lived on the globe. Briefing
 * is the tool the app opens on, and in 2D it was a ticker and a gold
 * blanket over a satellite photo.
 *
 * This module owns the parts that are the same on any projection: how
 * launches and headlines collapse into pins, what a pin looks like, and
 * what clicking one opens. What it deliberately does NOT own is how a
 * pin gets onto a surface, or how events are bound · three-globe wants a
 * detached `HTMLElement` with listeners on it, Leaflet wants a `divIcon`
 * of markup plus its own event API. Those stay with each renderer.
 */

/* ── The pins ──────────────────────────────────────────────────────── */

export interface LaunchPinItem {
    mission: string;
    provider: string;
    pad: string;
    net: string;
    lat: number;
    lng: number;
    description: string;
    orbit: string;
}

export interface NewsPinItem {
    title: string;
    source: string;
    url: string;
    publishedAt: string;
}

export type BriefingPin =
    | {
        kind: 'launch';
        lat: number; lng: number;
        /** Present on a single-launch pin. */
        mission?: string;
        provider?: string;
        net?: string;
        description?: string;
        orbit?: string;
        pad: string;
        /** Present on a cluster · more than one launch from this pad. */
        count?: number;
        launches?: LaunchPinItem[];
    }
    | {
        kind: 'news';
        lat: number; lng: number;
        iso3: string;
        count: number;
        items: NewsPinItem[];
    };

/**
 * Collapse the two feeds into markers.
 *
 * Launches group by pad coordinates rounded to 2 dp (~1.1 km), so the
 * eleven queued at Vandenberg SLC-4E read as one marker with a count
 * rather than eleven unclickable pins on the same pixel. Headlines group
 * by the country the anchor resolves to; a headline that anchors to
 * nothing is not placed, because inventing a location for it would be
 * worse than leaving it in the feed.
 */
export function clusterBriefingPins(
    launches: LaunchItem[],
    news: NewsItem[],
): BriefingPin[] {
    const out: BriefingPin[] = [];

    const pads = new Map<string, { lat: number; lng: number; pad: string; items: LaunchPinItem[] }>();
    for (const l of launches) {
        if (l.lat == null || l.lng == null) continue;
        const key = `${l.lat.toFixed(2)},${l.lng.toFixed(2)}`;
        let c = pads.get(key);
        if (!c) { c = { lat: l.lat, lng: l.lng, pad: l.pad, items: [] }; pads.set(key, c); }
        c.items.push({
            mission: l.name, provider: l.provider, pad: l.pad, net: l.net,
            lat: l.lat, lng: l.lng,
            description: l.description ?? '', orbit: l.orbit ?? '',
        });
    }
    for (const c of pads.values()) {
        if (c.items.length === 1) {
            const l = c.items[0];
            out.push({
                kind: 'launch', lat: l.lat, lng: l.lng,
                mission: l.mission, provider: l.provider, pad: l.pad, net: l.net,
                description: l.description, orbit: l.orbit,
            });
        } else {
            out.push({ kind: 'launch', lat: c.lat, lng: c.lng, pad: c.pad, count: c.items.length, launches: c.items });
        }
    }

    const byCountry = new Map<string, { iso3: string; lat: number; lng: number; items: NewsPinItem[] }>();
    for (const n of news) {
        const a = anchorNews(n.title, n.url);
        if (!a) continue;
        let c = byCountry.get(a.iso3);
        if (!c) { c = { iso3: a.iso3, lat: a.lat, lng: a.lng, items: [] }; byCountry.set(a.iso3, c); }
        c.items.push({ title: n.title, source: n.source, url: n.url, publishedAt: n.publishedAt });
    }
    for (const c of byCountry.values()) {
        out.push({ kind: 'news', lat: c.lat, lng: c.lng, iso3: c.iso3, count: c.items.length, items: c.items });
    }

    return out;
}

/* ── What a pin looks like ─────────────────────────────────────────── */

export interface PinMarkup {
    /** Root class · the CSS for both already exists in explore.css. */
    className: string;
    /** Inner HTML. No listeners: the caller binds its own. */
    html: string;
    /** Native tooltip. */
    title: string;
    /** Stable id, so a popover can point back at the pin that opened it. */
    pinId: string;
    /** What the feed rows match against for the two-way hover. */
    hoverKey: string;
    isCluster: boolean;
    /** Rendered box, which Leaflet needs up front to centre the icon. */
    size: [number, number];
}

/* Lucide `Rocket`, the same glyph the Tools rail uses. Inline because
 * neither consumer takes a React tree: three-globe wants an HTMLElement
 * and Leaflet wants an HTML string. */
const ROCKET_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden>' +
        '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09Z" />' +
        '<path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2Z" />' +
        '<path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />' +
        '<path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />' +
    '</svg>';

/** Escape the few characters that would break out of an attribute or a
 *  text node. Mission names and headlines are upstream strings. */
function esc(s: string): string {
    return String(s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function pinMarkup(d: BriefingPin): PinMarkup {
    if (d.kind === 'launch') {
        const count = d.count ?? 1;
        const isCluster = count > 1;
        /* A cluster is keyed by its pad and a single pin by its mission,
         * because that is what the two feeds put in the store. */
        const hoverKey = isCluster ? d.pad : (d.mission ?? d.pad);
        return {
            className: 'ws-launch-spot',
            isCluster,
            pinId: isCluster ? `launchpad:${d.pad}` : `launch:${d.mission}`,
            hoverKey,
            size: [34, 34],
            html:
                '<span class="ws-launch-spot-pulse" aria-hidden></span>' +
                `<span class="ws-launch-spot-disc" aria-hidden>${ROCKET_SVG}</span>` +
                (isCluster ? `<span class="ws-launch-spot-badge" aria-hidden>${count}</span>` : ''),
            title: isCluster
                ? `${count} launches · ${d.pad}`
                : `${formatTMinus(d.net ?? '')} · ${d.mission} · ${d.provider} · ${d.pad}`,
        };
    }

    const count = d.count ?? d.items.length;
    const isCluster = count > 1;
    const first = d.items[0];
    return {
        className: 'ws-news-pin',
        isCluster,
        pinId: `news:${d.iso3}`,
        /* iso3, so every feed row anchored to this country lights up. */
        hoverKey: d.iso3,
        size: isCluster ? [22, 22] : [12, 12],
        html: isCluster
            ? `<span class="ws-news-pin-badge" aria-hidden>${count}</span>`
            : '<span class="ws-news-pin-dot" aria-hidden></span>',
        title: isCluster
            ? `${count} stories · ${d.iso3}`
            : first ? `${esc(first.title)} · ${esc(first.source)}` : d.iso3,
    };
}

/* ── What clicking one opens ───────────────────────────────────────── */

/**
 * The popover payload for a pin, or null when there is nothing to open.
 * `screenX` / `screenY` are viewport coordinates of the pin's centre ·
 * both renderers take them from the marker element's own bounding rect,
 * because the popover positions itself against the viewport.
 */
export function pinPopover(d: BriefingPin, screenX: number, screenY: number): Record<string, unknown> | null {
    if (d.kind === 'launch') {
        const isCluster = (d.count ?? 1) > 1;
        if (isCluster) {
            return {
                kind: 'launch-cluster', screenX, screenY,
                pad: d.pad, lat: d.lat, lng: d.lng, launches: d.launches,
            };
        }
        return {
            kind: 'launch', screenX, screenY,
            mission: d.mission, provider: d.provider, pad: d.pad, net: d.net,
            lat: d.lat, lng: d.lng, pinId: `launch:${d.mission}`,
            ...(d.description ? { description: d.description } : {}),
            ...(d.orbit ? { orbit: d.orbit } : {}),
        };
    }

    const count = d.count ?? d.items.length;
    if (count > 1) {
        return {
            kind: 'news-cluster', screenX, screenY,
            iso3: d.iso3, lat: d.lat, lng: d.lng, items: d.items,
        };
    }
    const first = d.items[0];
    if (!first) return null;
    return {
        kind: 'news', screenX, screenY,
        title: first.title, source: first.source, url: first.url,
        publishedAt: first.publishedAt,
        lat: d.lat, lng: d.lng, pinId: `news:${d.iso3}`,
    };
}
