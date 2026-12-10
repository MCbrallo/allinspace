'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
/* Named imports rather than `import * as THREE` so the bundler can
 * tree-shake every class we don't reach for · cuts the three.js
 * footprint in the workspace chunk by hundreds of KB. */
import {
    Texture,
    Group,
    BufferGeometry,
    Float32BufferAttribute,
    Line,
    LineBasicMaterial,
    Mesh,
    SphereGeometry,
    MeshBasicMaterial,
    ShaderMaterial,
    Vector2,
    Vector3,
    Raycaster,
    Sphere,
    FrontSide,
} from 'three';
import { subSolarPoint } from '@/lib/solarPosition';
import { geoCentroid, geoContains } from 'd3-geo';
import { useWorkspace } from './workspaceStore';
import { useMapPaintContext } from './useMapPaintContext';
/* Note · the previous direct imports of `getCategory`, `metricColor`,
 * `dossierFor`, `passesSieve` and `sieveIsConstrained` moved into
 * `overlays/registry.ts` along with the per overlay polygonCapColor
 * functions. WorkspaceGlobe no longer needs them at module scope. */
import { getAllSpaceProfiles } from '@/lib/spaceEnvironmentData';
import { twoline2satrec, propagate, gstime, eciToGeodetic, degreesLat, degreesLong } from 'satellite.js';
import { ORBIT_COLORS, orbitColor, generatePath, compressAlt, type OrbitType } from '@/lib/orbitalUtils';
import { useCountries, useSatellites, useSatByIso, useCompanyNodes, iso3of, nameOf } from './workspaceData';
import { useUpcomingLaunches, useSpaceNews } from './useBriefingData';
import { formatTMinus } from './BriefingTool';
import { clusterBriefingPins, pinMarkup, pinPopover, type BriefingPin } from './briefingPins';
/* `scoreJurisdictions` and `signatoriesFor` are consumed inside
 * `useMapPaintContext` · WorkspaceGlobe imports the resolved
 * values via the hook instead. */
import { resolvePolygonCap, type PaintContext } from './overlays/registry';
import { EO_OVERLAYS, resolveEoDate, gibsSnapshotUrl } from './eoCatalogue';
import EoLegend from './EoLegend';
import { FRESHNESS } from '@/lib/freshness';

// react-globe.gl touches `window`, so it must load client-side only.
const Globe = dynamic(() => import('react-globe.gl'), { ssr: false });

const RICH_ISO = new Set(getAllSpaceProfiles().map(p => p.identity.iso_alpha3));

/* ── TLE epoch age (Tracker field honesty) ──────────
   The /api/celestrak route exposes the catalogue's median epoch age in the
   x-tle-epoch-age-days header, but useSatellites (owned elsewhere) does not
   surface it. We recompute the median locally from the same TLE line-1
   epochs already parsed into the catalogue, using the exact convention the
   API uses (cols 19-32: 2-digit year + fractional day of year). This drives
   a single honest caption near the Tracker scrubber when the field is stale,
   and stays silent while fresh (freshness grammar · silence means fresh). */
function tleEpochMs(l1: string): number | null {
    if (!l1 || l1[0] !== '1' || l1.length < 32) return null;
    const yy = parseInt(l1.substring(18, 20), 10);
    const day = parseFloat(l1.substring(20, 32));
    if (!Number.isFinite(yy) || !Number.isFinite(day) || day <= 0) return null;
    const year = yy < 57 ? 2000 + yy : 1900 + yy;
    return Date.UTC(year, 0, 1) + (day - 1) * 86400e3;
}

/** Median epoch age in days across a catalogue's line-1 epochs · null when
 *  none parse. Mirrors medianEpochAgeDays in the celestrak route. */
function medianCatalogueEpochAgeDays(cat: { tle1: string }[]): number | null {
    const now = Date.now();
    const ages: number[] = [];
    for (const s of cat) {
        const ep = tleEpochMs(s.tle1);
        if (ep !== null) ages.push((now - ep) / 86400e3);
    }
    if (ages.length === 0) return null;
    ages.sort((a, b) => a - b);
    const mid = Math.floor(ages.length / 2);
    const med = ages.length % 2 ? ages[mid] : (ages[mid - 1] + ages[mid]) / 2;
    return Math.round(med);
}

/* ── Stable accessors hoisted to module scope ─────────────────────────────
   Each Globe `particle*`, `html*` and label callback used to be an inline
   arrow inside the component body, recreated on every render. react-globe.gl
   uses identity comparison to decide whether to re-process the dataset, so
   inline arrows force a re-process even when data has not changed. These
   pure accessors never close over state, so hoisting them outside the
   component is the correct memoisation. */
const particleLat = (d: any) => d.lat;
const particleLng = (d: any) => d.lng;
const particleAlt = (d: any) => d.alt;
const particleClr = (d: any) => d.color;
const particleSz  = (d: any) => d.size;
const particlesListAcc = (d: any) => d.particles;
/* Defensive · three-globe calls this from the per-frame animation tick, and
 * during a particle-set transition (e.g. when the selected satellite is added
 * to or removed from a group) it can momentarily pass an undefined datum. An
 * uncaught throw here is fatal: it kills the rAF render loop and freezes the
 * globe mid-interaction (the "se buggea" report). Never throw from an accessor. */
const particleLbl = (d: any) => {
    const s = d?.sat;
    if (!s) return '';
    return s.label || `${s.name} · ${s.orbitType}`;
};
const htmlAlt   = (d: any) =>
    d._kind === 'station' ? 0.012
    : d._kind === 'launch' ? 0.005
    : d._kind === 'news' ? 0.003
    : 0.06;
/* Default polygon side wall colour · the extruded "edge" between cap
 * and globe surface. Stable at module scope so react-globe.gl doesn't
 * re-bake side meshes on unrelated re-renders. The component below
 * overrides this with a selection-aware useCallback so the picked
 * country's edge reads as part of the violet outline. */
const polygonSideClrDefault = (f: any) =>
    RICH_ISO.has(iso3of(f.properties)) ? 'rgba(169,131,60,0.35)' : 'rgba(40,55,90,0.12)';

/* Ring colour accessor · returns a function that maps the propagation
 * factor `t` (0 at the pad, 1 at the outer edge) to an rgba string. The
 * ring's own colour comes from the datum so launches and country halos
 * read with different tints. */
const ringClr = (d: any) => {
    const [r, g, b] = d?.color ?? [216, 138, 46];
    return (t: number) => `rgba(${r},${g},${b},${1 - t})`;
};
const ringMax = (d: any) => d?.maxRadius ?? 5;
const ringSpeed = (d: any) => d?.speed ?? 1.6;
const ringRepeat = (d: any) => d?.repeat ?? 900;
const noop = () => {};

/**
 * The live 3D Earth. It renders whatever the active MODE asks for:
 *  · info       · classed country choropleth (deep-profile countries gold-framed)
 *  · satellites · live orbital objects, filtered by the chosen orbit class
 *  · companies  · one aggregated node per country
 *  · briefing   · neutral globe; launches pulse a ring on the pad
 */
