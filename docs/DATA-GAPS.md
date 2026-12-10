# Data gaps registry

Open log of systematic gaps in the dataset. Every entry names the field,
where it would be sourced from, and how many countries it affects.
Updated whenever a new gap surfaces (UI testing, user feedback, audits).

Honesty over completeness: gaps stay marked openly until a verified
source can populate them. See [[sourcing-standard]].

---

## Active gaps

---

### Government space budgets (compact-card bento)

**Field:** `BudgetRecord` entries in `src/lib/budgetData.ts`. Consumed
by `budgetFor(iso3)` on the compact dossier's ANNUAL BUDGET tile and
by the Space economy sub-tab.

**Coverage today:** 46 of 208 countries (22.1 %), counted 2026-08-31
across the whole cascade `budgetFor` reads · 18 curated (the
top-spending space nations: USA, CHN, RUS, JPN, FRA, DEU, ITA, IND,
GBR, KOR, ESP, ARE, CAN, IRN, BRA, ISR, AUS, LUX), 28 more from OECD
GBARD `NABS11`, and 3 from Wikidata P2769, of which none is new.

This file said 18 until today, which was the curated tier alone and the
figure from the 2026-05-25 audit · the OECD ingest of 2026-05-26 had
already raised it and the backlog recorded the new number while
this one did not. Every country outside those 46 shows an em dash in
the bento tile.

**Note ·** GBARD counts government R&D appropriations for space, which
is not the same quantity as a national space agency's budget. The two
tiers are not directly comparable and the tile labels its source.

**Symptom in UI:** the ANNUAL BUDGET tile on the compact card reads
"—" for the vast majority of selected countries, making the dossier
look unmaintained when in fact the data is genuinely scarce in
official sources.

**Source for filling:**
- OECD, *Public budgets for space and aerospace* (annual report on
  ~30 member economies). https://www.oecd.org/sti/space-economy/
- ESPI, *Yearbook on Space Policy* (covers ESA member states + select
  others). https://espi.or.at/publications/
- Country-level budget statements published by national space
  agencies (where they exist · tier 1 source).
- For countries with no national space agency and no published space
  budget, leave as a gap. Do not estimate.

**Action proposed:**
1. Short term: keep the em dash · it is honest. Add a tooltip "No
   public budget figure" on the empty tile so the user understands
   the dash is intentional, not a loading state.
2. Medium term: ingest OECD + ESPI figures to push coverage from 18 to
   ~50 countries. Cite the source per record (already supported by
   the BudgetRecord schema).

---

### Ground stations (compact-card bento)

**Field:** `GROUND_STATIONS` map in `src/lib/groundStations.ts`.
Consumed by `groundStationsFor(iso3)` on the GROUND STATIONS bento
tile and the Industry / Infrastructure sub-tab.

**Coverage today:** 62 of 208 countries (29.8 %). Concentrated on
countries with civilian DSN nodes (ESA, NASA networks), commercial
teleport hubs, and EO ground segment operators.

**Symptom in UI:** the GROUND STATIONS bento tile renders an em dash
for ~70 % of countries, including many that DO have stations not yet
catalogued in the file (e.g. private teleports, university tracking
sites, defence facilities).

**Source for filling:**
- ITU Master International Frequency Register (MIFR) for licensed
  earth stations. https://www.itu.int/ITU-R/terrestrial/mifr/
- ESA tracking network station list + NASA DSN public stations.
- Operator websites (Inmarsat, SES, Viasat, Eutelsat) for commercial
  teleports.
- ESOA membership registry for European satellite operators.

**Action proposed:**
1. Short term: tooltip "No catalogued ground stations" on empty tiles
   so the user understands the dash is "we have not catalogued any
   here", not "this country has none".
2. Medium term: target 120-150 countries by ingesting the ITU MIFR
   subset + the top 30 commercial teleport operators' station lists.

---

## Rejected sources

