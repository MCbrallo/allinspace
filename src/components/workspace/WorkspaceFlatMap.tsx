'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AttributionControl, MapContainer, TileLayer, WMSTileLayer, Pane, GeoJSON, Marker, CircleMarker, Polyline, useMap } from 'react-leaflet';
import type { Layer } from 'leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { geoCentroid, geoCircle } from 'd3-geo';
import { twoline2satrec } from 'satellite.js';

import { useWorkspace } from './workspaceStore';
import { useMapPaintContext } from './useMapPaintContext';
import { subSolarPoint } from '@/lib/solarPosition';
import { getCategory, metricColor } from './metrics';
import { orbitColor, generatePath } from '@/lib/orbitalUtils';
import { useCountries, useSatellites, useSatByIso, useCompanyNodes, iso3of, iso2of, nameOf } from './workspaceData';
import { viewScore, scoreColour, NO_DATA_FILL } from './jurisdictionScores';
import { budgetFor, TIER_COLOR, BUDGET_NO_DATA } from '@/lib/budgetData';
import { SAT_DENSITY_TIERS, COMPANIES_DENSITY_TIERS } from './overlays/registry';
import { getAllSpaceProfiles } from '@/lib/spaceEnvironmentData';
import { EO_OVERLAYS, resolveEoDate, nativeZoomFor, wmtsTileUrl } from './eoCatalogue';
import EoLegend from './EoLegend';
import { useUpcomingLaunches, useSpaceNews } from './useBriefingData';
import { clusterBriefingPins, pinMarkup, pinPopover, type BriefingPin } from './briefingPins';

const RICH_ISO = new Set(getAllSpaceProfiles().map(p => p.identity.iso_alpha3));

/**
 * The 2D map · a flat counterpart to the globe, on the same data and modes.
 *
 * Built on Leaflet so the ESRI World Imagery tiles can serve as the HD
 * basemap for every department, with NASA GIBS WMS layers stacking on top
 * during Earth Observation mode. The choropleth for Information / Policy /
 * Budgets is drawn as a GeoJSON layer on top of the imagery; Companies
 * mode renders one flag-badge marker per country; Satellites mode renders
 * CircleMarkers plus the selected ground track.
 *
 * Coordinate convention reminder · Leaflet uses `[lat, lng]` everywhere,
 * which is the opposite of d3-geo's `[lng, lat]`. The two satellite
 * datasets we consume are stored as `{lat, lng}`, so the conversion is
 * always `[s.lat, s.lng]`.
 */
