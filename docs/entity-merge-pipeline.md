# Entity merge pipeline

How ALL IN SPACE turns four heterogeneous data sources into a single
record per entity. Read this before adding a new entity type or
changing a resolver. Every claim in this doc traces back to source
code, not assumption.

## Tier hierarchy

Every entity type has between one and four data tiers. Lower-numbered
tiers (smaller index) are **richer** and **override** higher-numbered
tiers field by field.

| Tier | Source | Scale | Trait |
|------|--------|-------|-------|
| 1 · FEATURED | `src/lib/database/featured*.ts` | tens of records | Hand-curated prose, citations, acronym altNames |
| 2 · WIKIDATA | `src/lib/database/*.wikidata.json` | hundreds to thousands | CC0 structured facts, full names, Wikipedia URL |
| 3 · GCAT | `src/lib/database/satellites.gcat.json` | ~26k records | Operator code, manufacturer code, mass, EOL |
| 4 · SATCAT | live CelesTrak fetch | ~28k records | Current orbit kinematics, transmission status |

The merge rule is **layer by layer override, field by field**. A
field on a richer tier replaces the same field from a poorer tier,
but a missing field on the richer tier never nulls a value the
poorer tier provided. See `satelliteFor()` in
`src/lib/satellites.ts` for the canonical implementation.

## Per entity type

### Satellite · four tiers

Resolver · `satelliteFor(noradId)` in `src/lib/satellites.ts`.
Key · NORAD catalog number (string).

Tier order from richest to poorest:

1. **Featured** · `FEATURED_SATELLITES` from
   `src/lib/database/featuredSatellites.ts`. About 15 entries.
2. **Wikidata** · `satellites.wikidata.json`. About 7k entries.
   Built by `scripts/ingest_wikidata.js` · run
   `npm run ingest:wikidata`.
3. **GCAT** · `satellites.gcat.json`. About 26k entries. Built by
   `scripts/ingest_gcat.js` · run `npm run ingest:gcat`. Also
   joined with `noradToVehicle.json` from
   `scripts/build_norad_vehicle_map.js` (`npm run ingest:vehicle-mappings`)
   for the launch vehicle mapping.
4. **SATCAT** · live fetch via `fetchSatcat()` in
   `src/lib/satcatHelpers.ts`. Cached process wide after first call.

### Company · two tiers

Resolver · `companyFor(id)` in `src/lib/companies.ts`.
Key · slug derived from the company label by the ingest script.

1. **Featured** · `FEATURED_COMPANIES` from
   `src/lib/database/featuredCompanies.ts`. About 15 entries.
2. **Wikidata** · `companies.wikidata.json`. About 722 entries.
   Built by `scripts/ingest_wikidata_companies.js` · run
   `npm run ingest:companies`. Pulls aerospace manufacturer +
   launch service provider + space agency from Wikidata QIDs
   Q936518, Q11753232 and Q17505024.

### Spaceport · two tiers in spec, Wikidata only in practice

Resolver · `spaceportFor(id)` in `src/lib/spaceports.ts`.
Key · slug derived from the spaceport label.

1. **Featured** · no dedicated featured file ships today. The merge
   path is single tier.
2. **Wikidata** · `spaceports.wikidata.json`. About 107 entries.
   Built by `scripts/ingest_wikidata_spaceports.js` · run
   `npm run ingest:spaceports`. Pulls every Q194188 spaceport plus
   subclasses.

The resolver exposes two extra lookup paths beyond the slug
lookup. `spaceportByCode(satcatCode)` matches the SATCAT four to
five character launch site code (AFETR, KOU, JSC) via an index
built from the Wikidata altNames array. `findSpaceportByName(needle)`
matches a free form label against the same name index.

### Launch vehicle · two tiers in spec, Wikidata only in practice

Resolver · `vehicleFor(id)` in `src/lib/launchVehicles.ts`.
Key · slug derived from the vehicle label.

1. **Featured** · no dedicated featured file ships today. The merge
   path is single tier.
2. **Wikidata** · `launchVehicles.wikidata.json`. About 60 entries.
   Built by `scripts/ingest_wikidata_vehicles.js` · run
   `npm run ingest:vehicles`. Pulls Q111722634 rocket series and
   Q60586 carrier rocket subclasses.

`findVehicleByName(needle)` allows a deliberate prefix match
fallback after the exact match fails. This is the one exception to
the strict match only policy across the resolvers, motivated by
inherent variant suffixes in vehicle names (Falcon 9 Block 5
matches the Falcon 9 entity).

## Resolver flow

Satellite is the only resolver with the full cascade. For one NORAD
id `satelliteFor()` does:

1. Look up the featured, GCAT and Wikidata records by NORAD key.
2. Fetch the SATCAT payload and scan `byIso` for the matching
   NORAD. This is the only async step. Cached after the first call
   in a session.
