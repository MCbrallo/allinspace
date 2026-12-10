# Dataset Changelog

**Project:** ALL IN SPACE — Space Jurisdiction Decision Tool, Case A
**Purpose:** a public, dated record of every change to the dataset and its
schema. Each entry states what changed, the source, and the confidence the
change carries. This is the audit trail referred to in `METHODOLOGY.md`.

Format: `DATE | change | source | confidence / rationale`.

---

## 2026-06-16 — FASE 0 reliability-hygiene pass

Three honesty defects identified in the jurisdiction strategy review
 were fixed. No new
country data was sourced; this pass only removes fabricated-looking uniformity
and upgrades non-primary citations.

`2026-06-16 | ituCoordinationMonths placeholder reclassified gap | source: ITU (structural, no per-country figure) | rationale: a single hard-coded constant scored as real noise`

`spectrum.ituCoordinationMonths` was hard-coded to **48 months at confidence
'low' for every country** — an identical placeholder constant, not a measured
per-country value, that nonetheless scored as a real datum in the spectrum
dimension. ITU coordination time is structurally not a fixed per-country
figure (contested filings run roughly 24-84 months, with a 7-year
bring-into-use deadline). All **58** such cells were converted to an explicit
`gap()` with that explanation, so the spectrum dimension now reads the cell as
"No data" rather than scoring a fabricated 48. No genuinely sourced
country-specific ITU value existed to preserve. The scored metric remains in
`METRIC_DEFS`; it simply now contributes nothing where the cell is a gap, as
the engine already handles every gap.

Other repeated low-confidence values were reviewed for the same defect and
**deliberately not converted**, because they are genuine per-country findings
or honestly-flagged proxies, not fabricated universal constants:
`processingRoundsBlock=false`, `parallelFiling`, `stateCapAbove=false`,
`deemedExportProvisions` (verified booleans that share a common value),
`specialisedFunds=0` (a verified zero, logged as a finding in earlier passes),
and `exportApprovalMonths` (a sourced national dual-use proxy whose values vary
per country and whose notes already disclose the proxy, per the 2026-05-19
export-times entry).

`2026-06-16 | verified date no longer a uniform fabricated month | rationale: every cell looked freshly re-checked`

`schema.ts` previously hard-coded `verified: '2026-05'` in `cell()`, `gap()`
and `notApplicable()`, making all ~2,695 cells look independently re-verified
in the same month. The minimal honest fix, made at the constructor (no call
sites edited): `cell()` now defaults `verified` to the cell's own `dataDate`,
so "verified" can never claim more currency than the datum itself; `gap()` and
`notApplicable()` set `verified: null` (no data, no verification date). A
caller that performs a genuine later re-check may pass an explicit `verified`
to override. Any UI must treat `verified === dataDate` as "as supplied, not
independently re-verified", and a null `verified` as an unfilled gap.

`2026-06-16 | three blog/aggregator citations re-sourced to primary records | source: GOV.UK, US DDTC | confidence: unchanged`

Named non-primary citations were replaced with the controlling authority; the
values were verified unchanged:

- USA `exportControl.exportApprovalMonths`: was `learnexportcompliance.com`
  (a training-vendor blog) → now the official **US DDTC** portal
  (`pmddtc.state.gov`), the ITAR licensing authority. The DDTC processing-time
  portal is JS-rendered and not a static page, so the cite is to the authority
  and the figure stays in the note. The deemed-export companion cell already
  cited eCFR/Cornell 22 CFR 120.50 (re-confirmed: "Export", covering release of
  technical data to a foreign person in the US).
- UK `ownership.fullForeignOwnership` and `ownership.localDirectorRequired`:
  were `1stformations.co.uk` (a company-formation SEO site) → now **GOV.UK**
  "Set up a limited company: appoint directors and shareholders", which
  confirms directors need not live in the UK and a UK registered office is
  required. Values ('yes' / false) unchanged.

Other non-primary domains found across the profiles and flagged for a later
follow-up pass (not all fixed here): `wise.com/blog` (UK VAT, groupA.ts:114),
`peacocktariffconsulting.com` (UK export-time guide, groupA.ts:132),
`numbeo.com` (Luxembourg engineer cost, groupA.ts:196),
`par.evershinecpa.com` (France director rule, groupA.ts:246),
`delawareinc.com` (USA non-resident formation, groupA.ts:37), plus the
widespread reliance on `lexology.com` and Chambers practice-guide commentary
for several licensing/liability cells (already capped at low/medium confidence
per the source-priority rule). These remain for a dedicated re-sourcing pass.