export default function WorkspaceFlatMap() {
    const { selection, select, activeMetric, satCategory, jurisdictionView, dayNight, spotlight, togglePickCountry, eo, eoDate, treatyMaskId } = useWorkspace();
    /* Single source of truth for paint flags + selection projections
     * + memoised jScores / treatyStatus. Shared with WorkspaceGlobe
     * via `useMapPaintContext` so the two map surfaces can never
     * drift. */
    const {
        activeTool, activePaint,
        infoOn, briefingOn, policyOn, budgetsOn,
        satellitesOn, companiesOn, eoOn, treatyOn,
        choropleth,
        selectedIso, selectedIsos,
        jScores, treatyStatus,
    } = useMapPaintContext();

    const countries = useCountries();
    const { sats } = useSatellites(satellitesOn);
    const { byIso: satByIso } = useSatByIso(satellitesOn);
    const { nodes: companyNodes } = useCompanyNodes(companiesOn, countries);
    const companiesByIso = useMemo(() => {
        const m = new Map<string, number>();
        for (const n of companyNodes) m.set(n.iso3, n.count);
        return m;
    }, [companyNodes]);

    /* Solar terminator · re-computed every 30 s when the toggle is on.
     * Skipping the interval when it's off keeps the component idle for
     * users who never enable the day/night overlay. */
    const [solarTick, setSolarTick] = useState(0);
    useEffect(() => {
        if (!dayNight) return;
        const id = setInterval(() => setSolarTick(t => t + 1), 30_000);
        return () => clearInterval(id);
    }, [dayNight]);

    const nightFeature = useMemo(() => {
        if (!dayNight) return null;
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const _tick = solarTick; // keep ESLint quiet about the dep
        const ss = subSolarPoint();
        const antipode: [number, number] = [
            ((ss.lng + 180 + 540) % 360) - 180,
            -ss.lat,
        ];
        const geometry = geoCircle().center(antipode).radius(90)();
        return {
            type: 'Feature' as const,
            properties: {},
            geometry,
        };
    }, [dayNight, solarTick]);

    /* `isEo` is a local alias kept for readability of the EO-only
     * branches below · paint context already exposes `eoOn`. */
    const isEo = eoOn;

    /* Resolve the satellite density tier for an iso · mirrors the
     * registry's SAT_DENSITY_TIERS bins, kept inline here so the flat
     * map does not need to import the registry's helper. */
    const satDensityFill = (iso: string) => {
        const count = satByIso.get(iso) ?? 0;
        if (count <= 0) return null;
        for (const t of SAT_DENSITY_TIERS) {
            if (count >= t.min) return t.color;
        }
        return null;
    };
    /* Same shape for Companies · count → tier color or null. */
    const companiesDensityFill = (iso: string) => {
        const count = companiesByIso.get(iso) ?? 0;
        if (count <= 0) return null;
        for (const t of COMPANIES_DENSITY_TIERS) {
            if (count >= t.min) return t.color;
        }
        return null;
    };

    // ── Country fill (overlay-dependent) ────────────────────────────────────
    /* Priority order mirrors the registry's z-order · Treaty mask
     * (200) sits on top, then Policy (120) > Budgets (110) > Info
     * (100) > Satellites density (95). The treaty mask only paints
     * SIGNATORIES; non-signatories fall through so a lower overlay
     * paints them. The briefing branch at the end is not a registry
     * paint · it is the Briefing TOOL's neutral backdrop, gated on
     * `activeTool === 'briefing'` via useMapPaintContext (F2a.2). */
    const fillFor = (iso: string): { color: string; opacity: number } => {
        if (treatyOn && treatyMaskId) {
            const s = treatyStatus.get(iso);
            if (s === 'ratified') return { color: '#5B7C3E', opacity: 0.82 };
            if (s === 'signed_only') return { color: '#C19A35', opacity: 0.78 };
            /* Non signatory · fall through to whatever else paints. */
        }
        if (policyOn) {
            const s = viewScore(jScores.get(iso), jurisdictionView);
            const hex = s == null ? NO_DATA_FILL : scoreColour(s);
            return { color: hex, opacity: s == null ? 0.35 : 0.78 };
        }
        if (budgetsOn) {
            const b = budgetFor(iso);
            return { color: b ? TIER_COLOR[b.tier] : BUDGET_NO_DATA, opacity: b ? 0.78 : 0.32 };
        }
        if (companiesOn) {
            const c = companiesDensityFill(iso);
            return c
                ? { color: c, opacity: 0.7 }
                : { color: '#E8E6E1', opacity: 0.18 };
        }
        if (infoOn) {
            return { color: metricColor(activeMetric, getCategory(iso, activeMetric), false, false), opacity: 0.78 };
        }
        if (satellitesOn) {
            const c = satDensityFill(iso);
            return c
                ? { color: c, opacity: 0.7 }
                : { color: '#E8E6E1', opacity: 0.18 };
        }
        /* Briefing paints nothing.
         *
         * It used to return a sand gold fill at 0.7, and on this surface
         * that is 218 countries of flat opaque colour laid over the ESRI
         * satellite photograph: no data in it, not clickable (`onEachCountry`
         * returns early for briefing), and nowhere near what the same tool
         * looks like in 3D, where `polygonsOn` is false and there are no
         * polygons at all. A backdrop written for a surface it never
         * appeared on, ruining the one it did. The borders below carry the
         * geography, which is what the fall-through at the end of this
         * function already says for EO and the departments menu. */
        if (treatyOn) {
            // Treaty was on but iso is non-signatory and nothing else
            // paints · render a faint scrim so the map still reads.
            return { color: '#E8E6E1', opacity: 0.14 };
        }
        // Companies, EO, departments-menu · no choropleth, the borders
        // alone carry the geography.
        return { color: '#000000', opacity: 0 };
    };

    // ── Earth Observation overlay parameters ─────────────────────────────────
    const eoOverlay = useMemo(() => {
        if (!isEo || !eo) return null;
        const entry = EO_OVERLAYS[eo.overlayId];
        return entry ? entry.overlay : null;
    }, [isEo, eo]);
    const eoResolvedDate = useMemo(() => {
        return eoOverlay ? resolveEoDate(eoOverlay, eoDate) : eoDate;
    }, [eoOverlay, eoDate]);
    /** Null for a layer GIBS only publishes as vector tiles. */
    const eoTileUrl = useMemo(() => {
        return eoOverlay ? wmtsTileUrl(eoOverlay, eoResolvedDate) : null;
    }, [eoOverlay, eoResolvedDate]);

    const geoData = useMemo(
        () => ({ type: 'FeatureCollection' as const, features: countries }),
        [countries],
    );

    // ── Satellite markers (sampled) + selected ground track ─────────────────
    const satMarkers = useMemo(() => {
        if (!satellitesOn) return [];
        const pick = sats.filter(s => !satCategory || s.orbitType === satCategory);
        const CAP = 600;
        const step = pick.length > CAP ? Math.ceil(pick.length / CAP) : 1;
        const out = [];
        for (let i = 0; i < pick.length; i += step) out.push(pick[i]);
        return out;
    }, [sats, satCategory, satellitesOn]);

    const groundTrack = useMemo(() => {
        if (!satellitesOn || selection?.type !== 'satellite') return [];
        try {
            const satrec = twoline2satrec(selection.tle1, selection.tle2);
            const stepMs = Math.max(6000, (selection.periodMin * 60000) / 160);
            const tint = orbitColor(selection.orbitType);
            return generatePath(satrec, tint, 168, stepMs, true);
        } catch {
            return [];
        }
    }, [satellitesOn, selection]);

    /* Stable join key of the active paint · used to remount the
     * Leaflet GeoJSON layer when the paint changes (Leaflet does not
     * re-run `style` automatically on prop change). */
    const paintKey = activePaint ?? 'none';

    // ── Country layer style + handlers ──────────────────────────────────────
    /* Re-keyed on the dependencies of fillFor so Leaflet rebinds the style
     * function when the user switches between Policy / Budgets / Info etc. */
    const geoLayerKey = useMemo(
        () => `${paintKey}-${activeTool}-${activeMetric}-${jurisdictionView}-${selectedIsos.size}-${selectedIso ?? ''}`,
        [paintKey, activeTool, activeMetric, jurisdictionView, selectedIsos, selectedIso],
    );

    /* When EO is the ONLY active overlay the polygons stand back ·
     * borders dim, fills clear, polygons become non interactive so
     * the GIBS imagery reads cleanly. When EO is composed with any
     * choropleth (Info + EO, Policy + EO, etc.) polygons stay
     * interactive so the user can still click in to drill on a
     * country. */
    const eoSolo = isEo && !choropleth;

    const styleFeature = (feature: any) => {
        const iso = iso3of(feature.properties);
        const fill = fillFor(iso);
        const isSel = iso === selectedIso;
        const isPicked = selectedIsos.has(iso);
        return {
            color: eoSolo ? 'rgba(255,255,255,0.45)'
                : isSel ? '#7C5CE6'
                : isPicked ? '#9D7FFF'
                : RICH_ISO.has(iso) ? '#B98C2E'
                : 'rgba(120,108,150,0.55)',
            weight: eoSolo ? 0.6
                : isSel ? 1.6
                : isPicked ? 1.1
                : 0.5,
            fillColor: fill.color,
            fillOpacity: fill.opacity,
            interactive: !eoSolo,
        } as any;
    };

    const onEachCountry = (feature: any, layer: Layer) => {
        if (eoSolo) return; // borders are purely cosmetic in solo EO
        if (!choropleth) return; // satellites / companies / no-mode don't react to countries
        const iso = iso3of(feature.properties);
        const name = nameOf(feature.properties) || iso;
        if (!iso) return;
        layer.on({
            click: (e: any) => {
                const additive = !!(e?.originalEvent && (e.originalEvent.metaKey || e.originalEvent.ctrlKey || e.originalEvent.shiftKey));
                if (additive) togglePickCountry({ iso3: iso, name });
                else select({ type: 'country', iso3: iso, name });
            },
            mouseover: (e: any) => {
                const l = e.target;
                if (l.setStyle) l.setStyle({ fillOpacity: Math.min(1, (l.options.fillOpacity ?? 0.7) + 0.15) });
            },
            mouseout: (e: any) => {
                const l = e.target;
                if (l.setStyle) l.setStyle(styleFeature(feature));
            },
        });
    };

    // ── Flag badge icons for company aggregation markers ────────────────────
    const flagIconFor = (iso2: string, count: number, picked: boolean) => {
        const flag = iso2
            ? `<img src="https://flagcdn.com/w80/${iso2}.png" srcset="https://flagcdn.com/w160/${iso2}.png 2x" alt="" />`
            : '';
        const html = `
            <span class="ws-co-marker${picked ? ' is-picked' : ''}">
                <span class="ws-co-marker-flag">${flag}</span>
                <span class="ws-co-marker-count">${count}</span>
            </span>
        `;
        return L.divIcon({
            className: 'ws-co-marker-wrap',
            html,
            iconSize: [34, 34],
            iconAnchor: [17, 17],
        });
    };

    // ── Spotlight ground-station pin (HTML div icon) ────────────────────────
    const stationIcon = useMemo(() => L.divIcon({
        className: 'ws-stn-wrap',
        html: `
            <span class="ws-stn-pin-html">
                <svg viewBox="-12 -22 24 28" width="24" height="28" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="0" cy="1.6" rx="5" ry="1.4" fill="rgba(0,0,0,0.45)" />
                    <path d="M0 1.6 C -7 -5.4, -7 -12.6, 0 -16.4 C 7 -12.6, 7 -5.4, 0 1.6 Z"
                          fill="#33C0D6" stroke="#0B1A33" stroke-width="0.9" />
                    <circle cx="0" cy="-10.4" r="3.2" fill="#0B1A33" stroke="#FFFFFF" stroke-width="0.9" />
                    <circle cx="0" cy="-10.4" r="1.3" fill="#33C0D6" />
                </svg>
            </span>
        `,
        iconSize: [24, 28],
        iconAnchor: [12, 26],
    }), []);

    return (
        <div className="ws-flat ws-flat-leaflet" data-paint={paintKey} data-tool={activeTool}>
            <MapContainer
                center={[20, 0]}
                zoom={3}
                maxZoom={18}
                /* The world renders exactly once · `noWrap` on the tile
                 * layer + `maxBounds` clamped to ±180° east/west prevents
                 * horizontal panning past the antimeridian, and the
                 * `FitWorldWidth` child below dynamically picks the
                 * smallest zoom level at which the world still fills the
                 * viewport horizontally, so no dark strips ever appear on
                 * the sides regardless of the user's screen size. */
                maxBounds={[[-85, -180], [85, 180]]}
                maxBoundsViscosity={1.0}
                worldCopyJump={false}
                /* The default control is switched off and replaced below by
                 * one with no Leaflet promo prefix, styled to match the rest
                 * of the chrome. Switching it off and stopping there, which is
                 * what this did, silently dropped the Esri,
                 * Maxar and Earthstar credit that the World Imagery terms of
                 * use require, and NASA's request for GIBS acknowledgement. */
                attributionControl={false}
                zoomControl={false}
                doubleClickZoom={true}
                style={{ width: '100%', height: '100%', background: '#0A192F' }}
            >
                {/* HD satellite imagery base · ESRI World Imagery is the same
                    layer the original /orbital-insights tool defaulted to.
                    `noWrap` keeps it as a single canonical world copy. */}
                <TileLayer
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                    noWrap={true}
                    bounds={[[-90, -180], [90, 180]]}
                    attribution="Imagery &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community"
                />

                {/* Credit for whatever is currently painted. `prefix={false}`
                    drops the Leaflet promo line; the layers above supply their
                    own strings, so the EO acknowledgement appears only while an
                    EO layer is on. */}
                <AttributionControl position="bottomright" prefix={false} />

                {/* NASA GIBS WMS overlay · only in Earth Observation mode.
                    `time` is the processing-latency-adjusted date from
                    eoCatalogue.resolveEoDate. */}
                {isEo && eoOverlay && (
                    <Pane name="gibs-overlay" style={{ zIndex: 400, pointerEvents: 'none' }}>
                        {eoTileUrl ? (
                            /* Cached WMTS tiles · the endpoint GIBS asks
                               clients to use. The alternative below renders
                               every single tile of every pan and zoom live on
                               NASA's servers, for every visitor, with nothing
                               cached in between. Same pixels either way. */
                            <TileLayer
                                key={`wmts-${eoOverlay.gibsLayer}-${eoResolvedDate}`}
                                url={eoTileUrl}
                                opacity={0.92}
                                noWrap={true}
                                bounds={[[-90, -180], [90, 180]]}
                                attribution="Imagery courtesy NASA EOSDIS GIBS"
                                /* The zoom GIBS genuinely publishes tiles to
                                   for this layer, read off its tile matrix set
                                   rather than guessed from its resolution
                                   string · see the TILE MATRIX note in
                                   eoCatalogue. Leaflet upscales past it, so
                                   you can still zoom onto the HD basemap
                                   without the overlay claiming detail nobody
                                   ever measured. */
                                maxNativeZoom={nativeZoomFor(eoOverlay)}
                                minZoom={2}
                                maxZoom={18}
                            />
                        ) : (
                            /* GIBS publishes the thermal anomalies only as
                               vector tiles, which a raster tile layer cannot
                               draw. That one layer keeps the WMS path. */
                            <WMSTileLayer
                                key={`wms-${eoOverlay.gibsLayer}-${eoResolvedDate}`}
                                url="https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi"
                                layers={eoOverlay.gibsLayer}
                                format={eoOverlay.format === 'jpg' ? 'image/jpeg' : 'image/png'}
                                transparent={eoOverlay.format !== 'jpg'}
                                opacity={0.92}
                                noWrap={true}
                                bounds={[[-90, -180], [90, 180]]}
                                attribution="Imagery courtesy NASA EOSDIS GIBS"
                                {...({ time: eoResolvedDate, maxNativeZoom: nativeZoomFor(eoOverlay), minZoom: 2, maxZoom: 18 } as any)}
                            />
                        )}
                    </Pane>
                )}

                {/* Country borders / choropleth · the pane swallows
                    pointer events only when EO is the SOLE overlay, so
                    composing EO + Info keeps countries clickable. */}
                {geoData.features.length > 0 && (
                    <Pane name="country-borders" style={{
                        zIndex: 410,
                        pointerEvents: eoSolo ? 'none' : 'auto',
                    }}>
                        <GeoJSON
                            key={`countries-${geoLayerKey}-${geoData.features.length}`}
                            data={geoData as any}
                            style={styleFeature as any}
                            onEachFeature={onEachCountry}
                        />
                    </Pane>
                )}

                {/* Solar terminator overlay */}
                {nightFeature && (
                    <Pane name="night" style={{ zIndex: 420, pointerEvents: 'none' }}>
                        <GeoJSON
                            key={`night-${solarTick}`}
                            data={nightFeature as any}
                            style={() => ({
                                color: 'rgba(120,108,150,0.45)',
                                weight: 0.4,
                                fillColor: 'rgba(10,15,40,0.35)',
                                fillOpacity: 0.35,
                                interactive: false,
                            }) as any}
                        />
                    </Pane>
                )}

                {/* Satellite markers + ground track */}
                {satMarkers.map(s => {
                    const isSel = selection?.type === 'satellite' && selection.noradId === s.noradId;
                    return (
                        <CircleMarker
                            key={s.id}
                            center={[s.lat, s.lng]}
                            radius={isSel ? 5 : 2.4}
                            pathOptions={{
                                color: orbitColor(s.orbitType),
                                fillColor: orbitColor(s.orbitType),
                                fillOpacity: 0.85,
                                weight: isSel ? 1.4 : 0.6,
                            }}
                            eventHandlers={{
                                click: () => select({
                                    type: 'satellite', name: s.name, noradId: s.noradId,
                                    orbitType: s.orbitType, altKm: s.altKm, velocity: s.velocity,
                                    periodMin: s.periodMin, inclination: s.inclination,
                                    lat: s.lat, lng: s.lng, tle1: s.tle1, tle2: s.tle2,
                                }),
                            }}
                        />
                    );
                })}
                {groundTrack.map((seg, i) => (
                    <Polyline
                        key={`gt${i}`}
                        positions={seg.path.map(([la, ln]) => [la, ln]) as [number, number][]}
                        pathOptions={{ color: seg.color, weight: 1.6, opacity: 0.95 }}
                    />
                ))}

                {/* Companies · one flag badge per country, sized by count. */}
                {companiesOn && companyNodes.map(n => {
                    const picked = selectedIso === n.iso3;
                    return (
                        <Marker
                            key={n.iso3}
                            position={[n.lat, n.lng]}
                            icon={flagIconFor(n.iso2 || '', n.count, picked)}
                            eventHandlers={{
                                click: () => select({
                                    type: 'countryCompanies', iso3: n.iso3, name: n.name,
                                    lat: n.lat, lng: n.lng, companies: n.companies,
                                }),
                            }}
                        />
                    );
                })}

                {/* Spotlight overlay · sats with tracker rings + station pins. */}
                {spotlight?.sats.map((s, i) => (
                    <CircleMarker
                        key={`spot-sat-${i}`}
                        center={[s.lat, s.lng]}
                        radius={4.2}
                        pathOptions={{ color: s.color, fillColor: '#FFFFFF', fillOpacity: 1, weight: 1.4 }}
                    />
                ))}
                {spotlight?.stations.map((s, i) => (
                    <Marker
                        key={`spot-stn-${i}`}
                        position={[s.lat, s.lng]}
                        icon={stationIcon}
                        eventHandlers={{
                            click: () => select({
                                type: 'groundStation',
                                name: s.name, operator: s.operator,
                                location: (s as any).location || '',
                                lat: s.lat, lng: s.lng,
                                bands: (s as any).bands,
                                sourceLabel: (s as any).sourceLabel,
                                sourceUrl: (s as any).sourceUrl,
                            }),
                        }}
                    />
                ))}

                {/* Selection-aware fly-to + native zoom button shim. */}
                <FlyOnSelection countries={countries} />
                <ZoomCtrls />
                <FitWorldWidth />
                {/* EO fire analysis · fetches FIRMS detections for the current
                    viewport on demand and plots them. Only mounts on the fire
                    layer; honest no-op when no key is configured. */}
                <ViewBoundsReporter />
                {briefingOn && <BriefingPins />}
                {isEo && eo?.overlayId === 'fire_hotspots' && <FirmsFireAnalysis />}
                {isEo && eo?.categoryId === 'climate' && <PowerClimateProbe />}
            </MapContainer>

            {/* Themed zoom buttons · driven through ZoomCtrls' Leaflet
                instance via a custom event. Visual style matches the 3D
                globe's controls. */}
            <FlatZoomButtons />

            {/* EO legend · only renders when mode === 'eo' && eo is set. */}
            <EoLegend />
        </div>
    );
}

