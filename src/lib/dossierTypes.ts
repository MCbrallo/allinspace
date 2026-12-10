// ── CORE TYPES ────────────────────────────────────────────────────────────────
export type EvidenceQuality =
    | 'official_data'      // World Bank, ITU, Census, UNOOSA
    | 'official_law'       // Constitutional/legislative text
    | 'harmonized_census'  // Harmonized multi-country census data
    | 'survey_evidence'    // Cross-national or country survey (Pew, Wellcome, WVS)
    | 'regional_survey'    // Regional barometer (Afrobarometer, Latinobarómetro, etc.)
    | 'curated_directory'  // MRG, UNESCO WAL directory
    | 'structural_proxy'   // Model output derived from structural indicators
    | 'rule_based'         // Rule-based estimate, documented logic
    | 'curated_note';      // Expert note, no direct primary source

// 4-level confidence: replaces old high/medium/low with clearer labels
export type ConfidenceLevel = 'high' | 'moderate' | 'limited' | 'exploratory';

export interface DossierSource {
    title: string;
    publisher: string;
    year: number | string;
    url?: string;
    tier: 1 | 2 | 3 | 4;      // 1 = global official, 2 = regional official/survey, 3 = curated, 4 = inferred
    quality: EvidenceQuality;
    supports: string;           // what specific claim this source backs
}

// ── SECTION 1: POPULATION ────────────────────────────────────────────────────
export interface PopulationSection {
    total: number | null;
    year: number;
    source: DossierSource;
    urbanization_pct?: number;
    youth_share_pct?: number;      // % under 25
    median_age?: number;
    note?: string;
    confidence: ConfidenceLevel;
}

// ── SECTION 2: LANGUAGES ─────────────────────────────────────────────────────
export interface LanguagesSection {
    official: string[];
    major_spoken: string[];
    diversity_note: string;
    delivery_complexity: 'low' | 'medium' | 'high' | 'very_high';  // for channel planning
    source_type: EvidenceQuality;
    source: DossierSource;
    coverage_note?: string;
    confidence: ConfidenceLevel;
}

// ── SECTION 3: COMMUNITIES ───────────────────────────────────────────────────
export interface CommunitiesSection {
    indigenous_note?: string;
    minorities_note?: string;
    census_categories_note?: string;
    data_quality: 'strong' | 'partial' | 'limited';
    source_type: EvidenceQuality;
    sources: DossierSource[];
    summary: string;
    confidence: ConfidenceLevel;
}

// ── SECTION 4: INTERNET ──────────────────────────────────────────────────────
export interface InternetSection {
    users_pct: number | null;
    year: number;
    source: DossierSource;
    mobile_note?: string;
    urban_rural_note?: string;
    broadband_note?: string;
    confidence: ConfidenceLevel;
}

// ── SECTION 5: SPACE CULTURE ─────────────────────────────────────────────────
export interface SpaceCultureSection {
    institutional_note?: string;
    historical_note?: string;
    cultural_note?: string;
    contemporary_note?: string;
    minority_contributions_note?: string;
    source_type: EvidenceQuality;
    sources: DossierSource[];
    summary: string;
    confidence: ConfidenceLevel;
}

// ── SECTION 6: TRUST & PUBLIC CONTEXT ────────────────────────────────────────
export interface TrustSection {
    institutional_trust: 'high' | 'moderate' | 'low' | 'unknown';
    science_trust: 'high' | 'moderate' | 'low' | 'unknown';
    media_trust: 'high' | 'moderate' | 'low' | 'unknown';
    key_findings: string[];       // 2–4 concrete survey findings
    survey_source?: DossierSource;
    implications_note: string;    // what this means for space communication
    confidence: ConfidenceLevel;
}

// ── SECTION 7: SPACE SUPPORT ─────────────────────────────────────────────────
export type SpaceSupportEvidenceTier =
    | 'direct_country_survey'     // Country-specific public opinion survey on space
    | 'macro_regional_survey'     // Multi-country survey covering the region
    | 'academic_comparable'       // Academic study on space attitudes
    | 'structural_proxy'          // Estimated from structural indicators
    | 'insufficient_evidence';    // No usable data

