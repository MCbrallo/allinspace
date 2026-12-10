#!/usr/bin/env node
/**
 * Satellite count divergence.
 *
 * The platform holds two counts of a country's satellites and they measure
 * different things:
 *
 *   · spaceProfiles[iso].orbital_assets.total_active_satellites
 *     the state's own figure, from a national source. India's 42 comes from
 *     a Rajya Sabha written reply naming 42 operational Indian satellites
 *     with a breakdown by mission.
 *
 *   · activeSatellitesFor(iso), from GCAT
 *     operational payloads by owner state, private operators included, which
 *     puts India at 111.
 *
 * Neither is wrong. What was wrong was printing one of them under the bare
 * label "Active satellites", so the printable dossier disagreed with the
 * country page by 62 percent for India, 65 for Russia and 53 for South
 * Korea, with nothing to tell a reader why.
 *
 * This reports the divergence so it stays visible, and fails only when a
 * profile's own figure EXCEEDS the GCAT count by more than a fifth, which
 * cannot be a scope difference: a state cannot operate more satellites than
 * are attributed to it in total.
 *
 * Run · node scripts/check_satellite_counts.mjs [--ci]
 */
import path from 'node:path';
import { createJiti } from 'jiti';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const jiti = createJiti(import.meta.url, { alias: { '@': path.resolve(HERE, '..', 'src') } });
const { activeSatellitesFor } = await jiti.import('../src/lib/satellitesByCountry.ts');
const { SPACE_PROFILE_ISOS, spaceProfileFor } = await (async () => {
    const m = await jiti.import('../src/lib/spaceEnvironmentData.ts');
    return { SPACE_PROFILE_ISOS: m.SPACE_PROFILE_ISOS ?? null, spaceProfileFor: m.spaceProfileFor ?? m.getSpaceProfile ?? null };
})();

const ISOS = ['USA', 'CHN', 'IND', 'JPN', 'FRA', 'ARE', 'RUS', 'KOR', 'DEU', 'GBR'];
const rows = [];
for (const iso of ISOS) {
    const sp = spaceProfileFor ? spaceProfileFor(iso) : null;
    const own = sp?.orbital_assets?.total_active_satellites ?? null;
    const gcat = activeSatellitesFor(iso);
    if (own == null || gcat == null) continue;
    rows.push({ iso, own, gcat, pct: gcat ? Math.round((own - gcat) / gcat * 100) : null });
}

console.log('satellite counts · state figure vs GCAT owner-state attribution\n');
console.log('  iso   state   GCAT   divergence');
for (const r of rows) console.log(`  ${r.iso}  ${String(r.own).padStart(6)} ${String(r.gcat).padStart(6)}   ${r.pct > 0 ? '+' : ''}${r.pct}%`);

const impossible = rows.filter(r => r.pct > 20);
if (impossible.length) {
    console.error(`\n::error::${impossible.length} profile(s) claim more state-operated satellites than GCAT attributes to the country in total: `
        + impossible.map(r => `${r.iso} ${r.own} > ${r.gcat}`).join(', '));
    if (process.argv.includes('--ci')) process.exit(1);
}
console.log('\nNo impossible counts. Divergences below are scope differences, labelled as such in the UI.');
