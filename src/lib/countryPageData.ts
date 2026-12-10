/**
 * Server-only data assembly for the crawlable /country/[iso3] pages (G4).
 *
 * Reads the audited dossier dump plus the satellite / ground-station /
 * budget side datasets and projects the facts a country page needs into a
 * single plain object. Everything here is read-only and runs at build time
 * (generateStaticParams + the page itself are server components), so it is
 * safe to import the multi-MB JSONs directly — they never reach the client
 * bundle from this module.
 *
 * Honesty contract: every datum is either real
 * with its source, or an explicit honest empty. We distinguish:
 *   · 'none'        → a verified finding that the thing does not exist
 *                     (e.g. "No dedicated space agency", "No astronauts").
 *   · 'not_indexed' → ALL IN SPACE has not yet indexed this datum.
 * Nothing is ever fabricated, estimated, or left silently blank.
 */

import dump from './database/audited_dump.json';
import { resolveByISO3 } from './countryRegistry';
import type { CountryMinimumProfile } from './dossierTypes';
import { getDisplayName } from './countryRegistry';
import { activeSatellitesFor } from './satellitesByCountry';
import { groundStationsFor } from './groundStations';
import { countedLaunchSites } from './launchSites';
import { budgetFor, fmtBudget, TIER_LABEL } from './budgetData';

/** The audited dump, keyed by upper-case ISO-3. 208 countries. */
const PROFILES = dump as unknown as Record<
    string,
    CountryMinimumProfile & {
        space_capability?: CountryMinimumProfile['space_capability'] & {
            tier_numeric?: number;
            agency_kind?: AgencyKind;
            agency_two_source?: boolean;
            agency_source?: { label: string; url?: string; dataDate?: string };
            /** What a research pass found this record gets wrong about
             *  itself. Written by the remediation ingests; see the agency
             *  block below for why it is rendered rather than stored. */
            space_agency_note?: string;
            agency_status?: string;
            agency_abolished_year?: number;
        };
    }
>;

export type AgencyKind =
    | 'national_agency'
    | 'institute'
    | 'in_formation'
    | 'host'
    | 'proxy'
    | 'other'
    | 'none';

/** Names for the 8 dossier countries missing from countryRegistry. */
const NAME_FALLBACK: Record<string, string> = {
    GUF: 'French Guiana',
    DMA: 'Dominica',
    SGP: 'Singapore',
    KIR: 'Kiribati',
    TUV: 'Tuvalu',
    NRU: 'Nauru',
    MHL: 'Marshall Islands',
    MAC: 'Macao',
};

/** Human-readable labels for the agency_kind taxonomy. */
const AGENCY_KIND_LABEL: Record<AgencyKind, string> = {
    national_agency: 'National space agency',
    institute: 'Space institute or research body',
    in_formation: 'Space agency in formation',
    host: 'Hosts an international or shared facility',
    proxy: 'Acts through a partner or regional body',
    other: 'Other space institution',
    none: 'No dedicated space agency',
};

const CAPABILITY_TIER_LABEL: Record<string, string> = {
    tier1_leading: 'Leading space power',
    tier2_advanced: 'Advanced space-faring nation',
    tier3_emerging: 'Emerging space nation',
    tier4_user: 'Active satellite user',
    tier4_nascent: 'Nascent native capability',
    /* Was "No civilian space institution", which contradicted the same page
     * whenever the record named one. Georgia is the clearest case: the tier
     * label said there was no civilian institution while the agency field
     * named the Abastumani Astrophysical Observatory, founded 1932. The tier
     * key is `no_agency`, and that is what it means: no national space
     * agency. A country in this tier may well hold an observatory, a
     * cartography centre or a university group, and the agency field names it
     * with its kind. */
    tier5_no_agency: 'No national space agency',
};

const TREATY_LABELS: { key: string; name: string; year: number }[] = [
    { key: 'outer_space_1967', name: 'Outer Space Treaty', year: 1967 },
    { key: 'rescue_1968', name: 'Rescue Agreement', year: 1968 },
    { key: 'liability_1972', name: 'Liability Convention', year: 1972 },
    { key: 'registration_1975', name: 'Registration Convention', year: 1975 },
    { key: 'moon_1979', name: 'Moon Agreement', year: 1979 },
];

const TREATY_STATUS_LABEL: Record<string, string> = {
    ratified: 'Ratified',
    signed_only: 'Signed only',
    no: 'Not a party',
};

export type Sourced<T> = {
    value: T;
    /** Honest status: real value, verified absence, or not-yet-indexed. */
    state: 'value' | 'none' | 'not_indexed';
    source?: { label: string; url?: string };
    note?: string;
};