export interface SpaceSupportSection {
    evidence_tier: SpaceSupportEvidenceTier;
    support_level_estimate?: 'high' | 'moderate' | 'low' | 'unknown';
    survey_headline?: string;     // Top direct finding if available
    proxy_note?: string;          // Explanation if evidence_tier is proxy/insufficient
    communication_implication: string;  // What this means for how to frame messaging
    sources: DossierSource[];
    confidence: ConfidenceLevel;
}

// ── SECTION 8: SPACE CAPABILITY ──────────────────────────────────────────────
/**
 * Capability tier · the dossier's rating of how mature a country is in
 * space activity. Mirrors the values present in `audited_dump.json`,
 * which evolved beyond the original four tiers as the dossier grew:
 *
 * CAUTION · this list described a ladder the data does not follow. It named
 * FRA, IND and JPN as tier2 examples while the dump has had all three in
 * tier1 for months, and it implied tier1 is a rule about launch and crewed
 * flight when in practice the rung also weighs institutional and industrial
 * standing: NLD, DEU and ITA sit in tier1 with no sovereign launch. The text
 * describes what the values mean as used. The user-facing
 * definition lives on /methodology#capability-ladder, and the country page
 * prints the launch and crew facts beside the rung so the judgement is never
 * mistaken for a measurement.
 *
 *   tier1_leading    · sustained independent programme · own launch capability
 *                      and crewed or deep-space missions, OR standing of that
 *                      order through institutional and industrial weight
 *                      (USA, CHN, RUS, IND, JPN, FRA, DEU, ITA, NLD)
 *   tier2_advanced   · substantial national capability across several domains,
 *                      with or without an indigenous launcher (GBR, KOR, ISR…)
 *   tier3_emerging   · national agency operating satellites, no indigenous launch
 *   tier4_user       · passive consumer of space services (most small states)
 *   tier4_nascent    · early-stage native capability building (KEN, ETH, GHA,
 *                      UGA, RWA, etc. · distinct from tier4_user by intent)
 *   tier5_no_agency  · no national space agency. NOT "no institution at
 *                      all": a country here may hold an observatory, a
 *                      remote-sensing centre or a university group, and
 *                      `agency_name` names it with `agency_kind` saying what
 *                      it is. The looser reading was published as a page
 *                      label and contradicted the records
 *                      beside it.
 */
export type SpaceCapabilityTier =
    | 'tier1_leading'
    | 'tier2_advanced'
    | 'tier3_emerging'
    | 'tier4_user'
    | 'tier4_nascent'
    | 'tier5_no_agency';

export interface SpaceCapabilitySection {
    capability_tier: SpaceCapabilityTier;
    agency_name?: string;
    agency_established?: number;
    key_missions: string[];       // Notable missions or contributions (2–5)
    satellite_user: boolean;      // Does the country operationally use satellites?
    space_law_note?: string;
    source: DossierSource;
    confidence: ConfidenceLevel;
}

// ── SECTION 9: COMMUNICATION ENVIRONMENT ─────────────────────────────────────
export interface CommunicationEnvironmentSection {
    press_freedom_score?: number;   // RSF score (0–100, lower = worse)
    press_freedom_tier?: 'good' | 'satisfactory' | 'problematic' | 'difficult' | 'very_serious';
    press_freedom_year?: number;
    internet_freedom?: 'free' | 'partly_free' | 'not_free' | 'unrated'; // Freedom House FotN
    internet_freedom_year?: number;
    digital_restrictions_note?: string;
    broadcast_environment_note?: string;
    implications_for_space_comm: string;
    sources: DossierSource[];
    confidence: ConfidenceLevel;
}

// ── SECTION 10: CHANNEL SUITABILITY ──────────────────────────────────────────
export type ChannelScore = 'high' | 'medium' | 'low' | 'not_applicable';

