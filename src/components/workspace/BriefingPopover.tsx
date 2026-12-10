'use client';

import { useEffect, useRef, useState } from 'react';
import { useWorkspace } from './workspaceStore';
import { formatTMinus, formatAgo } from './BriefingTool';
import { resolveNewsSource } from './newsSource';

/**
 * Briefing popover · always renders at a fixed bottom-center
 * position. Click outside, press Escape or click the X to dismiss.
 *
 * Variants share the same card chrome:
 *   · launch         · mission details + Open full detail
 *   · launch-cluster · pad with multiple launches · list, each opens its launch
 *   · news           · headline + source + Read full story
 *   · news-cluster   · co-located stories · scrollable list
 *   · kp-explainer   · Kp scale and what the current value means
 */

/* One launch row inside a launch-cluster popover · the same fields the
 * single-launch popover carries, so a row can re-open as a full launch
 * card without another data fetch. */
interface ClusterLaunch {
    mission: string; provider: string; pad: string; net: string;
    lat?: number; lng?: number;
    infoUrl?: string; vidUrl?: string; description?: string; orbit?: string;
}

/* Launch-cluster popover shape · lives outside the store's BriefingPopover
 * union (the store is owned elsewhere), so WorkspaceGlobe dispatches it via
 * a structural cast and this renderer narrows on `kind` through a local
 * widened view. `pad` labels the shared pad; `launches` are its queue. */
interface LaunchClusterPopover {
    kind: 'launch-cluster';
    screenX: number; screenY: number;
    pad: string;
    lat: number; lng: number;
    launches: ClusterLaunch[];
}

/* The store types `briefingPopover` as its own union which does not (and
 * by ownership boundary cannot) carry `launch-cluster`. Widen the read
 * side locally so this component can narrow on the extra kind without
 * mutating the store contract. */
type AnyPopover =
    | NonNullable<ReturnType<typeof useWorkspace>['briefingPopover']>
    | LaunchClusterPopover;

export default function BriefingPopover() {
    const { activeTool, briefingPopover, setBriefingPopover } = useWorkspace();
    const cardRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!briefingPopover) return;
        const onDown = (ev: MouseEvent) => {
            if (!cardRef.current) return;
            if (cardRef.current.contains(ev.target as Node)) return;
            setBriefingPopover(null);
        };
        const onKey = (ev: KeyboardEvent) => {
            if (ev.key === 'Escape') setBriefingPopover(null);
        };
        window.addEventListener('mousedown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('mousedown', onDown);
            window.removeEventListener('keydown', onKey);
        };
    }, [briefingPopover, setBriefingPopover]);

    if (activeTool !== 'briefing' || !briefingPopover) return null;

    /* Widen to the local view so the launch-cluster kind narrows
     * cleanly. The runtime value is whatever WorkspaceGlobe dispatched. */
    const pop = briefingPopover as AnyPopover;

    return (
        <div className="brief-pop-anchor" ref={cardRef}>
            <div
                className="brief-pop"
                data-kind={pop.kind}
                role="dialog"
                aria-label={
                    pop.kind === 'launch' ? 'Launch detail'
                        : pop.kind === 'launch-cluster' ? 'Launches from this pad'
                            : pop.kind === 'news' ? 'News story'
                                : pop.kind === 'news-cluster' ? 'News stories at this location'
                                    : 'Kp index explainer'
                }
            >
                <button
                    type="button"
                    className="brief-pop-close"
                    onClick={() => setBriefingPopover(null)}
                    aria-label="Close"
                    title="Close"
                >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.4"
                        strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M6 6l12 12M18 6l-12 12" />
                    </svg>
                </button>
                {pop.kind === 'launch' && (
                    <LaunchBody p={pop} />
                )}
                {pop.kind === 'launch-cluster' && (
                    <LaunchClusterBody p={pop} openLaunch={setBriefingPopover} />
                )}
                {pop.kind === 'news' && <NewsBody p={pop} />}
                {pop.kind === 'news-cluster' && <NewsClusterBody p={pop} />}
                {pop.kind === 'kp-explainer' && <KpExplainerBody p={pop} />}
            </div>
        </div>
    );
}

