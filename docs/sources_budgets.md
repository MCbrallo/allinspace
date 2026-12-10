# Government space budget sources

This file documents every external source feeding the ANNUAL BUDGET
tile on the country dossier. Each source carries a usage policy, the
exact API or page used, and what the value represents.

Source priority chain (handled by `budgetFor()` in
`src/lib/budgetData.ts`):

1. **Curated** · `BUDGETS` array in `src/lib/budgetData.ts`.
2. **OECD GBARD** · `src/lib/database/budgets.oecd.json`.
3. **Wikidata** · `src/lib/database/budgets.wikidata.json`.

Curated values are never replaced by a fallback. A fallback fires
only when the curated set lacks an entry for the requested ISO3.

## Source 1 · Curated

Hand-sourced values for the 18 countries with the largest or most
visible national space programmes. Each record cites an agency or
report URL inline. See the records themselves for the per-country
provenance.

## Source 2 · OECD GBARD by socio-economic objective

| field | value |
| --- | --- |
| dataset | Government Budget Allocations for R&D · NABS 2007 |
| dataflow | `OECD.STI.STP:DSD_RDS_GOV@DF_GBARD_NABS07(1.0)` |
| dimension filtered | `SEO=NABS11` · Exploration and exploitation of space |
| unit | USD PPP, current prices, millions |
| time range pulled | 2020 to 2026, latest year per country kept |
| endpoint | `https://sdmx.oecd.org/public/rest/data/...` |
| script | `scripts/ingest_budgets_oecd.js` |
| license | OECD Terms and Conditions · free for non-commercial reuse with attribution |
| license URL | https://www.oecd.org/termsandconditions/ |
| coverage | 40 OECD and partner economies |

### What GBARD measures

GBARD is the funder-side count of government appropriations for
research and development, broken down by socio-economic objective.
NABS11 is "Exploration and exploitation of space" in the Nomenclature
for the Analysis and Comparison of Scientific Programmes and
Budgets, 2007 revision.

For ALL IN SPACE this is the cleanest comparable cross-country
figure available for ~40 countries. It is a LOWER BOUND on total
national space spending because it excludes:

- agency operations and overhead
- launch infrastructure capital spending
- defence, intelligence and military space programmes
- contributions to ESA paid out of foreign-affairs budgets, in
  some reporting conventions

The dossier UI surfaces a note on each GBARD-sourced tile so the
reader understands the figure is civil R&D only. Curated entries
in `BUDGETS` carry the full programme number where it is known
publicly.

### API call detail

The OECD SDMX endpoint requires an `Accept-Language` header to be
sent or it returns `HTTP 500 · languageTag1`. The script sets
`Accept-Language: en`. The CSV format is requested via
`Accept: application/vnd.sdmx.data+csv`. The query uses a
seven-dot wildcard key (`.......`) so all eight dimensions are
left open, then filters in code to keep only `SEO=NABS11`,
`UNIT_MEASURE=USD_PPP`, `PRICE_BASE=V` (current values).

## Source 3 · Wikidata

| field | value |
| --- | --- |
| endpoint | `https://query.wikidata.org/sparql` |
| script | `scripts/ingest_budgets_wikidata.js` |
| property | P2769 (budget), qualified by P585 (point in time) or P580 (start time), unit via P17 currency QID |
| seed classes | Q17505024 (space agency), Q1378025 (space organisation), Q11473495 (space command) walked via P31/P279* |
| license | CC0 1.0 Universal · public domain |
| license URL | https://www.wikidata.org/wiki/Wikidata:Data_access |
| coverage today | 3 records (USA NASA, FRA ESA, RUS Roscosmos) · all already in curated, so net new coverage is 0 |

### Why Wikidata coverage is low

Wikidata holds full agency articles for most national space agencies
but the P2769 budget property is only populated for the largest few.
The wiring is in place so any future statements are picked up
automatically · re-running `scripts/ingest_budgets_wikidata.js`
refreshes the file.

### Defensive filters

The label of the matched item must contain a space-related token
(`space`, `aerospace`, `nasa`, `esa`, `jaxa`, etc.) AND must NOT be
a whole-ministry budget (we reject items whose label contains
"ministry" without also naming a space agency). The 2025 German
"Federal Ministry of Research, Technology and Space" tripped this
guard · its 22.4 billion EUR Wikidata budget is the whole ministry,
not the space portfolio.

### Currency conversion

Wikidata stores P2769 with a unit reference to a currency QID. The
script converts to USD using 2025 annual average exchange rates from
the IMF and ECB reference rates. Supported currencies are listed in
the `FX_TO_USD` table inside the ingest script. Any unknown
currency is skipped rather than guessed.

## Sources reviewed and rejected

- **OECD "Public budgets for space and aerospace"** · annual report.
  PDF only, not machine-readable. The same data is now exposed via
  the OECD GBARD SDMX dataflow used above.
- **ESPI Yearbook on Space Policy** · annual report. PDF only.
  Tabular data behind member-only paywall.
- **Gunter's Space Page** · rejected 2026-05-25 for `noai` terms.

## Coverage summary

| layer | countries | new vs prior layer |
| --- | --- | --- |
| Curated | 18 | 18 |
| + OECD GBARD | 46 | 28 |
| + Wikidata | 46 | 0 |

The 46-country footprint is a 2.5x uplift on the prior 18-country
curated set. Most major civil space programmes outside the curated
set are now covered with a transparent civil R&D figure plus a note
explaining the scope.
