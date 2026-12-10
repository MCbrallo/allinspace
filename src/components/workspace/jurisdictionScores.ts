/**
 * Workspace adapter for the jurisdiction scoring engine.
 *
 * The workspace "policy" mode is being merged onto the jurisdiction dataset
 * (58 countries, 10 dimensions, the Cell model). This helper wraps the
 * published, transparent rankJurisdictions engine so the globe, the panels
 * and the overlays all read scores from one place, keyed by ISO3.
 */

import {
    allJurisdictions, rankJurisdictions,
    type Weights, type CountryScore,
} from '@/lib/jurisdiction';
import type { JurisdictionView } from './workspaceStore';

/** Score every jurisdiction for a set of user weights, keyed by ISO3. */
export function scoreJurisdictions(weights: Weights): Map<string, CountryScore> {
    const r = rankJurisdictions(allJurisdictions(), weights, {});
    const m = new Map<string, CountryScore>();
    for (const c of [...r.ranked, ...r.flagged]) m.set(c.iso3, c);
    return m;
}

/**
 * The 0-100 figure a given view resolves to for one country, or null when
 * that country has no score for the view (a data-thin dimension, or no
 * jurisdiction profile at all).
 */
export function viewScore(score: CountryScore | undefined, view: JurisdictionView): number | null {
    if (!score) return null;
    if (view === 'total') return score.total;
    const dim = score.dimensions.find(d => d.key === view);
    return dim ? dim.score : null;
}

/** Fill colour for a country with no jurisdiction profile · a flat cool grey. */
export const NO_DATA_FILL = '#9AA0AC';

/**
 * A 0-100 score to a choropleth colour: warm pale (low) to deep amber
 * (high). Amber stays legible on the dark globe and on land alike, and its
 * warm hue keeps scored countries clearly distinct from the cool grey used
 * for countries with no profile.
 */
export function scoreColour(score: number): string {
    const t = Math.max(0, Math.min(1, score / 100));
    const lo = [242, 231, 208], hi = [193, 116, 20];
    const c = lo.map((l, i) => Math.round(l + (hi[i] - l) * t));
    return '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
}
