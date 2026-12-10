import Link from 'next/link';
import type { Metadata } from 'next';
import { coverageLedger } from '@/lib/coverage';
import { JURISDICTION_COUNTS } from '@/lib/jurisdiction';
import { CoverageBadge, type Confidence } from '@/components/ui/CoverageBadge';

export const metadata: Metadata = {
    title: 'Methodology · Space Jurisdiction Decision Tool',
    description:
        'How the jurisdiction tool scores: the user owns the weights, every datum is sourced and dated, numeric metrics map onto fixed published anchor scales, and gaps are shown as gaps, never invented.',
    alternates: { canonical: '/methodology' },
    /* Per route social card · see the note in sources/page.tsx. Inheriting the
     * root block made this page announce the homepage as its og:url. */
    openGraph: {
        title: 'Methodology · ALL IN SPACE',
        description:
            'How the jurisdiction tool scores: published anchor scales, every datum sourced and dated, and gaps shown as gaps.',
        url: '/methodology',
        images: ['/og-default.png'],
    },
};

/* Honest, reproducible. This page renders the published methodology
 * (docs/jurisdiction/METHODOLOGY.md) so the scoring is challengeable in
 * the open · the scale itself is the method. Editorial idiom matches the
 * /jurisdiction landing (Tailwind tokens, serif headings, paper cards). */

const DIMENSIONS = [
    ['01', 'Licensing regime', 'Speed, cost and track record of getting a space licence.'],
    ['02', 'Spectrum and filing', 'Workability of the radio-frequency and orbital-filing route.'],
    ['03', 'Liability and insurance', 'Operator exposure and the cost of mandatory cover.'],
    ['04', 'Foreign ownership', 'Whether a non-national founder can own and structure the company freely.'],
    ['05', 'Tax and incentives', 'Effective tax burden and space-specific support.'],
    ['06', 'Capital and ecosystem', 'Active space capital and ecosystem depth.'],
    ['07', 'Talent and industry', 'Supply and cost of aerospace engineering talent.'],
    ['08', 'Export control', 'Supply-chain friction under export and sanctions regimes.'],
    ['09', 'Launch access and customers', 'Access to launch and to government anchor demand.'],
    ['10', 'Governance and standing', 'UN space treaties, Artemis Accords and debris-mitigation rules.'],
];

const ANCHORS: [string, string, string, string, string][] = [
    ['Licence timeline', 'lower', '0 mo', '24 mo', 'linear'],
    ['Licence fees (application + annual, EUR)', 'lower', '0', '200,000', 'linear'],
    ['ITU coordination', 'lower', '0 mo', '84 mo', 'linear'],
    ['OECD FDI restrictiveness', 'lower', '0', '0.5', 'linear'],
    ['Corporate effective tax', 'lower', '0%', '35%', 'linear'],
    ['Space grant programmes', 'higher', '5', '0', 'linear'],
    ['Space VC raised (24 mo, EUR)', 'higher', '20bn', '0', 'log'],
    ['Specialised funds', 'higher', '15', '0', 'linear'],
    ['StartupBlink composite', 'higher', '220', '0', 'log'],
    ['Engineering graduates / yr', 'higher', '300,000', '0', 'log'],
    ['Space-industry headcount', 'higher', '250,000', '0', 'log'],
    ['Senior engineer cost (EUR)', 'lower (cost)', '20,000', '200,000', 'linear'],
    ['Export approval', 'lower', '0 mo', '12 mo', 'linear'],
    ['Anchor-customer contracts', 'higher', '4', '0', 'linear'],
    ['UN treaties ratified (of 5)', 'higher', '5', '0', 'linear'],
];

const CONFIDENCE = [
    ['High', 'Primary source (regulator, law, OECD), cross-checked against a second reputable source, under 24 months old or explicitly structural.'],
    ['Medium', 'A single reputable secondary source, or a clear-rule estimate.'],
    ['Low', 'A single testimony, or a datum not recently re-confirmed.'],
    ['Gap', 'No reliable datum exists. Shown as an explicit unfilled cell, never invented.'],
    ['Not applicable', 'The datum structurally does not exist (e.g. a licence fee where there is no licensing regime). Counted separately from a gap.'],
];

