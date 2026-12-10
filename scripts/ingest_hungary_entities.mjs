#!/usr/bin/env node
/**
 * Hungary's space entity table.
 *
 * The input is a spreadsheet transcribed from the Hungarian Space
 * Kaleidoscope 2023/2024, a directory published by the Hungarian
 * Astronautical Society (MANT) with the Department of Space Activities of
 * the Ministry of Foreign Affairs and Trade. It lists 65 entities with
 * space-dedicated full-time equivalents, total staff, and space revenue
 * in forint.
 *
 * ── WHY THE HEADLINE NUMBER IS NOT 791 ───────────────────────────────
 *
 * The 65 entities sum to 791 space FTE, and that total is the sector,
 * not the industry. 24 of the 65 are universities and public research
 * institutes: the University of Debrecen space research group alone
 * carries 110 FTE, and the HUN-REN institutes another 68 between them.
 * 7 are non-profits and learned societies, and 1 is the meteorological
 * service.
 *
 * 33 are companies, and they hold 366 FTE.
 *
 * The Netherlands figure had the same problem: 6,034 correctly quoted
 * from a ministry report, of which 1,473 were the European Space Agency's own ESTEC staff and 1,233
 * their contractors. `talent.spaceIndustryHeadcount` means people
 * employed in the space industry, so it takes 366.
 *
 * ── WHAT THIS RECORDS ABOUT ITS OWN CONFIDENCE ───────────────────────
 *
 * 366 is not a number the publication states. The publication lists each
 * entity; the industry-only subtotal is arithmetic over a classification
 * this script makes, by reading the entity names. That is a judgement,
 * it is written down here so it can be disagreed with, and it caps the
 * cell at medium confidence rather than high.
 *
 * The direct PDF could not be retrieved from this machine: the URL the
 * publisher's announcement gives returns 404 and mant.hu answers 466 to
 * every request including a deliberately impossible one, which is a
 * block rather than evidence about the file. The citation therefore
 * points at the announcement page, which resolves and names the
 * publisher, the date and the publication.
 *
 * Run · node scripts/ingest_hungary_entities.mjs [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';

const APPLY = process.argv.includes('--apply');
const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const ROOT = path.join(HERE, '..');
const EVIDENCE = path.join(HERE, 'data', 'hungary_space_entities_2023.json');
const PROFILE = path.join(ROOT, 'src', 'lib', 'jurisdiction', 'profiles', 'groupI.ts');

const ev = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
const companies = ev.entities.filter(e => e.kind === 'company');
const fte = companies.reduce((s, e) => s + (e.fteSpace ?? 0), 0);
const sectorFte = ev.entities.reduce((s, e) => s + (e.fteSpace ?? 0), 0);

console.log(`entities ${ev.entities.length} · sector FTE ${sectorFte} · company FTE ${fte}`);
const byKind = {};
for (const e of ev.entities) byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
console.log('  ' + JSON.stringify(byKind));

if (fte !== 366 || ev.entities.length !== 65) {
    console.error(`Expected 65 entities summing to 366 company FTE, got ${ev.entities.length} and ${fte}. `
        + `The evidence file and this script disagree; writing nothing.`);
    process.exit(1);
}

const NOTE =
    `${fte} full-time equivalents across the ${companies.length} commercial companies in the directory. `
    + `The directory lists 65 entities totalling ${sectorFte} space FTE, but 24 of those are universities `
    + `and public research institutes, 7 are non-profits and learned societies and 1 is the meteorological `
    + `service; the University of Debrecen space research group alone accounts for 110 FTE and the HUN-REN `
    + `institutes for 68 more. This field means people employed in the space industry, so it takes the `
    + `company subtotal. Note on confidence: ${fte} is not a figure the publication states. It is a subtotal `
    + `over a classification of the 65 entity names made by this platform, recorded in `
    + `scripts/data/hungary_space_entities_2023.json so it can be checked and disagreed with, which is why `
    + `this cell is medium and not high. The direct PDF could not be retrieved on 2026-08-26: the URL the `
    + `announcement gives returns 404, and mant.hu answers 466 to every request including a deliberately `
    + `impossible one, which is a block on the client rather than evidence about the file.`;

const CELL = `cell(${fte}, 'medium', '2023', { label: 'Hungarian Space Kaleidoscope 2023/2024 · Hungarian Astronautical Society (MANT), with the Department of Space Activities, Ministry of Foreign Affairs and Trade', url: 'https://space.uni-nke.hu/hirek/2024/02/13/hungarian-space-kaleidoscope-20232024' }, ${JSON.stringify(NOTE)})`;

/* Replace Hungary's gap. The file holds five countries, so the edit is
 * anchored inside the Hungarian record rather than on the field name,
 * which appears in all five. */
let ts = fs.readFileSync(PROFILE, 'utf8');
const start = ts.indexOf(`iso3: 'HUN'`);
if (start < 0) { console.error('No Hungarian record in groupI.ts'); process.exit(1); }
const next = ts.indexOf(`iso3: '`, start + 10);
const end = next < 0 ? ts.length : next;
const block = ts.slice(start, end);

const re = /spaceIndustryHeadcount:\s*gap\((?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\s|\+)*\)/;
const m = block.match(re);
if (!m) { console.error('No spaceIndustryHeadcount gap found inside the Hungarian record.'); process.exit(1); }
console.log(`\nreplacing, inside the HUN record only:\n  ${m[0].slice(0, 110)}...`);

const nextBlock = block.replace(re, `spaceIndustryHeadcount: ${CELL}`);
ts = ts.slice(0, start) + nextBlock + ts.slice(end);

if (!APPLY) { console.log('\nDRY RUN · nothing written. Pass --apply.'); process.exit(0); }
fs.writeFileSync(PROFILE, ts);
console.log('\nWritten to groupI.ts');
