// ══════════════════════════════════════════════════════════════════════════════
// SPACE ECOSYSTEM · Shared Types and Data Version
// ══════════════════════════════════════════════════════════════════════════════
//
// Provenance:
//   · Companies, sectors and coordinates curated from official company
//     filings, agency press releases and OpenStreetMap geolocation.
//   · Regional KPI aggregates derived from the dossier profiles in
//     src/lib/dossierProfiles*.ts. Numbers reflect the dossier edition
//     listed in `DATA_VERSION` below, so consumers can detect drift.
//   · Every company has a `websiteUrl` field; the company is verifiable.
//
// When refreshing data, bump `DATA_VERSION.refreshedAt` and update the
// dossier edition string so downstream readers (the ecosystem page,
// regional reports) can disclose the vintage.

/** Data vintage. Bump on every meaningful refresh of this file. */
export const DATA_VERSION = {
    refreshedAt: '2026-05-20',
    dossierEdition: '2026.1',
    notes: 'Aggregates computed from dossierProfiles edition 2026.1. Company list curated against agency and corporate sources as of refreshedAt.',
} as const;

// ── Sector Definitions ──────────────────────────────────────────────────────

export interface SectorDef {
    id: string;
    label: string;
    color: string;
    icon: any;
    description: string;
}

// ── Company Definitions ─────────────────────────────────────────────────────

export interface CompanyDef {
    id: string;
    name: string;
    sectorId: string;
    description: string;
    websiteUrl: string;
    coordinates: [number, number]; // [lat, lng]
    locationName: string;
    foundedYear: number;
    employeeRange?: string;

    // ── Audit / provenance ──────────────────────────
    // All optional for backwards compatibility with pre-audit entries.
    // For NEW entries added after 2026-05-21, sourceUrl + confidence +
    // lastVerified are REQUIRED by curation policy (enforced by the
    // staging validator, not by the TypeScript compiler).
    /** Operational state of the company at last verification.
     *  Closed vocabulary enforced by the staging validator:
     *  'Operational' | 'Startup/Early-stage' | 'Acquired/Merged'
     *  | 'Defunct/Inactive' | 'Subsidiary/Division'. Stored as plain
     *  string so the COMPANIES array literal doesn't blow up TS
     *  inference at >1000 entries. */
    status?: string;
    /** Primary citation supporting the entry (company web, agency
     *  directory, Wikipedia article). Always required for new entries. */
    sourceUrl?: string;
    /** Confidence in the data point. Closed vocabulary enforced by
     *  the staging validator: 'legacy' = imported pre-audit and needs
     *  a verification pass; 'high' | 'medium' | 'low' = audited. */
    confidence?: string;
    /** ISO date YYYY-MM-DD of the last manual verification. */
    lastVerified?: string;
}

// ── Transmissions (Bulletin Board / Marketplace Announcements) ──────────────

export interface TransmissionDef {
    id: string;
    companyId: string;     // links to CompanyDef.id
    sectorId: string;      // allows sector-based filtering
    title: string;
    message: string;
    type: 'offering' | 'seeking' | 'announcement';
    contactUrl?: string;
    postedDate: string;    // ISO date
    promoted?: boolean;    // gold highlight treatment
}
