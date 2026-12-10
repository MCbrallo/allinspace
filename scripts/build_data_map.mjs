#!/usr/bin/env node
/**
 * Build docs/DATA-MAP.md · one table of every dataset the site holds.
 *
 * The problem this solves: the data arrived over months, in five
 * directories and three shapes, each push adding a file. Someone opening
 * the repository could not answer "where does the literacy rate come
 * from" without grepping, and nothing told them which files are live and
 * which are leftovers.
 *
 * The map is GENERATED, never hand written, because a hand written map
 * is right on the day it is written and wrong a week later. Every column
 * is read out of the repository at build time:
 *
 *   · size and shape        from the file itself
 *   · how many records      by counting the top-level entries
 *   · where it came from    from the file's own _meta block when it has
 *                           one, otherwise left blank rather than guessed
 *   · what reads it         by searching src/ for the import
 *   · what writes it        by searching scripts/ for a write to its path
 *
 * A blank cell means the repository does not say. It is not filled in
 * from memory. That is the same rule the dossiers follow.
 *
 * Run · node scripts/build_data_map.mjs [--check]
 *   --check exits 1 if the committed map is out of date, for CI.
 */
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const ROOT = path.join(HERE, '..');
const OUT = path.join(ROOT, 'docs', 'DATA-MAP.md');
const CHECK = process.argv.includes('--check');

/* Where data lives, and what that directory is for. Adding a directory
 * here is the only manual step; everything inside it is discovered. */
const AREAS = [
    ['src/lib/database', 'Imported catalogues and the country dossiers. The dump is the single record for all 208 countries; the rest are third-party catalogues re-ingested on a schedule.'],
    ['src/lib/jurisdiction/profiles', 'Jurisdiction profiles, written by hand as TypeScript so every cell carries its own source, date and confidence in the type system.'],
    ['src/lib/ecosystem', 'Company records.'],
    ['src/lib/spaceProfiles', 'Per-country space programme detail, kept apart from the dossier because it is narrative rather than tabular.'],
    ['scripts/data', 'Evidence from research passes. Not read by the site. Kept so any figure can be traced back to the run that produced it.'],
];

const read = p => fs.readFileSync(p, 'utf8');
const kb = n => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} kB`;

/* every source file, once, for the "read by" and "written by" columns */
const srcFiles = [];
(function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(tsx?|mjs|js)$/.test(e.name)) srcFiles.push(p);
    }
})(path.join(ROOT, 'src'));
/* This generator is excluded from its own scan. The first run listed it
 * as a writer of temporal_dump.json, because a comment a few lines above
 * happens to name that file while the file also calls writeFileSync. A
 * tool that reads prose as evidence will read its own prose as evidence,
 * and the answer is to leave itself out rather than to stop writing
 * comments. */
const SELF = path.basename(new URL(import.meta.url).pathname);
const scriptFiles = fs.readdirSync(path.join(ROOT, 'scripts'))
    .filter(f => /\.(mjs|js)$/.test(f) && f !== SELF)
    .map(f => path.join(ROOT, 'scripts', f));

const srcText = srcFiles.map(f => [f, read(f)]);
const scriptText = scriptFiles.map(f => [f, read(f)]);

function recordCount(file, text) {
    if (/\.tsx?$/.test(file)) {
        /* a hand-written profile or record module · count exported entries */
        const iso = (text.match(/iso3:\s*["'][A-Z]{3}["']/g) ?? []).length;
        if (iso) return `${iso} countries`;
        const keys = (text.match(/^\s{4}["'a-z][\w'"-]*:\s*\{/gm) ?? []).length;
        return keys ? `${keys} entries` : '';
    }
    try {
        const j = JSON.parse(text);
        if (Array.isArray(j)) return `${j.length} rows`;
        const keys = Object.keys(j).filter(k => !/^_/.test(k));
        /* A country-keyed object is the commonest shape here and the
         * generic "find the first big array" rule reported temporal_dump
         * as "12 AFE", having picked a country code for a column name.
         * Recognise the shape instead of guessing at it. */
        /* "countries" was the first label here and it was wrong. 261 of
         * temporal_dump's keys are three letters, and 59 of them are World
         * Bank aggregates and territories: WLD for the world, EMU for the
         * euro area, OED for the OECD, ABW for Aruba. A three-letter key is
         * a three-letter key, so that is what this says. */
        const isoish = keys.filter(k => /^[A-Z]{3}$/.test(k)).length;
        if (isoish > keys.length * 0.8 && isoish > 5) return `${isoish} three-letter keys`;
        const named = Object.entries(j).find(([k, v]) => Array.isArray(v) && v.length > 5 && !/^[A-Z]{3}$/.test(k));
        if (named) return `${named[1].length} ${named[0]}`;
        return keys.length ? `${keys.length} entries` : '';
    } catch { return ''; }
}

function provenance(text, file) {
    if (!/\.json$/.test(file)) return '';
    try {
        const j = JSON.parse(text);
        const m = j._meta ?? j.meta;
        if (!m) return '';
        const src = m.source ?? m.url ?? m.what ?? '';
        const when = m.fetchedAt ?? m.generated ?? m.published ?? m.dataDate ?? '';
        return [String(src).slice(0, 70), when ? String(when).slice(0, 10) : ''].filter(Boolean).join(' · ');
    } catch { return ''; }
}

const rel = p => p.replace(ROOT, '').replace(/\\/g, '/').replace(/^\//, '');

const rows = [];
for (const [dir, blurb] of AREAS) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    const files = fs.readdirSync(abs).filter(f => /\.(json|ts|csv)$/.test(f));
    for (const f of files) {
        const p = path.join(abs, f);
        const size = fs.statSync(p).size;
        const text = size < 40 * 1024 * 1024 ? read(p) : '';
        const stem = f.replace(/\.(json|ts|csv)$/, '');
        const needle = new RegExp(stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        const readers = srcText.filter(([, t]) => needle.test(t)).map(([x]) => rel(x));
        const writers = scriptText.filter(([, t]) => needle.test(t) && /writeFileSync|createWriteStream/.test(t)).map(([x]) => path.basename(x));
        rows.push({
            area: dir, blurb, file: f, path: rel(p),
            size, shape: path.extname(f).slice(1),
            records: text ? recordCount(f, text) : '',
            from: text ? provenance(text, f) : '',
            readers, writers,
        });
    }
}

/* ── render ───────────────────────────────────────────────── */
const L = [];
L.push('# Where every dataset lives');
L.push('');
L.push('Generated by `scripts/build_data_map.mjs`. Do not edit by hand: run');
L.push('the script. CI fails if this file and the repository disagree.');
L.push('');
L.push('A blank cell means the repository does not record that fact. It is');
L.push('left blank rather than guessed, which is the same rule the country');
L.push('dossiers follow.');
L.push('');
L.push(`Counted on generation: **${rows.length} data files**, `
    + `**${kb(rows.reduce((s, r) => s + r.size, 0))}** in total.`);
L.push('');
{
    /* The provenance column is mostly empty and that is the finding, not
     * a defect in the generator: only files carrying their own `_meta`
     * block can say where they came from. Stating the ratio here stops
     * the blank cells reading as an oversight. */
    const withMeta = rows.filter(r => r.from).length;
    const jsonRows = rows.filter(r => r.shape === 'json').length;
    L.push(`Of the ${jsonRows} JSON files, **${withMeta} record where they came from** `
        + `in a \`_meta\` block inside the file. The rest leave the "comes from" column `
        + `blank because the repository genuinely does not say, and a re-ingest cannot be `
        + `checked against a source it never wrote down. That is the clearest thing this `
        + `table shows and it is worth fixing at the next ingest of each one.`);
    L.push('');
}

