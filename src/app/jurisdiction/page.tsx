import Link from 'next/link';
import type { Metadata } from 'next';
import { RESEARCHED_JURISDICTIONS, JURISDICTIONS } from '@/lib/jurisdiction';

/* Coverage counts derived from the dataset at build time (server component, so
 * no client bundle cost) · the marketing copy can never drift from the real
 * number of profiles. */
const RESEARCHED_N = RESEARCHED_JURISDICTIONS.length;
const SKELETON_N = JURISDICTIONS.length - RESEARCHED_N;

export const metadata: Metadata = {
    title: 'Space Jurisdiction Decision Tool',
    description:
        'A transparent comparator for where to incorporate and base a commercial satellite operator. You set the priorities, the tool ranks jurisdictions on verified data.',
    alternates: { canonical: '/jurisdiction' },
    /* Per route social card · see the note in sources/page.tsx. */
    openGraph: {
        title: 'Space Jurisdiction Decision Tool · ALL IN SPACE',
        description:
            'A transparent comparator for where to incorporate and base a commercial satellite operator, ranked on verified data.',
        url: '/jurisdiction',
        images: ['/og-default.png'],
    },
};

const STEPS = [
    {
        n: '01',
        title: 'You set the priorities',
        body: 'Ten decision dimensions, from licensing speed to tax to talent to governance. You give each a weight from 0 to 10. The tool never decides what matters to you.',
    },
    {
        n: '02',
        title: 'The tool does the maths',
        body: 'It scores each verified, dated, source backed metric against a fixed real world scale, then applies your weights. The arithmetic is public and reproducible, and a score never shifts when a country is added or removed.',
    },
    {
        n: '03',
        title: 'You get a structured shortlist',
        body: 'A ranking, a side by side comparator and every underlying datum with its source. It narrows the field to a few jurisdictions worth investigating properly.',
    },
];

const IS = [
    'A transparent comparator built on verified public data and maths you control.',
    'A way to narrow many jurisdictions to a shortlist of three to five.',
    'An honest record: where a datum cannot be verified, it is shown as a gap.',
];
const IS_NOT = [
    'An absolute ranking of the best country for space.',
    'Legal, tax or regulatory advice.',
    'A substitute for due diligence, counsel or a regulator relationship.',
];

export default function JurisdictionLanding() {
    return (
        <div className="h-full overflow-y-auto bg-background">
            <div className="mx-auto max-w-3xl px-6 py-14">
                {/* This page had no way back at all · only a wordmark that
                    happened to be a link to the site root, which reads as a
                    logo rather than as an exit. */}
                <Link href="/explore" className="a-back" aria-label="Back to the workspace">
                    <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                    <span>Back to the workspace</span>
                </Link>

                <header className="mt-8 border-b border-border pb-8">
                    <p className="text-xs uppercase tracking-widest text-accent">
                        Decision tool · Case A
                    </p>
                    <h1 className="mt-3 text-4xl leading-tight">
                        Where to incorporate and base a commercial satellite operator
                    </h1>
                    <p className="mt-4 text-base text-muted-foreground">
                        Honest data, transparent maths and your own judgment, combined into an
                        informed decision. The tool does not produce a verdict. It produces a
                        structured comparator and leaves the decision with you.
                    </p>
                </header>

                <section className="mt-10">
                    <h2 className="text-sm uppercase tracking-widest text-primary">
                        How it works
                    </h2>
                    <div className="mt-5 space-y-5">
                        {STEPS.map(s => (
                            <div key={s.n} className="flex gap-4">
                                <span className="font-serif text-2xl text-accent">{s.n}</span>
                                <div>
                                    <h3 className="text-lg">{s.title}</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="mt-10 grid gap-6 sm:grid-cols-2">
                    <div className="border border-border bg-paper p-5">
                        <h2 className="text-sm uppercase tracking-widest text-primary">
                            What it is
                        </h2>
                        <ul className="mt-3 space-y-2">
                            {IS.map(t => (
                                <li key={t} className="text-sm text-muted-foreground">
                                    <span className="text-accent">+ </span>{t}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="border border-border bg-paper p-5">
                        <h2 className="text-sm uppercase tracking-widest text-primary">
                            What it is not
                        </h2>
                        <ul className="mt-3 space-y-2">
                            {IS_NOT.map(t => (
                                <li key={t} className="text-sm text-muted-foreground">
                                    <span className="text-muted-foreground">· </span>{t}
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section className="mt-8 border-l-2 border-accent bg-muted p-5">
                    <h2 className="text-sm uppercase tracking-widest text-primary">
                        Pre audit data
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        This release runs on {RESEARCHED_N} fully researched countries, plus {SKELETON_N} skeleton-tier
                        economies covered on three officially-sourced pillars only (UN treaty
                        status, OECD FDI openness and corporate tax) and clearly marked as such.
                        Every value carries a primary source, a date and a confidence rating, and
                        every gap is shown openly. The dataset has not yet passed external expert
                        review, so it is sound for comparison and study but is not a final verdict.
                    </p>
                </section>

                <section className="mt-8 border border-border bg-paper p-5">
                    <h2 className="text-sm uppercase tracking-widest text-primary">
                        This is decision support, not advice
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        The tool combines curated public data with maths you define. It does not
                        replace a space law practitioner, a direct conversation with a regulator or
                        a real anchor customer agreement. What ultimately decides the right
                        jurisdiction, a specific grant, a regulator relationship or a government
                        contract, does not fit inside any automated tool.
                    </p>
                </section>

                <div className="mt-10 flex items-center gap-4">
                    <Link
                        href="/explore?tool=jurisdiction"
                        className="bg-primary px-6 py-3 text-sm uppercase tracking-widest text-primary-foreground hover:bg-navy-soft"
                    >
                        Open the workspace
                    </Link>
                    <span className="text-xs text-muted-foreground">
                        {RESEARCHED_N} researched + {SKELETON_N} skeleton · ten dimensions · every metric dated at source
                    </span>
                </div>

                <footer className="mt-12 border-t border-border pt-6 text-xs text-muted-foreground">
                    <Link href="/country" className="hover:text-primary">Country dossiers</Link>
                    <span aria-hidden> · </span>
                    <Link href="/sources" className="hover:text-primary">Sources</Link>
                    <span aria-hidden> · </span>
                    <Link href="/privacy" className="hover:text-primary">Privacy</Link>
                    <span aria-hidden> · </span>
                    <Link href="/terms" className="hover:text-primary">Terms</Link>
                </footer>
            </div>
        </div>
    );
}