const SOURCE_PRIORITY = [
    'Primary law · the statute or official gazette text itself.',
    'The regulator · the competent authority’s own fee schedules, licensing guidance and registers.',
    'Official datasets · OECD, UNESCO UIS, Eurostat, the ITU, the World Bank and equivalents.',
    'Reputable secondary analysis · established law-firm practice guides and recognised industry trackers.',
    'Press and news archives · to date events, never to source a legal or numeric value.',
];

function H({ children }: { children: React.ReactNode }) {
    return <h2 className="mt-12 text-sm uppercase tracking-widest text-primary">{children}</h2>;
}

/** Dot-colour confidence from how much of the universe is actually covered. */
function covConfidence(covered: number, total: number): Confidence {
    const f = total > 0 ? covered / total : 0;
    return f >= 0.75 ? 'high' : f >= 0.4 ? 'medium' : f >= 0.15 ? 'low' : 'gap';
}

export default function MethodologyPage() {
    const ledger = coverageLedger();
    return (
        <div className="h-full overflow-y-auto bg-background">
            <div className="mx-auto max-w-3xl px-6 py-14">
                <Link href="/jurisdiction" className="a-back" aria-label="Back to the jurisdiction tool">
                    <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                    <span>Jurisdiction tool</span>
                </Link>

                <header className="mt-8 border-b border-border pb-8">
                    <p className="text-xs uppercase tracking-widest text-accent">
                        Methodology · version 1.0
                    </p>
                    {/* The heading read "How the jurisdiction tool scores" while the page
                        had grown to carry the capability ladder, the launch site roster,
                        audience reach and the space agency record, and 1,297 citations
                        across the platform point here. It was introducing itself as the
                        help text for one tool while acting as the page the whole promise
                        rests on. */}
                    <h1 className="mt-3 font-serif text-4xl leading-tight">
                        How this platform knows what it publishes
                    </h1>
                    <p className="mt-4 text-base text-muted-foreground">
                        Honest data, transparent maths and your own judgment. This page is public,
                        and the scoring code and dataset are published alongside it, so any result
                        can be reproduced and any number challenged. The scale itself is the method.
                    </p>
                    <p className="mt-3 text-base text-muted-foreground">
                        It starts with the jurisdiction tool, because that is where the scoring
                        lives, and then covers the rules that govern every other figure on the
                        platform: how the{' '}
                        <span className="text-foreground">space capability ladder</span> is assigned,
                        how the <span className="text-foreground">launch site roster</span> is built
                        and what an empty one means, what an{' '}
                        <span className="text-foreground">audience reach percentage</span> is measured
                        on, how a country&rsquo;s{' '}
                        <span className="text-foreground">space agency record</span> is sourced, and{' '}
                        <span className="text-foreground">which kinds of source are admissible</span>{' '}
                        for which kind of claim.
                    </p>
                </header>

                <H>The principle · you own the weights</H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    The tool never decides what matters. It presents ten decision dimensions; you
                    assign each a weight from 0 to 10. A founder optimising for speed weights
                    differently from one optimising for cost or capital. A fixed editorial composite,
                    where the tool decides clarity is worth 30%, is the anti-pattern this project
                    exists to avoid. <span className="text-foreground">No country total is computed
                    until you have declared weights.</span> That is the red line.
                </p>

                <H>Traceability per cell</H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Every datum is a cell carrying a value (or a gap), its primary source with a
                    direct URL, the date the value is valid for, when it was last verified, a
                    confidence rating, and any caveat.
                </p>
                <div className="mt-5 space-y-2">
                    {CONFIDENCE.map(([k, v]) => (
                        <div key={k} className="border border-border bg-paper p-4">
                            <span className="text-sm font-medium text-foreground">{k}</span>
                            <p className="mt-1 text-sm text-muted-foreground">{v}</p>
                        </div>
                    ))}
                </div>
                <div className="mt-6 border-l-2 border-accent bg-muted p-5">
                    <h3 className="text-sm uppercase tracking-widest text-primary">
                        The anti-fabrication rule
                    </h3>
                    <p className="mt-2 text-sm text-muted-foreground">
                        A cell that cannot be verified is a gap. It is never filled with an invented
                        value to make the ranking work. A gap renders as an explicit unfilled cell
                        (“No verifiable datum · confirm with the local regulator”). A country with
                        too many gaps in a dimension you have prioritised is flagged, not silently
                        scored.
                    </p>
                </div>

                <H>Coverage, stated openly</H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    How many of the {ledger.total} dossier countries carry a real, sourced value for
                    each metric, as of {ledger.generatedAt}. The remainder are honest gaps, not zeros.
                </p>
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {Object.values(ledger.metrics).map((m) => (
                        <div key={m.label} className="border border-border bg-paper p-4">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm font-medium text-foreground">{m.label}</span>
                                <CoverageBadge
                                    covered={m.covered}
                                    total={m.total}
                                    /* The badge already renders "46 / 208". Passing
                                       "of 208" as the trailing label printed the
                                       denominator twice: "46 / 208 of 208". */
                                    label="countries"
                                    size="sm"
                                    confidence={covConfidence(m.covered, m.total)}
                                    tooltip={m.note}
                                />
                            </div>
                            {m.note && <p className="mt-1 text-xs text-muted-foreground">{m.note}</p>}
                        </div>
                    ))}
                </div>

                <H>Source priority</H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    When two reputable sources disagree on a cell, the dataset follows a fixed
                    priority, highest first. A higher tier overrides a lower one; a cell whose only
                    support is tier 4 or 5 cannot carry high confidence.
                </p>
                <ol className="mt-4 space-y-2">
                    {SOURCE_PRIORITY.map((t, i) => (
                        <li key={i} className="flex gap-3 text-sm text-muted-foreground">
                            <span className="font-serif text-accent">{i + 1}</span>
                            <span>{t}</span>
                        </li>
                    ))}
                </ol>

                <H>The ten dimensions</H>
                <div className="mt-5 space-y-3">
                    {DIMENSIONS.map(([n, title, body]) => (
                        <div key={n} className="flex gap-4">
                            <span className="font-serif text-xl text-accent">{n}</span>
                            <div>
                                <h3 className="text-base text-foreground">{title}</h3>
                                <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
                            </div>
                        </div>
                    ))}
                </div>
                <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                    Within each dimension a subset of subfields is scored; the rest are descriptive,
                    shown to you but not fed into the maths. A dimension’s score is the mean of its
                    available scored subfields, with equal sub-weight · sub-weighting would
                    reintroduce hidden editorial judgment. A gap subfield is excluded from the mean.
                </p>

                <H>Absolute anchor scales</H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Each scored numeric metric maps onto a fixed, published 0 to 100 scale · scored
                    against a real-world range, <span className="text-foreground">not</span> min-maxed
                    across the countries on screen. <span className="text-foreground">best</span>{' '}
                    scores 100, <span className="text-foreground">worst</span> scores 0, clamped. A
                    few metrics that span orders of magnitude (space VC, ecosystem composite,
                    graduates, headcount) use a log scale so a mid-sized ecosystem is not crushed to
                    near zero because one or two giants exist.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Relative min-max made a country’s score move when a peer was added or removed,
                    and sank a genuine extreme (the United States on fee size or VC volume) for being
                    the extreme rather than for being worse. An absolute anchor gives a stable,
                    defensible number.
                </p>
                <div className="mt-5 overflow-x-auto border border-border">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                                <th className="p-3 font-medium">Metric</th>
                                <th className="p-3 font-medium">Better</th>
                                <th className="p-3 font-medium">100</th>
                                <th className="p-3 font-medium">0</th>
                                <th className="p-3 font-medium">Scale</th>
                            </tr>
                        </thead>
                        <tbody>
                            {ANCHORS.map(([m, dir, best, worst, scale]) => (
                                <tr key={m} className="border-b border-border last:border-0">
                                    <td className="p-3 text-foreground">{m}</td>
                                    <td className="p-3 text-muted-foreground">{dir}</td>
                                    <td className="p-3 tabular-nums text-muted-foreground">{best}</td>
                                    <td className="p-3 tabular-nums text-muted-foreground">{worst}</td>
                                    <td className="p-3 text-muted-foreground">{scale}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                    Categorical metrics use an explicit value-to-score map (full foreign ownership:
                    yes 100 / restricted 50 / no 0; operator liability: limited 100 / unlimited 35).
                    Secondary-sanctions risk is shown as context but deliberately not scored · a
                    subjective rating is kept out of the maths.
                </p>

                <H>The country total</H>
                <div className="mt-4 border border-border bg-paper p-5">
                    <code className="text-sm text-foreground">
                        total(c) = Σ<sub>d</sub> ( w<sub>d</sub> × dimensionScore(c, d) ) / Σ<sub>d</sub> w<sub>d</sub>
                    </code>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Summed over the ten dimensions; a dimension you weight 0 drops out entirely.
                    Because the scales are absolute, a country’s score is independent of the set on
                    screen · adding or removing a comparator never changes another country’s number.
                    Under equal weights the United States scores ~71.6 (11th of 58); France, Portugal
                    and Finland lead on genuinely fast, cheap, open and treaty-complete regimes.
                </p>

                <H>Gap handling and hard filters</H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    You may set knockout rules (exclude any country without a comprehensive space
                    law); filtered countries are removed before scoring and listed separately with
                    the reason. If, for any dimension you weighted 7 or higher, more than 40% of its
                    scored subfields are gaps, the country is badged “insufficient data for your
                    profile” · it still appears with its partial data, but is held out of the ranked
                    shortlist rather than scored on thin evidence.
                </p>

                <H>Coverage and review tiers · named, honest</H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Each profile carries an honest tier. <span className="text-foreground">Reviewed</span>{' '}
                    means a named space-law reviewer has signed it (their name, role and date appear
                    in the tool). <span className="text-foreground">Researched · not yet
                    expert-reviewed</span> is the {JURISDICTION_COUNTS.researched}-country core: sourced, dated and
                    confidence-rated across all ten dimensions, but not yet signed by an external
                    expert. <span className="text-foreground">Skeleton</span> covers a further {JURISDICTION_COUNTS.skeleton}
                    {' '}economies on three officially-sourced pillars only · UN treaty status (UNOOSA),
                    OECD FDI openness and corporate tax · with every venture-specific dimension an
                    explicit gap; they are scored only on those pillars, always flagged provisional,
                    and never rank among the researched set. No profile is fabricated as “reviewed”
                    · inventing a reviewer’s name would breach the anti-fabrication rule. The
                    mechanism exists so that, when a real practitioner signs a flagship jurisdiction,
                    their name appears.
                </p>

                <H><span id="capability-ladder">The capability ladder · what the tier means</span></H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Every country dossier carries a capability tier, from Leading to No agency. It is
                    an <span className="text-foreground">ALL IN SPACE assessment</span>, not a rating
                    issued by any agency or institution, and until August 2026 the country pages cited
                    it to whichever body backed the agency record, which put this platform’s judgement
                    in someone else’s mouth. The rungs read:
                </p>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
                    <li><span className="text-foreground">Leading</span> · sustained independent
                        programme with its own launch capability and crewed or deep-space missions.</li>
                    <li><span className="text-foreground">Advanced</span> · substantial national
                        capability across several domains, with or without its own launcher.</li>
                    <li><span className="text-foreground">Emerging</span> · a national agency
                        operating satellites, without indigenous launch.</li>
                    <li><span className="text-foreground">Nascent</span> · early native capability
                        building, first satellites or first partnerships.</li>
                    <li><span className="text-foreground">User</span> · a consumer of space services
                        procured from others.</li>
                    <li><span className="text-foreground">No agency</span> · no national space agency
                        on record. Not the same as no institution: the dossier may still name an
                        observatory or a university group, and says which it is.</li>
                </ul>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Where the rung is a judgement rather than a rule, the dossier shows the evidence
                    beside it, so you can disagree with the label and still use the facts: whether the
                    country launches to orbit from its own territory, how many launch sites it holds,
                    and how many of its nationals have flown. Several countries sit high on
                    institutional weight and industrial contribution while holding none of the three,
                    and the page says so rather than letting the rung imply otherwise.
                </p>

                <H><span id="launch-roster">The launch site roster · how it is built</span></H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Thirty-three countries hold at least one launch site and seventy-seven sites are
                    on record. Which sites a country holds is an{' '}
                    <span className="text-foreground">ALL IN SPACE compilation</span>, assembled from
                    national space agencies, armed forces, civil aviation authorities and the
                    companies that operate the sites. Each site carries its own official source,
                    shown beside it, and that source is the thing to check. Until August 2026 the
                    roster on all 208 dossiers was credited instead to a single citation whose
                    publisher field listed a dozen agencies at once and whose link pointed at the
                    front page of a news site, which named nobody accountable and could be verified
                    by no one.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    An empty roster means{' '}
                    <span className="text-foreground">no site was identified</span>, which is a
                    statement about this platform’s search and not a finding published by any agency.
                    One hundred and seventy-five dossiers sit in that state, and the same news-site
                    link was previously offered as the source for their absence. Absence of evidence
                    is recorded here as absence of evidence. Where a country runs sounding rockets,
                    hosts another state’s facility, or has announced a spaceport that has not been
                    built, the summary says which of those it is rather than leaving the empty list
                    to speak for itself.
                </p>

                {/* Two sections because 206 citations
                    pointed at #media-reach and #space-agency and neither anchor
                    existed. A citation that promises the reader an explanation and
                    lands them on the jurisdiction scoring rules is worse than one
                    that promises nothing. */}
                <H><span id="media-reach">Audience reach · what the percentages mean</span></H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    A dossier shows a weekly reach percentage beside a public broadcaster and beside
                    each top newspaper. Until August 2026, four hundred and nineteen of those numbers
                    had no citation of their own: the section carried one general audience report and
                    every individual figure rode on it. Chile showed its public broadcaster at twelve
                    per cent, sourced to a report that states twenty-nine for that brand.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Every figure now carries a source of its own, and that source is allowed to say
                    the figure is disputed or that no measurement exists. It is not allowed to be
                    absent.{' '}
                    <span className="text-foreground">One hundred and forty-four figures were removed</span>{' '}
                    because no official or industry measurement of them could be found, and
                    twenty-nine more were withdrawn because the outlet they hung on is not the right
                    one for the field. A further seventy-two were withdrawn for a subtler reason: the
                    page showed one number and the source beside it stated another, the gaps ran one
                    way with the sourced figure almost always higher, and that is the signature of a
                    different measurement rather than a correction. Asking whether someone watched a
                    broadcaster at all last week is not asking which brands they used for news.
                    Publishing either number would assert something nobody measured.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Read the base, not just the number. Most surviving figures come from the Reuters
                    Institute Digital News Report, which surveys{' '}
                    <span className="text-foreground">online news consumers</span>, not the whole
                    adult population. Where internet penetration is sixty per cent those are very
                    different denominators, so each figure’s note states the base it was measured on.
                </p>

                <H><span id="space-agency">The national space agency record</span></H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Which body a country designates for space is recorded per dossier. Until August
                    2026, seventy-six of the two hundred and eight named{' '}
                    <span className="text-foreground">this platform’s own database file</span> as part
                    of the provenance for that record, and fifty-two of those linked to a Wikidata
                    query endpoint, which serves a query form rather than a page: a reader who
                    followed it reached no claim at all.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    The obvious repair was to promote the UNOOSA Worldwide Space Agencies directory,
                    which already sat on the same records. It does not say what that repair would have
                    claimed. The directory carries forty-five entries, forty-two of them national, so
                    it is silent on thirty-eight of the seventy-six, and where it speaks it is not
                    always about the same body: it lists the China Manned Space Agency where this
                    record names CNSA, the civil administration, and CDTI for Spain, the delegate that
                    preceded the Agencia Espacial Española. So UNOOSA is cited only where it
                    independently names the same body, and where it names a different one, the
                    citation says which. Where no source has been found, the citation says that too
                    and counts as an open gap rather than evidence.
                </p>

                {/* Six jurisdiction cells resting on Wikipedia were
                    withdrawn, and the platform simultaneously carries 7,371
                    satellites, 1,085 companies, 107 spaceports and 103 ground stations
                    imported from Wikidata and names it as the source. Either that is a
                    contradiction or there is a rule, and the rule was nowhere on the site. */}
                <H><span id="sources-admissible">Which sources are admissible, and for what</span></H>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    A source good enough for one kind of claim is not automatically good enough for
                    another, so the rule here is about the pairing rather than the publisher.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    <span className="text-foreground">For a number, a rate, a fee or a deadline</span>{' '}
                    the platform cites the instrument that sets it: the statute, the regulator&rsquo;s
                    fee schedule, the official gazette, the agency&rsquo;s own document, or a
                    statistical authority such as Eurostat, the UNESCO Institute for Statistics or
                    the OECD. A law firm&rsquo;s summary of a fee is not the fee, and an encyclopedia
                    entry about a tax rate is not the tax code. Six jurisdiction cells were withdrawn
                    in August 2026 for resting on Wikipedia, and each says so where it used to sit.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    <span className="text-foreground">For the identity and existence of a thing</span>{' '}
                    · that a satellite exists, who operates it, where a spaceport is · the platform
                    uses Wikidata for 7,371 satellites, 1,085 companies, 107 spaceports and 103
                    ground stations, and names it as the source on every one. That is a different
                    kind of claim: a structured, versioned, individually citable statement that a
                    reader can open, rather than prose. It is still not a primary source, so nothing
                    scored, ranked or presented as a measurement rests on it, and where a national
                    register or an operator&rsquo;s own filing exists that is what gets cited instead.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    The honest summary is that Wikidata tells this platform what to go and look for,
                    and something else has to tell it what the number is.
                </p>

                <div className="mt-12 border-l-2 border-accent bg-muted p-5">
                    <h3 className="text-sm uppercase tracking-widest text-primary">
                        The honest-competitor test
                    </h3>
                    <p className="mt-2 text-sm italic text-muted-foreground">
                        If a serious analyst · Novaspace, BryceTech, a space-law practice · reviewed
                        this, could they point to a concrete factual error, a mis-cited source, or a
                        country with invented data? If the answer is “probably yes, in cell X”, cell
                        X is not published · it is marked as a gap. The tool’s only asset is its
                        credibility.
                    </p>
                </div>

                <section className="mt-12 border border-border bg-paper p-5">
                    <h2 className="text-sm uppercase tracking-widest text-primary">
                        Decision support, not advice
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        This combines curated public data with maths you define. It does not replace
                        a space-law practitioner, a direct conversation with a regulator, or a real
                        anchor-customer agreement. What it does well: narrow ~50 countries to three
                        worth investigating in depth, with verifiable data and transparent maths.
                    </p>
                </section>

                <div className="mt-10 flex flex-wrap items-center gap-4">
                    <Link
                        href="/explore?tool=jurisdiction"
                        className="bg-primary px-6 py-3 text-sm uppercase tracking-widest text-primary-foreground hover:bg-navy-soft"
                    >
                        Open the tool
                    </Link>
                    <Link
                        href="/sources"
                        className="text-xs uppercase tracking-widest text-muted-foreground hover:text-primary"
                    >
                        Browse the source registry
                    </Link>
                </div>

                <footer className="mt-12 border-t border-border pt-6 text-xs text-muted-foreground">
                    <Link href="/country" className="hover:text-primary">Country dossiers</Link>
                    <span aria-hidden> · </span>
                    <Link href="/jurisdiction" className="hover:text-primary">Jurisdiction</Link>
                    <span aria-hidden> · </span>
                    <Link href="/sources" className="hover:text-primary">Sources</Link>
                    <span aria-hidden> · </span>
                    <Link href="/privacy" className="hover:text-primary">Privacy</Link>
                </footer>
            </div>
        </div>
    );
}