/** EO fire analysis · the area-of-interest is the current map viewport.
 *  On each `eoAnalyzeNonce` bump it reads the visible bounds, fetches the
 *  FIRMS detection dataset for that bbox via /api/firms/area, writes it to
 *  the store (which drives the analysis panel in EoLegend), and plots the
 *  detections here as circles sized by FRP and coloured by confidence.
 *  Honest: no key → 'not-configured'; upstream fail → 'unavailable'; a real
 *  empty area → count 0. Nothing is interpolated. */
const FIRMS_CONF_COLOR: Record<string, string> = {
    h: '#EC5B3A', // high confidence · hot
    n: '#E6A33A', // nominal
    l: '#E6CE7A', // low
};
function firmsConfColor(c: string): string {
    const k = (c || '').toLowerCase();
    if (k in FIRMS_CONF_COLOR) return FIRMS_CONF_COLOR[k];
    // MODIS reports 0-100 · bucket it to the same ramp.
    const n = Number(c);
    if (Number.isFinite(n)) return n >= 80 ? FIRMS_CONF_COLOR.h : n >= 30 ? FIRMS_CONF_COLOR.n : FIRMS_CONF_COLOR.l;
    return FIRMS_CONF_COLOR.n;
}
/** FRP (MW) → a small circle radius in px, gently compressed so a few giant
 *  fires don't dwarf everything. */