function LaunchBody({
    p,
}: {
    p: {
        mission: string; provider: string; pad: string; net: string;
        infoUrl?: string; vidUrl?: string;
        description?: string; orbit?: string;
    };
}) {
    const [, setT] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setT(x => (x + 1) & 0xffff), 1000);
        return () => clearInterval(id);
    }, []);
    const tminus = formatTMinus(p.net);
    const netLocal = new Date(p.net).toLocaleString(undefined, {
        weekday: 'short', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
    /* Action chain · official mission page wins, webcast falls in
     * next. When neither exists we drop the big action button and
     * just show a small "source" link to Launch Library 2, which is
     * the origin of every record in this feed. */
    const primary: { label: string; href: string } | null =
        p.infoUrl
            ? { label: 'Open full detail', href: p.infoUrl }
            : p.vidUrl
                ? { label: 'Watch the webcast', href: p.vidUrl }
                : null;
    return (
        <>
            <p className="brief-pop-eyebrow">Upcoming launch</p>
            <p className="brief-pop-title">{p.mission}</p>
            <dl className="brief-pop-meta">
                <div><dt>T minus</dt><dd className="brief-pop-tminus">{tminus}</dd></div>
                <div><dt>Net</dt><dd>{netLocal}</dd></div>
                <div><dt>Provider</dt><dd>{p.provider}</dd></div>
                <div><dt>Pad</dt><dd>{p.pad}</dd></div>
                {p.orbit ? <div><dt>Orbit</dt><dd>{p.orbit}</dd></div> : null}
            </dl>
            {p.description ? (
                <p className="brief-pop-copy">{p.description}</p>
            ) : null}
            {primary ? (
                <a
                    href={primary.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="brief-pop-action"
                >
                    {primary.label}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2"
                        strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M7 17 17 7M8 7h9v9" />
                    </svg>
                </a>
            ) : (
                <a
                    href="https://thespacedevs.com/llapi"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="brief-pop-source"
                >
                    Source: Launch Library 2
                </a>
            )}
        </>
    );
}

/* Launch cluster · several launches share one pad (e.g. 11 at
 * Vandenberg SLC-4E). One marker carried us here; this lists every
 * launch in the queue, each row clickable to its own launch card.
 * Mirrors NewsClusterBody's anatomy (eyebrow count · title · scrollable
 * list) and the single-launch popover's row content (T-minus + mission
 * + provider, gold accent). A live ticker refreshes the T-minus values
 * once a second, same cadence as the single-launch card. */
function LaunchClusterBody({
    p,
    openLaunch,
}: {
    p: LaunchClusterPopover;
    openLaunch: ReturnType<typeof useWorkspace>['setBriefingPopover'];
}) {
    const [, setT] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setT(x => (x + 1) & 0xffff), 1000);
        return () => clearInterval(id);
    }, []);
    /* NET order · the soonest launch reads first, so the queue scans
     * top-to-bottom in time. */
    const ordered = [...p.launches].sort(
        (a, b) => new Date(a.net).getTime() - new Date(b.net).getTime(),
    );
    const n = ordered.length;
    return (
        <>
            <p className="brief-pop-eyebrow">{p.pad} · {n} {n === 1 ? 'launch' : 'launches'}</p>
            <p className="brief-pop-title">Launches from this pad</p>
            <ul className="brief-pop-cluster-list">
                {ordered.map((l, i) => (
                    <li key={i}>
                        <button
                            type="button"
                            className="brief-pop-cluster-row brief-pop-cluster-row-launch"
                            title={`${l.mission} · ${l.provider}`}
                            onClick={() => openLaunch({
                                kind: 'launch',
                                /* Re-anchor the single card at the pad so the
                                 * fly-to and pin tracking still resolve. */
                                screenX: p.screenX,
                                screenY: p.screenY,
                                mission: l.mission,
                                provider: l.provider,
                                pad: l.pad,
                                net: l.net,
                                ...(l.lat != null ? { lat: l.lat } : {}),
                                ...(l.lng != null ? { lng: l.lng } : {}),
                                ...(l.infoUrl ? { infoUrl: l.infoUrl } : {}),
                                ...(l.vidUrl ? { vidUrl: l.vidUrl } : {}),
                                ...(l.description ? { description: l.description } : {}),
                                ...(l.orbit ? { orbit: l.orbit } : {}),
                            })}
                        >
                            <span className="brief-pop-cluster-when brief-pop-tminus">{formatTMinus(l.net)}</span>
                            <span className="brief-pop-cluster-body">
                                <span className="brief-pop-cluster-title">{l.mission}</span>
                                <span className="brief-pop-cluster-meta">{l.provider}</span>
                            </span>
                            <svg className="brief-pop-cluster-chev" width="13" height="13" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth="2.2"
                                strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                <path d="M9 6l6 6-6 6" />
                            </svg>
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );
}

function NewsBody({
    p,
}: {
    p: { title: string; source: string; url: string; publishedAt: string };
}) {
    /* Resolve the publisher · normalises generic RSS values like
     * "News" against the article's host, so SpaceNews et al. always
     * cite cleanly with a clickable chip to the publisher home. */
    const pub = resolveNewsSource(p.source, p.url);
    return (
        <>
            <p className="brief-pop-eyebrow">{formatAgo(p.publishedAt)}</p>
            <p className="brief-pop-title">{p.title}</p>
            <a
                href={pub.home}
                target="_blank"
                rel="noopener noreferrer"
                className="brief-pop-publisher"
                title={`Open ${pub.label}`}
            >
                <span className="brief-pop-publisher-dot" aria-hidden />
                <span className="brief-pop-publisher-label">{pub.label}</span>
            </a>
            <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="brief-pop-action"
            >
                Read full story
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M7 17 17 7M8 7h9v9" />
                </svg>
            </a>
        </>
    );
}

function NewsClusterBody({
    p,
}: {
    p: {
        iso3: string;
        items: Array<{ title: string; source: string; url: string; publishedAt: string }>;
    };
}) {
    const n = p.items.length;
    return (
        <>
            <p className="brief-pop-eyebrow">{p.iso3} · {n} {n === 1 ? 'story' : 'stories'}</p>
            <p className="brief-pop-title">News at this location</p>
            <ul className="brief-pop-cluster-list">
                {p.items.map((it, i) => {
                    const pub = resolveNewsSource(it.source, it.url);
                    return (
                        <li key={i}>
                            <a
                                href={it.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="brief-pop-cluster-row"
                                title={`${it.title} · ${pub.label}`}
                            >
                                <span className="brief-pop-cluster-when">{formatAgo(it.publishedAt)}</span>
                                <span className="brief-pop-cluster-body">
                                    <span className="brief-pop-cluster-title">{it.title}</span>
                                    <span className="brief-pop-cluster-meta">{pub.label}</span>
                                </span>
                            </a>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}

const KP_BANDS: { key: 'quiet' | 'unsettled' | 'active' | 'storm'; range: string; label: string; copy: string }[] = [
    { key: 'quiet',     range: '0 to 3',  label: 'Quiet',     copy: 'Calm magnetosphere · no operational impact. Stable HF radio, accurate GNSS.' },
    { key: 'unsettled', range: '4',       label: 'Unsettled', copy: 'Minor disturbance · slight HF degradation at high latitudes.' },
    { key: 'active',    range: '5 to 6',  label: 'Active',    copy: 'Minor to moderate geomagnetic storm (G1 to G2) · power grids may fluctuate, HF fades, weak GNSS errors.' },
    { key: 'storm',     range: '7 to 9',  label: 'Storm',     copy: 'Strong to extreme storm (G3 to G5) · widespread HF blackouts, GNSS errors of tens of meters.' },
];

function bandForKp(kp: number | null): typeof KP_BANDS[number]['key'] | null {
    if (kp == null || !isFinite(kp)) return null;
    if (kp >= 7) return 'storm';
    if (kp >= 5) return 'active';
    if (kp >= 4) return 'unsettled';
    return 'quiet';
}

function KpExplainerBody({ p }: { p: { kp: number | null; state: string | null } }) {
    const here = bandForKp(p.kp);
    return (
        <>
            <p className="brief-pop-eyebrow">Kp index · geomagnetic activity</p>
            <p className="brief-pop-title">
                {p.kp != null
                    ? <>Now <strong>Kp {p.kp.toFixed(1)}</strong>{p.state ? <> · {p.state}</> : null}</>
                    : 'Reading not loaded yet'}
            </p>
            <p className="brief-pop-copy">
                A 0 to 9 scale that summarises planet-wide geomagnetic disturbance over the last 3 hours.
                Higher numbers mean the magnetosphere is rocking · power, comms and satellites feel it.
            </p>
            <ul className="brief-pop-kp-bands">
                {KP_BANDS.map(b => (
                    <li key={b.key} data-band={b.key} data-here={b.key === here || undefined}>
                        <span className="brief-pop-kp-range">{b.range}</span>
                        <span className="brief-pop-kp-label">{b.label}</span>
                        <span className="brief-pop-kp-copy">{b.copy}</span>
                    </li>
                ))}
            </ul>
        </>
    );
}
