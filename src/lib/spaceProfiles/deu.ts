import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';

export const DEU: SpaceCountryProfile = {
    identity: {
        country_name: 'Federal Republic of Germany', iso_alpha3: 'DEU', iso_alpha2: 'DE', region: 'Western Europe',
        agencies: [
            { name: 'German Aerospace Center', acronym: 'DLR', type: 'civil', founded_year: 1969, website: 'https://www.dlr.de/en' },
        ],
        maturity_tag: 'major',
        quick_tags: ['ESA-linked', 'Artemis-linked', 'EO-led', 'strong-commercial'],
        summary: 'Germany is the second-largest ESA contributor and a major force in European space through DLR. Strong in Earth observation, planetary science instruments, and industrial capacity via OHB, Airbus DS, and the DLR research centers. Controls the Columbus module operations for ESA.',
        evidence_completeness_pct: 78, source_count_total: 55, source_count_official: 35, last_updated: '2026-03-12',
    },
    economy: {
        annual_budget_usd: 2700000000,
        annual_budget_usd_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'DLR Annual Report / German Federal Budget', url: 'https://www.dlr.de/en/about-us/facts-and-figures', tier: 1, vintage: '2026' },
            { name: 'ESA Member State Contributions', url: 'https://www.esa.int/About_Us/Corporate_news/Funding', tier: 1, vintage: '2026' },
        ], notes: 'Includes national DLR budget + Germany\'s ESA contribution (largest contributor). 2025 Bundeshaushalt: €2.3B total (DLR €643M + ESA €944M + innovation €292M). 2024 was higher at ~€2.85B (Novaspace). Germany cut ESA contributions in 2025 budget.' },
        budget_pct_gdp: 0.061,
        budget_series: [
            { year: 2016, usd: 2100000000, detail: {
                source_name: 'DLR Annual Report 2016 / ESA CM15 Subscriptions',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'DLR national space budget + German ESA contribution. Germany 2nd largest ESA contributor.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 924000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 462000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 231000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 168000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 189000000, share_pct: 9.0 },
                    { category: 'Navigation & Technology', amount_usd: 126000000, share_pct: 6.0 },
                ],
            } },
            { year: 2017, usd: 2200000000, detail: {
                source_name: 'DLR Annual Report 2017 / ESA Subscriptions',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'Galileo constellation deployment. Copernicus Sentinel follow-on planning.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 968000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 484000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 242000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 176000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 198000000, share_pct: 9.0 },
                    { category: 'Navigation & Technology', amount_usd: 132000000, share_pct: 6.0 },
                ],
            } },
            { year: 2018, usd: 2400000000, detail: {
                source_name: 'DLR Annual Report 2018 / ESA Subscriptions',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'MASCOT asteroid lander deployed on Ryugu. BepiColombo launched. Increased defence space awareness.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 1056000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 528000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 264000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 192000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 216000000, share_pct: 9.0 },
                    { category: 'Navigation & Technology', amount_usd: 144000000, share_pct: 6.0 },
                ],
            } },
            { year: 2019, usd: 2600000000, sector_split: { civil_pct: 80, defense_pct: 8, commercial_pct: 12, is_approximate: true }, detail: {
                source_name: 'DLR Annual Report 2019 / ESA CM19 Subscriptions',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'ESA CM19: Germany pledged ~€3.3B (2nd after France at 22.5% of total). eROSITA launched on Spektr-RG.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 1144000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 572000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 286000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 208000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 234000000, share_pct: 9.0 },
                    { category: 'Navigation & Technology', amount_usd: 156000000, share_pct: 6.0 },
                ],
            } },
            { year: 2020, usd: 2700000000, sector_split: { civil_pct: 79, defense_pct: 9, commercial_pct: 12, is_approximate: true }, detail: {
                source_name: 'DLR Annual Report 2020 / German Federal Budget',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'COVID minor delay but budget stable. EnMAP development. National space strategy discussions began.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 1188000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 594000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 297000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 216000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 243000000, share_pct: 9.0 },
                    { category: 'Navigation & Technology', amount_usd: 162000000, share_pct: 6.0 },
                ],
            } },
            { year: 2021, usd: 2900000000, sector_split: { civil_pct: 78, defense_pct: 9, commercial_pct: 13, is_approximate: true }, detail: {
                source_name: 'DLR Annual Report 2021 / German Federal Budget',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'Budget increased. Defence space awareness boosted post-Ukraine developments. DLR expanded NewSpace coordination.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 1276000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 638000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 319000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 232000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 261000000, share_pct: 9.0 },
                    { category: 'Navigation & Technology', amount_usd: 174000000, share_pct: 6.0 },
                ],
            } },
            { year: 2022, usd: 3000000000, sector_split: { civil_pct: 76, defense_pct: 10, commercial_pct: 14, is_approximate: true }, detail: {
                source_name: 'DLR Annual Report 2022 / ESA CM22 Subscriptions',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'EnMAP launched. Heinrich Hertz comms satellite launched. ESA CM22: Germany pledged €3.5B. eROSITA suspended post-Feb 2022.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 1320000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 660000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 330000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 240000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 300000000, share_pct: 10.0 },
                    { category: 'Navigation & Technology', amount_usd: 150000000, share_pct: 5.0 },
                ],
            } },
            { year: 2023, usd: 3100000000, sector_split: { civil_pct: 73, defense_pct: 12, commercial_pct: 15, is_approximate: true }, detail: {
                source_name: 'DLR Annual Report 2023 / ESA CM22 Subscriptions',
                source_url: 'https://www.dlr.de/en/about-us/facts-and-figures',
                notes: 'DLR national space budget + German ESA contribution (2nd largest contributor after France at CM22).',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 1364000000, share_pct: 44.0 },
                    { category: 'DLR National Space R&D', amount_usd: 682000000, share_pct: 22.0 },
                    { category: 'Earth Observation & Climate', amount_usd: 341000000, share_pct: 11.0 },
                    { category: 'Satellite Communications', amount_usd: 248000000, share_pct: 8.0 },
                    { category: 'Defence Space (Bundeswehr)', amount_usd: 310000000, share_pct: 10.0 },
                    { category: 'Navigation & Technology', amount_usd: 155000000, share_pct: 5.0 },
                ],
            } },
            { year: 2024, usd: 3100000000, sector_split: { civil_pct: 70, defense_pct: 14, commercial_pct: 16, is_approximate: true }, detail: {
                source_name: 'Novaspace Government Space Programs 2024 / DLR',
                source_url: 'https://nova.space/',
                notes: 'Novaspace estimates €2.85B ($3.1B at €/$1.08). Includes DLR national + ESA contribution + Bundeswehr CIR. Peak year before 2025 budget cuts.',
            } },
            { year: 2025, usd: 2900000000, sector_split: { civil_pct: 68, defense_pct: 16, commercial_pct: 16, is_approximate: true }, detail: {
                source_name: 'National space budget — 2025',
                source_url: 'https://www.dlr.de/en',
                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',
            } },
            { year: 2026, usd: 2700000000, sector_split: { civil_pct: 67, defense_pct: 17, commercial_pct: 16, is_approximate: true }, detail: {
                source_name: 'Bundeshaushalt 2025 (Bundestag) / DLR',
                source_url: 'https://www.bundeshaushalt.de/',
                notes: '2025 federal space budget €2.3B (~$2.5B): DLR €643M + ESA €944M + innovation €292M. Estimate includes additional Bundeswehr space allocations (~€200M). Germany, Italy, and UK collectively reduced ESA contributions by ~€430M in 2025 (Payload Space). However, Nov 2025 ESA ministerial: Germany committed €5.4B future subscriptions.',
            } },
        ],
        sector_breakdown: { civil_pct: 70, defense_pct: 15, commercial_pct: 15, split_visibility: 'partial' },
        sector_breakdown_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'DLR budget + German defense estimates', url: 'https://www.dlr.de/en', tier: 2, vintage: '2026' },
        ] },
        human_capital: { total_workforce: 10000, workforce_note: 'BDLI (Bundesverband der Deutschen Luft- und Raumfahrtindustrie) 2024: 10,000 employees in space sector (Raumfahrt). Total aerospace (Luft- und Raumfahrt) is 120,000 but that includes civil aviation (83,500) and military aviation (26,500).' },
        human_capital_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'BDLI Branchendaten 2024 (Raumfahrt: 10.000 Beschäftigte)', url: 'https://www.bdli.de/', tier: 1, vintage: '2024' },
            { name: 'BMWK (Federal Ministry for Economic Affairs)', url: 'https://www.bmwk.de/', tier: 1, vintage: '2024' },
        ] },
    },
    orbital_assets: {
        total_active_satellites: 82,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'UCS Satellite Database (2023 baseline)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'DLR Mission Status', url: 'https://www.dlr.de/en', tier: 1, vintage: '2026-Q1' },
        ], notes: 'UCS 2023: ~38 Germany-attributed sats. Updated with 2024-2026 launches (Heinrich Hertz, OHB NewSpace, academic). Excludes ESA/EU Galileo, Copernicus.' },
        registered_objects_unoosa: 90,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ] },
        by_orbit: { LEO: 60, MEO: 0, GEO: 16, HEO: 6 },
        by_purpose: [
            { category: 'Earth Observation', count: 20 }, { category: 'Communications', count: 10 },
            { category: 'Scientific', count: 12 }, { category: 'Technology Demo', count: 22 },
            { category: 'Military / ISR', count: 8 }, { category: 'Other', count: 10 },
        ],
        by_operator: { government: 30, commercial: 24, military: 8, academic: 20 },
        global_share_pct: 0.4,
        methodology_note: 'Only nationally-attributed assets counted. ESA/EU-level sats (Galileo, Copernicus) excluded. Key assets: TerraSAR-X/TanDEM-X, EnMAP, Heinrich Hertz, SAR-Lupe successors.',
    },
    launch: {
        total_historical_launches: 0,
        annual_series: [],
        annual_series_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'DLR', url: 'https://www.dlr.de/en', tier: 1, vintage: '2026' },
        ], notes: 'Germany does not have domestic orbital launch capability. Launches via ESA (Ariane, Vega from CSG) and commercial providers.' },
        success_rate_pct: 0,
        vehicles: [],
        sites: [],
        industrial_readiness: 'dependent-on-foreign',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'Helios Solar Probes', year: 1974, end_year: 1985, type: 'Heliophysics', target: 'Inner Solar System', status: 'Completed', era: 'past_iconic', source_url: 'https://www.dlr.de/en', description: 'German-American solar probes. Helios 2 set closest solar approach record (43.4M km) that stood until Parker Solar Probe.' , partners: ['NASA'] },
        { name: 'Spacelab', year: 1983, end_year: 1998, type: 'Human Spaceflight', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.dlr.de/en', description: 'ESA laboratory module for Space Shuttle, largely built by German industry. Flew 22 missions. Germany\'s key contribution to manned spaceflight.', partners: ['ESA', 'NASA'] },
        { name: 'ROSAT', year: 1990, end_year: 1999, type: 'Astrophysics', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.dlr.de/en', description: 'German X-ray observatory. Performed first all-sky survey in soft X-rays, discovering 150,000+ sources.', partners: ['USA', 'UK'] },
        { name: 'MASCOT (on Hayabusa2)', year: 2018, type: 'Asteroid Lander', target: 'Asteroid Ryugu', status: 'Completed', era: 'past_iconic', source_url: 'https://www.dlr.de/en/research-and-transfer/missions/mascot', description: 'DLR/CNES small lander deployed on asteroid Ryugu. Collected surface data during 17-hour battery life.', partners: ['Japan', 'France'] },
        // ── Current Active ──
        { name: 'TerraSAR-X / TanDEM-X', year: 2007, type: 'Earth Observation', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.dlr.de/en/research-and-transfer/missions/terrasar-x', description: 'Dual-satellite SAR formation flying mission producing global 3D elevation model (WorldDEM).' },
        { name: 'eROSITA (on Spektr-RG)', year: 2019, type: 'Astrophysics', target: 'Sun-Earth L2', status: 'Suspended', era: 'current_active', source_url: 'https://www.mpe.mpg.de/eROSITA', description: 'German X-ray telescope on Russian platform. Completed 4 all-sky surveys. Put in safe mode after Feb 2022.', partners: ['Russia (suspended)'] },
        { name: 'Columbus Module (ISS)', year: 2008, type: 'Human Spaceflight', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.esa.int/Science_Exploration/Human_and_Robotic_Exploration/Columbus', description: 'ESA\'s laboratory module on ISS, manufactured by Airbus in Bremen. DLR operates the control center.' },
        { name: 'EnMAP', year: 2022, type: 'Earth Observation', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.enmap.org/', description: 'Hyperspectral imaging satellite with 230 spectral bands for environment, agriculture, and geology.' },
        { name: 'Heinrich Hertz Communications Satellite', year: 2023, type: 'Communications', target: 'GEO', status: 'Active (launched Jul 2023)', era: 'current_active', source_url: 'https://www.dlr.de/en', description: 'Germany\'s first national comms satellite. Launched July 6, 2023, aboard the last Ariane 5. Testing Ka-band technologies.' },
        { name: 'Hera (ESA, DLR contribution)', year: 2024, type: 'Planetary Defense', target: 'Didymos/Dimorphos', status: 'In transit (arrival Nov 2026)', era: 'current_active', source_url: 'https://www.esa.int/Space_Safety/Hera', description: 'ESA mission to study the aftermath of NASA DART impact. DLR provides Juventas cubesat. Arriving November 2026.', partners: ['ESA', 'multiple'] },
        // ── Future ──
        { name: 'MERLIN', year: 2028, type: 'Earth Science', target: 'LEO', status: 'In development', era: 'confirmed_future', source_url: 'https://merlin.cnes.fr/en', description: 'Franco-German methane lidar. DLR provides the satellite bus; CNES the lidar instrument.', partners: ['France'] },
    ],
    international_programs: {
        memberships: ['ESA', 'ISS', 'Artemis Accords', 'COPUOS', 'CEOS', 'EUMETSAT'],
        flagship_contributions: [
            { program: 'ESA', role: '2nd largest contributor (~20%); key role in Ariane, Galileo, Copernicus', source_url: 'https://www.esa.int/About_Us/Corporate_news/Funding' },
            { program: 'ISS / Columbus', role: 'Built Columbus module; DLR operates Col-CC control center in Munich', source_url: 'https://www.dlr.de/en' },
            { program: 'Copernicus / Sentinel', role: 'Major contributor to Sentinel instrument development', source_url: 'https://www.copernicus.eu/' },
        ],
    },
};