function firpRadius(frp: number): number {
    const r = 2 + Math.sqrt(Math.max(0, frp)) * 0.8;
    return Math.min(11, Math.max(2.5, r));
}
function FirmsFireAnalysis() {
    const map = useMap();
    const { eoAnalyzeNonce, firmsArea, setFirmsArea } = useWorkspace();
    const lastNonce = useRef(0);

    useEffect(() => {
        if (eoAnalyzeNonce === 0 || eoAnalyzeNonce === lastNonce.current) return;
        lastNonce.current = eoAnalyzeNonce;
        const b = map.getBounds();
        const w = b.getWest(), s = b.getSouth(), e = b.getEast(), n = b.getNorth();
        const bbox = `${w.toFixed(3)},${s.toFixed(3)},${e.toFixed(3)},${n.toFixed(3)}`;
        const ctrl = new AbortController();
        setFirmsArea({ status: 'loading', bbox: [w, s, e, n] });
        fetch(`/api/firms/area?bbox=${bbox}&days=3`, { signal: ctrl.signal })
            .then(r => r.json())
            .then(d => setFirmsArea(d && d.status ? d : { status: 'unavailable' }))
            .catch(() => { if (!ctrl.signal.aborted) setFirmsArea({ status: 'unavailable' }); });
        return () => ctrl.abort();
    }, [eoAnalyzeNonce, map, setFirmsArea]);

    if (firmsArea?.status !== 'ok' || !firmsArea.detections?.length) return null;
    return (
        <Pane name="firms-detections" style={{ zIndex: 440 }}>
            {firmsArea.detections.map((d, i) => (
                <CircleMarker
                    key={`fire-${i}`}
                    center={[d.lat, d.lon]}
                    radius={firpRadius(d.frp)}
                    pathOptions={{
                        color: firmsConfColor(d.confidence),
                        fillColor: firmsConfColor(d.confidence),
                        fillOpacity: 0.5,
                        weight: 0.8,
                    }}
                />
            ))}
        </Pane>
    );
}

