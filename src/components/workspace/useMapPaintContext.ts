'use client';

import { useMemo } from 'react';
import { useWorkspace, type OverlayId, type ToolId } from './workspaceStore';
import { scoreJurisdictions } from './jurisdictionScores';
import { signatoriesFor } from '@/lib/treaties';
import type { CountryScore } from '@/lib/jurisdiction';
import type { TreatyStatus } from '@/lib/treatyTypes';

/**
 * Shared paint context for the map surfaces (`WorkspaceGlobe`,
 * `WorkspaceFlatMap`). Before P0.3 each surface derived the same
 * boolean flags, recomputed `scoreJurisdictions(weights)` and
 * resolved the treaty signatory list independently · this hook
 * collapses all of that into one memoised source of truth so the
 * two views can never drift.
 *
 * Returns ONLY the cheap-to-derive state · the surfaces still own
 * their own data loaders (`useSatellites`, `useCompanyNodes`, …)
 * because those are conditionally fired off the same overlay
 * flags and the load itself only matters when the surface mounts.
 */
export interface MapPaintContext {
    activeTool: ToolId;
    activePaint: OverlayId | null;

    /* Per-overlay activation flags. `*On` means "this overlay
     * wants to paint right now". */
    infoOn: boolean;
    /** Briefing is a TOOL, not a paint (the orphan 'briefing'
     *  registry paint was removed in F2a.2). This flag is true while
     *  the Briefing tool is active · the flat map keys its neutral
     *  country backdrop off it, the globe keys its pins off the same
     *  condition locally. */
    briefingOn: boolean;
    policyOn: boolean;
    budgetsOn: boolean;
    satellitesOn: boolean;
    companiesOn: boolean;
    eoOn: boolean;
    treatyOn: boolean;

    /** True if at least one overlay paints country fills · the
     *  surfaces gate their polygon layer on this. EO is excluded
     *  because it swaps the BASE TEXTURE rather than tinting the
     *  polygons. */
    choropleth: boolean;

    /* Selection projections. `selectedIso` is the most-recently-
     * picked one (used by fly-to). `selectedIsos` is the union
     * across single + compare + multi-pick used for highlight. */
    selectedIso: string | null;
    selectedIsos: Set<string>;

    /* Precomputed datasets the registry's `polygonCapColor`
     * consumes via PaintContext. Building them once at the hook
     * level avoids both surfaces paying the cost in parallel. */
    jScores: Map<string, CountryScore>;
    treatyStatus: Map<string, TreatyStatus>;
}

export function useMapPaintContext(): MapPaintContext {
    const {
        activeTool, activePaint, selection, pickedCountries,
        weights, treatyMaskId, askHighlight,
    } = useWorkspace();

    const infoOn       = activePaint === 'info';
    /* Truthful gate (F2a.2) · the old `activePaint === 'briefing'`
     * condition could never be true (nothing ever produced that
     * paint), so the briefing backdrop never rendered. The backdrop
     * is a property of the Briefing TOOL, so the tool is the gate. */
    const briefingOn   = activeTool === 'briefing';
    const policyOn     = activePaint === 'policy';
    const budgetsOn    = activePaint === 'budgets';
    /* Tracker tool keeps the particle layer visible even without
     * an explicit `satellites` paint pick. */
    const satellitesOn = activePaint === 'satellites' || activeTool === 'tracker';
    const companiesOn  = activePaint === 'companies';
    const eoOn         = activePaint === 'eo';
    const treatyOn     = activePaint === 'treaty';
    /* Briefing is deliberately NOT part of `choropleth` · its
     * backdrop is tool chrome, not a data paint, and countries must
     * stay non interactive in Briefing exactly as they were. */
    const choropleth   = infoOn || policyOn || budgetsOn
                       || satellitesOn || companiesOn || treatyOn;

    const selectedIso = selection?.type === 'country'
        ? selection.iso3
        : selection?.type === 'countryCompare'
            ? selection.iso3s[selection.iso3s.length - 1]
            : null;

    const selectedIsos = useMemo<Set<string>>(() => {
        const out = new Set<string>();
        if (selection?.type === 'country') out.add(selection.iso3);
        if (selection?.type === 'countryCompare') selection.iso3s.forEach(i => out.add(i));
        pickedCountries.forEach(p => out.add(p.iso3));
        askHighlight.forEach(i => out.add(i));
        return out;
    }, [selection, pickedCountries, askHighlight]);

    /* Heavy · 218 countries × 10 dimensions × weight matrix. Memoised
     * here so neither surface pays the cost on render. */
    const jScores = useMemo(() => scoreJurisdictions(weights), [weights]);

    const treatyStatus = useMemo(() => {
        if (!treatyMaskId) return new Map<string, TreatyStatus>();
        const list = signatoriesFor(treatyMaskId);
        const m = new Map<string, TreatyStatus>();
        for (const s of list) m.set(s.iso3, s.status);
        return m;
    }, [treatyMaskId]);

    return {
        activeTool, activePaint,
        infoOn, briefingOn, policyOn, budgetsOn,
        satellitesOn, companiesOn, eoOn, treatyOn,
        choropleth,
        selectedIso, selectedIsos,
        jScores, treatyStatus,
    };
}