export default function WorkspaceGlobe() {
    const wrapRef = useRef<HTMLDivElement>(null);
    const globeRef = useRef<any>(null);
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [hover, setHover] = useState<string | null>(null);
    const { selection, select, activeMetric, satCategory, weights, jurisdictionView, starfield, dayNight, spotlight, autoRotate, eo, eoDate, togglePickCountry, treatyMaskId, hoveredLaunch, setHoveredLaunch, hoveredNewsIso3, setHoveredNewsIso3, flyTarget, setFlyTarget, askHighlight, askHighlightNonce } = useWorkspace();
    /* Paint flags + selection projections + memoised jScores +
     * treatyStatus. Shared with WorkspaceFlatMap via
     * `useMapPaintContext` so both surfaces consume one source of
     * truth. */
    const {
        activeTool, activePaint,
        satellitesOn, companiesOn, eoOn,
        selectedIso, selectedIsos,
        jScores, treatyStatus,
    } = useMapPaintContext();

    const countries = useCountries();
    const { sats, catalogue } = useSatellites(satellitesOn);
    /* SATCAT by-owner counts · fetched once when satellites lights up,
     * feeds the Satellite density choropleth via PaintContext. */
    const { byIso: satByIso } = useSatByIso(satellitesOn);
    const { nodes: companyNodes } = useCompanyNodes(companiesOn, countries);
    /* Companies by host country · derived from companyNodes so the
     * choropleth and the marker layer share one source of truth. */
    const companiesByIso = useMemo(() => {
        const m = new Map<string, number>();
        for (const n of companyNodes) m.set(n.iso3, n.count);
        return m;
    }, [companyNodes]);

    /* Briefing launches + news · same shared-cache data the
     * BriefingTool reads. The hook calls are no-op when Briefing is
     * not active (limit 0 returns the cached payload but does not
     * re-fetch). */
    const briefingOn = activeTool === 'briefing';
    /* Pull the same 30-entry payload BriefingTool reads · the
     * useBriefingData cache dedupes so this is a free call. */
    const { launches: briefingLaunches } = useUpcomingLaunches(briefingOn ? 30 : 0);
    const { news: briefingNews } = useSpaceNews(briefingOn ? 30 : 0);

    // A soft circular sprite · tinted per orbit class, this turns the raw
    // point cloud into elegant glowing dots.
    const particleTex = useMemo(() => {
        if (typeof document === 'undefined') return undefined;
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const ctx = c.getContext('2d');
        if (!ctx) return undefined;
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.4, 'rgba(255,255,255,0.92)');
        g.addColorStop(0.72, 'rgba(255,255,255,0.28)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        const tex = new Texture(c);
        tex.needsUpdate = true;
        return tex;
    }, []);

    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return;
        const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // ── Day / night terminator overlay ──────────────────────────────────
    // A slightly oversized sphere wraps the globe. Its custom shader reads
    // the world-space normal of each fragment and compares it against the
    // direction of the Sun (computed from the current UTC). On the lit side
    // the shader discards (fully transparent); across the terminator it
    // smoothly fades in a soft violet-black to indicate night.
    //
    // The sun direction is recomputed every minute · the sub-solar point
    // drifts ~0.25° per minute, far below the resolution of the visual
    // effect, so refreshing more often would be wasted work.
    useEffect(() => {
        if (!dayNight) return;
        const globe = globeRef.current;
        if (!globe) return;
        // Globe ready might lag the toggle on the very first frame. Defer
        // a tick if the helpers are not ready yet.
        const start = () => {
            if (typeof globe.scene !== 'function' || typeof globe.getCoords !== 'function') {
                return null;
            }
            const scene = globe.scene();
            // The globe mesh in react-globe.gl has radius 100 in scene units.
            // Wrap it at 100.5 so the shader sits just above the surface and
            // beats any z-fighting against the country polygons.
            const geom = new SphereGeometry(100.5, 64, 32);
            const mat = new ShaderMaterial({
                uniforms: {
                    /* Updated each minute from `subSolarPoint(now)`. */
                    uSunDir: { value: new Vector3(0, 0, 1) },
                },
                vertexShader: `
                    varying vec3 vWorldNormal;
                    void main() {
                        // Surface normal in world space · same coord frame
                        // the sun direction is computed in.
                        vWorldNormal = normalize(mat3(modelMatrix) * normal);
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform vec3 uSunDir;
                    varying vec3 vWorldNormal;
                    void main() {
                        // Cosine of the angle between the surface normal and
                        // the sun. >0 means lit, <0 means in shadow. The
                        // smoothstep gives a soft ~14° terminator band ·
                        // wide enough to read as a gradient, tight enough
                        // that the line of night is clearly visible.
                        float d = dot(normalize(vWorldNormal), normalize(uSunDir));
                        float darken = smoothstep(0.12, -0.12, d);
                        if (darken < 0.01) discard;
                        // Near-black with a touch of cool blue · the bare
                        // 0.02-0.06 floor stops the night hemisphere from
                        // looking like an entirely opaque mask · features
                        // (continents, polygons, satellites) stay just
                        // legible under it. Max alpha 0.82 gives a deep
                        // shadow without going pitch-black.
                        gl_FragColor = vec4(0.01, 0.02, 0.06, darken * 0.82);
                    }
                `,
                transparent: true,
                depthWrite: false,
                side: FrontSide,
            });
            const mesh = new Mesh(geom, mat);
            mesh.renderOrder = 5; // paint after polygons, before particles
            scene.add(mesh);

            const updateSun = () => {
                const { lat, lng } = subSolarPoint();
                // `getCoords(lat, lng, 0)` returns a point on the globe's
                // surface in the same scene coords the shader normals use,
                // so its normalised direction IS the sun vector.
                const p = globe.getCoords(lat, lng, 0.001);
                const v = new Vector3(p.x, p.y, p.z).normalize();
                mat.uniforms.uSunDir.value.copy(v);
            };
            updateSun();
            const intervalId = window.setInterval(updateSun, 60_000);

            return () => {
                window.clearInterval(intervalId);
                scene.remove(mesh);
                geom.dispose();
                mat.dispose();
            };
        };

        let cleanup = start();
        // If start() bailed because the globe was not ready, retry once
        // after a frame · react-globe.gl initialises asynchronously.
        let raf: number | null = null;
        if (!cleanup) {
            raf = requestAnimationFrame(() => { cleanup = start(); });
        }
        return () => {
            if (raf != null) cancelAnimationFrame(raf);
            cleanup?.();
        };
    }, [dayNight]);

    // ── Live position of the selected satellite · re-propagated every 2 s
    //    from its TLE so the bright marker follows the orbit in real time
    //    instead of sticking where it was at click time. Without this the
    //    base catalogue (`sats`) is only propagated once on load, which
    //    leaves the selected dot stale and visibly off its drawn orbit.
    const [livePos, setLivePos] = useState<{ lat: number; lng: number; alt: number } | null>(null);
    useEffect(() => {
        if (selection?.type !== 'satellite' || !selection.tle1 || !selection.tle2) {
            setLivePos(null);
            return;
        }
        /* Propagate ONCE, at selection, to place the marker on its current
         * orbit. It used to re-propagate every 2 s, but that re-rendered the
         * whole globe and rebuilt the custom orbit layer on a timer · the
         * visible "se buggea" hitch the moment a satellite was selected. A
         * marker sitting on the drawn orbit is correct; it does not need to
         * chase real time, and the globe now stays perfectly still between
         * the user's own gestures. */
        const rec = twoline2satrec(selection.tle1, selection.tle2);
        const now = new Date();
        const pv = propagate(rec, now);
        const pos = pv && typeof pv.position === 'object' ? pv.position : null;
        if (!pos) { setLivePos(null); return; }
        const geo = eciToGeodetic(pos, gstime(now));
        setLivePos({
            lat: degreesLat(geo.latitude),
            lng: degreesLong(geo.longitude),
            alt: geo.height / 6371, // earth-radius units
        });
    }, [selection]);

    // ── Satellites: the propagated globe sample, grouped into one particle
    // set per orbit class so the whole field renders in a handful of draw
    // calls · smooth even with thousands of objects. The selected object is
    // always present (its own bright, larger set), even outside the sample.
    const satSets = useMemo(() => {
        if (!satellitesOn) return [];
        const list = sats
            /* Orbit-class filter only · the timeline scrubber was removed
             * (owner round-3), so the field always shows ALL years / all
             * sats with no launch-year gate. */
            .filter(s => !satCategory || s.orbitType === satCategory)
            .map(s => ({ lat: s.lat, lng: s.lng, alt: compressAlt(s.alt), sat: s }));
        if (selection?.type === 'satellite' && !list.some(o => o.sat.noradId === selection.noradId)) {
            list.push({
                lat: selection.lat, lng: selection.lng,
                alt: compressAlt(selection.altKm / 6371),
                sat: selection as any,
            });
        }
        const groups: Record<OrbitType, any[]> = { LEO: [], MEO: [], GEO: [], HEO: [] };
        for (const o of list) groups[o.sat.orbitType as OrbitType]?.push(o);

        const sets: { id: string; color: string; size: number; particles: any[] }[] =
            (Object.keys(groups) as OrbitType[])
                .filter(k => groups[k].length)
                .map(k => ({ id: k, color: ORBIT_COLORS[k], size: 0.42, particles: groups[k] }));

        // The bright "you are here" marker for the selected satellite is no
        // longer added to the particle field. It lives in the custom 3D layer
        // (see `selMarker` below), so the 2 s live re-propagation rebuilds one
        // small marker object instead of the WHOLE field. Rebuilding thousands
        // of particles every tick stalled the main thread and made the globe
        // feel frozen mid-drag (owner report · "se buggea y no puedo moverlo").
        // The field now keeps a stable reference between ticks.
        return sets;
    }, [sats, satCategory, satellitesOn, selection]);

    // ── Spotlight overlay · a highlight set drawn over the globe in any
    // mode (triggered from a country's satellite list). Markers are now
    // grouped by *colour* rather than orbit class, so the per-satellite
    // palette assigned in buildSatSpotlight (≤ 12 sats: one hue each) is
    // honoured rather than collapsed back into the orbit-class colour.
    const spotSets = useMemo(() => {
        if (!spotlight) return [];
        const out: { id: string; color: string; size: number; particles: any[] }[] = [];
        if (spotlight.sats.length) {
            const groups: Record<string, any[]> = {};
            for (const s of spotlight.sats) {
                const key = s.color || orbitColor(s.orbitType);
                (groups[key] ||= []).push({ lat: s.lat, lng: s.lng, alt: s.alt, sat: s });
            }
            // Two stacked sets per distinct colour · a soft halo in the
            // satellite's own hue and a bright white core. The orbit line
            // is in the same hue, so a same-colour marker would disappear
            // into it; the white core punches through and reads as "the
            // satellite is here right now".
            for (const k of Object.keys(groups)) {
                out.push({
                    id: 'SPOT-HALO-' + k,
                    color: k,
                    size: 1.8, particles: groups[k],
                });
                out.push({
                    id: 'SPOT-CORE-' + k,
                    color: '#FFFFFF',
                    size: 0.75, particles: groups[k],
                });
            }
        }
        // Ground stations render as HTML pins (see htmlElementsData below), not particles.
        return out;
    }, [spotlight]);

    /* Stable arrays for the Globe · concat once per memo cycle so the
       Globe sees the same reference unless its inputs really changed. */
    const particlesData = useMemo(
        () => [...satSets, ...spotSets],
        [satSets, spotSets],
    );

    /* Tracker field epoch-age caption · the
     * particle field propagates from TLEs that can be weeks old. When the
     * active catalogue's MEDIAN epoch age crosses the shared TLE threshold
     * we surface one honest caption near the scrubber; below the threshold
     * we stay silent (freshness grammar). Only computed when the Tracker
     * field is actually lit. */
    const tleEpochCaption = useMemo(() => {
        if (!satellitesOn || activeTool !== 'tracker' || catalogue.length === 0) return null;
        const ageDays = medianCatalogueEpochAgeDays(catalogue);
        if (ageDays === null) return null;
        if (ageDays * 86400e3 <= FRESHNESS.tle) return null;
        return `Orbital positions from TLEs · median epoch ${ageDays} ${ageDays === 1 ? 'day' : 'days'} old`;
    }, [satellitesOn, activeTool, catalogue]);

    // ── Orbit trace of the selected satellite · one full revolution.
    // It is rendered as a true 3D polyline (custom layer) rather than the
    // lat/lng path layer: a path layer interpolates between points along
    // the surface, which mangles an inclined orbit at the antimeridian and
    // over the poles. Connecting the real 3D points keeps it a clean loop.
    const orbitLine = useMemo(() => {
        if (!satellitesOn || selection?.type !== 'satellite') return null;
        try {
            const satrec = twoline2satrec(selection.tle1, selection.tle2);
            // ~260 samples over a touch more than one revolution.
            const stepMs = Math.max(4000, (selection.periodMin * 60000) / 250);
            const tint = orbitColor(selection.orbitType);
            const segs = generatePath(satrec, tint, 264, stepMs, false);
            const pts = segs
                .flatMap(s => s.path)
                .map(([la, ln, al]) => [la, ln, compressAlt(al)] as [number, number, number]);
            return pts.length > 2 ? { color: tint, pts } : null;
        } catch {
            return null;
        }
    }, [satellitesOn, selection]);

    // ── Live "you are here" marker for the selected satellite ───────────────
    // A single bright point that follows the live position (`livePos`,
    // re-propagated every 2 s). It rides the CUSTOM 3D layer rather than the
    // particle field, so the 2 s tick only rebuilds this one marker · the
    // heavy particle field stays referentially stable and the globe no longer
    // hitches / freezes while a satellite is selected.
    const selMarker = useMemo(() => {
        if (!satellitesOn || selection?.type !== 'satellite') return null;
        const lat = livePos ? livePos.lat : selection.lat;
        const lng = livePos ? livePos.lng : selection.lng;
        const alt = compressAlt(livePos ? livePos.alt : selection.altKm / 6371);
        if (!isFinite(lat) || !isFinite(lng)) return null;
        return { marker: true as const, lat, lng, alt, color: '#FFFFFF' };
    }, [satellitesOn, selection, livePos]);

    /* The custom-layer data for the orbit, the live marker and the spotlight
       orbits. Memoised so Globe sees a stable ref unless the underlying data
       changed · only `selMarker` churns on the 2 s tick, so the orbit line is
       reused (diffed by identity) rather than rebuilt. */
    const customLayerData = useMemo(
        () => [
            ...(orbitLine ? [orbitLine] : []),
            ...(selMarker ? [selMarker] : []),
            ...(spotlight?.orbits ?? []),
        ],
        [orbitLine, selMarker, spotlight],
    );

    const cityBadges = companiesOn ? companyNodes : [];
    /* HTML overlay data · company nodes (Companies paint),
     * spotlight station pins (per-country sat browser) and Briefing
     * launch spots. Briefing only adds entries when the tool is
     * active AND the launch carries usable coordinates. */
    const htmlData = useMemo(() => {
        const out: any[] = cityBadges.map(c => ({ ...c, _kind: 'company' }));
        if (spotlight?.stations.length) {
            for (const st of spotlight.stations) {
                out.push({
                    _kind: 'station',
                    name: st.name,
                    operator: st.operator,
                    lat: st.lat,
                    lng: st.lng,
                    /* `kindHint` carries the launch/station distinction so
                     * the renderer can colour gold (launch) vs violet
                     * (station). Defaults to station for backwards-compat
                     * with consumers that didn't set it. */
                    kindHint: st.kindHint ?? 'station',
                });
            }
        }
        if (briefingOn) {
            /* The clustering lives in `briefingPins`, shared with the flat
             * map · pads collapse by rounded coordinates, headlines by the
             * country their anchor resolves to. It used to be written out
             * here, which is precisely why the 2D map had none of it. */
            for (const pin of clusterBriefingPins(briefingLaunches, briefingNews)) {
                out.push({ ...pin, _kind: pin.kind, _pin: pin });
            }
        }
        return out;
    }, [cityBadges, spotlight, briefingOn, briefingLaunches, briefingNews]);

    /* Ring overlays · country selection halos (violet) for the active
     * country dossier and the compare set. All flow through the same
     * `ringsData` prop. Per ring colour, radius, speed and repeat
     * period are independent so the pulses read as distinct beats. */
    const launchRings = useMemo(() => {
        const out: Array<{
            lat: number; lng: number;
            color: [number, number, number]; // r, g, b · alpha is animated
            maxRadius: number; speed: number; repeat: number;
        }> = [];
        /* Country selection halo · a soft violet ring centred on the
         * polygon centroid that pulses gently. Unmistakable visual
         * cue that says "this is the country in the panel" without
         * needing the user to check the right side. Works in every
         * mode because rings sit above polygons in the render order. */
        if (selection?.type === 'country' && countries.length) {
            const feat = countries.find(f => iso3of(f.properties) === selection.iso3);
            if (feat) {
                const c = geoCentroid(feat as any);
                if (c && isFinite(c[0]) && isFinite(c[1])) {
                    out.push({
                        lat: c[1], lng: c[0],
                        color: [124, 92, 230], // brand violet (matches polygon stroke)
                        maxRadius: 4, speed: 0.9, repeat: 1600,
                    });
                }
            }
        }
        /* Compare set · a lighter violet ring on every additional
         * picked country so multi country comparisons read at a
         * glance which entries are pinned. */
        if (selection?.type === 'countryCompare' && countries.length) {
            for (const iso of selection.iso3s) {
                const feat = countries.find(f => iso3of(f.properties) === iso);
                if (!feat) continue;
                const c = geoCentroid(feat as any);
                if (!c || !isFinite(c[0]) || !isFinite(c[1])) continue;
                out.push({
                    lat: c[1], lng: c[0],
                    color: [157, 127, 255], // softer violet for the compare set
                    maxRadius: 3, speed: 0.7, repeat: 2000,
                });
            }
        }
        return out;
    }, [selection, countries]);

    /* ── Stop drawing a globe nobody can see ────────────────────────────
     * The renderer runs a frame loop for as long as it is mounted, whether
     * or not anything has changed and whether or not the result reaches a
     * screen. Two cases where it reaches nobody:
     *
     *   · the page is in a background tab, and
     *   · a bottom sheet is open at full height, which on a phone is an
     *     opaque surface covering every pixel of the map.
     *
     * The second is the expensive one. A phone rendering a textured sphere,
     * an atmosphere and a few thousand orbital particles underneath a
     * dossier you are reading is spending its battery on a picture that
     * does not exist. The condition is read from the DOM with the same
     * selector the stylesheet uses to hide the map's own controls, so the
     * two can never disagree about whether the map is visible.
     *
     * Failure mode is deliberately the safe one: anything unexpected
     * resumes. The observer is broad (any attribute or subtree change) and
     * cheap, because the check is one `matches` call. */
    useEffect(() => {
        const COVERED = ':has(.ws-fw[data-sheet="full"], .ws-panel-shell[data-sheet="full"], .ev-modal-layer)';
        let paused = false;
        const sync = (): void => {
            const g = globeRef.current;
            if (!g || typeof g.pauseAnimation !== 'function') return;
            let hidden = document.visibilityState === 'hidden';
            if (!hidden) {
                try { hidden = document.documentElement.matches(COVERED); }
                catch { hidden = false; /* no :has support · keep drawing */ }
            }
            if (hidden === paused) return;
            paused = hidden;
            if (hidden) g.pauseAnimation(); else g.resumeAnimation();
        };
        const obs = new MutationObserver(sync);
        obs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-sheet', 'class'] });
        document.addEventListener('visibilitychange', sync);
        sync();
        return () => {
            obs.disconnect();
            document.removeEventListener('visibilitychange', sync);
            /* Never leave a frozen globe behind. */
            const g = globeRef.current;
            if (paused && g && typeof g.resumeAnimation === 'function') g.resumeAnimation();
        };
    }, []);

    // ── Fly the camera to the current selection ─────────────────────────────
    useEffect(() => {
        const g = globeRef.current;
        if (!g) return;
        let target: { lat: number; lng: number; altitude: number } | null = null;
        if (selection?.type === 'satellite') {
            // Pull the camera back enough to frame the whole (compressed) orbit.
            target = { lat: selection.lat, lng: selection.lng, altitude: 1.9 + compressAlt(selection.altKm / 6371) * 0.62 };
        }
        else if (selection?.type === 'countryCompanies') target = { lat: selection.lat, lng: selection.lng, altitude: 1.7 };
        else if (selection?.type === 'country' && countries.length) {
            const feat = countries.find(f => iso3of(f.properties) === selection.iso3);
            if (feat) {
                const c = geoCentroid(feat as any);
                if (c && isFinite(c[0]) && isFinite(c[1])) target = { lat: c[1], lng: c[0], altitude: 1.85 };
            }
        }
        else if (selection?.type === 'countryCompare' && countries.length) {
            /* Fly to the centroid of the most recent pick · gives the user
             * positive feedback that their click landed. Stay a little
             * further out so neighbouring picked countries stay in frame. */
            const lastIso = selection.iso3s[selection.iso3s.length - 1];
            const feat = countries.find(f => iso3of(f.properties) === lastIso);
            if (feat) {
                const c = geoCentroid(feat as any);
                if (c && isFinite(c[0]) && isFinite(c[1])) target = { lat: c[1], lng: c[0], altitude: 2.05 };
            }
        }
        if (target) {
            g.controls().autoRotate = false;
            g.pointOfView(target, 1100);
        } else {
            // Restore the user's saved preference rather than forcing on.
            g.controls().autoRotate = autoRotate;
        }
    }, [selection, countries]);

    // ── Frame the Ask-search highlight ──────────────────────────────────────
    // When the natural-language search lights a set of countries, fly to frame
    // them: average their centroids and pull the camera back by how far the set
    // spreads, so a regional answer zooms in and a worldwide one stays global.
    // (The countries themselves are brightened via selectedIsos in the paint
    // context.) Re-runs on the nonce so asking the same set twice still flies.
    useEffect(() => {
        const g = globeRef.current;
        if (!g || !askHighlight.length || !countries.length) return;
        const set = new Set(askHighlight);
        const cents: [number, number][] = [];
        for (const f of countries) {
            if (!set.has(iso3of(f.properties))) continue;
            const c = geoCentroid(f as any);
            if (c && isFinite(c[0]) && isFinite(c[1])) cents.push([c[0], c[1]]);
        }
        if (!cents.length) return;
        const avLng = cents.reduce((s, c) => s + c[0], 0) / cents.length;
        const avLat = cents.reduce((s, c) => s + c[1], 0) / cents.length;
        // Angular spread (deg) → altitude. One country reads close; a spread
        // across continents pulls back to a near-global view.
        let spread = 0;
        for (const c of cents) {
            const d = Math.hypot(c[0] - avLng, c[1] - avLat);
            if (d > spread) spread = d;
        }
        const altitude = spread > 80 ? 2.85 : spread > 45 ? 2.4 : spread > 18 ? 2.0 : 1.7;
        g.controls().autoRotate = false;
        g.pointOfView({ lat: avLat, lng: avLng, altitude }, 1100);
    }, [askHighlightNonce, askHighlight, countries]);

    // ── Fade markers toward the globe's limb ────────────────────────────────
    // react-globe.gl repositions HTML markers each frame but never fades them,
    // so crowded edges look like a pile-up AND pins on the back hemisphere
    // bleed through the sphere causing visible glitches. We run our own loop:
    // a marker's opacity follows the angle between its surface normal and the
    // camera · full when it faces us, transparent as it rounds the rim and
    // fully hidden once it's behind the globe.
    //
    // The selector covers ALL pin classes so ground stations, launch spots
    // and news pins behave consistently with the company nodes. Earlier the
    // fade only applied to `.ws-node`, leaving `.ws-stn` / `.ws-launch-spot`
    // / `.ws-news-pin` visible through the back of the globe (the "border
    // glitch").
    //
    // Performance · cache the live NodeList via a MutationObserver (only
    // requeries when nodes are added/removed) and pre-compute the 951
    // possible opacity strings ('0.000'…'0.950') so the inner loop just
    // indexes into a flat array. Drops ~3 000 DOM lookups and ~3 000 string
    // allocs per second on a typical view.
    useEffect(() => {
        let raf = 0;
        let nodes: HTMLElement[] = [];
        const wrap = wrapRef.current;
        if (!wrap) return;
        // Pre-built opacity string cache (0.000 … 0.950). At index = round(o*1000)
        // we get the matching string without a per-frame allocation.
        const OPACITY_CACHE: string[] = new Array(951);
        for (let i = 0; i < 951; i++) OPACITY_CACHE[i] = (i / 1000).toFixed(3);

        const SELECTOR = '.ws-node, .ws-stn, .ws-launch-spot, .ws-news-pin';
        const refresh = () => {
            nodes = Array.from(wrap.querySelectorAll<HTMLElement>(SELECTOR));
        };
        refresh();
        const obs = new MutationObserver(refresh);
        obs.observe(wrap, { childList: true, subtree: true });

        const tick = () => {
            const g = globeRef.current;
            if (g && nodes.length && typeof g.getCoords === 'function') {
                const cam = g.camera();
                const cl = Math.hypot(cam.position.x, cam.position.y, cam.position.z) || 1;
                for (let i = 0; i < nodes.length; i++) {
                    const node = nodes[i];
                    const lat = parseFloat(node.dataset.lat || '');
                    const lng = parseFloat(node.dataset.lng || '');
                    if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
                    const c = g.getCoords(lat, lng, 0.06);
                    const dl = Math.hypot(c.x, c.y, c.z) || 1;
                    const facing = (c.x * cam.position.x + c.y * cam.position.y + c.z * cam.position.z) / (dl * cl);
                    // Fade harder toward the limb so crowded edges read as a
                    // soft wash instead of an opaque pile-up.
                    const o = Math.max(0, Math.min(0.95, (facing - 0.34) / 0.46));
                    node.style.opacity = OPACITY_CACHE[Math.round(o * 1000)] ?? '0';
                    node.style.pointerEvents = o < 0.2 ? 'none' : 'auto';
                }
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(raf);
            obs.disconnect();
        };
    }, []);

    const handleReady = () => {
        const g = globeRef.current;
        if (!g) return;
        const controls = g.controls();
        // Initial rotation respects the user's saved preferences; the effect
        // below keeps the two in sync as the toggles change.
        controls.autoRotate = autoRotate;
        controls.autoRotateSpeed = 0.3;
        controls.enableZoom = true;
        // Wider zoom envelope: tight low-Earth-orbit feel at the close end,
        // pulled back enough to see the full GEO ring at the far end.
        controls.minDistance = 105;
        controls.maxDistance = 1400;
        controls.enablePan = false;
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        g.pointOfView({ lat: 18, lng: 8, altitude: 2.55 }, 0);
    };

    // Keep the OrbitControls rotation flag in lockstep with the store. The
    // user can pause Earth at any time from the settings dropdown.
    useEffect(() => {
        const g = globeRef.current;
        if (!g || typeof g.controls !== 'function') return;
        g.controls().autoRotate = autoRotate;
    }, [autoRotate]);

    // ── Glass map controls · zoom and recentre ──────────────────────────────
    const zoomBy = (factor: number) => {
        const g = globeRef.current;
        if (!g) return;
        const pov = g.pointOfView();
        // Same envelope as the OrbitControls min/max distance, in altitude
        // multiples of the Earth radius (≈100 = 1 R⊕ above the surface).
        const alt = Math.max(0.25, Math.min(6, pov.altitude * factor));
        g.pointOfView({ ...pov, altitude: alt }, 420);
    };
    const recenter = () => {
        const g = globeRef.current;
        if (!g) return;
        select(null);
        // Honour the saved rotation preference on recentre.
        g.controls().autoRotate = autoRotate;
        g.pointOfView({ lat: 18, lng: 8, altitude: 2.55 }, 900);
    };

    // Polygons render in info (choropleth), briefing (neutral) and policy
    // (regulatory maturity) modes. Satellites / companies / EO take over the
    // globe · no polygon layer at all. Memoised so the array identity is
    // stable when its inputs are stable · the custom hit-test useEffect
    // below depends on `polygons` and would otherwise re-bind listeners
    // every render.
    /* Polygons render whenever any paint overlay is active that
     * touches the polygonCap slot. EO is the only paint that does
     * not (texture swap, no caps). Atlas tool also renders polygons
     * for selection / hover affordance even when activePaint is
     * null. */
    const polygonsOn = (activePaint !== null && activePaint !== 'eo') || activeTool === 'atlas';
    const polygons = useMemo(
        () => (polygonsOn ? countries : []),
        [polygonsOn, countries],
    );

    // ── Earth Observation: swap the base globe texture for a single NASA GIBS
    // equirectangular snapshot of the chosen layer at the chosen date. The
    // overlay's processing-latency offset and 8-day snapping are resolved here
    // so the URL always points at a real archive image.
    const eoGlobeUrl = useMemo(() => {
        if (!eoOn || !eo) return null;
        const entry = EO_OVERLAYS[eo.overlayId];
        if (!entry) return null;
        const date = resolveEoDate(entry.overlay, eoDate);
        return gibsSnapshotUrl(entry.overlay, date, 2048);
    }, [eoOn, eo, eoDate]);

    /* jScores and treatyStatus come from `useMapPaintContext` at
     * the top of the component · shared with the flat map. */

    /* Paint context · everything every active overlay needs to compute
     * its contribution. Built once per paint cycle (when one of the
     * inputs changes) and reused across all 218 polygon callbacks. */
    const paintCtx: PaintContext = useMemo(() => ({
        hover,
        selectedIso,
        selectedIsos,
        activeMetric,
        weights,
        jurisdictionView,
        jScores,
        activePaint,
        satByIso,
        treatyMaskId,
        treatyStatus,
        companiesByIso,
    }), [hover, selectedIso, selectedIsos, activeMetric, weights, jurisdictionView, jScores, activePaint, satByIso, treatyMaskId, treatyStatus, companiesByIso]);

    /* ── Stable Globe callbacks ──────────────────────────────────────────
       These wrap state that DOES change · hover, selection, filters,
       overlays · so they cannot live at module scope, but they need stable
       refs so the Globe only re-processes its polygon / particle data when
       the inputs they depend on actually change. */
    const polygonCapColor = useCallback((f: any) => {
        const iso = iso3of(f.properties);
        /* Selected country gets a violet tint regardless of which
         * overlays are active · pairs with the centroid halo ring for
         * an unmistakable "this is what is in the panel" reading.
         * Sits above any overlay in the paint stack. */
        if (iso === selectedIso) {
            return 'rgba(124,92,230,0.62)';
        }
        /* Delegate to the registry · iterates active overlays in
         * zOrder descending and returns the first non null cap. Falls
         * through to the baseline faint tint when no overlay paints. */
        return resolvePolygonCap(iso, paintCtx);
    }, [paintCtx, selectedIso]);

    const polygonStrokeColor = useCallback((f: any) => {
        const iso = iso3of(f.properties);
        // Active country: bright brand violet stroke around its polygon.
        // Compare-set picks: lighter violet so they read as secondary.
        if (iso === selectedIso) return '#7C5CE6';
        if (selectedIsos.has(iso)) return '#9D7FFF';
        if (RICH_ISO.has(iso)) return '#D6AC4E';
        return 'rgba(30,45,78,0.4)';
    }, [selectedIso, selectedIsos]);

    /* Uniform polygon altitude · every country sits at the same height
     * above the globe surface. Kept at 0.012 (the original default) so
     * polygons read as raised pads rather than projected onto the
     * sphere · the slight altitude reads as "above the texture" rather
     * than "embedded in it". */
    const polygonAlt = useCallback(() => 0.012, []);

    /* Side wall colour · falls back to the static module-level palette
     * since we no longer elevate selected polygons (so the side wall is
     * effectively invisible anyway). */
    const polygonSideClr = useCallback((f: any) => polygonSideClrDefault(f), []);

    /* Hover for the country choropleth is driven by our custom hit
     * detector below (raycast against globe sphere + d3-geo
     * geoContains), not by three-globe's onPolygonHover · its polygon
     * raycaster has a position bug that mis-targets neighbouring
     * countries on smaller / coastal nations. Same approach for click. */
    const onParticleClick = useCallback((d: any) => {
        if (!d?.sat?.tle1) return; // spotlight markers carry no TLE · also guards an undefined datum
        select({
            type: 'satellite', name: d.sat.name, noradId: d.sat.noradId,
            orbitType: d.sat.orbitType, altKm: d.sat.altKm, velocity: d.sat.velocity,
            periodMin: d.sat.periodMin, inclination: d.sat.inclination,
            lat: d.sat.lat, lng: d.sat.lng, tle1: d.sat.tle1, tle2: d.sat.tle2,
        });
    }, [select]);

    const { briefingPopover, setBriefingPopover } = useWorkspace();

    /* Bidirectional hover · the store carries `hoveredLaunch`
     * (mission name) and `hoveredNewsIso3` (cluster key). Mirror
     * them onto the matching DOM pin via a `data-hovered` attribute
     * so CSS can glow it. We toggle the attribute manually rather
     * than re-rendering the html layer · much cheaper, and the
     * elements survive the data-binding identity check. */
    useEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap) return;
        wrap.querySelectorAll<HTMLElement>('.ws-launch-spot[data-hovered]')
            .forEach(el => { delete el.dataset.hovered; });
        if (hoveredLaunch) {
            const sel = `.ws-launch-spot[data-hover-key="${cssEscape(hoveredLaunch)}"]`;
            const el = wrap.querySelector<HTMLElement>(sel);
            if (el) el.dataset.hovered = 'true';
        }
    }, [hoveredLaunch]);

    useEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap) return;
        wrap.querySelectorAll<HTMLElement>('.ws-news-pin[data-hovered]')
            .forEach(el => { delete el.dataset.hovered; });
        if (hoveredNewsIso3) {
            const sel = `.ws-news-pin[data-hover-key="${cssEscape(hoveredNewsIso3)}"]`;
            const el = wrap.querySelector<HTMLElement>(sel);
            if (el) el.dataset.hovered = 'true';
        }
    }, [hoveredNewsIso3]);
    /* Fly the camera to a launch / news pin whenever the user
     * opens its popover · gives positive feedback that the click
     * registered AND brings the spot into frame. Also stops the
     * globe's auto-rotate · without that, the pin drifts out from
     * under the popover within seconds and the connection reads as
     * broken. */
    useEffect(() => {
        const g = globeRef.current;
        if (!g || !briefingPopover) return;
        let lat: number | null = null;
        let lng: number | null = null;
        /* `launch-cluster` lives outside the store union (owned
         * elsewhere) so read coordinates structurally · every spatial
         * popover kind carries optional lat/lng. */
        const bp = briefingPopover as { kind: string; lat?: number; lng?: number };
        if (bp.kind === 'launch' || bp.kind === 'news' || bp.kind === 'launch-cluster' || bp.kind === 'news-cluster') {
            lat = bp.lat ?? null;
            lng = bp.lng ?? null;
        }
        /* No coordinates → no fly. Common when Launch Library 2
         * does not ship a pad lat/lng for a small upstart launch. */
        if (lat == null || lng == null) return;
        g.controls().autoRotate = false;
        g.pointOfView({ lat, lng, altitude: 1.7 }, 900);
    }, [briefingPopover]);

    /* Generic flyTo relay · the InfraExplorerWindow (and any future
     * caller) sets `flyTarget` in the store; we consume it here once
     * by panning the camera and clearing the target so subsequent
     * identical clicks re-fire. */
    useEffect(() => {
        const g = globeRef.current;
        if (!g || !flyTarget) return;
        g.controls().autoRotate = false;
        g.pointOfView({
            lat: flyTarget.lat,
            lng: flyTarget.lng,
            altitude: flyTarget.altitude ?? 1.2,
        }, flyTarget.duration ?? 900);
        // One-shot · clear after dispatch so the next click on the
        // same row still triggers a fresh fly.
        setFlyTarget(null);
    }, [flyTarget, setFlyTarget]);

    const htmlElement = useCallback((d: any) => {
        if (d._kind === 'station') return makeStationPin(d, select);
        /* setBriefingPopover is typed to the store union; the launch
         * cluster dispatches an extra `launch-cluster` kind the store
         * does not know about (it owns that type), so widen at the
         * boundary. The renderer narrows it back in BriefingPopover. */
        if (d._kind === 'launch')  return makeBriefingPin(d._pin, setBriefingPopover as unknown as (p: unknown) => void, setHoveredLaunch);
        if (d._kind === 'news')    return makeBriefingPin(d._pin, setBriefingPopover as unknown as (p: unknown) => void, setHoveredNewsIso3);
        return makeCompanyNode(d, select);
    }, [select, setBriefingPopover, setHoveredLaunch, setHoveredNewsIso3]);

    const customThreeObject = useCallback((d: any) => buildOrbitObject(d, globeRef.current), []);

    /* ── Country hit-test · custom raycaster + d3-geo point-in-polygon ────
     *
     * Why we don't use three-globe's onPolygonClick / onPolygonHover:
     * its polygon raycaster mis-targets neighbouring countries on small
     * coastal nations (clicking Madagascar lands on Mozambique, etc.).
     * Seven prior attempts to fix the offset inside the polygon layer
     * failed (see memory note `click-offset-3d-info`).
     *
     * What works · the GLOBE sphere itself raycasts correctly (the
     * Companies mode, which uses lat/lng html markers on the same
     * sphere, has never had this bug). So we:
     *  1. raycast the cursor against an invisible sphere of radius 100
     *     (three-globe's GLOBE_RADIUS) to get the cursor's true
     *     geographic (lat, lng) on the globe surface.
     *  2. point-in-polygon test that (lat, lng) against the GeoJSON
     *     features with d3-geo's `geoContains`.
     *  3. trigger hover / click using the country we found.
     *
     * Both visual choropleth highlighting (driven by the `hover` state)
     * and selection (driven by `select()`) flow through this single
     * detector, so what you see lit up is always what you'd click.
     *
     * The effect installs raw mousemove + click listeners on the
     * wrapper div. mousemove is throttled to a single rAF per frame.
     * It auto-disables when the active mode has no polygon layer
     * (satellites / companies / eo) so we don't pay the cost. */
    useEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap) return;
        if (polygons.length === 0) return;

        let rafPending = false;
        let lastMx = 0, lastMy = 0;
        let lastHoverIso: string | null = null;
        let downX = 0, downY = 0;

        const raycastLatLng = (mx: number, my: number): { lat: number; lng: number } | null => {
            const g = globeRef.current;
            if (!g || typeof g.camera !== 'function') return null;
            const canvas = wrap.querySelector('canvas') as HTMLCanvasElement | null;
            if (!canvas) return null;
            const r = canvas.getBoundingClientRect();
            const ndcX = ((mx - r.left) / r.width) * 2 - 1;
            const ndcY = -((my - r.top) / r.height) * 2 + 1;
            if (ndcX < -1 || ndcX > 1 || ndcY < -1 || ndcY > 1) return null;
            const raycaster = new Raycaster();
            raycaster.setFromCamera(new Vector2(ndcX, ndcY), g.camera());
            const sphere = new Sphere(new Vector3(0, 0, 0), 100);
            const hit = new Vector3();
            if (!raycaster.ray.intersectSphere(sphere, hit)) return null;
            // Inverse polar2Cartesian (three-globe convention).
            const phi = Math.acos(hit.y / 100);
            const theta = Math.atan2(hit.z, hit.x);
            const lat = 90 - (phi * 180) / Math.PI;
            let lng = 90 - (theta * 180) / Math.PI;
            if (lng > 180) lng -= 360;
            if (lng < -180) lng += 360;
            return { lat, lng };
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const findCountry = (lat: number, lng: number): any | null => {
            const pt: [number, number] = [lng, lat]; // d3-geo expects [lng, lat]
            for (const f of polygons) {
                try {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    if (geoContains(f as any, pt)) return f;
                } catch { /* skip malformed features */ }
            }
            return null;
        };

        const onMouseMove = (e: MouseEvent) => {
            lastMx = e.clientX;
            lastMy = e.clientY;
            if (rafPending) return;
            rafPending = true;
            requestAnimationFrame(() => {
                rafPending = false;
                const ll = raycastLatLng(lastMx, lastMy);
                const f = ll ? findCountry(ll.lat, ll.lng) : null;
                const iso = f ? iso3of(f.properties) : null;
                if (iso !== lastHoverIso) {
                    lastHoverIso = iso;
                    setHover(iso);
                }
            });
        };

        const onMouseDown = (e: MouseEvent) => {
            downX = e.clientX;
            downY = e.clientY;
        };

        const onClick = (e: MouseEvent) => {
            // Skip clicks that were actually drags (globe rotation gesture).
            const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
            if (moved > 4) return;
            const ll = raycastLatLng(e.clientX, e.clientY);
            if (!ll) return;
            const f = findCountry(ll.lat, ll.lng);
            if (!f) return;
            const iso = iso3of(f.properties);
            if (!iso) return;
            const name = nameOf(f.properties) || iso;
            const additive = e.metaKey || e.ctrlKey || e.shiftKey;
            if (additive) togglePickCountry({ iso3: iso, name });
            else select({ type: 'country', iso3: iso, name });
        };

        /* Touch · the desktop hit-test is mouse-only, so on a phone tapping a
         * country did nothing (only OrbitControls saw the touch, for rotate /
         * pinch). Mirror the click logic on touchend: a single-finger tap that
         * barely moved selects the country; a drag (rotate) or multi-touch
         * (pinch zoom) is left to the controls. A looser 8px threshold suits a
         * fingertip. No additive pick on touch (no modifier keys). */
        const onTouchStart = (e: TouchEvent) => {
            if (e.touches.length !== 1) return;
            downX = e.touches[0].clientX;
            downY = e.touches[0].clientY;
        };
        const onTouchEnd = (e: TouchEvent) => {
            if (e.changedTouches.length !== 1) return;
            const t = e.changedTouches[0];
            if (Math.hypot(t.clientX - downX, t.clientY - downY) > 8) return;
            const ll = raycastLatLng(t.clientX, t.clientY);
            if (!ll) return;
            const f = findCountry(ll.lat, ll.lng);
            if (!f) return;
            const iso = iso3of(f.properties);
            if (!iso) return;
            select({ type: 'country', iso3: iso, name: nameOf(f.properties) || iso });
        };

        wrap.addEventListener('mousemove', onMouseMove);
        wrap.addEventListener('mousedown', onMouseDown);
        wrap.addEventListener('click', onClick);
        // Capture phase · OrbitControls handles touch on the canvas (and
        // preventDefaults it, which is why the synthesised click never fires
        // on a phone). Listening in the capture phase guarantees the tap
        // reaches this hit-test before the controls can swallow it.
        wrap.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
        wrap.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
        return () => {
            wrap.removeEventListener('mousemove', onMouseMove);
            wrap.removeEventListener('mousedown', onMouseDown);
            wrap.removeEventListener('click', onClick);
            wrap.removeEventListener('touchstart', onTouchStart, { capture: true });
            wrap.removeEventListener('touchend', onTouchEnd, { capture: true });
            // Clear any lingering hover when the effect tears down so a
            // mode swap doesn't leave a stale country highlighted.
            setHover(null);
        };
    }, [polygons, select, togglePickCountry]);

    return (
        <div
            ref={wrapRef}
            className="ws-globe"
            role="region"
            aria-label="Interactive 3D globe of Earth. Each country's full dossier is also available as a text page; use the country list or search to open one."
        >
            {size.w > 0 && (
                <Globe
                    ref={globeRef}
                    width={size.w}
                    height={size.h}
                    backgroundColor="rgba(0,0,0,0)"
                    backgroundImageUrl={starfield ? '/textures/night-sky.png' : undefined}
                    globeImageUrl={eoGlobeUrl ?? '/textures/earth-blue-marble.jpg'}
                    bumpImageUrl={eoGlobeUrl ? undefined : '/textures/earth-topology.png'}
                    showAtmosphere
                    atmosphereColor="#B7C0FF"
                    atmosphereAltitude={0.24}
                    polygonsData={polygons}
                    polygonCapColor={polygonCapColor}
                    polygonSideColor={polygonSideClr}
                    polygonStrokeColor={polygonStrokeColor}
                    polygonAltitude={polygonAlt}
                    polygonsTransitionDuration={0}
                    particlesData={particlesData}
                    particlesList={particlesListAcc}
                    particleLat={particleLat}
                    particleLng={particleLng}
                    particleAltitude={particleAlt}
                    particlesColor={particleClr}
                    particlesSize={particleSz}
                    particlesSizeAttenuation
                    particlesTexture={particleTex}
                    particleLabel={particleLbl}
                    onParticleClick={onParticleClick}
                    htmlElementsData={htmlData}
                    htmlLat="lat"
                    htmlLng="lng"
                    htmlAltitude={htmlAlt}
                    htmlElement={htmlElement}
                    ringsData={launchRings}
                    ringColor={ringClr}
                    ringMaxRadius={ringMax}
                    ringPropagationSpeed={ringSpeed}
                    ringRepeatPeriod={ringRepeat}
                    customLayerData={customLayerData}
                    customThreeObject={customThreeObject}
                    customThreeObjectUpdate={noop}
                    onGlobeReady={handleReady}
                />
            )}

            {/* The spotlight clear-chip is rendered from page.tsx into the
                `.ws-canvas` stack (a sibling ABOVE the topbar), NOT here.
                Living inside `.ws-globe` (z-index:1) trapped it in the
                globe's stacking context, where the topbar (z-index:20)
                painted over it whenever it sat in the y0-56 band. See
                SpotlightChip in page.tsx. */}

            {/* EO legend · wide horizontal status bar pinned to the foot of
                the canvas. Same component is rendered by WorkspaceFlatMap
                so the 2D and 3D views share their EO chrome. */}
            <EoLegend />

            {/* Tracker field epoch-age caption · honest staleness signal
                pinned just above the scrubber. Rendered only when the
                catalogue's median TLE epoch crosses the freshness
                threshold (silence means fresh). */}
            {tleEpochCaption && (
                <p className="ws-tle-age-cap" role="status">{tleEpochCaption}</p>
            )}

            <div className="ws-globe-ctrl">
                <button className="ws-gc-btn" onClick={() => zoomBy(0.72)} title="Zoom in" aria-label="Zoom in">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M12 5v14M5 12h14" />
                    </svg>
                </button>
                <button className="ws-gc-btn" onClick={() => zoomBy(1.38)} title="Zoom out" aria-label="Zoom out">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M5 12h14" />
                    </svg>
                </button>
                <span className="ws-gc-div" />
                <button className="ws-gc-btn" onClick={recenter} title="Recentre the globe" aria-label="Recentre the globe">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="3.4" />
                        <path d="M12 2.6v3.4M12 18v3.4M2.6 12h3.4M18 12h3.4" />
                    </svg>
                </button>
            </div>
        </div>
    );
}

