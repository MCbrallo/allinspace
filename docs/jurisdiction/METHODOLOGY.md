# Space Jurisdiction Decision Tool — Methodology

**Project:** ALL IN SPACE — Space Jurisdiction Decision Tool
**Case:** A — where to incorporate and base a commercial satellite operator
**Version:** 1.0 (Sprint 0 — design)
**Guiding principle:** *honest data + transparent maths + the user's judgment = an informed decision.* The tool does not produce a verdict; it produces a structured comparator.

This document is public. The dataset and the scoring code are published alongside it so any result can be reproduced.

---

## 1. What the tool is, and is not

**It is** a transparent comparator. The user declares what matters to them; the tool ranks ~50 jurisdictions against verified, dated, confidence-rated data and the user's own weights, and narrows the field to a shortlist of 3 to 5 to investigate properly.

**It is not** an absolute ranking of "the best country for space", legal or tax advice, or a substitute for due diligence, a regulator relationship or counsel.

---

## 2. Principle — the user owns the weights

The tool never decides what matters. It presents ten dimensions (Section 4); the user assigns each a weight from 0 to 10. The ranking is the user's judgment applied to objective data.

This is deliberate and non-negotiable. A founder optimising for speed to market weights differently from one optimising for cost or for capital access. A fixed "editorial composite score" — where the tool decides clarity is worth 30% — is the anti-pattern this project exists to avoid. The maths is ours and public; the judgment is the user's and explicit.

**No country total score is computed until the user has declared weights.** This is the red line.

---

## 3. The data model — traceability per cell

Every datum is a `Cell` (see `src/lib/jurisdiction/schema.ts`). Each cell carries:

- **value** — the figure or category, or `null` if it is a gap
- **source** — the primary source, with a direct URL
- **dataDate** — the period the value is valid for, not the access date
- **verified** — when the cell was last checked
- **confidence** — `high`, `medium`, `low`, `gap` or `not-applicable`
- **note** — caveats, atypical cases, warnings

### Confidence ratings

- **high** — a primary source (regulator, law, OECD), cross-checked against a second reputable source, and less than 24 months old (or explicitly structural and stable).
- **medium** — a single reputable secondary source, or a clear-rule estimate.
- **low** — a single testimony, or a datum not recently re-confirmed.
- **gap** — no reliable datum exists.
- **not-applicable** — the datum structurally does not exist (for example a licence fee in a jurisdiction with no space licensing regime). A verified finding, counted separately from a gap and excluded from the data-thin badge.

### The anti-fabrication rule

A cell that cannot be verified is a **gap**. It is never filled with an invented value to make the ranking work. In the UI a gap renders as an explicit, unfilled cell ("No verifiable datum — confirm with the local regulator"). A country with too many gaps in a dimension the user has prioritised is flagged, not silently scored (Section 8).

### Source priority

When two reputable sources give different values for the same cell, the dataset follows a fixed priority, highest first:

