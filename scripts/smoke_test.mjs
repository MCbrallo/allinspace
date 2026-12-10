#!/usr/bin/env node
/**
 * Data-contract smoke test · the anti-fabrication regression net.
 * Exits 1 on any violation so CI blocks regressions. Asserts only INVARIANTS
 * that must always hold (chosen to avoid the false-positive heuristics that
 * earlier over-flagged correct values): no future-dated sources, GDP values
 * stay sourced, RSF tier matches its score band, every dump country resolves
 * in the registry, and per-section source-URL coverage stays >= 99%.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const dump = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/lib/database/audited_dump.json'), 'utf8'));
const reg = fs.readFileSync(path.join(ROOT, 'src/lib/countryRegistry.ts'), 'utf8');
const isoInReg = new Set([...reg.matchAll(/iso3:\s*['"]([A-Z]{3})['"]/g)].map(m => m[1]));
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const NOW = 2026;

const fails = [];
const ok = [];
const check = (name, cond, detail) => { (cond ? ok : fails).push(name + (cond ? '' : ` — ${detail}`)); };

const isos = Object.keys(dump);

/* 1 · every country has iso3 and resolves in the registry */
const noIso = isos.filter(i => !dump[i].iso3);
check('every country carries iso3', noIso.length === 0, `${noIso.length} missing`);
const unreachable = isos.filter(i => !isoInReg.has(i));
check('every dump country resolves in countryRegistry', unreachable.length === 0, `${unreachable.length}: ${unreachable.slice(0, 8).join(',')}`);