/**
 * Builds the selected satellite's orbit as a real 3D polyline. Each sample
 * is placed at its true scene position, so consecutive points are joined by
 * straight 3D segments · the loop stays clean however inclined the orbit is.
 */
function buildOrbitObject(d: any, globe: any): any {
    const group = new Group();
    if (!d || !globe || typeof globe.getCoords !== 'function') return group;
    // The live "you are here" marker · a bright core plus a soft halo, placed
    // at the satellite's current scene position. A real mesh (not a particle)
    // so the globe sphere occludes it cleanly when the satellite rounds the
    // far limb, and it updates cheaply every 2 s without touching the field.
    if (d.marker) {
        const c = globe.getCoords(d.lat, d.lng, d.alt);
        if (!c || !isFinite(c.x)) return group;
        const core = new Mesh(
            new SphereGeometry(1.3, 18, 18),
            new MeshBasicMaterial({ color: d.color || '#FFFFFF' }),
        );
        core.position.set(c.x, c.y, c.z);
        const halo = new Mesh(
            new SphereGeometry(2.7, 18, 18),
            new MeshBasicMaterial({ color: d.color || '#FFFFFF', transparent: true, opacity: 0.22 }),
        );
        halo.position.set(c.x, c.y, c.z);
        group.add(core);
        group.add(halo);
        return group;
    }
    const arr: number[] = [];
    for (const [lat, lng, alt] of d.pts) {
        const c = globe.getCoords(lat, lng, alt);
        if (c && isFinite(c.x)) arr.push(c.x, c.y, c.z);
    }
    if (arr.length < 6) return group;
    const geom = new BufferGeometry();
    geom.setAttribute('position', new Float32BufferAttribute(arr, 3));
    // A soft outer glow line plus a crisp core, both in the orbit-class hue.
    group.add(new Line(geom, new LineBasicMaterial({
        color: d.color, transparent: true, opacity: 0.22,
    })));
    group.add(new Line(geom, new LineBasicMaterial({
        color: d.color, transparent: true, opacity: 0.95,
    })));
    return group;
}

