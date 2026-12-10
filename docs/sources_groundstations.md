# Ground stations · sources

This document records the data sources used to populate the ground-station catalogue for ALL IN SPACE, the policies that govern each one, and the rejected sources we considered along the way. See `src/lib/groundStations.ts` for the runtime resolver and `src/lib/database/` for the ingested JSON files.

## Coverage summary · 2026-05-26

| Layer | Countries | Stations | License |
|---|---|---|---|
| Curated map (handpicked principal sites) | 62 | ~280 | Per-source citations |
| SatNOGS Network ingest (amateur and academic) | 112 | 3 892 | CC BY-SA / AGPL-3.0 |
| Wikidata ingest (institutional ground stations) | 29 | 103 | CC0 |
| Combined unique countries | 121 | n/a | per layer |

The curated layer is authoritative · the resolver returns it untouched whenever a country has any curated entries. The SatNOGS and Wikidata layers act as a fallback for the long tail of countries with no curated record, capped at 8 stations per country to keep the UI usable.

## SatNOGS Network

- Endpoint: `https://network.satnogs.org/api/stations/?format=json`
- License: SatNOGS is an open-hardware project. Network software is AGPL-3.0, telemetry data is CC BY-SA 4.0. The Network station registry is publicly served via the API documented at `https://network.satnogs.org/`.
- `robots.txt` at 2026-05-26 disallows only `/admin/` and `/observations/`. The `/api/` endpoint is allowed.
- User agent: `ALLINSPACE/0.1 (research; contact michaelcebralclase@gmail.com)`.
- Country resolution: SatNOGS publishes only `lat` / `lng`, not country. We resolve to ISO3 by ray-casting the coordinates against the bundled Natural Earth countries.geojson in `public/data/`. About 372 of 4 264 returned stations sit outside any country polygon (typically coast-line antennas where the lat/lng falls in the sea) and are dropped.

## Wikidata SPARQL

- Endpoint: `https://query.wikidata.org/sparql`
- License: CC0. No API key required. Public SPARQL.
- User agent: same as above (Wikimedia etiquette · always identify the bot).
- Classes queried (P31/P279* descent):
  - `Q1349167` ground station (terrestrial radio station for spacecraft)
  - `Q889748` ground station (Soviet/Russian historical alt class)
  - `Q106581431` deep space station
- Some QIDs used earlier (`Q1411284`, `Q1248784`, `Q588140`) were stale. `Q1411284` returns zero rows. `Q1248784` is actually the class for airports, `Q588140` is museums, and `Q752783` is a spaceflight mission · the descent was returning thousands of false positives. The verified IDs above were located via the Wikidata `wbsearchentities` API.

## Drop list · sources rejected during this run

- **ITU MIFR (Master International Frequency Register).** Requires a TIES login. Deferred per the project's sourcing policy. The MASTER-BACKLOG entry that called for ITU was the original target of the "ground stations expansion" task · we covered the same ground via SatNOGS + Wikidata without TIES credentials.
- **Gunter's Space Page.** Rejected platform-wide (`noai` directive and non-redistributable terms). Confirmed in the user's `sourcing-policy-check` memory note.
- **Individual operator pages (KSAT, ESA, NASA, JAXA, ISRO, etc.).** Already cited inline in the curated `GROUND_STATIONS` map. Not re-ingested here.

## Re-running the ingests

```sh
node scripts/ingest_groundstations_satnogs.js
node scripts/ingest_groundstations_wikidata.js
```

Both scripts overwrite their JSON output in `src/lib/database/`. The SatNOGS ingest takes about one second once the geo-resolver index is built. The Wikidata SPARQL queries usually return in under twenty seconds.