export interface ChannelSuitabilitySection {
    // Channel scores derived from structural model (not direct preference data)
    short_video: ChannelScore;
    broadcast_tv: ChannelScore;
    radio: ChannelScore;
    social_media: ChannelScore;
    school_university: ChannelScore;
    policy_briefing: ChannelScore;
    community_led: ChannelScore;
    print_offline: ChannelScore;
    // Basis and caveats
    model_basis: string;          // Explains what structural indicators drove the scores
    top_channels: string[];       // Top 2–3 recommended channels
    caveats: string[];
    confidence: ConfidenceLevel;
}

// ── SECTION 11: DEMOGRAPHICS ─────────────────────────────────────────────────
export interface DemographicsSection {
    age_profile_note?: string;    // Summary of population age structure
    education_note?: string;      // Literacy / tertiary education context
    urban_rural_split?: string;   // Descriptive split
    connectivity_profile?: string; // Who has internet access and how
    gender_context_note?: string;
    source: DossierSource;
    confidence: ConfidenceLevel;
}

// ── SECTION 12: RISKS & BLIND SPOTS ──────────────────────────────────────────
export interface RisksSection {
    key_risks: string[];          // 2–5 risks to communication effectiveness
    data_gaps: string[];          // What information is missing
    local_validation_needed: string[]; // What must be confirmed on the ground
    confidence: ConfidenceLevel;
}

// ── SECTION 13: SOURCES ──────────────────────────────────────────────────────
// Auto-aggregated from all other sections — no separate data needed

// ── SECTION 14: METHOD NOTES ─────────────────────────────────────────────────
export interface MethodSection {
    direct_evidence_count: number;
    proxy_indicator_count: number;
    inferred_count: number;
    sections_with_direct_evidence: string[];
    sections_with_proxy: string[];
    overall_completeness_pct: number;  // 0–100
}

// ── SECTION 15: LEGAL FRAMEWORK ──────────────────────────────────────────────
/**
 * Country's posture against the international space-law instruments.
 *
 * UN treaty status uses UNOOSA's three states: `ratified` (accession,
 * ratification, acceptance, approval or succession), `signed_only` (signed
 * but not yet ratified), `no` (no instrument deposited). The membership
 * regimes (Artemis Accords, MTCR, HCOC) are binary — a country is on the
 * official roster or it is not. Every country in the database receives a
 * `legal_framework` block, even if all values are `'no'` / `false`: the
 * absence of membership is a verified finding, not a missing value.
 */
export type UNTreatyStatus = 'ratified' | 'signed_only' | 'no';

export interface LegalFrameworkSection {
    un_treaties: {
        outer_space_1967:  UNTreatyStatus;  // Outer Space Treaty
        rescue_1968:       UNTreatyStatus;  // Rescue Agreement
        liability_1972:    UNTreatyStatus;  // Liability Convention
        registration_1975: UNTreatyStatus;  // Registration Convention
        moon_1979:         UNTreatyStatus;  // Moon Agreement
    };
    artemis_accords: { member: boolean; signed_date?: string; order?: number };
    mtcr:            { member: boolean; joined_year?: number };
    hcoc:            { member: boolean; subscribed_date?: string };
    /** Sources for the four datasets, all tier-1 official. */
    sources: DossierSource[];
    confidence: ConfidenceLevel;
    /** Free-form note: withdrawals, pending ratifications, special caveats. */
    note?: string;
}

// ── SECTION 20: LAUNCH CENTRES ───────────────────────────────────────────────
/**
 * National launch infrastructure — spaceports, sounding-rocket ranges and
 * sea-based launch platforms. Most countries have none; a country with no
 * launch infrastructure is recorded with `centres: []` and a clear note,
 * which the UI renders as a verified finding (not a missing field).
 */
export type LaunchCentreKind =
    | 'orbital'          // Routinely launches to orbit
    | 'orbital_planned'  // Under construction or recently announced
    | 'suborbital'       // Sounding-rocket range or commercial sub-orbital
    | 'sea_based'        // Sea-launch platform or maritime launch zone
    | 'air_launch'       // Airborne carrier-aircraft operation
    | 'retired';         // Formerly operational, now closed

