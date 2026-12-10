/**
 * Treaty entity public API  / Tier 3.
 *
 *   treatyFor(id)               · merged record (featured + dossier + wikidata)
 *   findTreatyByName(needle)    · pivot resolver · returns the record whose
 *                                 name / shortName / altNames matches the
 *                                 free-form string sitting in a dossier or
 *                                 entity surface
 *   tiersFor(id)                · which tier carries the record · drives the
 *                                 ficha tier badge same as for companies
 *   signatoriesFor(id)          · convenience accessor · returns the merged
 *                                 signatory list for one instrument, sorted
 *                                 ratified first then signed_only
 *
 * Three data tiers (see treatyTypes.ts for the contract):
 *
 *   1 · FEATURED   the 8 hand-curated records in featuredTreaties.ts ·
 *                  full description, articles, depositary, full-text
 *                  URL, sources. Authoritative copy.
 *
 *   2 · DOSSIER    per-country status injected from the country dossier.
 *                  Payload · the signatory builder reads the
 *                  compact `atlas_index.json` legal-framework projection
 *                  (client-safe) rather than the 4.2 MB dump, which is
 *                  now server-only. All 208 country profiles already
 *                  encode the per-country
 *                  status of the five UN treaties + Artemis + MTCR +
 *                  HCoC sourced from UNOOSA / MTCR / HCoC, so we can
 *                  derive the signatory list at module init without a
 *                  separate scrape. This is the main source of
 *                  signatory data because Wikidata is sparse for
 *                  per-treaty ratification.
 *
 *   3 · WIKIDATA   src/lib/database/treaties.wikidata.json · pulled by
 *                  scripts/ingest_treaties_wikidata.js using P1891
 *                  (signatory). Only the Artemis Accords have meaningful
 *                  Wikidata coverage; the script returns 0 signatories
 *                  for the five UN treaties (as of the 2026-05-26 run).
 *                  Wikidata data is layered on top of the dossier list
 *                  to add signing dates where available; it cannot
 *                  change the canonical status (which the dossier owns).
 *
 * Merge rule for signatories · the dossier registry owns `status`. If
 * Wikidata adds a `signedDate` and the dossier does not contradict, the
 * date is attached to the dossier-sourced signatory. Wikidata-only
 * signatories (e.g. an Artemis Accords signatory that is missing from
 * the dossier for any reason) are added with status `'ratified'` ·
 * Artemis Accords have no ratification / signature distinction.
 */

import { FEATURED_TREATIES } from './database/featuredTreaties';
import wikidataData from './database/treaties.wikidata.json';
import { ATLAS_INDEX } from './atlasIndex';
import type {
    TreatyRecord,
    TreatySignatory,
    TreatyStatus,
} from './treatyTypes';

/* Wikidata signatory dump · slug → { qid, signatories[] }. */
interface WikidataTreatyEntry {
    qid: string;
    signatories: Array<{ iso3: string; signedDate?: string; ratifiedDate?: string }>;
}
const WIKIDATA: Record<string, WikidataTreatyEntry> =
    wikidataData as unknown as Record<string, WikidataTreatyEntry>;

/* ─── Dossier → treaty status mapping ──────────────────────────────
 * For the five UN treaties: dossier value is already 'ratified' /
 * 'signed_only' / 'no'. For the three informal instruments: dossier
 * carries `{ member: boolean, ... }` shapes. We translate `member:true`
 * to 'ratified' (the informal regimes have no signature stage).
 *
 * The mapping keys map treaty slug to a (profile) → status function.
 * Profile shape is loose at this layer (dossier is heterogeneous), so
 * we type the legal_framework block as Record<string, any> and let the
 * accessor functions take care of the per-shape extraction. */

type AnyLF = Record<string, unknown>;
type StatusFn = (lf: AnyLF) => TreatyStatus | null;

/** Reads a value from `lf.un_treaties.<key>` and returns it as a
 *  TreatyStatus, or null when not present. */
const unTreaty = (key: string): StatusFn => (lf) => {
    const t = (lf?.un_treaties as Record<string, TreatyStatus> | undefined);
    const v = t?.[key];
    return v === 'ratified' || v === 'signed_only' || v === 'no' ? v : null;
};

/** Reads a boolean-membership block (artemis_accords, mtcr, hcoc) and
 *  collapses it to 'ratified' / 'no'. The informal regimes have no
 *  signature-only stage in the dossier. */
