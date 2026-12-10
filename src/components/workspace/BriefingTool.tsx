'use client';

import React, { useEffect, useState } from 'react';
import { useWorkspace } from './workspaceStore';
import {
    useUpcomingLaunches, useSpaceWeather,
    type LaunchItem,
} from './useBriefingData';

/**
 * Briefing tool · the workspace landing experience. Phase 1 of
 *
 *
 * Surfaces owned by the tool:
 *   · Top strip · live countdown to the next imminent launch +
 *     space weather pulse (Kp index + state). Click the Kp side
 *     opens an explainer popover.
 *   · Map        · shared canvas. Launch spots + news pins paint
 *     via WorkspaceGlobe when `activeTool === 'briefing'`.
 *   · Launches window · `<BriefingLaunchesWindow>`, floating,
 *     draggable, resizable, minimisable. Mounted by page.tsx.
 *   · News window     · `<BriefingNewsWindow>`, same primitive,
 *     mounted by page.tsx.
 */
export default function BriefingTool() {
    /* The top live strip belongs to the Briefing surface · per the
     * user, every other tool (Atlas, Compare, Tracker, EO) keeps
     * the canvas clean of the launch/Kp ticker. */
    const { activeTool } = useWorkspace();
    const { launches, loading, error } = useUpcomingLaunches(30);
    if (activeTool !== 'briefing') return null;
    return (
        <BriefingStrip
            nextLaunch={launches[0] ?? null}
            launchesLoading={loading && launches.length === 0}
            /* The hook has always returned `error` and this line has always
             * thrown it away, so a 502 from Launch Library 2 printed "No
             * upcoming launch on the schedule" · an assertion about the
             * world, made from a network failure. The Kp half of this same
             * strip has been honest about it since it was written ("Green
             * is a calm-conditions claim, not a no-data state"); the launch
             * half was not. */
            launchesFailed={!!error && launches.length === 0}
        />
    );
}

/* Top strip · live countdown to the next imminent launch + space
 * weather indicator. The countdown text re-renders every second
 * (local `tick` state) so the seconds change visibly. Space weather
 * pulls every 2 min via the hook's own interval. */
function BriefingStrip({ nextLaunch, launchesLoading, launchesFailed }: {
    nextLaunch: LaunchItem | null;
    launchesLoading: boolean;
    launchesFailed: boolean;
}) {
    const { weather, error: weatherError } = useSpaceWeather();
    const { setBriefingPopover } = useWorkspace();
    /* `tick` increments every second so the countdown recomputes;
     * everything else in the tool keeps its own cadence. */
    const [, setTick] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setTick(t => (t + 1) & 0xffff), 1000);
        return () => clearInterval(id);
    }, []);

    const tminus = nextLaunch ? formatTMinus(nextLaunch.net) : null;
    /* Weather state drives the strip's left edge AND the Kp / state
     * word colour · the four NOAA bands map onto the GAMP colour
     * ladder familiar to operators (green / amber / orange / red). */
    /* No reading yet ⇒ 'unknown' (neutral edge), never 'quiet'. Green is
     * a calm-conditions claim, not a no-data state. */
    const kpLevel: 'unknown' | 'quiet' | 'unsettled' | 'active' | 'storm' =
        !weather ? 'unknown'
            : weather.state === 'Storm' ? 'storm'
                : weather.state === 'Active' ? 'active'
                    : weather.state === 'Unsettled' ? 'unsettled'
                        : 'quiet';

    /* Open the Kp explainer popover · anchored just below the
     * strip's weather cluster so the tail points back at it. */
    const onKpClick = (ev: React.MouseEvent<HTMLButtonElement>) => {
        ev.stopPropagation();
        const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
        setBriefingPopover({
            kind: 'kp-explainer',
            screenX: r.left + r.width / 2,
            screenY: r.bottom + 20,
            kp: weather ? weather.kp : null,
            state: weather ? weather.state : null,
        });
    };

    return (
        <div className="brief-strip" data-kp={kpLevel} role="region" aria-label="Live launch and space weather">
            <span className="brief-strip-countdown">
                {nextLaunch && tminus ? (
                    <>
                        <span className="brief-strip-t">{tminus}</span>
                        <span className="brief-strip-mission">
                            {nextLaunch.name}
                            {' · '}
                            <em>{nextLaunch.provider}</em>
                            {' · '}
                            <em>{nextLaunch.pad}</em>
                        </span>
                    </>
                ) : (
                    <>
                        <span className="brief-strip-t">T minus —</span>
                        <span className="brief-strip-mission">
                            {launchesLoading
                                ? 'Loading the launch schedule'
                                : launchesFailed
                                    ? 'The launch schedule is unreachable right now'
                                    : 'No upcoming launch on the schedule'}
                        </span>
                    </>
                )}
            </span>
            <span className="brief-strip-sep" aria-hidden />
            <button
                type="button"
                className="brief-strip-weather"
                onClick={onKpClick}
                title="What is Kp? Click for the scale and what your current value means."
                aria-label="Open Kp index explainer"
            >
                <span className="brief-strip-kp">
                    Kp {weather ? weather.kp.toFixed(1) : '—'}
                </span>
                {/* A bare dash reads as "calm" to anyone scanning. It says
                    which kind of nothing it is. */}
                <span className="brief-strip-state">
                    {weather ? weather.state : weatherError ? 'unreachable' : 'no reading'}
                </span>
                <svg className="brief-strip-info" width="11" height="11" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <circle cx="12" cy="12" r="9.4" />
                    <path d="M12 8h.01M12 11v6" />
                </svg>
            </button>
        </div>
    );
}

