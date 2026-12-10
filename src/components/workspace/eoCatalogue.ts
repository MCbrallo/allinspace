/**
 * Curated NASA GIBS catalogue for the Earth Observation department. Only
 * layers served openly by NASA Worldview (no API key, no IP allow-list) are
 * listed · the Sentinel Hub layers in `OrbitalInsights/insightConstants.ts`
 * require a Copernicus Data Space identity and are skipped here.
 *
 * Every layer is rendered as a single equirectangular WMS snapshot painted
 * on top of the globe · see `gibsSnapshotUrl()` below for the request shape.
 *
 * Layer IDs and processing offsets verified against:
 *   https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/
 */

/** Categorical legends paint each colour as a distinct chip (land cover
 *  classes, burn scar mask). Continuous legends paint a single gradient
 *  bar with the stops as anchor labels (temperatures, NDVI, soil moisture,
 *  gas concentrations, anything ordinal). Default when omitted is
 *  `'continuous'` because most physical data layers are gradients. */
export type EoLegendType = 'continuous' | 'categorical';

export interface EoOverlay {
    id: string;
    label: string;
    /** GIBS WMTS / WMS layer identifier. */
    gibsLayer: string;
    /** Underlying mission, surfaced in the picker for transparency. */
    satellite: string;
    /** Native resolution string ("375 m", "1 km" …). */
    resolution: string;
    /** Short purpose statement the user reads before picking. */
    purpose: string;
    /** What the colours mean on the globe. */
    visual: string;
    /** Processing-latency offset in days (subtracted from the user's chosen date). */
    dateOffset?: number;
    /** True when the dataset only resolves on an 8 day cadence (NASA bins). */
    isEightDay?: boolean;
    /** PNG (transparent) or JPG (opaque). JPG layers can be shown alone; PNGs
     *  must be composited over a base. */
    format: 'png' | 'jpg';
    /** How the legend should render · continuous gradient or discrete chips.
     *  Defaults to `'continuous'` when omitted. */
    legendType?: EoLegendType;
    /** Optional colour-bar stops for the legend. */
    legend?: { color: string; label: string }[];
    /** First date the layer can be sampled at (mission start or product begin).
     *  Used to clamp the date picker so the user never silently asks for an
     *  era the layer cannot answer. When omitted, falls back to the mission
     *  inferred from `gibsLayer` (see MISSION_START_DATES below). */
    minDate?: string;
    /** The zoom level GIBS actually publishes tiles to for this layer, read
     *  off its `GoogleMapsCompatible_Level{N}` tile matrix set. Past this the
     *  map is upscaling a bitmap and the user is looking at bigger pixels,
     *  not more detail. Recorded per layer rather than guessed · see the
     *  TILE MATRIX note above `wmtsTileUrl`. */
    maxNativeZoom?: number;
    /** False when GIBS publishes this layer only as vector tiles, which a
     *  raster tile layer cannot draw. Those keep the WMS path. */
    wmtsRaster?: boolean;
}

export interface EoCategory {
    id: string;
    label: string;
    /** One-line description shown on the category card. */
    description: string;
    /** Hex colour for the category's dot / accent. */
    color: string;
    /** Inline SVG body, drawn at 20×20 inside a 24-viewbox icon shell. */
    icon: React.ReactNode;
    overlays: EoOverlay[];
}

import type { ReactNode } from 'react';
import { createElement as h, Fragment } from 'react';

