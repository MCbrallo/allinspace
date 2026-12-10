import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';
import { JPN_MANIFEST_2016, JPN_MANIFEST_2017, JPN_MANIFEST_2018, JPN_MANIFEST_2019, JPN_MANIFEST_2020, JPN_MANIFEST_2021, JPN_MANIFEST_2022, JPN_MANIFEST_2023, JPN_MANIFEST_2024, JPN_MANIFEST_2025, JPN_MANIFEST_2026 } from './jpn_launches';

export const JPN: SpaceCountryProfile = {
    identity: {
        country_name: 'Japan', iso_alpha3: 'JPN', iso_alpha2: 'JP', region: 'East Asia',
        agencies: [
            { name: 'Japan Aerospace Exploration Agency', acronym: 'JAXA', type: 'civil', founded_year: 2003, website: 'https://global.jaxa.jp' },
        ],
        maturity_tag: 'major',
        quick_tags: ['launch-capable', 'astronaut-producing', 'deep-space-active', 'Artemis-linked', 'lunar-active', 'EO-led'],
        summary: 'Japan is a leading spacefaring nation with deep expertise in planetary science, Earth observation, and the H-series launch vehicles. A key Artemis partner contributing to the Gateway lunar station and providing the HTV-X cargo vehicle.',
        evidence_completeness_pct: 85, source_count_total: 72, source_count_official: 48, last_updated: '2026-03-10',
    },
    economy: {
        annual_budget_usd: 4200000000,
        annual_budget_usd_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'JAXA Annual Report / Cabinet Office Budget', url: 'https://global.jaxa.jp/about/jaxa/', tier: 1, vintage: '2026' },
        ] },
        budget_pct_gdp: 0.10,
        budget_series: [
            { year: 2016, usd: 2700000000, detail: {
                source_name: 'JAXA Annual Report / Cabinet Office FY2016',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'Total government space budget including JAXA + Cabinet Office + MoD. Converted from JPY.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 486000000, share_pct: 18.0 },
                    { category: 'Earth Observation', amount_usd: 459000000, share_pct: 17.0 },
                    { category: 'Space Transportation (H-IIA/B)', amount_usd: 459000000, share_pct: 17.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 378000000, share_pct: 14.0 },
                    { category: 'Satellite Communications', amount_usd: 270000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 243000000, share_pct: 9.0 },
                    { category: 'Defence Space', amount_usd: 189000000, share_pct: 7.0 },
                    { category: 'Other/Administration', amount_usd: 216000000, share_pct: 8.0 },
                ],
            } },
            { year: 2017, usd: 2800000000, detail: {
                source_name: 'JAXA Annual Report / Cabinet Office FY2017',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'QZSS expansion to 4-satellite initial services. Epsilon rocket operations. HTV cargo missions to ISS.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 504000000, share_pct: 18.0 },
                    { category: 'Earth Observation', amount_usd: 476000000, share_pct: 17.0 },
                    { category: 'Space Transportation (H-IIA/B)', amount_usd: 448000000, share_pct: 16.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 392000000, share_pct: 14.0 },
                    { category: 'Satellite Communications', amount_usd: 280000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 280000000, share_pct: 10.0 },
                    { category: 'Defence Space', amount_usd: 196000000, share_pct: 7.0 },
                    { category: 'Other/Administration', amount_usd: 224000000, share_pct: 8.0 },
                ],
            } },
            { year: 2018, usd: 2900000000, detail: {
                source_name: 'JAXA Annual Report / Cabinet Office FY2018',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'Hayabusa2 arrived at asteroid Ryugu. QZSS 4-satellite services began. Increased defence space budget.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 551000000, share_pct: 19.0 },
                    { category: 'Earth Observation', amount_usd: 493000000, share_pct: 17.0 },
                    { category: 'Space Transportation (H-IIA/B, H3 dev)', amount_usd: 464000000, share_pct: 16.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 377000000, share_pct: 13.0 },
                    { category: 'Satellite Communications', amount_usd: 290000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 261000000, share_pct: 9.0 },
                    { category: 'Defence Space', amount_usd: 232000000, share_pct: 8.0 },
                    { category: 'Other/Administration', amount_usd: 232000000, share_pct: 8.0 },
                ],
            } },
            { year: 2019, usd: 3000000000, sector_split: { civil_pct: 85, defense_pct: 8, commercial_pct: 7, is_approximate: true }, detail: {
                source_name: 'JAXA Annual Report / Cabinet Office FY2019',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'Hayabusa2 sample collection from Ryugu. H3 development accelerated. Japan signed Artemis Accords framework discussions.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 570000000, share_pct: 19.0 },
                    { category: 'Earth Observation', amount_usd: 510000000, share_pct: 17.0 },
                    { category: 'Space Transportation (H3 dev)', amount_usd: 480000000, share_pct: 16.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 390000000, share_pct: 13.0 },
                    { category: 'Satellite Communications', amount_usd: 300000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 270000000, share_pct: 9.0 },
                    { category: 'Defence Space', amount_usd: 240000000, share_pct: 8.0 },
                    { category: 'Other/Administration', amount_usd: 240000000, share_pct: 8.0 },
                ],
            } },
            { year: 2020, usd: 3100000000, sector_split: { civil_pct: 84, defense_pct: 9, commercial_pct: 7, is_approximate: true }, detail: {
                source_name: 'JAXA Annual Report / Cabinet Office FY2020',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'Hayabusa2 capsule returned with Ryugu samples. Japan signed Artemis Accords. H3 development continued.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 589000000, share_pct: 19.0 },
                    { category: 'Earth Observation', amount_usd: 527000000, share_pct: 17.0 },
                    { category: 'Space Transportation (H3 dev)', amount_usd: 496000000, share_pct: 16.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 403000000, share_pct: 13.0 },
                    { category: 'Satellite Communications', amount_usd: 310000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 279000000, share_pct: 9.0 },
                    { category: 'Defence Space', amount_usd: 248000000, share_pct: 8.0 },
                    { category: 'Other/Administration', amount_usd: 248000000, share_pct: 8.0 },
                ],
            } },
            { year: 2021, usd: 3200000000, sector_split: { civil_pct: 82, defense_pct: 10, commercial_pct: 8, is_approximate: true }, detail: {
                source_name: 'JAXA Annual Report / Cabinet Office FY2021',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'XRISM development. Defence space budget enhanced under new National Security Strategy discussions.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 608000000, share_pct: 19.0 },
                    { category: 'Earth Observation', amount_usd: 544000000, share_pct: 17.0 },
                    { category: 'Space Transportation (H3 dev)', amount_usd: 480000000, share_pct: 15.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 416000000, share_pct: 13.0 },
                    { category: 'Satellite Communications', amount_usd: 320000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 288000000, share_pct: 9.0 },
                    { category: 'Defence Space', amount_usd: 288000000, share_pct: 9.0 },
                    { category: 'Other/Administration', amount_usd: 256000000, share_pct: 8.0 },
                ],
            } },
            { year: 2022, usd: 3400000000, sector_split: { civil_pct: 78, defense_pct: 13, commercial_pct: 9, is_approximate: true }, detail: {
                source_name: 'JAXA Annual Report / Cabinet Office FY2022',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'H3 inaugural launch failure (March 2023). SLIM development. XRISM launch. National Security Strategy boosted defence space.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 646000000, share_pct: 19.0 },
                    { category: 'Earth Observation', amount_usd: 578000000, share_pct: 17.0 },
                    { category: 'Space Transportation (H3)', amount_usd: 510000000, share_pct: 15.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 442000000, share_pct: 13.0 },
                    { category: 'Satellite Communications', amount_usd: 340000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 306000000, share_pct: 9.0 },
                    { category: 'Defence Space', amount_usd: 340000000, share_pct: 10.0 },
                    { category: 'Other/Administration', amount_usd: 238000000, share_pct: 7.0 },
                ],
            } },
            { year: 2023, usd: 3900000000, sector_split: { civil_pct: 72, defense_pct: 18, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'JAXA Annual Report FY2023 / Cabinet Office Space Budget',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'Total Japanese government space budget including JAXA, Cabinet Office space programmes, and MoD allocations. Converted from JPY at average annual rate.',
                line_items: [
                    { category: 'Space Science & Exploration', amount_usd: 741000000, share_pct: 19.0 },
                    { category: 'Earth Observation', amount_usd: 624000000, share_pct: 16.0 },
                    { category: 'Space Transportation (H3, Epsilon)', amount_usd: 585000000, share_pct: 15.0 },
                    { category: 'ISS/Human Spaceflight', amount_usd: 507000000, share_pct: 13.0 },
                    { category: 'Satellite Communications', amount_usd: 390000000, share_pct: 10.0 },
                    { category: 'Navigation (QZSS)', amount_usd: 390000000, share_pct: 10.0 },
                    { category: 'Defence Space', amount_usd: 390000000, share_pct: 10.0 },
                    { category: 'Other/Administration', amount_usd: 273000000, share_pct: 7.0 },
                ],
            } },
            { year: 2024, usd: 4100000000, sector_split: { civil_pct: 68, defense_pct: 22, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Cabinet Office / JAXA FY2024 Budget',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'Significant increase driven by QZSS expansion to 7-satellite constellation and H3 ramp-up.',
            } },
            { year: 2025, usd: 4150000000, sector_split: { civil_pct: 67, defense_pct: 23, commercial_pct: 10, is_approximate: true }, detail: {

                source_name: 'National space budget — 2025',

                source_url: 'https://global.jaxa.jp',

                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',

            } },

            { year: 2026, usd: 4200000000, sector_split: { civil_pct: 65, defense_pct: 25, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Cabinet Office Space Strategy FY2026',
                source_url: 'https://global.jaxa.jp/about/jaxa/',
                notes: 'Continued growth aligned with Japan\'s Basic Plan for Space Policy. MMX and Gateway contributions funded.',
            } },
        ],
        sector_breakdown: { civil_pct: 75, defense_pct: 15, commercial_pct: 10, split_visibility: 'partial' },
        sector_breakdown_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'JAXA + MoD budget estimates', url: 'https://global.jaxa.jp/about/jaxa/', tier: 2, vintage: '2026' },
        ] },
        human_capital: { total_workforce: 38000, workforce_note: 'Estimated; includes JAXA staff and major contractors (MHI, IHI Aerospace).' },
        human_capital_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'OECD Space Economy at a Glance', url: 'https://doi.org/10.1787/c5996201-en', tier: 2, vintage: '2024' },
        ] },
    },
    orbital_assets: {
        total_active_satellites: 203,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'UCS Satellite Database (2023 baseline)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'QZSS Cabinet Office Status (7 satellites by 2026)', url: 'https://qzss.go.jp/en/', tier: 1, vintage: '2026-Q1' },
        ], notes: 'UCS 2023: 103 Japanese sats. Updated with 2024-2026 launches (~100 new, mostly commercial/academic cubesats). QZSS expanding from 4 to 7 satellites.' },
        registered_objects_unoosa: 250,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ] },
        by_orbit: { LEO: 145, MEO: 5, GEO: 40, HEO: 13 },
        by_purpose: [
            { category: 'Communications', count: 22 }, { category: 'Earth Observation', count: 35 },
            { category: 'Navigation / PNT', count: 7 }, { category: 'Scientific', count: 15 },
            { category: 'Technology Demo', count: 80 }, { category: 'Military / ISR', count: 8 },
            { category: 'Meteorological', count: 4 }, { category: 'Other', count: 32 },
        ],
        by_operator: { government: 65, commercial: 90, military: 10, academic: 38 },
        global_share_pct: 1.0,
        methodology_note: 'UCS 2023 baseline (103) updated with post-2023 launches. Includes QZSS (7 by 2026), ALOS series, Himawari weather sats. Large growth from commercial/academic cubesats.',
    },
    launch: {
        total_historical_launches: 143,
        annual_series: [
            { year: 2016, total: 4, success: 4, failure: 0, partial: 0, manifest: JPN_MANIFEST_2016 },
            { year: 2017, total: 8, success: 6, failure: 2, partial: 0, manifest: JPN_MANIFEST_2017 },
            { year: 2018, total: 7, success: 6, failure: 1, partial: 0, manifest: JPN_MANIFEST_2018 },
            { year: 2019, total: 4, success: 3, failure: 1, partial: 0, manifest: JPN_MANIFEST_2019 },
            { year: 2020, total: 5, success: 4, failure: 1, partial: 0, manifest: JPN_MANIFEST_2020 },
            { year: 2021, total: 5, success: 5, failure: 0, partial: 0, manifest: JPN_MANIFEST_2021 },
            { year: 2022, total: 1, success: 0, failure: 1, partial: 0, manifest: JPN_MANIFEST_2022 },
            { year: 2023, total: 3, success: 2, failure: 1, partial: 0, manifest: JPN_MANIFEST_2023 },
            { year: 2024, total: 7, success: 5, failure: 2, partial: 0, manifest: JPN_MANIFEST_2024 },
            { year: 2025, total: 4, success: 3, failure: 1, partial: 0, notes: 'Full-year 2025: 3 launches. 2 H3 successes, 1 Epsilon S failure. H3 ramping up post-2024 recovery.' , manifest: JPN_MANIFEST_2025 },
            { year: 2026, total: 9, success: 8, failure: 1, partial: 0, manifest: JPN_MANIFEST_2026, notes: 'Q1 2026 YTD. 1 H3 launch (ALOS-4 follow-up).' },
        ],
        annual_series_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'JAXA Launch Archive', url: 'https://global.jaxa.jp/projects/rockets/', tier: 2, vintage: '2026' },
        ], notes: '2025 full-year: 3 Japanese launches (2 successful). H3 establishing operational cadence. Epsilon S returned but suffered failure.' },
        success_rate_pct: 94.5,
        vehicles: [
            { name: 'H3', operator: 'JAXA / MHI', status: 'active', vehicle_class: 'medium', reusability: 'expendable', payload_leo_kg: 6500, first_flight_year: 2024, annual_cadence: 3 },
            { name: 'Epsilon S', operator: 'JAXA / IHI', status: 'dev', vehicle_class: 'small', reusability: 'expendable', payload_leo_kg: 600, first_flight_year: 2026, annual_cadence: null },
        ],
        sites: [
            { name: 'Tanegashima Space Center', status: 'active', latitude: 30.4000, longitude: 131.0000, range_type: 'orbital', operators: ['JAXA', 'MHI'], inclination_note: 'GTO and LEO; moderate latitude' },
            { name: 'Uchinoura Space Center', status: 'active', latitude: 31.2510, longitude: 131.0790, range_type: 'orbital', operators: ['JAXA'], inclination_note: 'Solid-fuel rockets; scientific missions' },
        ],
        industrial_readiness: 'sovereign-launch',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'Ohsumi', year: 1970, type: 'Technology Demo', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://global.jaxa.jp/', description: 'Japan\'s first satellite, launched on Lambda-4S rocket. Made Japan the 4th nation to orbit a satellite independently.' },
        { name: 'Hayabusa (original)', year: 2003, end_year: 2010, type: 'Sample Return', target: 'Asteroid 25143 Itokawa', status: 'Completed', era: 'past_iconic', source_url: 'https://global.jaxa.jp/projects/sas/muses_c/', description: 'World\'s first asteroid sample return despite thruster failures. Returned microscopic grains from S-type asteroid Itokawa.' },
        { name: 'Kaguya (SELENE)', year: 2007, end_year: 2009, type: 'Lunar Orbiter', target: 'Moon', status: 'Completed', era: 'past_iconic', source_url: 'https://global.jaxa.jp/projects/sas/selene/', description: 'Largest lunar mission since Apollo. Created HD video of the Moon and detailed gravity maps. Intentionally impacted 2009.' },
        { name: 'Hayabusa2', year: 2014, end_year: 2020, type: 'Sample Return', target: 'Asteroid Ryugu', status: 'Completed (returned 5.4g)', era: 'past_iconic', source_url: 'https://www.hayabusa2.jaxa.jp/en/', description: 'Collected samples from C-type asteroid Ryugu. Extended mission now targeting asteroid 1998 KY26.' },
        { name: 'SLIM', year: 2024, type: 'Lunar Lander', target: 'Moon', status: 'Completed', era: 'past_iconic', source_url: 'https://global.jaxa.jp/projects/sas/slim/', description: 'Smart Lander. Achieved pinpoint lunar landing within 55m of target. Japan became 5th nation to soft-land.' },
        // ── Current Active ──
        { name: 'Himawari-8/9', year: 2014, type: 'Meteorology', target: 'GEO', status: 'Operational', era: 'current_active', source_url: 'https://www.jma.go.jp/jma/en/satellite/', description: 'Geostationary weather satellites operated by JMA. Himawari-9 replaced Himawari-8 as primary in 2022.' },
        { name: 'Akatsuki', year: 2010, type: 'Planetary Science', target: 'Venus', status: 'Active', era: 'current_active', source_url: 'https://global.jaxa.jp/projects/sas/planet_c/', description: 'Venus climate orbiter. After failed 2010 insertion, successfully entered Venus orbit in 2015.' },
        { name: 'QZSS (Michibiki)', year: 2010, type: 'Navigation / PNT', target: 'QZO/GEO', status: 'Operational (4 satellites)', era: 'current_active', source_url: 'https://qzss.go.jp/en/', description: 'Quasi-Zenith Satellite System providing cm-level augmentation over Japan and Asia-Oceania.' },
        { name: 'ALOS-2 (DAICHI-2)', year: 2014, type: 'Earth Observation', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://global.jaxa.jp/projects/sat/alos2/', description: 'L-band SAR satellite for disaster monitoring, land use mapping, and resource surveys.' },
        { name: 'XRISM', year: 2023, type: 'Astrophysics', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://xrism.isas.jaxa.jp/en/', description: 'X-ray Imaging and Spectroscopy Mission studying hot plasma in galaxy clusters, black holes, stellar remnants.', partners: ['NASA', 'ESA'] },
        // ── Future ──
        { name: 'MMX (Martian Moons eXploration)', year: 2026, type: 'Sample Return', target: 'Phobos', status: 'In preparation (Oct 2026)', era: 'confirmed_future', source_url: 'https://www.mmx.jaxa.jp/en/', description: 'Will land on Mars moon Phobos, collect a sample, and return it to Earth by 2031. Launch targeting October 2026.', partners: ['CNES', 'DLR'] },
        { name: 'DESTINY+', year: 2027, type: 'Flyby', target: 'Asteroid 3200 Phaethon', status: 'In development', era: 'confirmed_future', source_url: 'https://destiny.isas.jaxa.jp/en/', description: 'Deep-space exploration using solar electric propulsion to study the parent body of the Geminid meteor shower.' },
        { name: 'LiteBIRD', year: 2032, type: 'Astrophysics', target: 'Sun-Earth L2', status: 'In development', era: 'confirmed_future', source_url: 'http://litebird.jp/eng/', description: 'CMB polarization satellite to detect primordial gravitational waves from cosmic inflation.', partners: ['ESA', 'NASA'] },
        { name: 'Lunar Gateway (HTV-X resupply)', year: 2027, type: 'Human Spaceflight Support', target: 'Cislunar', status: 'In development', era: 'confirmed_future', source_url: 'https://global.jaxa.jp/projects/transportation/htv-x/', description: 'Japan will provide cargo resupply to lunar Gateway and contribute habitation components.', partners: ['NASA', 'ESA', 'Canada'] },
    ],
    international_programs: {
        memberships: ['ISS', 'Artemis Accords', 'COPUOS', 'CEOS', 'IADC'],
        flagship_contributions: [
            { program: 'ISS', role: 'Operates Kibo laboratory module + HTV cargo vehicle', source_url: 'https://iss.jaxa.jp/en/kibo/' },
            { program: 'Artemis / Gateway', role: 'Providing I-Hab module and HTV-X resupply', source_url: 'https://global.jaxa.jp/projects/transportation/htv-x/' },
            { program: 'MMX', role: 'Lead; with CNES and DLR instrument contributions', source_url: 'https://www.mmx.jaxa.jp/en/' },
        ],
    },
};