Verification: `npx tsc --noEmit` reports no errors in any jurisdiction file
(schema/scoring/fields/profiles); `rankJurisdictions` runs and the converted
ITU cells now score as gaps (null), not 48.

---

## 2026-05-19 — per-country gap-closure campaign (58-country sweep)

`2026-05-19 | 78 gap cells closed across 54 countries | source: per-country primary research, see each cell | confidence: per cell`

A country-by-country research pass was run over every jurisdiction carrying
gaps (54 of 58; USA, UK, France and Finland already had none). Each country
was researched against its national space law, regulator, telecom and
spectrum authority, export-control authority, national statistics office and
the international bodies (UNOOSA, ITU, OECD), plus the Chambers Space Law
guides and law-firm country guides.

Result: **gap cells 423 → 345** (15.7% → 12.8% of 2,687 cells); 71 cells
populated, 7 reclassified `gap` → `not-applicable` (n/a 20 → 27). Every closed
cell carries a primary or reputable-secondary source, a data date and a
confidence rating; values that could not be verified were left as explicit
gaps.

Two findings shaped the result and supersede earlier assumptions:

- **UNESCO UIS does not publish absolute engineering-graduate counts** (only
  field-share percentages), so the Tier 1 sourcing expectation that
  UIS would close the engineering-graduates gap was wrong. Only OECD members
  (via the OECD UOE collection) yield a verified absolute count.
- **Per-country space venture capital is genuinely unsourceable.** Across all
  54 countries no free, verifiable, comparable 24-month space-VC figure exists;
  `capital.spaceVcRaised24mEur` remains the dataset's largest structural gap.
  The same holds, country by country, for `talent.seniorEngineerCostEur` and
  much of `talent.spaceIndustryHeadcount`.

The residual 345 gaps are therefore concentrated in (a) economic metrics no
public source covers and (b) procedural detail (licence fees, realistic
timelines, export-approval times) that many regulators do not publish. These
are documented absences, not unfinished research.

One correction logged: in `groupB.ts` the Netherlands `spectrum.parallelFiling`
cell had been overwritten with UAE content during an intermediate step; both
the Netherlands and the UAE cells were restored to their correct values.

## 2026-05-19 — secondarySanctionsRisk demoted from scored to descriptive

`2026-05-19 | secondarySanctionsRisk removed from the scored metrics | rationale: a subjective judgement should not feed the automated score`

`secondarySanctionsRisk` (low / medium / high) is, as `PILOT-DATA-QUALITY.md`
§4 itself states, a documented judgement, not a fixed legal fact. It was the
last subjective cell still feeding the maths. It has been removed from
`METRIC_DEFS`, from the `exportControl` dimension's `scoredMetrics`, and from
the categorical-score maps. The cell stays in the schema and is still shown to
the user as context — the user applies their own judgement to it — but it no
longer contributes to any dimension score. The `exportControl` dimension is
now scored on two metrics (export-approval time and deemed-export provisions).
The optional hard filter on secondary-sanctions risk is unchanged: a knockout
the user sets explicitly is their judgement, not the tool's editorial maths.

---

## 2026-05-19 — tenth dimension: governance and international standing

`2026-05-19 | Schema change: added a tenth dimension, governance | rationale: absorbs the governance data the workspace Policy dataset uniquely held, as objective cells, so the jurisdiction dataset becomes a superset ahead of the Policy/Jurisdiction merge`

The new `governance` dimension holds three cells: `unTreaties` (ratification
of the five UN space treaties, as five booleans), `artemisAccords` (signatory
or not) and `debrisMitigationRule` (`binding` / `guidelines` / `none`). Its
scored metrics are `unTreaties` (count of treaties ratified, higher is better
for legal predictability) and `debrisMitigationRule` (scored on regulatory
clarity: binding 100, guidelines 60, none 0); `artemisAccords` is descriptive.

`2026-05-19 | Schema change: added mtcr and wassenaar cells to the exportControl dimension | source: official MTCR and Wassenaar Arrangement membership lists | confidence: high`

MTCR and Wassenaar membership are export-control regimes, so they were placed
in `exportControl` rather than the governance dimension. Both are descriptive
(`member` / `adherent` / `none`), not scored.

`2026-05-19 | governance dimension and mtcr/wassenaar populated for all 58 countries | source: UNOOSA treaty-status document, Artemis Accords signatory list, official MTCR and Wassenaar lists, UNOOSA Compendium of space-debris standards and national laws | confidence: high for the reference-list facts, per cell for debris`