// A handful of compact glyphs · kept inline to avoid a new icon dependency.
const ICONS: Record<string, ReactNode> = {
    imagery: h(Fragment, null,
        h('circle', { key: 'a', cx: 12, cy: 12, r: 8.5 }),
        h('path', { key: 'b', d: 'M3.5 12h17', strokeLinecap: 'round' }),
        h('ellipse', { key: 'c', cx: 12, cy: 12, rx: 4, ry: 8.5 }),
    ),
    veg: h(Fragment, null,
        h('path', { key: 'a', d: 'M12 21V8.5', strokeLinecap: 'round' }),
        h('path', { key: 'b', d: 'M12 8.5C9 7 5.6 8 4 10c-.6.7 0 1.7 1 1.7 2.5 0 6-.6 7-3.2Z', fill: 'currentColor', fillOpacity: 0.18 }),
        h('path', { key: 'c', d: 'M12 8.5C9 7 5.6 8 4 10c-.6.7 0 1.7 1 1.7 2.5 0 6-.6 7-3.2Z' }),
        h('path', { key: 'd', d: 'M12 12.5c2.4-1.2 5.5-.3 6.8 1.4.5.7-.2 1.7-1 1.7-2.2 0-5-.5-5.8-3.1Z', fill: 'currentColor', fillOpacity: 0.18 }),
        h('path', { key: 'e', d: 'M12 12.5c2.4-1.2 5.5-.3 6.8 1.4.5.7-.2 1.7-1 1.7-2.2 0-5-.5-5.8-3.1Z' }),
    ),
    air: h(Fragment, null,
        h('path', { key: 'a', d: 'M4 8h11a3 3 0 1 0-3-3', strokeLinecap: 'round' }),
        h('path', { key: 'b', d: 'M3 12h14a2.5 2.5 0 1 1-2.5 2.5', strokeLinecap: 'round' }),
        h('path', { key: 'c', d: 'M5 16h8', strokeLinecap: 'round' }),
    ),
    climate: h(Fragment, null,
        h('circle', { key: 'a', cx: 8, cy: 14, r: 4, fill: 'currentColor', fillOpacity: 0.18 }),
        h('circle', { key: 'b', cx: 8, cy: 14, r: 4 }),
        h('path', { key: 'c', d: 'M11 11a4 4 0 1 1 5 5', strokeLinecap: 'round' }),
        h('path', { key: 'd', d: 'M5 19h10M7 22h6', strokeLinecap: 'round' }),
    ),
    ocean: h(Fragment, null,
        h('path', { key: 'a', d: 'M3 10c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2', strokeLinecap: 'round' }),
        h('path', { key: 'b', d: 'M3 14c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2', strokeLinecap: 'round' }),
        h('path', { key: 'c', d: 'M3 18c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2', strokeLinecap: 'round' }),
    ),
    fire: h(Fragment, null,
        h('path', { key: 'a', d: 'M12 3c0 3-3 4-3 8a3 3 0 1 0 6 0c0-1.4-.6-2.3-1.5-3.4C13 6 12 4.5 12 3Z', fill: 'currentColor', fillOpacity: 0.2 }),
        h('path', { key: 'b', d: 'M12 3c0 3-3 4-3 8a3 3 0 1 0 6 0c0-1.4-.6-2.3-1.5-3.4C13 6 12 4.5 12 3Z' }),
        h('path', { key: 'c', d: 'M9 19.5h6', strokeLinecap: 'round' }),
    ),
    urban: h(Fragment, null,
        h('path', { key: 'a', d: 'M5 20V8l5-3 5 3v12', fill: 'currentColor', fillOpacity: 0.18 }),
        h('path', { key: 'b', d: 'M5 20V8l5-3 5 3v12' }),
        h('path', { key: 'c', d: 'M15 20V12l4 2v6', fill: 'currentColor', fillOpacity: 0.18 }),
        h('path', { key: 'd', d: 'M15 20V12l4 2v6' }),
        h('path', { key: 'e', d: 'M3 20.4h18', strokeLinecap: 'round' }),
    ),
};

/* ─────────────────────────────────────────────────────────────────────────
 * Legend provenance
 *
 * Every legend below is anchored to the values NASA publishes for the
 * matching GIBS layer. Sources, per layer:
 *
 *  · NDVI:        VIIRS NDVI 8-day product (VNP13A1) · scaled -0.1 to 1.0,
 *                 displayed 0.0 to 1.0 in NASA Worldview.
 *  · Land Cover:  MCD12Q1 v6.1 IGBP classification scheme · simplified to
 *                 five broad classes; full 17-class IGBP available in the
 *                 underlying product (note shown in the legendType chip
 *                 row).
 *  · SMAP RZSM:   SMAP L4 Soil Moisture Geophysical Data · root-zone
 *                 volumetric water content, m³/m³, 0.0 (dry) to 0.5
 *                 (saturated). Worldview shows the diverging brown→blue
 *                 colour ramp over this range.
 *  · Aerosol:     MODIS MOD04/MYD04 Aerosol Optical Depth (550 nm) ·
 *                 dimensionless, 0.0 (clear) to 5.0; Worldview displays
 *                 0.0 to ~1.0.
 *  · Ozone:       OMPS Total Column Ozone · Dobson Units. Healthy
 *                 stratospheric range is roughly 220 DU (Antarctic hole
 *                 threshold) to ~500 DU.
 *  · Precipitation: GPM IMERG · half-hourly precipitation rate, mm/hr.
 *                   Light rain ≈ 0.1, heavy storm ≥ 10 mm/hr.
 *  · Cloud Water:  MODIS Cloud Water Path · g/m². Storm-core values can
 *                  exceed 1 000 g/m².
 *  · Snow Cover:  MODIS NDSI · Normalized Difference Snow Index. NDSI > 0.4
 *                 is the operational snow threshold; values run 0 (ground)
 *                 to 1 (full snow / ice).
 *  · MUR SST:     GHRSST L4 MUR · sea-surface temperature, °C, Worldview
 *                 colour range −2 °C to +32 °C.
 *  · MUR SSTA:    GHRSST L4 MUR Anomalies · °C deviation from
 *                 climatology. Worldview diverging palette ±3 °C.
 *  · Day/Night Band: VIIRS DNB nighttime radiance. Worldview palette is
 *                 logarithmic and labelled qualitatively (dark to bright).
 *  · LST:         VIIRS Land Surface Temperature · °C, day and night
 *                 products. Worldview range roughly −25 °C to +45 °C.
 *
 * When NASA's published Worldview legend is purely numerical we use the
 * numerical anchors. When it is qualitative (DNB radiance, MOD04 AOD class
 * names, IGBP land cover classes) we use the published wording.
 *
 * Network-isolated build · the live colormap XMLs at
 *   https://gibs.earthdata.nasa.gov/colormaps/v1.3/{LAYER}.xml
 * are the authoritative source. Re-verify these labels against the live
 * XMLs whenever the catalogue is touched.
 * ───────────────────────────────────────────────────────────────────── */