/** NASA POWER climate-normals probe · point analysis at the map CENTRE, read
 *  on each `powerAnalyzeNonce` bump and written to the store (the EoLegend card
 *  renders it). Renders nothing itself · mounted for the Climate & Weather
 *  layers. Same honest-state contract as FIRMS: real value, or 'unavailable'. */
function PowerClimateProbe() {
    const map = useMap();
    const { powerAnalyzeNonce, setPowerPoint } = useWorkspace();
    const lastNonce = useRef(0);
    useEffect(() => {
        if (powerAnalyzeNonce === 0 || powerAnalyzeNonce === lastNonce.current) return;
        lastNonce.current = powerAnalyzeNonce;
        const c = map.getCenter();
        const ctrl = new AbortController();
        setPowerPoint({ status: 'loading', lat: c.lat, lon: c.lng });
        fetch(`/api/nasa-power?lat=${c.lat.toFixed(3)}&lon=${c.lng.toFixed(3)}`, { signal: ctrl.signal })
            .then(r => r.json())
            .then(d => setPowerPoint(d && d.status ? d : { status: 'unavailable' }))
            .catch(() => { if (!ctrl.signal.aborted) setPowerPoint({ status: 'unavailable' }); });
        return () => ctrl.abort();
    }, [powerAnalyzeNonce, map, setPowerPoint]);
    return null;
}