The five UN treaties, Artemis, MTCR and Wassenaar are single authoritative
reference lists, so those cells are high confidence across all 58 countries.
Debris-mitigation rules were classified per country. The subjective
`enforcement` prose that the Policy dataset carried was deliberately not
absorbed — only objective, verifiable governance facts.

### Effect on the data-quality numbers

The dataset now holds about 2,695 cells across 58 countries in ten dimensions,
with roughly 423 explicit gaps (~16%) and 20 not-applicable cells. The
governance dimension added only seven gaps: Taiwan's `unTreaties` (it is not a
UN member, so it cannot be a party to the UN treaties) and six debris cells
for Israel, Ireland, Turkey, Kazakhstan, Egypt and Iran, where no verifiable
national debris-mitigation regime could be confirmed.

---

## 2026-05-19 — union-to-58 expansion for the Policy/Jurisdiction merge

`2026-05-19 | Dataset expanded from 50 to 58 countries | added: Chile, Colombia, Algeria, Iran, Kenya, Philippines, Rwanda, Ukraine | source: per cell, primary regulators and law texts; OECD EATR and FDI index via the OECD SDMX API | confidence: per cell, pre-audit | revision tag 2026-05-expansion-4`

The workspace has a separate "Policy" mode with its own regulatory dataset.
An audit showed the two datasets cover 50 countries each but only 42 in
common. The decision was to reconcile by union: the eight countries that the
Policy dataset covered and the jurisdiction dataset did not were researched
to the full nine-dimension standard so the merged set is 58. Each profile was
built one country at a time under the anti-fabrication rule. After the
expansion the dataset holds about 2,405 cells across 58 countries with roughly
416 explicit gaps (~17%) and 20 not-applicable cells.

`2026-05-19 | Effective corporate tax (EATR) and OECD FDI index pulled from the OECD SDMX API | source: OECD SDMX, dataflows DSD_ETR@DF_ETR_BASELINE and DSD_FDIRRI_SCORES, data year 2024 | confidence: high where covered, gap where not`

EATR was available for Chile, Colombia, Kenya and Ukraine; the FDI index for
all eight except Iran. Algeria, Iran, the Philippines and Rwanda are absent
from the OECD effective-tax series, and Iran is absent from both — honest
gaps, not estimates.

### Findings worth flagging for the audit

- **Algeria** has a national space law (Law 19-06, 2019) but it makes space
  activity an exclusive State monopoly with no private operator licensing
  path; the licensing and liability gaps are real structural findings.
- **No comprehensive national space law:** Chile and Colombia (satellite
  activity runs under the general telecommunications regime) and Kenya (the
  Kenya Space Bill 2024 is still a draft; the agency operates under a 2017
  executive order).
- **Iran** has no national space law and a state and military space sector;
  it is absent from both OECD datasets and carries a severe secondary-sanctions
  risk under OFAC — the decisive negative factor for Case A. One Iran tax cell
  rests on a secondary source and is capped at medium confidence per the
  `METHODOLOGY.md` source-priority rule.
- **Rwanda** has an institutional space-agency law (2021) but no operations
  statute; the March 2026 OFAC sanctions on the Rwanda Defence Force lift its
  secondary-sanctions risk to high.
- **Ukraine** has a 1996 space law amended in 2020 to admit private operators;
  the ongoing war disrupts launch access, funding and the workforce, recorded
  honestly per cell.
- **Has a national space law:** the Philippines (Republic Act 11363, 2019).

---

## 2026-05-19 — second closure pass: capital, fees, export times, structural reclassification

`2026-05-19 | specialisedFunds populated for all 35 countries that lacked it | source: NewSpace Index funding directory, Vestbee, fund websites | confidence: per cell`

A count of the space-dedicated venture funds headquartered in each country.
Most are a verified `cell(0)` — only the United States (13), Germany (3),
Japan (1) and Sweden (1) host a space-dedicated VC fund; the specialist-fund
model is overwhelmingly Anglo-American and Western-European. A verified zero
is a populated finding, not a gap.

`2026-05-19 | licenceFees populated for 11 of 37 gapped countries | source: per cell, official regulator fee schedules | confidence: high to low`

Closed for Luxembourg, Canada, Brazil, Mexico, Argentina, Thailand, Malaysia,
Czechia, Greece, Nigeria and Egypt. The other 26 stay gaps: most jurisdictions
publish no flat space-licensing fee — the charge lives in telecom or spectrum
law and is per-megahertz or revenue-based, with no representative flat figure.

`2026-05-19 | spaceVcRaised24mEur populated for 3 of 38 gapped countries | source: announced-round sums | confidence: low to medium`

