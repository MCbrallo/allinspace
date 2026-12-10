'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { SatelliteRecord } from '@/lib/satelliteTypes';
import type { LaunchRecord } from '@/lib/launchTypes';
import { spaceportByCode, findSpaceportByName } from '@/lib/spaceports';
import { findVehicleByName } from '@/lib/launchVehicles';
import {
    ORBIT_LABEL,
    LAUNCH_SITES,
    familyOf,
    lookupByNorad,
} from '@/lib/satcatHelpers';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { FRESHNESS } from '@/lib/freshness';
import { useWorkspace } from './workspaceStore';
import { catalogueTleFor, useCompanyByName } from './workspaceData';
import { EO_CATEGORIES, eoSelectionFromOverlay } from './eoCatalogue';

/**
 * Satellite entity surface  v2 (post-review).
 *
 * Editorial layout · drops the per-tile chrome of v1 in favour of a
 * cleaner Bloomberg-terminal feel: typography between hairline rules
 * for the live kinematics, definition-list pairs for the spacecraft
 * spec sheet. Fits the panel without scrolling for the typical case
 * (featured satellites with a mission paragraph clamp to a few lines).
 *
 * Three regions
 *
 *   IDENTITY     · serif name, codes row, three compact chips (orbit
 *                  class, status, data tier). No background card · the
 *                  identity floats over the panel surface.
 *
 *   LIVE NOW     · four propagated values displayed as large numerals
 *                  in a 4-column row between two hairline rules. No
 *                  tile borders, no stripe accents. Sub-point lat/lng
 *                  rendered as a caption below.
 *
 *   SPEC SHEET   · operator, manufacturer, mass, constellation,
 *                  launched date / site / vehicle as a two-column
 *                  definition list. Empty fields render an italic
 *                  "Not catalogued" so the user reads gaps as data
 *                  honesty, not as a layout glitch.
 *
 *   MISSION      · featured-only · a curated paragraph plus optional
 *                  payload sub-paragraph, sourced. Hidden entirely
 *                  when missionNote is absent.
 *
 *   CATALOGUES   · single line of outbound text links · CelesTrak,
 *                  N2YO, Gunter's Space Page, NASA NSSDCA. Quiet
 *                  uppercase, no buttons.
 */

/**
 * Earth-observation missions whose live imagery is in our EO catalogue ·
 * NORAD id → the EO overlay produced by THAT spacecraft's instrument. Only
 * genuine mission→product pairs are listed (no fabricated links): the overlay
 * is one this exact satellite generates, so "see its imagery" is honest.
 */
const SAT_EO_LAYER: Record<number, string> = {
    25994: 'aerosol',     // Terra · MODIS aerosol optical depth
    27424: 'cloud_water', // Aqua · MODIS cloud water path
    37849: 'ozone',       // Suomi NPP · OMPS total-column ozone
    43013: 'true_color',  // NOAA-20 · VIIRS true colour
};

/** Resolve an EO overlay id to its overlay + owning category id, or null. */
function findEoOverlay(id: string): { catId: string; overlay: (typeof EO_CATEGORIES)[number]['overlays'][number] } | null {
    for (const c of EO_CATEGORIES) {
        const overlay = c.overlays.find(o => o.id === id);
        if (overlay) return { catId: c.id, overlay };
    }
    return null;
}

interface LiveSatellite {
    name: string;
    noradId: number;
    orbitType: string;
    altKm: number;
    velocity: number;
    periodMin: number;
    inclination: number;
    lat: number;
    lng: number;
    /** TLE line 1 when the selection carries one · '' on pivots. */
    tle1?: string;
}

/** Epoch date from a TLE line 1 (cols 19-32 · 2-digit year + fractional
 *  day of year, UTC) · null when absent or unparsable. */