/**
 * Briefing's markers on the flat map · rockets on the pads, dots on the
 * countries in the news.
 *
 * They existed only on the globe. Everything Briefing lets you do that
 * starts on the map · hover a rocket, click a pad, open a cluster of
 * headlines · was simply absent in 2D, and with it both ends of two
 * contracts the feed windows still hold up their side of: hovering a row
 * highlighted nothing, and clicking one flew nowhere.
 *
 * The clustering and the markup come from `briefingPins`, shared with the
 * globe, so the two surfaces cannot drift. What is local here is the
 * binding: Leaflet takes a `divIcon` of markup and its own event API,
 * where three-globe takes a detached element with listeners attached.
 */
function BriefingPins() {
    const map = useMap();
    const {
        setBriefingPopover, hoveredLaunch, setHoveredLaunch,
        hoveredNewsIso3, setHoveredNewsIso3, briefingPopover,
    } = useWorkspace();
    /* The same two calls the globe makes · useBriefingData dedupes on a
     * module cache, so mounting this costs no extra request. */
    const { launches } = useUpcomingLaunches(30);
    const { news } = useSpaceNews(30);

    const pins = useMemo(() => clusterBriefingPins(launches, news), [launches, news]);

    /* Keep the markers in a ref so the hover effects below can reach
     * their elements without rebuilding the layer. */
    const markersRef = useRef<Array<{ pin: BriefingPin; marker: L.Marker }>>([]);

    useEffect(() => {
        const layer = L.layerGroup().addTo(map);
        const made: Array<{ pin: BriefingPin; marker: L.Marker }> = [];

        for (const pin of pins) {
            const m = pinMarkup(pin);
            const icon = L.divIcon({
                className: '',            // Leaflet's default adds a white box
                html: `<div class="${m.className}" data-cluster="${m.isCluster}" data-pin-id="${m.pinId}" data-hover-key="${m.hoverKey}" title="${m.title.replace(/"/g, '&quot;')}">${m.html}</div>`,
                iconSize: m.size,
                iconAnchor: [m.size[0] / 2, m.size[1] / 2],
            });
            const marker = L.marker([pin.lat, pin.lng], { icon, keyboard: false, riseOnHover: true });
            marker.on('click', ev => {
                L.DomEvent.stopPropagation(ev as unknown as Event);
                const el = marker.getElement();
                const r = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
                const p = pinPopover(pin, r.left + r.width / 2, r.top + r.height / 2);
                if (p) setBriefingPopover(p as never);
            });
            marker.on('mouseover', () => {
                if (pin.kind === 'launch') setHoveredLaunch(m.hoverKey);
                else setHoveredNewsIso3(m.hoverKey);
            });
            marker.on('mouseout', () => {
                if (pin.kind === 'launch') setHoveredLaunch(null);
                else setHoveredNewsIso3(null);
            });
            marker.addTo(layer);
            made.push({ pin, marker });
        }

        markersRef.current = made;
        return () => { layer.remove(); markersRef.current = []; };
    }, [map, pins, setBriefingPopover, setHoveredLaunch, setHoveredNewsIso3]);

    /* The other half of the hover contract · the feed windows write the
     * key into the store, and the matching pin lights up. Toggled as an
     * attribute rather than by rebuilding the layer, same as the globe. */
    useEffect(() => {
        for (const { pin, marker } of markersRef.current) {
            if (pin.kind !== 'launch') continue;
            const el = marker.getElement()?.firstElementChild as HTMLElement | undefined;
            if (!el) continue;
            if (hoveredLaunch && el.dataset.hoverKey === hoveredLaunch) el.dataset.hovered = 'true';
            else delete el.dataset.hovered;
        }
    }, [hoveredLaunch, pins]);

    useEffect(() => {
        for (const { pin, marker } of markersRef.current) {
            if (pin.kind !== 'news') continue;
            const el = marker.getElement()?.firstElementChild as HTMLElement | undefined;
            if (!el) continue;
            if (hoveredNewsIso3 && el.dataset.hoverKey === hoveredNewsIso3) el.dataset.hovered = 'true';
            else delete el.dataset.hovered;
        }
    }, [hoveredNewsIso3, pins]);

    /* And bring the pin into frame when its popover opens · the globe
     * flies the camera for exactly this reason, so that clicking a feed
     * row is answered by the map moving. `flyTo` rather than `setView` so
     * the movement is legible as a response. */
    useEffect(() => {
        if (!briefingPopover) return;
        const bp = briefingPopover as { kind: string; lat?: number; lng?: number };
        if (!['launch', 'news', 'launch-cluster', 'news-cluster'].includes(bp.kind)) return;
        if (bp.lat == null || bp.lng == null) return;
        map.flyTo([bp.lat, bp.lng], Math.max(map.getZoom(), 4), { duration: 0.9 });
    }, [briefingPopover, map]);

    return null;
}