/* Format an ISO timestamp into a compact "n h ago / yest." string for
 * the news feed rows. Falls back to a date stamp after 7 days. */
export function formatAgo(iso: string): string {
    const t = new Date(iso).getTime();
    if (!isFinite(t)) return '—';
    const diffMs = Date.now() - t;
    const sec = Math.floor(diffMs / 1000);
    if (sec < 60) return 'just now';
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} min ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const day = Math.floor(hr / 24);
    if (day === 1) return 'yest.';
    if (day < 7) return `${day}d ago`;
    /* Past a week this used to print a bare ISO date in a
     * column whose other rows said "9h ago" and "yest.". Three grammars
     * in one column, and the ISO one reads as raw data rather than as a
     * date. The feed window is thirty days, so a day and month is enough;
     * the year is added only when it is not the current one. */
    const d = new Date(iso);
    const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
    return d.toLocaleDateString('en-GB', {
        day: 'numeric', month: 'short', timeZone: 'UTC',
        ...(sameYear ? {} : { year: 'numeric' }),
    });
}

/* Format an ISO timestamp into a compact T-minus string. Includes
 * seconds when the launch is under an hour out so the close-in
 * countdowns tick visibly. */
export function formatTMinus(iso: string): string {
    const t = new Date(iso).getTime();
    if (!isFinite(t)) return '—';
    const now = Date.now();
    const diffMs = t - now;
    const past = diffMs < 0;
    const abs = Math.abs(diffMs);
    const sec = Math.floor(abs / 1000);
    const min = Math.floor(sec / 60);
    const hr = Math.floor(min / 60);
    const day = Math.floor(hr / 24);
    const sign = past ? '+' : '-';
    if (day >= 1) {
        const remHr = hr - day * 24;
        return `T${sign}${day}d ${remHr}h`;
    }
    if (hr >= 1) {
        const remMin = min - hr * 60;
        return `T${sign}${hr}h ${String(remMin).padStart(2, '0')}m`;
    }
    if (min >= 1) {
        const remSec = sec - min * 60;
        return `T${sign}${min}m ${String(remSec).padStart(2, '0')}s`;
    }
    return `T${sign}${sec}s`;
}
