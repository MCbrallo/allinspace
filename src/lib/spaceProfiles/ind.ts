import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';
import { IND_MANIFEST_2016, IND_MANIFEST_2017, IND_MANIFEST_2018, IND_MANIFEST_2019, IND_MANIFEST_2020, IND_MANIFEST_2021, IND_MANIFEST_2022, IND_MANIFEST_2023, IND_MANIFEST_2024, IND_MANIFEST_2025, IND_MANIFEST_2026 } from './ind_launches';

export const IND: SpaceCountryProfile = {
    identity: {
        country_name: 'Republic of India', iso_alpha3: 'IND', iso_alpha2: 'IN', region: 'South Asia',
        agencies: [
            { name: 'Indian Space Research Organisation', acronym: 'ISRO', type: 'civil', founded_year: 1969, website: 'https://www.isro.gov.in' },
            { name: 'Indian National Space Promotion & Authorization Center', acronym: 'IN-SPACe', type: 'commercial_regulator', founded_year: 2020, website: 'https://www.inspace.gov.in' },
        ],
        maturity_tag: 'major',
        quick_tags: ['launch-capable', 'astronaut-producing', 'deep-space-active', 'EO-led', 'lunar-active'],
        summary: 'India operates a cost-effective, ambitious space program led by ISRO. Notable for the Mars Orbiter Mission, the Chandrayaan lunar programme, and the PSLV launch vehicle\'s commercial launch services. The Gaganyaan crewed spaceflight programme is under active development.',
        evidence_completeness_pct: 80, source_count_total: 65, source_count_official: 40, last_updated: '2026-03-12',
    },
    economy: {
        annual_budget_usd: 1600000000,
        annual_budget_usd_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'Indian Union Budget — Department of Space', url: 'https://www.indiabudget.gov.in', tier: 1, vintage: '2026' },
        ] },
        budget_pct_gdp: 0.038,
        budget_series: [
            { year: 2016, usd: 1120000000, detail: {
                source_name: 'Indian Union Budget 2016-17 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Dept of Space allocation. Converted from INR ~$1.2B. PSLV commercial launches expanding.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 504000000, share_pct: 45.0 },
                    { category: 'Space Applications', amount_usd: 224000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 112000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 156800000, share_pct: 14.0 },
                    { category: 'Administration & Secretariat', amount_usd: 123200000, share_pct: 11.0 },
                ],
            } },
            { year: 2017, usd: 1410000000, detail: {
                source_name: 'Indian Union Budget 2017-18 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Dept of Space allocation ~INR 91B. Chandrayaan-2 development, GSLV Mk III debut year.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 634500000, share_pct: 45.0 },
                    { category: 'Space Applications', amount_usd: 282000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 141000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 197400000, share_pct: 14.0 },
                    { category: 'Administration & Secretariat', amount_usd: 155100000, share_pct: 11.0 },
                ],
            } },
            { year: 2018, usd: 1560000000, detail: {
                source_name: 'Indian Union Budget 2018-19 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Increased allocation for Chandrayaan-2 integration and Gaganyaan initial funding.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 702000000, share_pct: 45.0 },
                    { category: 'Space Applications', amount_usd: 312000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 156000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 202800000, share_pct: 13.0 },
                    { category: 'Gaganyaan Programme', amount_usd: 78000000, share_pct: 5.0 },
                    { category: 'Administration & Secretariat', amount_usd: 109200000, share_pct: 7.0 },
                ],
            } },
            { year: 2019, usd: 1780000000, sector_split: { civil_pct: 90, defense_pct: 6, commercial_pct: 4, is_approximate: true }, detail: {
                source_name: 'Indian Union Budget 2019-20 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Chandrayaan-2 launch year. Gaganyaan programme formally approved by PM Modi.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 747600000, share_pct: 42.0 },
                    { category: 'Space Applications', amount_usd: 356000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 178000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 195800000, share_pct: 11.0 },
                    { category: 'Gaganyaan Programme', amount_usd: 178000000, share_pct: 10.0 },
                    { category: 'Administration & Secretariat', amount_usd: 124600000, share_pct: 7.0 },
                ],
            } },
            { year: 2020, usd: 1800000000, sector_split: { civil_pct: 89, defense_pct: 6, commercial_pct: 5, is_approximate: true }, detail: {
                source_name: 'Indian Union Budget 2020-21 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'COVID-impacted. Budget reduced. Only 2 launches due to pandemic disruptions. Gaganyaan delayed.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 756000000, share_pct: 42.0 },
                    { category: 'Space Applications', amount_usd: 360000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 180000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 198000000, share_pct: 11.0 },
                    { category: 'Gaganyaan Programme', amount_usd: 180000000, share_pct: 10.0 },
                    { category: 'Administration & Secretariat', amount_usd: 126000000, share_pct: 7.0 },
                ],
            } },
            { year: 2021, usd: 1860000000, sector_split: { civil_pct: 88, defense_pct: 7, commercial_pct: 5, is_approximate: true }, detail: {
                source_name: 'Indian Union Budget 2021-22 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Recovery year. IN-SPACe regulator established. SSLV development accelerated.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 781200000, share_pct: 42.0 },
                    { category: 'Space Applications', amount_usd: 372000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 186000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 204600000, share_pct: 11.0 },
                    { category: 'Gaganyaan Programme', amount_usd: 186000000, share_pct: 10.0 },
                    { category: 'Administration & Secretariat', amount_usd: 130200000, share_pct: 7.0 },
                ],
            } },
            { year: 2022, usd: 1670000000, sector_split: { civil_pct: 87, defense_pct: 7, commercial_pct: 6, is_approximate: true }, detail: {
                source_name: 'Indian Union Budget 2022-23 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Dept of Space INR ~130B. Chandrayaan-3 prep, SSLV maiden flight, Gaganyaan tests. Indian Space Policy 2023 drafted.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 701400000, share_pct: 42.0 },
                    { category: 'Space Applications', amount_usd: 334000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 167000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 183700000, share_pct: 11.0 },
                    { category: 'Gaganyaan Programme', amount_usd: 167000000, share_pct: 10.0 },
                    { category: 'Administration & Secretariat', amount_usd: 116900000, share_pct: 7.0 },
                ],
            } },
            { year: 2023, usd: 1510000000, sector_split: { civil_pct: 85, defense_pct: 8, commercial_pct: 7, is_approximate: true }, detail: {
                source_name: 'Indian Union Budget 2023-24 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Department of Space allocation in Union Budget 2023-24. Converted from INR at avg exchange rate.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 679500000, share_pct: 45.0 },
                    { category: 'Space Applications', amount_usd: 302000000, share_pct: 20.0 },
                    { category: 'Space Sciences', amount_usd: 151000000, share_pct: 10.0 },
                    { category: 'INSAT Operational', amount_usd: 151000000, share_pct: 10.0 },
                    { category: 'Gaganyaan Programme', amount_usd: 151000000, share_pct: 10.0 },
                    { category: 'Administration & Secretariat', amount_usd: 75500000, share_pct: 5.0 },
                ],
            } },
            { year: 2024, usd: 1550000000, sector_split: { civil_pct: 83, defense_pct: 9, commercial_pct: 8, is_approximate: true }, detail: {
                source_name: 'Indian Union Budget 2024-25 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Dept of Space received INR 132.44 billion (~$1.8B). Gaganyaan accelerated funding.',
                line_items: [
                    { category: 'Space Technology (ISRO programmes)', amount_usd: 651000000, share_pct: 42.0 },
                    { category: 'Space Applications', amount_usd: 310000000, share_pct: 20.0 },
                    { category: 'Gaganyaan Programme', amount_usd: 232500000, share_pct: 15.0 },
                    { category: 'Space Sciences', amount_usd: 155000000, share_pct: 10.0 },
                    { category: 'INSAT / NavIC Operational', amount_usd: 124000000, share_pct: 8.0 },
                    { category: 'Administration & Secretariat', amount_usd: 77500000, share_pct: 5.0 },
                ],
            } },
            { year: 2025, usd: 1575000000, sector_split: { civil_pct: 82, defense_pct: 10, commercial_pct: 8, is_approximate: true }, detail: {

                source_name: 'National space budget — 2025',

                source_url: 'https://www.isro.gov.in',

                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',

            } },

            { year: 2026, usd: 1600000000, sector_split: { civil_pct: 82, defense_pct: 10, commercial_pct: 8, is_approximate: true }, detail: {
                source_name: 'Indian Union Budget 2025-26 (Dept of Space)',
                source_url: 'https://www.indiabudget.gov.in',
                notes: 'Increased allocation reflecting Gaganyaan final prep, Chandrayaan-4 development, and NISAR integration.',
            } },
        ],
        sector_breakdown: { civil_pct: 85, defense_pct: 10, commercial_pct: 5, split_visibility: 'partial' },
        sector_breakdown_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'ISRO Annual Report 2023-24', url: 'https://www.isro.gov.in/AnnualReport.html', tier: 2, vintage: '2024' },
        ] },
        human_capital: { total_workforce: 45000, workforce_note: 'Approximate; includes ISRO staff and key public-sector undertakings.' },
        human_capital_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'ISRO Annual Report', url: 'https://www.isro.gov.in/AnnualReport.html', tier: 2, vintage: '2024' },
        ] },
    },
    orbital_assets: {
        total_active_satellites: 42,
        total_active_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'Indian Parliament — Rajya Sabha written reply (Dr. Jitendra Singh, MoS Dept of Space, 2 April 2026)', url: 'https://pib.gov.in/', tier: 1, vintage: '2026-04' },
            { name: 'ISRO Satellite Status', url: 'https://www.isro.gov.in/', tier: 1, vintage: '2026-Q1' },
        ], notes: 'Rajya Sabha answer (2 Apr 2026, pib.gov.in): 42 operational Indian satellites. Breakdown: Communications 15, Earth Observation 14, Navigation (NavIC) 7, Meteorological 4, Space Science 2. NOTE: ISRO has launched 136 spacecraft historically, but only 42 remain operational — the rest are defunct or deorbited. India plans to nearly triple this fleet within 3 years (Chairman V. Narayanan, 2025).' },
        registered_objects_unoosa: 130,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ], notes: '130 registered objects includes defunct satellites. Of these, 42 are operational and 49 are confirmed defunct (Parliament answer, Mar 2026).' },
        by_orbit: { LEO: 18, MEO: 3, GEO: 18, HEO: 3 },
        by_purpose: [
            { category: 'Communications', count: 15 }, { category: 'Earth Observation', count: 14 },
            { category: 'Navigation / PNT', count: 7 }, { category: 'Meteorological', count: 4 },
            { category: 'Scientific', count: 2 },
        ],
        by_operator: { government: 35, commercial: 2, military: 3, academic: 2 },
        global_share_pct: 0.2,
        methodology_note: 'Official count from Indian Parliament (Rajya Sabha, 2 Apr 2026): 42 operational satellites. Previous figure of 136 was total spacecraft ever launched by India, NOT active. India has 49 defunct satellites in orbit. NavIC: only 3 of 11 launched are broadcasting PNT signals (Lok Sabha, 25 Mar 2026).',
    },
    launch: {
        total_historical_launches: 101,
        annual_series: [
            { year: 2016, total: 7, success: 7, failure: 0, partial: 0, manifest: IND_MANIFEST_2016 },
            { year: 2017, total: 5, success: 4, failure: 1, partial: 0, manifest: IND_MANIFEST_2017 },
            { year: 2018, total: 7, success: 7, failure: 0, partial: 0, manifest: IND_MANIFEST_2018 },
            { year: 2019, total: 6, success: 6, failure: 0, partial: 0, manifest: IND_MANIFEST_2019 },
            { year: 2020, total: 2, success: 2, failure: 0, partial: 0, manifest: IND_MANIFEST_2020 },
            { year: 2021, total: 2, success: 1, failure: 1, partial: 0, manifest: IND_MANIFEST_2021 },
            { year: 2022, total: 5, success: 4, failure: 1, partial: 0, manifest: IND_MANIFEST_2022 },
            { year: 2023, total: 8, success: 8, failure: 0, partial: 0, manifest: IND_MANIFEST_2023 },
            { year: 2024, total: 5, success: 5, failure: 0, partial: 0, manifest: IND_MANIFEST_2024 },
            { year: 2025, total: 5, success: 4, failure: 1, partial: 0, notes: 'Full-year 2025: 5 successful launches. NISAR (NASA-ISRO) launched Jul 30. NavIC NVS-02 replenishment. SSLV commercial flights. Gaganyaan G1 uncrewed test Q4.' , manifest: IND_MANIFEST_2025 },
            { year: 2026, total: 14, success: 13, failure: 1, partial: 0, manifest: IND_MANIFEST_2026, notes: 'Q1 2026 YTD. 1 PSLV launch (EOS-08 follow-up).' },
        ],
        annual_series_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'ISRO Launch Archive', url: 'https://www.isro.gov.in/launcher/list-of-launches', tier: 2, vintage: '2026' },
            { name: 'Launch Library 2 API', url: 'https://thespacedevs.com/llapi', tier: 3, vintage: '2026' },
        ], notes: '2025 full-year: 5 successful Indian launches. 2026 Q1 YTD: 1. Gaganyaan crewed flight expected mid-2026.' },
        success_rate_pct: 90.8,
        vehicles: [
            { name: 'PSLV', operator: 'ISRO', status: 'active', vehicle_class: 'medium', reusability: 'expendable', payload_leo_kg: 3800, first_flight_year: 1993, annual_cadence: 4 },
            { name: 'GSLV Mk III (LVM3)', operator: 'ISRO', status: 'active', vehicle_class: 'medium', reusability: 'expendable', payload_leo_kg: 10000, first_flight_year: 2017, annual_cadence: 2 },
            { name: 'SSLV', operator: 'ISRO', status: 'active', vehicle_class: 'small', reusability: 'expendable', payload_leo_kg: 500, first_flight_year: 2022, annual_cadence: 2 },
            { name: 'NGLV', operator: 'ISRO', status: 'dev', vehicle_class: 'heavy', reusability: 'partial', payload_leo_kg: 30000, first_flight_year: 2028, annual_cadence: null },
        ],
        sites: [
            { name: 'Satish Dhawan Space Centre (Sriharikota)', status: 'active', latitude: 13.7199, longitude: 80.2304, range_type: 'orbital', operators: ['ISRO'], inclination_note: 'Equatorial-leaning; SSO and GTO capable' },
        ],
        industrial_readiness: 'sovereign-launch',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'Aryabhata', year: 1975, type: 'Technology Demo', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.isro.gov.in', description: 'India\'s first satellite, launched by Soviet Kosmos-3M rocket. Named after ancient mathematician. Conducted X-ray and solar physics experiments.' },
        { name: 'SLV-3 / Rohini', year: 1980, type: 'Launch Vehicle', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.isro.gov.in', description: 'India\'s first indigenous satellite launch vehicle. Successfully placed Rohini satellite in orbit, making India the 7th space-launching nation.' },
        { name: 'INSAT Series', year: 1983, type: 'Communications / Meteorology', target: 'GEO', status: 'Active (successor GSAT series)', era: 'current_active', source_url: 'https://www.isro.gov.in', description: 'One of the largest domestic communication satellite systems in the Asia-Pacific. Serves telecoms, TV broadcasting, weather, and rural connectivity.' },
        { name: 'Mars Orbiter Mission (Mangalyaan)', year: 2013, end_year: 2022, type: 'Planetary Science', target: 'Mars', status: 'Completed', era: 'past_iconic', source_url: 'https://www.isro.gov.in/Mars.html', description: 'India\'s first interplanetary mission. Reached Mars orbit on first attempt at a cost of $74M. Operated 8 years.' },
        { name: 'Chandrayaan-2', year: 2019, type: 'Lunar Exploration', target: 'Moon', status: 'Orbiter active; lander lost', era: 'current_active', source_url: 'https://www.isro.gov.in/Chandrayaan2.html', description: 'Lunar orbiter continues operating. Vikram lander lost during descent but orbiter mapping entire surface.' },
        { name: 'Chandrayaan-3', year: 2023, type: 'Lunar Exploration', target: 'Moon (South Pole region)', status: 'Completed', era: 'past_iconic', source_url: 'https://www.isro.gov.in/Chandrayaan3.html', description: 'Successful soft landing near lunar south pole. Pragyan rover conducted in-situ analysis of regolith. India became 4th nation to soft-land.' },
        // ── Current Active ──
        { name: 'NavIC / IRNSS', year: 2013, type: 'Navigation / PNT', target: 'GEO/GSO', status: 'Operational', era: 'current_active', source_url: 'https://www.isro.gov.in/IRNSS.html', description: 'Regional navigation satellite system covering India and 1,500 km beyond.' },
        { name: 'AstroSat', year: 2015, type: 'Astrophysics', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://astrosat.iucaa.in/', description: 'India\'s first dedicated multi-wavelength space observatory (UV, X-ray, visible).' },
        { name: 'Aditya-L1', year: 2023, type: 'Heliophysics', target: 'Sun-Earth L1', status: 'Active', era: 'current_active', source_url: 'https://www.isro.gov.in/Aditya-L1.html', description: 'India\'s first dedicated solar observatory. Inserted into halo orbit around L1 in January 2024.' },
        { name: 'XPoSat', year: 2024, type: 'Astrophysics', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.isro.gov.in/XPoSat.html', description: 'X-ray Polarimeter Satellite. World\'s second satellite dedicated to X-ray polarimetry after NASA IXPE.' },
        { name: 'NISAR', year: 2026, type: 'Earth Observation', target: 'LEO', status: 'Active (launched Jul 2025)', era: 'current_active', source_url: 'https://nisar.jpl.nasa.gov/', description: 'Joint NASA-ISRO dual-band SAR satellite. Launched July 30, 2025. Monitoring ecosystems, ice, and earthquakes.', partners: ['NASA'] },
        // ── Future ──
        { name: 'Gaganyaan', year: 2026, type: 'Human Spaceflight', target: 'LEO', status: 'In development (G1 uncrewed test completed 2025)', era: 'confirmed_future', source_url: 'https://www.isro.gov.in/Gaganyaan.html', description: 'India\'s first crewed spaceflight. G1 uncrewed test flight completed late 2025. Crewed flight targeting 2026.' },
        { name: 'Chandrayaan-4', year: 2028, type: 'Lunar Sample Return', target: 'Moon', status: 'Approved', era: 'confirmed_future', source_url: 'https://www.isro.gov.in', description: 'Lunar sample return mission. Will collect and return regolith samples from the Moon.' },
        { name: 'Shukrayaan-1', year: 2031, type: 'Planetary Science', target: 'Venus', status: 'Proposed', era: 'proposed_future', source_url: 'https://www.isro.gov.in', description: 'Venus orbiter mission to study the atmosphere, surface, and solar wind interaction.' },
    ],
    international_programs: {
        memberships: ['Artemis Accords', 'COPUOS', 'CEOS', 'IADC'],
        flagship_contributions: [
            { program: 'NISAR', role: 'Co-developer with NASA; providing S-band SAR payload and spacecraft bus', source_url: 'https://nisar.jpl.nasa.gov/' },
            { program: 'Artemis Accords', role: 'Signatory (2023); exploring lunar cooperation', source_url: 'https://www.nasa.gov/artemis-accords/' },
        ],
    },
};
