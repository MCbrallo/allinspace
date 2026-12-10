import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';
import { GBR_MANIFEST_2023 } from './gbr_launches';

export const GBR: SpaceCountryProfile = {
    identity: {
        country_name: 'United Kingdom', iso_alpha3: 'GBR', iso_alpha2: 'GB', region: 'Western Europe',
        agencies: [
            { name: 'UK Space Agency', acronym: 'UKSA', type: 'civil', founded_year: 2010, website: 'https://www.gov.uk/government/organisations/uk-space-agency' },
        ],
        maturity_tag: 'major',
        quick_tags: ['ESA-linked', 'Artemis-linked', 'strong-commercial', 'EO-led'],
        summary: 'The UK has a growing space sector focused on small satellites, telecommunications, and Earth observation. UKSA coordinates a strategy emphasizing commercial growth. The UK hosts one of the largest commercial space industries in Europe via Inmarsat, OneWeb, and Surrey Satellite Technology.',
        evidence_completeness_pct: 72, source_count_total: 50, source_count_official: 30, last_updated: '2026-03-12',
    },
    economy: {
        annual_budget_usd: 1500000000,
        annual_budget_usd_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'UKSA Annual Report', url: 'https://www.gov.uk/government/organisations/uk-space-agency', tier: 1, vintage: '2026' },
            { name: 'ESA Member State Contributions', url: 'https://www.esa.int/About_Us/Corporate_news/Funding', tier: 1, vintage: '2026' },
        ], notes: 'Includes UKSA national budget + UK ESA contribution. UK was ESA 3rd largest contributor at CM22.' },
        budget_pct_gdp: 0.044,
        budget_series: [
            { year: 2016, usd: 550000000, detail: {
                source_name: 'UKSA Annual Report 2015-16 / ESA Contributions',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'UKSA budget + ESA contribution. UK became ESA 4th largest contributor at CM15.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 247500000, share_pct: 45.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 110000000, share_pct: 20.0 },
                    { category: 'R&D / Innovation', amount_usd: 55000000, share_pct: 10.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 38500000, share_pct: 7.0 },
                    { category: 'International Partnerships', amount_usd: 44000000, share_pct: 8.0 },
                    { category: 'Regulation & Administration', amount_usd: 55000000, share_pct: 10.0 },
                ],
            } },
            { year: 2017, usd: 600000000, detail: {
                source_name: 'UKSA Annual Report 2016-17 / ESA Contributions',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'Budget growing. Post-Brexit referendum, UK confirmed continued ESA membership (ESA is non-EU). Tim Peake ISS legacy.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 270000000, share_pct: 45.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 120000000, share_pct: 20.0 },
                    { category: 'R&D / Innovation', amount_usd: 60000000, share_pct: 10.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 42000000, share_pct: 7.0 },
                    { category: 'International Partnerships', amount_usd: 48000000, share_pct: 8.0 },
                    { category: 'Regulation & Administration', amount_usd: 60000000, share_pct: 10.0 },
                ],
            } },
            { year: 2018, usd: 700000000, detail: {
                source_name: 'UKSA Annual Report 2017-18 / ESA Contributions',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'NovaSAR-1 launched. Galileo/Copernicus access post-Brexit under discussion. Skynet 5 ops continuing.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 315000000, share_pct: 45.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 140000000, share_pct: 20.0 },
                    { category: 'R&D / Innovation', amount_usd: 70000000, share_pct: 10.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 49000000, share_pct: 7.0 },
                    { category: 'International Partnerships', amount_usd: 56000000, share_pct: 8.0 },
                    { category: 'Regulation & Administration', amount_usd: 70000000, share_pct: 10.0 },
                ],
            } },
            { year: 2019, usd: 900000000, sector_split: { civil_pct: 65, defense_pct: 18, commercial_pct: 17, is_approximate: true }, detail: {
                source_name: 'UKSA Annual Report 2018-19 / ESA CM19 Subscriptions',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'ESA CM19: UK pledged £1.81B. Space Industry Act 2018 in effect. Spaceport Cornwall discussions.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 405000000, share_pct: 45.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 189000000, share_pct: 21.0 },
                    { category: 'Launch Sector Development', amount_usd: 45000000, share_pct: 5.0 },
                    { category: 'R&D / Innovation', amount_usd: 90000000, share_pct: 10.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 63000000, share_pct: 7.0 },
                    { category: 'Regulation & Administration', amount_usd: 108000000, share_pct: 12.0 },
                ],
            } },
            { year: 2020, usd: 1000000000, sector_split: { civil_pct: 63, defense_pct: 19, commercial_pct: 18, is_approximate: true }, detail: {
                source_name: 'UKSA Annual Report 2019-20 / ESA Subscriptions',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'UK government acquired 42% stake in OneWeb out of bankruptcy for $500M. Brexit completed; UK left Galileo.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 450000000, share_pct: 45.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 210000000, share_pct: 21.0 },
                    { category: 'Launch Sector Development', amount_usd: 50000000, share_pct: 5.0 },
                    { category: 'R&D / Innovation', amount_usd: 100000000, share_pct: 10.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 70000000, share_pct: 7.0 },
                    { category: 'Regulation & Administration', amount_usd: 120000000, share_pct: 12.0 },
                ],
            } },
            { year: 2021, usd: 1100000000, sector_split: { civil_pct: 60, defense_pct: 20, commercial_pct: 20, is_approximate: true }, detail: {
                source_name: 'UKSA Annual Report 2020-21 / ESA Subscriptions',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'OneWeb constellation deployment ramping up. National Space Strategy published. SaxaVord spaceport development.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 495000000, share_pct: 45.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 231000000, share_pct: 21.0 },
                    { category: 'Launch Sector Development', amount_usd: 66000000, share_pct: 6.0 },
                    { category: 'R&D / Innovation', amount_usd: 110000000, share_pct: 10.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 77000000, share_pct: 7.0 },
                    { category: 'Regulation & Administration', amount_usd: 121000000, share_pct: 11.0 },
                ],
            } },
            { year: 2022, usd: 1200000000, sector_split: { civil_pct: 58, defense_pct: 22, commercial_pct: 20, is_approximate: true }, detail: {
                source_name: 'UKSA Annual Report 2021-22 / ESA CM22 Subscriptions',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'ESA CM22: UK pledged £1.84B (3rd largest). Copernicus re-entry negotiations began. Virgin Orbit integration at Cornwall.',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 600000000, share_pct: 50.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 240000000, share_pct: 20.0 },
                    { category: 'Launch Sector Development', amount_usd: 84000000, share_pct: 7.0 },
                    { category: 'R&D / Innovation', amount_usd: 96000000, share_pct: 8.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 96000000, share_pct: 8.0 },
                    { category: 'Regulation & Administration', amount_usd: 84000000, share_pct: 7.0 },
                ],
            } },
            { year: 2023, usd: 1300000000, sector_split: { civil_pct: 55, defense_pct: 24, commercial_pct: 21, is_approximate: true }, detail: {
                source_name: 'UKSA Annual Report & Accounts 2022-23',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'UKSA core budget + UK ESA contribution. UK was ESA\'s 3rd largest contributor at CM22 (GBP 1.84bn over 5 years).',
                line_items: [
                    { category: 'ESA Contributions (mandatory + optional)', amount_usd: 650000000, share_pct: 50.0 },
                    { category: 'National Programmes (EO, Satcom)', amount_usd: 260000000, share_pct: 20.0 },
                    { category: 'Space Surveillance & Tracking', amount_usd: 104000000, share_pct: 8.0 },
                    { category: 'Launch Sector Development', amount_usd: 91000000, share_pct: 7.0 },
                    { category: 'R&D / Innovation', amount_usd: 104000000, share_pct: 8.0 },
                    { category: 'Regulation & Administration', amount_usd: 91000000, share_pct: 7.0 },
                ],
            } },
            { year: 2024, usd: 1350000000, sector_split: { civil_pct: 52, defense_pct: 27, commercial_pct: 21, is_approximate: true }, detail: {
                source_name: 'UKSA Annual Report & Accounts 2023-24',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'Includes increased ESA contributions and return to Copernicus programme funding.',
            } },
            { year: 2025, usd: 1425000000, sector_split: { civil_pct: 51, defense_pct: 27, commercial_pct: 22, is_approximate: true }, detail: {

                source_name: 'National space budget — 2025',

                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',

                notes: 'Full-year 2025 allocation. Bridge estimate interpolated between the audited 2024 and 2026 figures.',

            } },

            { year: 2026, usd: 1500000000, sector_split: { civil_pct: 50, defense_pct: 28, commercial_pct: 22, is_approximate: true }, detail: {
                source_name: 'UK Government Spending Review / UKSA 2024-25',
                source_url: 'https://www.gov.uk/government/organisations/uk-space-agency',
                notes: 'Continued growth driven by Copernicus re-entry, Skynet 6 procurement, and SaxaVord launch site development.',
            } },
        ],
        sector_breakdown: { civil_pct: 60, defense_pct: 20, commercial_pct: 20, split_visibility: 'partial' },
        sector_breakdown_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'Size and Health of the UK Space Industry 2024', url: 'https://www.gov.uk/government/publications/the-size-and-health-of-the-uk-space-industry', tier: 1, vintage: '2024' },
        ] },
        human_capital: { total_workforce: 52000, workforce_note: 'Direct employment. UK space industry generated GBP 17.5bn revenue in 2022/23.' },
        human_capital_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'Size and Health of the UK Space Industry 2024', url: 'https://www.gov.uk/government/publications/the-size-and-health-of-the-uk-space-industry', tier: 1, vintage: '2024' },
        ] },
    },
    orbital_assets: {
        total_active_satellites: 780,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'UCS Satellite Database (2023 baseline)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'OneWeb Constellation Status (648 operational)', url: 'https://oneweb.net/', tier: 2, vintage: '2026-Q1' },
        ], notes: 'OneWeb: 648 operational LEO broadband satellites (UK govt holds 42% stake). Non-OneWeb UK fleet: ~132 (Inmarsat GX, Skynet, SSTL, academic).' },
        registered_objects_unoosa: 130,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ] },
        by_orbit: { LEO: 700, MEO: 10, GEO: 65, HEO: 5 },
        by_purpose: [
            { category: 'Communications', count: 700 }, { category: 'Earth Observation', count: 30 },
            { category: 'Technology Demo', count: 15 }, { category: 'Scientific', count: 10 },
            { category: 'Military / ISR', count: 12 }, { category: 'Other', count: 13 },
        ],
        by_operator: { government: 25, commercial: 715, military: 15, academic: 25 },
        global_share_pct: 3.8,
        methodology_note: 'OneWeb (648 LEO broadband sats) accounts for ~83% of UK total. UK govt owns 42% of OneWeb. Excluding OneWeb, UK fleet is ~132 satellites (Inmarsat, Skynet milcom, SSTL, academic).',
    },
    launch: {
        total_historical_launches: 1,
        annual_series: [
            { year: 2023, total: 1, success: 0, failure: 1, partial: 0, manifest: GBR_MANIFEST_2023 },
        ],
        annual_series_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'Launch Library 2 API', url: 'https://thespacedevs.com/llapi', tier: 3, vintage: '2026' },
        ], notes: 'First UK orbital launch attempt (Virgin Orbit, Jan 2023, from Spaceport Cornwall) failed. No further attempts in 2024 or 2025. SaxaVord Spaceport (Shetland) targeting first launch mid-2026 with RFA One or ABL RS1.' },
        success_rate_pct: 0,
        vehicles: [],
        sites: [
            { name: 'SaxaVord Spaceport (Shetland)', status: 'dev', latitude: 60.8258, longitude: -0.8775, range_type: 'orbital', operators: ['SaxaVord', 'RFA'], inclination_note: 'Polar/SSO orbits from northernmost UK' },
            { name: 'Sutherland Spaceport', status: 'dev', latitude: 58.5170, longitude: -4.1810, range_type: 'orbital', operators: ['Orbex'], inclination_note: 'Polar/SSO; under construction' },
        ],
        industrial_readiness: 'emerging-launch',
    },
    key_missions: [
        // ── Historical Milestones ──
        { name: 'Ariel 1', year: 1962, type: 'Technology Demo', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.gov.uk/government/organisations/uk-space-agency', description: 'First British satellite and first international satellite (UK-built, US-launched). Studied cosmic rays and solar UV.' },
        { name: 'Prospero (X-3)', year: 1971, type: 'Technology Demo', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.gov.uk/government/organisations/uk-space-agency', description: 'Only satellite launched by a British rocket (Black Arrow). Still in orbit. UK\'s sole indigenous orbital launch.' },
        { name: 'Giotto (UK contribution)', year: 1986, type: 'Planetary Science', target: 'Halley\'s Comet', status: 'Completed', era: 'past_iconic', source_url: 'https://sci.esa.int/web/giotto', description: 'ESA mission with significant UK contribution. First close-up images of a comet nucleus (Halley, 596 km away).', partners: ['ESA'] },
        // ── Current Active ──
        { name: 'OneWeb Constellation', year: 2020, type: 'Communications', target: 'LEO', status: 'Operational (~600 satellites)', era: 'current_active', source_url: 'https://oneweb.net/', description: 'LEO broadband constellation. UK government is a major shareholder. Global coverage achieved 2023.' },
        { name: 'Inmarsat GX Fleet', year: 2013, type: 'Communications', target: 'GEO', status: 'Active', era: 'current_active', source_url: 'https://www.inmarsat.com/', description: 'UK-heritage global mobile satellite communications. Now part of Viasat. GX constellation in Ka-band.' },
        { name: 'SSTL (Surrey) small satellites', year: 1981, type: 'Earth Observation / Technology', target: 'LEO', status: 'Active (ongoing series)', era: 'current_active', source_url: 'https://www.sstl.co.uk/', description: 'Pioneer of low-cost small satellites. Over 70 satellites built and launched for multiple nations.' },
        { name: 'Bepi Colombo (UK contribution)', year: 2018, type: 'Planetary Science', target: 'Mercury', status: 'In transit (arrival Nov 2026)', era: 'current_active', source_url: 'https://sci.esa.int/web/bepicolombo', description: 'ESA-JAXA Mercury mission. UK provided MIXS X-ray spectrometer. Arrival delayed from Dec 2025 to Nov 2026 due to thruster issues.', partners: ['ESA', 'Japan'] },
        // ── Future ──
        { name: 'Skynet 6 (Military Comms)', year: 2026, type: 'Military Communications', target: 'GEO', status: 'In procurement', era: 'confirmed_future', source_url: 'https://www.gov.uk/government/organisations/uk-space-agency', description: 'Next-generation military satellite communications system for UK MoD.' },
        { name: 'SaxaVord First Launch', year: 2026, type: 'Launch Vehicle', target: 'LEO', status: 'Delayed (mid-2026)', era: 'confirmed_future', source_url: 'https://saxavord.space/', description: 'First orbital launch from UK soil. RFA One first stage destroyed in Aug 2024 test fire; targeting mid-2026 recovery launch.' },
        { name: 'UK National Space-Based PNT Programme', year: 2030, type: 'Navigation / PNT', target: 'LEO/MEO', status: 'Under study', era: 'proposed_future', source_url: 'https://www.gov.uk/government/organisations/uk-space-agency', description: 'Post-Brexit national positioning system to reduce GPS/Galileo dependency. Feasibility phase.' },
    ],
    international_programs: {
        memberships: ['ESA', 'Artemis Accords', 'COPUOS', 'CEOS', 'Five Eyes'],
        flagship_contributions: [
            { program: 'ESA', role: '3rd largest contributor at CM22 (GBP 1.84bn)', source_url: 'https://www.esa.int/About_Us/Corporate_news/Funding' },
            { program: 'Copernicus', role: 'UK rejoined Copernicus programme in 2024', source_url: 'https://www.copernicus.eu/' },
            { program: 'Artemis Accords', role: 'Founding signatory (2020)', source_url: 'https://www.nasa.gov/artemis-accords/' },
        ],
    },
};
