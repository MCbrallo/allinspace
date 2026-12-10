# Pilot Dataset — Data Quality Report

**Project:** ALL IN SPACE — Space Jurisdiction Decision Tool, Case A
**Dataset revision:** 2026-05-pilot
**Countries:** United States, United Kingdom, Luxembourg, France, Germany, Netherlands, United Arab Emirates, Singapore, Japan, New Zealand
**Status:** pre-audit. This dataset has NOT yet passed the external expert review and must not drive a published decision tool until it has.

This report exists so the dataset can be judged honestly before use — and so it can pass the honest-competitor test in `METHODOLOGY.md` §10.

> **Update 2026-05-18.** Three of the systematic gaps in Section 3 have since been closed: effective corporate tax rate, the StartupBlink field and the insurance field. The headline numbers below describe the dataset *before* those closures. After them the dataset has roughly 340 of 410 cells populated and ~70 explicit gaps (~17%). See `CHANGELOG.md` for the detail. Sections 3 to 6 remain accurate for the gaps that are still open.

> **Update 2026-05-19 — dataset expanded to 30 countries.** Sprint 3 added twenty countries in two tranches under the same sourcing standard: first Canada, Australia, Italy, Spain, Sweden, Norway, Belgium, Switzerland, Israel and South Korea; then India, Brazil, Saudi Arabia, Finland, Austria, Poland, Ireland, Portugal, Denmark and South Africa. The dataset now holds about **1,236 cells across 30 countries with roughly 211 explicit gaps (~17%)** — the same honesty band as the post-closure pilot. The expansion is **pre-audit**, like the pilot, and must pass the same external review before it drives a published decision tool. Several countries (Spain, Switzerland, Israel, Ireland, and Saudi Arabia) have **no comprehensive national space law**, so their licensing and liability gaps are real findings, as they are for Germany and Singapore. Sections 2 to 6 below describe the original ten-country pilot; see `CHANGELOG.md` for the full expansion detail and the findings flagged for audit.

> **Update 2026-05-19 — dataset expanded to 50 countries.** Sprint 3 added a further twenty countries under the same sourcing standard: China, Russia, Turkey, Mexico, Argentina, Indonesia, Thailand, Malaysia, Czechia, Greece, Romania, Hungary, Estonia, Lithuania, Bulgaria, Kazakhstan, Nigeria, Egypt, Taiwan and Vietnam. The dataset now holds about **2,058 cells across 50 countries with roughly 446 explicit gaps (~22%)**. This tranche carries a higher gap rate than earlier ones because it contains many jurisdictions with **no comprehensive national space law** — China, Turkey, Mexico, Argentina, Egypt and Vietnam — where the licensing and liability cells are real structural gaps, not missing research, exactly as they are for Germany and Singapore. The expansion is **pre-audit**, like the pilot, and must pass the same external review before it drives a published decision tool. Russia and Taiwan are absent from both OECD datasets, Kazakhstan from the OECD effective-tax series and Nigeria from the OECD FDI index; those cells are honest gaps. See `CHANGELOG.md` for the full expansion detail and the findings flagged for audit.

> **Update 2026-05-19 — tenth dimension added.** A `governance` dimension was added — UN space-treaty ratifications, Artemis Accords signatory status and national debris-mitigation rules — together with MTCR and Wassenaar membership cells in the export-control dimension. These are objective facts from authoritative reference lists, populated for all 58 countries. They absorb the governance data the workspace Policy dataset held, as the first step of the Policy/Jurisdiction merge. The dataset now holds about **2,695 cells across 58 countries in ten dimensions, ~423 gaps (~16%) and 20 not-applicable cells**. See `CHANGELOG.md`.

