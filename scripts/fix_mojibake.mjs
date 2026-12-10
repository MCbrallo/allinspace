#!/usr/bin/env node
/**
 * Repair double encoded UTF-8 in text files.
 *
 * CAUSE. A UTF-8 file gets read with a single byte encoding (Latin-1, or
 * Windows-1252 on a Spanish Windows box), so every multi byte character is
 * decoded into two or three separate characters, and then written back out
 * as UTF-8. The middle dot separator used across this repo's source labels
 * becomes a two character sequence, e-acute becomes two characters, and so
 * on. Those labels render on the public /sources registry, so the corruption
 * is user visible. One instance of it was introduced by a
 * PowerShell `Get-Content ... | Set-Content -Encoding utf8` pipeline that had
 * no explicit read encoding.
 *
 * WHY THIS WORKS ON CODE POINTS, NOT ON LITERAL STRINGS. The first version of
 * this script carried a table of damaged-sequence literals. That was fragile:
 * the literals themselves are mojibake, so any tool that touches this file
 * can mangle the table, and the table can never be complete. This version
 * instead inverts the encoding mechanically:
 *
 *   1. map each character back to the byte it came from (identity below
 *      U+0100, plus the 27 Windows-1252 code points that occupy 0x80 to
 *      0x9F),
 *   2. walk the text looking for a byte run that is a well formed multi byte
 *      UTF-8 sequence,
 *   3. decode that run and substitute the real character.
 *
 * A run is only rewritten when it decodes to a sensible character, so ASCII
 * and already correct text are left untouched. Nothing is guessed.
 *
 * Run · node scripts/fix_mojibake.mjs <file> [...files]
 *       node scripts/fix_mojibake.mjs --check <file>   (report only, exit 1 if damaged)
 */

import fs from 'node:fs';

/* The Windows-1252 printable characters for bytes 0x80 to 0x9F, in order.
 * Bytes 0x81, 0x8D, 0x8F, 0x90 and 0x9D are undefined in cp1252 and are
 * represented here by null so they are never matched. */
const CP1252_HIGH = [
    0x20AC, null, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021,
    0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, null, 0x017D, null,
    null, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
    0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, null, 0x017E, 0x0178,
];

/** Character code point -> the single byte it would have been decoded from. */
const CHAR_TO_BYTE = new Map();
for (let b = 0; b < 0x100; b++) {
    if (b >= 0x80 && b <= 0x9F) {
        const cp = CP1252_HIGH[b - 0x80];
        if (cp != null) CHAR_TO_BYTE.set(cp, b);
        // Latin-1 also maps these bytes to themselves as C1 controls; accept both.
        CHAR_TO_BYTE.set(b, b);
    } else {
        CHAR_TO_BYTE.set(b, b);
    }
}

/** How many continuation bytes a UTF-8 lead byte announces, or 0. */
function seqLen(byte) {
    if (byte >= 0xC2 && byte <= 0xDF) return 2;
    if (byte >= 0xE0 && byte <= 0xEF) return 3;
    if (byte >= 0xF0 && byte <= 0xF4) return 4;
    return 0;
}

const decoder = new TextDecoder('utf-8', { fatal: true });

/**
 * Repair one string. Returns { out, repairs } where repairs is a map of
 * damaged sequence -> { to, count }.
 */
export function repair(text) {
    const chars = [...text];
    const out = [];
    const repairs = new Map();

    for (let i = 0; i < chars.length;) {
        const lead = CHAR_TO_BYTE.get(chars[i].codePointAt(0));
        const n = lead === undefined ? 0 : seqLen(lead);

        if (n === 0 || i + n > chars.length) { out.push(chars[i]); i++; continue; }

        const bytes = [lead];
        let ok = true;
        for (let k = 1; k < n; k++) {
            const b = CHAR_TO_BYTE.get(chars[i + k].codePointAt(0));
            if (b === undefined || b < 0x80 || b > 0xBF) { ok = false; break; }
            bytes.push(b);
        }
        if (!ok) { out.push(chars[i]); i++; continue; }

        let decoded;
        try { decoded = decoder.decode(new Uint8Array(bytes)); } catch { decoded = null; }
        if (decoded == null || decoded.length === 0) { out.push(chars[i]); i++; continue; }

        const from = chars.slice(i, i + n).join('');
        const rec = repairs.get(from) || { to: decoded, count: 0 };
        rec.count++;
        repairs.set(from, rec);
        out.push(decoded);
        i += n;
    }

    return { out: out.join(''), repairs };
}

const args = process.argv.slice(2);
const checkOnly = args[0] === '--check';
const files = checkOnly ? args.slice(1) : args;

if (files.length === 0) {
    console.error('usage: node scripts/fix_mojibake.mjs [--check] <file> [...files]');
    process.exit(2);
}

const cp = (s) => [...s].map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ');

let touched = 0;
for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const { out, repairs } = repair(text);

    if (repairs.size === 0) { console.log(`${file} · clean`); continue; }

    console.log(`${file}`);
    for (const [from, { to, count }] of [...repairs].sort((a, b) => b[1].count - a[1].count)) {
        console.log(`  ${String(count).padStart(4)} x  ${cp(from)}  ->  ${JSON.stringify(to)} (${cp(to)})`);
    }

    if (checkOnly) { process.exitCode = 1; continue; }
    fs.writeFileSync(file, out, 'utf8');
    touched++;
}

if (!checkOnly) console.log(`\n${touched} file(s) rewritten.`);