/**
 * Publish the map's current rectangle to the store.
 *
 * Two features already reach into Leaflet for this · the fire scan reads
 * `map.getBounds()` and the climate probe reads `map.getCenter()`, each
 * woken by its own nonce. That works when the answer is wanted once, on a
 * button press. The date comparison wants it continuously, because it is
 * showing you this place on two dates and has to follow you when you move.
 *
 * So the view is published rather than pulled: on settled moves only, not
 * on every frame of a pan, and cleared when the flat map goes away so the
 * globe cannot leave a stale rectangle behind it.
 */
function ViewBoundsReporter() {
    const map = useMap();
    const { setEoViewBbox } = useWorkspace();
    useEffect(() => {
        const publish = () => {
            const b = map.getBounds();
            setEoViewBbox([
                Math.max(-180, b.getWest()), Math.max(-90, b.getSouth()),
                Math.min(180, b.getEast()), Math.min(90, b.getNorth()),
            ]);
        };
        publish();
        map.on('moveend', publish);
        map.on('zoomend', publish);
        return () => {
            map.off('moveend', publish);
            map.off('zoomend', publish);
            setEoViewBbox(null);
        };
    }, [map, setEoViewBbox]);
    return null;
}

/** Hook into the Leaflet instance so the FlatZoomButtons sibling can call
 *  `flyTo` and `setZoom`. We expose the instance on the wrapper element via
 *  a data property so the buttons can find it without prop drilling.       */
