#!/usr/bin/env node
/**
 * Does the site still render?.
 *
 * This repository has twenty data-contract invariants and, before this
 * script, not one test of the code. The invariants are good at what they do:
 * they catch a fabricated figure, a citation that points nowhere, a
 * blank that does not say why it is blank. None of them would notice
 * that a page had stopped rendering.
 *
 * That gap was live all through 25 August, a day on which 245 published
 * figures were withdrawn and eleven commits changed the dossiers. The
 * only thing standing between those edits and a broken page was me
 * opening it by hand at the end.
 *
 * ── WHY NO BROWSER ───────────────────────────────────────────────────
 *
 * A real browser test is the right long-term answer and it is not a
 * quick one: Playwright is not a dependency here, it installs browsers,
 * and it makes CI several minutes slower. This does the cheap 80 per
 * cent. The 208 dossier pages are prerendered and the public routes are
 * server rendered, so fetching the HTML exercises the render path,
 * the data layer and the route handlers. What it cannot see is anything
 * that only happens after hydration, which is most of the workspace.
 * That limit is stated here rather than left for someone to discover.
 *
 * ── WHAT COUNTS AS A FAILURE ─────────────────────────────────────────
 *
 * A 200 is not a page. Yesterday a Portuguese government URL returned
 * HTTP 200 and a 2,346-byte empty JavaScript shell, and a NASA catalogue
 * URL returned 200 and served an unrelated marketing page. So each route
 * carries a marker string that must appear in the body, and a floor on
 * how much text the body holds.
 *
 * Run · node scripts/check_pages.mjs [--base http://localhost:3000]
 */
const BASE = (() => {
    const i = process.argv.indexOf('--base');
    return i > -1 ? process.argv[i + 1] : 'http://localhost:3000';
})();

/* route · why it is here · a string that must appear in the html ·
 * optional floor on rendered text, for routes that are a client shell
 *
 * /explore is the shell case and it proves the limitation above rather
 * than contradicting it: the server sends 167 characters of text and
 * the workspace paints itself after hydration. Holding it to the same
 * floor as a dossier would have made this check fail on a healthy page,
 * which is how a test gets switched off. It is checked for being served
 * at all; what it renders needs a browser. */
const ROUTES = [
    ['/explore', 'the workspace shell · client rendered, so only the shell is checked here', '<title>Explore · ALL IN SPACE</title>', 0],
    ['/country', 'the dossier index', 'href="/country/'],
    ['/country/USA', 'a large dossier', 'United States'],
    ['/country/VAT', 'a micro-state dossier', 'Holy See'],
    ['/country/CHL', 'a dossier whose reach figures were withdrawn', 'Chile'],
    ['/country/NZL', 'a dossier whose trust attribution was corrected', 'New Zealand'],
    ['/methodology', 'the page the whole promise rests on', 'sources-admissible'],
    ['/sources', 'the public source registry', 'Sources'],
    ['/jurisdiction', 'the jurisdiction tool', 'Jurisdiction'],
    ['/privacy', 'a legal page', 'Privacy'],
    ['/terms', 'a legal page', 'Terms'],
];

/* strings that mean the render fell over even when the status is 200 */
const BROKEN = [
    'Application error',
    'This page could not be found',
    'Internal Server Error',
    'TypeError:',
    'ReferenceError:',
];

let bad = 0;
console.log(`page render check · ${BASE}`);
for (const [route, why, marker, floor] of ROUTES) {
    const minText = floor === undefined ? 400 : floor;
    let status = null, html = '', err = null;
    try {
        const r = await fetch(BASE + route, { redirect: 'follow', signal: AbortSignal.timeout(45000) });
        status = r.status;
        html = await r.text();
    } catch (e) { err = String(e.message).slice(0, 80); }

    const broke = BROKEN.find(b => html.includes(b));
    const hasMarker = html.includes(marker);
    const bodyText = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const ok = status === 200 && !err && !broke && hasMarker && bodyText.length >= minText;

    if (!ok) bad++;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${String(status ?? '---').padEnd(4)} ${String(bodyText.length).padStart(6)} chars  ${route}`);
    if (!ok) {
        console.log(`         ${why}`);
        if (err) console.log(`         request failed · ${err}`);
        if (broke) console.log(`         body carries an error marker · "${broke}"`);
        if (status === 200 && !hasMarker) console.log(`         a 200 that is not the page · "${marker}" is not in the html`);
        if (bodyText.length < minText) console.log(`         body has ${bodyText.length} characters of text, floor is ${minText}`);
    }
}

console.log(`\n${ROUTES.length - bad}/${ROUTES.length} routes render`);
if (bad) { console.error(`\n::error::${bad} route(s) did not render.`); process.exit(1); }
