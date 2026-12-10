'use client';

import { createContext, useContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
/* From ./schema, NOT from the barrel.
 *
 * `@/lib/jurisdiction` statically imports all fifteen profile groups and
 * materialises them into module-level arrays, so nothing can tree-shake
 * them: roughly 1.6 MB of source. This file is the root client provider
 * for /explore, so every visitor was downloading the entire jurisdiction
 * corpus in order to run `DIMENSIONS.map(d => [d.key, 5])` · a ten
 * element array, used once, to build the balanced-weights default.
 *
 * `schema.ts` has no profile imports. The Jurisdiction tool still pulls
 * the profiles, which is where they belong. */
import { DIMENSIONS, type Weights, type DimensionKey } from '@/lib/jurisdiction/schema';
import { track } from '@/lib/analytics';
import { DEFAULT_EO_OVERLAY_ID, EO_OVERLAYS, eoSelectionFromOverlay } from './eoCatalogue';

/**
 * Shared workspace state. The workspace is one of five TOOLS at any
 * given moment (`activeTool`) and the map paints at most one OVERLAY
 * from the registry (`activePaint`). Tools drive every other piece
 * of state · selection, spotlight, picks, EO layer, treaty mask.
 *
 * v1 (combinable overlays, departments) is archived under
 *. The current
 * direction lives v2.
 */

export interface CompanyLite {
    name: string;
    sectorId: string;
    websiteUrl: string;
    description: string;
    locationName: string;
    foundedYear: number;
    employeeRange?: string;
}

/** One of the five workspace tools. Only one tool is active at a
 *  time. The active tool decides what the right rail shows, what
 *  spots / particles / layers paint on the map and which overlay (if
 *  any) is allowed to paint country fills.
 *
 *  Briefing is the default landing · live launch spots, ISS / Tiangong
 *  tracks, news pins, feed. Atlas explores countries with the dossier
 *  card. Companies paints the commercial ecosystem. Jurisdiction is the
 *  FL1 readiness simulator. Compare puts 2-5 countries side by side.
 *  Tracker is the live satellites tool. EO is the NASA GIBS imagery
 *  tool.
 *
 *  the Atlas paint chips were removed; Companies and
 *  Jurisdiction are now independent rail tools, each entering with its
 *  own default paint (companies → 'companies', jurisdiction → 'policy').
 *  They share the Atlas country list rail + dossier surface. */
export type ToolId = 'briefing' | 'atlas' | 'companies' | 'jurisdiction' | 'compare' | 'tracker' | 'eo';

/** The country-centric tools that share the Atlas country list rail and
 *  dossier surface. Picks, the treaty mask and jurisdiction weights are
 *  scoped to this set · leaving it resets them. Compare is in the set so
 *  picks survive the round trip from Atlas / Companies / Jurisdiction. */
export const COUNTRY_TOOL_SET: ReadonlySet<ToolId> = new Set<ToolId>([
    'atlas', 'companies', 'jurisdiction', 'compare',
]);

/** Identifier of a single overlay (paint mode) in the registry. The
 *  registry survives the v1 → v2 architecture pivot as a paint
 *  library · each id maps to a colour ramp + a `polygonCapColor`
 *  function. In v2 only ONE overlay paints at a time, driven by the
 *  active tool's choice (Atlas selector, EO defaulting to 'eo',
 *  Briefing / Tracker / Compare typically painting nothing).
 *
 *  The old 'briefing' paint id was removed in F2a.2 · it never had a
 *  producer (no surface ever set activePaint to it). The Briefing
 *  tool's neutral backdrop on the flat map is keyed off
 *  `activeTool === 'briefing'` instead · see useMapPaintContext. */
export type OverlayId = 'info' | 'satellites' | 'companies' | 'policy' | 'budgets' | 'eo' | 'treaty';

/** Earth-observation overlay choice (department `eo`). The active selection
 *  is what the globe is painted with · a single GIBS layer at a chosen date.
 *  `legend` is carried through so the floating legend strip can render it. */
export interface EoSelection {
    categoryId: string;
    overlayId: string;
    label: string;
    /** GIBS WMTS layer identifier · what the equirectangular snapshot resolves to. */
    gibsLayer: string;
    /** `'jpg'` for natural-colour, `'png'` (with transparency) for everything else. */
    format: 'jpg' | 'png';
    /** Optional offset back in days, applied on top of the user-chosen date. */
    dateOffset?: number;
    /** True when the layer slot only resolves at the integer 8-day cadence. */
    isEightDay?: boolean;
    /** Legend rendering mode · continuous gradient or categorical chips.
     *  Defaults to `'continuous'` when omitted. */
    legendType?: 'continuous' | 'categorical';
    /** Legend stops (optional · true-colour layers have none). */
    legend?: { color: string; label: string }[];
    /** UI hint: name and resolution of the underlying mission. */
    satellite?: string;
    resolution?: string;
}

/** One NASA FIRMS active-fire detection (passed through verbatim from the
 *  area CSV · never interpolated). */
export interface FirmsDetection {
    lat: number; lon: number; frp: number; confidence: string;
    acqDate: string; acqTime: string; daynight: string; brightness: number;
}

/** EO fire-analysis dataset for an area of interest. `status` mirrors the
 *  /api/firms/area honest states plus a client-only 'loading'. */
export interface FirmsAreaData {
    status: 'ok' | 'not-configured' | 'unavailable' | 'loading';
    bbox?: [number, number, number, number];
    days?: number;
    source?: string;
    count?: number;
    returned?: number;
    frpSum?: number;
    capped?: boolean;
    detections?: FirmsDetection[];
    daily?: { date: string; count: number; frpSum: number }[];
    acqWindow?: { from: string; to: string };
    ageLabel?: string | null;
    partial?: boolean;
}

/** NASA POWER climate-normals readout for a point. Real satellite + reanalysis
 *  climatology (1991-2020); honest states mirror the FIRMS pattern. */
export interface PowerPointData {
    status: 'ok' | 'unavailable' | 'loading';
    lat?: number;
    lon?: number;
    /** Annual mean 2 m air temperature, °C. */
    tempC?: number;
    /** Annual precipitation, mm/year. */
    precipMmYr?: number;
    /** 12 monthly mean temperatures (°C), Jan→Dec. */
    monthlyTemp?: number[];
    source?: string;
}

/** What the globe colours by in jurisdiction (policy) mode: the user-weighted total, or one dimension. */
export type JurisdictionView = 'total' | DimensionKey;

/** FL1 default · the Balanced preset (an even weight over every
 *  dimension). Session weights start here and reset here on leaving
 *  Atlas · jurisdiction weights are never persisted. */
export const BALANCED_WEIGHTS: Weights = Object.fromEntries(
    DIMENSIONS.map(d => [d.key, 5]),
) as Weights;

/** Briefing popover · the small floating card that opens at a
 *  launch spot, a news pin, or the Kp side of the live strip.
 *  Anchors to the click point at open time. For launches and news
 *  with a `pinId` it ALSO follows the matching pin DOM element
 *  every frame so the card stays glued to the spot as the globe
 *  rotates. */
export type BriefingPopover =
    | {
        kind: 'launch';
        screenX: number; screenY: number;
        mission: string; provider: string; pad: string;
        net: string;
        /** Optional · null when Launch Library 2 did not supply
         *  coordinates for the pad. The Globe skips fly-to in that
         *  case and the popover stays at the click position with no
         *  pin to anchor against. */
        lat?: number; lng?: number;
        /** DOM id of the matching pin on the map (data-pin-id).
         *  When set, BriefingPopover updates its position every
         *  frame from the pin's getBoundingClientRect. */
        pinId?: string;
        /** Official launch detail page · drives the "Open full
         *  detail" action which opens the source page in a new tab. */
        infoUrl?: string;
        /** First webcast video URL · the "Watch webcast" fallback
         *  when no info_url is shipped. */
        vidUrl?: string;
        /** Mission narrative from LL2 · 1-3 sentences. */
        description?: string;
        /** Target orbit name (LEO, SSO, GEO …). */
        orbit?: string;
    }
    | {
        kind: 'news';
        screenX: number; screenY: number;
        title: string; source: string; url: string; publishedAt: string;
        /** Geo anchor (only for pins that resolved a country / agency
         *  match). Lets the Globe stop auto-rotate and fly to the
         *  story origin · same UX as clicking a launch spot. */
        lat?: number; lng?: number;
        pinId?: string;
    }
    | {
        kind: 'kp-explainer';
        screenX: number; screenY: number;
        kp: number | null;
        state: string | null;
    }
    | {
        /* Cluster of news pins co-located at the same geo anchor
         * (typically a country capital). The popover renders a
         * scrollable list of the headlines at this spot. lat / lng
         * drive the camera fly-to so the user lands on the cluster. */
        kind: 'news-cluster';
        screenX: number; screenY: number;
        iso3: string;
        lat: number; lng: number;
        items: Array<{ title: string; source: string; url: string; publishedAt: string }>;
    };

export type Selection =
    | { type: 'country'; iso3: string; name: string }
    | { type: 'countryCompare'; iso3s: string[]; names: string[] }
    | { type: 'satellite'; name: string; noradId: number; orbitType: string; altKm: number; velocity: number; periodMin: number; inclination: number; lat: number; lng: number; tle1: string; tle2: string }
    | { type: 'countryCompanies'; iso3: string; name: string; lat: number; lng: number; companies: CompanyLite[] }
    | { type: 'groundStation'; name: string; operator: string; location: string; lat: number; lng: number; bands?: string; sourceLabel?: string; sourceUrl?: string }
    | { type: 'company'; id: string; name: string }
    | { type: 'spaceport'; id: string; name: string }
    | { type: 'launchVehicle'; id: string; name: string }
    /* Treaty entity · Tier 3 of MASTER-BACKLOG. id is the slug from
     * featuredTreaties.ts (e.g. 'outer-space-treaty'). */
    | { type: 'treaty'; id: string; name: string }
    /* Launch event · Tier 3 of MASTER-BACKLOG. id is the slug from
     * featuredLaunches / the GCAT catalogue. */
    | { type: 'launchEvent'; id: string; name: string }
    | null;

/** Cap on simultaneous country picks · keeps the compare surface readable.
 *  Consumed by the togglePickCountry action in the provider and by the
 *  Atlas multi-select flow in P3. */
export const MAX_COUNTRY_PICKS = 5;

/** Floating-panel layout · the right detail panel can be collapsed,
 *  closed, dragged and (wide-mode only) widened. `dx` / `dy` are
 *  pixel offsets from the CSS-anchored origin; `closed` removes the
 *  panel completely (re-opens via a new selection). */
export interface PanelLayout {
    collapsed: boolean;
    closed: boolean;
    dx: number;
    dy: number;
    /** Large mode · CSS reacts via data-size="large" on the shell root. */
    wide?: boolean;
    /** Optional one-shot route hints for the country dossier expanded
     *  modal. CountryCompact tiles set these when the user clicks a
     *  tile · the modal opens straight on that category instead of the
     *  default Profile tab. CountryDetail consumes them on mount and
     *  resets them so a later Expand click lands on the default again. */
    pendingTab?: string;
    pendingSubTab?: string;
    /**
     * Which card inside that tab to open on arrival.
     *
     * A tab is not always the answer. The compact card's Satellites tile
     * reads "52 · on orbit", and landing the reader on a tab where that
     * number is one of four cards makes them hunt for the thing they just
     * clicked. Worse, it used to land them on the wrong tab entirely:
     * Activity, which holds a launch-year histogram, while the roster of
     * the 52 lives in Industry. A tile that names a set should open that
     * set. Consumed and cleared exactly like pendingTab.
     */
    pendingCard?: string;
}

/** Lightweight country reference used by the Atlas multi-select +
 *  Compare flow. */
export interface PickedCountry {
    iso3: string;
    name: string;
}

/** A satellite + ground-station highlight set drawn as an overlay on the globe. */
/**
 * `alt` is the COMPRESSED altitude in Earth radii, for globe geometry only:
 * orbitalUtils.compressAlt bends everything above one Earth radius through a
 * log curve so a GEO ring stays on screen. It is not a measurement and must
 * never be rendered as one. The Active satellites panel did exactly that,
 * multiplying it by 6371 and printing the result as kilometres, which put
 * SPAINSAT NG I in geostationary orbit at 17,366 km instead of 35,786. LEO
 * is untouched by the curve, so every low orbit read correctly and the error
 * only ever showed on MEO, GEO and HEO.
 *
 * `altKm` is the true altitude. Anything the user reads uses this one.
 */
export interface SpotlightMarker { lat: number; lng: number; alt: number; altKm?: number; color: string; name: string; orbitType: string; norad?: string }
export interface SpotlightOrbit { color: string; pts: [number, number, number][] }
export interface SpotlightStation {
    name: string;
    operator: string;
    lat: number;
    lng: number;
    location?: string;
    bands?: string;
    sourceLabel?: string;
    sourceUrl?: string;
    /** Visual kind hint for the globe / flat map renderer. `station`
     *  paints violet, `launch` paints gold. Default: 'station'. */
    kindHint?: 'station' | 'launch';
}
export interface Spotlight {
    label: string;
    sats: SpotlightMarker[];
    orbits: SpotlightOrbit[];
    stations: SpotlightStation[];
    /** The country whose detail panel produced the overlay (drives "Update" button state). */
    sourceIso3?: string;
    /** Kind of overlay, so a country can show "Update" against the right block. */
    kind?: 'sats' | 'stations';
}

interface WorkspaceCtx {
    /** Which of the five tools the workspace is in. Default
     *  'briefing' · the landing experience. Setting a new tool
     *  resets `activePaint` to whatever the new tool decides (most
     *  tools default to null · no country paint). */
    activeTool: ToolId;
    setActiveTool: (t: ToolId) => void;
    /** Which overlay paints country fills on the map, if any.
     *  Driven by the active tool · Atlas exposes a selector, EO
     *  defaults to 'eo' for the texture swap, Briefing / Tracker /
     *  Compare typically leave it null. */
    activePaint: OverlayId | null;
    setActivePaint: (id: OverlayId | null) => void;
    selection: Selection;
    select: (s: Selection) => void;
    /** Country-colour metric (information mode). */
    activeMetric: string;
    setActiveMetric: (m: string) => void;
    /** Orbit category filter (satellites mode): 'LEO' | 'MEO' | 'GEO' | 'HEO' | null. */
    satCategory: string | null;
    setSatCategory: (c: string | null) => void;
    /** Briefing popover · open spot popover (Briefing tool only). */
    briefingPopover: BriefingPopover | null;
    setBriefingPopover: (p: BriefingPopover | null) => void;
    /** Bidirectional hover state · the Briefing feed windows and the
     *  globe pins share these so hovering a row glows its pin and
     *  vice versa. Mission name is the launch key; ISO3 is the news
     *  cluster key (all stories anchored to that country share it). */
    hoveredLaunch: string | null;
    setHoveredLaunch: (k: string | null) => void;
    hoveredNewsIso3: string | null;
    setHoveredNewsIso3: (k: string | null) => void;
    /** User-declared weights over the ten jurisdiction dimensions. */
    weights: Weights;
    setWeights: (w: Weights) => void;
    /** What the globe colours by in jurisdiction mode · the weighted total or one dimension. */
    jurisdictionView: JurisdictionView;
    setJurisdictionView: (v: JurisdictionView) => void;
    /** Star background behind the globe. */
    starfield: boolean;
    setStarfield: (b: boolean) => void;
    /** Solar terminator overlay on the 3D globe · darkens the half of
     *  Earth that is currently in night. Useful for visualising the live
     *  day / night line. */
    dayNight: boolean;
    setDayNight: (b: boolean) => void;
    /** Flat 2D map instead of the 3D globe. */
    flat: boolean;
    setFlat: (b: boolean) => void;
    /** Auto-rotation of the 3D globe; off pauses Earth in place. */
    autoRotate: boolean;
    setAutoRotate: (b: boolean) => void;
    /** Visual theme · 'dark' switches the whole workspace palette. */
    theme: 'light' | 'dark';
    setTheme: (t: 'light' | 'dark') => void;
    /** Right detail panel state · collapse, close, drag, wide mode.
     *  The left side became its own surface (Tools rail / Atlas list)
     *  so it no longer needs the PanelLayout machinery. */
    rightPanel: PanelLayout;
    setRightPanel: (p: PanelLayout) => void;
    /** Satellite-orbit and ground-station highlight overlay, or null. */
    spotlight: Spotlight | null;
    setSpotlight: (s: Spotlight | null) => void;
    /** Country "pick set" · the Atlas multi-select + Compare flow.
     *  Capped at MAX_COUNTRY_PICKS so the compare surface stays
     *  readable. */
    pickedCountries: PickedCountry[];
    togglePickCountry: (c: PickedCountry) => void;
    removePickCountry: (iso3: string) => void;
    /** Countries the Ask (natural-language) search wants lit on the globe ·
     *  a highlight set independent of selection / picks. `askHighlightNonce`
     *  bumps on every set so the globe can re-fly to frame them even when the
     *  iso list is unchanged. */
    askHighlight: string[];
    askHighlightNonce: number;
    setAskHighlight: (isos: string[]) => void;
    /** Earth-observation overlay (department `eo`). When set, the globe
     *  replaces its base texture with a GIBS snapshot of the chosen layer. */
    eo: EoSelection | null;
    setEo: (e: EoSelection | null) => void;
    /** ISO date string (YYYY-MM-DD) the EO snapshot is sampled at. */
    eoDate: string;
    setEoDate: (d: string) => void;
    /** EO fire ANALYSIS over an area of interest (the flat-map viewport).
     *  Holds the FIRMS detection dataset + daily series fetched from
     *  /api/firms/area · drives the map points and the analysis panel.
     *  `requestEoAnalyze` bumps `eoAnalyzeNonce`; the flat map reads its
     *  current bounds on the change, fetches and fills `firmsArea`. */
    firmsArea: FirmsAreaData | null;
    setFirmsArea: (d: FirmsAreaData | null) => void;
    eoAnalyzeNonce: number;
    requestEoAnalyze: () => void;
    /** The flat map's current view, west/south/east/north in degrees.
     *  Published by the map on every settled move so surfaces that want to
     *  ask about "here" · the date comparison does · can, without reaching
     *  into Leaflet. Null on the globe, which has no rectangle to report. */
    eoViewBbox: [number, number, number, number] | null;
    setEoViewBbox: (b: [number, number, number, number] | null) => void;
    /** NASA POWER climate normals at the flat-map centre · `requestPowerAnalyze`
     *  bumps the nonce the flat map watches to read its centre and fetch. */
    powerPoint: PowerPointData | null;
    setPowerPoint: (d: PowerPointData | null) => void;
    powerAnalyzeNonce: number;
    requestPowerAnalyze: () => void;
    /** Treaty membership mask · the slug of the international
     *  instrument the Treaty overlay paints signatories of (see
     *  `src/lib/database/featuredTreaties.ts` for available ids).
     *  Null means "no selection yet" · the overlay paints a neutral
     *  scrim and prompts the user to pick a treaty in its panel. */
    treatyMaskId: string | null;
    setTreatyMaskId: (id: string | null) => void;
    /** Infrastructure explorer · drives the left-anchored side panel
     *  that lists a country's launch centres or ground stations and
     *  highlights them on the 3D globe. Set when the user clicks a
     *  spatial card in the country dossier (Sovereign launch, Ground
     *  stations) · cleared by the back button or a tool change. */
    infraExplorer: InfraExplorerState | null;
    setInfraExplorer: (s: InfraExplorerState | null) => void;
    /** Globe fly-to target · one-shot. The globe's `pointOfView` is
     *  imperative on the react-globe.gl instance, so we relay the
     *  target through state · WorkspaceGlobe reacts to changes and
     *  animates the camera. `setFlyTarget(null)` after consumption. */
    flyTarget: FlyTarget | null;
    setFlyTarget: (t: FlyTarget | null) => void;
    /** Onboarding · the premium first-impression carousel (FASE 2).
     *  `seenOnboarding` is a persisted display preference inside the
     *  `ws-prefs` blob (same convention as theme / rotation) · once the
     *  user dismisses the modal a reload never shows it again.
     *  `onboardingOpen` is transient session state · the help button in
     *  the topbar flips it true to reopen the modal WITHOUT clearing the
     *  seen flag. `markOnboardingSeen` merges `seenOnboarding:true` so
     *  the dismissal is durable. */
    seenOnboarding: boolean;
    markOnboardingSeen: () => void;
    onboardingOpen: boolean;
    setOnboardingOpen: (b: boolean) => void;
}

export interface InfraExplorerState {
    iso3: string;
    /** Name of the country being explored · denormalised so the
     *  panel doesn't have to re-resolve it. */
    countryName: string;
    /** Asset kind the panel is showing · drives which window mounts.
     *  `launch` and `station` use the InfraExplorerWindow.
     *  `sats` uses the SatExplorerWindow (orbit-class chips + larger
     *  list, since satellite catalogues can have thousands of entries). */
    kind: 'launch' | 'station' | 'sats';
    /** Where to return when the user clicks the back button. */
    returnTab: string;
    returnSubTab: string;
}

export interface FlyTarget {
    lat: number;
    lng: number;
    /** Altitude in globe units (1.0 = surface, ~2.5 = whole-earth). */
    altitude?: number;
    /** Animation duration in ms · default 900. */
    duration?: number;
}

const Ctx = createContext<WorkspaceCtx | null>(null);

/** Yesterday in UTC (YYYY-MM-DD) · the EO tool's default sampling date.
 *  The renderers pass it through `resolveEoDate`, which applies the
 *  layer's latency offset, 8 day snapping and mission clamps, so the
 *  served snapshot is always the nearest available date. */
const yesterdayUtcIso = () => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
};

