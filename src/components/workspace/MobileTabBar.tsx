'use client';

import { type ComponentType } from 'react';
import { Newspaper, Map, Building2, Scale, Satellite, Earth, type LucideProps } from 'lucide-react';
import { useWorkspace, type ToolId } from './workspaceStore';
import { useCompactShell } from '@/lib/useCompactShell';

/**
 * Tools, on a phone · the bottom tab bar.
 *
 * On a desktop the six tools live in `ToolsRail`, a floating window parked
 * at the left edge. That model has no phone equivalent: at 390px the rail
 * covered the whole screen, so the rail hid itself as soon as a tool was
 * open (see the single-occupant rule it used to carry). The result was a
 * workspace you could enter but not navigate · once you were inside Atlas
 * the only route to Tracker was to close Atlas and hope the rail came back.
 *
 * A phone expresses "one of six places" as a tab bar, so that is what this
 * is. It is always visible, it never overlaps a sheet (the sheets end above
 * it, see mobile.css), and it says which tool you are in.
 *
 * It deliberately carries the SAME hooks the guided tour looks for as the
 * desktop rail · `data-fw-id="tools-rail"` on the bar and `data-tour-tool`
 * on each tab · so the tour lights the real control on both layouts with no
 * branch of its own. The two never coexist: ToolsRail returns null on a
 * phone, this returns null on a desktop.
 */

interface Tab {
    id: ToolId;
    /** The tab bar has ~72px per tab, so the labels are the shortest form
     *  that is still the tool's real name. */
    label: string;
    hint: string;
    Icon: ComponentType<LucideProps>;
}

const TABS: Tab[] = [
    { id: 'briefing',     label: 'Briefing',     hint: 'Live launches, news and tracks.', Icon: Newspaper },
    { id: 'atlas',        label: 'Atlas',        hint: 'Explore and compare countries.',  Icon: Map       },
    { id: 'companies',    label: 'Companies',    hint: 'The commercial space ecosystem.', Icon: Building2 },
    { id: 'jurisdiction', label: 'Jurisdiction', hint: 'Weight readiness and treaties.',  Icon: Scale     },
    { id: 'tracker',      label: 'Tracker',      hint: 'Live satellites and tracks.',     Icon: Satellite },
    { id: 'eo',           label: 'Earth Obs',    hint: 'NASA GIBS imagery by date.',      Icon: Earth     },
];

export default function MobileTabBar() {
    const { activeTool, setActiveTool } = useWorkspace();
    const mobile = useCompactShell();
    if (!mobile) return null;
    return (
        <nav
            className="ws-tabbar"
            data-fw-id="tools-rail"
            data-tour="tools"
            aria-label="Tools"
        >
            {TABS.map(t => {
                const active = t.id === activeTool;
                const Icon = t.Icon;
                return (
                    <button
                        key={t.id}
                        type="button"
                        className="ws-tab"
                        data-tour-tool={t.id}
                        data-on={active || undefined}
                        aria-current={active ? 'page' : undefined}
                        aria-label={`${t.label} · ${t.hint}`}
                        onClick={() => setActiveTool(t.id)}
                    >
                        <span className="ws-tab-icon">
                            <Icon size={19} strokeWidth={active ? 2.1 : 1.7} />
                        </span>
                        <span className="ws-tab-label">{t.label}</span>
                    </button>
                );
            })}
        </nav>
    );
}