for (const [dir, blurb] of AREAS) {
    const mine = rows.filter(r => r.area === dir);
    if (!mine.length) continue;
    L.push(`## \`${dir}\``);
    L.push('');
    L.push(blurb);
    L.push('');
    L.push(`${mine.length} files · ${kb(mine.reduce((s, r) => s + r.size, 0))}`);
    L.push('');
    L.push('| File | Size | Holds | Comes from | Read by | Written by |');
    L.push('|---|---:|---|---|---|---|');
    for (const r of mine.sort((a, b) => b.size - a.size)) {
        const readers = r.readers.length
            ? (r.readers.length > 3 ? `${r.readers.length} files` : r.readers.map(x => `\`${x.replace('src/', '')}\``).join('<br>'))
            : '**nothing**';
        const writers = r.writers.length
            ? (r.writers.length > 2 ? `${r.writers.length} scripts` : r.writers.map(x => `\`${x}\``).join('<br>'))
            : '';
        L.push(`| \`${r.file}\` | ${kb(r.size)} | ${r.records} | ${r.from} | ${readers} | ${writers} |`);
    }
    L.push('');
}

/* orphans deserve their own callout: a file nothing reads is either
 * dead weight or a missing wire, and both are worth seeing. */
const orphans = rows.filter(r => !r.readers.length && r.area !== 'scripts/data');
L.push('## Files nothing reads');
L.push('');
if (!orphans.length) {
    L.push('None. Every dataset outside `scripts/data` is imported by the site.');
} else {
    L.push('Each of these is either dead weight or a wire that was never');
    L.push('connected. Both are worth knowing about.');
    L.push('');
    for (const o of orphans) L.push(`- \`${o.path}\` · ${kb(o.size)}`);
}
L.push('');

const body = L.join('\n');

if (CHECK) {
    const current = fs.existsSync(OUT) ? read(OUT) : '';
    if (current.trim() !== body.trim()) {
        console.error('::error::docs/DATA-MAP.md is out of date · run node scripts/build_data_map.mjs');
        process.exit(1);
    }
    console.log('data map is current');
    process.exit(0);
}

fs.writeFileSync(OUT, body);
console.log(`wrote docs/DATA-MAP.md · ${rows.length} files across ${AREAS.length} areas`);
console.log(`  files nothing reads · ${orphans.length}`);
