#!/usr/bin/env node
/**
 * Jurisdiction gap inventory.
 *
 * Enumerates every empty cell in the researched profiles, with the field's
 * type and unit, so a research pass produces values that actually fit the
 * contract instead of prose that has to be reshaped later.
 *
 * Run · node scripts/gap_inventory.mjs [--json out.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createJiti } from 'jiti';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const SRC = path.resolve(HERE, '..', 'src');
const jiti = createJiti(import.meta.url, { alias: { '@': SRC } });
const J = await jiti.import('../src/lib/jurisdiction/index.ts');
const F = await jiti.import('../src/lib/jurisdiction/fields.ts');
const { RESEARCHED_JURISDICTIONS, DIMENSIONS } = J;
const FIELDS = F.DIMENSION_FIELDS;

const rows = [];
let naCount = 0;
let condCount = 0;
for (const p of RESEARCHED_JURISDICTIONS) {
    for (const d of DIMENSIONS) {
        for (const f of (FIELDS[d.key] || [])) {
            const c = p[d.key]?.[f.key];
            /* A 'not-applicable' cell is a VERIFIED finding, not missing
             * research: the datum structurally does not exist, e.g. a licence
             * fee where there is no licensing regime. Counting those as gaps
             * inflated the backlog and would have sent researchers looking for
             * facts that cannot exist. Only a real gap counts. */
            const isGap = !c || c.confidence === 'gap';
            const isNA = c?.confidence === 'not-applicable';
            if (!isGap) { if (isNA) naCount++; continue; }

            /* Conditional fields. Two cells exist only under a precondition,
             * and counting their absence as a gap sent researchers after facts
             * that cannot exist. Measured before this was fixed: of 40
             * applicableFrameworks "gaps" 36 were countries that have their own
             * space law, and ALL 50 fixedMinimumEur "gaps" were countries whose
             * insurance regime is discretionary, formula-based or absent. */
            if (f.key === 'applicableFrameworks' && p.licensing?.hasNationalLaw?.value === true) { condCount++; continue; }
            if (f.key === 'fixedMinimumEur' && p.liability?.insuranceRegime?.value !== 'fixed-minimum') { condCount++; continue; }
            rows.push({
                iso3: p.iso3, name: p.name,
                dim: d.key, field: f.key,
                label: f.label ?? f.key,
                kind: f.kind ?? f.type ?? 'unknown',
                unit: f.unit ?? null,
                notApplicable: c?.confidence === 'not-applicable',
            });
        }
    }
}
/* --json · emit the rows a research pass needs, from THIS implementation
 * rather than a second one. A separate extractor written beside it read
 * `cell.status` where the real discriminator is `cell.confidence`, and
 * returned a confident zero. Two implementations of "what counts as a
 * gap" is one more than this project can keep in agreement, and the
 * conditional exclusions above are exactly the part a copy would drop. */
if (process.argv.includes('--json')) {
    const PAID = new Set(['capital.spaceVcRaised24mEur', 'talent.seniorEngineerCostEur']);
    const enriched = rows.map(r => ({ ...r, key: `${r.dim}.${r.field}`, paid: PAID.has(`${r.dim}.${r.field}`) }));
    const out = {
        generated: '2026-08-25',
        total: enriched.length,
        open: enriched.filter(r => !r.paid),
        paid: enriched.filter(r => r.paid),
    };
    const dest = new URL('./data/jurisdiction_gap_targets_2026-08-25.json', import.meta.url);
    fs.writeFileSync(dest, JSON.stringify(out, null, 1));
    console.log(`gap targets · ${out.total} total · ${out.open.length} researchable · ${out.paid.length} behind paid data`);
    const byC = {};
    for (const r of out.open) (byC[r.iso3] ??= []).push(r.key);
    console.log(`across ${Object.keys(byC).length} countries`);
    for (const [iso, list] of Object.entries(byC).sort((a, b) => b[1].length - a[1].length))
        console.log(`  ${iso} · ${String(list.length).padStart(2)} · ${list.join(', ').slice(0, 96)}`);
    process.exit(0);
}

const byField = {};
for (const r of rows) (byField[`${r.dim}.${r.field}`] ??= []).push(r.iso3);

console.log(`GAPS · ${rows.length} empty cells across ${RESEARCHED_JURISDICTIONS.length} researched profiles\n`);
console.log('field                                   missing  kind        unit');
for (const [k, isos] of Object.entries(byField).sort((a, b) => b[1].length - a[1].length)) {
    const one = rows.find(r => `${r.dim}.${r.field}` === k);
    console.log(`  ${k.padEnd(38)} ${String(isos.length).padStart(3)}   ${String(one.kind).padEnd(11)} ${one.unit ?? ''}`);
}

const out = process.argv.indexOf('--json');
if (out > -1) {
    fs.writeFileSync(process.argv[out + 1], JSON.stringify({ rows, byField }, null, 1));
    console.log(`\nwritten · ${process.argv[out + 1]}`);
}
