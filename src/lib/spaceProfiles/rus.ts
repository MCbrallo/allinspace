import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';
import { RUS_MANIFEST_2016, RUS_MANIFEST_2017, RUS_MANIFEST_2018, RUS_MANIFEST_2019, RUS_MANIFEST_2020, RUS_MANIFEST_2021, RUS_MANIFEST_2022, RUS_MANIFEST_2023, RUS_MANIFEST_2024, RUS_MANIFEST_2025, RUS_MANIFEST_2026 } from './rus_launches';

export const RUS: SpaceCountryProfile = {
    identity: {
        country_name: 'Russian Federation', iso_alpha3: 'RUS', iso_alpha2: 'RU', region: 'Eurasia',
        agencies: [
            { name: 'Roscosmos State Corporation', acronym: 'Roscosmos', type: 'civil', founded_year: 1992, website: 'https://www.roscosmos.ru/en/' },
            { name: 'Russian Aerospace Forces (VKS)', acronym: 'VKS', type: 'military', founded_year: 2015, website: 'https://eng.mil.ru' },
        ],
        maturity_tag: 'superpower',
        quick_tags: ['launch-capable', 'astronaut-producing', 'heavy-lift', 'deep-space-active', 'spaceport-operator', 'military-significant'],
        summary: 'Russia inherits the Soviet Union\'s legacy as a founding space power. It operates the Soyuz crewed transport, co-manages the ISS, and maintains the Baikonur and Vostochny cosmodromes. Post-2022 geopolitical isolation has reduced international cooperation but domestic ambitions continue.',
        evidence_completeness_pct: 65, source_count_total: 70, source_count_official: 25, last_updated: '2026-03-10',
    },
    economy: {
        annual_budget_usd: 5600000000,
        annual_budget_usd_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'Euroconsult Government Space Programs 2024', url: 'https://www.euroconsult-ec.com/reports/government-space-programs/', tier: 3, vintage: '2024' },
            { name: 'Russian Federal Budget (Roscosmos line)', url: 'https://www.roscosmos.ru/en/', tier: 2, vintage: '2024' },
        ], notes: 'Russian space budget is partially classified. Estimate combines Roscosmos federal allocation (~299B RUB in FY2024, converted at ~90 RUB/USD) and estimated military space spending (VKS). Significant increase from 2018 ($3.9B) driven by ROS station development, GLONASS-K2 replenishment, and wartime military space expansion. Exchange rate volatility affects USD conversion — ruble values are more stable than USD equivalents suggest.' },
        budget_pct_gdp: 0.27,
        budget_series: [
            { year: 2016, usd: 5800000000, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'Relatively high USD value due to favourable exchange rate. FKP 2016-2026 space programme active. 19 launches.',
            } },
            { year: 2017, usd: 4400000000, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'USD value declined due to ruble depreciation. 20 launches. Vostochny cosmodrome first operations.',
            } },
            { year: 2018, usd: 3900000000, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'Continued ruble weakness suppresses USD figure. Real RUB allocation stable. Soyuz MS abort incident (MS-10).',
            } },
            { year: 2019, usd: 4200000000, sector_split: { civil_pct: 50, defense_pct: 40, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'Slight recovery. Spektr-RG launched to L2. GLONASS-K2 development. 25 launches.',
            } },
            { year: 2020, usd: 3800000000, sector_split: { civil_pct: 48, defense_pct: 42, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'COVID-impacted. Only 17 launches. Ruble weakened again. Military space spending classified.',
            } },
            { year: 2021, usd: 4900000000, sector_split: { civil_pct: 48, defense_pct: 42, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'Significant increase. Nauka module launched to ISS. Anti-satellite test (Nudol). 25 launches.',
            } },
            { year: 2022, usd: 4100000000, sector_split: { civil_pct: 40, defense_pct: 52, commercial_pct: 8, is_approximate: true }, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'Post-invasion sanctions hit. ESA severed ExoMars cooperation. OneWeb launches cancelled. Ruble volatile but RUB allocation increased.',
            } },
            { year: 2023, usd: 5100000000, sector_split: { civil_pct: 35, defense_pct: 58, commercial_pct: 7, is_approximate: true }, detail: {
                source_name: 'Euroconsult / Russian Federal Budget (Roscosmos line)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'Estimate. Russian space budget partially classified. Combines Roscosmos federal allocation and estimated military space spending. 2022-23 exchange rate volatility significantly affects USD conversion.',
            } },
            { year: 2024, usd: 5400000000, sector_split: { civil_pct: 25, defense_pct: 68, commercial_pct: 7, is_approximate: true }, detail: {
                source_name: 'Russian Federal Budget 2024 (Roscosmos appropriation)',
                source_url: 'https://www.roscosmos.ru/en/',
                notes: 'Roscosmos received ~299 billion RUB in federal funding. Military space classified. USD conversion at average 2024 rate (~90 RUB/USD).',
            } },
            { year: 2025, usd: 5500000000, sector_split: { civil_pct: 22, defense_pct: 72, commercial_pct: 6, is_approximate: true }, detail: {
                source_name: 'National space budget — 2025',
                source_url: 'https://www.roscosmos.ru',
                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',
            } },
            { year: 2026, usd: 5600000000, sector_split: { civil_pct: 20, defense_pct: 75, commercial_pct: 5, is_approximate: true }, detail: {
                source_name: 'Euroconsult estimate / Russian Federal Budget 2025',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Projected. Russian government increased space allocations for ISS successor (ROS) development and GLONASS replenishment.',
            } },
        ],
        sector_breakdown: { civil_pct: 45, defense_pct: 45, commercial_pct: 10, split_visibility: 'opaque' },
        sector_breakdown_meta: { provenance: 'curated_note', confidence: 'low', sources: [
            { name: 'Euroconsult Government Space Programs 2024', url: 'https://www.euroconsult-ec.com/reports/government-space-programs/', tier: 2, vintage: '2024' }
        ], notes: 'Civil-military split is heavily estimated. Military space spending classified.' },
        human_capital: { total_workforce: 250000, workforce_note: 'Estimated; includes Roscosmos enterprises (Energia, Khrunichev, ISS Reshetnev, Progress).' },
        human_capital_meta: { provenance: 'structured_secondary', confidence: 'low', sources: [
            { name: 'OECD Space Economy', url: 'https://doi.org/10.1787/c5996201-en', tier: 2, vintage: '2022' },
        ] },
    },
    orbital_assets: {
        total_active_satellites: 230,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'UCS Satellite Database (2023 baseline)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'GLONASS-IAC Status (24 operational)', url: 'https://www.glonass-iac.ru/en/', tier: 1, vintage: '2026-Q1' },
        ], notes: 'Relatively stable fleet. GLONASS: 24 operational. Military reconnaissance growing slowly. Sfera broadband constellation planned but not yet deployed.' },
        registered_objects_unoosa: 3800,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ] },
        by_orbit: { LEO: 135, MEO: 26, GEO: 55, HEO: 14 },
        by_purpose: [
            { category: 'Communications', count: 52 }, { category: 'Earth Observation', count: 32 },
            { category: 'Navigation / PNT', count: 26 }, { category: 'Military / ISR', count: 68 },
            { category: 'Scientific', count: 14 }, { category: 'Meteorological', count: 12 },
            { category: 'Technology Demo', count: 15 }, { category: 'Other', count: 11 },
        ],
        by_operator: { government: 100, commercial: 42, military: 76, academic: 12 },
        global_share_pct: 1.1,
        methodology_note: 'Russia has 3,800 registered objects (Soviet legacy) but only ~230 active satellites. GLONASS (24) dominates MEO. Military ISR fleet is classified; count estimated from open tracking data.',
    },
    launch: {
        total_historical_launches: 3422,
        annual_series: [
            { year: 2016, total: 17, success: 16, failure: 1, partial: 0, manifest: RUS_MANIFEST_2016 },
            { year: 2017, total: 19, success: 17, failure: 1, partial: 1, manifest: RUS_MANIFEST_2017 },
            { year: 2018, total: 17, success: 16, failure: 1, partial: 0, manifest: RUS_MANIFEST_2018 },
            { year: 2019, total: 22, success: 22, failure: 0, partial: 0, manifest: RUS_MANIFEST_2019 },
            { year: 2020, total: 15, success: 15, failure: 0, partial: 0, manifest: RUS_MANIFEST_2020 },
            { year: 2021, total: 24, success: 23, failure: 1, partial: 0, manifest: RUS_MANIFEST_2021 },
            { year: 2022, total: 21, success: 21, failure: 0, partial: 0, manifest: RUS_MANIFEST_2022 },
            { year: 2023, total: 19, success: 19, failure: 0, partial: 0, manifest: RUS_MANIFEST_2023 },
            { year: 2024, total: 17, success: 17, failure: 0, partial: 0, manifest: RUS_MANIFEST_2024 },
            { year: 2025, total: 17, success: 17, failure: 0, partial: 0, notes: 'Full-year 2025: 17 successful launches. Stable cadence. Soyuz-2 workhorse. Angara A5 operational.' , manifest: RUS_MANIFEST_2025 },
            { year: 2026, total: 14, success: 14, failure: 0, partial: 0, manifest: RUS_MANIFEST_2026, notes: 'Q1 2026 YTD (through March 31). Soyuz-2 crew rotation and military payloads.' },
        ],
        annual_series_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'Launch Library 2 API', url: 'https://thespacedevs.com/llapi', tier: 3, vintage: '2026' },
            { name: 'Roscosmos Press Releases', url: 'https://www.roscosmos.ru/en/', tier: 1, vintage: '2026-Q1' },
        ], notes: '2025 full-year: 17 Russian launches (all successful). 2026 Q1 YTD: 4. Post-sanctions cadence stabilized at ~17/year, down from 25 pre-2022.' },
        success_rate_pct: 93.8,
        vehicles: [
            { name: 'Soyuz-2', operator: 'Roscosmos / TsSKB-Progress', status: 'active', vehicle_class: 'medium', reusability: 'expendable', payload_leo_kg: 8200, first_flight_year: 2004, annual_cadence: 14 },
            { name: 'Proton-M', operator: 'Roscosmos / Khrunichev', status: 'active', vehicle_class: 'heavy', reusability: 'expendable', payload_leo_kg: 23000, first_flight_year: 2001, annual_cadence: 2 },
            { name: 'Angara A5', operator: 'Roscosmos / Khrunichev', status: 'active', vehicle_class: 'heavy', reusability: 'expendable', payload_leo_kg: 24500, first_flight_year: 2014, annual_cadence: 1 },
        ],
        sites: [
            { name: 'Baikonur Cosmodrome', status: 'active', latitude: 45.9650, longitude: 63.3050, range_type: 'orbital', operators: ['Roscosmos'], inclination_note: 'Leased from Kazakhstan. ISS crew launches, GTO' },
            { name: 'Vostochny Cosmodrome', status: 'active', latitude: 51.8840, longitude: 128.3340, range_type: 'orbital', operators: ['Roscosmos'], inclination_note: 'Russia\'s new sovereign cosmodrome in Far East' },
            { name: 'Plesetsk Cosmodrome', status: 'active', latitude: 62.9275, longitude: 40.5775, range_type: 'orbital', operators: ['VKS'], inclination_note: 'Military launches; polar/SSO orbits' },
        ],
        industrial_readiness: 'sovereign-launch',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'Sputnik 1', year: 1957, type: 'Technology Demo', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'First artificial satellite. Launched the Space Age on 4 October 1957.' },
        { name: 'Vostok 1 (Yuri Gagarin)', year: 1961, type: 'Human Spaceflight', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'First human spaceflight. Yuri Gagarin orbited Earth on 12 April 1961.' },
        { name: 'Voskhod 2 (First EVA)', year: 1965, type: 'Human Spaceflight', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'Alexei Leonov conducted the first spacewalk (EVA) on 18 March 1965, lasting 12 minutes.' },
        { name: 'Luna 16 (First Robotic Sample Return)', year: 1970, type: 'Lunar Sample Return', target: 'Moon', status: 'Completed', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'First automated return of lunar soil. Retrieved 101 grams from Mare Fecunditatis.' },
        { name: 'Venera 7–14 (Venus Landers)', year: 1970, end_year: 1982, type: 'Planetary Science', target: 'Venus', status: 'Completed', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'First soft landings on another planet. Venera 7 (1970) returned data from Venus surface. Venera 13 sent first color images.' },
        { name: 'Salyut / Almaz Stations', year: 1971, end_year: 1986, type: 'Human Spaceflight', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'World\'s first space stations. Salyut 1 (1971) to Salyut 7 (1986) pioneered long-duration spaceflight.' },
        { name: 'Mir Space Station', year: 1986, end_year: 2001, type: 'Human Spaceflight', target: 'LEO', status: 'Completed (deorbited 2001)', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'First modular space station. Operated 15 years, hosted international crews. Record single stay: 437 days (Polyakov).' },
        { name: 'Luna 25', year: 2023, type: 'Lunar Exploration', target: 'Moon', status: 'Failed (crash)', era: 'past_iconic', source_url: 'https://www.roscosmos.ru/en/', description: 'First Russian lunar mission in 47 years. Lost during orbital insertion in August 2023.' },
        // ── Current Active ──
        { name: 'GLONASS Navigation System', year: 1982, type: 'Navigation / PNT', target: 'MEO', status: 'Operational (24 satellites)', era: 'current_active', source_url: 'https://www.glonass-iac.ru/en/', description: 'Russia\'s global navigation system. Full constellation of 24 satellites providing global coverage.' },
        { name: 'International Space Station (Russian Segment)', year: 1998, type: 'Human Spaceflight', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.roscosmos.ru/en/', description: 'Russia provides Zarya, Zvezda, Nauka modules and Soyuz/Progress crew/cargo transport.', partners: ['USA', 'ESA', 'Japan', 'Canada'] },
        { name: 'Soyuz Crewed Transport', year: 1967, type: 'Human Spaceflight', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.roscosmos.ru/en/', description: 'World\'s most-launched crewed spacecraft family. Over 150 crewed flights since 1967.' },
        { name: 'Spektr-RG', year: 2019, type: 'Astrophysics', target: 'Sun-Earth L2', status: 'Active (ART-XC only)', era: 'current_active', source_url: 'https://www.roscosmos.ru/en/', description: 'X-ray observatory at L2. eROSITA instrument (German) was deactivated post-2022; ART-XC continues.', partners: ['Germany (suspended)'] },
        // ── Future ──
        { name: 'Orel (Oryol) Crewed Spacecraft', year: 2028, type: 'Human Spaceflight', target: 'LEO/Lunar', status: 'In development', era: 'confirmed_future', source_url: 'https://www.roscosmos.ru/en/', description: 'Next-generation crewed spacecraft to replace Soyuz. Designed for lunar missions.' },
        { name: 'Russian Orbital Station (ROS)', year: 2030, type: 'Human Spaceflight', target: 'LEO', status: 'Proposed', era: 'proposed_future', source_url: 'https://www.roscosmos.ru/en/', description: 'Planned Russian national space station to replace ISS participation after 2028.' },
        { name: 'ILRS (International Lunar Research Station)', year: 2030, type: 'Lunar Base', target: 'Moon', status: 'Proposed', era: 'proposed_future', source_url: 'https://www.roscosmos.ru/en/', description: 'Joint China-Russia lunar base programme. Robotic phase starting ~2030, crewed phase ~2035.', partners: ['China'] },
    ],
    international_programs: {
        memberships: ['ISS', 'COPUOS', 'CEOS', 'IADC'],
        flagship_contributions: [
            { program: 'ISS', role: 'Co-lead; operates Russian Orbital Segment, provides Soyuz/Progress transport', source_url: 'https://www.roscosmos.ru/en/' },
            { program: 'ILRS', role: 'Co-lead with CNSA', source_url: 'https://www.roscosmos.ru/en/' },
        ],
    },
};