function tleEpochDate(tle1?: string): Date | null {
    if (!tle1 || tle1[0] !== '1' || tle1.length < 32) return null;
    const yy = parseInt(tle1.substring(18, 20), 10);
    const day = parseFloat(tle1.substring(20, 32));
    if (!Number.isFinite(yy) || !Number.isFinite(day) || day <= 0) return null;
    const year = yy < 57 ? 2000 + yy : 1900 + yy;
    return new Date(Date.UTC(year, 0, 1) + (day - 1) * 86400e3);
}

const TONE = {
    sky:     '#1F3A6B',
    amber:   '#8B4F1A',
    emerald: '#1B5E3F',
    violet:  '#4A2570',
    rose:    '#7E2240',
    slate:   '#475467',
};

/** Status colour for the live operational chip. */
function statusColor(status?: string): string {
    if (!status) return TONE.slate;
    if (status === 'operational' || status === 'extended') return TONE.emerald;
    if (status === 'non-operational' || status === 'decayed') return TONE.rose;
    if (status === 'partial' || status === 'backup' || status === 'spare') return TONE.amber;
    return TONE.slate;
}
const STATUS_LABEL: Record<string, string> = {
    operational: 'Operational',
    'non-operational': 'Non-operational',
    partial: 'Partial',
    backup: 'Backup',
    spare: 'Spare',
    extended: 'Extended mission',
    decayed: 'Decayed',
    unknown: 'Status unknown',
};

/** Tier badge · honest about the depth of the underlying data:
 *
 *   FEATURED   curated mission narrative + citations
 *   CATALOGUE  GCAT or Wikidata enrichment (operator, manufacturer,
 *              mass · plus Wikipedia article when Wikidata covers it)
 *   LIVE ONLY  only SATCAT orbit + name available
 */
function tierBadge(t: { featured: boolean; wikidata: boolean; gcat: boolean }): { label: string; color: string } {
    if (t.featured)              return { label: 'Featured', color: TONE.emerald };
    if (t.wikidata || t.gcat)    return { label: 'Catalogue', color: TONE.sky };
    return { label: 'Live only', color: TONE.slate };
}

/** Shape returned by /api/satellite/[norad]. */
interface SatApiResponse {
    record: SatelliteRecord | null;
    tiers: { featured: boolean; wikidata: boolean; gcat: boolean };
    related: { norad: string; name: string }[];
    launch: LaunchRecord | null;
}

/** Format a YYYY-MM-DD launch date as "13 Aug 1965" · readable in any
 *  locale that uses an English month abbreviation. */
function fmtDate(iso?: string): string | null {
    if (!iso) return null;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-GB', {
        year: 'numeric', month: 'short', day: 'numeric',
    });
}

/** Definition-list row primitive · always renders the term, switches
 *  the description between the supplied value and an italic empty
 *  caption so missing data reads as honest gap, not as a layout
 *  glitch. Defined at module scope so React does not re-create the
 *  component on every render (which the lint rule rightly forbids). */
function Row({ term, value, empty }: {
    term: string;
    value: React.ReactNode | null | undefined;
    empty: string;
}) {
    const isEmpty = value == null || value === '';
    return (
        <>
            <dt>{term}</dt>
            <dd className={isEmpty ? 'sd-empty' : ''}>{isEmpty ? empty : value}</dd>
        </>
    );
}

