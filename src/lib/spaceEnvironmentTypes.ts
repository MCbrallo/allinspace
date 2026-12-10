// ═══════════════════════════════════════════════════════════════════
// SPACE ENVIRONMENT — Type Definitions
// ═══════════════════════════════════════════════════════════════════

// ── Enums ────────────────────────────────────────────────────────
export type Provenance = 'official' | 'intergovernmental' | 'structured_secondary' | 'derived' | 'live_feed' | 'curated_note';
export type Confidence = 'high' | 'medium' | 'low';
export type MaturityTag = 'emerging' | 'established' | 'major' | 'superpower' | 'specialized' | 'downstream-led';
export type QuickTag =
    | 'launch-capable' | 'astronaut-producing' | 'heavy-lift' | 'strong-commercial'
    | 'civil-dominant' | 'military-significant' | 'deep-space-active' | 'spaceport-operator'
    | 'ESA-linked' | 'Artemis-linked' | 'lunar-active' | 'EO-led';
export type VehicleStatus = 'active' | 'dev' | 'retired';
export type VehicleClass = 'small' | 'medium' | 'heavy' | 'super-heavy';
export type Reusability = 'expendable' | 'partial' | 'full';
export type SiteStatus = 'active' | 'dev' | 'proposed' | 'retired';
export type SplitVisibility = 'full' | 'partial' | 'opaque';
export type IndustrialReadiness = 'sovereign-launch' | 'dependent-on-foreign' | 'emerging-launch' | 'no-launch';
export type MissionEra = 'past_iconic' | 'current_active' | 'confirmed_future' | 'proposed_future';

// ── Meta / Provenance ────────────────────────────────────────────
export interface SourceRef {
    name: string;
    url?: string;
    tier: 1 | 2 | 3 | 4;
    access_date?: string;
    vintage?: string;
}

export interface FieldMeta {
    provenance: Provenance;
    confidence: Confidence;
    sources: SourceRef[];
    notes?: string;
    stale_warning?: boolean;
}

// ── Identity ─────────────────────────────────────────────────────
export interface AgencyInfo {
    name: string;
    acronym: string;
    type: 'civil' | 'military' | 'dual' | 'commercial_regulator';
    founded_year: number;
    website: string;
}

export interface CountryIdentity {
    country_name: string;
    iso_alpha3: string;
    iso_alpha2: string;
    region: string;
    agencies: AgencyInfo[];
    maturity_tag: MaturityTag;
    quick_tags: QuickTag[];
    summary: string;
    evidence_completeness_pct: number;
    source_count_total: number;
    source_count_official: number;
    last_updated: string;
}

// ── Economy ──────────────────────────────────────────────────────
export interface BudgetLineItem {
    category: string;
    amount_usd: number;
    share_pct?: number;
}

export interface BudgetYearDetail {
    source_name: string;
    source_url: string;
    notes: string;
    line_items?: BudgetLineItem[];
}

export interface YearSectorSplit {
    civil_pct: number;
    defense_pct: number | null;
    commercial_pct: number;
    is_approximate: boolean;
}

export interface BudgetSeriesEntry {
    year: number;
    usd: number;
    detail?: BudgetYearDetail;
    sector_split?: YearSectorSplit;
}

export interface SectorBreakdown {
    civil_pct: number | null;
    defense_pct: number | null;
    commercial_pct: number | null;
    split_visibility: SplitVisibility;
}

export interface SpaceEconomy {
    annual_budget_usd: number;
    annual_budget_usd_meta: FieldMeta;
    budget_pct_gdp: number;
    budget_series: BudgetSeriesEntry[];
    sector_breakdown: SectorBreakdown;
    sector_breakdown_meta: FieldMeta;
    human_capital: {
        total_workforce: number | null;
        workforce_note: string;
    };
    human_capital_meta: FieldMeta;
}

// ── Orbital Assets ───────────────────────────────────────────────
export interface OrbitDistribution {
    LEO: number;
    MEO: number;
    GEO: number;
    HEO: number;
}

export interface PurposeEntry {
    category: string;
    count: number;
}

export interface OrbitalAssets {
    total_active_satellites: number;
    total_active_meta: FieldMeta;
    registered_objects_unoosa: number | null;
    registered_meta: FieldMeta;
    by_orbit: OrbitDistribution;
    by_purpose: PurposeEntry[];
    by_operator: {
        government: number;
        commercial: number;
        military: number;
        academic: number;
    };
    global_share_pct: number;
    methodology_note: string;
}

// ── Launch ───────────────────────────────────────────────────────
export interface LaunchVehicle {
    name: string;
    operator: string;
    status: VehicleStatus;
    vehicle_class: VehicleClass;
    reusability: Reusability;
    payload_leo_kg: number | null;
    first_flight_year: number;
    annual_cadence: number | null;
}

export interface LaunchLogEntry {
    date: string;
    vehicle: string;
    mission: string;
    payload: string;
    orbit: string;
    outcome: 'success' | 'failure' | 'partial';
    source_url: string;
}

export interface AnnualLaunchEntry {
    year: number;
    total: number;
    success: number;
    failure: number;
    partial: number;
    notes?: string;
    manifest?: LaunchLogEntry[];
}

export interface LaunchSite {
    name: string;
    status: SiteStatus;
    latitude: number;
    longitude: number;
    range_type: 'orbital' | 'suborbital' | 'test';
    operators: string[];
    inclination_note: string;
}

export interface LaunchCapability {
    total_historical_launches: number;
    annual_series: AnnualLaunchEntry[];
    annual_series_meta: FieldMeta;
    success_rate_pct: number;
    vehicles: LaunchVehicle[];
    sites: LaunchSite[];
    industrial_readiness: IndustrialReadiness;
}

// ── Missions ─────────────────────────────────────────────────────
export interface MissionEntry {
    name: string;
    year: number;
    end_year?: number;
    type: string;
    target: string;
    status: string;
    era: MissionEra;
    source_url: string;
    description?: string;
    partners?: string[];
}

// ── International Programs ───────────────────────────────────────
export interface InternationalPrograms {
    memberships: string[];
    flagship_contributions: {
        program: string;
        role: string;
        source_url: string;
    }[];
}

// ── Master Profile ───────────────────────────────────────────────
export interface SpaceCountryProfile {
    identity: CountryIdentity;
    economy: SpaceEconomy;
    orbital_assets: OrbitalAssets;
    launch: LaunchCapability;
    key_missions: MissionEntry[];
    international_programs: InternationalPrograms;
}

// ── Global Summary (fully sourced) ──────────────────────────────
export interface GlobalSummary {
    total_space_economy_usd: number;
    total_space_economy_meta: FieldMeta;
    total_government_budgets_usd: number;
    launches_ytd: number;
    launches_ytd_meta: FieldMeta;
    active_satellites: number;
    active_satellites_meta: FieldMeta;
    countries_with_agencies: number;
    countries_with_agencies_meta: FieldMeta;
    countries_with_launch_capability: number;
    countries_with_launch_capability_meta: FieldMeta;
    total_registered_objects: number;
    total_registered_meta: FieldMeta;
    artemis_signatories: number;
    artemis_signatories_meta: FieldMeta;
    orbital_health: string;
    orbital_health_meta: FieldMeta;
}