export interface CountryPageData {
    iso3: string;          // upper-case
    slug: string;          // lower-case (URL)
    name: string;
    capabilityTier: Sourced<string>;
    /** Neighbouring dossiers in the same UN sub-region, for the reader and for
     *  the crawler. Without these the 208 pages form no link graph at all. */
    related: { iso3: string; name: string }[];
    /** Does the country launch to orbit from its own territory? Shown beside
     *  the tier so the rung, which is a judgement, sits next to the fact. */
    sovereignLaunch: boolean;
    agency: Sourced<{ name: string; kind: AgencyKind; kindLabel: string; established: number | null; twoSource: boolean }>;
    satellites: Sourced<number>;
    treaties: {
        rows: { name: string; year: number; status: string; statusKey: string }[];
        artemis: { member: boolean; signedDate?: string };
        source?: { label: string; url?: string };
    };
    launchSites: Sourced<{ name: string; operator: string; location: string; kind: string; firstYear?: number }[]>;
    astronauts: Sourced<{ name: string; agency: string; firstFlightYear: number; note?: string }[]>;
    strategy: Sourced<{
        title?: string; year?: number; url?: string; summary?: string; status: string;
        /** True when the document's own coverage period has already ended. */
        expired?: boolean;
        coverageEndYear?: number;
        successorTitle?: string;
        successorUrl?: string;
        expiryNote?: string;
    }>;
    budget: Sourced<{ display: string; year: number; tierLabel: string; agency: string }>;
    groundStations: Sourced<number>;
    milestones: { label: string; year: number }[];
    keyMissions: string[];
    eoUseCase?: string;
}

/** Every dossier ISO-3 key, lower-cased, for generateStaticParams. */
export function allCountrySlugs(): string[] {
    return Object.keys(PROFILES).map((k) => k.toLowerCase());
}

export function countryName(iso3: string): string {
    const upper = iso3.toUpperCase();
    const fromRegistry = getDisplayName(upper);
    if (fromRegistry && fromRegistry !== upper) return fromRegistry;
    return NAME_FALLBACK[upper] || upper;
}

function srcOf(s?: { label?: string; title?: string; publisher?: string; url?: string }) {
    if (!s) return undefined;
    const label = s.label || s.title || s.publisher;
    if (!label) return undefined;
    return { label, url: s.url };
}

/**
 * Build the page model for one ISO-3 code, or null if the dump has no
 * entry (the page route will 404 — we only generate the 208 real keys).
 */