Closed only for Czechia, Lithuania and Taiwan, each a documented bottom-up sum
of individually announced rounds. The other 35 stay gaps: no public source
(Space Capital, Seraphim, BryceTech, Dealroom) publishes space venture capital
by country over a 24-month window — they give global and regional figures
only. True country granularity needs a paid database; multiplying a global
total by a guess is forbidden by the anti-fabrication rule.

`2026-05-19 | exportApprovalMonths populated for 13 of 31 gapped countries with a national dual-use proxy | source: national export-control authorities | confidence: low`

Authorities do not publish processing times for space components. With that
limit accepted explicitly, the cell is filled with the national dual-use
export-licence processing aggregate. Every such cell is low confidence and its
note states plainly that it is NOT space-specific and that ITAR/EAR-controlled
items or restricted destinations take substantially longer.

`2026-05-19 | Schema change: new cell status 'not-applicable', distinct from 'gap' | rationale: a country with no space law should not be scored as data-thin for cells that structurally cannot exist`

The `Confidence` type gains `'not-applicable'` and a `notApplicable()`
constructor. The scoring engine excludes a not-applicable metric from the
dimension score (as it does a gap) but no longer counts it in the gap ratio
that drives the data-thin badge — so a jurisdiction with no national space law
is no longer mislabelled "insufficient data" for licensing cells that have no
possible value. 20 cells were reclassified from `gap` to `not-applicable`: the
`lawYear` cell of the 16 no-law jurisdictions, and Egypt's four operator cells
(Law 3/2018 is an agency-establishment statute with no operator regime).

`2026-05-19 | Schema change: new optional licensing field applicableFrameworks | source: per cell, official regulators and statute texts | confidence: high to medium`

For the 19 jurisdictions with no comprehensive national space law, this field
records the named non-space frameworks — telecommunications, spectrum, foreign
investment and agency decrees — that actually govern space activity. It turns
an empty context into a real, sourced one. Absent where a space law exists.

### Effect on the data-quality numbers

Before this pass the dataset had about 364 gaps of 2,058 cells. The pass
populated 35 fund cells, 11 fee cells, 3 space-VC cells and 13 export-time
cells, reclassified 20 structural gaps as not-applicable, and added the new
`applicableFrameworks` field for 19 countries (+19 cells). After it the
dataset has about **282 research gaps and 20 not-applicable cells of 2,077
cells** — a research-gap rate of roughly 13.6%. No value was fabricated. The
gaps that remain are the genuinely hard ones: per-country space-VC totals
(need a paid database), licence fees where no flat schedule is published, and
export-approval times — all flagged for the audit and paid-data phase.

---

## 2026-05-19 — gap-closure pass and engineering-graduates field

`2026-05-19 | StartupBlink composite populated for the 36 countries that lacked it | source: StartupBlink Global Startup Ecosystem Index 2024, official Top Countries table | confidence: high`

The `startupblinkComposite` field was a gap for 36 of the 50 countries (the
pilot ten and a few others already carried it). All 36 were filled from the
composite total scores in the official StartupBlink 2024 index. The field is
now populated for all 50 countries.

`2026-05-19 | Schema change: talent field aerospaceGraduatesAnnual renamed and redefined to engineeringGraduatesAnnual | rationale: aerospace-specific graduate counts are not published, so the field was a gap for 48 of 50 countries and could not be scored`

`aerospaceGraduatesAnnual` was a gap for 48 of 50 countries because almost no
country publishes aerospace-engineering graduate counts separately. The field
was renamed `engineeringGraduatesAnnual` and redefined as total tertiary
graduates in engineering (ISCED-F 2013 field 07, all tertiary levels). Values
were taken from Eurostat (`educ_uoe_grad02`) for EU and EEA states, the OECD
UOE / Education at a Glance dataset for non-EU OECD members and Brazil, and
national statistics offices for India, Singapore and Taiwan. The field is now
populated for 38 of 50 countries, mostly at high confidence. The remaining 12
are gaps because UNESCO UIS no longer disseminates absolute graduate-by-field
counts (only field-share percentages), and the national statistics offices of
those countries do not publish a retrievable by-field figure. This is the same
kind of change made earlier for the StartupBlink subscores and the
minimum-insurance field: a field that could not be sourced honestly was
redefined to one that can.

`2026-05-19 | Primary national space-law texts re-read to resolve 10 licensing and liability cells | source: per cell, primary statutes via UNOOSA and official gazettes | confidence: per cell`