> **Update 2026-05-19 — union-to-58 expansion.** Ahead of merging the workspace Policy mode into the jurisdiction tool, the two datasets were reconciled. They covered 50 countries each but only 42 in common, so the eight countries the Policy set covered and the jurisdiction set did not — Chile, Colombia, Algeria, Iran, Kenya, the Philippines, Rwanda and Ukraine — were researched to the full nine-dimension standard. The dataset now holds about **2,405 cells across 58 countries with roughly 416 explicit gaps (~17%) and 20 not-applicable cells**. Algeria is a notable case: it has a 2019 space law but it establishes a State monopoly with no private licensing path. See `CHANGELOG.md`.

> **Update 2026-05-19 — second closure pass.** A further pass worked the systematic gaps. `specialisedFunds` was populated for all 35 countries that lacked it (mostly a verified `cell(0)` — only the US, Germany, Japan and Sweden host space-dedicated funds). Licence fees were closed for 11 of 37 countries from official regulator schedules; the rest publish no flat space-licensing fee. Space VC raised was closed for only 3 of 38 — no public source publishes space VC by country over a 24-month window, so this genuinely needs a paid database. Export-approval times were filled for 13 of 31 with a national dual-use proxy, every cell low confidence and flagged as not space-specific. A schema change added a `not-applicable` cell status distinct from `gap` (so a country with no space law is no longer scored as data-thin for cells that cannot exist) and an `applicableFrameworks` field naming the non-space laws that govern in 19 no-law jurisdictions; 20 structural gaps were reclassified accordingly. The dataset now holds about **282 research gaps and 20 not-applicable cells of 2,077 cells (~14% research-gap rate)**. The remaining gaps — per-country space VC, unpublished licence fees, export-approval times — need paid data or direct enquiry and stay explicit. See `CHANGELOG.md`.

> **Update 2026-05-19 — gap-closure pass.** A targeted re-research pass closed 82 gaps. The StartupBlink composite was filled for all 36 countries that lacked it (official 2024 index). The talent field `aerospaceGraduatesAnnual` was redefined to `engineeringGraduatesAnnual` (total tertiary engineering graduates, ISCED-F 07) and populated for 38 of 50 countries from Eurostat, OECD UOE and national statistics offices — it had been a gap for 48 of 50 as an aerospace-specific field. Re-reading primary national space-law texts resolved 10 more licensing and liability cells. The dataset now holds about **364 explicit gaps of 2,058 cells (~18%)**. No value was fabricated: the 12 remaining engineering-graduate gaps and the other systematic gaps (licence fees, space VC raised, specialised funds, export-approval times) stay explicit because no verifiable public source exists for them. See `CHANGELOG.md`.

---

## 1. Headline numbers

- **10 countries × 41 cells = 410 cells.**
- **314 cells populated; 96 cells are explicit gaps (~23%).**
- Every populated cell carries a primary or reputable source, a data date and a confidence rating. No cell was filled with an invented value — where a verifiable datum did not exist, the cell is a gap.

A 23% gap rate is honest, not a failure. It tells you precisely where the dataset is thin, and the gaps are concentrated in a small number of fields (Section 3) rather than spread evenly.

---

## 2. Gaps by country

| Country | Gaps (of 41) | Why |
|---|---|---|
| United States | 4 | Strong data; gaps in formula-based insurance and fund counts |
| United Kingdom | 3 | Strongest data of the set |
| France | 3 | Strong data |
| Japan | 10 | Fee and processing-time data not published |
| Luxembourg | 8 | Small ecosystem; fees and VC data not published |
| Netherlands | 12 | No published headcount, VC or filing-procedure detail |
| Germany | 12 | Structural — Germany has no national space law, so licensing and liability fields do not exist |
| New Zealand | 13 | Fee, fund and export-timing data not published |
| Singapore | 15 | No national space law; licensing and liability fields do not exist |
| United Arab Emirates | 16 | Recent regime; fees, timelines and workforce data not published |

Germany and Singapore carry many gaps because they have **no comprehensive national space law** — those gaps are real findings about the jurisdiction, not missing research.

---

## 3. Systematic gaps — the same field missing across many countries

