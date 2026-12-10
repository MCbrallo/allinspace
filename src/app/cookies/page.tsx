import Link from 'next/link';
import '../privacy/legal.css';

export const metadata = {
    title: 'Cookies',
    description: 'Every cookie and browser storage key ALL IN SPACE uses, and when each one is set.',
    alternates: { canonical: '/cookies' },
};

export default function CookiesPage() {
    return (
        <main className="lgl-page">
            <header className="lgl-hero">
                <Link href="/explore" className="a-back lgl-back" aria-label="Back to the workspace">
                    <span className="a-back-arrow" aria-hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg></span>
                    <span>Back to the workspace</span>
                </Link>
                <h1 className="lgl-title">Cookies</h1>
                <p className="lgl-lead">
                    ALL IN SPACE sets one family of analytics cookies, and only after you
                    accept the consent banner. This page lists every cookie and every browser
                    storage key the site uses.
                </p>
                <p className="lgl-updated">Last updated 12 June 2026</p>
            </header>

            <div className="lgl-operator">
                <p className="lgl-operator-inner">
                    Operator: ALL IN SPACE · Contact: michaelcebralclase@gmail.com · Spain
                </p>
            </div>

            <div className="lgl-body">
                <h2>Cookies</h2>
                <table className="lgl-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Set by</th>
                            <th>Purpose</th>
                            <th>Duration</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>_ga</td>
                            <td>Google Analytics</td>
                            <td>Tells returning visitors apart. Set only after you accept.</td>
                            <td>2 years</td>
                        </tr>
                        <tr>
                            <td>_ga_*</td>
                            <td>Google Analytics</td>
                            <td>Keeps session state for our property. Set only after you accept.</td>
                            <td>2 years</td>
                        </tr>
                    </tbody>
                </table>
                <p>
                    If you decline, no cookie is set at all. You can change your mind at any
                    time: open the settings gear in the workspace and use the Usage analytics
                    switch under Privacy. Turning it off stops the tracking and deletes the
                    analytics cookies already set, without you having to touch browser storage.
                </p>

                <h2>Browser storage</h2>
                <p>
                    These keys live in your browser&apos;s localStorage. They are not cookies,
                    they never leave your device and our servers never read them.
                </p>
                <table className="lgl-table">
                    <thead>
                        <tr>
                            <th>Key</th>
                            <th>Purpose</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>ais-consent</td>
                            <td>Your consent choice, granted or denied.</td>
                        </tr>
                        <tr>
                            <td>ws-prefs</td>
                            <td>Workspace display preferences · theme, rotation and panel layout.</td>
                        </tr>
                        <tr>
                            <td>fwF:*</td>
                            <td>Position and size of the floating windows you arrange in the workspace.</td>
                        </tr>
                        <tr>
                            <td>app-locale</td>
                            <td>The interface language you pick in settings.</td>
                        </tr>
                        <tr>
                            <td>t:*</td>
                            <td>A local cache of translated interface strings, kept only when you use a language other than English.</td>
                        </tr>
                    </tbody>
                </table>
                <p>
                    More detail on what we collect and why is on the{' '}
                    <Link href="/privacy">privacy page</Link>.
                </p>

                <p className="lgl-footnav">
                    <Link href="/privacy">Privacy</Link>
                    <span aria-hidden> · </span>
                    <Link href="/terms">Terms</Link>
                    <span aria-hidden> · </span>
                    <Link href="/sources">Sources</Link>
                </p>
            </div>
        </main>
    );
}
