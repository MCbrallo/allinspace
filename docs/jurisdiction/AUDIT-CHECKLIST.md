# External Audit Checklist

**Project:** ALL IN SPACE — Space Jurisdiction Decision Tool, Case A
**Dataset revision:** 2026-05, 58 countries, post-closure
**Status:** this is the reviewer package for the external expert audit.

The dataset is sound enough to validate the methodology and run the v1 UI
against. It is not yet a published live decision tool. A v1 may ship with a
visible "pre-audit data" label; this audit is the credibility gate that
removes the label, not a blocker on building v1.

A reviewer should record, per item, one of: confirmed, corrected (with the
correct value and source), or still a gap.

---

## How to read the dataset

Every datum is a `Cell` with one of four states. Read the state before
spending time on a cell:

- **Populated (high / medium / low confidence)** — a value with a source and a
  date. Low-confidence cells carry an explicit caveat in the note; they are the
  ones to scrutinise (Section B).
- **Gap** — no verifiable value exists. Section A documents, per field, what
  was already checked. **Do not re-run a search a gap note says is exhausted** —
  read where you add value instead.
- **Not-applicable** — the datum structurally does not exist (e.g. a licence
  fee where there is no licensing regime). A finding, not a gap.

Counts: 50 countries, about 2,077 cells — roughly 1,775 populated, 282 research
gaps, 20 not-applicable.

## Who should review

Three perspectives, as set out in `METHODOLOGY.md`:

1. A space-law practitioner — licensing, liability and insurance.
2. A commercial satellite operator — does the data match lived experience.
3. An academic or policy analyst — methodology, sources and neutrality.

---

## Section A — systematic gaps: what was already verified

This section exists so a reviewer does not duplicate research that the dataset
build already exhausted. For each field: how many gaps, the sources already
checked, why it did not close, and where a reviewer genuinely adds value.

- [ ] **A1. Space VC raised, 24 months (`spaceVcRaised24mEur`) — 35 gaps.**
  *Verified:* Space Capital "Space IQ" quarterly reports, Seraphim Space Index,
  BryceTech Start-Up Space 2025, Dealroom space-tech, Crunchbase.
  *Why open:* none publishes space venture capital bucketed by company
  headquarters country over a trailing 24-month window — only global totals and
  region splits (US / China / Europe). Dealroom's per-country filter is
  paywalled. *You add value by:* a Dealroom or PitchBook Pro extract with an HQ
  filter and date range, documented as a dated pull — or confirming the field
  stays a gap. Free public sources are confirmed exhausted.

- [ ] **A2. Senior engineer cost (`seniorEngineerCostEur`) — 28 gaps.**
  *Verified:* not re-attempted in the closure passes by design — the only
  sources are commercial salary aggregators (SalaryExpert, ERI, Glassdoor),
  which sit below the project's official-source standard. *Decision needed:*
  accept low-confidence aggregator data with a disclaimer, or leave as gap. The
  cells already populated use aggregators at low confidence.

- [ ] **A3. Licence fees (`licenceFees`) — 26 gaps.**
  *Verified:* each regulator's fee schedule, official gazette and the fee annex
  of the licensing regulation. *Why open:* most jurisdictions publish no flat
  space-licensing fee — the charge is per-megahertz, revenue-based, or set case
  by case by separate regulator decision. **This is the nature of the regime,
  not missing research.** *Recommendation:* reshape `licenceFees` into a regime
  descriptor (e.g. `feeRegime: flat | per-bandwidth | revenue-share |
  discretionary | none`), exactly as `minInsuranceEur` became the
  `insuranceRegime` enum. *You add value by:* confirming that reshape, and
  operator experience on real all-in cost (legal plus internal plus spectrum).

- [ ] **A4. Space industry headcount (`spaceIndustryHeadcount`) — 24 gaps.**
  *Verified:* national space agencies, industry-association reports, Statista
  country topics. *Why open:* few countries publish a space-sector workforce
  count; figures that exist conflate the broader aerospace-and-defence sector.
  *You add value by:* national space-agency annual reports, industry-census
  data, or your own sector knowledge.

- [ ] **A5. Licence timeline (`licenceTimelineMonths`) — 22 gaps.**
  *Verified:* primary statutes via UNOOSA, plus practice guides. *Why open:*
  many regimes delegate licensing procedure to subordinate regulation and set
  no statutory timeline; clean published timelines exist only for a few (UK,
  Netherlands, Austria, Greece). *You add value by:* operator experience or a
  regulator interview.

- [ ] **A6. Export approval time (`exportApprovalMonths`) — 18 gaps, 27 low.**
  *Verified:* national export-control authorities' statistics, US BIS, the EU
  dual-use annual report, UK ECJU, the CSIS 2025 survey. *Why open:* these
  authorities publish licence volumes, not processing times. 13 cells were
  filled with a national dual-use statutory-deadline proxy (low confidence,
  flagged in the note as NOT space-specific); 18 had no figure at all. *You add
  value by:* practitioner or compliance-officer interviews for real
  space-component timelines.

