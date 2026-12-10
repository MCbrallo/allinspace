#!/usr/bin/env node
/**
 * Jurisdiction source-tier consistency.
 *
 * The published methodology sets a source priority and a confidence ladder,
 * and the two are linked: "High · Primary source (regulator, law, OECD),
 * cross-checked against a second reputable source". "Medium · a single
 * reputable secondary source".
 *
 * So a cell citing a law-firm practice guide is legitimate, that is the
 * fourth declared tier, but it cannot be high confidence. And a cell citing
 * something the priority list does not mention at all, Wikipedia or a data
 * aggregator, is outside the declared method entirely.
 *
 * This checks both against the real data rather than against an assumption.
 * A first pass at this flagged all 354 secondary-source citations as
 * violations, which was wrong: the methodology permits them. What it does not
 * permit is calling them high confidence.
 *
 * Run · node scripts/check_source_tiers.mjs [--ci]
 */
import path from 'node:path';
import { createJiti } from 'jiti';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const jiti = createJiti(import.meta.url, { alias: { '@': path.resolve(HERE, '..', 'src') } });
const { RESEARCHED_JURISDICTIONS, DIMENSIONS } = await jiti.import('../src/lib/jurisdiction/index.ts');
const { DIMENSION_FIELDS } = await jiti.import('../src/lib/jurisdiction/fields.ts');

/** Tier 4 of the published priority list: law-firm guides and industry trackers. */
const SECONDARY = /(av\.tr|lexology|mondaq|chambers|legal500|dlapiper|nortonrose|cliffordchance|bakermckenzie|linklaters|allenovery|globallegalinsights|iclg\.com|practicallaw|thomsonreuters|pwc\.|kpmg|deloitte|ey\.com|taxsummaries)/i;
/** Not on the list at all. */
const UNSANCTIONED = /(wikipedia\.org|statista\.com|investopedia|tradingeconomics|ceicdata)/i;

const highOnSecondary = [], unsanctioned = [];
for (const p of RESEARCHED_JURISDICTIONS)
    for (const d of DIMENSIONS)
        for (const f of (DIMENSION_FIELDS[d.key] || [])) {
            const c = p[d.key]?.[f.key];
            const u = c?.source?.url;
            if (!u) continue;
            const where = p.iso3 + ' ' + d.key + '.' + f.key;
            if (UNSANCTIONED.test(u)) unsanctioned.push(where + ' · ' + new URL(u).hostname);
            else if (SECONDARY.test(u) && c.confidence === 'high') highOnSecondary.push(where + ' · ' + new URL(u).hostname);
        }

console.log('source tiers · ' + RESEARCHED_JURISDICTIONS.length + ' researched profiles\n');
console.log('  high confidence on a secondary source · ' + highOnSecondary.length);
for (const x of highOnSecondary.slice(0, 12)) console.log('      ' + x);
if (highOnSecondary.length > 12) console.log('      … and ' + (highOnSecondary.length - 12) + ' more');
console.log('\n  cited to a source the priority list does not mention · ' + unsanctioned.length);
for (const x of unsanctioned) console.log('      ' + x);

const fail = unsanctioned.length;
if (fail && process.argv.includes('--ci')) {
    console.error('\n::error::' + fail + ' cell(s) cite a source outside the published priority list.');
    process.exit(1);
}