export const EO_CATEGORIES: EoCategory[] = [
    {
        id: 'imagery',
        label: 'Imagery',
        description: 'The planet in natural colour.',
        color: '#4A7DBF',
        icon: ICONS.imagery,
        overlays: [
            {
                id: 'true_color',
                label: 'True Color',
                gibsLayer: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
                maxNativeZoom: 9,
                satellite: 'NOAA-20 VIIRS',
                resolution: '250 m',
                purpose: 'The whole planet as the satellite saw it, in natural colour.',
                visual: 'Natural colour imagery · clouds are white, vegetation green, oceans dark blue.',
                dateOffset: 1,
                format: 'jpg',
                /* No legend · corrected reflectance is a photograph, not a
                 * data ramp. The strip falls back to the `visual` line. */
            },
        ],
    },
    {
        id: 'vegetation',
        label: 'Vegetation & Land',
        description: 'Crop health, soil and terrain.',
        color: '#3A9D5C',
        icon: ICONS.veg,
        overlays: [
            {
                id: 'viirs_ndvi',
                label: 'NDVI (8 day mosaic)',
                gibsLayer: 'VIIRS_NOAA20_NDVI_8Day',
                maxNativeZoom: 8,
                satellite: 'NOAA-20 VIIRS',
                resolution: '375 m',
                purpose: 'Vegetation greenness, used to spot drought stress and deforestation.',
                visual: 'Brown is barren, light green is sparse cover, deep green is healthy forest.',
                dateOffset: 8,
                isEightDay: true,
                format: 'png',
                /* The GIBS NDVI_8Day archive only reaches back to
                 * 2025-09-22 (verified against the live WMS time
                 * extent), far short of the NOAA-20 mission start. Clamp
                 * explicitly so earlier requests show the honest
                 * no-imagery line rather than a bare base globe. */
                minDate: '2025-09-22',
                /* NDVI is unitless, range -1 to +1; Worldview displays 0 to 1. */
                legend: [
                    { color: '#D2B48C', label: '0.0' },
                    { color: '#ADFF2F', label: '0.3' },
                    { color: '#32CD32', label: '0.6' },
                    { color: '#006400', label: '0.9' },
                ],
            },
            {
                id: 'land_cover',
                label: 'Land Cover (annual)',
                gibsLayer: 'MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual',
                maxNativeZoom: 8,
                satellite: 'MODIS Terra + Aqua',
                resolution: '500 m',
                purpose: 'Classifies every pixel as forest, grass, urban, water or barren.',
                visual: 'Green is forest, red is urban, brown is barren, blue is water.',
                dateOffset: 730,
                format: 'png',
                legendType: 'categorical',
                /* Five broad biome groupings rolled up from the full IGBP
                 * 17-class scheme (MCD12Q1). The underlying product carries
                 * the full classification; this is a UI simplification. */
                legend: [
                    { color: '#1E90FF', label: 'Water' },
                    { color: '#228B22', label: 'Forest' },
                    { color: '#ADFF2F', label: 'Grass / crop' },
                    { color: '#D2B48C', label: 'Barren' },
                    { color: '#FF0000', label: 'Urban' },
                ],
            },
            {
                id: 'smap_soil',
                label: 'Root Zone Soil Moisture',
                gibsLayer: 'SMAP_L4_Analyzed_Root_Zone_Soil_Moisture',
                maxNativeZoom: 6,
                satellite: 'NASA SMAP L4',
                resolution: '9 km',
                purpose: 'Deep soil water reservoir, the leading indicator of agricultural drought.',
                visual: 'Brown is dry, blue is saturated.',
                dateOffset: 45,
                format: 'png',
                /* Volumetric water content (m³ water / m³ soil). 0.5 is the
                 * practical saturation ceiling for most mineral soils. */
                legend: [
                    { color: '#C8A86E', label: '0.0' },
                    { color: '#78A848', label: '0.1' },
                    { color: '#4CA8C8', label: '0.2' },
                    { color: '#1E64AA', label: '0.3' },
                    { color: '#0A2472', label: '0.5 m³/m³' },
                ],
            },
        ],
    },
    {
        id: 'air',
        label: 'Air Quality',
        description: 'Aerosols, dust plumes and ozone.',
        color: '#7C5CE6',
        icon: ICONS.air,
        overlays: [
            {
                id: 'aerosol',
                label: 'Aerosol Optical Depth',
                gibsLayer: 'MODIS_Terra_Aerosol',
                maxNativeZoom: 6,
                satellite: 'Terra MODIS',
                resolution: '10 km',
                purpose: 'Fine particle pollution, dust storms and wildfire smoke plumes.',
                visual: 'Pale yellow is clean, red and brown signal heavy smog or dust.',
                dateOffset: 2,
                format: 'png',
                /* AOD at 550 nm · dimensionless. 0.0 clear sky, 1.0 hazy,
                 * > 1.0 heavy dust / smoke plume. */
                legend: [
                    { color: '#FFFACD', label: '0.0' },
                    { color: '#FFD700', label: '0.3' },
                    { color: '#FFA500', label: '0.7' },
                    { color: '#8B0000', label: '1.0 +' },
                ],
            },
            {
                id: 'ozone',
                label: 'Ozone Total Column',
                gibsLayer: 'OMPS_Ozone_Total_Column',
                maxNativeZoom: 6,
                satellite: 'Suomi NPP OMPS',
                resolution: '50 km',
                purpose: 'Stratospheric ozone, used to monitor the polar ozone holes.',
                visual: 'Blue is low ozone (the hole), red is rich ozone.',
                dateOffset: 2,
                format: 'png',
                /* Dobson Units. 220 DU is the WMO operational threshold for
                 * the Antarctic ozone hole. */
                legend: [
                    { color: '#0000FF', label: '100 DU' },
                    { color: '#00FFFF', label: '220 DU' },
                    { color: '#FFFF00', label: '350 DU' },
                    { color: '#FF0000', label: '500 DU' },
                ],
            },
        ],
    },
    {
        id: 'climate',
        label: 'Climate & Weather',
        description: 'Precipitation, clouds and snow cover.',
        color: '#E6B450',
        icon: ICONS.climate,
        overlays: [
            {
                id: 'precip',
                label: 'Precipitation Rate',
                gibsLayer: 'IMERG_Precipitation_Rate',
                maxNativeZoom: 6,
                satellite: 'NASA GPM IMERG',
                resolution: '10 km',
                purpose: 'Where it is raining right now and how hard.',
                visual: 'Green is light rain, yellow is moderate, red marks heavy storms.',
                dateOffset: 1,
                format: 'png',
                /* Half-hourly precipitation rate in mm / hr. */
                legend: [
                    { color: '#00FF00', label: '0.1 mm/h' },
                    { color: '#FFFF00', label: '1 mm/h' },
                    { color: '#FF0000', label: '10 + mm/h' },
                ],
            },
            {
                id: 'cloud_water',
                label: 'Cloud Water Path',
                gibsLayer: 'MODIS_Aqua_Cloud_Water_Path',
                maxNativeZoom: 7,
                satellite: 'Aqua MODIS',
                resolution: '10 km',
                purpose: 'Atmospheric rivers, dense storms and the global cloud field.',
                visual: 'Purple is thin vapour, green is dense water, red marks storm cores.',
                dateOffset: 3,
                format: 'png',
                /* Integrated cloud water in g/m². Storm-core convective
                 * cells regularly exceed 1 000 g/m². */
                legend: [
                    { color: '#8A2BE2', label: '10 g/m²' },
                    { color: '#0000FF', label: '50' },
                    { color: '#00FF00', label: '200' },
                    { color: '#FFFF00', label: '500' },
                    { color: '#FF0000', label: '1000 +' },
                ],
            },
            {
                id: 'snow_cover',
                label: 'Snow Cover',
                gibsLayer: 'MODIS_Terra_NDSI_Snow_Cover',
                maxNativeZoom: 8,
                satellite: 'Terra MODIS',
                resolution: '500 m',
                purpose: 'Snow on the ground, used to track winter accumulation and spring melt.',
                visual: 'Salmon and red mark snow cover; pale tones are bare ground.',
                dateOffset: 2,
                format: 'png',
                /* NDSI fraction · 0.0 no snow, 0.4 operational threshold,
                 * 1.0 full snow / ice cover. */
                legend: [
                    { color: '#FFFFE0', label: '0' },
                    { color: '#FA8072', label: '0.4' },
                    { color: '#DC143C', label: '1.0' },
                ],
            },
        ],
    },
    {
        id: 'ocean',
        label: 'Ocean & Sea Surface',
        description: 'Sea temperature and ocean anomalies.',
        color: '#33C0D6',
        icon: ICONS.ocean,
        overlays: [
            {
                id: 'sst',
                label: 'Sea Surface Temperature',
                gibsLayer: 'GHRSST_L4_MUR_Sea_Surface_Temperature',
                maxNativeZoom: 7,
                satellite: 'NASA MUR (Aqua + Terra)',
                resolution: '1 km',
                purpose: 'Tracks currents, El Niño and fishing grounds by sea temperature.',
                visual: 'Purple at sea-ice edge, cyan to green for temperate water, red for tropical.',
                dateOffset: 4,
                format: 'png',
                /* MUR analysed SST in °C. The GIBS palette is the GHRSST
                 * rainbow ramp · purple/navy at the sea-ice edge (−2 °C),
                 * through blue, cyan, green, yellow, orange, to red at the
                 * tropics (+32 °C). */
                legend: [
                    { color: '#1A0080', label: '-2 °C' },
                    { color: '#1A4FFF', label: '' },
                    { color: '#00CFFF', label: '10 °C' },
                    { color: '#00FF66', label: '' },
                    { color: '#FFFF00', label: '20 °C' },
                    { color: '#FF8C00', label: '' },
                    { color: '#B30000', label: '32 °C' },
                ],
            },
            {
                id: 'sst_anomaly',
                label: 'Sea Surface Anomaly',
                gibsLayer: 'GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies',
                maxNativeZoom: 7,
                satellite: 'NASA MUR',
                resolution: '1 km',
                purpose: 'How far ocean temperatures stand from their seasonal climatology.',
                visual: 'Purple is much colder than climatology, yellow is on-climatology, dark red is much hotter.',
                dateOffset: 4,
                format: 'png',
                /* The anomaly product's GIBS archive begins 2019-07-23,
                 * well after the MUR SST base product. Clamp explicitly. */
                minDate: '2019-07-23',
                /* Departure from climatological mean in °C (K-equivalent
                 * for a delta). The live GIBS palette is the GHRSST rainbow
                 * ramp · purple at ≤−3 °C, through blue, cyan, green, yellow
                 * at 0, orange, red, dark red at ≥+3 °C. We provide every
                 * colour stop for the gradient and label only the bounds and
                 * the zero anchor so the tick row stays readable. */
                legend: [
                    { color: '#8B00BB', label: '≤ -3 °C' },
                    { color: '#1E3CFF', label: '' },
                    { color: '#00C8FF', label: '' },
                    { color: '#00FF7F', label: '' },
                    { color: '#FFFF00', label: '0' },
                    { color: '#FFA500', label: '' },
                    { color: '#FF2000', label: '' },
                    { color: '#8B0000', label: '≥ +3 °C' },
                ],
            },
        ],
    },
    {
        id: 'fire',
        label: 'Fire & Hazards',
        description: 'Active wildfires and burn scars.',
        color: '#E55C5C',
        icon: ICONS.fire,
        overlays: [
            {
                id: 'fire_hotspots',
                label: 'Active Fire Hotspots',
                gibsLayer: 'VIIRS_NOAA20_Thermal_Anomalies_375m_All',
                maxNativeZoom: 8,
                wmtsRaster: false,
                satellite: 'NOAA-20 VIIRS',
                resolution: '375 m',
                purpose: 'Every thermal anomaly detected in the past 24 hours.',
                visual: 'Each red point is an active heat source on the ground.',
                dateOffset: 1,
                format: 'png',
            },
            {
                id: 'burn_scars',
                label: 'Burn Scars (false colour)',
                gibsLayer: 'MODIS_Aqua_SurfaceReflectance_Bands721',
                maxNativeZoom: 8,
                satellite: 'Aqua MODIS',
                resolution: '250 m',
                purpose: 'Burned ground, visible through smoke thanks to short-wave infrared.',
                visual: 'Magenta is fresh burn scar, green is healthy vegetation.',
                dateOffset: 1,
                format: 'jpg',
                legendType: 'categorical',
                legend: [
                    { color: '#000000', label: 'Water' },
                    { color: '#32CD32', label: 'Vegetation' },
                    { color: '#9C27B0', label: 'Burn scar' },
                ],
            },
        ],
    },
    {
        id: 'urban',
        label: 'Urban & Surface',
        description: 'Night lights and surface heat.',
        color: '#D88A2E',
        icon: ICONS.urban,
        overlays: [
            {
                id: 'night_lights',
                label: 'Night Lights',
                gibsLayer: 'VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance',
                maxNativeZoom: 8,
                satellite: 'NOAA-20 VIIRS Day/Night Band',
                resolution: '375 m',
                purpose: 'Human activity at night, blackouts and urban sprawl.',
                visual: 'White and yellow mark lit cities, dark areas are unlit.',
                dateOffset: 2,
                format: 'png',
                /* The at-sensor radiance archive on GIBS begins
                 * 2024-03-25 (verified live), much later than the
                 * NOAA-20 mission start. Clamp explicitly. */
                minDate: '2024-03-25',
                /* DNB radiance · nW · cm⁻² · sr⁻¹. Worldview stretches a
                 * logarithmic palette across roughly five orders of
                 * magnitude, so qualitative labels read better than the
                 * raw numbers. */
                legend: [
                    { color: '#000000', label: 'Dark' },
                    { color: '#6A6A6A', label: 'Dim' },
                    { color: '#FFFFFF', label: 'Bright' },
                ],
            },
            {
                id: 'lst_day',
                label: 'Land Surface Temp (Day)',
                gibsLayer: 'VIIRS_NOAA20_Land_Surface_Temp_Day',
                maxNativeZoom: 7,
                satellite: 'NOAA-20 VIIRS',
                resolution: '1 km',
                purpose: 'Daytime surface heat, useful for heat waves and urban islands.',
                visual: 'Purple is sub-zero, green to yellow are temperate, red marks surfaces above 40 °C.',
                dateOffset: 5,
                format: 'png',
                /* VIIRS LST · °C. The Worldview palette is the standard
                 * temperature rainbow ramp · purple at −25 °C, through
                 * blue, cyan, green, yellow, orange, to red at +45 °C. */
                legend: [
                    { color: '#3F0080', label: '-25 °C' },
                    { color: '#1A4FFF', label: '' },
                    { color: '#00CFFF', label: '5 °C' },
                    { color: '#00FF66', label: '' },
                    { color: '#FFFF00', label: '25 °C' },
                    { color: '#FF8C00', label: '' },
                    { color: '#B30000', label: '45 °C' },
                ],
            },
            {
                id: 'lst_night',
                label: 'Land Surface Temp (Night)',
                gibsLayer: 'VIIRS_NOAA20_Land_Surface_Temp_Night',
                maxNativeZoom: 7,
                satellite: 'NOAA-20 VIIRS',
                resolution: '1 km',
                purpose: 'Nighttime heat retained by concrete, the urban heat island.',
                visual: 'Purple at sub-zero, cyan to green for cool surfaces, yellow at residual urban warmth.',
                dateOffset: 5,
                format: 'png',
                /* VIIRS LST night · °C. Same rainbow ramp as the day product
                 * but stretched roughly −25 °C to +30 °C. */
                legend: [
                    { color: '#3F0080', label: '-25 °C' },
                    { color: '#1A4FFF', label: '' },
                    { color: '#00CFFF', label: '0 °C' },
                    { color: '#00FF66', label: '' },
                    { color: '#FFFF00', label: '15 °C' },
                    { color: '#FF8C00', label: '30 °C' },
                ],
            },
        ],
    },
];