- [ ] **A7. Engineering graduates (`engineeringGraduatesAnnual`) — 12 gaps.**
  *Verified:* UNESCO UIS, Eurostat, OECD UOE, national statistics offices.
  *Why open:* UNESCO UIS no longer publishes absolute by-field graduate counts,
  only a field-share percentage; the 12 are non-OECD non-EU countries whose
  statistics offices publish no retrievable by-field figure. *You add value by:*
  a national statistics office request, or a decision to accept a
  share-times-total derived estimate at low confidence.

- [ ] **A8. Licensing and liability cells via primary law — `constellationAuthRequired` (14), `coveredOperatorExamples` (14), `operatorLiability` (13), `stateCapAbove` (13).**
  *Verified:* primary national space-law texts via UNOOSA and official
  gazettes. *Why open:* for some countries the statute is silent or delegates
  to subordinate regulation; for no-regime countries some cells were
  reclassified not-applicable. *You add value by:* this is the space-law
  practitioner's core territory — confirm against the statute or regulator.

- [ ] **A9. Anchor customer contracts (`anchorCustomerContracts`) — 11 gaps.**
  *Verified:* government procurement records and space-agency announcements.
  *Why open:* anchor-customer contracts with private operators are often
  unpublished. *You add value by:* procurement registers or operator
  disclosure.

## Section B — low-confidence cells to scrutinise

These carry the highest factual-error risk. From `PILOT-DATA-QUALITY.md` §4.

- [ ] **B1. ITU coordination time** — all 50 countries carry the same
  indicative 24-84 month range at low confidence. Confirm this is acceptable as
  a structural constant rather than a per-country datum.
- [ ] **B2. Specialised funds (`specialisedFunds`)** — now populated for all 50,
  but mostly a low-confidence `cell(0)`. Scrutinise the specialised-versus-
  generalist line: a verified zero means "no space-dedicated fund is
  headquartered here", not "no space investment".
- [ ] **B3. Export-approval proxy** — confirm that filling `exportApprovalMonths`
  with a national dual-use aggregate (low confidence, flagged not
  space-specific) is acceptable, or whether the field should be unscored.
- [ ] **B4. Secondary sanctions risk** — a documented judgement, not a fixed
  legal fact. Scrutinise the `high` ratings (UAE, Kazakhstan, China, Russia)
  and the `low` ratings for EU and Five Eyes jurisdictions.
- [ ] **B5. Licence timelines and recent comparable licences** drawn from
  practice guides (Lexology, Chambers) rather than a primary regulator register.

## Section C — judgment calls and methodology

- [ ] **C1. The `feeRegime` reshape (see A3).** Decide whether `licenceFees`
  should become a regime enum. Several of the 26 fee gaps are not research
  gaps — they are jurisdictions whose fee is discretionary or formula-based.
- [ ] **C2. Not-applicable classification.** 20 cells were reclassified from
  gap to not-applicable (the `lawYear` of 16 no-law jurisdictions, and Egypt's
  four operator cells). Confirm the classification, and confirm the scoring
  treatment is right: a not-applicable metric is excluded from the score and
  from the data-thin badge. A broader structural reclassification of liability
  and licensing cells in no-regime countries is still open — decide its scope.
- [ ] **C3. Applicable frameworks.** The new `applicableFrameworks` field names
  the non-space laws governing space activity in 19 no-law jurisdictions.
  Confirm the named statutes are current.
- [ ] **C4. Honest-competitor test.** Per `METHODOLOGY.md` §10: could a serious
  analyst point to a concrete factual error, a mis-cited source, or a country
  with invented data. Record the verdict.

## Section D — recency risk

Facts very recent at the data date; re-confirm they still hold.

- [ ] **D1.** UAE corporate tax regime (in force 2023).
- [ ] **D2.** Singapore National Space Agency (operational April 2026).
- [ ] **D3.** Poland Act on Space Activities.
- [ ] **D4.** Estonia Space Act (in force 1 January 2026).
- [ ] **D5.** Italy space law (in force June 2025) and Brazil Space Activities
  Act (in force July 2024) — both have no licensing track record yet.
- [ ] **D6.** Draft space laws in progress: Germany, Switzerland, Spain, India,
  Thailand, Saudi Arabia — confirm none has been enacted since the data date.

---

## Sign-off

| Reviewer | Role | Date | Verdict |
|---|---|---|---|
|  | Space-law practitioner |  |  |
|  | Commercial operator |  |  |
|  | Academic / policy analyst |  |  |

The dataset passes the audit when all three reviewers have signed off, every
Section A and B item is confirmed or corrected, and the honest-competitor test
(C4) returns a clean verdict. Until then the v1 UI must show the pre-audit
label.