export interface LaunchCentreEntry {
    name: string;
    operator: string;
    location: string;
    latitude?: number;
    longitude?: number;
    kind: LaunchCentreKind;
    /** Year of first orbital launch (or first operation for sub-orbital). */
    first_launch_year?: number;
    /** Brief note on capability — typical vehicles, mission profile. */
    note?: string;
    /** Verifiable primary source for the entry. */
    source: { label: string; url: string };
}

export interface LaunchCentresSection {
    centres: LaunchCentreEntry[];
    /** Sovereign-launch indicator. */
    sovereign_launch_capable: boolean;
    /** 1-line summary tying the entries together; useful for empty rosters. */
    summary?: string;
    sources: DossierSource[];
    confidence: ConfidenceLevel;
}

// ── SECTION 19: NATIONAL STRATEGY ────────────────────────────────────────────
/**
 * The published national space strategy or master plan, where one exists.
 * A handful of countries (~70 globally) publish formal multi-year space
 * strategies; the rest either rely on policy statements embedded in
 * broader S&T or defence plans, or have no published strategy at all.
 *
 * `status` distinguishes three honest cases:
 *   present        → country has a published, dated strategy doc.
 *   embedded       → strategy exists but is inside a broader S&T / defence
 *                    plan rather than a stand-alone space document.
 *   not_applicable → no national space programme requiring a strategy.
 */
export type NationalStrategyStatus = 'present' | 'embedded' | 'not_applicable';

export interface NationalStrategySection {
    status: NationalStrategyStatus;
    document_title?: string;
    publication_year?: number;
    /** Direct link to the published strategy (gov.* PDF preferred). */
    url?: string;
    /** Next published review year if the strategy declares one. */
    next_review?: number;
    /** One-line summary of the strategy's top priority. */
    summary_one_line?: string;
    /** Free-form note — caveats, status notes, embedded-source detail. */
    note?: string;
    /**
     * Currency of the document.
     *
     * Twelve records carried a date range in the title and were checked one by
     * one against primary sources. Nine had a coverage period that had already
     * ended while the platform still presented them as the country's current
     * strategy. Two of the twelve were false alarms and are worth remembering:
     * France's "2025-2040" is a live horizon, and Norway's "Meld. St. 10
     * (2019-2020)" is a parliamentary session number on a white paper that is
     * still in force. A range in a title is not automatically a validity window.
     */
    expired?: boolean;
    coverage_end_year?: number;
    successor_title?: string | null;
    successor_url?: string | null;
    expiry_note?: string;
    sources: DossierSource[];
    confidence: ConfidenceLevel;
}

// ── SECTION 18: PEOPLE ───────────────────────────────────────────────────────
/**
 * The people who carry the country's space story — flag-bearers field
 * teams should know. Two parts:
 *
 *  1. `astronauts` — every individual of the country's nationality who has
 *     flown a spaceflight (or is officially selected and trained, with note).
 *     Sourced from the official agency biographies (NASA, ESA, Roscosmos,
 *     JAXA, CSA, CNSA, ISRO, KARI, UAE Space Agency, Axiom, etc.) plus the
 *     Association of Space Explorers (ASE) directory.
 *
 *  2. `notable_scientists` — historical founders or principal scientists
 *     of the national space programme, included only where their role is
 *     clearly documented in official agency histories or peer-reviewed
 *     literature. Most countries leave this empty.
 *
 * Countries with no astronauts and no documented founder receive an empty
 * arrays + a `confidence: 'limited'` flag — a verified finding, not a gap.
 */
export interface PeopleSection {
    astronauts: {
        name: string;
        /** Year of first spaceflight (or selection year if not yet flown). */
        first_flight_year: number;
        /** Agency the person flew with (e.g. "NASA", "ESA", "Roscosmos"). */
        agency: string;
        /** Notable missions or programmes (e.g. ["Apollo 11", "Skylab 4"]). */
        missions?: string[];
        /** Short context — e.g. "first Black African in space". */
        note?: string;
    }[];
    notable_scientists?: {
        name: string;
        role: string;             // "Founder of ISRO", "Lead designer of Soyuz"
        years_active?: string;    // "1962-1996", "1957-1966"
    }[];
    sources: DossierSource[];
    confidence: ConfidenceLevel;
}

