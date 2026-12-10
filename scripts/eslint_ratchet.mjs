#!/usr/bin/env node
/**
 * Eslint ratchet.
 *
 * The repo carries a known stock of eslint errors. Fixing them all at
 * at once is not the plan, the count goes down over time; letting
 * them GROW is what CI must prevent. This script runs eslint, counts
 * errors (warnings are ignored), and compares against the committed
 * baseline in `ci/eslint-baseline.json` ({"maxErrors": N}).
 *
 *   count > baseline  → exit 1 (new errors introduced · fix them)
 *   count = baseline  → exit 0
 *   count < baseline  → exit 0, with a reminder to lower the baseline
 *
 * No dependencies · node 20+. Run: `node scripts/eslint_ratchet.mjs`.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baselinePath = join(root, 'ci', 'eslint-baseline.json');
const reportPath = join(tmpdir(), `eslint-ratchet-${process.pid}.json`);

// strip a UTF-8 BOM if present · Windows editors love adding one
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8').replace(/^﻿/, ''));
const maxErrors = baseline.maxErrors;
if (!Number.isInteger(maxErrors) || maxErrors < 0) {
    console.error(`eslint ratchet · ci/eslint-baseline.json must contain {"maxErrors": <integer>}, got: ${JSON.stringify(baseline)}`);
    process.exit(2);
}

/* --output-file keeps the (large) JSON report off stdout. Eslint exits
 * 1 when any error exists · that is the expected steady state here, so
 * only exit codes >1 (config crash, parse failure) are fatal. */
const res = spawnSync(
    'npx',
    ['eslint', '.', '--format', 'json', '--output-file', reportPath],
    { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' },
);
if (res.error) {
    console.error(`eslint ratchet · failed to spawn eslint: ${res.error.message}`);
    process.exit(2);
}
if (res.status !== 0 && res.status !== 1) {
    console.error(`eslint ratchet · eslint crashed with exit code ${res.status}`);
    process.exit(res.status ?? 2);
}

let errors = 0;
let warnings = 0;
try {
    const report = JSON.parse(readFileSync(reportPath, 'utf8'));
    for (const file of report) {
        errors += file.errorCount;
        warnings += file.warningCount;
    }
} finally {
    rmSync(reportPath, { force: true });
}

console.log(`eslint ratchet · ${errors} error(s), ${warnings} warning(s) · baseline allows ${maxErrors} error(s)`);

if (errors > maxErrors) {
    console.error(`\n✗ Error count rose from ${maxErrors} to ${errors} (+${errors - maxErrors}).`);
    console.error('  Fix the new errors · the baseline only ever moves down.');
    process.exit(1);
}
if (errors < maxErrors) {
    console.log(`\n✓ Below baseline by ${maxErrors - errors}. Lock in the gain: set "maxErrors": ${errors} in ci/eslint-baseline.json.`);
} else {
    console.log('\n✓ At baseline · no new errors.');
}
process.exit(0);
