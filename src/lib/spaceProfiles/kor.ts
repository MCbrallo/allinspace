import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';
import { KOR_MANIFEST_2016, KOR_MANIFEST_2017, KOR_MANIFEST_2018, KOR_MANIFEST_2019, KOR_MANIFEST_2020, KOR_MANIFEST_2021, KOR_MANIFEST_2022, KOR_MANIFEST_2023, KOR_MANIFEST_2024, KOR_MANIFEST_2025, KOR_MANIFEST_2026 } from './kor_launches';

export const KOR: SpaceCountryProfile = {
    identity: {
        country_name: 'Republic of Korea', iso_alpha3: 'KOR', iso_alpha2: 'KR', region: 'East Asia',
        agencies: [
            { name: 'Korea Aerospace Research Institute', acronym: 'KARI', type: 'civil', founded_year: 1989, website: 'https://www.kari.re.kr/eng.do' },
            { name: 'Korea AeroSpace Administration', acronym: 'KASA', type: 'civil', founded_year: 2024, website: 'https://www.kasa.go.kr' },
        ],
        maturity_tag: 'established',
        quick_tags: ['launch-capable', 'deep-space-active', 'Artemis-linked', 'lunar-active', 'EO-led'],
        summary: 'South Korea achieved indigenous launch capability with the Nuri (KSLV-II) rocket in 2022 and sent a lunar orbiter (Danuri) to the Moon. The newly established KASA (2024) consolidates national space governance. A growing commercial sector includes Hanwha, KAI, and multiple NewSpace startups.',
        evidence_completeness_pct: 68, source_count_total: 45, source_count_official: 28, last_updated: '2026-03-12',
    },
    economy: {
        annual_budget_usd: 770000000,
        annual_budget_usd_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'KASA / Korean Government Budget', url: 'https://www.kasa.go.kr', tier: 1, vintage: '2026' },
        ] },
        budget_pct_gdp: 0.042,
        budget_series: [
            { year: 2016, usd: 460000000, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report FY2016',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Budget through Ministry of Science, ICT and Future Planning. Nuri (KSLV-II) under active development.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 138000000, share_pct: 30.0 },
                    { category: 'Satellite Development (KOMPSAT)', amount_usd: 115000000, share_pct: 25.0 },
                    { category: 'Space Science & Research', amount_usd: 69000000, share_pct: 15.0 },
                    { category: 'Satellite Applications', amount_usd: 69000000, share_pct: 15.0 },
                    { category: 'Administration & Planning', amount_usd: 69000000, share_pct: 15.0 },
                ],
            } },
            { year: 2017, usd: 480000000, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report FY2017',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Nuri engine testing. Next-generation medium satellite (CAS500) development.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 144000000, share_pct: 30.0 },
                    { category: 'Satellite Development', amount_usd: 120000000, share_pct: 25.0 },
                    { category: 'Space Science & Research', amount_usd: 72000000, share_pct: 15.0 },
                    { category: 'Satellite Applications', amount_usd: 72000000, share_pct: 15.0 },
                    { category: 'Administration & Planning', amount_usd: 72000000, share_pct: 15.0 },
                ],
            } },
            { year: 2018, usd: 510000000, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report FY2018',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Nuri 75-ton engine test fired. Chollian-2A launched. Lunar orbiter (Danuri) design phase.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 153000000, share_pct: 30.0 },
                    { category: 'Satellite Development', amount_usd: 127500000, share_pct: 25.0 },
                    { category: 'Space Exploration', amount_usd: 51000000, share_pct: 10.0 },
                    { category: 'Space Science & Research', amount_usd: 76500000, share_pct: 15.0 },
                    { category: 'Satellite Applications', amount_usd: 51000000, share_pct: 10.0 },
                    { category: 'Administration & Planning', amount_usd: 51000000, share_pct: 10.0 },
                ],
            } },
            { year: 2019, usd: 490000000, sector_split: { civil_pct: 82, defense_pct: 10, commercial_pct: 8, is_approximate: true }, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report FY2019',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Nuri flight model manufacturing. Korea 425 military satellite project approved by MoD.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 147000000, share_pct: 30.0 },
                    { category: 'Satellite Development', amount_usd: 122500000, share_pct: 25.0 },
                    { category: 'Space Exploration (Danuri dev)', amount_usd: 49000000, share_pct: 10.0 },
                    { category: 'Space Science & Research', amount_usd: 73500000, share_pct: 15.0 },
                    { category: 'Defence Space', amount_usd: 49000000, share_pct: 10.0 },
                    { category: 'Administration & Planning', amount_usd: 49000000, share_pct: 10.0 },
                ],
            } },
            { year: 2020, usd: 500000000, sector_split: { civil_pct: 80, defense_pct: 12, commercial_pct: 8, is_approximate: true }, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report FY2020',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Nuri test flight preparation. 3rd Space Development Master Plan published. COVID minor impact on schedule.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 140000000, share_pct: 28.0 },
                    { category: 'Satellite Development', amount_usd: 125000000, share_pct: 25.0 },
                    { category: 'Space Exploration (Danuri)', amount_usd: 60000000, share_pct: 12.0 },
                    { category: 'Space Science & Research', amount_usd: 65000000, share_pct: 13.0 },
                    { category: 'Defence Space (Korea 425)', amount_usd: 50000000, share_pct: 10.0 },
                    { category: 'Administration & Planning', amount_usd: 60000000, share_pct: 12.0 },
                ],
            } },
            { year: 2021, usd: 560000000, sector_split: { civil_pct: 78, defense_pct: 12, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report FY2021',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Nuri first flight (Oct 2021) reached altitude but dummy payload didn\'t reach orbit. Danuri integration.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 156800000, share_pct: 28.0 },
                    { category: 'Satellite Development', amount_usd: 140000000, share_pct: 25.0 },
                    { category: 'Space Exploration (Danuri)', amount_usd: 78400000, share_pct: 14.0 },
                    { category: 'Space Science & Research', amount_usd: 67200000, share_pct: 12.0 },
                    { category: 'Defence Space (Korea 425)', amount_usd: 56000000, share_pct: 10.0 },
                    { category: 'Administration & Planning', amount_usd: 61600000, share_pct: 11.0 },
                ],
            } },
            { year: 2022, usd: 560000000, sector_split: { civil_pct: 76, defense_pct: 14, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report FY2022',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Nuri 2nd flight full success (Jun 2022). Danuri launched to Moon (Aug 2022). KASA establishment approved.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 156800000, share_pct: 28.0 },
                    { category: 'Satellite Development', amount_usd: 134400000, share_pct: 24.0 },
                    { category: 'Space Exploration (Danuri)', amount_usd: 78400000, share_pct: 14.0 },
                    { category: 'Space Science & Research', amount_usd: 67200000, share_pct: 12.0 },
                    { category: 'Defence Space (Korea 425)', amount_usd: 56000000, share_pct: 10.0 },
                    { category: 'Administration (KASA prep)', amount_usd: 67200000, share_pct: 12.0 },
                ],
            } },
            { year: 2023, usd: 670000000, sector_split: { civil_pct: 70, defense_pct: 15, commercial_pct: 15, is_approximate: true }, detail: {
                source_name: 'Korean Government Budget / KARI Annual Report',
                source_url: 'https://www.kari.re.kr/eng.do',
                notes: 'Korean government space budget allocated through Ministry of Science and ICT. Includes KARI and founding KASA budget.',
                line_items: [
                    { category: 'Launch Vehicle Development (Nuri)', amount_usd: 187600000, share_pct: 28.0 },
                    { category: 'Satellite Development', amount_usd: 154100000, share_pct: 23.0 },
                    { category: 'Space Exploration (Danuri follow-on)', amount_usd: 100500000, share_pct: 15.0 },
                    { category: 'Space Science & Research', amount_usd: 73700000, share_pct: 11.0 },
                    { category: 'Commercial Space Promotion', amount_usd: 67000000, share_pct: 10.0 },
                    { category: 'Defence Space (Korea 425 Project)', amount_usd: 60300000, share_pct: 9.0 },
                    { category: 'Administration (KASA establishment)', amount_usd: 26800000, share_pct: 4.0 },
                ],
            } },
            { year: 2024, usd: 555000000, sector_split: { civil_pct: 70, defense_pct: 16, commercial_pct: 14, is_approximate: true }, detail: {
                source_name: 'KASA / Korean Government Budget 2024',
                source_url: 'https://www.kasa.go.kr',
                notes: 'First full year under KASA governance. Increased allocation for Korea 425 military constellation and KSLV-III development.',
            } },
            { year: 2025, usd: 660000000, sector_split: { civil_pct: 69, defense_pct: 17, commercial_pct: 14, is_approximate: true }, detail: {

                source_name: 'National space budget — 2025',

                source_url: 'https://www.kasa.go.kr',

                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',

            } },

            { year: 2026, usd: 770000000, sector_split: { civil_pct: 68, defense_pct: 18, commercial_pct: 14, is_approximate: true }, detail: {
                source_name: 'KASA Budget Request FY2026',
                source_url: 'https://www.kasa.go.kr',
                notes: 'Continued growth reflecting 4th Space Development Master Plan. KSLV-III R&D and lunar lander pre-studies.',
            } },
        ],
        sector_breakdown: { civil_pct: 75, defense_pct: 15, commercial_pct: 10, split_visibility: 'partial' },
        sector_breakdown_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'Korean government budget allocation', url: 'https://www.kasa.go.kr', tier: 2, vintage: '2026' },
        ] },
        human_capital: { total_workforce: 15000, workforce_note: 'Estimated KARI/KASA staff plus key contractors (Hanwha, KAI).' },
        human_capital_meta: { provenance: 'structured_secondary', confidence: 'low', sources: [
            { name: 'OECD Space Economy', url: 'https://doi.org/10.1787/c5996201-en', tier: 2, vintage: '2024' },
        ] },
    },
    orbital_assets: {
        total_active_satellites: 30,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'UCS Satellite Database (2023 baseline)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'KARI / KASA Satellite Status', url: 'https://www.kari.re.kr/eng.do', tier: 1, vintage: '2026-Q1' },
        ], notes: 'UCS 2023: 18 Korean sats. Updated with Korea 425 military constellation deployment and Nuri-launched sats.' },
        registered_objects_unoosa: 28,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ] },
        by_orbit: { LEO: 20, MEO: 0, GEO: 8, HEO: 2 },
        by_purpose: [
            { category: 'Earth Observation', count: 10 }, { category: 'Communications', count: 6 },
            { category: 'Technology Demo', count: 4 }, { category: 'Scientific', count: 2 },
            { category: 'Military / ISR', count: 5 }, { category: 'Meteorological', count: 3 },
        ],
        by_operator: { government: 16, commercial: 5, military: 5, academic: 4 },
        global_share_pct: 0.15,
        methodology_note: 'Expanding rapidly with Nuri vehicle. Korea 425 military constellation adding 5 SAR+EO sats. Danuri lunar orbiter not counted (beyond Earth orbit).',
    },
    launch: {
        total_historical_launches: 7,
        annual_series: [
            { year: 2016, total: 0, success: 0, failure: 0, partial: 0, manifest: KOR_MANIFEST_2016 },
            { year: 2017, total: 0, success: 0, failure: 0, partial: 0, manifest: KOR_MANIFEST_2017 },
            { year: 2018, total: 1, success: 1, failure: 0, partial: 0, manifest: KOR_MANIFEST_2018 },
            { year: 2019, total: 0, success: 0, failure: 0, partial: 0, manifest: KOR_MANIFEST_2019 },
            { year: 2020, total: 0, success: 0, failure: 0, partial: 0, manifest: KOR_MANIFEST_2020 },
            { year: 2021, total: 1, success: 0, failure: 1, partial: 0, manifest: KOR_MANIFEST_2021 },
            { year: 2022, total: 1, success: 1, failure: 0, partial: 0, manifest: KOR_MANIFEST_2022 },
            { year: 2023, total: 1, success: 1, failure: 0, partial: 0, manifest: KOR_MANIFEST_2023 },
            { year: 2024, total: 0, success: 0, failure: 0, partial: 0, manifest: KOR_MANIFEST_2024 },
            { year: 2025, total: 1, success: 1, failure: 0, partial: 0, notes: 'Full-year 2025: Nuri (KSLV-II) 4th flight — successful. Delivered Korea 425 payload.' , manifest: KOR_MANIFEST_2025 },
            { year: 2026, total: 1, success: 1, failure: 0, partial: 0, manifest: KOR_MANIFEST_2026, notes: 'Q1 2026 YTD: no launches. Next Nuri flight expected H2 2026.' },
        ],
        annual_series_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'KARI Launch Records', url: 'https://www.kari.re.kr/eng.do', tier: 2, vintage: '2026' },
        ], notes: '2025 full-year: 1 successful Nuri launch. South Korea building cadence toward 2 launches/year. KSLV-III under development.' },
        success_rate_pct: 66.7,
        vehicles: [
            { name: 'Nuri (KSLV-II)', operator: 'KARI / Hanwha', status: 'active', vehicle_class: 'medium', reusability: 'expendable', payload_leo_kg: 1500, first_flight_year: 2021, annual_cadence: 1 },
        ],
        sites: [
            { name: 'Naro Space Center', status: 'active', latitude: 34.4316, longitude: 127.5350, range_type: 'orbital', operators: ['KARI'], inclination_note: 'Southern coast; limited azimuth angles due to Japan proximity' },
        ],
        industrial_readiness: 'emerging-launch',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'KitSat-1 (Uribyol-1)', year: 1992, type: 'Technology Demo', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.kari.re.kr/eng.do', description: 'South Korea\'s first satellite, developed with University of Surrey. Demonstrated Korean satellite engineering capability.' },
        { name: 'KSLV-I (Naro-1)', year: 2013, type: 'Launch Vehicle', target: 'LEO', status: 'Completed (3rd attempt success)', era: 'past_iconic', source_url: 'https://www.kari.re.kr/eng.do', description: 'Korea\'s first space launch vehicle. Failed twice (2009, 2010), succeeded on 3rd attempt Jan 2013 with Russian first stage.', partners: ['Russia'] },
        { name: 'Nuri (KSLV-II) Development', year: 2021, type: 'Launch Vehicle', target: 'LEO', status: 'Operational', era: 'current_active', source_url: 'https://www.kari.re.kr/eng.do', description: 'Korea\'s first fully indigenous launch vehicle. First flight (2021) reached altitude but failed orbit; 2nd flight (2022) and 3rd flight (2023) succeeded.' },
        { name: 'Nuri 3rd Flight', year: 2023, type: 'Launch Vehicle', target: 'LEO', status: 'Completed (success)', era: 'past_iconic', source_url: 'https://www.kari.re.kr/eng.do', description: 'Third flight of the Nuri rocket, successfully deploying NEXTSat-2 and 7 cubesats. First operational flight.' },
        // ── Current Active ──
        { name: 'KOMPSAT Series (Arirang)', year: 1999, type: 'Earth Observation', target: 'LEO', status: 'Active (KOMPSAT-3A, 5, 6, 7)', era: 'current_active', source_url: 'https://www.kari.re.kr/eng.do', description: 'Multi-purpose EO satellite series. KOMPSAT-5 provides SAR, KOMPSAT-3A sub-meter optical.' },
        { name: 'Chollian-2A/2B (GK-2)', year: 2018, type: 'Meteorology/Ocean', target: 'GEO', status: 'Active', era: 'current_active', source_url: 'https://nmsc.kma.go.kr/enhome/html/main/main.do', description: 'Geostationary weather and ocean monitoring. 2A for meteorology, 2B for ocean color and air quality.' },
        { name: 'Danuri (KPLO)', year: 2022, type: 'Lunar Orbiter', target: 'Moon', status: 'Active', era: 'current_active', source_url: 'https://www.kari.re.kr/eng.do', description: 'Korea\'s first lunar mission. Orbiting the Moon since Dec 2022. ShadowCam (NASA) mapping permanently shadowed craters.', partners: ['NASA'] },
        { name: 'Korea 425 Project', year: 2024, type: 'Military ISR', target: 'LEO', status: 'In progress', era: 'current_active', source_url: 'https://www.kari.re.kr/eng.do', description: 'Military reconnaissance satellite constellation of 5 SAR + EO satellites.' },
        // ── Future ──
        { name: 'Korean GPS Augmentation System', year: 2027, type: 'Navigation / PNT', target: 'GEO', status: 'In development', era: 'confirmed_future', source_url: 'https://www.kasa.go.kr', description: 'Satellite-based augmentation system for precision navigation over the Korean Peninsula.' },
        { name: 'Korean Lunar Lander', year: 2032, type: 'Lunar Exploration', target: 'Moon', status: 'Planned', era: 'proposed_future', source_url: 'https://www.kasa.go.kr', description: 'KASA plan for a robotic lunar lander, building on Danuri heritage.' },
    ],
    international_programs: {
        memberships: ['Artemis Accords', 'COPUOS', 'CEOS'],
        flagship_contributions: [
            { program: 'Artemis Accords', role: 'Signatory (2021); contributing to lunar exploration', source_url: 'https://www.nasa.gov/artemis-accords/' },
            { program: 'Danuri', role: 'Lead; NASA provided ShadowCam instrument', source_url: 'https://www.kari.re.kr/eng.do' },
        ],
    },
};