/** The EO tool's never-mute default · True Color. Null only if the
 *  catalogue ever stops shipping the default id, in which case the tool
 *  honestly paints nothing rather than throwing. */
const defaultEoSelection = () => {
    const entry = EO_OVERLAYS[DEFAULT_EO_OVERLAY_ID];
    return entry ? eoSelectionFromOverlay(entry.categoryId, entry.overlay) : null;
};

export function useWorkspace(): WorkspaceCtx {
    const c = useContext(Ctx);
    if (!c) throw new Error('useWorkspace must be used within <WorkspaceProvider>');
    return c;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
    /* Active tool · the workspace mode. Default `briefing` because
     * that is the landing experience. Setting a new tool resets the
     * paint to whatever the new tool decides (Atlas inherits, EO
     * defaults to 'eo', the rest start with null). */
    const [activeTool, setActiveToolRaw] = useState<ToolId>('briefing');
    /* Active paint overlay · what the map's polygon caps render.
     * Null means clean basemap (Briefing, Tracker, Compare without
     * a chosen paint). Driven by the active tool. */
    const [activePaint, setActivePaintRaw] = useState<OverlayId | null>(null);
    /* Tracked wrapper · telemetry sees every deliberate paint choice.
     * setActiveTool keeps using the raw setter for its per-tool
     * default · that is a side effect of the tool change, not a
     * paint choice. track() never throws. */
    const setActivePaint = (id: OverlayId | null) => {
        track('paint_select', { paint: id ?? 'none' });
        setActivePaintRaw(id);
    };
    const [selection, select] = useState<Selection>(null);
    const [activeMetric, setActiveMetric] = useState('space_capability');
    const [satCategory, setSatCategory] = useState<string | null>(null);
    const [briefingPopover, setBriefingPopover] = useState<BriefingPopover | null>(null);
    const [hoveredLaunch, setHoveredLaunch] = useState<string | null>(null);
    const [hoveredNewsIso3, setHoveredNewsIso3] = useState<string | null>(null);
    const [weights, setWeights] = useState<Weights>(BALANCED_WEIGHTS);
    const [jurisdictionView, setJurisdictionView] = useState<JurisdictionView>('total');
    const [starfield, setStarfield] = useState(false);
    /* dayNight is a persisted display preference · see the persist effect
     * further down for the localStorage write. */
    const [dayNight, setDayNightRaw] = useState(false);
    const [flat, setFlatRaw] = useState(false);
    const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
    const [eo, setEo] = useState<EoSelection | null>(null);
    /* Infrastructure explorer state · the spatial drill-down from
     * the country dossier (Sovereign launch / Ground stations →
     * globe view + left panel). Null when no drill-down active. */
    const [infraExplorer, setInfraExplorerRaw] = useState<InfraExplorerState | null>(null);
    /* Fly-to relay · one-shot target the globe consumes via its
     * pointOfView effect. */
    const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(null);

    /* Country picks · the Atlas multi-select + Compare flow. Capped
     * at MAX_COUNTRY_PICKS (5) so the compare surface stays
     * readable. */
    const [pickedCountries, setPickedCountries] = useState<PickedCountry[]>([]);
    /* Ask-search highlight · lit on the globe + framed by a fly-to. The nonce
     * lets the globe re-fly even when the same iso set is asked twice. */
    const [askHighlight, _setAskHighlight] = useState<string[]>([]);
    const [askHighlightNonce, setAskHighlightNonce] = useState(0);
    const setAskHighlight = useCallback((isos: string[]) => {
        _setAskHighlight(isos);
        setAskHighlightNonce(n => n + 1);
    }, []);
    const togglePickCountry = (c: PickedCountry) => {
        setPickedCountries(prev => {
            if (prev.some(p => p.iso3 === c.iso3)) return prev.filter(p => p.iso3 !== c.iso3);
            if (prev.length >= MAX_COUNTRY_PICKS) return prev;
            return [...prev, c];
        });
    };
    const removePickCountry = (iso3: string) => {
        setPickedCountries(prev => prev.filter(p => p.iso3 !== iso3));
    };
    /* Compare ↔ picks sync · while Compare is active the
     * countryCompare selection mirrors the pick set, so removing a
     * card in the ficha (removePickCountry) or ctrl clicking a country
     * on the globe re-renders the compare ficha in place. Below 2
     * picks the ficha shows its instructional empty state instead of
     * unmounting. `select` is the raw useState setter here (stable),
     * deliberately not selectAndReopen · a pick change must not force
     * a panel the user closed back open. */
    useEffect(() => {
        if (activeTool !== 'compare') return;
        select({
            type: 'countryCompare',
            iso3s: pickedCountries.map(p => p.iso3),
            names: pickedCountries.map(p => p.name),
        });
    }, [activeTool, pickedCountries]);
    // The picker defaults to the most recent day with a reasonable chance of
    // being available (yesterday) · most GIBS layers also bake in their own
    // processing-latency offset on top of this.
    const [eoDate, setEoDate] = useState<string>(yesterdayUtcIso);
    /* EO fire analysis over the flat-map viewport. `firmsArea` holds the
     * fetched dataset; `requestEoAnalyze` bumps the nonce the flat map
     * watches to read its bounds and fetch. Cleared when the EO surface or
     * fire layer changes (see the effect below). */
    const [firmsArea, setFirmsArea] = useState<FirmsAreaData | null>(null);
    const [eoAnalyzeNonce, setEoAnalyzeNonce] = useState(0);
    const requestEoAnalyze = useCallback(() => setEoAnalyzeNonce(n => n + 1), []);
    const [eoViewBbox, setEoViewBbox] = useState<[number, number, number, number] | null>(null);
    /* NASA POWER climate normals · same nonce idiom as the fire scan. */
    const [powerPoint, setPowerPoint] = useState<PowerPointData | null>(null);
    const [powerAnalyzeNonce, setPowerAnalyzeNonce] = useState(0);
    const requestPowerAnalyze = useCallback(() => setPowerAnalyzeNonce(n => n + 1), []);
    /* The fire dataset only belongs to the fire layer · clear it whenever
     * the active EO layer is something else. The climate readout is point
     * based, so reset it on any layer change to keep the card fresh. */
    const eoOverlayId = eo?.overlayId;
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (eoOverlayId !== 'fire_hotspots') setFirmsArea(null);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPowerPoint(null);
    }, [eoOverlayId]);

    /* Treaty mask · slug of the instrument the Treaty overlay paints.
     * Defaults to the Outer Space Treaty when the overlay first lights
     * up · the most universal of the eight instruments and the safest
     * baseline for the visual. The user can pick any other from the
     * panel chips. Cleared by setActiveTool when leaving Atlas. */
    const [treatyMaskId, setTreatyMaskId] = useState<string | null>(null);
    /* The Jurisdiction tool's treaty view defaults to this instrument when
     * no mask is set · the most universal of the eight. */
    const DEFAULT_TREATY_ID = 'outer-space-treaty';

    // ── Preference state · persisted in localStorage so the user's
    //    display choices (theme, rotation, motion, panel layout) survive
    //    a reload.
    /* The globe does not spin unless you ask it to.
     *
     * It used to spin on arrival for everyone except a visitor whose OS
     * asked for reduced motion. A globe that turns under
     * the pointer is a thing to catch rather than a thing to read: every
     * country you go for moves while you reach for it, the first gesture of
     * the session is a correction, and on a phone it is a continuous
     * repaint of the most expensive surface in the product for no one's
     * benefit. It is one toggle away in settings for anyone who wants it,
     * and a stored preference still wins below, so nobody who turned it on
     * loses it. */
    const [autoRotate, setAutoRotateRaw] = useState(false);
    const [theme, setThemeRaw] = useState<'light' | 'dark'>('light');
    const [rightPanelRaw, setRightPanelRaw] = useState<PanelLayout>({ collapsed: false, closed: false, dx: 0, dy: 0 });
    /* Onboarding · persisted "seen" flag (lives in ws-prefs, fail-open:
     * a corrupt / missing blob leaves this false so the modal shows,
     * treating it as a first visit) + transient "open" flag the help
     * button toggles. The modal reads both via useWorkspace. */
    const [seenOnboarding, setSeenOnboardingRaw] = useState(false);
    const [onboardingOpen, setOnboardingOpen] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const raw = window.localStorage.getItem('ws-prefs');
            if (!raw) return;
            const p = JSON.parse(raw);
            if (typeof p.autoRotate === 'boolean') setAutoRotateRaw(p.autoRotate);
            if (p.theme === 'dark' || p.theme === 'light') setThemeRaw(p.theme);
            if (typeof p.dayNight === 'boolean') setDayNightRaw(p.dayNight);
            /* Onboarding · only a stored `true` suppresses the modal.
             * Anything else (missing, false, corrupt → caught below)
             * leaves the default false so a first-time visitor sees it. */
            if (typeof p.seenOnboarding === 'boolean') setSeenOnboardingRaw(p.seenOnboarding);
            /* Clamp restored offsets so a stale localStorage value
             * cannot push the panel above the topbar or off screen.
             * Mirrors the live drag clamping in PanelShell. */
            const clampDy = (v: number) => Math.max(-56, Math.min(v, 600));
            const clampDx = (v: number) => Math.max(-400, Math.min(v, 400));
            if (p.rightPanel && typeof p.rightPanel === 'object') setRightPanelRaw({
                collapsed: !!p.rightPanel.collapsed,
                closed:    !!p.rightPanel.closed,
                dx: clampDx(Number(p.rightPanel.dx) || 0),
                dy: clampDy(Number(p.rightPanel.dy) || 0),
                wide:      !!p.rightPanel.wide,
            });
        } catch { /* ignore corrupt prefs */ }
    }, []);

    /* persist · debounced writer for `ws-prefs`. Previously called
       `localStorage.setItem` synchronously on every `setRightPanel`
       call, which during a panel drag fires at ~60 Hz. Sync `setItem`
       blocks the main thread per call · here we buffer the pending
       patch and write once after 350 ms of quiescence. Any patch
       still pending at unmount or theme/motion toggle (which are user-
       initiated, low-frequency) is flushed immediately. */
    const pendingPatchRef = useRef<Partial<{
        autoRotate: boolean; theme: 'light' | 'dark';
        dayNight: boolean;
        rightPanel: PanelLayout;
        seenOnboarding: boolean;
    }>>({});
    const persistTimerRef = useRef<number | null>(null);

    const flushPersist = () => {
        if (typeof window === 'undefined') return;
        const patch = pendingPatchRef.current;
        if (!patch || !Object.keys(patch).length) return;
        try {
            const cur = JSON.parse(window.localStorage.getItem('ws-prefs') || '{}');
            window.localStorage.setItem('ws-prefs', JSON.stringify({ ...cur, ...patch }));
        } catch { /* ignore quota errors */ }
        pendingPatchRef.current = {};
        if (persistTimerRef.current != null) {
            window.clearTimeout(persistTimerRef.current);
            persistTimerRef.current = null;
        }
    };

    const persist = (
        patch: Partial<{ autoRotate: boolean; theme: 'light' | 'dark'; dayNight: boolean; rightPanel: PanelLayout; seenOnboarding: boolean }>,
        immediate = false,
    ) => {
        if (typeof window === 'undefined') return;
        pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
        if (immediate) { flushPersist(); return; }
        if (persistTimerRef.current != null) window.clearTimeout(persistTimerRef.current);
        persistTimerRef.current = window.setTimeout(flushPersist, 350);
    };

    // Make sure nothing gets lost when the tab is hidden or unloaded.
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onVis = () => { if (document.visibilityState === 'hidden') flushPersist(); };
        window.addEventListener('pagehide', flushPersist);
        document.addEventListener('visibilitychange', onVis);
        return () => {
            window.removeEventListener('pagehide', flushPersist);
            document.removeEventListener('visibilitychange', onVis);
            flushPersist();
        };
    }, []);

    // Theme + autoRotate are deliberate toggles, not high-frequency
    // events · flush immediately so the new value is durable before the user
    // closes the tab. Panel drags use the debounced path.
    const setAutoRotate   = (b: boolean) => { setAutoRotateRaw(b);   persist({ autoRotate: b }, true); };
    const setTheme        = (t: 'light' | 'dark') => { setThemeRaw(t); persist({ theme: t },   true); };
    const setDayNight     = (b: boolean) => { setDayNightRaw(b);     persist({ dayNight: b },  true); };
    const setRightPanel   = (p: PanelLayout) => { setRightPanelRaw(p); persist({ rightPanel: p }); };
    /* Mark onboarding as seen · sets the local flag AND flushes it into
     * ws-prefs immediately so a reload right after dismissing never
     * shows the modal again. Idempotent · re-marking writes the same
     * value. Closing the modal also clears the transient open flag. */
    const markOnboardingSeen = () => {
        setSeenOnboardingRaw(true);
        setOnboardingOpen(false);
        persist({ seenOnboarding: true }, true);
    };

    // Apply the theme as a data attribute on <html> so CSS variable overrides
    // cascade everywhere. The transition is handled in globals.css.
    useEffect(() => {
        if (typeof document === 'undefined') return;
        document.documentElement.dataset.theme = theme;
    }, [theme]);

    /* Tool switch · sets the active tool and resets per-tool state
     * that should not bleed across tools (selection, spotlight, picks,
     * EO layer when leaving EO, treaty mask when leaving Atlas).
     * Tools choose their own default activePaint here · EO snaps to
     * the 'eo' paint id (texture swap), every other tool resets to
     * null. Atlas picks its own paint inside the tool surface. */
    const setActiveTool = (t: ToolId) => {
        if (t === activeTool) return;
        track('tool_select', { tool: t });
        setActiveToolRaw(t);
        setSpotlight(null);
        /* Picks survive across the country-centric tools ·
         * picking in Atlas / Companies / Jurisdiction and reading the result
         * in Compare is one flow, so moving between any of them may not wipe
         * the set. Every other tool starts from a clean pick state. */
        if (!COUNTRY_TOOL_SET.has(t)) setPickedCountries([]);
        /* Compare producer · entering Compare immediately turns
         * the pick set into a countryCompare selection so the
         * CountryCompareDetail ficha mounts in the DetailPanel. With
         * fewer than 2 picks the same ficha renders its instructional
         * empty state · the tool never mounts mute. */
        if (t === 'compare') {
            track('compare_open', { count: pickedCountries.length });
            select({
                type: 'countryCompare',
                iso3s: pickedCountries.map(p => p.iso3),
                names: pickedCountries.map(p => p.name),
            });
        } else {
            select(null);
        }
        if (t === 'eo') {
            /* Never mute · entering EO immediately paints the
             * default layer, True Color at yesterday UTC. The renderers
             * resolve that request through `resolveEoDate` (latency,
             * snapping, mission clamps), so the served snapshot is the
             * nearest available date. Session state, never persisted ·
             * leaving EO clears it below, so re-entering always lands
             * back on this default. */
            setEo(defaultEoSelection());
            setEoDate(yesterdayUtcIso());
        } else {
            setEo(null);
        }
        /* Fire analysis is scoped to the EO fire layer · drop any dataset
         * when the tool changes so it never lingers over another surface. */
        setFirmsArea(null);
        setPowerPoint(null);
        /* The orbit filter paints the map (both surfaces filter their
         * satellites by it), so leaving the Tracker must not leave the
         * globe showing one orbit class with no control in sight. It was
         * safe to ignore while nothing could set it. */
        if (t !== 'tracker') setSatCategory(null);
        /* Treaty mask is scoped to the Jurisdiction tool (the
         * treaty paint folded in there). Default to the Outer Space Treaty
         * when entering Jurisdiction so its treaty view is never mute; clear
         * it everywhere else. */
        if (t === 'jurisdiction') {
            setTreatyMaskId(prev => prev ?? DEFAULT_TREATY_ID);
        } else {
            setTreatyMaskId(null);
        }
        /* `jurisdictionSurface` used to be reset here. It was written in
         * four places and read in none: the Jurisdiction tabs set it
         * alongside `setActivePaint`, and since 'treaty' was set exactly
         * when the paint was 'treaty', it never carried information the
         * paint did not already carry. Deleted rather than wired up. */
        /* FL1 · jurisdiction weights are session state scoped to the
         * Jurisdiction tool. Leaving it resets them to Balanced so a later
         * visit always starts from the neutral preset · never persisted. */
        if (t !== 'jurisdiction') setWeights(BALANCED_WEIGHTS);
        /* The per-dimension paint choice (setJurisdictionView) is session
         * state scoped to the Jurisdiction tool · leaving it resets to the
         * overall readiness total so a later visit starts neutral. */
        if (t !== 'jurisdiction') setJurisdictionView('total');
        if (rightPanelRaw.closed) setRightPanelRaw({ ...rightPanelRaw, closed: false });
        /* Default paint per tool · EO paints its texture, Atlas
         * the Info choropleth (driven by the bottom-centre metric picker),
         * Companies the company choropleth, Jurisdiction the policy (FL1)
         * choropleth, every other tool no country paint. */
        setActivePaintRaw(
            t === 'eo'           ? 'eo'
            : t === 'atlas'        ? 'info'
            : t === 'companies'    ? 'companies'
            : t === 'jurisdiction' ? 'policy'
            : null,
        );
    };

    /* Toggling the map view clears globe-only state that has no
     * counterpart on the 2D side (spotlight overlay). EO is
     * preserved · both views render the same overlay through their
     * own map engine. */
    const setFlat = (v: boolean) => {
        setFlatRaw(v);
        if (v) {
            setSpotlight(null);
        }
    };

    // Any new selection re-opens the right panel · the user chose something new,
    // so a closed panel from before should yield to the new context.
    const selectAndReopen = (s: Selection) => {
        /* Telemetry · country picks vs every other entity kind.
         * track() never throws, so selection can never break. */
        if (s) track(s.type === 'country' ? 'country_select' : 'entity_select', { type: s.type });
        select(s);
        if (s && rightPanelRaw.closed) setRightPanelRaw({ ...rightPanelRaw, closed: false });
    };

    /* Infra-explorer entry/exit · centralised so the side effects
     * (close country modal, set spotlight, restore modal) live in
     * one place. The setter takes a snapshot of the rightPanel
     * state on entry and restores it verbatim on exit · this
     * guarantees the back button reopens the country dossier at
     * the exact wide/closed/position the user left it (instead of
     * just toggling wide and risking the modal not appearing
     * because some other flag changed in the meantime). */
    const infraExplorerSnapshot = useRef<PanelLayout | null>(null);
    const setInfraExplorer = (s: InfraExplorerState | null) => {
        if (s) {
            // Entering · capture the current panel state so we can
            // restore it precisely on exit. Then force the modal
            // closed so the globe is visible.
            infraExplorerSnapshot.current = { ...rightPanelRaw };
            setInfraExplorerRaw(s);
            /* Close the right country dossier entirely for the duration of
             * the drill-down. Leaving it open (only `wide:false`) left a
             * THIRD overlapping panel on the canvas (the dossier still
             * titled e.g. 'United States') colliding with the drill-down
             * list + its detail and the Briefing windows. The single
             * left list + its detail panel + the globe are all the user
             * needs while drilling · the back button restores the exact
             * snapshot (wide:true, closed:false) on exit. */
            setRightPanelRaw({ ...rightPanelRaw, wide: false, closed: true });
        } else {
            // Exiting · restore the snapshot AND guarantee the modal
            // is back open (wide=true, closed=false) so the back
            // button always lands the user on the country dossier
            // regardless of intermediate state changes.
            const snap = infraExplorerSnapshot.current;
            setInfraExplorerRaw(null);
            setRightPanelRaw({
                ...(snap ?? rightPanelRaw),
                wide: true,
                closed: false,
            });
            infraExplorerSnapshot.current = null;
            // Clear the spotlight pins the panel had placed on the
            // globe · they were tied to this drill-down session.
            setSpotlight(null);
        }
    };

    return (
        <Ctx.Provider value={{
            activeTool, setActiveTool,
            activePaint, setActivePaint,
            selection, select: selectAndReopen,
            activeMetric, setActiveMetric, satCategory, setSatCategory,
            briefingPopover, setBriefingPopover,
            hoveredLaunch, setHoveredLaunch,
            hoveredNewsIso3, setHoveredNewsIso3,
            weights, setWeights, jurisdictionView, setJurisdictionView,
            starfield, setStarfield, dayNight, setDayNight, flat, setFlat,
            spotlight, setSpotlight,
            pickedCountries, togglePickCountry, removePickCountry,
            askHighlight, askHighlightNonce, setAskHighlight,
            eo, setEo, eoDate, setEoDate,
            firmsArea, setFirmsArea, eoAnalyzeNonce, requestEoAnalyze,
            eoViewBbox, setEoViewBbox,
            powerPoint, setPowerPoint, powerAnalyzeNonce, requestPowerAnalyze,
            treatyMaskId, setTreatyMaskId,
            autoRotate, setAutoRotate,
            theme, setTheme,
            rightPanel: rightPanelRaw, setRightPanel,
            infraExplorer, setInfraExplorer,
            flyTarget, setFlyTarget,
            seenOnboarding, markOnboardingSeen,
            onboardingOpen, setOnboardingOpen,
        }}>
            {children}
        </Ctx.Provider>
    );
}
