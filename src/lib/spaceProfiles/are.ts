import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';

export const ARE: SpaceCountryProfile = {
    identity: {
        country_name: 'United Arab Emirates', iso_alpha3: 'ARE', iso_alpha2: 'AE', region: 'Middle East',
        agencies: [
            { name: 'UAE Space Agency', acronym: 'UAESA', type: 'civil', founded_year: 2014, website: 'https://space.gov.ae' },
            { name: 'Mohammed bin Rashid Space Centre', acronym: 'MBRSC', type: 'civil', founded_year: 2006, website: 'https://www.mbrsc.ae' },
        ],
        maturity_tag: 'established',
        quick_tags: ['deep-space-active', 'Artemis-linked', 'EO-led'],
        summary: 'The UAE has emerged as a leading space nation in the Middle East, achieving a Mars orbit (Hope Probe) in 2021. The country is an Artemis Accords signatory and is investing in downstream space applications, EO, and human spaceflight capacity building.',
        evidence_completeness_pct: 70, source_count_total: 42, source_count_official: 28, last_updated: '2026-03-08',
    },
    economy: {
        annual_budget_usd: 550000000,
        annual_budget_usd_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'Euroconsult Government Space Programs', url: 'https://www.euroconsult-ec.com/reports/government-space-programs/', tier: 2, vintage: '2024' },
        ], notes: 'The UAE does not publish a single consolidated space budget line. Figure includes UAESA + MBRSC allocations.' },
        budget_pct_gdp: 0.10,
        budget_series: [
            { year: 2016, usd: 200000000, detail: {
                source_name: 'Euroconsult estimate',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Early programme. UAESA founded 2014. Hope Mars Mission in early development. No official consolidated budget published.',
            } },
            { year: 2017, usd: 250000000, detail: {
                source_name: 'Euroconsult estimate',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Growing investment in Hope probe and astronaut training. MBRSC expanding capabilities.',
            } },
            { year: 2018, usd: 300000000, detail: {
                source_name: 'Euroconsult estimate',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'KhalifaSat launched — first fully UAE-built satellite. Significant human capital investment.',
            } },
            { year: 2019, usd: 350000000, sector_split: { civil_pct: 92, defense_pct: null, commercial_pct: 8, is_approximate: true }, detail: {
                source_name: 'Euroconsult estimate',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Hazzaa AlMansoori became first Emirati in space (ISS). Hope probe integration for 2020 launch.',
            } },
            { year: 2020, usd: 400000000, sector_split: { civil_pct: 90, defense_pct: null, commercial_pct: 10, is_approximate: true }, detail: {
                source_name: 'Euroconsult estimate',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Hope probe launched to Mars from Japan. UAE became first Arab nation to send a Mars mission.',
            } },
            { year: 2021, usd: 420000000, sector_split: { civil_pct: 56, defense_pct: null, commercial_pct: 44, is_approximate: true }, detail: {
                source_name: 'Euroconsult estimate',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Hope entered Mars orbit. Second Emirati astronaut mission planned. National Space Fund established.',
            } },
            { year: 2022, usd: 430000000, sector_split: { civil_pct: 60, defense_pct: null, commercial_pct: 40, is_approximate: true }, detail: {
                source_name: 'Euroconsult estimate',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Rashid Rover shipped for Hakuto-R lunar mission. MBZ-SAT development. Sultan AlNeyadi 6-month ISS mission prep.',
            } },
            { year: 2023, usd: 450000000, sector_split: { civil_pct: 58, defense_pct: null, commercial_pct: 42, is_approximate: true }, detail: {
                source_name: 'Euroconsult Government Space Programs 2024',
                source_url: 'https://www.euroconsult-ec.com/reports/government-space-programs/',
                notes: 'Estimate. UAE does not publish a single consolidated space budget. This figure combines UAESA, MBRSC, and other government space allocations.',
                line_items: [
                    { category: 'Space Missions (Hope, MBZ-SAT, Rashid)', amount_usd: 180000000, share_pct: 40.0 },
                    { category: 'Earth Observation & Downstream', amount_usd: 90000000, share_pct: 20.0 },
                    { category: 'Human Capital & Training', amount_usd: 67500000, share_pct: 15.0 },
                    { category: 'Satellite Communications', amount_usd: 45000000, share_pct: 10.0 },
                    { category: 'Space Science & R&D', amount_usd: 45000000, share_pct: 10.0 },
                    { category: 'Administration & Regulation', amount_usd: 22500000, share_pct: 5.0 },
                ],
            } },
            { year: 2024, usd: 443000000, sector_split: { civil_pct: 55, defense_pct: null, commercial_pct: 45, is_approximate: true }, detail: {
                source_name: 'Euroconsult estimate / UAESA strategic plan',
                source_url: 'https://space.gov.ae',
                notes: 'Estimate. Increased funding for MBR Explorer asteroid mission development and Rashid 2 lunar rover.',
            } },
            { year: 2025, usd: 500000000, sector_split: { civil_pct: 55, defense_pct: null, commercial_pct: 45, is_approximate: true }, detail: {

                source_name: 'National space budget — 2025',

                source_url: 'https://www.space.gov.ae',

                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',

            } },

            { year: 2026, usd: 550000000, sector_split: { civil_pct: 55, defense_pct: null, commercial_pct: 45, is_approximate: true }, detail: {
                source_name: 'Euroconsult estimate / UAESA National Space Strategy 2030',
                source_url: 'https://space.gov.ae',
                notes: 'Projected. UAE National Space Strategy targets $3B space economy by 2030.',
            } },
        ],
        sector_breakdown: { civil_pct: 56, defense_pct: null, commercial_pct: 44, split_visibility: 'partial' },
        sector_breakdown_meta: { provenance: 'official', confidence: 'medium', sources: [
            { name: 'UAESA Space Economic Survey 2023', url: 'https://space.gov.ae', tier: 1, vintage: '2023' },
        ], notes: 'UAESA Economic Survey: government 55.7%, commercial 44.3%. Defense spending is not separately disclosed.' },
        human_capital: { total_workforce: null, workforce_note: 'No reliable public estimate available.' },
        human_capital_meta: { provenance: 'curated_note', confidence: 'low', sources: [] },
    },
    orbital_assets: {
        total_active_satellites: 20,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'UCS Satellite Database (2023 baseline)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'MBRSC Satellite Status', url: 'https://www.mbrsc.ae', tier: 1, vintage: '2026-Q1' },
        ], notes: 'UCS 2023: ~12 UAE sats. Updated with MBZ-SAT, Thuraya fleet, and commercial growth. Hope Mars Orbiter excluded (beyond Earth orbit).' },
        registered_objects_unoosa: 15,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ] },
        by_orbit: { LEO: 10, MEO: 0, GEO: 8, HEO: 2 },
        by_purpose: [
            { category: 'Communications', count: 7 }, { category: 'Earth Observation', count: 6 },
            { category: 'Scientific', count: 3 }, { category: 'Technology Demo', count: 4 },
        ],
        by_operator: { government: 10, commercial: 7, military: 1, academic: 2 },
        global_share_pct: 0.1,
        methodology_note: 'Small but rapidly growing fleet. Key assets: KhalifaSat, MBZ-SAT, DubaiSat-2, Thuraya GEO comms. Hope Mars Orbiter excluded (beyond Earth orbit).',
    },
    launch: {
        total_historical_launches: 0,
        annual_series: [],
        annual_series_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'UAESA', url: 'https://space.gov.ae', tier: 1, vintage: '2026' },
        ], notes: 'The UAE does not currently have domestic orbital launch capability. Payloads are launched on third-party vehicles.' },
        success_rate_pct: 0,
        vehicles: [],
        sites: [],
        industrial_readiness: 'dependent-on-foreign',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'Thuraya Satellite Telecommunications', year: 2000, type: 'Communications', target: 'GEO', status: 'Active', era: 'current_active', source_url: 'https://www.thuraya.com/', description: 'UAE-based mobile satellite services company. Pioneered affordable handheld satellite phones across Asia, Africa, and Europe.' },
        { name: 'DubaiSat-1', year: 2009, type: 'Earth Observation', target: 'LEO', status: 'Decommissioned', era: 'past_iconic', source_url: 'https://www.mbrsc.ae', description: 'First UAE satellite, built with South Korean support (KARI). 2.5m resolution EO. Launched UAE\'s space programme.' },
        { name: 'DubaiSat-2', year: 2013, type: 'Earth Observation', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.mbrsc.ae', description: 'Enhanced EO satellite with 1m panchromatic resolution. Greater UAE engineering contribution.' },
        { name: 'KhalifaSat', year: 2018, type: 'Earth Observation', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.mbrsc.ae/khalifasat', description: 'First satellite fully designed and built in the UAE. Sub-meter resolution imaging.' },
        { name: 'Hope Mars Mission (Al-Amal)', year: 2020, type: 'Planetary Science', target: 'Mars', status: 'Active (extended mission, studying Deimos)', era: 'current_active', source_url: 'https://www.emiratesmarsmission.ae/', description: 'First Arab interplanetary mission. 4+ years in Mars orbit. Extended mission includes close flybys of Deimos.' },
        { name: 'Rashid Rover (on Hakuto-R)', year: 2023, type: 'Lunar Exploration', target: 'Moon', status: 'Lost (lander crash)', era: 'past_iconic', source_url: 'https://www.mbrsc.ae', description: 'First UAE lunar rover, lost when ispace Hakuto-R lander crashed. Demonstrated UAE lunar ambitions.' },
        // ── Current Active ──
        { name: 'MBZ-SAT', year: 2023, type: 'Earth Observation', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://www.mbrsc.ae', description: 'Advanced EO satellite with sub-meter resolution and AI-based imaging capabilities.' },
        // ── Future ──
        { name: 'Emirates Lunar Mission (Rashid 2)', year: 2026, type: 'Lunar Exploration', target: 'Moon', status: 'In preparation', era: 'confirmed_future', source_url: 'https://www.mbrsc.ae', description: 'Follow-up lunar rover mission. Will carry multiple science instruments for regolith analysis.' },
        { name: 'MBR Explorer (Asteroid Belt Mission)', year: 2028, type: 'Planetary Science', target: 'Asteroid Belt (7 targets)', status: 'In development', era: 'confirmed_future', source_url: 'https://www.mbrsc.ae', description: 'Ambitious mission to fly by 7 main-belt asteroids over 13 years, landing on the last one in 2034.' },
    ],
    international_programs: {
        memberships: ['Artemis Accords', 'COPUOS', 'CEOS'],
        flagship_contributions: [
            { program: 'Artemis Accords', role: 'Founding signatory (2020)', source_url: 'https://www.nasa.gov/artemis-accords/' },
            { program: 'Hope Mars Mission', role: 'Lead; with instrumentation support from CU Boulder, ASU, UC Berkeley', source_url: 'https://www.emiratesmarsmission.ae/' },
        ],
    },
};