/** Flat lookup of every overlay by id. */
export const EO_OVERLAYS: Record<string, { categoryId: string; overlay: EoOverlay }> = (() => {
    const out: Record<string, { categoryId: string; overlay: EoOverlay }> = {};
    for (const c of EO_CATEGORIES) for (const o of c.overlays) out[o.id] = { categoryId: c.id, overlay: o };
    return out;
})();

/** Default layer the EO tool lands on · True Color, never a mute canvas
 * . Consumed by `setActiveTool` in the workspace store. */
export const DEFAULT_EO_OVERLAY_ID = 'true_color';

/** Shapes a catalogue overlay into the workspace store's `EoSelection`
 *  payload · the single producer shape `setEo` accepts, shared by the
 *  store's tool default and the EoLegend drawer picks. */
export function eoSelectionFromOverlay(categoryId: string, overlay: EoOverlay) {
    return {
        categoryId,
        overlayId: overlay.id,
        label: overlay.label,
        gibsLayer: overlay.gibsLayer,
        format: overlay.format,
        dateOffset: overlay.dateOffset,
        isEightDay: overlay.isEightDay,
        legendType: overlay.legendType,
        legend: overlay.legend,
        satellite: overlay.satellite,
        resolution: overlay.resolution,
    };
}

/**
 * Mission start dates for the satellites that feed the catalogue's layers.
 * The key is a substring matched against `EoOverlay.gibsLayer`; the value
 * is the first date the product is reliably available. Sources are the
 * mission operators' own pages.
 */