// ── SECTION 17: MEDIA LANDSCAPE ──────────────────────────────────────────────
/**
 * Concrete media-distribution context for a country: the public broadcaster,
 * the top newspapers, the dominant social platform, and mobile penetration.
 * This is the operational complement to the structural `channel_suitability`
 * scores — recommending "broadcast TV" is only useful if the field team
 * knows the broadcaster's name and reach. Sourced from the Reuters Institute
 * Digital News Report (annual), national broadcasters' own published data,
 * and ITU mobile-cellular subscriptions.
 */
export interface MediaLandscapeSection {
    /** Principal public-service broadcaster (where one exists). */
    public_broadcaster?: { name: string; reach_pct?: number; url?: string };
    /** Top 1-3 newspapers by reach or circulation, ordered. */
    top_newspapers: { name: string; reach_pct?: number; circulation?: number }[];
    /** Most-used social platform by national reach (e.g. 'WhatsApp', 'WeChat'). */
    dominant_social_platform?: string;
    /** Mobile-cellular subscriptions per 100 inhabitants, ITU latest. */
    mobile_penetration_pct?: number;
    /** Short narrative tying it together (1-2 sentences). */
    note?: string;
    sources: DossierSource[];
    confidence: ConfidenceLevel;
}

// ── SECTION 16: EO RELEVANCE ─────────────────────────────────────────────────
/**
 * The single field that says **why space matters here, right now**. A
 * country's principal Earth-observation use case + the recurrent hazards
 * where satellite data drives operational decisions + the EO services the
 * country actually consumes today.
 *
 * Sources: UN-SPIDER country profiles (UN Office for Outer Space Affairs),
 * GEOSS country reports, ESA Earthnet country uses, and national space
 * agency reports. Every country in the database receives a block, even
 * those whose EO relevance is small or inferred — in which case
 * `confidence` is 'limited' and the note explains the reasoning.
 */
export interface EoRelevanceSection {
    /** One-line headline: the principal operational use case (e.g.
     *  "Deforestation monitoring of the Amazon basin"). */
    primary_use_case: string;
    /** 2-5 recurrent natural hazards where satellite monitoring is the
     *  primary or supporting tool (e.g. ["Cyclones", "Coastal flooding"]). */
    recurrent_hazards: string[];
    /** 3-6 EO services / constellations the country operationally consumes
     *  (e.g. ["Sentinel-1/2", "Landsat", "GPM", "MODIS"]). */
    consumed_services: string[];
    /** Optional 1-2 sentence narrative tying it together. */
    note?: string;
    source: DossierSource;
    confidence: ConfidenceLevel;
}

// ── ENRICHMENTS ──────────────────────────────────────────────────────────────
export interface CountryEnrichment {
    title: string;
    description: string;
    source: DossierSource;
}

// ── MASTER DOSSIER TYPE ───────────────────────────────────────────────────────
export interface CountryMinimumProfile {
    iso3: string;
    // Core 5 sections (always present)
    population: PopulationSection;
    languages: LanguagesSection;
    communities: CommunitiesSection;
    internet: InternetSection;
    space_culture: SpaceCultureSection;
    // Extended 7 sections (present if specific profile, or with regional defaults)
    trust?: TrustSection;
    space_support?: SpaceSupportSection;
    space_capability?: SpaceCapabilitySection;
    communication_environment?: CommunicationEnvironmentSection;
    channel_suitability?: ChannelSuitabilitySection;
    demographics?: DemographicsSection;
    risks?: RisksSection;
    legal_framework?: LegalFrameworkSection;
    eo_relevance?: EoRelevanceSection;
    media_landscape?: MediaLandscapeSection;
    people?: PeopleSection;
    national_strategy?: NationalStrategySection;
    launch_centres?: LaunchCentresSection;
    country_enrichments?: CountryEnrichment[];
}
