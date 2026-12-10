'use client';

import { type ComponentType } from 'react';
import { motion } from 'framer-motion';
import { Newspaper, Map, Building2, Scale, Satellite, Earth, type LucideProps } from 'lucide-react';
import { useWorkspace, type ToolId } from './workspaceStore';
import { useCompactShell } from '@/lib/useCompactShell';
import FloatingWindow from './FloatingWindow';

/**
 * Tools rail · the four workspace tools, single-select, only one
 * active at a time. Briefing is the landing default.
 *
 * Rebuilt on top of FloatingWindow so the rail shares one drag /
 * resize / persistence path with the briefing windows · no more
 * PanelShell + leftPanel split. Anchored 20 px from the LEFT edge
 * of the viewport and 80 px from the top.
 *
 * Icons come from `lucide-react` so the workspace stays consistent
 * with the marketing surface.
 *
 * Compare is no longer a rail tool. A fifth tool for "compare"
 * was unintuitive, so compare now lives INSIDE Atlas:
 * ctrl / cmd / shift click country rows to queue picks, then a
 * "Compare N" affordance in the Atlas rail opens the matrix. The
 * 'compare' tool id survives in the store purely as the selection
 * state that mounts CountryCompareDetail · it just never appears here.
 *
 * the Atlas paint chips were removed. Companies and
 * Jurisdiction are now independent rail tools (six total), each entering
 * with its own default paint and sharing the Atlas country list rail +
 * dossier surface. The rail therefore hides for atlas / companies /
 * jurisdiction alike · all three mount the CountryListRail in the left
 * slot.
 */

interface ToolEntry {
    id: ToolId;
    label: string;
    hint: string;
    Icon: ComponentType<LucideProps>;
}

const TOOLS: ToolEntry[] = [
    { id: 'briefing',     label: 'Briefing',     hint: 'Live launches, news and tracks.',       Icon: Newspaper },
    { id: 'atlas',        label: 'Atlas',        hint: 'Explore and compare countries.',        Icon: Map       },
    { id: 'companies',    label: 'Companies',    hint: 'The commercial space ecosystem.',       Icon: Building2 },
    { id: 'jurisdiction', label: 'Jurisdiction', hint: 'Weight readiness and treaties.',         Icon: Scale     },
    { id: 'tracker',      label: 'Tracker',      hint: 'Live satellites and tracks.',            Icon: Satellite },
    { id: 'eo',           label: 'Earth Obs',    hint: 'NASA GIBS imagery by date.',            Icon: Earth     },
];

/**
 * A tool is listed in the rail only when its surface actually works.
 * Earth Obs is live (default True Color layer on entry + the
 * EoLegend drawer picker). Compare is NO LONGER a rail tool ·
 * comparison is reached from inside Atlas (ctrl click rows → the
 * "Compare N" affordance) so it has no rail entry. Companies and
 * Jurisdiction ARE rail tools now · six total.
 * The 'compare' tool id still exists in the store as the selection
 * state that mounts the matrix · it simply has no rail entry.
 */
const READY: ReadonlySet<ToolId> = new Set(['briefing', 'atlas', 'companies', 'jurisdiction', 'tracker', 'eo']);
const VISIBLE_TOOLS = TOOLS.filter(t => READY.has(t.id));

const listV = { show: { transition: { staggerChildren: 0.07, delayChildren: 0.10 } } };
const itemV = {
    hidden: { opacity: 0, x: -8 },
    show: { opacity: 1, x: 0, transition: { duration: 0.36, ease: 'easeOut' as const } },
};

export default function ToolsRail() {
    const { activeTool, setActiveTool, infraExplorer } = useWorkspace();
    const narrow = useCompactShell();
    /* The country-centric tools take over the left slot · the country
     * list rail mounts there instead, with its own back button to return
     * to Tools. Atlas, Companies and Jurisdiction all share that rail
     *, so the Tools rail hides for all three. Every other tool
     * keeps it visible. */
    if (activeTool === 'atlas' || activeTool === 'companies' || activeTool === 'jurisdiction') return null;
    /* "Single occupant" rule for the left dock · while a drill-down
     * (InfraExplorerWindow / SatExplorerWindow) is mounted it claims the
     * same left anchor (offset 20, top 80) as this rail. Hide the rail so
     * the GROUND STATIONS / ACTIVE SATELLITES list never stacks
     * pixel-on-pixel over the Tools window. Mirrors how CountryListRail
     * displaces the rail for the country tools. The drill-down's own back
     * button restores the dossier (and thus the rail) on exit. */
    if (infraExplorer) return null;
    /* On a phone the rail is not a rail · `MobileTabBar` renders the same
     * six tools as a bottom tab bar and carries the same tour hooks. It
     * replaces this outright rather than hiding it conditionally, which is
     * what the previous rule did: the rail stepped aside whenever a tool
     * was open, and a visitor inside Atlas had no way to reach Tracker
     * without closing Atlas first. The tab bar is always there. */
    if (narrow) return null;
    return (
        <FloatingWindow
            id="tools-rail"
            title="Tools"
            subtitle="Pick what to explore."
            defaultSide="left"
            defaultOffset={20}
            defaultTop={80}
            defaultW={256}
            /* FASE 0 rule · no-scroll Tools window, recomputed for SIX rows
             * (Companies + Jurisdiction promoted). Measured
             * against live CSS: .ws-fw-bar ≈ 48px (pad 10+9 + 2-line title
             * block ~28px + 1px border) and .ws-tools-list = 6×50px rows +
             * 5×2px gaps + 6+6px padding = 322px → 370px of content. We add
             * 6px breathing room so the last row (Earth Obs) never kisses
             * the bottom radius. With resizable=false, minH is the ONLY
             * floor, so defaultH === minH === 376. */
            defaultH={376}
            centerY
            resizable={false}
            minW={220}
            minH={376}
        >
            <motion.div
                className="ws-tools-list"
                data-tour="tools"
                variants={listV}
                initial="hidden"
                animate="show"
            >
                {VISIBLE_TOOLS.map(t => {
                    const active = t.id === activeTool;
                    const Icon = t.Icon;
                    return (
                        <motion.button
                            key={t.id}
                            type="button"
                            className={`ws-tool${active ? ' is-on' : ''}`}
                            data-tour-tool={t.id}
                            variants={itemV}
                            whileTap={{ scale: 0.985 }}
                            onClick={() => setActiveTool(t.id)}
                            aria-pressed={active}
                            title={t.hint}
                        >
                            <span className="ws-tool-icon">
                                <Icon size={18} strokeWidth={1.7} />
                            </span>
                            <span className="ws-tool-main">
                                <span className="ws-tool-name">{t.label}</span>
                                <span className="ws-tool-hint">{t.hint}</span>
                            </span>
                        </motion.button>
                    );
                })}
            </motion.div>
        </FloatingWindow>
    );
}
