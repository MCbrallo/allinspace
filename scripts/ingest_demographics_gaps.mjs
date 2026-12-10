#!/usr/bin/env node
/**
 * Demographics-gap ingest · GDP per capita, literacy,
 * #7 (median age), filled "muy seguro".
 *
 * A data audit listed per-country holes in three demographic
 * metrics of audited_dump.json. This ingest fills ONLY the cells for which an
 * official, reusable, verifiable source carries the value VERBATIM, with the
 * correct metric semantics. Every other gap country is left honest-empty —
 * nothing is converted, interpolated or estimated.
 *
 * Field-semantics discipline (the integrity rule):
 *   `gdp_per_capita` in audited_dump.json is NOMINAL GDP per capita in CURRENT
 *   US dollars (World-Bank style; e.g. USA 84534.04). CIA World Factbook real
 *   GDP per capita is PPP in 2015 dollars — a DIFFERENT metric — so Factbook
 *   GDP figures are deliberately NOT written into this field (that would create
 *   the apples-to-oranges defect the audit warns against). GDP fills therefore
 *   come only from World Bank (current US$) and IMF WEO (current US$).
 *   `literacy_pct` = adult literacy, total population aged 15+.
 *   median age = median age of the total population (years).
 *
 * SOURCES (all official / public-domain, see scripts/data/demographics_gaps.json
 * for the per-value citation):
 *   · World Bank Open Data — GDP per capita (current US$), NY.GDP.PCAP.CD.
 *   · IMF World Economic Outlook (current US$) — for Taiwan (not a WB reporter),
 *     as cited by the official ROC (Taiwan) Government Portal (two-source).
 *   · CIA World Factbook (US-federal public domain, factbook.json snapshot) —
 *     literacy (HTI, TKM) and median age (ESH).
 *   · DSEC Macau 2016 Population By-Census (official census) — Macau literacy.
 *
 * Provenance carried per cell:
 *   For GDP (top-level scalar `gdp_per_capita`, historically unsourced) a
 *   parallel sourced Cell is written to `gdp_per_capita_source`
 *   {label,url,dataDate,confidence}, so the new value is fully traceable while
 *   the field keeps its existing scalar shape for consumers.
 *   For literacy and median age the value goes into the existing field shape
 *   (demographics.literacy_pct / population.median_age / demographics.median_age_float)
 *   and a sourced Cell is written alongside (demographics.literacy_source /
 *   demographics.median_age_source).
 *
 * NEVER fabricates. Honest-empty countries (see demographics_gaps.json
 * "honest_empty") are intentionally NOT written.
 *
 * WRITES (idempotent): src/lib/database/audited_dump.json.
 * Run: node scripts/ingest_demographics_gaps.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DUMP = path.join(ROOT, 'src', 'lib', 'database', 'audited_dump.json');
const GAPS = path.join(__dirname, 'data', 'demographics_gaps.json');

function cell(src, dataDate, confidence) {
    return { label: src.label, url: src.url, dataDate, confidence };
}

function main() {
    const gaps = JSON.parse(fs.readFileSync(GAPS, 'utf8'));
    const db = JSON.parse(fs.readFileSync(DUMP, 'utf8'));

    const counts = { gdp: 0, literacy: 0, median_age: 0 };
    const log = [];

    // ── GDP per capita (nominal, current US$) ──────────────────────────
    for (const [iso, v] of Object.entries(gaps.gdp_per_capita)) {
        const rec = db[iso];
        if (!rec) { log.push(`skip GDP ${iso}: not in dump`); continue; }
        rec.gdp_per_capita = v.value;
        rec.gdp_per_capita_source = cell(v.source, v.dataDate, v.confidence);
        counts.gdp++;
        log.push(`GDP ${iso} = ${v.value} (${v.confidence}, ${v.dataDate})`);
    }

    // ── Literacy (% adult, 15+) ────────────────────────────────────────
    for (const [iso, v] of Object.entries(gaps.literacy_pct)) {
        const rec = db[iso];
        if (!rec) { log.push(`skip literacy ${iso}: not in dump`); continue; }
        rec.demographics = rec.demographics || {};
        rec.demographics.literacy_pct = v.value;
        rec.demographics.literacy_source = cell(v.source, v.dataDate, v.confidence);
        counts.literacy++;
        log.push(`literacy ${iso} = ${v.value} (${v.confidence}, ${v.dataDate})`);
    }

    // ── Median age (years, total population) ───────────────────────────
    for (const [iso, v] of Object.entries(gaps.median_age)) {
        const rec = db[iso];
        if (!rec) { log.push(`skip median_age ${iso}: not in dump`); continue; }
        rec.population = rec.population || {};
        rec.demographics = rec.demographics || {};
        rec.population.median_age = v.value;
        rec.demographics.median_age_float = v.value;
        rec.demographics.median_age_source = cell(v.source, v.dataDate, v.confidence);
        counts.median_age++;
        log.push(`median_age ${iso} = ${v.value} (${v.confidence}, ${v.dataDate})`);
    }

    fs.writeFileSync(DUMP, JSON.stringify(db, null, 2) + '\n');

    console.log('Demographics-gap ingest · GDP / literacy / median age');
    for (const line of log) console.log('  ' + line);
    console.log(`  filled: GDP ${counts.gdp}, literacy ${counts.literacy}, median age ${counts.median_age}`);
    const he = gaps.honest_empty;
    console.log(`  honest-empty GDP: ${Object.keys(he.gdp_per_capita).join(',')}`);
    console.log(`  honest-empty literacy: ${Object.keys(he.literacy_pct).join(',')}`);
    console.log(`  honest-empty median age: ${Object.keys(he.median_age).join(',')}`);
}

main();
