# Sources · Treaty entity

Provenance for the eight international space-law instruments
catalogued in the Treaty entity (Tier 3 of the backlog). Each
record in `src/lib/database/featuredTreaties.ts` cites its sources;
this document collects them in one place and records the policy
checks that were run before ingestion.

## Catalogued instruments

| Slug                       | Name                        | Year | Kind                  | Wikidata QID  |
|----------------------------|-----------------------------|------|-----------------------|---------------|
| outer-space-treaty         | Outer Space Treaty          | 1967 | un_treaty             | Q256608       |
| rescue-agreement           | Rescue Agreement            | 1968 | un_treaty             | Q742575       |
| liability-convention       | Liability Convention        | 1972 | un_treaty             | Q1367747      |
| registration-convention    | Registration Convention     | 1975 | un_treaty             | Q7309441      |
| moon-agreement             | Moon Agreement              | 1979 | un_treaty             | Q281140       |
| artemis-accords            | Artemis Accords             | 2020 | informal_instrument   | Q94568413     |
| mtcr                       | Missile Technology Control Regime | 1987 | informal_instrument | Q1072120 |
| hcoc                       | Hague Code of Conduct       | 2002 | informal_instrument   | Q1566329      |

QIDs verified 2026-05-26 via `wbsearchentities` against the Wikidata
API. Each was matched against the canonical English label and
description to rule out namespakes (e.g. there are two distinct
"Outer Space Treaty" entities in Wikidata, one for the treaty itself
and one for an unrelated US National Archives series).

## Data sources

### Editorial copy (description, articles, depositary)

All five UN treaties · authoritative full text from UNOOSA:

- [UNOOSA · Outer Space Treaty](https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/outerspacetreaty.html)
- [UNOOSA · Rescue Agreement](https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introrescueagreement.html)
- [UNOOSA · Liability Convention](https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introliability-convention.html)
- [UNOOSA · Registration Convention](https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introregistration-convention.html)
- [UNOOSA · Moon Agreement](https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/intromoon-agreement.html)

Informal instruments · host secretariats:

- [NASA · Artemis Accords](https://www.nasa.gov/artemis-accords/) and the signed text via [US Department of State](https://www.nasa.gov/wp-content/uploads/2022/11/Artemis-Accords-signed-13Oct2020.pdf)
- [MTCR Secretariat](https://mtcr.info/) · partner list and guidelines
- [HCoC Secretariat](https://www.hcoc.at/) · subscribing states and code text

All editorial copy is original prose written for this catalogue,
informed by the linked authoritative documents. No copyrighted text
is reproduced verbatim.

### Per-country signatory status

Sourced from the country dossier registry
(`src/lib/database/audited_dump.json`) which already carries
`legal_framework.un_treaties` + `legal_framework.artemis_accords` +
`legal_framework.mtcr` + `legal_framework.hcoc` for all 208 countries.
Those dossier fields were audited 2026-01 against:

- UNOOSA · Status of international agreements relating to activities in outer space
- NASA / US Department of State · Artemis Accords signatories
- MTCR Secretariat · `mtcr.info/partners`
- HCoC Secretariat · `hcoc.at/subscribing-states.html`

So no new scrape was needed for this entity. The resolver in
`src/lib/treaties.ts` iterates `ALL_PROFILES` to derive the
signatory list per instrument at module init.

### Wikidata enrichment

A single SPARQL query against `query.wikidata.org` pulls per-treaty
P1891 (signatory) statements with optional pq:P585 (point in time)
qualifiers. The script is `scripts/ingest_treaties_wikidata.js`.
Output is `src/lib/database/treaties.wikidata.json`.

Wikidata coverage run:

| Treaty                   | Signatories on Wikidata | With date |
|--------------------------|-------------------------|-----------|
| Outer Space Treaty       | 0                       | 0         |
| Rescue Agreement         | 0                       | 0         |
| Liability Convention     | 0                       | 0         |
| Registration Convention  | 0                       | 0         |
| Moon Agreement           | 0                       | 0         |
| Artemis Accords          | 39                      | 8         |
| MTCR                     | 0                       | 0         |
| HCoC                     | 0                       | 0         |

Wikidata is sparse for the five UN treaties and the two missile
regimes (the per-state ratification statements have not been
populated). For the Artemis Accords the coverage is reasonable and
adds signing dates for 8 of the 39 signatories which the dossier
does not carry individually.

License · Wikidata data is dedicated to the public domain (CC0). No
attribution constraint, but we cite it in the entity ficha for
transparency.

## Policy checks run before ingest

- **Wikidata** · CC0 source, repeatedly used by this codebase (Session
  3 satellites, companies, spaceports and vehicles).
  No further check needed.
- **UNOOSA** · `https://www.unoosa.org/robots.txt` returns HTTP 404
  (no robots policy published). UNOOSA pages are public-record UN
  documents. We do not perform bulk HTML scrape · all UNOOSA content
  in this entity is curated prose informed by their published treaty
  status document (already audited into the dossier registry in
  2026-01). The Wikidata SPARQL is the only network call this
  ingest makes.
- **NASA · Artemis Accords page** · public US Government work, not
  subject to copyright in the US. Cited as a source URL, not
  scraped.
- **MTCR / HCoC secretariats** · public ministerial-statement texts.
  Cited as source URLs, not scraped.

## Update cadence

Re-run `npm run ingest:treaties` (added as a script entry once the
coordinator integrates the new entry · see
`docs/treaty-integration.md`) to refresh the Wikidata signatory layer.

The dossier-derived signatory list refreshes whenever
`audited_dump.json` is regenerated through the existing dossier audit
pipeline. There is no separate ingest required for it · the resolver
reads the registry at module load.