These are the priority targets to raise the dataset to publishable quality:

| Field | Gap in | Cause and how to close it |
|---|---|---|
| Effective corporate tax rate | 9 of 10 | The OECD Corporate Tax Statistics effective-rate page was inaccessible. Pull the OECD "Effective Tax Rates" dataset directly (Excel/CSV from the OECD data portal). |
| StartupBlink subscores | 10 of 10 | StartupBlink publishes only one composite total per country, not the three subscores. Either licence the underlying data or drop the subscore field and use the composite. |
| Aerospace graduates per year | 9 of 10 | Most countries report engineering graduates in aggregate, not aerospace-specific. Needs national statistics offices (DESTATIS, HESA, INSEE, e-Stat). |
| Minimum insurance (EUR) | 7 of 10 | Most regimes set insurance per mission by formula, not a flat figure. This is structural — the field may need to become a category ("formula-based / fixed / none") rather than a number. |
| Specialised fund count | 7 of 10 | No authoritative directory of space VC funds exists. Needs Dealroom or PitchBook with manual curation. |
| Licence fees | 5 of 10 | Several regulators do not publish a fee schedule. Needs direct enquiry to the regulator. |
| Space VC raised | 5 of 10 | ESPI covers Europe and Japan well; UAE, Singapore and New Zealand are outside its coverage. |
| Parallel spectrum filing | 5 of 10 | The regimes are clearly distinct, implying parallel handling, but no primary source states it. |
| Export approval time | 4 of 10 | Authorities rarely publish processing times. Best closed by practitioner interviews. |

---

## 4. Confidence pattern

Of the 314 populated cells, most are **high** or **medium** confidence. The recurring **low-confidence** fields, which the audit should scrutinise hardest, are:

- **Licence timelines** — published cleanly only for the UK and the Netherlands; elsewhere they are practice-guide estimates.
- **Senior engineer cost** — salary aggregators diverge sharply and few publish senior-aerospace-specific data; the employer-burden adjustment differs greatly by country.
- **Space VC figures** — best estimates, never high confidence; the US figure mixes "VC" and "private investment" definitions.
- **ITU coordination time** — there is no fixed duration; every country carries the same indicative 24-84 month range at low confidence.
- **Secondary sanctions risk** — a documented judgement, not a fixed legal fact.

---

## 5. Items explicitly flagged for the external audit

A space-law practitioner, an operator and an academic should prioritise:

1. **Licence timelines** for Luxembourg, France, the UAE, Singapore and New Zealand — all estimates; verify against primary regulator sources or operator experience.
2. **Recent comparable licences** for France, Japan and the UAE — examples rest on practice-guide commentary, not a regulator licence register.
3. **Poland-style recency risk** does not apply here, but two facts are very recent and should be re-confirmed: the UAE corporate tax regime (2023) and Singapore's National Space Agency (operational April 2026).
4. **The "structural gap" insurance fields** — confirm whether minimum insurance should be modelled as a category rather than a number.
5. **Germany and Singapore** — confirm that the licensing and liability gaps genuinely reflect the absence of a national space law, and decide how the scoring engine should treat a country with no regime (a gap is not the same as a permissive regime).

---

## 6. The honest-competitor-test verdict

Run against `METHODOLOGY.md` §10: *could a serious analyst point to a concrete factual error, a mis-cited source, or a country with invented data?*

- **Invented data:** none. Every gap is explicit.
- **Mis-cited sources:** low risk — every populated cell has a named source and URL; a handful of secondary sources (practice guides) are used for timelines and are flagged low confidence.
- **Factual error risk:** concentrated in the low-confidence fields above, which is why the external audit is a hard gate.

**Conclusion:** the pilot dataset is sound enough to **validate the methodology and build the Sprint 2 UI against**, but it is **not yet publishable as a live decision tool**. Before public release it needs: the effective-tax-rate gap closed from the OECD dataset, a decision on the StartupBlink and insurance fields, and the external audit pass.
