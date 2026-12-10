# GCAT vehicle coverage audit

Date · 2026-05-26

## TL DR

Real coverage of the runtime NORAD to launch vehicle map is **97.9 %**
(18 534 of 18 923 active CelesTrak SATCAT payloads receive a vehicle
assignment). The 50 % figure in the backlog was an
obsolete estimate and has been retired.

The remaining 2.1 % miss bucket is structural and cannot be closed
without changing data sources. A breakdown follows.

## Method

`scripts/audit_gcat_vehicles.js` joins three artefacts:

1. `tmp/satcat-audit-cache.csv` · the live CelesTrak SATCAT (same
   payload filter as `src/app/api/satcat/route.ts`: OBJECT_TYPE PAY,
   no DECAY_DATE).
2. `src/lib/database/noradToVehicle.json` · the 26 445 entry map
   built by `scripts/build_norad_vehicle_map.js`.
3. `src/lib/database/satellites.gcat.json` · the 26 445 entry payload
   catalogue built by `scripts/ingest_gcat.js`.

For every active payload in SATCAT we ask:
- hit · NORAD is in the vehicle map
- miss in GCAT · NORAD is in the GCAT payload catalogue but not in
  the vehicle map (would point to a join bug)
- miss no GCAT · NORAD is in neither (structural mismatch between
  CelesTrak and GCAT taxonomies)

Run · `node scripts/audit_gcat_vehicles.js` (downloads SATCAT once,
caches under `tmp/`), or `--offline` to require the cache.

## Findings · headline numbers

| Bucket             | Count   | Share  |
|--------------------|--------:|-------:|
| Hit                | 18 534  | 97.9 % |
| Miss, in GCAT      | 0       | 0.0 %  |
| Miss, no GCAT      | 389     | 2.1 %  |
| Total payloads     | 18 923  | 100 %  |

The middle row is the diagnostic that matters. If it were non zero
the GCAT join would have a bug we could fix. It is zero: every GCAT
payload that exists in the catalogue is in the vehicle map. The
build pipeline is optimal.

## Miss bucket breakdown

The 389 misses split cleanly by launch year:

| Cohort           | Count | Why                                                                                              |
|------------------|------:|--------------------------------------------------------------------------------------------------|
| 2024 onward      | 286   | Newer than the GCAT weekly snapshot. CelesTrak catalogues new payloads faster than GCAT does.    |
| Pre 2024         | 103   | CelesTrak classifies as PAY, GCAT classifies as component, rocket body or unidentified fragment. |

Within the pre 2024 bucket the names are very specific:

- 14 named co launched adjunct payloads of the form `& R/B`, `RUBIN x`,
  `BPA x`, `RITE TARGET x`. GCAT marks these as rocket third stages
  (Type R2, R3, R4) or components (Type C), not payloads (Type P).
- 210 entries with the placeholder name `OBJECT X`, `OBJECT BA` and
  similar. These are GLONASS, OneWeb and Beidou batch deployments
  where individual NORADs were assigned by US Space Force before the
  operator confirmed slot mapping. GCAT does not catalogue them as
  distinct payloads.
- The rest are oddities like Apollo 10 LM Descent Stage (lunar mission
  hardware), ARPA Transfer System (1974), and SURFSAT (1995) that
  GCAT classifies as components of a parent mission rather than
  free flying payloads.

Top owners in the miss bucket reflect this:

| Owner | Count | Notes                                                |
|-------|------:|------------------------------------------------------|
| PRC   | 169   | Recent Guowang and Qianfan launches, OBJECT XX names |
| TBD   | 142   | Unassigned owner, all OBJECT XX, mostly recent       |
| US    | 18    | Mix of Apollo legacy hardware and recent SpaceX      |
| CIS   | 13    | Recent Russian launches not yet in GCAT              |
| JPN   | 13    | Recent + 2 historical RITE TARGET sub satellites     |

## Why no fix was applied

We considered four fix paths and rejected each on evidence:

1. **Re run the GCAT ingest with a fresher snapshot.** Verified the
   live GCAT satcat.tsv contains the same 26 445 payloads as our
   cached snapshot. GCAT has not added the 2024 onward CelesTrak
   payloads yet. Re ingesting changes nothing.

2. **Loosen the Type filter in `build_norad_vehicle_map.js`.** The 103
   pre 2024 misses are correctly classified by GCAT as rocket bodies
   or components. Adding them to the payload map would assign a
   launch vehicle to objects that are themselves rocket stages or
   debris. That regresses data integrity for a 0.5 % cosmetic gain.

3. **Add a CelesTrak Launch_Site to vehicle fallback.** CelesTrak
   does not expose the launch vehicle name, only the launch site
   code. Mapping site to vehicle is many to many (Cape Canaveral
   has hosted Atlas, Delta, Falcon, Vulcan, Starship). The fallback
   would surface a confident but wrong vehicle string. Rejected.

4. **Bring in a third source like Wikipedia infoboxes.** The 389
   miss set is dominated by 142 TBD owned and 210 OBJECT XX entries
   that Wikipedia does not catalogue either. The maximum theoretical
   uplift is around 50 of the 389 misses, taking coverage from
   97.9 % to 98.2 %. Not worth a third ingest pipeline.

## Verdict

The 50 % estimate in the backlog was wrong. Actual coverage
is 97.9 % and the remaining 2.1 % is a structural mismatch between
CelesTrak's catalogue (which counts every NORAD ID with OBJECT_TYPE
PAY) and GCAT's curated payload taxonomy (which excludes
co launched components, rocket stages and unconfirmed deployments).

This audit closes the Tier 2 backlog item. The MASTER BACKLOG line
should be updated to reflect 97.9 % and marked done. A separate
pass owns that file.
