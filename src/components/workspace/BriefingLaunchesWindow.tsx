'use client';

import { useMemo, useState } from 'react';
import { useWorkspace } from './workspaceStore';
import FloatingWindow from './FloatingWindow';
import { useUpcomingLaunches } from './useBriefingData';
import { formatTMinus } from './BriefingTool';
import { ageLabel, isStale } from '@/lib/freshness';

/**
 * Briefing · upcoming launches window. Replaces the launches section
 * of the old combined right rail with a standalone floating window
 * the user can drag, resize and minimise. Clicking a row opens the
 * launch popover at the row's screen position (same UX as clicking
 * a spot on the globe).
 */
export default function BriefingLaunchesWindow() {
    const { activeTool, setBriefingPopover, hoveredLaunch, setHoveredLaunch } = useWorkspace();
    const { launches, fetchedAt, loading, error } = useUpcomingLaunches(30);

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

    const rows = useMemo(
        () => launches.map(l => ({ l, tminus: formatTMinus(l.net) })),
        [launches],
    );

    /* Freshness grammar · silence means fresh. The age caption only
     * appears once the payload crosses the launches threshold. */
    const baseSubtitle = `Next ${rows.length || 0} from Launch Library 2`;
    const age = rows.length > 0 && isStale('launches', fetchedAt) ? ageLabel(fetchedAt) : null;
    const subtitle = age
        ? `${baseSubtitle} · ${age.charAt(0).toLowerCase()}${age.slice(1)}`
        : baseSubtitle;

    if (activeTool !== 'briefing') return null;

    return (
        <FloatingWindow
            id="briefing-launches"
            title="Upcoming launches"
            subtitle={subtitle}
            defaultSide="right"
            defaultOffset={20}
            defaultTop={116}
            defaultW={360}
            defaultH={220}
            minW={280}
            minH={180}
            defaultMinimized={mountFolded}
        >
            {loading && rows.length === 0 ? (
                <p className="ws-fw-empty">Loading…</p>
            ) : error && rows.length === 0 ? (
                <p className="ws-fw-empty">The launch schedule is unreachable right now.</p>
            ) : rows.length === 0 ? (
                <p className="ws-fw-empty">No upcoming launches on the schedule right now.</p>
            ) : (
                <ul className="ws-fw-list">
                    {rows.map((f, i) => (
                        <li key={i}>
                            <button
                                type="button"
                                className="ws-fw-row"
                                data-kind="launch"
                                data-hovered={hoveredLaunch === f.l.name || undefined}
                                onMouseEnter={() => setHoveredLaunch(f.l.name)}
                                onMouseLeave={() => setHoveredLaunch(null)}
                                onClick={(ev) => {
                                    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                                    /* Only carry coords / pinId when LL2 actually
                                     * shipped them · skipping them keeps the
                                     * Globe from flying to (0,0) and the popover
                                     * from chasing a non existent pin. */
                                    const hasCoords = f.l.lat != null && f.l.lng != null;
                                    setBriefingPopover({
                                        kind: 'launch',
                                        screenX: r.right - 24,
                                        screenY: r.top + r.height / 2,
                                        mission: f.l.name,
                                        provider: f.l.provider,
                                        pad: f.l.pad,
                                        net: f.l.net,
                                        ...(f.l.description ? { description: f.l.description } : {}),
                                        ...(f.l.orbit       ? { orbit: f.l.orbit }             : {}),
                                        ...(hasCoords
                                            ? { lat: f.l.lat as number, lng: f.l.lng as number, pinId: `launch:${f.l.name}` }
                                            : {}),
                                    });
                                }}
                                title={`${f.l.name} · ${f.l.pad}`}
                            >
                                <span className="ws-fw-row-when">{f.tminus}</span>
                                <span className="ws-fw-row-body">
                                    <span className="ws-fw-row-title">{f.l.name}</span>
                                    <span className="ws-fw-row-meta">
                                        {f.l.provider} · {f.l.pad}
                                    </span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </FloatingWindow>
    );
}