const MISSION_START_DATES: Array<{ pattern: RegExp; iso: string; label: string }> = [
    { pattern: /VIIRS_NOAA20/,    iso: '2018-01-19', label: 'NOAA-20 VIIRS' },
    { pattern: /OMPS/,            iso: '2012-01-26', label: 'Suomi NPP OMPS' },
    { pattern: /MODIS_Terra/,     iso: '2000-02-24', label: 'Terra MODIS' },
    { pattern: /MODIS_Aqua/,      iso: '2002-07-04', label: 'Aqua MODIS' },
    { pattern: /MODIS_Combined/,  iso: '2001-01-01', label: 'MODIS combined' },
    { pattern: /SMAP_L4/,         iso: '2015-04-13', label: 'NASA SMAP L4' },
    { pattern: /IMERG/,           iso: '2014-06-01', label: 'GPM IMERG' },
    { pattern: /GHRSST_L4_MUR/,   iso: '2002-06-01', label: 'NASA MUR SST' },
];

/* ── TILE MATRIX ──────────────────────────────────────────────────────
 * How far a layer can actually be zoomed is not something to derive. GIBS
 * publishes it, per layer, as the `GoogleMapsCompatible_Level{N}` tile
 * matrix set in its WMTS capabilities, and every overlay in this file now
 * carries the real number in `maxNativeZoom`, read from
 *   https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml
 *.
 *
 * It was being guessed instead, from a regex over the free-text
 * `resolution` string (see `nativeZoomForResolution` below). That guess
 * was right for the fine layers and badly wrong for the coarse ones,
 * always in the same direction · it under-read them, so the map stopped
 * asking for tiles that exist:
 *
 *   Ozone           guessed z2   · GIBS serves z6
 *   Aerosol         guessed z4   · GIBS serves z6
 *   Precipitation   guessed z4   · GIBS serves z6
 *   Soil moisture   guessed z4   · GIBS serves z6
 *   Cloud water     guessed z4   · GIBS serves z7
 *   NDVI            guessed z9   · GIBS serves z8
 *   Night lights    guessed z9   · GIBS serves z8
 *
 * Four of those were being shown at a sixteenth of the detail NASA had
 * already cut tiles for.
 * ───────────────────────────────────────────────────────────────────── */