Targeted re-reads of the primary statutes resolved ten cells the first
research pass had left open: Austria's licence timeline (Outer Space Act 2011,
a six-month statutory deadline), the constellation-authorisation cells for
Australia, Estonia and Greece, the state-liability cells for Estonia and
Greece, operator liability for Kazakhstan (unlimited — the 2012 law has no
cap) and Greece, and Greece's licence timeline and covered-operator example.
The other re-read targets were confirmed as genuine gaps: Kazakhstan,
Indonesia, Malaysia and Russia all delegate licensing procedure to subordinate
regulation, so their primary space laws cannot supply a processing timeline,
and Egypt's Law 3/2018 is an agency-establishment statute with no operator
regime at all.

`2026-05-19 | UAE OECD FDI index confirmed as a genuine gap | source: OECD FDI Regulatory Restrictiveness Index 2024 | confidence: high`

A re-check confirmed the United Arab Emirates is not covered by the OECD FDI
Regulatory Restrictiveness Index: the 2024 edition spans 104 jurisdictions
(OECD and G20 members plus adherents to the OECD Declaration on International
Investment) and the UAE is none of these. The cell stays an explicit gap.

### Effect on the data-quality numbers

Before this pass the 50-country dataset had about 446 explicit gaps of 2,058
cells (~22%). The pass populated 36 StartupBlink cells, 36 engineering-graduate
cells and 10 law cells, and added no fabricated values — every figure carries
a primary or official source. After it the dataset has about 364 gaps
(~17.7%), back in line with the honesty band of the earlier expansions. The
remaining gaps are the genuinely hard ones flagged in `PILOT-DATA-QUALITY.md`
§3 — licence fees, space VC raised, specialised fund counts and
export-approval times, which need paid databases or direct regulator enquiry —
plus the structural gaps in jurisdictions with no national space law.

---

## 2026-05-19 — Sprint 3 dataset expansion, 30 to 50 countries

`2026-05-19 | Dataset expanded from 30 to 50 countries | added: China, Russia, Turkey, Mexico, Argentina, Indonesia, Thailand, Malaysia, Czechia, Greece, Romania, Hungary, Estonia, Lithuania, Bulgaria, Kazakhstan, Nigeria, Egypt, Taiwan, Vietnam | source: per cell, primary regulators and law texts; OECD EATR and FDI index via the OECD SDMX API | confidence: per cell, pre-audit | revision tag 2026-05-expansion-3`

The twenty new countries were researched one country at a time as a fan-out,
each producing a full nine-dimension profile under the same anti-fabrication
rule as the pilot: a datum that could not be verified is an explicit gap, not
an invented value. After the expansion the dataset holds roughly 2,058 cells
across 50 countries with about 446 explicit gaps (~22%). This tranche carries
a higher gap rate than earlier ones because it contains many jurisdictions
with no comprehensive national space law (see below), where the licensing and
liability cells are real structural gaps rather than missing research.

`2026-05-19 | Effective corporate tax (EATR) and OECD FDI Regulatory Restrictiveness Index pulled from the OECD SDMX API | source: OECD SDMX, dataflows DSD_ETR@DF_ETR_BASELINE and DSD_FDIRRI_SCORES, data year 2024 | confidence: high where covered, gap where not`

Both indicators were pulled directly from the OECD SDMX API, as in the earlier
expansions. The EATR was available for 17 of the 20 new countries and the FDI
index for 17 of 20. Russia and Taiwan are absent from both OECD series;
Kazakhstan is absent from the EATR series and Nigeria from the FDI series.
Those four cells are honest gaps, not estimates.

### Findings worth flagging for the audit

- **No comprehensive national space law.** China (regulated through the 2001
  registration measures and 2002 interim launch-licensing measures; a national
  law has long been drafted and the November 2025 Action Plan calls for
  accelerating it), Turkey (Presidential Decree No. 23 of 2018 establishes the
  Turkish Space Agency but is not a space-activities statute), Mexico (the 2010
  law creates the space agency only; satellite spectrum runs through telecom
  law), Argentina (executive decrees and CONAE regulation, no operations act),
  Egypt (Law No. 3 of 2018 is an agency-establishment law) and Vietnam (no
  statute; a draft is in preparation). Their licensing and liability gaps are
  real findings and the scoring engine should treat them as it treats Germany
  and Singapore.
- **Dedicated national space laws in the new set:** Kazakhstan (Law No. 528-IV,
  2012), Nigeria (NASRDA Act, 2010), Indonesia (Law No. 21/2013, the first in
  ASEAN) and Taiwan (Space Development Act, 2021).
