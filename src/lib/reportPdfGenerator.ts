/**
 * PDF / HTML Report Generator — Premium minimalist document.
 */
export function generateReportHTML(report: any): string {
    const sections: any[] = report.sections || [];
    const appendix: any[] = report.source_appendix || [];
    const readiness = report.readiness_score || 50;
    const rLabel = readiness >= 70 ? 'Favourable' : readiness >= 45 ? 'Moderate' : 'Challenging';
    const timeline = report.deployment_timeline || [];
    const riskMatrix = report.risk_matrix || [];
    const trustRadar = report.trust_radar || [];
    const demoSplit = report.demographic_split || [];
    const dossier = report.dossier || {};
    const channelSuit = dossier.channel_suitability;

    const esc = (s: string) => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const renderNarrative = (content: string): string => {
        if (!content) return '';
        
        const formatText = (text: string) => {
            let formatted = esc(text);
            // Bold ALL CAPS headers at start of paragraph before a colon (e.g., "RECOMMENDED FRAME:")
            formatted = formatted.replace(/^([A-Z0-9\s"'\-—]{3,60}):\s/, '<strong style="color:#111; font-weight:700">$1:</strong> ');
            // Bold markdown
            formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#111; font-weight:700">$1</strong>');
            return formatted;
        };

        return content.split('\n\n').filter(p => p.trim()).map(para => {
            // Headings: KEY: value
            if (para.match(/^[A-Z][A-Z\s&]+:/)) {
                const ci = para.indexOf(':');
                return `<div class="narr-block"><div class="narr-label">${esc(para.slice(0, ci))}</div><p class="narr-text">${formatText(para.slice(ci + 1).trim())}</p></div>`;
            }
            // Sub-bullets
            if (para.includes('\n  ')) {
                const lines = para.split('\n');
                let html = '';
                if (lines[0] && !lines[0].startsWith('  '))
                    html += `<p class="narr-text">${formatText(lines[0])}</p>`;
                html += '<div class="narr-bullets">';
                lines.filter(l => l.startsWith('  ')).forEach(l => {
                    html += `<div class="narr-bullet"><span style="color:#C4A77D; margin-right:5px; font-size:7px; vertical-align:middle;">●</span> ${formatText(l.trim().replace(/^[•—–\d]+\.?\s*/, '').replace(/^[⚠✓]\s*/, ''))}</div>`;
                });
                html += '</div>';
                return html;
            }
            return `<p class="narr-text">${formatText(para)}</p>`;
        }).join('');
    };

    // Channel bars HTML
    const channelHTML = (() => {
        if (!channelSuit) return '';
        const channels = [
            { key: 'short_video', label: 'Short-Form Video' },
            { key: 'broadcast_tv', label: 'Broadcast Television' },
            { key: 'social_media', label: 'Social Media' },
            { key: 'radio', label: 'Radio' },
            { key: 'school_university', label: 'Education & Academia' },
            { key: 'community_led', label: 'Community-Led Outreach' },
        ];
        const rows = channels.filter(ch => channelSuit[ch.key] && channelSuit[ch.key] !== 'not_applicable').map(ch => {
            const val = channelSuit[ch.key];
            const pct = val === 'high' ? 100 : val === 'medium' ? 55 : 20;
            return `<div class="ch-row">
                <span class="ch-label">${ch.label}</span>
                <div class="ch-bar-bg"><div class="ch-bar-fill" style="width:${pct}%;opacity:${pct > 50 ? 0.6 : 0.2}"></div></div>
                <span class="ch-val">${val}</span>
            </div>`;
        });
        if (rows.length === 0) return '';
        return `<div class="channel-section"><div class="mini-title">Channel Suitability Matrix</div>${rows.join('')}</div>`;
    })();

    // Trust radar mini-table
    const trustHTML = trustRadar.length > 0 ? `
        <div class="trust-grid">
            ${trustRadar.map((t: any) => `
                <div class="trust-item">
                    <div class="trust-bar-bg"><div class="trust-bar-fill" style="width:${t.value}%"></div></div>
                    <div class="trust-meta"><span class="trust-dim">${esc(t.dimension)}</span><span class="trust-val">${t.value}</span></div>
                </div>
            `).join('')}
        </div>` : '';

    return `<!DOCTYPE html>
<html><head>
<meta charset="UTF-8">
<title>Intelligence Brief — ${esc(report.target_country || '')}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;0,6..72,600;1,6..72,400&family=Inter:wght@400;500;600;700&display=swap');

@page { margin: 25mm 22mm 25mm 22mm; }

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
    font-family: 'Inter', -apple-system, sans-serif;
    font-size: 10px;
    color: #333;
    background: #fff;
    line-height: 1.65;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    max-width: 680px;
    margin: 0 auto;
    padding: 60px 50px;
}

/* ── COVER ─────────────────────────────────────────── */
.cover { margin-bottom: 44px; padding-bottom: 32px; border-bottom: 0.5px solid #ddd; }
.cover-org { font-size: 8px; font-weight: 600; letter-spacing: 0.25em; text-transform: uppercase; color: #C4A77D; margin-bottom: 20px; }
.cover-title { font-family: 'Newsreader', serif; font-size: 34px; font-weight: 300; color: #111; line-height: 1.15; margin-bottom: 6px; }
.cover-subtitle { font-family: 'Newsreader', serif; font-size: 15px; color: #888; font-weight: 300; margin-bottom: 14px; }
.cover-tags { display: flex; gap: 6px; }
.cover-tag { font-size: 7px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.14em; color: #999; border: 0.5px solid #ddd; padding: 3px 10px; border-radius: 20px; }
.cover-meta { font-size: 8px; color: #bbb; margin-top: 14px; letter-spacing: 0.05em; }

/* ── SCORE PANEL ───────────────────────────────────── */
.score-panel { display: flex; gap: 30px; margin-bottom: 36px; align-items: flex-start; }
.score-main { text-align: center; min-width: 90px; }
.score-num { font-family: 'Newsreader', serif; font-size: 48px; font-weight: 600; color: #111; line-height: 1; }
.score-of { font-size: 9px; color: #bbb; }
.score-label { font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; color: #888; margin-top: 4px; }
.score-stats { flex: 1; }
.ss-row { display: flex; justify-content: space-between; align-items: baseline; padding: 4px 0; border-bottom: 0.5px dotted #e5e5e5; }
.ss-label { font-size: 9px; color: #999; }
.ss-value { font-size: 10px; font-weight: 700; color: #111; }
.demo-bar { display: flex; height: 4px; border-radius: 2px; overflow: hidden; margin-top: 6px; }
.demo-seg { height: 100%; }
.demo-legend { display: flex; gap: 12px; margin-top: 5px; }
.demo-item { font-size: 8px; color: #888; display: flex; align-items: center; gap: 4px; }
.demo-dot { width: 6px; height: 6px; border-radius: 50%; }

/* ── EXECUTIVE SUMMARY ─────────────────────────────── */
.exec-summary { border-left: 2px solid #C4A77D; padding: 12px 0 12px 18px; margin-bottom: 28px; color: #666; font-size: 10.5px; line-height: 1.75; font-style: italic; }

/* ── CHANNELS ──────────────────────────────────────── */
.channel-section { margin-bottom: 28px; }
.ch-row { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
.ch-label { font-size: 9px; color: #666; width: 130px; flex-shrink: 0; }
.ch-bar-bg { flex: 1; height: 3px; background: #f0f0ef; border-radius: 2px; overflow: hidden; }
.ch-bar-fill { height: 100%; background: #333; border-radius: 2px; }
.ch-val { font-size: 8px; color: #999; width: 40px; text-align: right; }

/* ── TRUST GRID ────────────────────────────────────── */
.trust-grid { margin: 12px 0 8px; }
.trust-item { margin-bottom: 6px; }
.trust-bar-bg { height: 3px; background: #f0f0ef; border-radius: 2px; overflow: hidden; }
.trust-bar-fill { height: 100%; background: #333; border-radius: 2px; opacity: 0.5; }
.trust-meta { display: flex; justify-content: space-between; margin-top: 2px; }
.trust-dim { font-size: 8px; color: #999; }
.trust-val { font-size: 9px; font-weight: 700; color: #111; }

/* ── GAPS ──────────────────────────────────────────── */
.gaps { margin-bottom: 24px; padding: 12px 14px; background: #fefcfb; border: 0.5px solid #f0e0d0; border-radius: 4px; }
.gaps-title { font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; color: #991b1b; margin-bottom: 6px; }
.gaps-list { list-style: disc; padding-left: 14px; font-size: 9px; color: #666; }
.gaps-list li { margin-bottom: 2px; }

/* ── MINI TITLE ────────────────────────────────────── */
.mini-title { font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.15em; color: #999; margin-bottom: 8px; }

/* ── TOC ───────────────────────────────────────────── */
.toc { margin-bottom: 28px; }
.toc-row { display: flex; gap: 8px; align-items: baseline; padding: 2px 0; }
.toc-num { font-family: 'Newsreader', serif; font-size: 13px; color: #ddd; width: 20px; }
.toc-name { font-size: 10px; color: #555; }

/* ── SECTIONS ──────────────────────────────────────── */
.section { page-break-inside: avoid; margin-bottom: 28px; }
.section-head { display: flex; align-items: baseline; gap: 10px; border-bottom: 0.5px solid #e5e5e5; padding-bottom: 8px; margin-bottom: 12px; }
.section-num { font-family: 'Newsreader', serif; font-size: 32px; font-weight: 300; color: #e0e0e0; line-height: 1; }
.section-title { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #111; flex: 1; }
.section-conf { font-size: 8px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.06em; }

/* ── KEY STATS ─────────────────────────────────────── */
.ks-row { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-bottom: 10px; }
.ks-item { font-size: 9px; }
.ks-item-label { color: #aaa; text-transform: uppercase; letter-spacing: 0.06em; font-size: 8px; }
.ks-item-value { font-weight: 700; color: #111; }

/* ── NARRATIVE ─────────────────────────────────────── */
.narrative { font-size: 10px; color: #555; line-height: 1.75; }
.narr-block { margin-bottom: 10px; }
.narr-label { font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; color: #999; margin-bottom: 2px; }
.narr-text { margin: 0 0 8px; }
.narr-bullets { padding-left: 10px; margin-bottom: 8px; }
.narr-bullet { color: #777; margin-bottom: 2px; font-size: 9px; }

/* ── HIGHLIGHTS ────────────────────────────────────── */
.highlights { border-top: 0.5px solid #eee; padding-top: 10px; margin-top: 12px; }
.hl-title { font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; color: #ccc; margin-bottom: 5px; }
.hl-item { display: flex; gap: 5px; font-size: 9.5px; color: #555; margin-bottom: 3px; line-height: 1.5; }
.hl-arrow { color: #C4A77D; flex-shrink: 0; }

/* ── ACTION BOX ────────────────────────────────────── */
.action-box { background: #f8f8f6; border-left: 1.5px solid #333; padding: 10px 14px; margin-top: 12px; border-radius: 0 3px 3px 0; }
.action-title { font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; color: #999; margin-bottom: 4px; }
.action-text { font-size: 10px; color: #222; line-height: 1.6; }

/* ── LIMITATION & EVIDENCE ─────────────────────────── */
.limitation { font-size: 9px; color: #aaa; font-style: italic; margin-top: 8px; }
.evidence { font-size: 8px; color: #ccc; text-transform: uppercase; letter-spacing: 0.06em; margin-top: 5px; }

/* ── RISK TABLE ────────────────────────────────────── */
.risk-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
.risk-table th { text-align: left; font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: #aaa; border-bottom: 0.5px solid #ddd; padding: 5px 6px; }
.risk-table td { font-size: 9px; padding: 5px 6px; border-bottom: 0.5px solid #f0f0f0; color: #555; }
.risk-dot { display: inline-block; width: 5px; height: 5px; border-radius: 50%; margin-right: 4px; vertical-align: middle; }

/* ── TIMELINE ──────────────────────────────────────── */
.tl-phase { display: flex; gap: 10px; margin-bottom: 10px; }
.tl-dot-col { display: flex; flex-direction: column; align-items: center; }
.tl-dot { width: 6px; height: 6px; border-radius: 50%; background: #333; }
.tl-line { width: 0.5px; flex: 1; background: #ddd; min-height: 16px; }
.tl-content { flex: 1; }
.tl-name { font-size: 10px; font-weight: 700; color: #111; }
.tl-months { font-size: 8px; color: #aaa; margin-left: 6px; }
.tl-desc { font-size: 9px; color: #777; margin-top: 2px; line-height: 1.5; }

/* ── APPENDIX ──────────────────────────────────────── */
.appendix { border-top: 0.5px solid #ddd; padding-top: 20px; margin-top: 36px; page-break-before: always; }
.appendix-title { font-size: 8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.18em; color: #999; margin-bottom: 12px; }
.src-row { display: flex; gap: 6px; font-size: 9px; padding: 3px 0; border-bottom: 0.5px dotted #eee; }
.src-num { color: #ccc; width: 20px; flex-shrink: 0; }
.src-title { flex: 1; color: #333; }
.src-detail { color: #aaa; flex-shrink: 0; }

/* ── FOOTER ────────────────────────────────────────── */
.footer { text-align: center; font-size: 7.5px; color: #ccc; text-transform: uppercase; letter-spacing: 0.18em; margin-top: 40px; padding-top: 16px; border-top: 0.5px solid #eee; }

@media print {
    body { padding: 0; max-width: none; }
    .section { page-break-inside: avoid; }
}
</style>
</head><body>

<!-- ═══ COVER ═══════════════════════════════════════════ -->
<div class="cover">
    <div class="cover-org">Space Global Communication Strategy</div>
    <div class="cover-title">${esc(report.target_country || '')}</div>
    <div class="cover-subtitle">Strategic Communication Intelligence Brief</div>
    <div class="cover-tags">
        ${report.scenario?.mission_type ? `<span class="cover-tag">${esc(report.scenario.mission_type)}</span>` : ''}
        ${report.scenario?.message_intent ? `<span class="cover-tag">${esc(report.scenario.message_intent)}</span>` : ''}
        <span class="cover-tag">${esc(report.data_confidence || 'moderate')} confidence</span>
        ${report.is_proxy_heavy ? '<span class="cover-tag">proxy-heavy</span>' : ''}
    </div>
    <div class="cover-meta">
        ${report.sections?.[0]?.key_stats?.length ? report.sections[0].key_stats.slice(0, 4).map((s: any) => `${esc(s.label)}: ${esc(s.value)}`).join(' · ') : ''}
    </div>
</div>

<!-- ═══ SCORE PANEL ════════════════════════════════════ -->
<div class="score-panel">
    <div class="score-main">
        <div class="score-num">${readiness}</div>
        <div class="score-of">/ 100</div>
        <div class="score-label">${rLabel}</div>
    </div>
    <div class="score-stats">
        ${(sections[0]?.key_stats || []).map((s: any) =>
            `<div class="ss-row"><span class="ss-label">${esc(s.label)}</span><span class="ss-value">${esc(s.value)}${s.detail ? ` <span style="font-weight:400;color:#aaa;font-size:8px">${esc(s.detail)}</span>` : ''}</span></div>`
        ).join('')}
        ${demoSplit.length ? `
        <div style="margin-top:8px">
            <div class="demo-bar">${demoSplit.map((d: any) => `<div class="demo-seg" style="width:${d.value}%;background:${d.color}"></div>`).join('')}</div>
            <div class="demo-legend">${demoSplit.map((d: any) => `<div class="demo-item"><div class="demo-dot" style="background:${d.color}"></div>${d.value}% ${esc(d.label)}</div>`).join('')}</div>
        </div>` : ''}
    </div>
</div>

<!-- ═══ EXECUTIVE SUMMARY ══════════════════════════════ -->
${report.evidence_summary ? `<div class="exec-summary">${esc(report.evidence_summary)}</div>` : ''}

<!-- ═══ INTELLIGENCE GAPS ══════════════════════════════ -->
${report.known_unknowns?.length ? `
<div class="gaps">
    <div class="gaps-title">Intelligence Gaps</div>
    <ul class="gaps-list">
        ${report.known_unknowns.map((u: string) => `<li>${esc(u)}</li>`).join('')}
    </ul>
</div>` : ''}

<!-- ═══ CHANNEL SUITABILITY ════════════════════════════ -->
${channelHTML}

<!-- ═══ TRUST PROFILE ══════════════════════════════════ -->
${trustRadar.length ? `<div style="margin-bottom:24px"><div class="mini-title">Trust & Access Profile</div>${trustHTML}</div>` : ''}

<!-- ═══ TABLE OF CONTENTS ══════════════════════════════ -->
<div class="toc">
    <div class="mini-title">Contents</div>
    ${sections.map((s: any, i: number) => `
    <div class="toc-row">
        <span class="toc-num">${i + 1}</span>
        <span class="toc-name">${esc(s.title.replace(/^\d+\.\s*/, ''))}</span>
    </div>`).join('')}
</div>

<!-- ═══ SECTIONS ═══════════════════════════════════════ -->
${sections.map((s: any, idx: number) => {
    const confColor = s.confidence === 'high' ? '#166534' : s.confidence === 'moderate' ? '#1d4ed8' : s.confidence === 'limited' ? '#92400e' : '#64748b';
    return `
<div class="section">
    <div class="section-head">
        <span class="section-num">${idx + 1}</span>
        <span class="section-title">${esc(s.title.replace(/^\d+\.\s*/, ''))}</span>
        <span class="section-conf" style="color:${confColor}">${esc(s.confidence || '')}</span>
    </div>

    ${s.key_stats?.length && idx !== 0 ? `<div class="ks-row">${s.key_stats.map((st: any) =>
        `<span class="ks-item"><span class="ks-item-label">${esc(st.label)}: </span><span class="ks-item-value">${esc(st.value)}</span>${st.detail ? ` <span style="color:#bbb;font-size:8px">(${esc(st.detail)})</span>` : ''}</span>`
    ).join('')}</div>` : ''}

    <div class="narrative">${renderNarrative(s.content || '')}</div>

    ${/risk/i.test(s.title) && riskMatrix.length ? `
    <table class="risk-table">
        <thead><tr><th style="width:60%">Risk Factor</th><th>Severity</th><th>Likelihood</th></tr></thead>
        <tbody>${riskMatrix.map((r: any) => {
            const sCol = r.severity === 'high' ? '#991b1b' : r.severity === 'medium' ? '#92400e' : '#166534';
            const lCol = r.likelihood === 'high' ? '#991b1b' : r.likelihood === 'medium' ? '#92400e' : '#166534';
            return `<tr><td>${esc(r.risk)}</td><td><span class="risk-dot" style="background:${sCol}"></span>${esc(r.severity)}</td><td><span class="risk-dot" style="background:${lCol}"></span>${esc(r.likelihood)}</td></tr>`;
        }).join('')}</tbody>
    </table>` : ''}

    ${/plan|timeline|phase/i.test(s.title) && timeline.length ? `
    <div style="margin-top:12px">
        ${timeline.map((p: any, ti: number) => `
        <div class="tl-phase">
            <div class="tl-dot-col">
                <div class="tl-dot"></div>
                ${ti < timeline.length - 1 ? '<div class="tl-line"></div>' : ''}
            </div>
            <div class="tl-content">
                <span class="tl-name">${esc(p.phase)}</span><span class="tl-months">${esc(p.months)}</span>
                <div class="tl-desc">${esc(p.description)}</div>
            </div>
        </div>`).join('')}
    </div>` : ''}

    ${s.highlight_bullets?.length ? `
    <div class="highlights">
        <div class="hl-title">Strategic Takeaways</div>
        ${s.highlight_bullets.map((b: string) => `<div class="hl-item"><span class="hl-arrow">→</span><span>${esc(b)}</span></div>`).join('')}
    </div>` : ''}



    ${s.limitations ? `<div class="limitation">⚠ ${esc(s.limitations)}</div>` : ''}
    ${s.evidence_basis?.length ? `<div class="evidence">Sources: ${s.evidence_basis.map((e: string) => esc(e)).join(' · ')}</div>` : ''}
</div>`;
}).join('')}

<!-- ═══ COMMUNITY CONTRIBUTIONS ══════════════════════════════════ -->
${(report.community_contributions?.length) ? `
<div class="appendix community-intel">
    <div class="appendix-title">Community Intelligence — ${report.community_contributions.length} verified field report${report.community_contributions.length > 1 ? 's' : ''}</div>
    <p style="font-size:9px;color:#aaa;margin-bottom:14px;font-style:italic;">
        The following reports were submitted by registered platform contributors and reviewed before inclusion.
    </p>
    ${(report.community_contributions as any[]).map((c: any, i: number) => `
    <div style="border:0.5px solid #e5e5e5;border-radius:3px;padding:10px 12px;margin-bottom:8px;break-inside:avoid;">
        <div style="display:flex;gap:8px;align-items:baseline;margin-bottom:6px;">
            <span style="font-size:8px;font-weight:600;text-transform:uppercase;letter-spacing:0.1em;color:#C4A77D;">${esc(c.category?.replace(/_/g,' ') || 'General')}</span>
            <span style="font-size:8px;color:#aaa;">${esc(c.countryName || '')}</span>
            <span style="margin-left:auto;font-size:8px;color:#ccc;">${esc(c.authorName || 'Contributor')}</span>
        </div>
        <div style="font-size:10px;font-weight:600;color:#111;margin-bottom:4px;">${esc(c.title || '')}</div>
        <div style="font-size:9px;color:#555;line-height:1.6;">${esc(c.excerpt || c.body?.slice(0,280) || '')}</div>
        ${c.sourceUrl ? `<div style="font-size:8px;color:#aaa;margin-top:4px;">Source: ${esc(c.sourceUrl)}</div>` : ''}
    </div>`).join('')}
</div>` : ''}

<!-- ═══ SOURCE APPENDIX ════════════════════════════════ -->
${appendix.length ? `
<div class="appendix">
    <div class="appendix-title">Source Appendix — ${appendix.length} verified sources</div>
    ${appendix.map((src: any, i: number) => `
    <div class="src-row">
        <span class="src-num">[${i + 1}]</span>
        <span class="src-title">${esc(src.title)}</span>
        <span class="src-detail">${esc(src.publisher)}${src.year ? `, ${src.year}` : ''}${src.tier ? ` · T${src.tier}` : ''}</span>
    </div>`).join('')}
</div>` : ''}

<div class="footer">
    Space Communication Strategy Engine · Intelligence Brief · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
</div>

<script>setTimeout(()=>window.print(),500)</script>
</body></html>`;
}