### Gunter's Space Page · rejected on policy grounds

**Site:** https://space.skyrocket.de/

Initially considered as a high-quality source for satellite payload
and instrument data (the closest open analogue to a "what's actually
on board" catalogue for ~10 000 satellites). Inspection of any page
on the site revealed an explicit AI / scraping policy:

```html
<meta name="robots" content="noai, noimageai">
<meta name="ai-policy" content="no-training; no-image-ai;
                                 rag-allowed-with-attribution;
                                 summarization-allowed-with-attribution">
```

```json
"aiTraining": "prohibited",
"aiRAG":      "allowed-with-attribution-required",
"aiSummarization": "allowed-with-attribution-required",
"violationContact": "editor@skyrocket.de",
"legalBasis": "Copyright © Gunter Dirk Krebs 1996-2026"
```

Building a redistributable `satellites.gunter.json` dataset out of
the site's content would violate this policy. The site continues to
be linked outbound from the SatelliteDetail surface as a human-
browsable catalogue, which is the intended use.

**Do not attempt to bulk-scrape this source.** If a future contributor
wants to add Gunter-sourced payload data, the policy-compliant path
is to write a personal note to editor@skyrocket.de asking for
licensed bulk access.

---

## Resolved / false positives

### Gender gap KPI (RESOLVED 2026-05-25)

Was: 0 of 208 countries had a structured `gender_gap_index` · the
KPI strip showed " · " everywhere. The plan suggested ingesting the
WEF Global Gender Gap Report but the WEF site returns 403 to
crawlers and its PDF data tables are not machine-readable.

Resolved by ingesting the World Bank's labor-force participation rate
by sex (SL.TLF.CACT.MA.ZS / SL.TLF.CACT.FE.ZS) and computing the gap
as a percentage-point difference. Output is
`src/lib/database/genderGap.worldbank.json` keyed by ISO3 · 226
countries covered. `kpisOf()` reads it as the second tier of a three-
step fallback (structured field → WB proxy → prose regex).

Sample: USA 10.7 pp, ESP 9.4 pp, IND 45.2 pp, SAU 49.8 pp, DZA
52.3 pp, NOR 7 pp. Reads as expected for an economic-participation
proxy. When WEF GGGR data becomes machine-readable, swap the source
with no surface changes (the field is still `genderGap` in KpiStats).

Source citation owed in a future Sources tab: World Bank Indicators
API, modeled ILO estimates. Run `npm run ingest:gender-gap` to refresh.

### UN treaty status enumeration (RESOLVED 2026-05-25)

Earlier flagged here as a contract violation based on an audit's
assumed four-value spec. Verified against the actual TypeScript
contract: the canonical enumeration in `src/lib/dossierTypes.ts:207`
is

```
export type UNTreatyStatus = 'ratified' | 'signed_only' | 'no';
```

The audited dump uses exactly these three values across all 208
countries (no `signed` suffix-less variant exists in the data). Both
`CountryDetail.tsx` (line 864) and `metrics.ts` already consume the
canonical values directly. **There is no spec violation.** The
documented contract just needs to be lifted out of the TypeScript
type and into the JSON schema + `dossierContract.md` so future audits
do not invent a different spec.

---

## How to add an entry here

When a UI surface shows a field as empty for many or all countries,
inspect with a quick node probe:

```bash
node -e "
const db = require('./src/lib/database/audited_dump.json');
const all = Object.keys(db);
let missing = 0, present = 0;
for (const iso of all) {
  const v = /* navigate to the field, e.g. db[iso]?.demographics?.field */;
  if (v == null) missing++; else present++;
}
console.log('present:', present, '/ missing:', missing, '/ total:', all.length);
"
```

If the field is missing in more than half the dataset, the gap is
systematic and belongs here. Add an entry with:
- the path to the field
- the consuming code path
- the visible UI symptom
- a verified source where the data could come from
- a proposed action (short term UI honesty + medium term ingest)