- **Russia** is excluded from both OECD datasets; its double-tax treaties with
  the US, the UK and all EU members were suspended by Decree No. 585 of August
  2023, and a satellite operator based there faces very high secondary-sanctions
  and export-control exposure.
- **Taiwan** is not an ITU member, so it cannot lodge satellite-network filings
  in the ITU Master Register — a structural distinction recorded in the spectrum
  dimension — and it is absent from both OECD series.
- **Kazakhstan** carries a high secondary-sanctions risk as a documented
  re-export route to sanctioned Russia, and Baikonur, though on Kazakh soil, is
  leased to and operated by Russia until 2050.
- **Most FDI-restrictive in the new tranche** on the OECD index: Malaysia
  (0.322), Indonesia (0.282) and Egypt (0.248).

---

## 2026-05-19 — Sprint 3 dataset expansion, 20 to 30 countries

`2026-05-19 | Dataset expanded from 20 to 30 countries | added: India, Brazil, Saudi Arabia, Finland, Austria, Poland, Ireland, Portugal, Denmark, South Africa | source: per cell; OECD EATR and FDI index via the OECD SDMX API | confidence: per cell, pre-audit | revision tag 2026-05-expansion-2`

The second Sprint 3 tranche, researched one country at a time under the same
anti-fabrication rule. After it the dataset holds about 1,236 cells across 30
countries with roughly 211 explicit gaps (~17%), the same honesty band as the
pilot and the first expansion.

`2026-05-19 | Effective corporate tax (EATR) and OECD FDI Regulatory Restrictiveness Index populated for all 10 new countries | source: OECD SDMX, dataflows DSD_ETR@DF_ETR_BASELINE and DSD_FDIRRI_SCORES, data year 2024 | confidence: high`

Both indicators were pulled from the OECD SDMX API. India, Brazil, Saudi
Arabia and South Africa are not OECD members but are covered by both datasets
(the FDI index spans the G20 and beyond; the effective-tax dataset covers
Inclusive Framework members), so all 30 countries now carry a 2024 EATR and
FDI index at high confidence.

### Findings worth flagging for the audit

- **Poland is no longer a no-law jurisdiction.** It adopted the Act on Space
  Activities on 13 February 2026, creating a POLSA permit regime, a national
  register, compulsory insurance and a reported EUR 60m operator liability
  cap. Confidence on the new-law cells is capped at medium, since the detail
  comes from law-firm commentary, not the official Dziennik Ustaw text.
- **No comprehensive national space law:** Ireland (space activity run
  through ESA and Enterprise Ireland, no licensing statute) and Saudi Arabia
  (a draft law in the legislative process; today the 2001 Telecom Regulations
  and CST rules govern). India is governed by the Indian Space Policy 2023 and
  IN-SPACe norms rather than a statute. Their licensing and liability gaps are
  real findings.
- **Very new regimes:** Brazil (Space Activities Act in force July 2024) has
  no licensing track record yet, like Italy.
- **Restrictive FDI:** Saudi Arabia (0.331) and India (0.215) are the two most
  FDI-restrictive countries in the 30-country set on the OECD index.
- **Launch access:** India operational (Satish Dhawan); Brazil and South
  Africa developing; Saudi Arabia, Finland, Austria, Poland, Ireland and
  Denmark none; Portugal developing (Santa Maria spaceport licensed, first
  flights expected 2026).

---

## 2026-05-19 — Sprint 3 dataset expansion, 10 to 20 countries

`2026-05-19 | Dataset expanded from 10 to 20 countries | added: Canada, Australia, Italy, Spain, Sweden, Norway, Belgium, Switzerland, Israel, South Korea | source: per cell, primary regulators and law texts; OECD EATR and FDI index via the OECD SDMX API | confidence: per cell, pre-audit | revision tag 2026-05-expansion`

The ten new countries were researched one country at a time as a fan-out,
each producing a full nine-dimension profile under the same anti-fabrication
rule as the pilot: a datum that could not be verified is an explicit gap, not
an invented value. After the expansion the dataset holds roughly 823 cells
across 20 countries with about 141 explicit gaps (~17%), the same honesty
band as the post-closure pilot.

`2026-05-19 | Effective corporate tax (EATR) and OECD FDI Regulatory Restrictiveness Index populated for all 10 new countries | source: OECD SDMX, dataflows DSD_ETR@DF_ETR_BASELINE and DSD_FDIRRI_SCORES, data year 2024 | confidence: high`

As in the pilot, the per-country research could not extract these two OECD
figures cleanly from the OECD web pages. They were pulled directly from the
OECD SDMX API for all ten new countries, so both cells are high confidence at
2024 across the expansion.

