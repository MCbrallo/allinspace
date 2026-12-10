'use client';

/**
 * NoteCard · the qualitative complement to FactCard.
 *
 * For prose content from the dossier (urban_rural_split, age_profile_note,
 * education_note, gender_context_note, etc.) that adds narrative
 * context structured numbers can't carry. Sits on the same 12-col
 * grid as FactCard / ComparisonBar; typically `col=6` so two cards
 * occupy one row.
 *
 * Eyebrow + body + (optional) source. The body flows naturally with
 * no line-clamp · the grid row sizes around the longest cell, so a
 * single long note won't force its neighbour to scroll independently.
 */

import type { FactCardCol, FactCardSource } from './FactCard';

export interface NoteCardProps {
    eyebrow: string;
    body: string;
    /** Either a plain attribution string, or `{label, url}` to render
     *  the source as a clickable link. */
    source?: FactCardSource;
    col?: FactCardCol;
    /** Accent tone for the eyebrow tint · matches the brand palette
     *  used elsewhere in the dossier. */
    accent?: 'gold' | 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'slate';
}

export function NoteCard({
    eyebrow, body, source, col = 6, accent = 'gold',
}: NoteCardProps) {
    if (!body || !body.trim()) return null;
    return (
        <div className={`pv-note pv-note-${accent} pv-c${col}`}>
            <p className="pv-note-eyebrow">{eyebrow}</p>
            <p className="pv-note-body">{body}</p>
            {source && (
                <p className="pv-note-source">
                    {typeof source === 'string' ? source : (
                        <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pv-src-link"
                        >
                            {source.label}
                        </a>
                    )}
                </p>
            )}
        </div>
    );
}