/**
 * Ground-station pin · a tall HTML marker designed to read clearly against
 * land, ocean and the globe's terminator. Cyan stem with a dark head, a soft
 * shadow on the ground, and the station name on hover.
 */
function makeStationPin(d: any, select: (s: any) => void): HTMLElement {
    const el = document.createElement('div');
    el.className = 'ws-node ws-stn';
    el.style.pointerEvents = 'auto';
    el.style.cursor = 'pointer';
    el.dataset.lat = String(d.lat);
    el.dataset.lng = String(d.lng);
    /* `kindHint` colours · gold for launch centres, cyan-violet for
     * ground stations. The pin shape stays the same so the user
     * recognises "spatial asset" regardless of kind. */
    const isLaunch = d.kindHint === 'launch';
    const fillStem = isLaunch ? '#D88A2E' : '#33C0D6';
    const fillHeadDot = isLaunch ? '#D88A2E' : '#33C0D6';
    el.innerHTML =
        '<svg class="ws-stn-svg" width="28" height="36" viewBox="-14 -32 28 36" aria-hidden="true">' +
            '<ellipse cx="0" cy="2" rx="7.5" ry="2.2" fill="rgba(0,0,0,0.42)" />' +
            `<path d="M0 2 C -10 -8, -10 -20, 0 -28 C 10 -20, 10 -8, 0 2 Z" fill="${fillStem}" stroke="#0B1A33" stroke-width="1.4" />` +
            '<circle cx="0" cy="-18" r="5.2" fill="#0B1A33" stroke="#FFFFFF" stroke-width="1.3" />' +
            `<circle cx="0" cy="-18" r="2.1" fill="${fillHeadDot}" />` +
        '</svg>' +
        `<span class="ws-stn-tag">${escapeHtml(d.name)}</span>`;
    el.title = `${d.name} · ${d.operator}`;
    el.onclick = (ev) => {
        ev.stopPropagation();
        select({
            type: 'groundStation',
            name: d.name, operator: d.operator,
            location: d.location || '',
            lat: d.lat, lng: d.lng,
            bands: d.bands, sourceLabel: d.sourceLabel, sourceUrl: d.sourceUrl,
        });
    };
    return el;
}