const member = (key: string): StatusFn => (lf) => {
    const b = (lf?.[key] as { member?: boolean } | undefined);
    if (!b) return null;
    return b.member ? 'ratified' : 'no';
};

const DOSSIER_FN: Record<string, StatusFn> = {
    'outer-space-treaty':       unTreaty('outer_space_1967'),
    'rescue-agreement':         unTreaty('rescue_1968'),
    'liability-convention':     unTreaty('liability_1972'),
    'registration-convention':  unTreaty('registration_1975'),
    'moon-agreement':           unTreaty('moon_1979'),
    'artemis-accords':          member('artemis_accords'),
    'mtcr':                     member('mtcr'),
    'hcoc':                     member('hcoc'),
};

/* For the informal regimes, the dossier carries a signing / joining
 * date next to the boolean. We pull that through into TreatySignatory.
 * The function returns { signedDate?, ratifiedDate? } or undefined. */
type DateFn = (lf: AnyLF) => { signedDate?: string; ratifiedDate?: string } | undefined;

const DOSSIER_DATE_FN: Record<string, DateFn> = {
    'artemis-accords': (lf) => {
        const b = lf?.artemis_accords as { signed_date?: string } | undefined;
        return b?.signed_date ? { signedDate: b.signed_date } : undefined;
    },
    'mtcr': (lf) => {
        const b = lf?.mtcr as { joined_year?: number } | undefined;
        return b?.joined_year ? { ratifiedDate: `${b.joined_year}-01-01` } : undefined;
    },
    'hcoc': (lf) => {
        const b = lf?.hcoc as { subscribed_date?: string } | undefined;
        return b?.subscribed_date ? { ratifiedDate: b.subscribed_date } : undefined;
    },
};

/** Status priority for sort · ratified first, then signed_only, then no. */
const STATUS_RANK: Record<TreatyStatus, number> = {
    ratified: 0,
    signed_only: 1,
    no: 2,
};

/* ─── Signatory list builder ──────────────────────────────────────
 * Runs once per session per treaty, cached. Iterates the dossier
 * registry to find every country with a defined status for this
 * instrument, then merges Wikidata dates on top of the matching iso3.
 * Countries with status 'no' are excluded from the public list · the
 * ficha is a "who is in" view, not "who is out" · but the count of
 * non-signatories is exposed via signatoryCounts(id) for the summary
 * line in the ficha. */

const CACHE = new Map<string, TreatySignatory[]>();

function buildSignatories(slug: string): TreatySignatory[] {
    if (CACHE.has(slug)) return CACHE.get(slug)!;

    const statusFn = DOSSIER_FN[slug];
    const dateFn = DOSSIER_DATE_FN[slug];
    const wd = WIKIDATA[slug];
    const wdByIso = new Map<string, { signedDate?: string; ratifiedDate?: string }>();
    if (wd) {
        for (const s of wd.signatories) {
            wdByIso.set(s.iso3.toUpperCase(), { signedDate: s.signedDate, ratifiedDate: s.ratifiedDate });
        }
    }

    const list: TreatySignatory[] = [];
    const seen = new Set<string>();

    if (statusFn) {
        for (const [iso3, entry] of Object.entries(ATLAS_INDEX)) {
            const lf = entry.lf as AnyLF | undefined;
            if (!lf) continue;
            const status = statusFn(lf);
            if (!status || status === 'no') continue;       // exclude non-signatories
            const sig: TreatySignatory = { iso3, status };
            const wdDates = wdByIso.get(iso3.toUpperCase());
            const dossierDates = dateFn ? dateFn(lf) : undefined;
            const signedDate = dossierDates?.signedDate ?? wdDates?.signedDate;
            const ratifiedDate = dossierDates?.ratifiedDate ?? wdDates?.ratifiedDate;
            if (signedDate) sig.signedDate = signedDate;
            if (ratifiedDate) sig.ratifiedDate = ratifiedDate;
            list.push(sig);
            seen.add(iso3.toUpperCase());
        }
    }

    /* Append Wikidata-only signatories the dossier did not carry. This
     * happens mainly for Artemis Accords whose roster grew between the
     * dossier audit and the Wikidata snapshot. Status defaults to
     * 'ratified' for informal instruments and 'signed_only' for UN
     * treaties (Wikidata cannot distinguish; the dossier is the
     * authority for UN treaty status). */
    if (wd) {
        const slugRec = FEATURED_TREATIES[slug];
        const isInformal = slugRec?.kind === 'informal_instrument';
        for (const s of wd.signatories) {
            const iso3 = s.iso3.toUpperCase();
            if (seen.has(iso3)) continue;
            list.push({
                iso3,
                status: isInformal ? 'ratified' : 'signed_only',
                ...(s.signedDate ? { signedDate: s.signedDate } : {}),
                ...(s.ratifiedDate ? { ratifiedDate: s.ratifiedDate } : {}),
            });
        }
    }

    /* Sort ratified first, then signed_only, then alpha by iso3. */
    list.sort((a, b) => {
        const r = STATUS_RANK[a.status] - STATUS_RANK[b.status];
        if (r !== 0) return r;
        return a.iso3.localeCompare(b.iso3);
    });

    CACHE.set(slug, list);
    return list;
}