/**
 * The zoom a layer is genuinely resolved to. Prefers the published tile
 * matrix level; falls back to the estimate below when a layer has not been
 * annotated yet.
 */
export function nativeZoomFor(overlay: EoOverlay): number {
    return overlay.maxNativeZoom ?? nativeZoomForResolution(overlay.resolution);
}

/**
 * A cached WMTS tile template for a layer, or null when GIBS does not
 * publish it as raster tiles.
 *
 * The 2D map used to draw EO through `wms.cgi`, one GetMap per 256px tile.
 * That works, and it means NASA renders every tile of every pan and zoom
 * live, for every visitor, with nothing cached anywhere in between. The
 * WMTS endpoint serves the same imagery from pre-cut tiles behind a CDN.
 * Same pixels, a fraction of the work, and it is the endpoint GIBS asks
 * clients to use.
 *
 * Leaflet substitutes {z}/{y}/{x} wherever they appear, so GIBS' row/col
 * order needs no adapter · only the correct order in the template.
 */
export function wmtsTileUrl(overlay: EoOverlay, dateIso: string): string | null {
    if (overlay.wmtsRaster === false) return null;
    const level = overlay.maxNativeZoom;
    if (!level) return null;
    const ext = overlay.format === 'jpg' ? 'jpg' : 'png';
    return 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/'
        + `${overlay.gibsLayer}/default/${dateIso}`
        + `/GoogleMapsCompatible_Level${level}/{z}/{y}/{x}.${ext}`;
}