function escapeHtml(s: string): string {
    return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/* CSS.escape polyfill · the launch hover key is a mission name like
 * `Falcon 9 Block 5 | Starlink Group 10-53` which contains pipes
 * and spaces that need quoting inside `querySelector`. */
function cssEscape(s: string): string {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(s);
    return s.replace(/["\\]/g, '\\$&');
}

/** A country aggregation node · a flag disc carrying the company count. */
function makeCompanyNode(d: any, select: (s: any) => void): HTMLElement {
    const n: number = d.count;
    const el = document.createElement('div');
    el.className = 'ws-node';
    el.style.pointerEvents = 'auto';
    el.dataset.lat = String(d.lat);
    el.dataset.lng = String(d.lng);
    const flag = d.iso2
        ? `<img class="ws-node-flag" src="https://flagcdn.com/w80/${d.iso2}.png" alt="" />`
        : '';
    el.innerHTML =
        `<div class="ws-node-disc">${flag}` +
        `<span class="ws-node-scrim"></span><span class="ws-node-n">${n}</span></div>`;
    el.title = `${d.name} · ${n} compan${n > 1 ? 'ies' : 'y'}`;
    el.onclick = () => select({
        type: 'countryCompanies', iso3: d.iso3, name: d.name,
        lat: d.lat, lng: d.lng, companies: d.companies,
    });
    return el;
}

/**
 * One builder for both Briefing pins.
 *
 * The class, the inner markup, the tooltip, the ids and what a click
 * opens all come from `briefingPins`, shared with the flat map. What
 * stays here is the part that belongs to three-globe alone: its
 * `htmlElementsData` layer takes a detached `HTMLElement`, so the
 * listeners are bound to the node. Leaflet takes markup and binds its
 * own events. This was two functions written out in this file, and the
 * 2D map got neither of them.
 */
function makeBriefingPin(
    pin: BriefingPin,
    openPopover: (p: unknown) => void,
    setHover: (k: string | null) => void,
): HTMLElement {
    const m = pinMarkup(pin);
    const el = document.createElement('div');
    el.className = m.className;
    el.dataset.cluster = m.isCluster ? 'true' : 'false';
    el.style.pointerEvents = 'auto';
    el.style.cursor = 'pointer';
    el.dataset.lat = String(pin.lat);
    el.dataset.lng = String(pin.lng);
    el.setAttribute('data-pin-id', m.pinId);
    /* The key the feed rows match against for the two-way hover. */
    el.setAttribute('data-hover-key', m.hoverKey);
    el.addEventListener('mouseenter', () => setHover(m.hoverKey));
    el.addEventListener('mouseleave', () => setHover(null));
    el.innerHTML = m.html;
    el.title = m.title;
    el.onclick = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
        const p = pinPopover(pin, r.left + r.width / 2, r.top + r.height / 2);
        if (p) openPopover(p);
    };
    return el;
}
