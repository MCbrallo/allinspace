#!/usr/bin/env node
/**
 * LINK CENSUS · measures source-with-URL coverage across EVERY data area so
 * the rule "every data point has a source with a link" is auditable.
 *   1. Dossier per-section source objects (url present?)
 *   2. Dossier aggregate per-country sources[] (bare string vs linked object)
 *   3. Jurisdiction profile cells (source {label,url}) vs gap()/notApplicable()
 *   4. Operational datasets (per-record url / QID-derivable / file-level only)
 * Writes docs/link-census.json + prints a summary.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const dump = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/lib/database/audited_dump.json'), 'utf8'));
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const hasUrl = s => isObj(s) && typeof (s.url || s.canonicalUrl) === 'string' && /^https?:\/\//.test(s.url || s.canonicalUrl);

/* ── 1+2. Dossier ── */
const dossier = { sectionSourceObjs: 0, sectionWithUrl: 0, sectionNoUrl: [], aggBareStrings: 0, aggLinked: 0, aggMissing: 0, countriesWithBareAgg: [] };
const collect = (node, out) => {
    if (node == null) return;
    if (Array.isArray(node)) { node.forEach(n => collect(n, out)); return; }
    if (!isObj(node)) return;
    for (const [k, v] of Object.entries(node)) {
        if ((k === 'source' || k === 'survey_source' || /_source$/.test(k)) && isObj(v)) out.push(v);
        else if (k === 'sources' && Array.isArray(v)) v.forEach(s => isObj(s) && out.push(s));
    }
};
for (const iso of Object.keys(dump)) {
    const c = dump[iso];
    for (const [sec, val] of Object.entries(c)) {
        if (sec === 'sources' || sec === 'iso3') continue;
        const srcs = [];
        collect(val, srcs);
        srcs.forEach(s => { dossier.sectionSourceObjs++; if (hasUrl(s)) dossier.sectionWithUrl++; else dossier.sectionNoUrl.push({ iso, sec, label: s.title || s.label }); });
    }
    // aggregate sources[]
    const agg = c.sources;
    if (Array.isArray(agg) && agg.length) {
        let bare = 0, linked = 0;
        agg.forEach(s => { if (typeof s === 'string') bare++; else if (hasUrl(s)) linked++; else dossier.aggMissing++; });
        dossier.aggBareStrings += bare; dossier.aggLinked += linked;
        if (bare > 0) dossier.countriesWithBareAgg.push(iso);
    }
}

/* ── 3. Jurisdiction ── */
const jur = { files: 0, cellSources: 0, cellWithUrl: 0, cellNoUrl: 0, gaps: 0, notApplicable: 0, noUrlSamples: [] };
const jurDir = path.join(ROOT, 'src/lib/jurisdiction/profiles');
for (const f of fs.readdirSync(jurDir).filter(f => f.endsWith('.ts'))) {
    jur.files++;
    const t = fs.readFileSync(path.join(jurDir, f), 'utf8');
    jur.gaps += (t.match(/\bgap\(/g) || []).length;
    jur.notApplicable += (t.match(/\bnotApplicable\(/g) || []).length;
    // every source object inside a cell is `{ label: '...', url: '...' }`
    const objRe = /\{\s*label:\s*(['"`])(.*?)\1\s*(,\s*url:\s*(['"`])(.*?)\4)?\s*\}/g;
    let m;
    while ((m = objRe.exec(t))) {
        jur.cellSources++;
        if (m[5] && /^https?:\/\//.test(m[5])) jur.cellWithUrl++;
        else { jur.cellNoUrl++; if (jur.noUrlSamples.length < 15) jur.noUrlSamples.push({ file: f, label: m[2] }); }
    }
}

/* ── 4. Operational datasets ── */
const DB = path.join(ROOT, 'src/lib/database');
const opFiles = {
    'satellites.gcat.json': 'file-level (GCAT, no per-record url)',
    'satellites.wikidata.json': 'qid-derivable (wikidataQid/wikipediaUrl)',
    'launches.gcat.json': 'file-level (GCAT)',
    'spaceports.wikidata.json': 'qid-derivable',
    'launchVehicles.wikidata.json': 'qid-derivable',
    'companies.wikidata.json': 'per-record provenance',
    'groundStations.curated.json': 'per-record source',
    'groundStations.satnogs.json': 'wrapper meta',
    'groundStations.wikidata.json': 'qid-derivable',
    'budgets.oecd.json': 'file-level source string',
    'budgets.wikidata.json': 'qid-derivable',
    'treaties.wikidata.json': 'per-signatory source',
    'genderGap.worldbank.json': 'file-level (World Bank)',
    'sat_counts_by_country.json': 'derived from GCAT',
};
const op = [];
for (const [f, kind] of Object.entries(opFiles)) {
    try {
        const j = JSON.parse(fs.readFileSync(path.join(DB, f), 'utf8'));
        const hasMeta = !Array.isArray(j) && '_meta' in j;
        let records = Array.isArray(j) ? j.length : Object.keys(j).filter(k => k !== '_meta').length;
        op.push({ file: f, records, hasMeta, provenanceKind: kind });
    } catch (e) { op.push({ file: f, error: e.message }); }
}

const out = { dossier, jurisdiction: jur, operational: op };
fs.writeFileSync(path.join(ROOT, 'docs/link-census.json'), JSON.stringify(out, null, 2));

console.log('═══════════ LINK CENSUS · source-with-URL coverage ═══════════');
console.log(`\n[1] DOSSIER per-section source objects: ${dossier.sectionWithUrl}/${dossier.sectionSourceObjs} have a URL (${(100*dossier.sectionWithUrl/dossier.sectionSourceObjs).toFixed(1)}%)`);
console.log(`    Missing URL (${dossier.sectionNoUrl.length}):`, dossier.sectionNoUrl.slice(0, 30).map(x => `${x.iso}/${x.sec}`).join(', '));
console.log(`\n[2] DOSSIER aggregate sources[]: ${dossier.aggBareStrings} BARE STRINGS (no link), ${dossier.aggLinked} linked · ${dossier.countriesWithBareAgg.length} countries have bare-string aggregates`);
console.log(`\n[3] JURISDICTION cells: ${jur.cellWithUrl}/${jur.cellSources} cell-sources have a URL · ${jur.cellNoUrl} without · gaps=${jur.gaps} notApplicable=${jur.notApplicable} (across ${jur.files} files)`);
if (jur.cellNoUrl) console.log(`    no-url samples:`, jur.noUrlSamples.map(x => `${x.file}:${x.label}`).join(' | '));
console.log(`\n[4] OPERATIONAL datasets (${op.length}):`);
op.forEach(o => console.log(`    ${o.file.padEnd(34)} ${String(o.records ?? '?').padStart(6)} rec · _meta=${o.hasMeta} · ${o.provenanceKind || o.error}`));
console.log('\n✓ wrote docs/link-census.json');
