#!/usr/bin/env node
/**
 * Regenerate src/lib/jurisdiction/profiles/groupSkeleton.ts from the three
 * verified, officially-sourced datasets in docs/skeleton/ plus the Artemis
 * Accords signatory list:
 *   · treaties.json — UNOOSA treaty ratification status; one row
 *                     per skeleton economy, so this file defines the roster
 *   · fdi.json      — OECD FDI Regulatory Restrictiveness Index (2024);
 *                     explicit null rows mark economies the index does not cover
 *   · tax.json      — Tax Foundation statutory corporate rates (2024/2025
 *                     editions); explicit null rows mark uncovered economies
 *   · scripts/data/artemis_accords.json — NASA Artemis Accords signatories;
 *                     asserted true/false for every skeleton economy
 *
 * Joins by ISO3. A row missing from fdi/tax (or carrying null) becomes an
 * explicit gap in the builder. Output is deterministic.
 * Run: node scripts/gen_skeleton.mjs
 */
import fs from 'node:fs';

const ROOT = process.cwd();
const read = p => JSON.parse(fs.readFileSync(`${ROOT}/${p}`, 'utf8'));
const t = read('docs/skeleton/treaties.json');
const f = Object.fromEntries(read('docs/skeleton/fdi.json').map(r => [r.iso3, r]));
const x = Object.fromEntries(read('docs/skeleton/tax.json').map(r => [r.iso3, r]));
const ART = new Set(read('scripts/data/artemis_accords.json').signatories.map(s => s.iso3));

const ARTEMIS_SOURCE = { label: 'Artemis Accords signatories', url: 'https://www.nasa.gov/artemis-accords/' };
const ARTEMIS_DATE = '2026';

/** Display names for the original 45 rows, which carry no name field; newer
 *  rows carry a name field taken from countryRegistry.ts. */
const NAME = {
    SVK: 'Slovakia', SVN: 'Slovenia', HRV: 'Croatia', LVA: 'Latvia', ISL: 'Iceland',
    CYP: 'Cyprus', MLT: 'Malta', SRB: 'Serbia', PAK: 'Pakistan', BGD: 'Bangladesh',
    LKA: 'Sri Lanka', UZB: 'Uzbekistan', AZE: 'Azerbaijan', GEO: 'Georgia', ARM: 'Armenia',
    MNG: 'Mongolia', NPL: 'Nepal', PER: 'Peru', ECU: 'Ecuador', URY: 'Uruguay',
    BOL: 'Bolivia', PRY: 'Paraguay', CRI: 'Costa Rica', PAN: 'Panama', DOM: 'Dominican Republic',
    GTM: 'Guatemala', QAT: 'Qatar', KWT: 'Kuwait', BHR: 'Bahrain', OMN: 'Oman',
    JOR: 'Jordan', LBN: 'Lebanon', MAR: 'Morocco', TUN: 'Tunisia', ETH: 'Ethiopia',
    GHA: 'Ghana', AGO: 'Angola', CIV: "Cote d'Ivoire", SEN: 'Senegal', ZWE: 'Zimbabwe',
    UGA: 'Uganda', TZA: 'Tanzania', ZMB: 'Zambia', MOZ: 'Mozambique', CMR: 'Cameroon',
};

const J = s => JSON.stringify(s);
const rows = t.map(tr => {
    const iso = tr.iso3, fd = f[iso], tx = x[iso];
    const p = [];
    p.push(`    iso3: ${J(iso)}, name: ${J(tr.name || NAME[iso] || iso)},`);
    p.push(`    treaties: { outerSpace: ${tr.outerSpace}, rescue: ${tr.rescue}, liability: ${tr.liability}, registration: ${tr.registration}, moon: ${tr.moon} },`);
    p.push(`    treatySource: { label: ${J(tr.sourceLabel)}, url: ${J(tr.sourceUrl)} }, treatyDate: ${J(String(tr.year))},`);
    if (fd && fd.fdiIndex != null) p.push(`    fdiIndex: ${fd.fdiIndex}, fdiSource: { label: ${J(fd.sourceLabel)}, url: ${J(fd.sourceUrl)} }, fdiDate: ${J(String(fd.year))},`);
    if (tx && tx.taxPct != null) p.push(`    taxPct: ${tx.taxPct}, taxSource: { label: ${J(tx.sourceLabel)}, url: ${J(tx.sourceUrl)} }, taxDate: ${J(String(tx.year))},`);
    p.push(`    artemis: ${ART.has(iso)}, artemisSource: { label: ${J(ARTEMIS_SOURCE.label)}, url: ${J(ARTEMIS_SOURCE.url)} }, artemisDate: ${J(ARTEMIS_DATE)},`);
    return `  {\n${p.join('\n')}\n  },`;
}).join('\n');

const nFdi = t.filter(tr => f[tr.iso3]?.fdiIndex != null).length;
const nTax = t.filter(tr => x[tr.iso3]?.taxPct != null).length;
const nArt = t.filter(tr => ART.has(tr.iso3)).length;

const out = `/**
 * Skeleton-tier coverage · ${t.length} economies beyond the 58 researched profiles.
 *
 * GENERATED from canonical, officially-sourced datasets (see
 * docs/skeleton/{treaties,fdi,tax}.json, scripts/data/artemis_accords.json
 * and the verification notes):
 *   · UN treaty ratification — UNOOSA status document, 1 January 2026
 *   · OECD FDI Restrictiveness Index — OECD Data Explorer, 2024 (${nFdi} of ${t.length} covered)
 *   · corporate tax rate — Tax Foundation, 2024/2025 editions (${nTax} of ${t.length} covered)
 *   · Artemis Accords signatory status — NASA (${nArt} signatories; asserted for all ${t.length})
 *
 * Every other dimension is an explicit gap (see makeSkeleton). These appear
 * in the tool at the honest 'skeleton' coverage tier: scored only on the
 * pillars above, flagged provisional, never presented as fully researched.
 * Do not hand-edit · regenerate via scripts/gen_skeleton.mjs.
 */

import type { JurisdictionProfile } from "../schema";
import { makeSkeletons, type SkeletonInput } from "../skeleton";

const SKELETON_INPUTS: SkeletonInput[] = [
${rows}
];

export const GROUP_SKELETON: JurisdictionProfile[] = makeSkeletons(SKELETON_INPUTS);
`;

fs.writeFileSync(`${ROOT}/src/lib/jurisdiction/profiles/groupSkeleton.ts`, out);
console.log(`Wrote groupSkeleton.ts · ${t.length} profiles · ${nFdi} with FDI · ${nTax} with tax · ${nArt} Artemis signatories.`);
