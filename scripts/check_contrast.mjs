#!/usr/bin/env node
/**
 * Contrast gate for the ink tiers.
 *
 * The question, stated so it can be checked: does every ink tier clear
 * WCAG AA for body text, 4.5:1, against every ground it is actually drawn
 * on?
 *
 * That last clause is the whole point. An earlier contrast fix
 * darkened --ink-faint to #757185 and recorded that it passes. It does,
 * on white. Most of the text using it sits on --bg #F1F0F6, where it
 * measured 4.16:1 and failed. A contrast check that picks the convenient
 * ground passes itself and ships the defect.
 *
 * Grounds are therefore listed per palette, and every pair is checked.
 *
 * Run · node scripts/check_contrast.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const CSS = fs.readFileSync(path.join(HERE, '..', 'src', 'app', 'explore', 'explore.css'), 'utf8');

const hex = h => { const s = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255); };
const lin = c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const lum = h => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** A token's value inside a named selector's block.
 *
 * This used to read the Nth occurrence in the whole file, which meant the
 * gate depended on the ORDER of rules in a fourteen thousand line
 * stylesheet: `token('ink-faint', 1)` meant "the second one, which I
 * happen to know is the programme overlay". Deleting an unrelated block
 * above it silently repointed the gate at the dark theme, and it reported
 * six failures that did not exist. A check that can be broken by moving
 * code is not checking what it claims to. */
function tokenIn(selector, name) {
    const at = CSS.indexOf(selector);
    if (at === -1) return null;
    const open = CSS.indexOf('{', at);
    const close = CSS.indexOf('}', open);
    if (open === -1 || close === -1) return null;
    const block = CSS.slice(open, close);
    const m = new RegExp('--' + name + '\\s*:\\s*(#[0-9A-Fa-f]{6})').exec(block);
    return m ? m[1] : null;
}

/* Each palette, with every ground its text is drawn on. */
/* `.pd-overlay` was the second palette here. It was the programme
   dossier's own light scope, and neither it nor the other 38 classes of
   that family had been rendered by anything for a long time; the whole
   block went. The workspace's own two scopes replace it,
   read by name rather than by position. */
const PALETTES = [
    {
        name: 'workspace light',
        inks: { 'ink-faint': tokenIn('.ws {', 'ink-faint'), 'ink-dim': tokenIn('.ws {', 'ink-dim') },
        grounds: { '--bg': tokenIn('.ws {', 'bg'), 'white card': '#FFFFFF' },
    },
    {
        name: 'workspace dark',
        inks: {
            'ink-faint': tokenIn("html[data-theme='dark'] .ws {", 'ink-faint'),
            'ink-dim': tokenIn("html[data-theme='dark'] .ws {", 'ink-dim'),
        },
        grounds: {
            '--panel': tokenIn("html[data-theme='dark'] .ws {", 'panel'),
            '--bg': tokenIn("html[data-theme='dark'] .ws {", 'bg'),
        },
    },
];

const MIN = 4.5;
let failed = 0, checked = 0;
console.log('contrast gate · body text needs ' + MIN + ':1 on every ground it is drawn on\n');

for (const p of PALETTES) {
    console.log(p.name);
    for (const [inkName, ink] of Object.entries(p.inks)) {
        if (!ink) { console.log(`  ${inkName} · token not found, skipped`); continue; }
        for (const [groundName, ground] of Object.entries(p.grounds)) {
            if (!ground) continue;
            checked++;
            const r = ratio(ink, ground);
            const ok = r >= MIN;
            if (!ok) failed++;
            console.log(`  ${r.toFixed(2).padStart(5)}:1  ${ok ? 'pass' : 'FAIL'}  ${inkName} ${ink} on ${groundName} ${ground}`);
        }
    }
    console.log('');
}

console.log(`${checked} pairs checked · ${failed} failing`);
if (failed) { console.error('\nContrast gate failed.'); process.exit(1); }
console.log('Contrast gate holds.');
