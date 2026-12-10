# Launches · sources

Provenance for the Launch entity shipped under Tier 3 of the
the backlog. The platform records ~7 300 catalogued launches plus
a curated featured layer of ~150 landmark missions. See
`src/lib/launches.ts` for the runtime resolver and
`src/lib/database/launches.gcat.json` for the ingested catalogue.

## Coverage summary · 2026-05-26

| Tier | Records | License | Pulled |
|---|---|---|---|
| Featured (curated narrative) | 153 | Per-source citations (Wikipedia, agency pages) | 2026-05-26 |
| GCAT catalogue (orbital + deep space) | 7 300 | CC BY 4.0 (Jonathan McDowell, JSR) | 2026-05-26 |

Featured records win field-by-field over the catalogue when both
tiers carry the same launch tag. The catalogue is keyed by the GCAT
`Launch_Tag`. Featured records carry a `launchTag` field that joins
them back to the catalogue row · the slug `id` is the public-facing
primary key on either tier.

## GCAT · launch.tsv

- Endpoint: `https://planet4589.org/space/gcat/tsv/launch/launch.tsv`
- Companion table for payload join: `https://planet4589.org/space/gcat/tsv/cat/satcat.tsv`
- License: CC BY 4.0 (Jonathan McDowell, General Catalog of Artificial
  Space Objects, JSR). Attribution preserved per record via the
  `sources` field on every catalogue row.
- robots.txt at 2026-05-26 allows fetches under `/space/gcat/`.
- User agent: `ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)`.

### Filter policy

`launch.tsv` carries 75 837 launch events at the May 2026 snapshot,
covering every recorded rocket launch including sounding rockets,
missile tests and anti-satellite shots. The Launch entity in the
platform is a launch-to-orbit attempt, so the ingest keeps only the
two GCAT LaunchCode classes that correspond to that contract:

| LaunchCode prefix | GCAT meaning | Kept |
|---|---|---|
| `O*` | Orbital attempt | yes (7 075) |
| `D*` | Deep space / lunar / planetary | yes (225) |
| `S*` | Sounding rocket | no |
| `M*` | Missile test | no |
| `A*` | Anti-satellite / air launch interceptor | no |
| `T*` | Tactical | no |
| `Y*` | Dummy / inert | no |

After the filter the catalogue contains ~7 300 records and the
output JSON weighs in at ~2.9 MB.

### Status mapping

The second character of LaunchCode encodes outcome. We collapse it
into the four LaunchStatus values the UI renders:

| LaunchCode second char | LaunchStatus |
|---|---|
| `S` (success) | `success` |
| `P` (partial) | `partial` |
| `E` (explosion / pad abort) | `partial` |
| `F` (failure) | `failure` |
| anything else | `unknown` |

### Cross-references

Each catalogue row gets a `vehicleId` and `siteId` slug when the
vehicle name or launch site code matches an entry in
`launchVehicles.wikidata.json` or `spaceports.wikidata.json`. These
joins make the launch pivot bidirectional · clicking a launch chip
on the LaunchVehicleDetail panel opens the launch, clicking the
vehicle name on the LaunchDetail panel opens the vehicle.

At 2026-05-26 the catalogue carries:

- 1 484 launches with a `vehicleId` (the Wikidata launch vehicle
  list covers 60 vehicle families)
- 1 942 launches with a `siteId` (the Wikidata spaceport list
  covers 107 launch sites)
- 6 843 launches with at least one payload NORAD id (from the
  satcat.tsv join, used for the "Launched on" pivot from
  SatelliteDetail)

The remainder still render normally · the unresolved vehicle and
site strings fall through to plain text instead of pivoting.

## Featured launches · Wikipedia + agency pages

The featured layer at `src/lib/database/featuredLaunches.ts` carries
150+ landmark missions hand-curated with a 1 to 2 sentence editorial
paragraph and per-record citations. Each entry was verified against
the Wikipedia article for the mission · no invented dates or
designations. Citations point at the authoritative agency page when
one exists (NASA mission page, ESA mission page, ISRO mission page,
SpaceX press kit) and otherwise to the Wikipedia article.

Selection criteria · landmark firsts (Sputnik 1, Vostok 1, Explorer 1),
crewed milestones (Apollo 7 to 17, Shuttle bookends, ISS assembly,
Crew Dragon Demo-2), deep-space probes (Pioneer, Voyager, Mars
rovers, JWST, Europa Clipper), and modern commercial firsts (Falcon
Heavy demo, Starship orbital tests, Artemis I, Chandrayaan-3).

## Drop list · sources rejected

- **Launch Library 2 API** (thespacedevs.com). Used elsewhere in the
  platform for the live "tracked launch" feed in `BriefingPanel.tsx`,
  not used here because the historical catalogue ask (every launch
  ever) is better served by GCAT and Launch Library covers only the
  forward window plus a recent backfill.
- **Spacecraftroster.com** and **Spacefacts.de**. Both rejected per
  the project's sourcing-policy-check memo · sites with non
  redistributable terms or `noai` directives are out of scope.
- **NASA NSSDCA bulk export**. Available only as per-spacecraft web
  pages, not as a single download. Cited inline as per-mission source
  where it adds depth beyond Wikipedia.