function ZoomCtrls() {
    const map = useMap();
    useEffect(() => {
        const root = (map.getContainer().closest('.ws-flat-leaflet') as any);
        if (root) root.__lmap = map;
        return () => { if (root && root.__lmap === map) root.__lmap = null; };
    }, [map]);
    return null;
}

/** Fly the Leaflet map to the active workspace selection · mirrors the 3D
 *  globe's auto-zoom behaviour so the two views feel like one product. */
function FlyOnSelection({ countries }: { countries: any[] }) {
    const map = useMap();
    const { selection } = useWorkspace();
    useEffect(() => {
        let target: [number, number] | null = null;
        let z = 4;
        if (selection?.type === 'satellite') { target = [selection.lat, selection.lng]; z = 3; }
        else if (selection?.type === 'countryCompanies') { target = [selection.lat, selection.lng]; z = 4; }
        else if (selection?.type === 'country' && countries.length) {
            const feat = countries.find(f => iso3of(f.properties) === selection.iso3);
            if (feat) {
                const c = geoCentroid(feat as any);
                if (isFinite(c[0]) && isFinite(c[1])) { target = [c[1], c[0]]; z = 4; }
            }
        }
        else if (selection?.type === 'countryCompare' && countries.length) {
            const lastIso = selection.iso3s[selection.iso3s.length - 1];
            const feat = countries.find(f => iso3of(f.properties) === lastIso);
            if (feat) {
                const c = geoCentroid(feat as any);
                if (isFinite(c[0]) && isFinite(c[1])) { target = [c[1], c[0]]; z = 4; }
            }
        }
        else if (selection?.type === 'groundStation') { target = [selection.lat, selection.lng]; z = 5; }
        if (target) map.flyTo(target, z, { duration: 0.9 });
    }, [selection, countries, map]);
    return null;
}

/** Force the world to always fill the viewport horizontally. Re-computes
 *  the smallest zoom level at which the canonical world's pixel width is
 *  greater than or equal to the map container's width, then pins the
 *  Leaflet instance's `minZoom` to that value. On resize (the user widens
 *  the browser, opens dev-tools, rotates a tablet), it recomputes so the
 *  world keeps filling the viewport edge-to-edge.
 *
 *  Web Mercator: world width in CSS pixels at zoom `z` is `256 * 2^z`. We
 *  want that >= viewport width, so `z = ceil(log2(viewportPx / 256))`. */
function FitWorldWidth() {
    const map = useMap();
    useEffect(() => {
        const apply = () => {
            const w = map.getSize().x;
            if (!w) return;
            const fitZoom = Math.max(0, Math.ceil(Math.log2(w / 256)));
            map.setMinZoom(fitZoom);
            if (map.getZoom() < fitZoom) {
                map.setZoom(fitZoom, { animate: false });
            }
        };
        apply();
        map.on('resize', apply);
        return () => { map.off('resize', apply); };
    }, [map]);
    return null;
}

/** Themed +/- / recentre buttons rendered outside the MapContainer so the
 *  Leaflet default controls stay disabled and we keep the workspace look. */
function FlatZoomButtons() {
    const wrapRef = useRef<HTMLDivElement>(null);
    const callMap = (fn: (m: any) => void) => {
        const root = wrapRef.current?.closest('.ws-flat-leaflet') as any;
        if (root?.__lmap) fn(root.__lmap);
    };
    return (
        <div className="ws-globe-ctrl" ref={wrapRef}>
            <button className="ws-gc-btn" onClick={() => callMap(m => m.zoomIn(1))}
                title="Zoom in" aria-label="Zoom in">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M12 5v14M5 12h14" />
                </svg>
            </button>
            <button className="ws-gc-btn" onClick={() => callMap(m => m.zoomOut(1))}
                title="Zoom out" aria-label="Zoom out">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M5 12h14" />
                </svg>
            </button>
            <span className="ws-gc-div" />
            <button className="ws-gc-btn"
                onClick={() => callMap(m => m.flyTo([20, 0], m.getMinZoom(), { duration: 0.6 }))}
                title="Recentre the map" aria-label="Recentre the map">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3.4" />
                    <path d="M12 2.6v3.4M12 18v3.4M2.6 12h3.4M18 12h3.4" />
                </svg>
            </button>
        </div>
    );
}
