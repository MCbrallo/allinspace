#!/usr/bin/env node
/**
 * Repo wide scan for double encoded UTF-8.
 *
 * Reports every text file containing a sequence that looks like a UTF-8 byte
 * run that was decoded as a single byte encoding and re-encoded. Intended to
 * be cheap enough to run before a commit, so this class of corruption cannot
 * reach production again.
 *
 * Run · node scripts/scan_mojibake.mjs
 * Exits non zero when anything is found, so it can gate CI.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const ROOTS = ['src', 'scripts', 'docs', 'public', 'ci'];
const EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.css', '.md', '.svg', '.html', '.txt']);
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', '_staging']);

/* A mis-decoded UTF-8 lead byte followed by what should have been a
 * continuation byte, in both the Latin-1 and the Windows-1252 renderings. */
const CP1252 = 'ŒœŠšŽžƒˆ˜–—‘’‚“”„†‡•…‰‹›€™';
const PATTERN = new RegExp(`[ÂÃ][-¿${CP1252}]|â[-¿${CP1252}]`, 'g');

const hits = [];

function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            if (SKIP_DIRS.has(entry.name)) continue;
            walk(path.join(dir, entry.name));
            continue;
        }
        if (!EXT.has(path.extname(entry.name))) continue;
        const file = path.join(dir, entry.name);
        let text;
        try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
        const found = text.match(PATTERN);
        if (!found) continue;
        const uniq = [...new Set(found)];
        hits.push({ file: path.relative(ROOT, file), count: found.length, sequences: uniq.slice(0, 6) });
    }
}

for (const r of ROOTS) {
    const dir = path.join(ROOT, r);
    if (fs.existsSync(dir)) walk(dir);
}

if (hits.length === 0) {
    console.log('mojibake scan · clean across ' + ROOTS.join(', '));
    process.exit(0);
}

console.error(`mojibake scan · ${hits.length} file(s) with double encoded text:`);
for (const h of hits.sort((a, b) => b.count - a.count)) {
    console.error(`  ${String(h.count).padStart(5)}  ${h.file}`);
}
console.error('\nRepair with · node scripts/fix_mojibake.mjs <file>');
process.exit(1);
