import { buildFallbackProfile } from './dossierDefaults';
import type { CountryMinimumProfile } from './dossierTypes';
import { generateAlgorithmicChannelSuitability } from './channelSuitabilityModel';
import globalDB from './database/audited_dump.json';

/**
 * The country dossier database — the compiled, audited profile set
 * (208 countries, World-Bank / ITU / RSF / agency sourced). Serves the
 * single audited dump rather than the legacy modular profile files.
 */
export const ALL_PROFILES: Record<string, CountryMinimumProfile> = globalDB as any;

/**
 * Resolve a country dossier by ISO3 code.
 * Always returns a non-empty profile, never null.
 * When no specific profile exists, returns the regional default.
 */
export function resolveCountryDossier(iso3: string): CountryMinimumProfile & { _is_specific: boolean } {
    const upper = iso3.toUpperCase();
    const specific = ALL_PROFILES[upper];

    let baseProfile: CountryMinimumProfile;
    let isSpecific = false;

    if (specific) {
        baseProfile = { ...specific };
        isSpecific = true;
    } else {
        baseProfile = { ...buildFallbackProfile(upper) };
    }

    // Always inject algorithmic channel suitability if missing.
    if (!baseProfile.channel_suitability) {
        baseProfile.channel_suitability = generateAlgorithmicChannelSuitability(baseProfile);
    }

    return { ...baseProfile, _is_specific: isSpecific };
}

export type { CountryMinimumProfile };
