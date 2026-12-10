/* Point dead citations at an archived capture of the document they cited.
 *
 * A citation that 404s breaks the platform's promise more quietly than a
 * missing one: the link is still there and still looks like provenance, and
 * the reader only finds out by clicking. The repair is not to hunt for a
 * different page that says something similar, because that silently swaps the
 * evidence under a figure that was taken from somewhere else. It is to point
 * at a capture of the document that was actually cited.
 *
 * Reads the capture list from scripts/find_archived_sources.mjs, which asked
 * the Wayback CDX API with controls at both ends. Only URLs it marked 'found'
 * are touched. 'blocked' means the archive could not be asked and is not a
 * finding, so those stay in the baseline untouched.
 *
 * Every replacement asserts it found its URL. The baseline shrinks by exactly
 * the number of URLs repointed, and never grows.
 *
 * Run · node scripts/repoint_dead_links.mjs [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const APPLY = process.argv.includes('--apply');
const ARCHIVE = path.join(ROOT, 'docs', 'archived-sources.json');
const BASELINE = path.join(ROOT, 'ci', 'dead-links.json');

const A = JSON.parse(fs.readFileSync(ARCHIVE, 'utf8'));
if (A.controls.mustFind !== 'found' || A.controls.mustNot === 'found') {
    console.error('The capture list was written by a run whose controls failed. Refusing to use it.');
    process.exit(1);
}

const TARGETS = [
    'src/lib/database/audited_dump.json',
    'src/lib/database/treaties.wikidata.json',
    'src/lib/database/featuredTreaties.ts',
    'src/lib/database/featuredLaunches.ts',
    'src/lib/sourceRegistry.ts',
    'src/lib/budgetData.ts',
    'src/lib/groundStations.ts',
];
for (const f of fs.readdirSync(path.join(ROOT, 'src/lib/jurisdiction/profiles')).sort()) {
    if (f.endsWith('.ts')) TARGETS.push(`src/lib/jurisdiction/profiles/${f}`);
}

const files = new Map();
for (const rel of TARGETS) {
    const p = path.join(ROOT, rel);
    if (fs.existsSync(p)) files.set(rel, fs.readFileSync(p, 'utf8'));
}

const recoverable = A.results.filter(r => r.state === 'found');
console.log(`${recoverable.length} dead URLs have a capture · ${APPLY ? 'APPLY' : 'DRY RUN, pass --apply'}\n`);

const done = [], missing = [];
for (const r of recoverable) {
    /* Newest capture. A citation should show the document as it last stood,
     * not its earliest draft. */
    const cap = r.captures[0];
    let hits = 0;
    for (const [rel, text] of files) {
        const n = text.split(r.url).length - 1;
        if (!n) continue;
        hits += n;
        files.set(rel, text.split(r.url).join(cap.url));
    }
    if (!hits) { missing.push(r.url); continue; }
    done.push({ url: r.url, archived: cap.url, year: cap.year, occurrences: hits });
}

console.log(`  ${String(done.length).padStart(4)}  repointed`);
console.log(`  ${String(missing.length).padStart(4)}  in the baseline but not found in any cited file`);
if (missing.length) for (const m of missing.slice(0, 8)) console.log(`        ${m.slice(0, 95)}`);

const totalOccurrences = done.reduce((a, d) => a + d.occurrences, 0);
console.log(`\n  ${totalOccurrences} citations rewritten across ${new Set(done.flatMap(d => d.url)).size} distinct URLs`);

if (!APPLY) { console.log('\nNothing written.'); process.exit(0); }

for (const [rel, text] of files) fs.writeFileSync(path.join(ROOT, rel), text);

/* The baseline may only shrink. Removing exactly the URLs that were
 * repointed, and asserting the arithmetic, so a bug here cannot quietly
 * retire a link that is still dead and still cited. */
const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
const repointed = new Set(done.map(d => d.url));
const before = base.urls.length;
base.urls = base.urls.filter(u => !repointed.has(u));
if (before - base.urls.length !== repointed.size) {
    console.error(`Baseline arithmetic does not add up: removed ${before - base.urls.length}, expected ${repointed.size}. Writing nothing to the baseline.`);
    process.exit(1);
}
base.generated = '2026-08-26';
fs.writeFileSync(BASELINE, JSON.stringify(base, null, 2) + '\n');

fs.writeFileSync(path.join(ROOT, 'docs', 'link-repairs.json'),
    JSON.stringify({ repairedAt: '2026-08-26', repointed: done, notCited: missing }, null, 1));

console.log(`\nbaseline ${before} → ${base.urls.length}`);
console.log('written · docs/link-repairs.json records every substitution');
