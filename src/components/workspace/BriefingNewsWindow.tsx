'use client';

import { useMemo, useState } from 'react';
import { useWorkspace } from './workspaceStore';
import FloatingWindow from './FloatingWindow';
import { useSpaceNews } from './useBriefingData';
import { formatAgo } from './BriefingTool';
import { anchorNews } from './newsAnchor';
import { resolveNewsSource } from './newsSource';
import { ageLabel, isStale } from '@/lib/freshness';

/**
 * Briefing · space news window. Replaces the news section of the
 * combined right rail with a standalone floating window. Clicking
 * a row opens the news popover (same UX as clicking a map pin)
 * with the publisher, the headline and a link to the source story.
 */
export default function BriefingNewsWindow() {
    const { activeTool, setBriefingPopover, hoveredNewsIso3, setHoveredNewsIso3 } = useWorkspace();
    const { news, fetchedAt, loading, error } = useSpaceNews(30);

    /* F2a.1 · on a small screen the default Briefing buried the globe under
     * stacked windows. Mount folded to the reopener pill instead ·
     * evaluated once at mount (matchMedia, not CSS hiding) and only
     * honored by FloatingWindow when no persisted geometry exists.
     *
     * The query is the compact shell's, not a 640px guess of its own: on
     * that layout the folded pill lands in the dock above the tab bar,
     * where both feeds sit side by side and neither hides the map. Kept as
     * a literal because this reads the viewport once at mount rather than
     * subscribing · see lib/useCompactShell for the same expression. */
    const [mountFolded] = useState(
        () => typeof window !== 'undefined'
            && window.matchMedia('(max-width: 767px), (max-height: 450px) and (max-width: 1024px)').matches,
    );

    /* Resolve each row's geo anchor once · used for both the fly-to
     * on click AND the bidirectional hover key. Rows that don't
     * resolve get null and skip both behaviours. */
    const rows = useMemo(
        () => news.map(n => {
            const a = anchorNews(n.title, n.url);
            return { n, ago: formatAgo(n.publishedAt), anchor: a, source: resolveNewsSource(n.source, n.url).label };
        }),
        [news],
    );

    /* Freshness grammar · silence means fresh. The age caption only
     * appears once the payload crosses the news threshold.
     *
     * The subtitle also states the ORDER. The list is ranked by
     * importance and then by time, which is the right order for a
     * briefing and is invisible to a reader looking at the timestamp
     * column: a 9h row above a 10d row above a 0.4d row reads as a
     * broken sort rather than as a judgement about which story matters.
     * Saying so costs three words and removes the confusion. */
    const baseSubtitle = rows.length === 1 ? '1 story' : `${rows.length} stories`;
    const ranked = rows.length > 1 ? `${baseSubtitle} · by importance` : baseSubtitle;
    const age = rows.length > 0 && isStale('news', fetchedAt) ? ageLabel(fetchedAt) : null;
    const subtitle = age
        ? `${ranked} · ${age.charAt(0).toLowerCase()}${age.slice(1)}`
        : ranked;

    if (activeTool !== 'briefing') return null;

    return (
        <FloatingWindow
            id="briefing-news"
            title="Space news"
            subtitle={subtitle}
            defaultSide="right"
            defaultOffset={20}
            defaultTop={356}
            defaultW={360}
            defaultH={220}
            minW={280}
            minH={160}
            defaultMinimized={mountFolded}
        >
            {loading && rows.length === 0 ? (
                <p className="ws-fw-empty">Loading…</p>
            ) : error && rows.length === 0 ? (
                <p className="ws-fw-empty">The news feed is unreachable right now.</p>
            ) : rows.length === 0 ? (
                <p className="ws-fw-empty">No stories from the tracked feeds right now.</p>
            ) : (
                <ul className="ws-fw-list">
                    {rows.map((f, i) => (
                        <li key={i}>
                            <button
                                type="button"
                                className="ws-fw-row"
                                data-kind="news"
                                data-hovered={(f.anchor && hoveredNewsIso3 === f.anchor.iso3) || undefined}
                                onMouseEnter={() => f.anchor && setHoveredNewsIso3(f.anchor.iso3)}
                                onMouseLeave={() => setHoveredNewsIso3(null)}
                                onClick={(ev) => {
                                    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                                    /* The pre-resolved row anchor is the source
                                     * of truth for both fly-to and cluster
                                     * grouping. Unresolved stories simply open
                                     * without a fly-to · no random fallback. */
                                    const a = f.anchor;
                                    setBriefingPopover({
                                        kind: 'news',
                                        screenX: r.right - 24,
                                        screenY: r.top + r.height / 2,
                                        title: f.n.title,
                                        source: f.n.source,
                                        url: f.n.url,
                                        publishedAt: f.n.publishedAt,
                                        ...(a
                                            ? { lat: a.lat, lng: a.lng, pinId: `news:${a.iso3}` }
                                            : {}),
                                    });
                                }}
                                title={`${f.n.title} · ${f.source}`}
                            >
                                <span className="ws-fw-row-when">{f.ago}</span>
                                <span className="ws-fw-row-body">
                                    <span className="ws-fw-row-title">{f.n.title}</span>
                                    <span className="ws-fw-row-meta">{f.source}</span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </FloatingWindow>
    );
}