/**
 * Estimated native zoom, from the layer's resolution string. Kept as the
 * fallback for a layer with no published level recorded · see the note
 * above. Web-Mercator ground resolution at the equator is ~156543 / 2^z
 * metres per pixel, so a layer at R m/px resolves at z ≈ log2(156543 / R).
 */
export function nativeZoomForResolution(resolution: string): number {
    const m = /([\d.]+)\s*(km|m)/i.exec(resolution || '');
    if (!m) return 7;
    const value = parseFloat(m[1]);
    const metres = /km/i.test(m[2]) ? value * 1000 : value;
    if (!Number.isFinite(metres) || metres <= 0) return 7;
    const z = Math.round(Math.log2(156543 / metres));
    return Math.min(9, Math.max(2, z));
}

/** First date the overlay can be sampled at, considering explicit minDate
 *  and the satellite's mission start. Returns null when neither is known. */
export function layerMinDate(overlay: EoOverlay): string | null {
    if (overlay.minDate) return overlay.minDate;
    for (const m of MISSION_START_DATES) if (m.pattern.test(overlay.gibsLayer)) return m.iso;
    return null;
}

/**
 * Adjusts a user-chosen date to a date the layer can actually be sampled at:
 *  · subtracts the layer's processing-latency offset
 *  · snaps to the start of an 8-day mosaic period when relevant
 *  · clamps to the maximum date when the layer has a known long-term lag
 *  · clamps to the layer's earliest available date when known
 *
 * Returns an ISO date (YYYY-MM-DD).
 */
export function resolveEoDate(overlay: EoOverlay, userDate: string): string {
    const d = new Date(userDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - (overlay.dateOffset ?? 1));

    if (overlay.isEightDay) {
        const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
        const dayOfYear = Math.floor((d.getTime() - startOfYear.getTime()) / 86400000) + 1;
        const periodStart = Math.floor((dayOfYear - 1) / 8) * 8 + 1;
        d.setTime(startOfYear.getTime() + (periodStart - 1) * 86400000);
    }

    // SMAP L4 has a long observation-to-publication delay.
    if (overlay.gibsLayer.includes('SMAP_L4')) {
        const cap = new Date();
        cap.setUTCDate(cap.getUTCDate() - 30);
        if (d > cap) d.setTime(cap.getTime());
    }

    // IGBP land cover is annual and published with a ~2 year lag.
    if (overlay.gibsLayer.includes('IGBP_Land_Cover')) {
        const cap = new Date();
        cap.setUTCFullYear(cap.getUTCFullYear() - 2);
        if (d > cap) d.setTime(cap.getTime());
    }

    // Clamp to the earliest date the layer / mission can answer.
    const minIso = layerMinDate(overlay);
    if (minIso) {
        const min = new Date(minIso + 'T00:00:00Z');
        if (d.getTime() < min.getTime()) d.setTime(min.getTime());
    }

    return d.toISOString().slice(0, 10);
}

