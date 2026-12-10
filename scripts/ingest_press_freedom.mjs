#!/usr/bin/env node
/**
 * Press-freedom ingest.
 *
 * A data audit found that of the 208 per-country
 * `communication_environment.press_freedom_score` cells, only 99 carried a
 * real RSF decimal score; the other 109 were ESTIMATED ROUND INTEGERS
 * (40/45/50/55/60/65 and other whole numbers stamped during an old bulk
 * refresh). On inspection the 99 "decimal" cells were also stale (RSF 2023/2024
 * vintage) yet labelled `press_freedom_year: 2026`.
 *
 * This ingest replaces every estimate AND refreshes every stale decimal with
 * the REAL RSF World Press Freedom Index 2026 score, but ONLY for countries
 * that RSF 2026 actually covers (180 countries/territories). Countries RSF does
 * NOT cover keep their existing honest treatment untouched — no value invented.
 *
 * SOURCE (vetted, redistributable):
 *   RSF · World Press Freedom Index 2026 (published 2026-04-30, 0-100 scale,
 *   higher = better). The per-country score+rank are taken verbatim from RSF's
 *   official annual release file (2026.csv) as distributed in the journalistic
 *   data repository dw-data/world-press-freedom-2026 (csvs/rsf-files/2026.csv).
 *   RSF index data is published by Reporters Without Borders for public reuse
 *   with attribution. The parsed dataset is cached at scripts/data/rsf_2026.json
 *   (built from the verbatim CSV at scripts/data/rsf_2026_raw.csv).
 *   No `noai` / non-redistributable source is used.
 *
 * RSF 2026 methodology bands (post-2022 0-100 scale):
 *   good >=85 · satisfactory 70-85 · problematic 55-70 · difficult 40-55 ·
 *   very_serious <40.
 *
 * WRITES (idempotent — re-running reproduces byte-identical output):
 *   src/lib/database/audited_dump.json, for each RSF-covered country only:
 *     communication_environment.press_freedom_score : real RSF 2026 decimal
 *     communication_environment.press_freedom_tier  : recomputed from bands
 *     communication_environment.press_freedom_year  : 2026
 *     communication_environment.press_freedom_rank  : RSF 2026 global rank
 *     communication_environment.press_freedom_source: {label,url,dataDate,confidence}
 *   The existing free-text notes, internet-freedom fields, channel suitability
 *   and the broader `sources[]` array are left untouched.
 *
 * NEVER fabricates. A country absent from RSF 2026 is skipped entirely (its
 * prior cell — estimate or older decimal — is left exactly as it was).
 *
 * Run: node scripts/ingest_press_freedom.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DUMP = path.join(ROOT, 'src', 'lib', 'database', 'audited_dump.json');
const RSF = path.join(__dirname, 'data', 'rsf_2026.json');

const SOURCE_LABEL = 'RSF · World Press Freedom Index 2026';
const SOURCE_URL = 'https://rsf.org/en/index';
const DATA_DATE = '2026-04-30'; // RSF 2026 publication date

/** RSF post-2022 0-100 band → dump tier key. */
function tierFor(score) {
    if (score >= 85) return 'good';
    if (score >= 70) return 'satisfactory';
    if (score >= 55) return 'problematic';
    if (score >= 40) return 'difficult';
    return 'very_serious';
}

function main() {
    const rsf = JSON.parse(fs.readFileSync(RSF, 'utf8')).scores;
    const db = JSON.parse(fs.readFileSync(DUMP, 'utf8'));

    let filled = 0, fromEstimate = 0, fromStaleDecimal = 0, unchanged = 0;
    const skipped = [];

    for (const iso of Object.keys(db)) {
        const rec = rsf[iso];
        const ce = db[iso].communication_environment;
        if (!ce) continue;
        if (!rec) {
            // RSF does not cover this country — honest, leave existing value as-is.
            skipped.push(iso);
            continue;
        }
        const prev = ce.press_freedom_score;
        const wasEstimate = prev != null && Number.isInteger(prev);
        const score = rec.score;
        const tier = tierFor(score);

        if (prev === score &&
            ce.press_freedom_tier === tier &&
            ce.press_freedom_year === 2026 &&
            ce.press_freedom_rank === rec.rank &&
            ce.press_freedom_source &&
            ce.press_freedom_source.dataDate === DATA_DATE) {
            unchanged++;
            continue;
        }

        ce.press_freedom_score = score;
        ce.press_freedom_tier = tier;
        ce.press_freedom_year = 2026;
        ce.press_freedom_rank = rec.rank;
        ce.press_freedom_source = {
            label: SOURCE_LABEL,
            url: SOURCE_URL,
            dataDate: DATA_DATE,
            confidence: 'high', // single authoritative index; RSF is THE source
        };
        filled++;
        if (wasEstimate) fromEstimate++; else fromStaleDecimal++;
    }

    fs.writeFileSync(DUMP, JSON.stringify(db, null, 2) + '\n');

    console.log('Press-freedom ingest · RSF World Press Freedom Index 2026');
    console.log(`  cells written     : ${filled} (${fromEstimate} from estimated integers, ${fromStaleDecimal} refreshed stale decimals)`);
    console.log(`  already current   : ${unchanged}`);
    console.log(`  honest-skip (no RSF coverage): ${skipped.length} -> ${skipped.join(',')}`);
    console.log(`  RSF 2026 entries  : ${Object.keys(rsf).length}`);
}

main();