/* 2 · no source.year in the future */
const future = [];
const walkSrc = (node, iso) => {
    if (node == null || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(n => walkSrc(n, iso));
    for (const [k, v] of Object.entries(node)) {
        if ((k === 'source' || k === 'survey_source' || /_source$/.test(k)) && isObj(v)) {
            const y = typeof v.year === 'number' ? v.year : parseInt(String(v.year), 10);
            if (Number.isFinite(y) && y > NOW) future.push(`${iso} ${k}=${y}`);
        } else if (k === 'sources' && Array.isArray(v)) {
            v.forEach(s => { if (isObj(s)) { const y = typeof s.year === 'number' ? s.year : parseInt(String(s.year), 10); if (Number.isFinite(y) && y > NOW) future.push(`${iso} ${k}=${y}`); } });
        } else if (isObj(v)) walkSrc(v, iso);
    }
};
isos.forEach(i => walkSrc(dump[i], i));
check('no future-dated sources', future.length === 0, `${future.length}: ${future.slice(0, 6).join(' | ')}`);

/* 3 · GDP values stay sourced (>= 200 of 208; we backfilled 201 WB-covered) */
let gdpVals = 0, gdpSourced = 0;
isos.forEach(i => { if (dump[i].gdp_per_capita != null) { gdpVals++; if (dump[i].gdp_per_capita_source?.url) gdpSourced++; } });
check('GDP values carry a source', gdpSourced >= 200, `${gdpSourced}/${gdpVals} sourced (expected >= 200)`);

/* 4 · RSF press-freedom tier matches its score band */
const band = s => s >= 85 ? 'good' : s >= 70 ? 'satisfactory' : s >= 55 ? 'problematic' : s >= 40 ? 'difficult' : 'very_serious';
const tierMismatch = [];
isos.forEach(i => { const ce = dump[i].communication_environment; if (ce && typeof ce.press_freedom_score === 'number' && ce.press_freedom_tier && ce.press_freedom_tier !== band(ce.press_freedom_score)) tierMismatch.push(`${i} ${ce.press_freedom_score}->${ce.press_freedom_tier}`); });
check('press-freedom tier matches RSF score band', tierMismatch.length === 0, `${tierMismatch.length}: ${tierMismatch.slice(0, 6).join(', ')}`);

/* 5 · per-section source-URL coverage >= 99% */
let srcObjs = 0, withUrl = 0;
const collect = (node, out) => { if (node == null) return; if (Array.isArray(node)) return node.forEach(n => collect(n, out)); if (!isObj(node)) return; for (const [k, v] of Object.entries(node)) { if ((k === 'source' || k === 'survey_source' || /_source$/.test(k)) && isObj(v)) out.push(v); else if (k === 'sources' && Array.isArray(v)) v.forEach(s => isObj(s) && out.push(s)); } };
isos.forEach(i => { const out = []; for (const [sec, val] of Object.entries(dump[i])) { if (sec === 'sources' || sec === 'iso3') continue; collect(val, out); } out.forEach(s => { srcObjs++; if (typeof s.url === 'string' && /^https?:\/\//.test(s.url)) withUrl++; }); });
const pct = srcObjs ? (100 * withUrl / srcObjs) : 0;
check('source-URL coverage >= 99%', pct >= 99, `${pct.toFixed(2)}% (${withUrl}/${srcObjs})`);

/* 6 · the capability tier is never attributed to an outside body.
 *
 * The rung is an ALL IN SPACE judgement. the country pages
 * cited it to whatever source backed the agency record, so 208 crawlable
 * pages put this platform's ranking in someone else's mouth: the Netherlands
 * was called a leading space power on the authority of the Netherlands Space
 * Office homepage, whose own `supports` field reads "space programme". The
 * page now cites the ladder, and this keeps it that way. The dump may still
 * carry an agency source on the record; what must never return is a tier
 * rendered as if a third party had issued it. */
/* A denial is not a claim. Twice in one week this gate fired on a scope
 * note saying the source carries NO ranking, which is the very thing the
 * gate wants to be true; a literal pattern cannot tell a denial from a
 * claim. So clauses where the word is governed by a negation are struck
 * out before the test runs. The exemption is deliberately narrow: it
 * will not strike "no budget figure is given, and the ranking below is
 * from RSF", because a claim introduced by "the" is a claim whatever
 * came before it. And it is itself tested a few lines down, so an
 * exemption that grew until it swallowed the rule fails the run. */
const TIER_WORD = /\b(tier|ranking|rank|capability rating|leading space power)\b/;
const DENIAL = /\b(no|not|never|none|neither)\b[^.·;]{0,100}?(?<!\bthe )\b(tier|ranking|rank|capability rating|leading space power)\b/g;
const claimsTier = s => TIER_WORD.test(String(s).toLowerCase().replace(DENIAL, ' '));

const tierSrcLeak = [];
isos.forEach(i => {
    const sc = dump[i].space_capability;
    if (!sc?.capability_tier) return;
    if (claimsTier(sc.source?.supports || '')) tierSrcLeak.push(i);
});
check('no capability tier claims an external source for the ranking', tierSrcLeak.length === 0,
    `${tierSrcLeak.length}: ${tierSrcLeak.slice(0, 8).join(', ')}`);

/* 6b · the gate above, tested against one sentence it must forgive and
 * one it must never forgive. */
const mustPass = 'none of these pages state a budget figure, a headcount or a ranking';
const mustFail = "the source publishes this country's space capability ranking";
check('the tier-leak gate still tells a denial from a claim',
    !claimsTier(mustPass) && claimsTier(mustFail),
    `denial read as claim: ${claimsTier(mustPass)}; claim read as denial: ${!claimsTier(mustFail)}`);

/* 7 · a tier-1 record shows the evidence the label implies, or the page is
 * relying on the reader not to check. Not a rule about which countries
 * deserve the rung, which is a judgement: only that the three ladder facts
 * exist on the record so they can be shown beside it. */
const tier1NoEvidence = [];
isos.forEach(i => {
    const c = dump[i];
    if (c.space_capability?.capability_tier !== 'tier1_leading') return;
    const hasLaunchField = c.launch_centres && 'sovereign_launch_capable' in c.launch_centres;
    const hasPeople = Array.isArray(c.people?.astronauts);
    if (!hasLaunchField || !hasPeople) tier1NoEvidence.push(i);
});
check('every tier-1 record carries the launch and crew facts shown beside it',
    tier1NoEvidence.length === 0, `${tier1NoEvidence.length}: ${tier1NoEvidence.join(', ')}`);

/* 8 · a trust rating never claims survey evidence it does not show.
 *
 * All 208 records name a real polling organisation with quality
 * "survey_evidence". For 45 of them the record's own key_findings quoted no
 * figure and never mentioned the organisation: Antarctica, which has no
 * resident civilian population, the Vatican, and North Korea, whose findings
 * read "No independent surveys possible" beside a citation to a household
 * survey. Those are now labelled as ALL IN SPACE assessments on the cited
 * scale. This stops the label going back. */
const HAS_FIG = /\d+\s*%|\d+\s*(?:percent|per cent)/i;
const unbackedTrust = [];
isos.forEach(i => {
    const t = dump[i].trust;
    if (!t?.survey_source) return;
    if (t.trust_basis === 'platform_assessment') return;      // honestly labelled
    if (String(t.survey_source.quality) !== 'survey_evidence'
        && String(t.survey_source.quality) !== 'regional_survey') return;
    const f = (t.key_findings || []).join(' | ');
    if (HAS_FIG.test(f)) return;
    const low = f.toLowerCase();
    const words = String(t.survey_source.publisher || t.survey_source.title || '').split(/[\s,·]+/);
    if (words.some(w => w.length >= 3
        && !/^(the|and|for|research|center|centre|institute|trust|global|monitor|group|bank|world|survey|surveys|wave|barometer|study|poll|polling|report|index|data|international|national|public|opinion)$/i.test(w)
        && new RegExp('\\b' + w.toLowerCase().replace(/[^a-z0-9]/g, '') + '\\b').test(low.replace(/[^a-z0-9 ]/g, ' ')))) return;
    unbackedTrust.push(i);
});
check('no trust rating claims survey evidence it does not show', unbackedTrust.length === 0,
    `${unbackedTrust.length}: ${unbackedTrust.slice(0, 10).join(', ')}`);

/* Every published space-support line must carry the tier that decides
 * how it is captioned.
 *
 * The dossier labelled this card "Space-support survey" on all 208
 * countries. On 63 the tier is a structural proxy and on 3 it records
 * that no survey is possible, so Eritrea's "No survey data is possible
 * in Eritrea" sat directly under the word survey, and Russia's note on
 * Gagarin heritage was attributed to the Eurobarometer and ESA/Harris,
 * neither of which samples Russia. The caption is now derived from
 * evidence_tier, which makes a missing or unknown tier silently
 * downgrade a claim rather than break it · this catches that. */
const TIERS = new Set([
    'direct_country_survey', 'macro_regional_survey', 'academic_comparable',
    'structural_proxy', 'insufficient_evidence',
]);
const untieredSupport = isos.filter(i => {
    const s = dump[i].space_support;
    if (!s) return false;
    if (!String(s.survey_headline || '').trim()) return false;   // nothing rendered
    return !TIERS.has(String(s.evidence_tier));
});
check('every published space-support line carries a known evidence tier', untieredSupport.length === 0,
    `${untieredSupport.length}: ${untieredSupport.slice(0, 10).join(', ')}`);

/* The age prose must not argue with the age cell.
 *
 * age_profile_note opens with the same two numbers the cards show
 * ("Median age 45. 26% under 25."), in four different phrasings. When
 * the cells were rebased onto UN World Population Prospects,
 * 102 of those sentences were left stating the old figure,
 * so the dossier would have contradicted itself in the same panel. Both
 * are written from one source now, and this keeps them that way.
 *
 * Western Sahara is the deliberate exception and is allowed: its note
 * reports that Moroccan authorities apply a median age of about 28
 * against the UN's 32, which is the disagreement the note exists to
 * describe. It is listed explicitly so the exemption cannot spread. */
const PROSE_EXEMPT = new Set(['ESH']);
const proseClash = isos.filter(i => {
    if (PROSE_EXEMPT.has(i)) return false;
    const dem = dump[i].demographics;
    const note = String(dem?.age_profile_note ?? '');
    if (!note) return false;
    const med = dem.median_age_float, u25 = dem.under_25_pct;
    const medSaid = [...note.matchAll(/median age[^\d]{0,24}(\d+(?:\.\d+)?)/gi)].map(m => parseFloat(m[1]));
    const u25Said = [...note.matchAll(/(\d+(?:\.\d+)?)\s*%[^.;]{0,40}under\s*-?\s*25/gi)].map(m => parseFloat(m[1]));
    const medClash = med != null && medSaid.length && !medSaid.some(v => Math.abs(v - med) < 1);
    const u25Clash = u25 != null && u25Said.length && !u25Said.some(v => Math.abs(v - u25) < 2);
    return medClash || u25Clash;
});
check('age prose agrees with the age cells', proseClash.length === 0,
    `${proseClash.length}: ${proseClash.slice(0, 10).join(', ')}`);

/* The two copies of median age must agree.
 *
 * demographics.median_age_float and population.median_age hold the same
 * quantity, and regionalStats prefers the first while ContextCardGrid
 * reads the second, so a drift between them shows two different ages for
 * one country on two cards. They differed on 80 records before the UN
 * rebase. */
const ageCopiesClash = isos.filter(i => {
    const a = dump[i].demographics?.median_age_float;
    const b = dump[i].population?.median_age;
    return a != null && b != null && Math.abs(a - b) >= 0.5;
});
check('both copies of median age agree', ageCopiesClash.length === 0,
    `${ageCopiesClash.length}: ${ageCopiesClash.slice(0, 10).join(', ')}`);

/* The atlas index must agree with the dump it is derived from.
 *
 * atlas_index.json is a build artefact holding the KPI figures the
 * workspace tiles read. Rebasing the demographics onto UN World Population
 * Prospects changed 203 median ages in the dump and left the
 * index untouched, so for four days the workspace showed one figure and the
 * country page showed another for the same country. Nothing caught it: the
 * data gates all read the dump, and the index is not the dump.
 *
 * Run `npm run build:atlas-index` when this fails. */
const idxPath = new URL('../src/lib/database/atlas_index.json', import.meta.url);
let atlasDrift = [];
try {
    const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
    const FIELDS = [
        ['medianAge', 'median_age_float'],
        ['under25', 'under_25_pct'],
        ['literacy', 'literacy_pct'],
    ];
    for (const iso of Object.keys(idx)) {
        for (const [kpiKey, dumpKey] of FIELDS) {
            const a = idx[iso]?.kpi?.[kpiKey];
            const b = dump[iso]?.demographics?.[dumpKey];
            if (a == null || b == null) continue;
            if (Math.abs(a - b) >= 0.05) atlasDrift.push(`${iso}.${kpiKey}`);
        }
    }
} catch (e) {
    atlasDrift = ['could not read atlas_index.json: ' + e.message];
}
check('the atlas index agrees with the dump it is built from', atlasDrift.length === 0,
    `${atlasDrift.length} drifted: ${atlasDrift.slice(0, 8).join(', ')} · run npm run build:atlas-index`);

/* ── report ── */
/* 15 · a citation on a hostname with no owner says so where it shows.
 *
 * 50 hostnames carrying 88 citations do not exist in DNS: not refused,
 * not rate limited, not blocked from this machine, but reported by the
 * public DNS as having no owner. They are not repointed yet, because a
 * dead link is a research task. What must not happen is that one of them
 * quietly loses the sentence saying it cannot be followed, or that a new
 * citation is written onto one of the same hosts without it. */
let deadUnmarked = [];
let deadSeen = 0;
try {
    const MARK = 'this hostname does not exist in DNS';
    const deadHosts = new Set(JSON.parse(fs.readFileSync(
        path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'),
            'data', 'nonexistent_hosts_2026-08-25.json'), 'utf8')).map(d => d.host));
    for (const i of isos) {
        const walk = (n, p) => {
            if (!n || typeof n !== 'object') return;
            if (Array.isArray(n)) return n.forEach(x => walk(x, p));
            if (typeof n.url === 'string' && /^https?:/.test(n.url)) {
                try {
                    if (deadHosts.has(new URL(n.url).hostname)) {
                        deadSeen++;
                        if (!String(n.supports ?? '').includes(MARK)) deadUnmarked.push(`${i}.${p}`);
                    }
                } catch { }
            }
            for (const [k, v] of Object.entries(n)) walk(v, p ? p + '.' + k : k);
        };
        walk(dump[i], '');
    }
} catch (e) {
    deadUnmarked = ['could not read nonexistent_hosts_2026-08-25.json: ' + e.message];
}
/* A gate that scans an empty list passes for the wrong reason, which is
 * how a check that validates nothing reads exactly like a check that
 * passes. So the walk must also still be finding the citations it is
 * there to guard. */
/* The floor was 80 when 88 citations sat on these hosts, and it did its
 * job: after 38 of them were repointed at dated Internet Archive
 * captures the count fell to 50 and this failed, which is exactly what a
 * guard against a check quietly losing its subject should do. The
 * population genuinely shrank, so the floor moves with it. It does not
 * move on its own: raising it back would need the same evidence that
 * lowering it does. */
check('every citation on a hostname with no owner says it cannot be followed',
    deadUnmarked.length === 0 && deadSeen >= 45,
    deadSeen < 45 ? `only ${deadSeen} citations found on the 50 dead hosts; the check has lost its subject`
        : `${deadUnmarked.length}: ${deadUnmarked.slice(0, 6).join(', ')}`);

/* 16 · a reach percentage on the page carries a source of its own.
 *
 * The interface prints "X% weekly reach" beside a broadcaster and beside
 * each newspaper. 419 of those numbers had no citation of their own and
 * rode on a general audience report cited for the whole section, which
 * in Chile's case states 29% for the brand the page showed at 12%. A
 * research pass removed 144 that nobody publishes at all and withdrew 29
 * whose outlet was in question. What must not come back is a percentage
 * with nothing attached: the source may say the figure is disputed, or
 * that no measurement exists, but it has to be there and it has to be
 * followable. A cell with no number needs nothing. */
const reachUnsourced = [];
for (const i of isos) {
    const ml = dump[i]?.media_landscape;
    if (!ml) continue;
    for (const cell of [ml.public_broadcaster, ...(ml.top_newspapers ?? [])].filter(Boolean)) {
        if (cell.reach_pct == null) continue;
        if (!cell.reach_source || typeof cell.reach_source.url !== 'string' || !/^https?:/.test(cell.reach_source.url))
            reachUnsourced.push(`${i}·${cell.name}`);
    }
}
check('every published reach percentage carries a source of its own', reachUnsourced.length === 0,
    `${reachUnsourced.length}: ${reachUnsourced.slice(0, 6).join(', ')}`);

/* 17 · no half a link anywhere in the prose.
 *
 * The link checker reported a dead source at "https://st". No citation
 * had that url: it was inside a scope note on Saint Lucia, left there by
 * one of this programme's own ingests ending a note with
 * String(note).slice(0, 320). A research note can contain a link,
 * and cutting a string at a fixed offset cuts a url in half whenever one
 * straddles the mark.
 *
 * That is worse than a clipped sentence, because a fragment shaped like
 * a url reads as a citation to anything that scans for links, so a
 * truncation defect arrives disguised as a dead source and sends the
 * next reader hunting for a site that never existed. */
const halfLinks = [];
const PROSE = /^(supports|note|description|summary|summary_one_line|caption)$/;
for (const i of isos) {
    const walk = (n, p) => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) return n.forEach(x => walk(x, p));
        for (const [k, v] of Object.entries(n)) {
            if (typeof v !== 'string') { walk(v, p ? p + '.' + k : k); continue; }
            if (!PROSE.test(k)) continue;
            const trimmed = v.trimEnd();
            const closed = /[.!?]["')\]]?$/.test(trimmed);
            for (const m of v.matchAll(/https?:\/\/[^\s"'<>)]*/g)) {
                let real = false;
                try { const h = new URL(m[0]).hostname; real = h.includes('.') && h.length >= 4; } catch { }
                const endsField = m.index + m[0].length >= trimmed.length;
                /* Two shapes, one cause. A fragment with no usable host is a
                 * cut link outright; a full host with half a path is only
                 * detectable by where it sits, because a slice cuts at the
                 * end. Restricted to prose keys: a `label` or a
                 * `successor_url` whose whole value is a link ends without a
                 * full stop by nature, and checking every string flagged 135
                 * fields to catch 2. */
                if (!real || (endsField && !closed)) halfLinks.push(`${i}.${p ? p + '.' : ''}${k} :: ${m[0].slice(-40)}`);
            }
        }
    };
    walk(dump[i], '');
}
check('no scope note ends in half a link', halfLinks.length === 0,
    `${halfLinks.length}: ${halfLinks.slice(0, 4).join(' | ')}`);

/* 18 · an anchor we send readers to exists on the page we send them to.
 *
 * 1,297 citations point at this platform's own methodology page, and 622
 * of them carry an anchor., 206 of those anchors did not
 * exist: #media-reach on 195 citations and #space-agency on 11, both
 * written the same day by this programme's own ingests. A reader
 * following them landed on "How the jurisdiction tool scores", which
 * explains neither.
 *
 * That is worse than a citation with no explanation, because it promises
 * one. Every other kind of dead link on this platform is somebody else's
 * site going away; this kind is entirely ours to prevent. */
let badAnchors = [];
try {
    const page = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'),
        '..', 'src', 'app', 'methodology', 'page.tsx'), 'utf8');
    const ids = new Set([...page.matchAll(/id=["']([\w-]+)["']/g)].map(m => m[1]));
    const seen = {};
    for (const i of isos) {
        const walk = n => {
            if (!n || typeof n !== 'object') return;
            if (Array.isArray(n)) return n.forEach(walk);
            if (typeof n.url === 'string' && /allinspace\.xyz\/methodology#/.test(n.url)) {
                const a = n.url.split('#')[1];
                if (a && !ids.has(a)) seen[a] = (seen[a] ?? 0) + 1;
            }
            for (const v of Object.values(n)) walk(v);
        };
        walk(dump[i]);
    }
    badAnchors = Object.entries(seen).map(([a, n]) => `#${a} (${n})`);
} catch (e) {
    badAnchors = ['could not read the methodology page: ' + e.message];
}
check('every methodology anchor a citation points at exists on the page', badAnchors.length === 0,
    badAnchors.join(', '));

/* 19 · a blank says which kind of blank it is.
 *
 * Forty dossiers show no adult literacy rate, thirty no press freedom
 * score, seven no GDP per capita. The interface rendered an em dash and
 * "no comparison" for them, which tells a reader something is absent and
 * nothing about why, so "nobody publishes this" looked identical to "we
 * did not look". Every one of the 77 was checked against the publisher
 * and not one turned out to be a figure we had missed.
 *
 * A blank on these three fields must carry its reason. Filling the field
 * is also fine, and is the only other way to satisfy this. */
const silentBlanks = [];
let blankSubjects = 0;
for (const i of isos) {
    const d = dump[i];
    const cases = [
        [d.demographics && d.demographics.literacy_pct == null, d.demographics?.literacy_blank_reason, 'literacy_pct'],
        [d.gdp_per_capita == null, d.gdp_per_capita_blank_reason, 'gdp_per_capita'],
        [d.communication_environment && d.communication_environment.press_freedom_score == null,
        d.communication_environment?.press_freedom_blank_reason, 'press_freedom_score'],
    ];
    for (const [blank, reason, name] of cases) {
        if (!blank) continue;
        blankSubjects++;
        if (!String(reason ?? '').trim()) silentBlanks.push(`${i}.${name}`);
    }
}
/* Same guard as invariant 15: a check with no subject left reads exactly
 * like a check that passes. If these fields all become filled one day
 * this floor is what forces the change to be deliberate. */
check('every blank on a checked field says why it is blank',
    silentBlanks.length === 0 && blankSubjects >= 60,
    blankSubjects < 60 ? `only ${blankSubjects} blanks found where 77 were checked; the check has lost its subject`
        : `${silentBlanks.length}: ${silentBlanks.slice(0, 6).join(', ')}`);

/* 20 · a finding may not name a survey the same record says holds
 * nothing for the country.
 *
 * 29 dossiers carry a citation, corrected and verified,
 * whose note says asianbarometer.org "holds no entry, survey
 * wave or record for this country". Four of them still carried a
 * key_finding beginning "Asian Barometer:" attributing a specific
 * reading to that survey. The citation was repaired and the sentence it
 * contradicts was left in place one field away.
 *
 * The trust invariant above missed all of it, because it only fires when
 * the source quality is survey_evidence or regional_survey, and these
 * were downgraded to rule_based by the very correction that exposed the
 * problem. Repairing a citation moved the record out of the guard's
 * reach, which is the worst possible direction for a guard to move.
 *
 * The brand comes out of the note itself, so this holds for any future
 * source found to hold nothing, not only this one. */
const badAttribution = [];
let attributionSubjects = 0;
for (const i of isos) {
    const t = dump[i].trust;
    const note = String(t?.survey_source?.supports ?? '');
    if (!/holds no entry, survey wave or record for this country/.test(note)) continue;
    attributionSubjects++;
    const host = (note.match(/\b([a-z0-9-]{4,})\.(?:org|com|net|int|eu|info)\b/) ?? [])[1];
    if (!host) continue;
    const brand = host.replace(/[^a-z0-9]/g, '');
    for (const k of t.key_findings ?? []) {
        if (String(k).toLowerCase().replace(/[^a-z0-9]/g, '').includes(brand))
            badAttribution.push(`${i} :: ${String(k).slice(0, 60)}`);
    }
}
check('no finding names a survey the record says holds nothing for it',
    badAttribution.length === 0 && attributionSubjects >= 20,
    attributionSubjects < 20
        ? `only ${attributionSubjects} records carry the holds-nothing note; the check has lost its subject`
        : `${badAttribution.length}: ${badAttribution.slice(0, 4).join(' | ')}`);

/* 21 · an audience reach cell with no figure says which kind of blank
 * it is.
 *
 * Invariant 19 does this for literacy, GDP and press freedom. Media reach
 * was the larger case and was not covered: 792 outlet cells carry a weekly
 * reach percentage, 164 have one, and the other 628 rendered as nothing at
 * all. Two very different facts shared that silence. 266 of them had been
 * researched on 24 and 25 August and carried a source object explaining why
 * no figure survived, which no render path ever read. The remaining 362 had
 * never been looked at and said nothing anywhere.
 *
 * A blank cell must now carry either the reach_source the research wrote or
 * a reach_blank_reason. Filling the figure also satisfies it. The floor on
 * subjects is the same guard used above: if reach coverage ever became
 * complete, a check with nothing left to test would read as a pass. */
const silentReach = [];
let reachSubjects = 0;
for (const i of isos) {
    const ml = dump[i].media_landscape;
    if (!ml) continue;
    const cells = [ml.public_broadcaster, ...(ml.top_newspapers ?? [])].filter(isObj);
    for (const c of cells) {
        if (c.reach_pct != null) continue;
        reachSubjects++;
        const explained = isObj(c.reach_source) && (c.reach_source.title || c.reach_source.supports);
        if (!explained && !String(c.reach_blank_reason ?? '').trim())
            silentReach.push(`${i}.${c.name ?? '(unnamed)'}`);
    }
}
check('every blank audience reach cell says which kind of blank it is',
    silentReach.length === 0 && reachSubjects >= 400,
    reachSubjects < 400
        ? `only ${reachSubjects} blank reach cells found where 628 were checked; the check has lost its subject`
        : `${silentReach.length}: ${silentReach.slice(0, 6).join(', ')}`);

console.log(`SMOKE TEST · ${isos.length} countries`);
ok.forEach(n => console.log(`  ✓ ${n}`));
fails.forEach(n => console.log(`  ✗ ${n}`));
if (fails.length) { console.error(`\n✗ ${fails.length} invariant(s) failed.`); process.exit(1); }
console.log(`\n✓ all ${ok.length} data-contract invariants hold.`);
