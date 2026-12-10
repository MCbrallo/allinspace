'use client';

/**
 * Telemetry . The single event taxonomy for ALL IN SPACE.
 *
 * Every measurable interaction goes through `track()` with a name
 * from `AisEvent`. Delivery is delegated to `trackGAEvent`, which is
 * a silent no-op unless GA is enabled (production build + measurement
 * id) and the visitor granted consent. `track` never throws ·
 * telemetry can never break a feature.
 *
 * Most wiring lands in later phases · the store level events
 * (tool_select, paint_select, country_select, entity_select) fire
 * from `workspaceStore.tsx` today.
 */

import { trackGAEvent } from '@/components/GoogleAnalytics';

export type AisEvent =
    /** Fires in workspaceStore.setActiveTool · the rail switches tool. */
    | 'tool_select'
    /** Fires in workspaceStore.setActivePaint · the Atlas paint selector changes overlay. */
    | 'paint_select'
    /** Fires when the Atlas metric picker changes the info choropleth metric. */
    | 'metric_select'
    /** Fires in workspaceStore.select · a country selection opens the compact panel. */
    | 'country_select'
    /** Fires in workspaceStore.select · any non country entity (satellite, company, treaty …) is selected. */
    | 'entity_select'
    /** Fires when the country dossier expands to the full modal. */
    | 'dossier_open'
    /** Fires when the user switches tab inside the expanded dossier. */
    | 'dossier_tab'
    /** Fires when the Compare tool mounts with two or more picked countries. */
    | 'compare_open'
    /** Fires when an EO layer or date is applied in the EO tool. */
    | 'eo_layer_select'
    /** Fires when the Tracker search runs a name or NORAD query. */
    | 'tracker_search'
    /** Fires when a launch entry in the Briefing strip or feed is clicked. */
    | 'briefing_launch_click'
    /** Fires when a news headline in the Briefing feed or a news pin is clicked. */
    | 'briefing_news_click'
    /** Fires when an external source link (SourceBadge, /sources row) is opened. */
    | 'source_link_click'
    /** Fires when the dossier PDF export is generated. */
    | 'pdf_export'
    /** Fires when a deep link is copied from any share affordance. */
    | 'share_link_copy'
    /** Fires when the Google sign in flow starts. */
    | 'sign_in_start'
    /** Fires when the sign in flow completes with a session. */
    | 'sign_in_success'
    /** Fires when the sign in flow fails or is dismissed with an error. */
    | 'sign_in_error'
    /** Fires when saving the user profile to Firestore fails. */
    | 'profile_save_error'
    /** Fires server informed · an API route served data past its freshness threshold. */
    | 'api_stale_served'
    /** Fires when /api/satcat falls back to the local GCAT snapshot. */
    | 'satcat_fallback_used';

/**
 * Record one taxonomy event. Params must be flat primitives · GA4
 * event parameters. Safe to call anywhere on the client, in any
 * environment · gating and error handling live in `trackGAEvent`.
 */
export function track(event: AisEvent, params?: Record<string, string | number | boolean>): void {
    try {
        trackGAEvent(event, params);
    } catch { /* telemetry must never throw */ }
}
