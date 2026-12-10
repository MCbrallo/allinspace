// ═══════════════════════════════════════════════════════════════════
// SPACE ENVIRONMENT — Data Resolver
// Imports individual profiles and provides lookup functions
// ═══════════════════════════════════════════════════════════════════

import type { SpaceCountryProfile, GlobalSummary } from './spaceEnvironmentTypes';
import { USA } from './spaceProfiles/usa';
import { CHN } from './spaceProfiles/chn';
import { IND } from './spaceProfiles/ind';
import { JPN } from './spaceProfiles/jpn';
import { FRA } from './spaceProfiles/fra';
import { ARE } from './spaceProfiles/are';
import { RUS } from './spaceProfiles/rus';
import { KOR } from './spaceProfiles/kor';
import { DEU } from './spaceProfiles/deu';
import { GBR } from './spaceProfiles/gbr';

// ── Registry ─────────────────────────────────────────────────────
const spaceProfiles: Record<string, SpaceCountryProfile> = {
    USA, CHN, IND, JPN, FRA, ARE, RUS, KOR, DEU, GBR,
};

export function getSpaceProfile(iso3: string): SpaceCountryProfile | null {
    return spaceProfiles[iso3.toUpperCase()] || null;
}

export function getAllSpaceProfiles(): SpaceCountryProfile[] {
    return Object.values(spaceProfiles);
}

export function getAvailableCountries(): { iso3: string; iso2: string; name: string }[] {
    return Object.values(spaceProfiles).map(p => ({
        iso3: p.identity.iso_alpha3,
        iso2: p.identity.iso_alpha2,
        name: p.identity.country_name,
    }));
}

export function getGlobalSummary(): GlobalSummary {
    const profiles = Object.values(spaceProfiles);
    return {
        total_space_economy_usd: 613000000000,
        total_space_economy_meta: {
            provenance: 'structured_secondary', confidence: 'high',
            sources: [
                { name: 'Space Foundation: The Space Report 2025 Q2', url: 'https://www.spacefoundation.org/the-space-report/', tier: 2, vintage: '2025' },
                { name: 'Satellite Industry Association: SSIR 2025', url: 'https://www.sia.org/annual-state-of-the-satellite-industry-report', tier: 2, vintage: '2025' },
            ],
            notes: 'Global space economy reached a record $613B in 2024 (Space Foundation Q2 2025 report), +7.8% YoY. Commercial activity: 78% of total. Government budgets: $132B (22%). US alone: $77B (national security + civil). Estimate scope: commercial satellite services, manufacturing, ground equipment, launch, and government programs.',
        },
        total_government_budgets_usd: profiles.reduce((sum, p) => sum + p.economy.annual_budget_usd, 0),
        launches_ytd: 321,
        launches_ytd_meta: {
            provenance: 'structured_secondary', confidence: 'high',
            sources: [
                { name: 'Jonathan McDowell — Jonathan\'s Space Report (JSR)', url: 'https://planet4589.org/space/jsr/jsr.html', tier: 2, vintage: '2025-12' },
                { name: 'Payload Space — 2025 Year in Review', url: 'https://payloadspace.com/', tier: 3, vintage: '2025-12' },
            ],
            notes: '321 successful orbital launches in 2025 — an all-time annual record (+24% vs 2024). 329 total attempts. US accounted for ~192 launches. Over 4,500 satellites deployed in 2025 alone.',
        },
        active_satellites: 14959,
        active_satellites_meta: {
            provenance: 'structured_secondary', confidence: 'high',
            sources: [
                { name: 'Jonathan McDowell — Jonathan\'s Space Report (JSR)', url: 'https://planet4589.org/space/jsr/jsr.html', tier: 2, vintage: '2026-03-18' },
                { name: 'ESA Space Debris Office', url: 'https://www.esa.int/Space_Safety/Space_Debris/Space_debris_by_the_numbers', tier: 2, vintage: '2026-03' },
            ],
            notes: 'As of March 18 2026 (JSR): 14,959 active payloads — 9,982 Starlink + 3,018 other maneuverable + 1,959 non-maneuverable. Starlink alone exceeded 10,000 operational satellites by late March 2026.',
        },
        countries_with_agencies: 77,
        countries_with_agencies_meta: {
            provenance: 'intergovernmental', confidence: 'medium',
            sources: [
                { name: 'UNOOSA COPUOS Member States', url: 'https://www.unoosa.org/oosa/en/ourwork/copuos/members/evolution.html', tier: 1, vintage: '2025' },
            ],
        },
        countries_with_launch_capability: 13,
        countries_with_launch_capability_meta: {
            provenance: 'structured_secondary', confidence: 'high',
            sources: [
                { name: 'Gunter\'s Space Page — Orbital Launch Log', url: 'https://space.skyrocket.de/directories/chronology.htm', tier: 2, vintage: '2025' },
                { name: 'Space Launch Report', url: 'https://www.spacelaunchreport.com/', tier: 2, vintage: '2025' },
            ],
            notes: 'Countries that have independently placed payloads into orbit: USA, Russia, France (Arianespace/ESA), Japan, China, UK, India, Israel, Iran, North Korea, South Korea, New Zealand (Rocket Lab), and Australia (SSC). Count varies by inclusion criteria (e.g. domestic soil vs. domestic vehicle).',
        },
        total_registered_objects: 19500,
        total_registered_meta: {
            provenance: 'intergovernmental', confidence: 'high',
            sources: [
                { name: 'UNOOSA Online Index of Objects Launched into Outer Space', url: 'https://www.unoosa.org/oosa/osoindex/search-ng.jspx', tier: 1, vintage: '2026' },
            ],
        },
        artemis_signatories: 70,
        artemis_signatories_meta: {
            provenance: 'official', confidence: 'high',
            sources: [
                { name: 'NASA Artemis Accords Signatories', url: 'https://www.nasa.gov/artemis-accords/', tier: 1, vintage: '2026-08' },
                { name: 'NASA Welcomes Mauritius as 70th Artemis Accords Signatory', url: 'https://www.nasa.gov/organizations/oiir/artemis-accords/nasa-welcomes-mauritius-as-70th-artemis-accords-signatory/', tier: 1, vintage: '2026-07' },
            ],
            notes: '70 signatories as of August 2026. Mauritius (70th) signed on 17 July 2026. The Artemis Accords are bilateral agreements; new signatories are added periodically.',
        },
        orbital_health: 'Amber',
        orbital_health_meta: {
            provenance: 'derived', confidence: 'medium',
            sources: [
                { name: 'ESA Space Environment Report 2025', url: 'https://www.esa.int/Space_Safety/Space_Debris/ESA_s_Space_Environment_Report', tier: 2, vintage: '2025' },
                { name: 'IADC Annual Report', url: 'https://www.iadc-home.org/documents_public', tier: 2, vintage: '2025' },
            ],
            notes: 'Amber: conjunction events and fragmentation events rising; 329 attempts / 321 successful orbital launches in 2025 (all-time record); ~4,500+ satellites deployed; compliance with 25-year deorbit guideline ~60–70%; mega-constellation growth (Starlink >10,000 active) accelerating debris environment complexity.',
        },
    };
}
