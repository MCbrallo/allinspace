import Link from 'next/link';
import './legal.css';

export const metadata = {
    title: 'Privacy',
    description: 'What ALL IN SPACE collects, why, and the rights you have over it under the GDPR.',
    alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
    return (
        <main className="lgl-page">
            <header className="lgl-hero">
                <Link href="/explore" className="a-back lgl-back" aria-label="Back to the workspace">
                    <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                    <span>Back to the workspace</span>
                </Link>
                <h1 className="lgl-title">Privacy</h1>
                <p className="lgl-lead">
                    What we collect, why, and the rights you have over it. The short version:
                    one analytics cookie after you accept, account data only if you sign in,
                    and nothing sold or shared for advertising.
                </p>
                <p className="lgl-updated">Last updated 12 June 2026</p>
            </header>

            <div className="lgl-operator">
                <p className="lgl-operator-inner">
                    Operator: ALL IN SPACE · Contact: michaelcebralclase@gmail.com · Spain
                </p>
            </div>

            <div className="lgl-body">
                <h2>What we collect</h2>
                <ul>
                    <li>
                        <strong>Usage statistics.</strong> One analytics cookie via Google
                        Analytics, set only after you accept the consent banner. It tells us
                        which tools get used and which pages get visited. No ads. No tracking
                        across other sites.
                    </li>
                    <li>
                        <strong>Account data.</strong> If you sign in with Google we store your
                        email, your display name and the optional profile you choose to save.
                        This lives in Firebase and Firestore, services run by Google.
                    </li>
                    <li>
                        <strong>Your location.</strong> If you use the sky census, your location
                        stays in your browser. We never receive it and never store it.
                    </li>
                </ul>

                <h2>Why and on what legal basis</h2>
                <p>
                    Analytics runs on your consent (article 6.1.a GDPR). You can decline and
                    the whole site works the same. Account data is processed because you ask
                    us to keep a profile for you (article 6.1.b GDPR). We do not profile you
                    and we do not make automated decisions about you.
                </p>

                <h2>How long we keep it</h2>
                <p>
                    Analytics data is retained in Google Analytics for 14 months and then
                    deleted. Account data is kept while your account exists and removed when
                    you delete it or ask us to.
                </p>

                <h2>Your rights</h2>
                <p>
                    Under the GDPR you can ask for access, rectification, erasure and
                    portability of your data at any time. Write to
                    michaelcebralclase@gmail.com and we will answer within a month. If you
                    are not satisfied you can complain to the AEPD, the Spanish data
                    protection authority, at <a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">aepd.es</a>.
                </p>

                <h2>Third parties</h2>
                <p>
                    Google Analytics provides usage statistics, only after consent. Firebase
                    and Firestore store accounts. Vercel hosts the site and keeps standard
                    server logs. Google Gemini turns a question you type into the Ask panel
                    into a written answer: the question text is sent to Google for that
                    purpose, the model is given only data this platform already holds, and
                    the feature is available to signed in users. If you would rather not
                    send anything to Google, do not use Ask. We do not sell your data and we
                    do not share it with anyone beyond the services named here. See the{' '}
                    <Link href="/cookies">cookies page</Link> for the exact cookies and
                    storage keys.
                </p>

                <p className="lgl-footnav">
                    <Link href="/terms">Terms</Link>
                    <span aria-hidden> · </span>
                    <Link href="/cookies">Cookies</Link>
                    <span aria-hidden> · </span>
                    <Link href="/sources">Sources</Link>
                </p>
            </div>
        </main>
    );
}