### Findings worth flagging for the audit

- **No comprehensive national space law:** Spain (a draft act closed
  consultation in December 2025), Switzerland (a bill before Parliament since
  February 2026) and Israel (civil space run administratively). Their
  licensing and liability gaps are real findings about the jurisdiction, not
  missing research, and the scoring engine should treat them the same way it
  treats Germany and Singapore.
- **Very new regimes with no track record:** Italy (space law in force June
  2025) and Norway and Sweden (modernised acts pending; the 1969 and 1982 acts
  still govern). These carry recency risk and are flagged for the audit.
- **Launch access** was classified consistently: Norway and South Korea
  operational, Australia operational (Bowen licensed, one failed attempt),
  Canada and Sweden developing, Israel developing (sovereign but defence-only),
  Belgium, Italy, Spain and Switzerland none.

---

## 2026-05-18 — three publishability gaps closed

These three changes close the gaps flagged in `PILOT-DATA-QUALITY.md` §3 and
§5 as blocking a publishable v1.

`2026-05-18 | Effective corporate tax rate populated for 9 of 10 pilots | source: OECD Corporate Tax Statistics, SDMX dataflow OECD.CTP.TPS:DSD_ETR@DF_ETR_BASELINE(2.0), measure EATR (forward-looking composite effective average tax rate), data year 2024 | confidence: high for all 9 OECD-covered pilots`

The field `corporateTaxEffectivePct` was a gap in 9 of 10 countries because the
OECD effective-rate web page was inaccessible. The data was pulled directly
from the OECD SDMX API. Values (EATR, 2024): United States 22.9, United
Kingdom 22.5, Luxembourg 23.6, France 23.7, Germany 26.7, Netherlands 24.5,
Singapore 16.1, Japan 28.4, New Zealand 25.7. The United Arab Emirates is not
covered by the OECD series; its cell stays a clear-rule estimate of 9 at
confidence medium, with the note that the regime is new since 2023 and has no
consolidated track record. The UAE estimate is not blended into the mean of
high-confidence figures.

`2026-05-18 | Schema change: StartupBlink subscores field removed, replaced by single startupblinkComposite field | source: StartupBlink Global Startup Ecosystem Index 2024 | rationale: StartupBlink publishes only one composite total per country, never the three subscores`

The schema previously expected three StartupBlink subscores. The index does
not publish them. The field `StartupBlinkScore` was removed and `CapitalDim`
now carries a single `startupblinkComposite: Cell<number>` holding the
published composite total, with the index edition and year as metadata. The
field was a gap in all 10 countries before this change and is now populated
in all 10.

`2026-05-18 | Schema change: minInsuranceEur (number) replaced by insuranceRegime enum, with optional fixedMinimumEur and formulaReference | rationale: most regimes do not set a flat statutory figure; insurance is set per mission, by formula or at the regulator's discretion`

The single-number field `minInsuranceEur` did not fit how the regimes work.
It was replaced by `insuranceRegime`, an enum of `fixed-minimum`,
`formula-per-mission`, `discretionary` and `none`, plus an optional
`fixedMinimumEur` (present only where a flat figure exists) and an optional
`formulaReference` (a source pointer, present only where a published formula
exists). Pilot classification: United States `formula-per-mission` (FAA
maximum-probable-loss formula, 14 CFR Part 440); United Kingdom and France
`fixed-minimum` (EUR 60m standard); Luxembourg, Netherlands, United Arab
Emirates, Japan and New Zealand `discretionary` (set per licence or per
mission, with no published formula or flat figure); Germany and Singapore
`none` (no national space law and no mandatory insurance requirement). This
turns a former gap into an explicit, verifiable finding for every pilot.

### Effect on the data-quality numbers

Before these changes the pilot dataset had 314 of 410 cells populated and 96
explicit gaps (~23%). The three changes populate 9 effective-tax cells, 10
StartupBlink cells and 7 insurance cells that were previously gaps, and add no
new fabricated values. After the changes the dataset has roughly 340 of 410
cells populated and 70 explicit gaps (~17%). The remaining gaps are unchanged
in nature: they are the systematic gaps in `PILOT-DATA-QUALITY.md` §3 that
have no verifiable public source.

`2026-05-18 | Schema change: launchSiteAccess changed from free text to a category | rationale: a scored metric must have an explicit value-to-score map, which free text cannot carry`