1. **Primary law** — the statute or official gazette text itself.
2. **The regulator** — the competent authority's own published material: fee schedules, licensing guidance, official registers.
3. **Official datasets** — OECD, UNESCO UIS, Eurostat, the ITU, the World Bank and equivalent inter-governmental data.
4. **Reputable secondary analysis** — established law-firm practice guides (Chambers, Lexology and similar) and recognised industry trackers.
5. **Press and news archives** — used to date events (a law's adoption, a licence grant, a funding round), not to source a legal or numeric value.

A higher tier overrides a lower one. A cell whose only support is tier 4 or 5 cannot carry `high` confidence. Each cell records the single source actually used; this hierarchy is the rule for choosing it.

---

## 4. The ten dimensions

| # | Dimension | What it captures |
|---|---|---|
| 1 | Licensing regime | Speed, cost and track record of getting a space licence |
| 2 | Spectrum and filing | Workability of the radio-frequency and orbital-filing route |
| 3 | Liability and insurance | Operator exposure and the cost of mandatory cover |
| 4 | Foreign ownership | Whether a non-national founder can own and structure the company freely |
| 5 | Tax and incentives | Effective tax burden and space-specific support |
| 6 | Capital and ecosystem | Active space capital and ecosystem depth |
| 7 | Talent and industry | Supply and cost of aerospace engineering talent |
| 8 | Export control | Supply-chain friction under export and sanctions regimes |
| 9 | Launch access and customers | Access to launch and to government anchor demand |
| 10 | Governance and standing | International legal standing — UN space treaties, Artemis Accords, debris-mitigation rules |

Each dimension is a group of verifiable subfields (`schema.ts`). Within each dimension a subset of subfields is **scored**; the rest are **descriptive** (shown to the user but not fed into the maths). The scored subfields are listed in `DIMENSIONS[].scoredMetrics`.

---

## 5. Scoring each metric — absolute anchor scales

Each **scored** subfield is mapped onto a 0–100 scale.

- **Numeric metrics** — scored against a **fixed, published absolute anchor scale**, NOT min–maxed across the countries on screen. Each metric has a documented `{best, worst}` real-world range: `best` scores 100, `worst` scores 0, the result is clamped to [0, 100]. The anchors live in one auditable place, `src/lib/jurisdiction/fields.ts` (`METRIC_ANCHORS`), and are tabulated in §5.1 below.
  - A *linear* anchor interpolates linearly between best and worst.
  - A *log* anchor (`score = 100 × log1p(x) / log1p(best)`) is used for the few metrics whose raw values span orders of magnitude — space VC raised, the ecosystem composite, engineering graduates, industry headcount — so a mid-sized ecosystem is not crushed to near zero merely because one or two giants (the US, China) exist.
  - Where a metric is a **cost** the venture wants lower (`seniorEngineerCostEur`), the direction is preserved: `best` is the cheap end.

  **Why absolute and not relative.** Relative min–max made a country's score move when a peer was added or removed, and sank a genuine extreme (e.g. the United States on fee size or VC volume) for *being* the extreme rather than for being worse. An absolute anchor gives a stable, defensible "how good is this regime in real terms" number. This is the published scale — the scale itself is the methodology, open to challenge.

- **Categorical metrics** — an explicit, published value-to-score map (unchanged). Examples:
  - `fullForeignOwnership`: yes = 100, restricted = 50, no = 0
  - `operatorLiability`: limited = 100, unlimited = 35
  - `debrisMitigationRule`: binding = 100, guidelines = 60, none = 0

  `secondarySanctionsRisk` is shown to the user as context but is **not scored**. It is a documented judgement, not a measured fact, and a subjective rating is deliberately kept out of the maths.
- **Boolean metrics** — true/false maps to the value that helps the venture (e.g. `parallelFiling` true = 100; `processingRoundsBlock` true = 0).

Because the scales are absolute, a country's score is **independent of the set on screen**: removing or adding a comparator never changes another country's number. The full categorical and boolean maps live next to the scoring code (`CATEGORICAL_MAPS`).

### 5.1. The published numeric anchor table

Each numeric scored metric maps its raw value to 100 at `best` and 0 at `worst`, clamped. Ranges are grounded in the real distribution of the 58-country dataset, with deliberate head-room.

| Metric | Direction | best → 100 | worst → 0 | Scale | Rationale |
|---|---|---|---|---|---|
| `licenceTimelineMonths` | lower | 0 mo | 24 mo | linear | Instant licence = 100; a two-year wait (slow contested NGSO / new regime) = 0. |
| `licenceFees` (application + annual, EUR) | lower | 0 | 200,000 | linear | Free regime = 100; EUR 200k combined fee = 0 (dataset tops ~150k; head-room for heavy NGSO). |
| `ituCoordinationMonths` | lower | 0 mo | 84 mo | linear | Zero coordination = 100; the 7-year ITU bring-into-use horizon = 0. (Mostly a gap today.) |
| `oecdFdiIndex` | lower | 0 | 0.5 | linear | Fully open FDI (0) = 100; index 0.5 (heavily restricted; dataset max ~0.36) = 0. |
| `corporateTaxEffectivePct` | lower | 0% | 35% | linear | 0% effective rate = 100; 35% = 0, covering the global spread. |
| `spaceGrantProgrammes` (count) | higher | 5 | 0 | linear | Five+ active national space grant programmes = 100; none = 0. |
| `spaceVcRaised24mEur` | higher | 20,000,000,000 | 0 | log | EUR 20bn trailing-24-month VC (the US, the ceiling) = 100; log so mid-sized ecosystems are fair. |
| `specialisedFunds` (count) | higher | 15 | 0 | linear | 15 space-dedicated funds = 100 (US tops at 13); none = 0. |
| `startupblinkComposite` | higher | 220 | 0 | log | 220 composite cap (US ~215) = 100; log so smaller ecosystems are not flattened to zero. |
| `engineeringGraduatesAnnual` | higher | 300,000 | 0 | log | 300k annual engineering graduates = 100 (US ~296k); log so a 40k-graduate country is not near-zero. |
| `spaceIndustryHeadcount` | higher | 250,000 | 0 | log | 250k space-industry jobs = 100 (US ~222k); log so a 10k-headcount nation registers fairly. |
| `seniorEngineerCostEur` (cost) | lower | 20,000 | 200,000 | linear | EUR 20k senior-engineer cost = 100 (cheapest); EUR 200k = 0. Lower build cost wins. |
| `exportApprovalMonths` | lower | 0 mo | 12 mo | linear | Same-day clearance = 100; a one-year wait = 0. |
| `anchorCustomerContracts` (count) | higher | 4 | 0 | linear | Four+ named anchor-customer contracts = 100; none = 0. |
| `unTreaties` (count of 5) | higher | 5 | 0 | linear | All five UN space treaties ratified = 100; none = 0. |

> **Stability check (published.)** Computed under equal weights, a country's score is identical whether scored against all 58 profiles or against any subset containing it (verified to within floating-point tolerance). Under equal weights the United States scores ~71.6 (rank 11 of 58) — among the leaders, no longer sunk by being an extreme on fees, VC volume or headcount. France (~79.9), Portugal (~79.3) and Finland (~77.2) lead on genuinely fast, cheap, open and treaty-complete regimes; under an operator/speed weighting the order shifts accordingly. Luxembourg ranks lower here because, on the current data, it carries unlimited operator liability, a discretionary insurance regime and a thin spectrum record — those are real findings, not a scaling artefact.

---

## 6. Dimension scoring

A dimension's score is the **mean of its available normalised scored subfields** — equal sub-weight within the dimension. This is a deliberate, stated choice: sub-weighting subfields would reintroduce hidden editorial judgment, so all scored subfields in a dimension count equally.

If a scored subfield is a `gap`, it is excluded from the mean; the dimension is scored on what is available (subject to Section 8).

---

## 7. Country scoring

For a country `c` and the user's weights `w`:

```
total(c) = Σ_d ( w_d × dimensionScore(c, d) ) / Σ_d w_d
```

summed over the ten dimensions. Dimensions the user weights 0 drop out entirely. The result is a 0–100 figure that means only one thing: *how well this country fits the priorities the user declared.* It is shown alongside, never instead of, the underlying data.

---

## 8. Hard filters and gap handling

- **Hard filters** — the user may set knockout rules ("exclude any country without a comprehensive space law", "exclude anything below 100% foreign ownership"). Filtered countries are removed before scoring and listed separately as excluded, with the reason.
- **Gap handling** — if, for any dimension the user weighted **7 or higher**, more than 40% of its scored subfields are gaps, the country is badged **"Insufficient data for your profile"**. It still appears, with its partial data visible, but it is held out of the ranked shortlist rather than scored on thin evidence. The threshold is a published parameter.

---

## 9. Confidence, refresh and versioning

- **Triple check** — a `high` rating requires a primary source, a cross-check against a reputable second source, and recency under 24 months.
- **Refresh cadence** — regulatory data semi-annually; tax data annually; capital data quarterly; talent data annually. Every cell shows its last verification month.
- **Versioning** — every dataset change is recorded with date, author and a diff in a public changelog. The scoring code is published; results are reproducible.

### Review tier — named expert review, honestly surfaced

Each jurisdiction profile carries an honest **review tier**, surfaced in the readiness card and the simulator:

- **Reviewed** — a *named* space-law reviewer has signed the profile (`review` is present on the profile: reviewer, role, date and an optional cadence). The reviewer's name and date are shown.
- **Researched · not yet expert-reviewed** — the **default for all 58 current profiles**. Sourced, dated and confidence-rated against primary sources, but not yet signed by an external expert.
- **Skeleton** — a future thin profile (treaty status, FDI openness and effective tax only). No current profile is a skeleton.

**No profile is fabricated as "Reviewed".** Today none of the 58 carries a `review`, because no qualified reviewer has yet signed off, and inventing a reviewer's name would breach the anti-fabrication rule (§3). The type and the surfacing exist so that, when a real space-law practitioner reviews a flagship jurisdiction, their name, role and date appear in the UI — the same named-contributor mechanism the established practice guides rely on for their authority. The tier is implemented as `reviewTier(profile)` in `schema.ts`.

---

## 10. The honest-competitor test

Before any version is published, every cell must pass this test:

> If a serious analyst — Novaspace, BryceTech, a space-law practice — reviewed this, could they point to a concrete factual error, a mis-cited source, or a country with invented data?

If the answer is "probably yes, in cell X", cell X is not published — it is marked as a gap. The tool's only asset is its credibility. One invented datum destroys more value than the ranking creates.

---

## 11. The disclaimer (shown prominently, never in small print)

> **This is decision support, not advice.** It combines curated public data with maths you define. It does not replace a space-law practitioner, a direct conversation with a regulator, or a real anchor-customer agreement. What ultimately decides the right jurisdiction — a specific grant, a regulator relationship, a government contract — does not fit in any automated tool.
>
> **What it does well:** narrow ~50 countries to 3 worth investigating in depth, with verifiable data and transparent maths.
>
> **What it does not do:** guarantee real timelines, predict regulatory change, or replace due diligence.
