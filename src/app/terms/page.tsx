import Link from 'next/link';
import '../privacy/legal.css';

export const metadata = {
    title: 'Terms',
    description: 'Plain terms for using ALL IN SPACE · a free space intelligence tool provided as is.',
    alternates: { canonical: '/terms' },
};

export default function TermsPage() {
    return (
        <main className="lgl-page">
            <header className="lgl-hero">
                <Link href="/explore" className="a-back lgl-back" aria-label="Back to the workspace">
                    <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                    <span>Back to the workspace</span>
                </Link>
                <h1 className="lgl-title">Terms</h1>
                <p className="lgl-lead">
                    Plain terms for a free research tool. Using ALL IN SPACE means you accept
                    them.
                </p>
                <p className="lgl-updated">Last updated 12 June 2026</p>
            </header>

            <div className="lgl-operator">
                <p className="lgl-operator-inner">
                    Operator: ALL IN SPACE · Contact: michaelcebralclase@gmail.com · Spain
                </p>
            </div>

            <div className="lgl-body">
                <h2>The service</h2>
                <p>
                    ALL IN SPACE is provided as is and free of charge. We work to keep it
                    accurate and available, but we make no warranty of either and we may
                    change or discontinue features at any time.
                </p>

                <h2>Data and accuracy</h2>
                <p>
                    Figures come from public sources, each shown with its citation in the
                    interface and listed in the open registry at{' '}
                    <Link href="/sources">/sources</Link>. The data builds on, among others,
                    GCAT by Jonathan McDowell, Wikidata, SatNOGS, NASA GIBS, NOAA and
                    CelesTrak, each used under its own license. Those licenses, what we
                    changed in each dataset and what each one obliges us to do in return are
                    set out under Licences on the{' '}
                    <Link href="/sources">sources page</Link>. Ground station records derived
                    from SatNOGS are shared onward under CC BY-SA 4.0, the same license they
                    arrived under. Orbital positions are estimates that drift with the age of
                    the underlying data.
                    Nothing on this site is legal, financial or operational advice. Verify
                    against the primary source before relying on a figure.
                </p>

                <h2>Your account</h2>
                <p>
                    Accounts are optional and free. You are responsible for what you save in
                    your profile. We may suspend accounts that abuse the service. How account
                    data is handled is described on the{' '}
                    <Link href="/privacy">privacy page</Link>.
                </p>

                <h2>Contact</h2>
                <p>
                    Questions, corrections or takedown requests: michaelcebralclase@gmail.com.
                    We read everything.
                </p>

                <p className="lgl-footnav">
                    <Link href="/privacy">Privacy</Link>
                    <span aria-hidden> · </span>
                    <Link href="/cookies">Cookies</Link>
                    <span aria-hidden> · </span>
                    <Link href="/sources">Sources</Link>
                </p>
            </div>
        </main>
    );
}