3. Return null when no tier carries the id.
4. Build a base record from the SATCAT entry (or fall back to the
   GCAT or featured name).
5. Apply the GCAT layer · only overrides fields the layer actually
   carries. Status from GCAT only wins when SATCAT did not provide
   one, since the live transmission flag is the freshest truth.
6. Apply the `noradToVehicle` mapping for launch vehicle if no
   richer tier set it.
7. Apply the Wikidata layer · full operator names replace GCAT
   acronyms, authoritative mass replaces GCAT mass, Wikipedia URL
   attaches.
8. Apply the featured layer with `Object.assign` · everything wins.
   The live SATCAT orbit kinematics are reapplied on top so a
   featured record never serves stale orbital figures.

Company, spaceport and launch vehicle resolvers run synchronously
because every tier ships in a JSON file imported at module init.
They merge featured over Wikidata field by field with an
undefined aware copy that never nulls out a Wikidata value with a
missing featured field.

## Pivot resolvers

Beyond the primary key lookup, several resolvers expose a free
form name lookup so a `SatelliteRecord.manufacturer` string can
pivot to a `CompanyRecord`, or a `SatelliteRecord.launchSiteCode`
can pivot to a `SpaceportRecord`. All pivot indexes are lazy
built once per session.

| Function | Module | What it matches |
|----------|--------|-----------------|
| `findCompanyByName(needle)` | `src/lib/companies.ts` | Strict normalised match against names and altNames |
| `spaceportByCode(code)` | `src/lib/spaceports.ts` | SATCAT short codes (AFETR, KOU, JSC) via altNames |
| `findSpaceportByName(needle)` | `src/lib/spaceports.ts` | Strict normalised match against names and altNames |
| `findVehicleByName(needle)` | `src/lib/launchVehicles.ts` | Exact match then two word prefix fallback |
| `relatedByOperator(noradId, limit)` | `src/lib/satellites.ts` | Reverse operator index over Wikidata and GCAT |
| `satNameFor(noradId)` | `src/lib/satellites.ts` | Display label cascade (Wikidata then GCAT then NORAD id) |

Strict policy across name pivots · no fuzzy or Levenshtein
matching. A miss returns null and the consumer renders the field
as plain text rather than risk wrong pivots.

## Adding a new entity type

Follow this recipe to add a new entity type that mirrors the
existing pattern.

1. **Define the record type** in a new
   `src/lib/<entity>Types.ts`. Document every field with a comment
   that explains its provenance.
2. **Write the Wikidata ingest** in
   `scripts/ingest_wikidata_<entity>.js`. Copy
   `ingest_wikidata_companies.js` as the template. Required pieces:
   - A SPARQL query with `OPTIONAL` blocks for every nullable
     field. The query must run against
     `https://query.wikidata.org/sparql` with the
     `ALLINSPACE/0.1` user agent.
   - A `slugify(label)` helper to produce stable ASCII keys.
   - A collision suffix (`-2`, `-3`, ...) when two entities share a
     slug.
   - Output at `src/lib/database/<entity>.wikidata.json` keyed by
     slug.
3. **Register the npm script** in `package.json` as
   `ingest:<entity>` calling the new script with node.
4. **Optionally create a featured file** in
   `src/lib/database/featured<Entity>.ts` for hand curated
   entries that need richer prose. Keep ids matching the Wikidata
   slug so the merge layer joins cleanly.
5. **Write the resolver** in `src/lib/<entity>.ts`. Export
   `<entity>For(id)` for the primary key lookup, `tiersFor(id)`
   for the tier coverage check, and any pivot resolvers the
   surface needs. Mirror the undefined aware merge from
   `companies.ts` so missing fields on the richer tier never null
   out the poorer tier.
6. **Wire the detail surface** in
   `src/components/workspace/<Entity>Detail.tsx`. Reuse the layout
   pattern from `CompanyDetail.tsx` or `SatelliteDetail.tsx`.
7. **Refresh the ingest** with the new npm script and commit the
   generated JSON. The data file is part of the build because the
   resolver imports it synchronously at module init.

If the new entity type also needs to surface in the workspace
sidebar or globe, add a loader to
`src/components/workspace/workspaceData.ts` using the existing
`use<Entity>` hooks as a template.

## Source of truth notes

- All Wikidata ingest scripts use a public CC0 endpoint with the
  shared `ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)`
  user agent.
- GCAT ingest carries a CC BY 4.0 attribution requirement. Cite
  Jonathan McDowell, JSR, when the data appears in user facing
  surfaces.
- Live SATCAT data comes through the `/api/celestrak` route with a
  six hour cache.
- See `docs/DATA-GAPS.md` for the rejected source log and the
  broader sourcing policy.