export default function SatelliteDetail({ s }: { s: LiveSatellite }) {
    const { select, setActiveTool, setEo } = useWorkspace();
    // Payload · the satellite entity catalogues (5.75 MB GCAT +
    // 1.3 MB Wikidata + 0.5 MB NORAD→vehicle) are server-only. One fetch
    // to /api/satellite/[norad] returns the merged record, tier flags,
    // operator-related sats (with names) and the deploying launch.
    const [rec, setRec] = useState<SatelliteRecord | null>(null);
    const [tiers, setTiers] = useState<{ featured: boolean; wikidata: boolean; gcat: boolean }>(
        { featured: false, wikidata: false, gcat: false });
    const [related, setRelated] = useState<{ norad: string; name: string }[]>([]);
    const [launchRec, setLaunchRec] = useState<LaunchRecord | null>(null);
    /* Whether the catalogue lookup failed.
     *
     * The fetch used to end in `.catch(() => {})`, and its `r.ok ? … : null`
     * swallowed every non-2xx before the catch even ran. So a failed lookup
     * left every piece of state at its initial value and the panel rendered
     * anyway: the raw CelesTrak name, no COSPAR, no operator, no
     * manufacturer, no mass, no launch, no related satellites. Exactly what
     * a satellite with no catalogue record looks like. Permanently, since
     * nothing retried. */
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let cancelled = false;
        // Intentional reset · prevents the previous satellite's record
        // from flashing through while the new fetch is in flight.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRec(null);
        setRelated([]);
        setLaunchRec(null);
        setFailed(false);
        fetch(`/api/satellite/${s.noradId}`)
            .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then((d: SatApiResponse | null) => {
                if (cancelled || !d) return;
                setRec(d.record);
                setTiers(d.tiers ?? { featured: false, wikidata: false, gcat: false });
                setRelated(d.related ?? []);
                setLaunchRec(d.launch ?? null);
            })
            .catch(() => { if (!cancelled) setFailed(true); });
        return () => { cancelled = true; };
    }, [s.noradId]);

    /** Pivot link · click on the country flag or country name in the
     *  Operator row navigates the right panel to that country's
     *  dossier. The workspace store handles the rest (globe re-aim,
     *  panel swap). */
    const pivotToCountry = (iso3: string, name: string) => () => {
        select({ type: 'country', iso3, name });
    };

    /** Pivot link · click on a related satellite chip navigates the
     *  selection to that satellite. SATCAT supplies the orbit class
     *  and average altitude (apogee + perigee / 2) so the panel shows
     *  a coherent number while the globe propagator catches up with
     *  the live ephemerides on its next tick. lat/lng/tle are left
     *  as zero placeholders · the propagator updates them within a
     *  frame, mirroring the existing pattern in SatelliteCompareDetail. */
    const pivotToSatellite = (norad: string, label: string) => async () => {
        const found = await lookupByNorad(norad);
        if (!found) return;
        const e = found.entry;
        const avgAlt = (e.apogee != null && e.perigee != null)
            ? Math.round((e.apogee + e.perigee) / 2)
            : 0;
        select({
            type: 'satellite',
            name: label,
            noradId: Number(norad),
            orbitType: e.orbit,
            altKm: avgAlt,
            velocity: 0,
            periodMin: e.period ?? 0,
            inclination: e.inclination ?? 0,
            lat: 0, lng: 0, tle1: '', tle2: '',
        });
    };

    /* Related satellites · up to 5 NORADs sharing an operator with the
     * current selection. Fetched above (with display names) so the chip
     * cloud needs no in-bundle catalogue. Empty when no operator info
     * available (live-only sats, etc.) so the section hides. */

    const orbitLabel = ORBIT_LABEL[s.orbitType as 'LEO'] ?? 'Orbit unknown';
    const family = familyOf(s.name);
    const badge = tierBadge(tiers);

    /* TLE epoch honesty · the selection's own TLE wins; pivots
     * arrive with tle1 '' so fall back to the cheap-parsed catalogue.
     * The meta line only appears past the shared TLE threshold ·
     * silence means fresh. */
    const epoch = tleEpochDate(s.tle1 || catalogueTleFor(s.noradId)?.tle1);
    const epochStale = epoch !== null && Date.now() - epoch.getTime() > FRESHNESS.tle;

    const operator = rec?.operator;
    const manufacturer = rec?.manufacturer;
    const massKg = rec?.massKg;
    const launchDate = fmtDate(rec?.launchDate);
    const launchSiteCode = rec?.launchSiteCode;
    const launchSite = launchSiteCode
        ? LAUNCH_SITES[launchSiteCode] || launchSiteCode
        : undefined;
    const launchVehicle = rec?.launchVehicle;
    const constellation = rec?.constellation || (family !== 'Other satellites' ? family : undefined);
    const status = rec?.status;
    const statusLabel = status ? STATUS_LABEL[status] || status : 'Status unknown';
    const statusColr = statusColor(status);

    /** Pivot resolution · all three entity pivots run after the data
     *  block above so the const references are out of TDZ. Each
     *  returns either a record (clickable) or null (plain text).
     *  Strict match policy on Manufacturer + Spaceport; longest-
     *  prefix fallback on Vehicle for variant suffixes ("Falcon 9
     *  Block 5" matches "Falcon 9"). */
    const mfrCompany = useCompanyByName(manufacturer);
    const pivotToCompany = (id: string, name: string) => () => {
        select({ type: 'company', id, name });
    };
    const sitePort = launchSiteCode
        ? (spaceportByCode(launchSiteCode) || (launchSite ? findSpaceportByName(launchSite) : null))
        : (launchSite ? findSpaceportByName(launchSite) : null);
    const pivotToSpaceport = (id: string, name: string) => () => {
        select({ type: 'spaceport', id, name });
    };
    const vehicleRec = launchVehicle ? findVehicleByName(launchVehicle) : null;
    const pivotToVehicle = (id: string, name: string) => () => {
        select({ type: 'launchVehicle', id, name });
    };
    /* Pivot · the launch that deployed this NORAD (`launchRec`, fetched
     * above). The launches catalogue's payload index covers ~6 800
     * NORADs, so this is null for many sats. When present the row links
     * to the LaunchDetail ficha. */
    const pivotToLaunch = (id: string, name: string) => () => {
        select({ type: 'launchEvent', id, name });
    };

    const ownerIso2 = rec?.ownerIso3
        ? resolveByISO3(rec.ownerIso3)?.iso2.toLowerCase() ?? ''
        : '';
    const ownerName = rec?.ownerIso3
        ? resolveByISO3(rec.ownerIso3)?.name ?? rec.ownerIso3
        : undefined;

    /* EO bridge · if this exact spacecraft produces an imagery layer we
     * carry, offer a one-click jump into the Earth Observation tool on that
     * layer. Honest mission→product link (see SAT_EO_LAYER). */
    const eoLinkId = SAT_EO_LAYER[s.noradId];
    const eoLink = eoLinkId ? findEoOverlay(eoLinkId) : null;
    const openEoImagery = () => {
        if (!eoLink) return;
        setActiveTool('eo');
        setEo(eoSelectionFromOverlay(eoLink.catId, eoLink.overlay));
    };

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Satellite</p>
                <p className="ws-panel-sub">Live orbital object · CelesTrak + GCAT</p>
            </div>

            <div className="ws-panel-body sd">

                {/* ── Identity ───────────────────────────────────── */}
                <header className="sd-id">
                    <h2 className="sd-name">{rec?.name || s.name}</h2>
                    {failed && (
                        <p className="sd-fetch-failed" role="status">
                            The catalogue record could not be loaded, so the detail below is
                            limited to what the live tracker already knew. This is a
                            connection problem, not a gap in the record.
                        </p>
                    )}
                    {rec?.altNames && rec.altNames.length > 0 && (
                        <p className="sd-alt">{rec.altNames.slice(0, 2).join(' · ')}</p>
                    )}
                    <div className="sd-codes">
                        <span>NORAD <b>{s.noradId}</b></span>
                        {rec?.cospar && <span>COSPAR <b>{rec.cospar}</b></span>}
                    </div>
                    <div className="sd-chips">
                        <span className="sd-chip sd-chip-orbit" data-orbit={s.orbitType} title={orbitLabel}>
                            {s.orbitType}
                        </span>
                        <span className="sd-chip" style={{ ['--chip' as string]: statusColr }}>
                            {statusLabel}
                        </span>
                        <span className="sd-chip" style={{ ['--chip' as string]: badge.color }}>
                            {badge.label}
                        </span>
                    </div>
                </header>

                {/* ── Live now ────────────────────────────────────
                  Editorial typography between two hairline rules ·
                  no tile chrome, the numbers themselves carry the
                  surface. */}
                <motion.section
                    className="sd-live"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                    <div className="sd-live-cell">
                        <span className="sd-live-l">Altitude</span>
                        <span className="sd-live-v">{Math.round(s.altKm).toLocaleString('en-US')}<em>km</em></span>
                    </div>
                    <div className="sd-live-cell">
                        <span className="sd-live-l">Velocity</span>
                        <span className="sd-live-v">{s.velocity.toFixed(2)}<em>km/s</em></span>
                    </div>
                    <div className="sd-live-cell">
                        <span className="sd-live-l">Period</span>
                        <span className="sd-live-v">{s.periodMin.toFixed(1)}<em>min</em></span>
                    </div>
                    <div className="sd-live-cell">
                        <span className="sd-live-l">Inclination</span>
                        <span className="sd-live-v">{s.inclination.toFixed(1)}<em>°</em></span>
                    </div>
                </motion.section>
                <p className="sd-subpoint">
                    Sub-point now · {s.lat.toFixed(2)}°, {s.lng.toFixed(2)}°
                </p>
                {epochStale && epoch && (
                    <p className="sd-subpoint">
                        TLE epoch {epoch.toISOString().slice(0, 10)} · positions drift with age
                    </p>
                )}

                {/* ── EO bridge · this spacecraft's own imagery, one click away.
                    Only shown for missions whose product is in the EO catalogue
                    (SAT_EO_LAYER) · the link is honest, not generic. ── */}
                {eoLink && (
                    <button type="button" className="sd-eo-link" onClick={openEoImagery}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
                        </svg>
                        <span>See its imagery · {eoLink.overlay.label}</span>
                        <svg className="sd-eo-link-arrow" width="13" height="13" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                    </button>
                )}

                {/* ── Spec sheet · definition list ───────────────── */}
                <motion.section
                    className="sd-section"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                    <h3 className="sd-h" style={{ color: TONE.violet }}>Spacecraft</h3>
                    <dl className="sd-dl">
                        <Row term="Operator" empty="Not catalogued" value={
                            operator
                                ? <span className="sd-op">
                                    {rec?.ownerIso3 && ownerIso2 && ownerName && (
                                        <button
                                            type="button"
                                            className="sd-flag-btn"
                                            onClick={pivotToCountry(rec.ownerIso3, ownerName)}
                                            title={`Open ${ownerName} dossier`}
                                            aria-label={`Open ${ownerName} dossier`}
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img className="sd-flag"
                                                src={`https://flagcdn.com/w20/${ownerIso2}.png`}
                                                srcSet={`https://flagcdn.com/w40/${ownerIso2}.png 2x`}
                                                alt="" loading="lazy" decoding="async" />
                                        </button>
                                    )}
                                    <span>{operator}</span>
                                    {ownerName && operator !== ownerName && rec?.ownerIso3 && (
                                        <button
                                            type="button"
                                            className="sd-entity-link"
                                            onClick={pivotToCountry(rec.ownerIso3, ownerName)}
                                        >
                                            · {ownerName}
                                        </button>
                                    )}
                                </span>
                                : null
                        }/>
                        <Row term="Manufacturer" empty="Not catalogued" value={
                            manufacturer
                                ? (mfrCompany
                                    ? <button
                                        type="button"
                                        className="sd-entity-link"
                                        onClick={pivotToCompany(mfrCompany.id, mfrCompany.name)}
                                        title={`Open ${mfrCompany.name} dossier`}
                                    >{manufacturer}</button>
                                    : <span>{manufacturer}</span>)
                                : null
                        }/>
                        <Row term="Mass"   value={massKg != null ? `${massKg.toLocaleString('en-US')} kg` : null} empty="Not catalogued"/>
                        <Row term="Family" value={constellation} empty="Single satellite"/>
                    </dl>

                    <h3 className="sd-h sd-h-spaced" style={{ color: TONE.amber }}>Launch</h3>
                    <dl className="sd-dl">
                        <Row term="Date"    value={launchDate}    empty="Date unknown"/>
                        <Row term="From" empty="Site unknown" value={
                            launchSite
                                ? (sitePort
                                    ? <button
                                        type="button"
                                        className="sd-entity-link"
                                        onClick={pivotToSpaceport(sitePort.id, sitePort.name)}
                                        title={`Open ${sitePort.name} dossier`}
                                    >{launchSite}</button>
                                    : <span>{launchSite}</span>)
                                : null
                        }/>
                        <Row term="Vehicle" empty="Not catalogued" value={
                            launchVehicle
                                ? (vehicleRec
                                    ? <button
                                        type="button"
                                        className="sd-entity-link"
                                        onClick={pivotToVehicle(vehicleRec.id, vehicleRec.name)}
                                        title={`Open ${vehicleRec.name} dossier`}
                                    >{launchVehicle}</button>
                                    : <span>{launchVehicle}</span>)
                                : null
                        }/>
                        <Row term="Launch event" empty="Not in catalogue" value={
                            launchRec
                                ? <button
                                    type="button"
                                    className="sd-entity-link"
                                    onClick={pivotToLaunch(launchRec.id, launchRec.mission)}
                                    title={`Open ${launchRec.mission} dossier`}
                                >{launchRec.mission}</button>
                                : null
                        }/>
                    </dl>
                </motion.section>

                {/* ── Mission · featured-only ─────────────────────── */}
                {rec?.missionNote && (
                    <motion.section
                        className="sd-mission"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.16, duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.rose }}>Mission</h3>
                        <p className="sd-prose">{rec.missionNote}</p>
                        {rec.payloadNote && <p className="sd-prose sd-prose-sm">{rec.payloadNote}</p>}
                        {rec.sources && rec.sources.length > 0 && (
                            <p className="sd-sources">
                                {rec.sources.map((src, i) => (
                                    <a key={i} href={src.url} target="_blank" rel="noopener noreferrer">
                                        {src.label} ↗
                                    </a>
                                ))}
                            </p>
                        )}
                    </motion.section>
                )}

                {/* ── Related · up to 5 satellites sharing an
                  operator with the current selection. Each chip
                  navigates to that satellite (the first concrete
                  expression of the platform's "entities, not pages"
                  promise). Hides entirely when no operator data is
                  available. */}
                {related.length > 0 && (
                    <motion.section
                        className="sd-related"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.22, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <h3 className="sd-h" style={{ color: TONE.slate }}>More from this operator</h3>
                        <div className="sd-related-list">
                            {related.map(r => (
                                <button
                                    key={r.norad}
                                    type="button"
                                    className="sd-related-chip"
                                    onClick={pivotToSatellite(r.norad, r.name)}
                                    title={`Open ${r.name}`}
                                >
                                    {r.name}
                                </button>
                            ))}
                        </div>
                    </motion.section>
                )}

                {/* ── Catalogues · quiet outbound links. Wikipedia
                  appears first when the Wikidata tier supplied an
                  article URL · it is the readable narrative source
                  for the long-tail satellite the user just clicked. */}
                <nav className="sd-links" aria-label="External satellite catalogues">
                    {rec?.wikipediaUrl && (
                        <a href={rec.wikipediaUrl} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>
                    )}
                    <a href={`https://celestrak.org/satcat/table-satcat.php?CATNR=${s.noradId}`}
                        target="_blank" rel="noopener noreferrer">CelesTrak ↗</a>
                    <a href={`https://www.n2yo.com/satellite/?s=${s.noradId}`}
                        target="_blank" rel="noopener noreferrer">N2YO ↗</a>
                    <a href={`https://space.skyrocket.de/doc_sdat/${encodeURIComponent(s.name.toLowerCase().split(' ')[0])}.htm`}
                        target="_blank" rel="noopener noreferrer">Gunter&apos;s ↗</a>
                    <a href={`https://nssdc.gsfc.nasa.gov/nmc/SpacecraftQuery.jsp?name=${encodeURIComponent(s.name)}`}
                        target="_blank" rel="noopener noreferrer">NSSDCA ↗</a>
                </nav>
            </div>
        </>
    );
}
