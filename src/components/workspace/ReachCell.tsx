'use client';

import { useState } from 'react';
import { reachDisplay, type ReachBearing } from '@/lib/mediaReach';

/**
 * The audience reach of one media outlet, or the reason it has none.
 *
 * Every reach cell on the platform goes through this. Before it existed, a
 * cell with no percentage rendered nothing at all, so a figure researched
 * and withdrawn looked exactly like a figure nobody ever looked for. The
 * explanations for the withdrawals were already in the dossier, written on
 * 24 and 25 August, and reached no reader.
 *
 * WHY THE REASON IS A DISCLOSURE AND NOT A TOOLTIP · the workspace strips
 * every `title` attribute under `.ws` and re-hangs it as an `aria-label`
 * (see useSuppressNativeTooltips in app/explore/page.tsx), because the
 * native Windows tooltip was judged intrusive. A `title` here would have
 * been readable by a screen reader and invisible to everyone else, which
 * is the same silence in a new costume. The label is a button and the
 * statement opens under it.
 */
export default function ReachCell({ o, className, unit }: {
    o: ReachBearing | undefined;
    className: string;
    unit?: string;
}) {
    const [open, setOpen] = useState(false);
    const r = reachDisplay(o);

    if (r.figure) {
        return (
            <span className={className}>
                {r.figure}{unit ? ` ${unit}` : ''}
            </span>
        );
    }

    return (
        <>
            <button
                type="button"
                className={`${className} pv-reach-blank`}
                data-kind={r.kind}
                aria-expanded={open}
                onClick={(e) => { e.stopPropagation(); setOpen(v => !v); }}
                title={r.label === 'Not yet researched'
                    ? 'Why this is blank'
                    : 'Why this figure is not published'}
            >
                {r.label}
                <span className="pv-reach-caret" aria-hidden>{open ? '▴' : '▾'}</span>
            </button>
            {open && (
                <span className="pv-reach-detail" data-kind={r.kind}>
                    {r.detail}
                    {r.url && (
                        <>
                            {' '}
                            <a href={r.url} target="_blank" rel="noopener noreferrer">
                                Open the source
                            </a>
                        </>
                    )}
                </span>
            )}
        </>
    );
}