/* ─── Public API ─────────────────────────────────────────────────── */

export function treatyFor(id: string): TreatyRecord | null {
    const f = FEATURED_TREATIES[id];
    if (!f) return null;
    return { ...f, signatories: buildSignatories(id) };
}

/** Which tiers carry the record. All 8 are 'featured' (the entity is
 *  fully curated); the signatories list comes from dossier ± wikidata.
 *  Returned in the same shape as companies / vehicles for consistency. */
export function tiersFor(id: string): { featured: boolean; dossier: boolean; wikidata: boolean } {
    const featured = id in FEATURED_TREATIES;
    const wd = WIKIDATA[id];
    return {
        featured,
        dossier: featured && id in DOSSIER_FN,
        wikidata: !!wd && wd.signatories.length > 0,
    };
}

/** Convenience accessor · the merged signatory list. Returns [] if the
 *  treaty does not exist. */
export function signatoriesFor(id: string): TreatySignatory[] {
    if (!(id in FEATURED_TREATIES)) return [];
    return buildSignatories(id);
}

/* ─── Name index · pivot resolver ───────────────────────────────── */

function normaliseName(s: string): string {
    return s
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[.,'"’()]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

let NAME_INDEX: Map<string, string> | null = null;

function buildNameIndex(): Map<string, string> {
    const idx = new Map<string, string>();
    const add = (raw: string | undefined, id: string) => {
        if (!raw) return;
        const n = normaliseName(raw);
        if (n && !idx.has(n)) idx.set(n, id);
    };
    for (const [id, rec] of Object.entries(FEATURED_TREATIES)) {
        add(rec.name, id);
        add(rec.shortName, id);
        rec.altNames?.forEach(n => add(n, id));
    }
    return idx;
}

/**
 * Free-form treaty lookup. Used by CountryDetail's Legal sub-tab and
 * the bento "UN Treaties" tile to make per-instrument labels pivot
 * into the treaty ficha. Strict normalised match · no fuzzy.
 *
 * The needle may be a short name (`"OST"`), a long name
 * (`"Outer Space Treaty"`), the formal UN registry title, or a
 * dossier key (`"outer_space_1967"` is handled separately because the
 * dossier uses underscores). For dossier-key lookups, prefer
 * findTreatyByDossierKey().
 */
export function findTreatyByName(needle: string): TreatyRecord | null {
    if (!needle) return null;
    if (!NAME_INDEX) NAME_INDEX = buildNameIndex();
    const id = NAME_INDEX.get(normaliseName(needle));
    return id ? treatyFor(id) : null;
}

/** Dossier-key → treaty slug. The dossier carries treaty status under
 *  the keys `outer_space_1967`, `rescue_1968`, etc. (snake_case + year)
 *  and the informal instruments under their root names. */
const DOSSIER_KEY_TO_SLUG: Record<string, string> = {
    'outer_space_1967':   'outer-space-treaty',
    'rescue_1968':        'rescue-agreement',
    'liability_1972':     'liability-convention',
    'registration_1975':  'registration-convention',
    'moon_1979':          'moon-agreement',
    'artemis_accords':    'artemis-accords',
    'mtcr':               'mtcr',
    'hcoc':               'hcoc',
};

/** Look up a treaty by the snake_case key the dossier uses. Lets the
 *  CountryDetail Legal block and CountryCompact bento pivot directly
 *  without re-deriving the name. */
export function findTreatyByDossierKey(key: string): TreatyRecord | null {
    const slug = DOSSIER_KEY_TO_SLUG[key];
    return slug ? treatyFor(slug) : null;
}

/** Iterate every treaty in catalogue order. Used by the future
 *  TreatiesPanel and by smoke tests. */
export function allTreaties(): TreatyRecord[] {
    return Object.keys(FEATURED_TREATIES).map(id => treatyFor(id)!).filter(Boolean);
}
