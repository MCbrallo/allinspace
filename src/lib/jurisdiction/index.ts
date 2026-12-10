/**
 * Space Jurisdiction Decision Tool — module API.
 *
 * Assembles the pilot dataset (10 countries, Case A) and exposes lookup
 * and listing helpers. The scoring engine is intentionally not bundled
 * here: no country total is computed until the user declares weights.
 */

import type { JurisdictionProfile } from './schema';
import { GROUP_A } from './profiles/groupA';
import { GROUP_B } from './profiles/groupB';
import { GROUP_C } from './profiles/groupC';
import { GROUP_D } from './profiles/groupD';
import { GROUP_E } from './profiles/groupE';
import { GROUP_F } from './profiles/groupF';
import { GROUP_G } from './profiles/groupG';
import { GROUP_H } from './profiles/groupH';
import { GROUP_I } from './profiles/groupI';
import { GROUP_J } from './profiles/groupJ';
import { GROUP_K } from './profiles/groupK';
import { GROUP_L } from './profiles/groupL';
import { GROUP_M } from './profiles/groupM';
import { GROUP_N } from './profiles/groupN';
import { GROUP_SKELETON } from './profiles/groupSkeleton';

export * from './schema';
export * from './scoring';
export * from './skeleton';

/**
 * The fully researched ("researched" tier) profiles · sourced, dated and
 * confidence-rated across all ten dimensions. Group M added French Guiana
 * (2026 08 18) so the Venture Memo can model launches from Kourou.
 */
export const RESEARCHED_JURISDICTIONS: JurisdictionProfile[] =
    [...GROUP_A, ...GROUP_B, ...GROUP_C, ...GROUP_D, ...GROUP_E, ...GROUP_F,
     ...GROUP_G, ...GROUP_H, ...GROUP_I, ...GROUP_J, ...GROUP_K, ...GROUP_L,
     ...GROUP_M, ...GROUP_N];

/**
 * The full dataset · the researched profiles plus the skeleton-tier
 * economies (treaty, FDI and tax only, from canonical official sources).
 * Skeletons carry mostly gaps, so the coverage-aware engine scores them on
 * thin evidence and flags them provisional; reviewTier() reports
 * 'skeleton'. They widen coverage honestly without ever being presented
 * as fully researched. Counts are derived from the arrays · never
 * hardcode them in copy.
 */
export const JURISDICTIONS: JurisdictionProfile[] =
    [...RESEARCHED_JURISDICTIONS, ...GROUP_SKELETON];

/**
 * The three counts, derived. Every user-facing string that quotes how many
 * jurisdictions exist must read them from here.
 *
 * The comment above has said "never hardcode them in copy" since the dataset
 * was built, and an audit found the readiness card exporting
 * "103 of 208 countries · 58 researched + 45 skeleton" onto a shareable
 * artefact, wrong on all three numbers by then. A rule with nothing to import
 * is only a rule until the next person is in a hurry, so here is the thing to
 * import.
 */
export const JURISDICTION_COUNTS = {
    /** Profiles of any tier. */
    total: RESEARCHED_JURISDICTIONS.length + GROUP_SKELETON.length,
    /** Sourced, dated and confidence rated across all ten dimensions. */
    researched: RESEARCHED_JURISDICTIONS.length,
    /** Treaty, FDI and tax only · scored on a conservative floor. */
    skeleton: GROUP_SKELETON.length,
} as const;

const BY_ISO: Record<string, JurisdictionProfile> =
    Object.fromEntries(JURISDICTIONS.map(p => [p.iso3, p]));

/** Pilot profile for a country, or null if outside the pilot set. */
export function jurisdictionFor(iso3: string): JurisdictionProfile | null {
    return iso3 ? BY_ISO[iso3.toUpperCase()] || null : null;
}

/** Every pilot profile. */
export function allJurisdictions(): JurisdictionProfile[] {
    return [...JURISDICTIONS];
}