export function getCountryPageData(iso3: string): CountryPageData | null {
    const upper = iso3.toUpperCase();
    const p = PROFILES[upper];
    if (!p) return null;

    const name = countryName(upper);
    const cap = p.space_capability;

    /* ── Related dossiers ─────────────────────────────────────────────
     *
     * Every one of the 208 country pages was an orphan: no server-rendered
     * link anywhere on the site pointed at any of them, and the /country index
     * that lists them all was itself unlinked from everywhere. The sitemap
     * declares them, which is a hint to a crawler, not a path through the
     * site. These are the other dossiers in the same UN sub-region, a
     * genuinely useful next click for a reader comparing neighbours and,
     * incidentally, the link graph the set never had. Sub-region rather than
     * continent: "Southern Europe" is a shortlist, "Europe" is a wall. */
    const here = resolveByISO3(upper);
    const related = here?.sub_region
        ? Object.keys(PROFILES)
              .filter((k) => k !== upper)
              .filter((k) => resolveByISO3(k)?.sub_region === here.sub_region)
              .map((k) => ({ iso3: k.toLowerCase(), name: countryName(k) }))
              .sort((a, b) => a.name.localeCompare(b.name))
              .slice(0, 10)
        : [];

    /* ── Capability tier ──────────────────────────────────────────────
     *
     * The rung is an ALL IN SPACE assessment, and it is cited as one.
     *
     * It used to carry `cap.source`, which is whatever backs the agency
     * record: for the Netherlands, the Netherlands Space Office homepage,
     * whose own `supports` field reads "space programme". So 208 crawlable
     * pages published a ranking of a country's standing in the words of an
     * organisation that never issued it. The NSO does not call the
     * Netherlands a leading space power; this platform did, and now says so.
     *
     * The same defect was removed from the press freedom bands and the
     * internet freedom ratings earlier this month. */
    const capabilityTier: Sourced<string> = cap
        ? {
              value: CAPABILITY_TIER_LABEL[cap.capability_tier] || cap.capability_tier,
              state: 'value',
              source: { label: 'ALL IN SPACE capability ladder · see methodology', url: '/methodology#capability-ladder' },
          }
        : { value: '', state: 'not_indexed' };

    // ── Agency (honest agency_kind) ──────────────────────────────────
    const kind: AgencyKind = (cap?.agency_kind as AgencyKind) || 'none';
    const agencyName = cap?.agency_name && cap.agency_name !== 'None' ? cap.agency_name : null;
    /* Where a research pass found the record wrong about itself, it wrote the
     * finding into space_agency_note. Those notes carry the substance: Qatar
     * has no agency after this platform published a fabricated one, Chile's
     * council was abolished in 2022, the Vatican's is an observatory. They
     * were rendered nowhere, so the country page kept
     * offering the generic line while the specific truth sat unused in the
     * record beside it. A status of abolished is said out loud rather than
     * left for the reader to find in the prose. */
    const agencyNote = cap?.space_agency_note as string | undefined;
    const abolished = cap?.agency_status === 'abolished';
    const abolishedLine = abolished
        ? `This body no longer exists${cap?.agency_abolished_year ? `, abolished in ${cap.agency_abolished_year}` : ''}.`
        : null;

    const agency: CountryPageData['agency'] =
        kind === 'none' || !agencyName
            ? {
                  value: { name: '', kind, kindLabel: AGENCY_KIND_LABEL[kind], established: null, twoSource: false },
                  state: 'none',
                  source: srcOf(cap?.agency_source) || srcOf(cap?.source),
                  note: agencyNote ?? 'No dedicated national space agency on record.',
              }
            : {
                  value: {
                      name: agencyName,
                      kind,
                      kindLabel: AGENCY_KIND_LABEL[kind],
                      established: cap?.agency_established ?? null,
                      twoSource: !!cap?.agency_two_source,
                  },
                  state: 'value',
                  source: srcOf(cap?.agency_source) || srcOf(cap?.source),
                  note: [abolishedLine, agencyNote].filter(Boolean).join(' ') || undefined,
              };

    // ── Satellites (owner-state count via GCAT) ──────────────────────
    const satCount = activeSatellitesFor(upper);
    const satellites: Sourced<number> = {
        value: satCount,
        state: satCount > 0 ? 'value' : 'none',
        source: {
            label: 'GCAT · General Catalog of Artificial Space Objects (J. McDowell) · May 2026 snapshot',
            url: 'https://planet4589.org/space/gcat/',
        },
        /* The workspace shows a different number for the same country, from
         * the live CelesTrak SATCAT, and it is often a long way off: France
         * reads 146 here and 76 there, Spain 47 and 52. Two catalogues with
         * different owner-attribution rules, read months apart. Neither is
         * wrong and this page is the citable one, so it says which catalogue
         * and when, and warns that the live view will not match. Reconciling
         * the two is a data question, not a wording one. */
        note: satCount > 0
            ? 'Counted from the GCAT May 2026 snapshot. The interactive workspace shows a live '
              + 'CelesTrak figure, which uses different owner-attribution rules and will differ.'
            : 'No operational satellites attributed to this state in GCAT.',
    };

    // ── UN treaties ──────────────────────────────────────────────────
    const lf = p.legal_framework;
    const treatyRows = lf
        ? TREATY_LABELS.map((t) => {
              const status = (lf.un_treaties as Record<string, string>)[t.key] || 'no';
              return { name: t.name, year: t.year, status: TREATY_STATUS_LABEL[status] || status, statusKey: status };
          })
        : [];
    const treaties: CountryPageData['treaties'] = {
        rows: treatyRows,
        artemis: { member: !!lf?.artemis_accords?.member, signedDate: lf?.artemis_accords?.signed_date },
        source: lf?.sources?.length ? srcOf(lf.sources[0]) : undefined,
    };

    // ── Launch sites ─────────────────────────────────────────────────
    const lc = p.launch_centres;
    /* Counted sites only. The array also holds facilities recorded for
     * completeness that have never hosted a launch, and sites a country
     * uses without holding · see src/lib/launchSites.ts. */
    const counted = countedLaunchSites(lc?.centres as Array<{ counts_as_launch_site?: boolean }> | undefined) as typeof lc extends undefined ? never[] : NonNullable<typeof lc>['centres'];
    const launchSites: CountryPageData['launchSites'] = lc
        ? counted.length
            ? {
                  value: counted.map((c) => ({
                      name: c.name,
                      operator: c.operator,
                      location: c.location,
                      kind: c.kind,
                      firstYear: c.first_launch_year,
                  })),
                  state: 'value',
                  source: lc.sources?.length ? srcOf(lc.sources[0]) : undefined,
              }
            : {
                  value: [],
                  state: 'none',
                  source: lc.sources?.length ? srcOf(lc.sources[0]) : undefined,
                  note: lc.summary || 'No national launch infrastructure.',
              }
        : { value: [], state: 'not_indexed' };

    // ── Astronauts ───────────────────────────────────────────────────
    const ppl = p.people;
    const astronauts: CountryPageData['astronauts'] = ppl
        ? ppl.astronauts.length
            ? {
                  value: ppl.astronauts.map((a) => ({
                      name: a.name,
                      agency: a.agency,
                      firstFlightYear: a.first_flight_year,
                      note: a.note,
                  })),
                  state: 'value',
                  source: ppl.sources?.length ? srcOf(ppl.sources[0]) : undefined,
              }
            : {
                  value: [],
                  state: 'none',
                  source: ppl.sources?.length ? srcOf(ppl.sources[0]) : undefined,
                  note: 'No nationals have flown in space on record.',
              }
        : { value: [], state: 'not_indexed' };

    // ── National strategy ────────────────────────────────────────────
    const ns = p.national_strategy;
    const strategy: CountryPageData['strategy'] = ns
        ? ns.status === 'not_applicable'
            ? {
                  value: { status: ns.status, summary: ns.summary_one_line },
                  state: 'none',
                  source: ns.sources?.length ? srcOf(ns.sources[0]) : undefined,
                  note: ns.summary_one_line || 'No national space programme requiring a strategy.',
              }
            : {
                  value: {
                      status: ns.status,
                      title: ns.document_title,
                      year: ns.publication_year,
                      url: ns.url,
                      summary: ns.summary_one_line,
                      /* Nine of these documents had a coverage period that has
                       * already ended, and the page presented every one of them
                       * as the country's current strategy. Four have a named
                       * successor. Marked in the data; it has to
                       * reach the page or marking it changed nothing. */
                      expired: ns.expired === true,
                      coverageEndYear: ns.coverage_end_year,
                      successorTitle: ns.successor_title ?? undefined,
                      successorUrl: ns.successor_url ?? undefined,
                      expiryNote: ns.expiry_note,
                  },
                  state: 'value',
                  source: ns.sources?.length ? srcOf(ns.sources[0]) : undefined,
              }
        : { value: { status: 'unknown' }, state: 'not_indexed' };

    // ── Space budget (honest empty when unknown) ─────────────────────
    const b = budgetFor(upper);
    const budget: CountryPageData['budget'] = b
        ? {
              value: {
                  display: fmtBudget(b.budgetUsd),
                  year: b.year,
                  tierLabel: TIER_LABEL[b.tier],
                  agency: b.agency,
              },
              state: 'value',
              source: b.source,
          }
        : { value: { display: '', year: 0, tierLabel: '', agency: '' }, state: 'not_indexed', note: 'No published space budget indexed for this country.' };

    // ── Ground stations (count) ──────────────────────────────────────
    const gs = groundStationsFor(upper);
    const groundStations: Sourced<number> = {
        value: gs.length,
        state: gs.length > 0 ? 'value' : 'not_indexed',
        source: { label: 'ALL IN SPACE curated ground-station dataset (operator-sourced)', url: '/sources' },
        note: gs.length > 0 ? undefined : 'No principal ground stations indexed for this country yet.',
    };

    // ── Milestones ───────────────────────────────────────────────────
    const milestones: { label: string; year: number }[] = [];
    if (agency.state === 'value' && agency.value.established) {
        milestones.push({ label: `${agency.value.name} established`, year: agency.value.established });
    }
    const earliestLaunch = launchSites.state === 'value'
        ? launchSites.value.map((c) => c.firstYear).filter((y): y is number => !!y).sort((a, c) => a - c)[0]
        : undefined;
    if (earliestLaunch) milestones.push({ label: 'First orbital launch from national soil', year: earliestLaunch });
    const earliestAstronaut = astronauts.state === 'value'
        ? astronauts.value.map((a) => a.firstFlightYear).filter((y): y is number => !!y).sort((a, c) => a - c)[0]
        : undefined;
    if (earliestAstronaut) milestones.push({ label: 'First national in space', year: earliestAstronaut });
    milestones.sort((a, b2) => a.year - b2.year);

    return {
        iso3: upper,
        slug: upper.toLowerCase(),
        name,
        capabilityTier,
        related,
        sovereignLaunch: p.launch_centres?.sovereign_launch_capable === true,
        agency,
        satellites,
        treaties,
        launchSites,
        astronauts,
        strategy,
        budget,
        groundStations,
        milestones,
        keyMissions: cap?.key_missions || [],
        eoUseCase: p.eo_relevance?.primary_use_case,
    };
}