/**
 * Describes how the user-chosen date was adjusted for the active layer.
 * Returns the date the snapshot actually uses plus a short, human readable
 * hint when any clamp or shift happened, suitable for inline display next
 * to the date picker. Returns `hint: null` when no adjustment was needed.
 */
export interface EoDateAdjustment {
    resolvedDate: string;
    hint: string | null;
}
export function describeEoDateAdjustment(overlay: EoOverlay, userDate: string): EoDateAdjustment {
    const resolvedDate = resolveEoDate(overlay, userDate);
    const userMs = Date.parse(userDate + 'T00:00:00Z');
    const resolvedMs = Date.parse(resolvedDate + 'T00:00:00Z');
    if (!Number.isFinite(userMs) || !Number.isFinite(resolvedMs)) {
        return { resolvedDate, hint: null };
    }

    /* Requested a date the layer's archive cannot answer · before its
     * earliest snapshot. This is the honest "no imagery for this date"
     * case · the layer simply has nothing for the requested day, so we
     * show the nearest snapshot it does have and say so plainly. */
    const minIso = layerMinDate(overlay);
    if (minIso && userMs < Date.parse(minIso + 'T00:00:00Z')) {
        return {
            resolvedDate,
            hint: `No imagery for this date · nearest available is ${resolvedDate}.`,
        };
    }

    const diffDays = Math.round((userMs - resolvedMs) / 86_400_000);
    if (diffDays <= 0) return { resolvedDate, hint: null };

    /* The 8 day mosaic and the long-latency products (land cover, soil
     * moisture) genuinely have no per-day imagery for the requested
     * date · the served day is the nearest period or the freshest
     * publication. Read that as the honest no-imagery line. Short
     * processing latency (a day or two on a daily product) is a normal
     * freshness shift, phrased softly. */
    const noImageryForDay = overlay.isEightDay
        || overlay.gibsLayer.includes('SMAP_L4')
        || overlay.gibsLayer.includes('IGBP_Land_Cover')
        || diffDays > 14;
    if (noImageryForDay) {
        return {
            resolvedDate,
            hint: `No imagery for this date · nearest available is ${resolvedDate}.`,
        };
    }

    return {
        resolvedDate,
        hint: `Showing ${resolvedDate} (processing latency, ${diffDays} day${diffDays === 1 ? '' : 's'} earlier).`,
    };
}

/**
 * Builds a NASA GIBS WMS GetMap URL that returns a single equirectangular
 * snapshot of the whole Earth at the chosen date and layer. Wider than tall
 * by 2:1 (the projection's native aspect ratio), so it maps cleanly onto
 * three.js's `SphereGeometry`.
 *
 * For PNG layers we composite over Blue Marble so transparent gaps reveal
 * the base globe rather than the world-behind-the-camera; for native JPG
 * layers (true colour, false colour) we request them alone.
 */
/** West, south, east, north · degrees. */
export type EoBbox = [number, number, number, number];

export interface SnapshotOpts {
    /** Area to render. Defaults to the whole world. */
    bbox?: EoBbox;
    /** Pixel width. Height follows the bbox's aspect unless given. */
    width?: number;
    height?: number;
}

/**
 * A single rendered image of a layer over an area.
 *
 * The bbox used to be the literal string '-90,-180,90,180' · the whole
 * planet, always, with no way for a caller to ask for anywhere else. That
 * is fine for the globe's texture, which is the whole planet by
 * definition, and it is why the date comparison could never show a local
 * change: at 560px of panel from a 1024px render, one pixel is about 71km
 * and Spain is fourteen pixels across.
 */
export function gibsSnapshotUrl(overlay: EoOverlay, dateIso: string, opts: number | SnapshotOpts = {}): string {
    /* The old signature took a bare width. Keep it working. */
    const o: SnapshotOpts = typeof opts === 'number' ? { width: opts } : opts;
    const bbox: EoBbox = o.bbox ?? [-180, -90, 180, 90];
    const [w, s, e, n] = bbox;
    const width = o.width ?? 2048;
    /* Match the requested area's aspect, so nothing is stretched. WMS 1.3.0
     * with CRS:EPSG:4326 takes BBOX in lat,lon order · a classic trap, and
     * the reason the original string reads '-90,-180,90,180'. */
    const aspect = Math.abs(e - w) / Math.max(1e-6, Math.abs(n - s));
    const height = o.height ?? Math.max(1, Math.round(width / Math.max(0.05, aspect)));
    const base = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi';
    const layers = overlay.format === 'jpg'
        ? overlay.gibsLayer
        : `BlueMarble_NextGeneration,${overlay.gibsLayer}`;
    const params = new URLSearchParams({
        SERVICE: 'WMS',
        REQUEST: 'GetMap',
        VERSION: '1.3.0',
        LAYERS: layers,
        CRS: 'EPSG:4326',
        BBOX: `${s},${w},${n},${e}`,
        WIDTH: String(width),
        HEIGHT: String(height),
        FORMAT: 'image/jpeg',
        TIME: dateIso,
    });
    return `${base}?${params.toString()}`;
}