`launchSiteAccess` was a `Cell<string>` holding a sentence of prose, yet it is
a scored metric in the launch-access dimension. A free-text field cannot be
scored by an explicit published map without a brittle keyword guess. The field
is now `Cell<LaunchSiteAccess>`, an enum of `domestic-operational`,
`domestic-developing` and `none`, with the descriptive prose moved to the
cell note. Pilot classification: United States, France, Japan and New Zealand
`domestic-operational`; United Kingdom and Germany `domestic-developing`;
Luxembourg, Netherlands, United Arab Emirates and Singapore `none`. This was
found while building the scoring engine and is the only schema change made in
Sprint 2.

### Note on the insurance classification

The original plan for this change assumed most regimes would be
`formula-per-mission`. On inspection only the United States operates a genuine
published formula. The Netherlands, United Arab Emirates, Japan and New
Zealand set insurance per licence or per mission but publish no formula, so
they are classified `discretionary`, consistent with how Luxembourg was
already classified. This is the honest reading of the sources and is flagged
for the external audit (`AUDIT-CHECKLIST.md`).

---

## 2026-05 — pilot dataset created

`2026-05 | Pilot dataset assembled: 10 countries, 41 cells each, Case A | source: see each cell | confidence: per cell, pre-audit`

Initial pilot dataset for the United States, United Kingdom, Luxembourg,
France, Germany, Netherlands, United Arab Emirates, Singapore, Japan and New
Zealand. See `PILOT-DATA-QUALITY.md` for the full data-quality report. Status:
pre-audit; not yet a published live decision tool.

---

## 2026-08-18 · Completion pass · GUF profile, skeleton expansion to 138, researchable gap wave

Five parallel changes, all validated (tsc clean, dossier validator clean, smoke test 6 of 6, jiti import checks per file). Revision tags on existing profiles unchanged; new profile carries `2026-08-guf`.

`2026-08-18 | French Guiana (GUF) added as researched profile, groupM.ts | Legifrance, CNES, ANFR, BOFiP, INSEE, UNOOSA, Chambers 2026, OECD, PwC | 42 populated cells, 4 gaps, 1 not applicable; unlocks the Venture Memo for launches from Kourou (scenario.ts no longer returns empty for launchIso GUF)`

`2026-08-18 | Skeleton tier extended 45 to 138 economies | UNOOSA CRP.9 Rev.1 2026, Tax Foundation 2025, OECD FDI RRI 2024 | coverage now 196 of 208 + GUF = 197; excluded: ATA and ESH (no jurisdiction or government), GIB GRL HKG MAC NCL PRI PYF XKX XSL (not UNOOSA listed; the generator requires the treaty row). gen_skeleton.mjs now also emits governance.artemisAccords for every skeleton (24 true, 114 false, 0 gaps) from scripts/data/artemis_accords.json`

`2026-08-18 | Researchable gap wave over the 58 profiles | national laws, regulators, official statistics, StartupBlink, NewSpace Index, PwC, Chambers 2026 | of the 136 researchable gaps enumerated per SOURCING-PLAN exclusions, 103 closed: 56 filled with sourced cells, 47 recoded to notApplicable under the Tier 0 rule of SOURCING-PLAN section 2 (verified absence of a liability regime, not missing research); 33 stay documented gaps with refreshed notes recording what the 2026-08 recheck established (regulator silence, unreachable official sites for IRN RUS TUR, withdrawn PwC chapters, registers that do not exist)`

`2026-08-18 | Artemis Accords brought current | NASA press releases | BWA (68th), SRB (69th), MUS (70th) added to artemis_accords.json, audited_dump (via apply_patches, 9 applied 0 dropped), treaties.wikidata.json; the simulator blurb now computes the signatory count from data instead of the hardcoded "Over 50"`

`2026-08-18 | Model fixes | schema and fields | fields.ts header corrected (ten dimensions, 46 to 47 slots); liability.fixedMinimumEur added to DIMENSION_FIELDS so the 6 profiles carrying it render the cell; coverage_ledger.mjs now counts groups A to M and reports the researched vs skeleton split honestly; dead Chambers 2025 France URLs updated to the live 2026 edition (3 cells in groupA)`

Researched tier state after the pass: 59 profiles, 2,742 cells, 2,363 filled, 304 gaps (was 403), 75 not applicable (was 27). Open decisions that data work cannot close: the structurally unsourceable gap floor (licence timelines and fees, ITU coordination months, export approval months, VC, salaries, headcount) still drives the insufficient data flag under the speed and certainty presets; either buy the data (PitchBook or Dealroom), retire those metrics, or recode ituCoordinationMonths to notApplicable per its own structural note. Expert review remains at 0 profiles; the review package is ready and a signature is one edit.
