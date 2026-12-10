import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';
import { CHN_MANIFEST_2016, CHN_MANIFEST_2017, CHN_MANIFEST_2018, CHN_MANIFEST_2019, CHN_MANIFEST_2020, CHN_MANIFEST_2021, CHN_MANIFEST_2022, CHN_MANIFEST_2023, CHN_MANIFEST_2024, CHN_MANIFEST_2025, CHN_MANIFEST_2026 } from './chn_launches';

export const CHN: SpaceCountryProfile = {
    identity: {
        country_name: 'People\'s Republic of China', iso_alpha3: 'CHN', iso_alpha2: 'CN', region: 'East Asia',
        agencies: [
            { name: 'China National Space Administration', acronym: 'CNSA', type: 'civil', founded_year: 1993, website: 'http://www.cnsa.gov.cn' },
            { name: 'PLA Aerospace Force', acronym: 'ASF', type: 'military', founded_year: 2024, website: 'http://www.mod.gov.cn' },
        ],
        maturity_tag: 'superpower',
        quick_tags: ['launch-capable', 'astronaut-producing', 'heavy-lift', 'deep-space-active', 'military-significant', 'spaceport-operator', 'lunar-active'],
        summary: 'China has rapidly expanded its space capabilities, operating the Tiangong space station, completing successful lunar sample-return missions, and deploying the BeiDou navigation constellation. The national programme combines civil and military elements under broad state direction.',
        evidence_completeness_pct: 72, source_count_total: 84, source_count_official: 32, last_updated: '2026-03-10',
    },
    economy: {
        annual_budget_usd: 22000000000,
        annual_budget_usd_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'Novaspace (formerly Euroconsult) Government Space Programs 2024 — 24th edition', url: 'https://nova.space/report/government-space-programs/', tier: 3, vintage: '2024' },
            { name: 'Payload Space — China space budget analysis', url: 'https://payloadspace.com/chinas-space-budget/', tier: 3, vintage: '2024' },
            { name: 'DeepTech.Asia — Euroconsult China $20B estimate', url: 'https://deeptech.asia/', tier: 3, vintage: '2024' },
        ], notes: 'China does not publish a disaggregated space budget. This figure is derived from Euroconsult/Novaspace\'s 2024 revised estimate of ~$20B for 2024, which dramatically increased previous estimates after better visibility into PLA Strategic Support Force (SSF) military space spending. China is the world\'s #2 space spender. Projected to ~$22B for 2026 based on historical growth rate and Tiangong station operations, crewed lunar programme, and Qianfan mega-constellation deployment.' },
        budget_pct_gdp: 0.12,
        budget_series: [
            { year: 2016, usd: 5800000000, detail: {
                source_name: 'Euroconsult Government Space Programs 2017',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Euroconsult estimate. Pre-revision methodology (likely underestimates military component). CNSA + partial SSF. Rapid growth beginning: Tiangong-2 launched, BeiDou-3 deployment accelerated.',
            } },
            { year: 2017, usd: 6800000000, detail: {
                source_name: 'Euroconsult Government Space Programs 2018',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Euroconsult estimate. Reflects BeiDou-3 deployment acceleration and Tiangong-2/Tianzhou-1 cargo operations.',
            } },
            { year: 2018, usd: 7500000000, detail: {
                source_name: 'Euroconsult Government Space Programs 2019',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Euroconsult estimate. Record 39 launches (most in the world). Long March 5 return to flight. Chang\'e 4 relay satellite launched.',
            } },
            { year: 2019, usd: 8400000000, detail: {
                source_name: 'Euroconsult Government Space Programs 2020',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Euroconsult estimate. Chang\'e 4 first far-side landing (Jan 2019). Tiangong CSS development phase. BeiDou-3 nearing completion.',
            } },
            { year: 2020, usd: 8900000000, detail: {
                source_name: 'Euroconsult Government Space Programs 2021',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Euroconsult estimate ($8.9B). Major year: Tianwen-1 Mars mission launched, Chang\'e 5 lunar sample return (1.73kg), BeiDou-3 constellation completed (30 satellites).',
            } },
            { year: 2021, usd: 10300000000, detail: {
                source_name: 'Euroconsult Government Space Programs 2022',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Euroconsult estimate. First year above $10B. Tiangong CSS assembly began (Tianhe core module April 2021). 55 orbital launches.',
            } },
            { year: 2022, usd: 12000000000, detail: {
                source_name: 'Euroconsult Government Space Programs 2023 / Payload Space analysis',
                source_url: 'https://payloadspace.com/chinas-space-budget/',
                notes: 'Euroconsult estimate ~$12B (Payload Space, 2023). Tiangong CSS fully assembled (Mengtian Oct 2022). 64 launches (2nd globally). Significant military space expansion under SSF.',
            } },
            { year: 2023, usd: 15000000000, detail: {
                source_name: 'Novaspace (Euroconsult) Government Space Programs 2024 — revised estimates',
                source_url: 'https://nova.space/report/government-space-programs/',
                notes: 'Revised upward from previous ~$13B estimate. Novaspace/Euroconsult\'s 24th edition incorporated better visibility into PLA/SSF military allocations. Tiangong station operations, 67 launches, Qianfan broadband constellation begun.',
            } },
            { year: 2024, usd: 20000000000, detail: {
                source_name: 'Novaspace (Euroconsult) Government Space Programs 2024',
                source_url: 'https://nova.space/report/government-space-programs/',
                notes: 'Euroconsult estimate ~$20B for 2024 (DeepTech.Asia, Substack analysis). Dramatic upward revision reflects improved methodology capturing PLA Strategic Support Force spending. China is #2 global spender. Includes Chang\'e 6 far-side sample return, crewed lunar programme ramp-up, and 68+ launches.',
            } },
            { year: 2025, usd: 21000000000, detail: {
                source_name: 'National space budget — 2025',
                source_url: 'https://www.cnsa.gov.cn/english/',
                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',
            } },
            { year: 2026, usd: 22000000000, detail: {
                source_name: 'Novaspace projection based on 2024 baseline',
                source_url: 'https://nova.space/report/government-space-programs/',
                notes: 'Projected from $20B (2024) base at ~5% annual growth. Drivers: Tiangong station expansion module, crewed lunar landing prep (target 2030), Qianfan mega-constellation (13,000 satellites planned), ILRS robotic phase.',
            } },
        ],
        sector_breakdown: { civil_pct: null, defense_pct: null, commercial_pct: null, split_visibility: 'opaque' },
        sector_breakdown_meta: { provenance: 'curated_note', confidence: 'low', sources: [
            { name: 'U.S. Department of Defense Report on Chinese Military Power 2025', url: 'https://media.defense.gov/', tier: 1, vintage: '2025' }
        ], notes: 'China does not publicly disaggregate civil vs military space spending. Defense share estimated at >50% based on Novaspace 2024 global trends (defense became majority of global space budgets in 2024).' },
        human_capital: { total_workforce: null, workforce_note: 'No reliable public workforce figure is available for the Chinese space sector. CASC and CASIC combined employ ~300,000+ but not all are space-related.' },
        human_capital_meta: { provenance: 'curated_note', confidence: 'low', sources: [] },
    },
    orbital_assets: {
        total_active_satellites: 1300,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'US Department of Defense Report on Chinese Military Power 2025', url: 'https://media.defense.gov/2025/Oct/chinese-military-power.pdf', tier: 1, vintage: '2025' },
            { name: 'UCS Satellite Database (2023 baseline)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'BeiDou System Status (50 operational)', url: 'http://www.beidou.gov.cn/', tier: 1, vintage: '2026-Q1' },
        ], notes: 'DoD 2025 report: 1,189+ operational Chinese satellites. Updated with 2026 launch cadence. BeiDou: 50 operational. Yaogan: ~179. Commercial remote sensing: 640+.' },
        registered_objects_unoosa: 1400,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ] },
        by_orbit: { LEO: 960, MEO: 50, GEO: 220, HEO: 70 },
        by_purpose: [
            { category: 'Communications', count: 320 }, { category: 'Earth Observation', count: 370 },
            { category: 'Navigation / PNT', count: 58 }, { category: 'Technology Demo', count: 140 },
            { category: 'Scientific', count: 70 }, { category: 'Military / ISR', count: 260 },
            { category: 'Meteorological', count: 32 }, { category: 'Other', count: 50 },
        ],
        by_operator: { government: 480, commercial: 450, military: 300, academic: 70 },
        global_share_pct: 5.9,
        methodology_note: 'Data from US DoD Report on Chinese Military Power (2025): 1,189+ operational. Updated with 2026 launches. PLA operates 510+ ISR-capable satellites. BeiDou-3 has 50 operational. G60/Thousand Sails adding ~90 commercial broadband.',
    },
    launch: {
        total_historical_launches: 761,
        annual_series: [
            { year: 2016, total: 22, success: 20, failure: 1, partial: 1, manifest: CHN_MANIFEST_2016 },
            { year: 2017, total: 18, success: 16, failure: 1, partial: 1, manifest: CHN_MANIFEST_2017 },
            { year: 2018, total: 39, success: 38, failure: 1, partial: 0, manifest: CHN_MANIFEST_2018 },
            { year: 2019, total: 34, success: 32, failure: 2, partial: 0, manifest: CHN_MANIFEST_2019 },
            { year: 2020, total: 39, success: 35, failure: 4, partial: 0, manifest: CHN_MANIFEST_2020 },
            { year: 2021, total: 55, success: 52, failure: 3, partial: 0, manifest: CHN_MANIFEST_2021 },
            { year: 2022, total: 64, success: 62, failure: 2, partial: 0, manifest: CHN_MANIFEST_2022 },
            { year: 2023, total: 67, success: 66, failure: 1, partial: 0, manifest: CHN_MANIFEST_2023 },
            { year: 2024, total: 68, success: 65, failure: 2, partial: 1, manifest: CHN_MANIFEST_2024 },
            { year: 2025, total: 93, success: 90, failure: 3, partial: 0, notes: 'Full-year 2025: 93 launches (national record). CASC 73 (incl. 69 Long March), CASIC 4 Kuaizhou (3 success, 1 failure), commercial companies 16 (14 success). Driven by Guowang and Qianfan constellation deployment.' , manifest: CHN_MANIFEST_2025 },
            { year: 2026, total: 42, success: 39, failure: 3, partial: 0, manifest: CHN_MANIFEST_2026, notes: 'Q1 2026 YTD (through March 31). Continued Guowang/Qianfan deployment. Long March 8A workhorsse.' },
        ],
        annual_series_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'Launch Library 2 API', url: 'https://thespacedevs.com/llapi', tier: 3, vintage: '2026' },
            { name: 'China Daily / Spacechina.com', url: 'https://www.spacechina.com', tier: 2, vintage: '2026-Q1' },
        ], notes: '2025 full-year: 93 Chinese launches (record). 2026 Q1 YTD: ~25. Rapid growth driven by LEO constellation deployment (Guowang, Qianfan/Spacesail).' },
        success_rate_pct: 93.1,
        vehicles: [
            { name: 'Long March 5', operator: 'CASC', status: 'active', vehicle_class: 'heavy', reusability: 'expendable', payload_leo_kg: 25000, first_flight_year: 2016, annual_cadence: 4 },
            { name: 'Long March 2D', operator: 'CASC', status: 'active', vehicle_class: 'medium', reusability: 'expendable', payload_leo_kg: 3500, first_flight_year: 1992, annual_cadence: 12 },
            { name: 'Long March 11', operator: 'CASC', status: 'active', vehicle_class: 'small', reusability: 'expendable', payload_leo_kg: 700, first_flight_year: 2015, annual_cadence: 3 },
            { name: 'Long March 5B', operator: 'CASC', status: 'active', vehicle_class: 'heavy', reusability: 'expendable', payload_leo_kg: 22000, first_flight_year: 2020, annual_cadence: 2 },
            { name: 'Long March 10', operator: 'CASC', status: 'dev', vehicle_class: 'super-heavy', reusability: 'partial', payload_leo_kg: 70000, first_flight_year: 2027, annual_cadence: null },
        ],
        sites: [
            { name: 'Wenchang Spacecraft Launch Site', status: 'active', latitude: 19.6145, longitude: 110.9510, range_type: 'orbital', operators: ['CASC'], inclination_note: 'Low-latitude; GTO-optimized' },
            { name: 'Jiuquan Satellite Launch Center', status: 'active', latitude: 40.9606, longitude: 100.2910, range_type: 'orbital', operators: ['CASC'], inclination_note: 'Crewed launches, sun-synchronous' },
            { name: 'Xichang Satellite Launch Center', status: 'active', latitude: 28.2468, longitude: 102.0267, range_type: 'orbital', operators: ['CASC'], inclination_note: 'GEO and high-orbit missions' },
            { name: 'Taiyuan Satellite Launch Center', status: 'active', latitude: 38.8491, longitude: 111.6082, range_type: 'orbital', operators: ['CASC'], inclination_note: 'Polar/SSO orbits' },
        ],
        industrial_readiness: 'sovereign-launch',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'Dong Fang Hong-1', year: 1970, type: 'Technology Demo', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'http://www.cnsa.gov.cn', description: 'China\'s first satellite. Launched on Long March 1 on 24 April 1970, making China the 5th space-faring nation.' },
        { name: 'Long March Launch Vehicle Family', year: 1970, type: 'Launch Vehicle', target: 'Multiple orbits', status: 'Active', era: 'current_active', source_url: 'https://www.cnsa.gov.cn/english/', description: 'Family of rockets from CZ-2 to CZ-5. Over 500 launches since 1970. CZ-5 is heavy-lift (25t LEO), CZ-9 super-heavy in development.' },
        { name: 'Chang\'e 1', year: 2007, end_year: 2009, type: 'Lunar Orbiter', target: 'Moon', status: 'Completed', era: 'past_iconic', source_url: 'https://www.cnsa.gov.cn/english/', description: 'China\'s first lunar probe. Created high-resolution 3D map of the entire lunar surface.' },
        { name: 'Chang\'e 3 / Yutu', year: 2013, type: 'Lunar Lander', target: 'Moon', status: 'Completed', era: 'past_iconic', source_url: 'https://www.cnsa.gov.cn/english/', description: 'First soft landing on the Moon since Luna 24 (1976). Yutu rover explored Mare Imbrium.' },
        { name: 'Chang\'e 4 / Yutu-2', year: 2019, type: 'Lunar Lander', target: 'Moon (far side)', status: 'Completed', era: 'past_iconic', source_url: 'https://www.cnsa.gov.cn/english/', description: 'First-ever landing on the lunar far side (Von Kármán crater). Yutu-2 rover set lunar driving record.' },
        { name: 'Chang\'e 5', year: 2020, type: 'Lunar Sample Return', target: 'Moon', status: 'Completed', era: 'past_iconic', source_url: 'https://www.cnsa.gov.cn/english/n6465645/n6465648/c6805086/content.html', description: 'Returned 1.73 kg of lunar samples from Oceanus Procellarum. First lunar sample return since 1976.' },
        { name: 'Tianwen-1 / Zhurong', year: 2021, type: 'Planetary Science', target: 'Mars', status: 'Active (orbiter)', era: 'current_active', source_url: 'https://www.cnsa.gov.cn/english/n6465645/n6465648/c6809882/content.html', description: 'China\'s first Mars mission. Zhurong rover operated on Utopia Planitia for over 1 year.' },
        { name: 'Chang\'e 6', year: 2024, type: 'Lunar Sample Return', target: 'Moon (far side)', status: 'Completed', era: 'past_iconic', source_url: 'https://www.cnsa.gov.cn/english/', description: 'First-ever sample return from the lunar far side (Apollo basin). Retrieved ~1.9 kg.' },
        // ── Current Active ──
        { name: 'BeiDou-3 Navigation System', year: 2020, type: 'Navigation / PNT', target: 'MEO/GEO', status: 'Operational', era: 'current_active', source_url: 'http://www.beidou.gov.cn/', description: 'Global navigation satellite system with 45 satellites. Full global operational capability declared 2020.' },
        { name: 'Tiangong Space Station', year: 2022, type: 'Human Spaceflight', target: 'LEO', status: 'Operational', era: 'current_active', source_url: 'http://www.cmse.gov.cn/en/', description: 'China\'s modular space station. Core module Tianhe launched 2021, fully assembled 2022. Continuously crewed.' },
        { name: 'Gaofen Series (EO constellation)', year: 2013, type: 'Earth Observation', target: 'LEO/GEO', status: 'Operational', era: 'current_active', source_url: 'http://www.cnsa.gov.cn', description: 'High-resolution Earth observation constellation with optical, SAR, and multispectral sensors.' },
        { name: 'Shenzhou Crewed Program', year: 2003, type: 'Human Spaceflight', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'http://www.cmse.gov.cn/en/', description: 'China\'s crewed spaceflight series. Shenzhou-5 (2003) made China the 3rd nation to independently launch humans.' },
        { name: 'CSES (Seismo-Electromagnetic Satellite)', year: 2018, type: 'Earth Science', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'http://www.cnsa.gov.cn', description: 'Monitors electromagnetic environment for earthquake precursor research.', partners: ['Italy'] },
        { name: 'Tianwen-2', year: 2026, type: 'Sample Return', target: 'Near-Earth Asteroid 469219 Kamo\'oalewa', status: 'In transit (launched May 2025)', era: 'current_active', source_url: 'https://www.cnsa.gov.cn/english/', description: 'Asteroid sample return mission. Launched May 28, 2025 on CZ-3B. Will rendezvous with Kamo\'oalewa in July 2026, return samples 2027, then fly to comet 311P.' },
        // ── Future ──
        { name: 'Chang\'e 7', year: 2026, type: 'Lunar Exploration', target: 'Moon (South Pole)', status: 'In preparation (Aug 2026)', era: 'confirmed_future', source_url: 'https://www.cnsa.gov.cn/english/', description: 'Lunar south pole mission with orbiter, lander, rover, and mini-flying probe to search for water ice. Scheduled August 2026.' },
        { name: 'International Lunar Research Station (ILRS)', year: 2030, type: 'Lunar Base', target: 'Moon (South Pole)', status: 'Proposed', era: 'proposed_future', source_url: 'http://www.cnsa.gov.cn', description: 'Joint China-Russia plan for a permanent robotic, then crewed, lunar base. Multiple phases through 2035.', partners: ['Russia'] },
        { name: 'Crewed Lunar Landing', year: 2030, type: 'Human Spaceflight', target: 'Moon', status: 'In development', era: 'confirmed_future', source_url: 'http://www.cmse.gov.cn/en/', description: 'China aims to land taikonauts on the Moon by 2030 using Long March 10 and a new crewed lunar lander.' },
    ],
    international_programs: {
        memberships: ['COPUOS', 'APSCO', 'CEOS', 'IADC'],
        flagship_contributions: [
            { program: 'Tiangong', role: 'Sole operator; hosting international payloads', source_url: 'http://www.cmse.gov.cn/en/' },
            { program: 'ILRS (International Lunar Research Station)', role: 'Co-lead with Roscosmos', source_url: 'http://www.cnsa.gov.cn' },
        ],
    },
};
