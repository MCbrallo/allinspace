'use client';

import { useMemo, useState } from 'react';
import {
    runScenario, frictionBand,
    type ScenarioInput, type ComplianceItem, type ItemSeverity,
    type SourcedCell, type ScenarioAlternative,
} from '@/lib/jurisdiction/scenario';
import { jurisdictionFor } from '@/lib/jurisdiction';
import type { Cell, Confidence } from '@/lib/jurisdiction';
import { formatCellValue } from '@/lib/jurisdiction/fields';
import { track } from '@/lib/analytics';

/**
 * FL1 · the Venture Memo.
 *
 * Renders runScenario(input) as a decision document, not a score: the
 * verdict and binding bottleneck first, then the full sourced compliance
 * stack (each item traces to its auditable Cell on click), then the
 * lower-friction alternatives (each re-runs the memo), then the readiness
 * score last, honestly labelled as a relative ranking. Pure and
 * deterministic · the engine is synchronous so there is no loading state.
 */

const SEVERITY_ORDER: Record<ItemSeverity, number> = { blocker: 0, caution: 1, info: 2 };
const SEVERITY_LABEL: Record<ItemSeverity, string> = {
    blocker: 'Blocker', caution: 'Caution', info: 'Cleared',
};

const KIND_LABEL: Record<ComplianceItem['kind'], string> = {
    jurisdiction: 'Jurisdiction',
    authorisation: 'Authorisation',
    insurance: 'Insurance',
    export: 'Export control',
    treaty: 'Treaty',
};

/** Friction band → a colour idiom token. Higher friction reads warmer. */
function bandTone(score: number): 'good' | 'mid' | 'high' {
    if (score >= 55) return 'high';
    if (score >= 35) return 'mid';
    return 'good';
}

const CONFIDENCE_LABEL: Record<Confidence, string> = {
    high: 'Tier 1 · high confidence',
    medium: 'Tier 2 · medium confidence',
    low: 'Tier 3 · low confidence',
    gap: 'Gap · no verifiable datum',
    'not-applicable': 'Not applicable',
};

const esc = (s: unknown) =>
    String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/**
 * Export the memo as a self-contained, source-complete print document and
 * hand it to the browser's print-to-PDF. Built independently of the
 * workspace chrome so the PDF is a clean editorial document · every
 * compliance item lists its sourced cells with live source links, so the
 * exported memo is itself auditable (no fabricated, unsourced PDF).
 */
