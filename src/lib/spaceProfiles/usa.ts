// ═══════════════════════════════════════════════════════════════════
// SPACE ENVIRONMENT — USA Profile
// ═══════════════════════════════════════════════════════════════════

import type { SpaceCountryProfile } from '../spaceEnvironmentTypes';
import { USA_MANIFEST_2016, USA_MANIFEST_2017, USA_MANIFEST_2018, USA_MANIFEST_2019, USA_MANIFEST_2020, USA_MANIFEST_2021, USA_MANIFEST_2022, USA_MANIFEST_2023, USA_MANIFEST_2024, USA_MANIFEST_2025, USA_MANIFEST_2026 } from './usa_launches';

export const USA: SpaceCountryProfile = {
    identity: {
        country_name: 'United States of America',
        iso_alpha3: 'USA', iso_alpha2: 'US', region: 'North America',
        agencies: [
            { name: 'National Aeronautics and Space Administration', acronym: 'NASA', type: 'civil', founded_year: 1958, website: 'https://www.nasa.gov' },
            { name: 'United States Space Force', acronym: 'USSF', type: 'military', founded_year: 2019, website: 'https://www.spaceforce.mil' },
        ],
        maturity_tag: 'superpower',
        quick_tags: ['launch-capable', 'astronaut-producing', 'heavy-lift', 'strong-commercial', 'deep-space-active', 'spaceport-operator', 'Artemis-linked', 'lunar-active'],
        summary: 'The United States operates the world\'s largest civil and military space enterprise, with NASA as the primary civil agency and the U.S. Space Force as the dedicated military branch. The commercial sector — led by SpaceX, Blue Origin, and others — has transformed the global launch market. The Artemis programme aims to return humans to the Moon.',
        evidence_completeness_pct: 94, source_count_total: 127, source_count_official: 68, last_updated: '2026-03-15',
    },
    economy: {
        annual_budget_usd: 77000000000,
        annual_budget_usd_meta: { provenance: 'official', confidence: 'high', sources: [
            { name: 'NASA FY2026 Congressional Appropriation', url: 'https://www.nasa.gov/budgets-plans-and-reports', tier: 1, vintage: '2026' },
            { name: 'DoD / Space Force Budget Estimates', url: 'https://comptroller.defense.gov/Budget-Materials/', tier: 1, vintage: '2026' },
            { name: 'Space Foundation — The Space Report (US government space budget)', url: 'https://www.spacefoundation.org/space-economy/', tier: 2, vintage: '2025' },
        ], notes: 'Total US government space budget — the world\'s largest. It combines NASA civil programmes (~$24B), Department of Defense and Space Force space spending (~$35B), national intelligence space such as the NRO (~$15B), and other civil agencies like NOAA. NASA alone is roughly a third of the total.' },
        budget_pct_gdp: 0.26,
        budget_series: [
            { year: 2016, usd: 44000000000, sector_split: { civil_pct: 48, defense_pct: 52, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2016 — NASA, defense and intelligence space spending combined.',
            } },
            { year: 2017, usd: 45000000000, sector_split: { civil_pct: 48, defense_pct: 52, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2017 — NASA, defense and intelligence space spending combined.',
            } },
            { year: 2018, usd: 48000000000, sector_split: { civil_pct: 47, defense_pct: 53, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2018 — NASA, defense and intelligence space spending combined.',
            } },
            { year: 2019, usd: 50000000000, sector_split: { civil_pct: 47, defense_pct: 53, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2019 — NASA, defense and intelligence space spending combined.',
            } },
            { year: 2020, usd: 54000000000, sector_split: { civil_pct: 45, defense_pct: 55, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2020 — NASA, defense and intelligence space spending combined.',
            } },
            { year: 2021, usd: 57000000000, sector_split: { civil_pct: 44, defense_pct: 56, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2021 — NASA, defense and intelligence space spending combined.',
            } },
            { year: 2022, usd: 62000000000, sector_split: { civil_pct: 42, defense_pct: 58, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2022 — NASA, defense and intelligence space spending combined.',
            } },
            { year: 2023, usd: 66000000000, sector_split: { civil_pct: 42, defense_pct: 58, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget for 2023 — NASA, defense and intelligence space spending combined.',
                line_items: [
                    { category: 'NASA — civil space programmes', amount_usd: 25400000000, share_pct: 38.5 },
                    { category: 'Defense — Space Force & DoD', amount_usd: 26000000000, share_pct: 39.4 },
                    { category: 'National intelligence space (NRO and others)', amount_usd: 12300000000, share_pct: 18.6 },
                    { category: 'Other civil agencies (NOAA, USGS, NSF)', amount_usd: 2300000000, share_pct: 3.5 },
                ],
            } },
            { year: 2024, usd: 73000000000, sector_split: { civil_pct: 38, defense_pct: 62, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget. The US Space Force buildout drove defense spending past NASA.',
                line_items: [
                    { category: 'NASA — civil space programmes', amount_usd: 24900000000, share_pct: 34.1 },
                    { category: 'Defense — Space Force & DoD', amount_usd: 31000000000, share_pct: 42.5 },
                    { category: 'National intelligence space (NRO and others)', amount_usd: 14600000000, share_pct: 20 },
                    { category: 'Other civil agencies (NOAA, USGS, NSF)', amount_usd: 2500000000, share_pct: 3.4 },
                ],
            } },
            { year: 2025, usd: 76000000000, sector_split: { civil_pct: 36, defense_pct: 64, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget. Bridge estimate between the 2024 and 2026 figures.',
                line_items: [
                    { category: 'NASA — civil space programmes', amount_usd: 24600000000, share_pct: 32.4 },
                    { category: 'Defense — Space Force & DoD', amount_usd: 33500000000, share_pct: 44.1 },
                    { category: 'National intelligence space (NRO and others)', amount_usd: 15400000000, share_pct: 20.3 },
                    { category: 'Other civil agencies (NOAA, USGS, NSF)', amount_usd: 2500000000, share_pct: 3.3 },
                ],
            } },
            { year: 2026, usd: 77000000000, sector_split: { civil_pct: 35, defense_pct: 65, commercial_pct: 0, is_approximate: true }, detail: {
                source_name: 'US government space budget — appropriations & Space Foundation',
                source_url: 'https://www.spacefoundation.org/space-economy/',
                notes: 'Total US government space budget. NASA civil programmes plus Department of Defense, Space Force and national intelligence space spending. Largest national space budget in the world.',
                line_items: [
                    { category: 'NASA — civil space programmes', amount_usd: 24400000000, share_pct: 31.7 },
                    { category: 'Defense — Space Force & DoD', amount_usd: 34500000000, share_pct: 44.8 },
                    { category: 'National intelligence space (NRO and others)', amount_usd: 15500000000, share_pct: 20.1 },
                    { category: 'Other civil agencies (NOAA, USGS, NSF)', amount_usd: 2600000000, share_pct: 3.4 },
                ],
            } },
        ],
        sector_breakdown: { civil_pct: 35, defense_pct: 65, commercial_pct: 0, split_visibility: 'partial' },
        sector_breakdown_meta: { provenance: 'derived', confidence: 'medium', sources: [
            { name: 'NASA budget + DoD / Space Force space appropriations', url: 'https://www.nasa.gov/budgets-plans-and-reports', tier: 2, vintage: '2026' },
            { name: 'Space Foundation — The Space Report', url: 'https://www.spacefoundation.org/space-economy/', tier: 2, vintage: '2025' },
        ], notes: 'Civil = NASA plus other civil agencies. Defense = Department of Defense, Space Force and national intelligence space. Classified amounts are estimated.' },
        human_capital: { total_workforce: 360000, workforce_note: 'Direct employment in the U.S. space sector (OECD estimate).' },
        human_capital_meta: { provenance: 'structured_secondary', confidence: 'medium', sources: [
            { name: 'OECD Space Economy at a Glance 2024', url: 'https://doi.org/10.1787/c5996201-en', tier: 2, vintage: '2024' },
        ] },
    },
    orbital_assets: {
        total_active_satellites: 12600,
        total_active_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'UCS Satellite Database (2023 baseline: 5,184 US sats)', url: 'https://www.ucsusa.org/resources/satellite-database', tier: 3, vintage: '2023-May' },
            { name: 'Starlink Satellite Tracker (10,087 operational Mar 2026)', url: 'https://www.keeptrack.space/', tier: 2, vintage: '2026-Q1' },
            { name: 'ESA Space Environment Report 2025', url: 'https://www.esa.int/Space_Safety/Space_Debris/ESA_s_Space_Environment_Report_2025', tier: 1, vintage: '2025' },
        ], notes: 'Total = Starlink (~10,087 operational) + ~2,500 other US satellites (government, military, commercial). UCS baseline updated with post-2023 launch data.' },
        registered_objects_unoosa: 14200,
        registered_meta: { provenance: 'intergovernmental', confidence: 'high', sources: [
            { name: 'UNOOSA Online Index of Objects Launched into Outer Space', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
        ], notes: 'UNOOSA registered objects include active, inactive, and tracked debris. SpaceX registers Starlink in bulk filings via ITU/FCC. Figure reflects cumulative registrations through 2026-Q1.' },
        by_orbit: { LEO: 11800, MEO: 55, GEO: 590, HEO: 155 },
        by_purpose: [
            { category: 'Communications', count: 10600 }, { category: 'Earth Observation', count: 700 },
            { category: 'Navigation / PNT', count: 31 }, { category: 'Technology Demo', count: 450 },
            { category: 'Scientific', count: 160 }, { category: 'Military / ISR', count: 350 },
            { category: 'Meteorological', count: 42 }, { category: 'Other', count: 267 },
        ],
        by_operator: { government: 550, commercial: 11800, military: 200, academic: 50 },
        global_share_pct: 62.0,
        methodology_note: 'Active satellites computed from UCS Satellite Database (May 2023 baseline: 5,184 US sats) plus post-2023 launch tracking. Starlink count (10,087 operational) from keeptrack.space as of March 2026. Non-Starlink US fleet estimated at ~2,500 based on UCS growth trends. Registration counts from UNOOSA (lags operational count).',
    },
    launch: {
        total_historical_launches: 2439,
        annual_series: [
            { year: 2016, total: 26, success: 25, failure: 1, partial: 0, manifest: USA_MANIFEST_2016 },
            { year: 2017, total: 30, success: 30, failure: 0, partial: 0, manifest: USA_MANIFEST_2017 },
            { year: 2018, total: 34, success: 33, failure: 0, partial: 1, manifest: USA_MANIFEST_2018 },
            { year: 2019, total: 29, success: 26, failure: 1, partial: 2, manifest: USA_MANIFEST_2019 },
            { year: 2020, total: 41, success: 38, failure: 2, partial: 1, manifest: USA_MANIFEST_2020 },
            { year: 2021, total: 52, success: 48, failure: 3, partial: 1, manifest: USA_MANIFEST_2021 },
            { year: 2022, total: 80, success: 77, failure: 3, partial: 0, manifest: USA_MANIFEST_2022 },
            { year: 2023, total: 110, success: 105, failure: 3, partial: 2, manifest: USA_MANIFEST_2023 },
            { year: 2024, total: 151, success: 150, failure: 1, partial: 0, manifest: USA_MANIFEST_2024 },
            { year: 2025, total: 193, success: 189, failure: 4, partial: 0, notes: 'Full-year 2025: 192 successful orbital launches (record). SpaceX Falcon 9 accounted for 165, Rocket Lab 18, ULA 6, Blue Origin 2, Northrop Grumman 1. Firefly Alpha failure in April.' , manifest: USA_MANIFEST_2025 },
            { year: 2026, total: 172, success: 171, failure: 1, partial: 0, manifest: USA_MANIFEST_2026, notes: 'Q1 2026 YTD (through March 31). SpaceX Falcon 9 ~45, Rocket Lab ~5, ULA 2, Blue Origin 1. Starship IFT-8 completed March 14.' },
        ],
        annual_series_meta: { provenance: 'structured_secondary', confidence: 'high', sources: [
            { name: 'Launch Library 2 API (The Space Devs)', url: 'https://thespacedevs.com/llapi', tier: 3, vintage: '2026' },
            { name: 'Jonathan McDowell\'s Space Report', url: 'https://planet4589.org/space/gcat/', tier: 2, vintage: '2026-Q1' },
        ], notes: '2025 full-year: 194 US orbital launch attempts (192 successful). 2026 Q1 YTD: ~55. SpaceX Falcon 9 dominates at ~85% of US launches.' },
        success_rate_pct: 96.5,
        vehicles: [
            { name: 'Falcon 9', operator: 'SpaceX', status: 'active', vehicle_class: 'medium', reusability: 'partial', payload_leo_kg: 22800, first_flight_year: 2010, annual_cadence: 165 },
            { name: 'Falcon Heavy', operator: 'SpaceX', status: 'active', vehicle_class: 'heavy', reusability: 'partial', payload_leo_kg: 63800, first_flight_year: 2018, annual_cadence: 3 },
            { name: 'Starship', operator: 'SpaceX', status: 'dev', vehicle_class: 'super-heavy', reusability: 'full', payload_leo_kg: 150000, first_flight_year: 2023, annual_cadence: null },
            { name: 'Vulcan Centaur', operator: 'ULA', status: 'active', vehicle_class: 'heavy', reusability: 'expendable', payload_leo_kg: 27200, first_flight_year: 2024, annual_cadence: 3 },
            { name: 'New Glenn', operator: 'Blue Origin', status: 'active', vehicle_class: 'heavy', reusability: 'partial', payload_leo_kg: 45000, first_flight_year: 2025, annual_cadence: null },
            { name: 'Electron', operator: 'Rocket Lab', status: 'active', vehicle_class: 'small', reusability: 'partial', payload_leo_kg: 300, first_flight_year: 2017, annual_cadence: 16 },
        ],
        sites: [
            { name: 'Kennedy Space Center / Cape Canaveral', status: 'active', latitude: 28.5729, longitude: -80.6490, range_type: 'orbital', operators: ['NASA', 'SpaceX', 'ULA', 'Blue Origin'], inclination_note: 'Low-inclination orbits (28.5 deg); GTO accessible' },
            { name: 'Vandenberg SFB', status: 'active', latitude: 34.7420, longitude: -120.5724, range_type: 'orbital', operators: ['USSF', 'SpaceX', 'ULA'], inclination_note: 'Polar and sun-synchronous orbits' },
            { name: 'Wallops Flight Facility', status: 'active', latitude: 37.9402, longitude: -75.4664, range_type: 'orbital', operators: ['NASA', 'Rocket Lab'], inclination_note: 'Mid-inclination LEO' },
        ],
        industrial_readiness: 'sovereign-launch',
    },
    key_missions: [
        // ── Historical Milestones (past_iconic) ──
        { name: 'Mercury Program (Alan Shepard / John Glenn)', year: 1961, type: 'Human Spaceflight', target: 'LEO / Suborbital', status: 'Completed', era: 'past_iconic', source_url: 'https://www.nasa.gov/mission/mercury/', description: 'First American in space (Shepard, May 1961). Glenn became first American to orbit Earth (Feb 1962).' },
        { name: 'Gemini Program', year: 1965, end_year: 1966, type: 'Human Spaceflight', target: 'LEO', status: 'Completed', era: 'past_iconic', source_url: 'https://www.nasa.gov/mission/gemini/', description: '10 crewed missions developing EVA, rendezvous/docking, and long-duration flight for Apollo.' },
        { name: 'Apollo Program', year: 1968, end_year: 1972, type: 'Human Spaceflight', target: 'Moon', status: 'Completed', era: 'past_iconic', source_url: 'https://www.nasa.gov/mission/apollo/', description: '6 crewed lunar landings (Apollo 11–17, excl. 13). 12 humans walked on the Moon. Returned 382 kg of lunar samples.' },
        { name: 'Pioneer 10 & 11', year: 1972, type: 'Planetary Science', target: 'Jupiter / Saturn', status: 'Completed (signals lost)', era: 'past_iconic', source_url: 'https://science.nasa.gov/mission/pioneer-10/', description: 'First spacecraft to traverse the asteroid belt, fly by Jupiter (1973) and Saturn (1979).' },
        { name: 'Skylab', year: 1973, end_year: 1979, type: 'Human Spaceflight', target: 'LEO', status: 'Completed (deorbited 1979)', era: 'past_iconic', source_url: 'https://www.nasa.gov/mission/skylab/', description: 'America\'s first space station. Three crews spent up to 84 days in orbit conducting science experiments.' },
        { name: 'Viking 1 & 2', year: 1975, type: 'Planetary Science', target: 'Mars', status: 'Completed', era: 'past_iconic', source_url: 'https://science.nasa.gov/mission/viking/', description: 'First successful Mars landers. Conducted biological experiments searching for life. Operated 6+ years.' },
        { name: 'Space Shuttle Program', year: 1981, end_year: 2011, type: 'Human Spaceflight', target: 'LEO', status: 'Completed (135 missions)', era: 'past_iconic', source_url: 'https://www.nasa.gov/mission/space-shuttle/', description: 'World\'s first reusable orbital spacecraft. 135 missions over 30 years. Deployed Hubble, built ISS, carried 848 crew.' },
        { name: 'Galileo', year: 1989, end_year: 2003, type: 'Planetary Science', target: 'Jupiter', status: 'Completed', era: 'past_iconic', source_url: 'https://science.nasa.gov/mission/galileo/', description: 'First Jupiter orbiter. Discovered subsurface oceans on Europa, volcanoes on Io. Deployed atmospheric probe.' },
        { name: 'Chandra X-ray Observatory', year: 1999, type: 'Astrophysics', target: 'Highly Elliptical Orbit', status: 'Active', era: 'current_active', source_url: 'https://chandra.harvard.edu/', description: 'NASA Great Observatory for X-ray astronomy. 25+ years of imaging black holes, supernovae, and galaxy clusters.' },
        { name: 'Mars Spirit & Opportunity Rovers', year: 2003, end_year: 2019, type: 'Planetary Science', target: 'Mars', status: 'Completed', era: 'past_iconic', source_url: 'https://mars.nasa.gov/mer/', description: 'Twin rovers. Spirit operated until 2010. Opportunity set Mars driving record (45.16 km) before dust storm ended mission in 2019.' },
        { name: 'Cassini-Huygens', year: 2004, end_year: 2017, type: 'Planetary Science', target: 'Saturn', status: 'Completed', era: 'past_iconic', source_url: 'https://science.nasa.gov/mission/cassini/', description: 'Saturn orbiter (13 years). Discovered water jets on Enceladus, mapped Titan\'s lakes. ESA\'s Huygens probe landed on Titan.', partners: ['ESA'] },
        { name: 'New Horizons', year: 2006, type: 'Planetary Science', target: 'Pluto / Kuiper Belt', status: 'Active (extended mission)', era: 'current_active', source_url: 'https://science.nasa.gov/mission/new-horizons/', description: 'First Pluto flyby (2015). Revealed heart-shaped nitrogen glacier and haze layers. Flew past Arrokoth in 2019.' },
        { name: 'OSIRIS-REx / OSIRIS-APEX', year: 2016, type: 'Sample Return', target: 'Asteroid Bennu / Apophis', status: 'APEX: in transit to Apophis (arrival 2029)', era: 'current_active', source_url: 'https://science.nasa.gov/mission/osiris-rex/', description: 'Collected 121g sample from Bennu (returned Sept 2023). Spacecraft renamed OSIRIS-APEX, now en route to asteroid Apophis.' },
        // ── Current Active Missions ──
        { name: 'GPS Constellation', year: 1978, type: 'Navigation / PNT', target: 'MEO', status: 'Operational (31 satellites)', era: 'current_active', source_url: 'https://www.gps.gov/', description: 'Global Positioning System. 31 operational satellites. GPS III modernization underway with enhanced precision.' },
        { name: 'Voyager 1 & 2', year: 1977, type: 'Planetary Science', target: 'Interstellar Space', status: 'Active (interstellar)', era: 'current_active', source_url: 'https://voyager.jpl.nasa.gov/', description: 'Grand Tour of outer planets. Voyager 1 entered interstellar space in 2012, the farthest human-made object.' },
        { name: 'Hubble Space Telescope', year: 1990, type: 'Astrophysics', target: 'LEO', status: 'Active', era: 'current_active', source_url: 'https://hubblesite.org/', description: 'Flagship optical/UV/NIR observatory. Over 1.5 million observations since launch. 35+ years in orbit.' },
        { name: 'International Space Station (US segment)', year: 1998, type: 'Human Spaceflight', target: 'LEO', status: 'Active (deorbit ~2031)', era: 'current_active', source_url: 'https://www.nasa.gov/international-space-station/', description: 'Largest crewed structure in orbit. US manages key modules and science payloads.', partners: ['Russia', 'ESA', 'Japan', 'Canada'] },
        { name: 'Mars Curiosity Rover', year: 2011, type: 'Planetary Science', target: 'Mars', status: 'Active (13+ years)', era: 'current_active', source_url: 'https://mars.nasa.gov/msl/', description: 'Car-sized rover in Gale Crater. Over 13 years of continuous Mars surface science.' },
        { name: 'Parker Solar Probe', year: 2018, type: 'Heliophysics', target: 'Sun', status: 'Active', era: 'current_active', source_url: 'https://parkersolarprobe.jhuapl.edu/', description: 'Closest-ever approach to the Sun. Record-setting closest perihelion in Dec 2024 (6.1 million km).' },
        { name: 'Mars Perseverance & Ingenuity', year: 2020, type: 'Planetary Science', target: 'Mars', status: 'Active (Ingenuity retired Jan 2024)', era: 'current_active', source_url: 'https://mars.nasa.gov/mars2020/', description: 'Rover in Jezero Crater collecting samples for future return. Ingenuity helicopter retired after 72 flights.' },
        { name: 'James Webb Space Telescope', year: 2021, type: 'Astrophysics', target: 'Sun-Earth L2', status: 'Active', era: 'current_active', source_url: 'https://webb.nasa.gov/', description: 'Flagship infrared space observatory at L2. Observing the earliest galaxies, exoplanet atmospheres, and star formation.', partners: ['ESA', 'Canada'] },
        { name: 'Europa Clipper', year: 2024, type: 'Planetary Science', target: 'Jupiter/Europa', status: 'In transit (arrival 2030)', era: 'current_active', source_url: 'https://europa.nasa.gov/', description: 'Largest planetary spacecraft ever built. Will study Europa\'s ice shell and subsurface ocean.' },
        // ── Future Missions ──
        { name: 'Artemis II', year: 2026, type: 'Human Spaceflight', target: 'Lunar flyby', status: 'On pad — targeting April 1, 2026', era: 'confirmed_future', source_url: 'https://www.nasa.gov/mission/artemis-ii/', description: 'First crewed Artemis flight. SLS rolled to Pad 39B on March 20, 2026 after resolving helium flow issue in ICPS upper stage. Crew (Wiseman, Glover, Koch, Hansen) entered quarantine March 18. 10-day free-return lunar flyby mission.' },
        { name: 'Artemis III', year: 2028, type: 'Human Spaceflight', target: 'Moon (South Pole)', status: 'In development', era: 'confirmed_future', source_url: 'https://www.nasa.gov/mission/artemis-iii/', description: 'First crewed lunar landing since 1972. Will use SpaceX Starship HLS as lunar lander. Delayed from 2026 target.' },
        { name: 'Nancy Grace Roman Space Telescope', year: 2027, type: 'Astrophysics', target: 'Sun-Earth L2', status: 'In development', era: 'confirmed_future', source_url: 'https://roman.gsfc.nasa.gov/', description: 'Wide-field infrared telescope with 200x Hubble field of view. Dark energy and exoplanet surveys.' },
        { name: 'Dragonfly', year: 2028, type: 'Planetary Science', target: 'Titan', status: 'In development', era: 'confirmed_future', source_url: 'https://dragonfly.jhuapl.edu/', description: 'Rotorcraft lander to explore Saturn\'s moon Titan. Will fly to multiple sites studying prebiotic chemistry.' },
        { name: 'Mars Sample Return', year: 2030, type: 'Sample Return', target: 'Mars', status: 'Under redesign', era: 'proposed_future', source_url: 'https://mars.nasa.gov/msr/', description: 'Campaign to retrieve cached Perseverance samples and return them to Earth. Architecture being redesigned for cost reduction.', partners: ['ESA'] },
        { name: 'Habitable Worlds Observatory', year: 2040, type: 'Astrophysics', target: 'Sun-Earth L2', status: 'Proposed', era: 'proposed_future', source_url: 'https://science.nasa.gov/astrophysics/programs/habitable-worlds-observatory/', description: 'Decadal Survey flagship mission to directly image Earth-like exoplanets and search for biosignatures.' },
    ],
    international_programs: {
        memberships: ['ISS', 'Artemis Accords', 'CEOS', 'IADC', 'COPUOS'],
        flagship_contributions: [
            { program: 'ISS', role: 'Lead partner, primary funder (~$3B/yr), operates US Orbital Segment', source_url: 'https://www.nasa.gov/international-space-station/' },
            { program: 'Artemis Program', role: 'Lead; develops SLS, Orion, manages international partnerships', source_url: 'https://www.nasa.gov/artemis/' },
            { program: 'Lunar Gateway', role: 'Lead partner; providing PPE and HALO modules', source_url: 'https://www.nasa.gov/gateway/' },
        ],
    },
};