function exportMemo(
    result: ReturnType<typeof runScenario>,
    operatorName: string,
    launchName: string,
): void {
    const { items, frictionScore, bottleneck, alternatives, readiness } = result;
    const band = frictionBand(frictionScore);
    const ordered = [...items].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

    const cellHtml = (s: SourcedCell) => {
        const cell = s.cell as Cell<unknown>;
        const value = cell.value != null ? formatCellValue(cell.value) : (cell.note ?? 'No verifiable datum');
        const meta = [
            CONFIDENCE_LABEL[cell.confidence],
            cell.dataDate ? `as at ${esc(cell.dataDate)}` : '',
            cell.verified ? `verified ${esc(cell.verified)}` : '',
        ].filter(Boolean).join(' · ');
        const src = cell.source
            ? `<a href="${esc(cell.source.url)}">${esc(cell.source.label)}</a>`
            : '<span class="gap">no source</span>';
        return `<div class="cell"><div class="cell-h"><b>${esc(s.label)}</b><span>${esc(s.countryName)}</span></div>
            <div class="cell-v">${esc(value)}</div>
            <div class="cell-m">${esc(meta)} — ${src}</div>
            ${cell.note && cell.value != null ? `<div class="cell-n">${esc(cell.note)}</div>` : ''}</div>`;
    };
    const itemHtml = (it: ComplianceItem) =>
        `<div class="item sev-${it.severity}"><div class="item-h"><span class="kind">${esc(KIND_LABEL[it.kind])}</span>
            <span class="sev">${esc(SEVERITY_LABEL[it.severity])}</span></div>
            <div class="item-t">${esc(it.title)}</div><div class="item-d">${esc(it.detail)}</div>
            ${it.sources.map(cellHtml).join('')}</div>`;

    const altHtml = alternatives.length
        ? `<ul class="alts">${alternatives.map(a => `<li><span>${esc(a.label)}</span><span>friction ${esc(a.frictionScore)} (−${esc(a.delta)})</span></li>`).join('')}</ul>`
        : '<p class="muted">No materially lower-friction configuration found. This setup is near the achievable floor.</p>';

    const readinessHtml = readiness && readiness.score != null
        ? `<section><h2>Operator readiness · for reference</h2>
            <p><b>${Math.round(readiness.score)}</b> / 100 — ${esc(readiness.coverage)} of ${esc(readiness.coverageTotal)} dimensions assessed${readiness.provisional ? ' · provisional' : ''}${readiness.rank != null ? ` · rank ${esc(readiness.rank)} of ${esc(readiness.rankOf)}` : ''}.
            A relative ranking within the assessed set, not an absolute verdict.</p></section>`
        : '';

    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
        <title>Venture Memo · ${esc(operatorName)} operator</title><style>
        @page { margin: 18mm; }
        * { box-sizing: border-box; }
        body { font: 13px/1.55 -apple-system, 'Segoe UI', system-ui, sans-serif; color: #211F33; max-width: 760px; margin: 0 auto; padding: 24px; }
        .eyebrow { font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: #7C5CE6; font-weight: 800; margin: 0 0 4px; }
        h1 { font-family: Georgia, serif; font-size: 26px; margin: 0 0 4px; font-weight: 500; }
        .sub { color: #5E5B74; margin: 0 0 18px; }
        h2 { font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #211F33; border-bottom: 1px solid #E6E4EF; padding-bottom: 5px; margin: 26px 0 12px; }
        .verdict { border: 1px solid #E6E4EF; border-left: 3px solid #7C5CE6; border-radius: 10px; padding: 14px 16px; margin-bottom: 8px; }
        .score { font-family: Georgia, serif; font-size: 40px; line-height: 1; }
        .band { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: #5E5B74; }
        .bottleneck { font-weight: 700; font-size: 15px; margin: 8px 0 0; }
        .item { border: 1px solid #E6E4EF; border-left: 3px solid #E6E4EF; border-radius: 8px; padding: 11px 13px; margin: 7px 0; page-break-inside: avoid; }
        .item.sev-blocker { border-left-color: #97381C; } .item.sev-caution { border-left-color: #7A5E12; }
        .item-h { display: flex; justify-content: space-between; font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; color: #5E5B74; }
        .item-t { font-weight: 700; margin: 3px 0 2px; } .item-d { color: #5E5B74; font-size: 12px; }
        .cell { background: #F5F4FA; border: 1px solid #E6E4EF; border-radius: 6px; padding: 8px 10px; margin: 7px 0 0; }
        .cell-h { display: flex; justify-content: space-between; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: #5E5B74; }
        .cell-v { font-weight: 600; margin: 2px 0; } .cell-m { font-size: 10px; color: #5E5B74; } .cell-n { font-size: 10px; font-style: italic; color: #5E5B74; margin-top: 4px; }
        .gap { color: #97381C; } a { color: #7C5CE6; }
        .alts { list-style: none; padding: 0; margin: 0; } .alts li { display: flex; justify-content: space-between; border: 1px solid #E6E4EF; border-radius: 6px; padding: 8px 11px; margin: 5px 0; }
        .muted { color: #5E5B74; } footer { margin-top: 28px; border-top: 1px solid #E6E4EF; padding-top: 12px; font-size: 10px; color: #5E5B74; }
        </style></head><body>
        <p class="eyebrow">ALL IN SPACE · Venture Memo</p>
        <h1>${esc(operatorName)} operator · ${esc(launchName)} launch</h1>
        <p class="sub">A decision document, not a verdict. Every statement traces to a sourced datum below.</p>
        <div class="verdict"><p class="eyebrow">Regulatory friction</p>
            <div><span class="score">${esc(frictionScore)}</span> / 100 &nbsp; <span class="band">${esc(band)}</span></div>
            <p class="eyebrow" style="margin-top:10px">Binding bottleneck</p>
            <p class="bottleneck">${esc(bottleneck)}</p></div>
        <section><h2>Compliance stack</h2>${ordered.map(itemHtml).join('')}</section>
        <section><h2>Lower-friction alternatives</h2>${altHtml}</section>
        ${readinessHtml}
        <footer>Decision support, not advice. It does not replace a space-law practitioner, a regulator conversation, or a real anchor-customer agreement.
        Methodology and the full source registry: allinspace.xyz/methodology · allinspace.xyz/sources.</footer>
        </body></html>`;

    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(html);
    w.document.close();
    w.focus();
    // Give the new document a tick to lay out before invoking print.
    w.setTimeout(() => w.print(), 250);
}

/** One sourced cell, disclosed under a compliance item. */
function CellTrace({ source }: { source: SourcedCell }) {
    const cell = source.cell as Cell<unknown>;
    const value = cell.value != null ? formatCellValue(cell.value) : (cell.note ?? 'No verifiable datum');
    return (
        <div className="ws-vm-cell" data-conf={cell.confidence}>
            <div className="ws-vm-cell-head">
                <span className="ws-vm-cell-label">{source.label}</span>
                <span className="ws-vm-cell-country">{source.countryName}</span>
            </div>
            <p className="ws-vm-cell-value">{value}</p>
            <div className="ws-vm-cell-meta">
                <span className="ws-vm-cell-conf" data-conf={cell.confidence}>
                    {CONFIDENCE_LABEL[cell.confidence]}
                </span>
                {cell.dataDate && <span className="ws-vm-cell-date">As at {cell.dataDate}</span>}
                {cell.verified && <span className="ws-vm-cell-date">Verified {cell.verified}</span>}
            </div>
            {cell.note && cell.value != null && <p className="ws-vm-cell-note">{cell.note}</p>}
            {cell.source && (
                <a
                    className="ws-vm-cell-src"
                    href={cell.source.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={() => track('source_link_click', { surface: 'venture_memo' })}
                >
                    {cell.source.label} ↗
                </a>
            )}
        </div>
    );
}

/** One compliance item · headline always visible, sources on expand. */
function StackItem({ item }: { item: ComplianceItem }) {
    const [open, setOpen] = useState(false);
    const hasSources = item.sources.length > 0;
    return (
        <div className="ws-vm-item" data-sev={item.severity}>
            <button
                type="button"
                className="ws-vm-item-head"
                aria-expanded={hasSources ? (open ? 'true' : 'false') : undefined}
                disabled={!hasSources}
                onClick={() => hasSources && setOpen(o => !o)}
            >
                <span className="ws-vm-item-top">
                    <span className="ws-vm-item-kind">{KIND_LABEL[item.kind]}</span>
                    <span className="ws-vm-sev" data-sev={item.severity}>{SEVERITY_LABEL[item.severity]}</span>
                </span>
                <span className="ws-vm-item-title">{item.title}</span>
                <span className="ws-vm-item-detail">{item.detail}</span>
                {hasSources && (
                    <span className="ws-vm-item-disclose" data-open={open || undefined}>
                        {open ? 'Hide source' : `Source · ${item.sources.length} cell${item.sources.length === 1 ? '' : 's'}`}
                    </span>
                )}
            </button>
            {open && hasSources && (
                <div className="ws-vm-item-cells">
                    {item.sources.map((s, i) => <CellTrace key={i} source={s} />)}
                </div>
            )}
        </div>
    );
}

export interface VentureMemoProps {
    input: ScenarioInput;
    /** Re-run the memo with a swapped operator / launch country. */
    onSwap: (operatorIso: string, launchIso: string) => void;
}

export default function VentureMemo({ input, onSwap }: VentureMemoProps) {
    const op = jurisdictionFor(input.operatorIso);
    const result = useMemo(() => runScenario(input), [input]);

    /* Operator outside the assessed set · honest empty state, never a
     * fabricated memo. */
    if (!op) {
        return (
            <div className="ws-vm ws-vm-empty">
                <p className="ws-vm-empty-title">Operator country not in the assessed set</p>
                <p className="ws-vm-empty-body">
                    This country does not yet have a scored legal profile, so the memo cannot be
                    run for it. Pick a covered country, or see the coverage tiers in the dossier.
                </p>
            </div>
        );
    }

    const { items, frictionScore, bottleneck, alternatives, readiness } = result;
    const band = frictionBand(frictionScore);
    const tone = bandTone(frictionScore);

    /* Blocker first, then caution, then info · the deal-stopper reads at
     * the top of the stack. Stable within a severity band. */
    const ordered = [...items].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

    return (
        <div className="ws-vm">
            {/* 0 · SKELETON-TIER HONESTY BANNER · when the operator country is a
                thin skeleton profile (treaty, FDI and tax only) the friction
                below rests largely on a conservative floor, not full research.
                Say so up front rather than presenting a gap-floored memo as a
                verdict. */}
            {op.skeleton && (
                <div className="ws-vm-skel-banner" role="note">
                    <strong>Skeleton-tier profile.</strong> {op.name} is researched on treaty, foreign
                    ownership and tax only. The friction below rests on a conservative floor for the
                    unresearched dimensions, so read it as indicative, not a verdict.
                </div>
            )}

            {/* 1 · THE VERDICT ─────────────────────────────────────────── */}
            <section className="ws-vm-verdict" data-tone={tone}>
                <div className="ws-vm-verdict-top">
                    <p className="ws-vm-eyebrow">Regulatory friction</p>
                    <button
                        type="button"
                        className="ws-vm-export"
                        onClick={() => {
                            track('source_link_click', { surface: 'venture_memo_export' });
                            exportMemo(result, op.name, jurisdictionFor(input.launchIso)?.name ?? input.launchIso);
                        }}
                        title="Open a print-ready, fully sourced version to save as PDF"
                    >
                        Export ↗
                    </button>
                </div>
                <div className="ws-vm-score-row">
                    <span className="ws-vm-score">{frictionScore}</span>
                    <span className="ws-vm-score-of">/ 100</span>
                    <span className="ws-vm-band" data-tone={tone}>{band}</span>
                </div>
                <p className="ws-vm-bottleneck-label">Binding bottleneck</p>
                <p className="ws-vm-bottleneck">{bottleneck}</p>
            </section>

            {/* 2 · THE COMPLIANCE STACK ─────────────────────────────────── */}
            <section className="ws-vm-section">
                <p className="ws-vm-eyebrow">Compliance stack</p>
                <p className="ws-vm-section-hint">
                    Every statement traces to a sourced datum. Click an item to see its cell.
                </p>
                <div className="ws-vm-stack">
                    {ordered.map((item, i) => <StackItem key={i} item={item} />)}
                </div>
            </section>

            {/* 3 · LOWER-FRICTION ALTERNATIVES ──────────────────────────── */}
            <section className="ws-vm-section">
                <p className="ws-vm-eyebrow">Lower-friction alternatives</p>
                {alternatives.length ? (
                    <div className="ws-vm-alts">
                        {alternatives.map((alt, i) => (
                            <AltCard key={i} alt={alt} onSwap={onSwap} />
                        ))}
                    </div>
                ) : (
                    <p className="ws-vm-section-hint ws-vm-none">
                        No materially lower-friction configuration found by swapping the operator
                        or launch country. This setup is already near the achievable floor.
                    </p>
                )}
            </section>

            {/* 4 · THE SCORE · secondary, honest ────────────────────────── */}
            {readiness && readiness.score != null && (
                <section className="ws-vm-section ws-vm-readiness">
                    <p className="ws-vm-eyebrow">Operator readiness · for reference</p>
                    <div className="ws-vm-readiness-row">
                        <span className="ws-vm-readiness-score">
                            {readiness.provisional && <i className="ws-vm-prov" aria-hidden>▵</i>}
                            {Math.round(readiness.score)}
                        </span>
                        <span className="ws-vm-readiness-of">/ 100</span>
                        <span className="ws-vm-readiness-meta">
                            {readiness.coverage} of {readiness.coverageTotal} dimensions assessed
                            {readiness.provisional ? ' · provisional' : ''}
                            {readiness.rank != null ? ` · rank ${readiness.rank} of ${readiness.rankOf}` : ''}
                        </span>
                    </div>
                    <p className="ws-vm-section-hint ws-vm-readiness-caveat">
                        This is a relative ranking within the assessed set, not an absolute verdict.
                        The friction above is the decision figure.
                    </p>
                </section>
            )}
        </div>
    );
}

/** One alternative configuration · clicking it re-runs the memo. */
function AltCard({ alt, onSwap }: { alt: ScenarioAlternative; onSwap: VentureMemoProps['onSwap'] }) {
    return (
        <button
            type="button"
            className="ws-vm-alt"
            onClick={() => {
                track('paint_select', { paint: 'venture_alternative' });
                onSwap(alt.operatorIso, alt.launchIso);
            }}
        >
            <span className="ws-vm-alt-label">{alt.label}</span>
            <span className="ws-vm-alt-nums">
                <span className="ws-vm-alt-score">friction {alt.frictionScore}</span>
                <span className="ws-vm-alt-delta">−{alt.delta}</span>
            </span>
        </button>
    );
}
