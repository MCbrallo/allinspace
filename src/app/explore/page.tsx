'use client';

import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import dynamic from 'next/dynamic';
import WorkspaceGlobe from '@/components/workspace/WorkspaceGlobe';
import DetailPanel from '@/components/workspace/DetailPanel';
import OverlayLegendStack from '@/components/workspace/overlays/OverlayLegendStack';
import SettingsDropdown from '@/components/workspace/SettingsDropdown';
import ToolsRail from '@/components/workspace/ToolsRail';
import CountryListRail from '@/components/workspace/CountryListRail';
import InfraExplorerWindow from '@/components/workspace/InfraExplorerWindow';
import SatExplorerWindow from '@/components/workspace/SatExplorerWindow';
import TrackerSearchWindow from '@/components/workspace/TrackerSearchWindow';
import AtlasMetricPicker from '@/components/workspace/AtlasMetricPicker';
import JurisdictionSimWindow, { parseWeights } from '@/components/workspace/JurisdictionSimWindow';
import BriefingTool from '@/components/workspace/BriefingTool';
import BriefingPopover from '@/components/workspace/BriefingPopover';
import AskLauncher from '@/components/workspace/AskLauncher';
import BriefingLaunchesWindow from '@/components/workspace/BriefingLaunchesWindow';
import BriefingNewsWindow from '@/components/workspace/BriefingNewsWindow';
import GuidedTour from '@/components/workspace/GuidedTour';
import MobileTabBar from '@/components/workspace/MobileTabBar';
import { WorkspaceProvider, useWorkspace, type ToolId, type OverlayId } from '@/components/workspace/workspaceStore';
import { getDisplayName } from '@/lib/countryRegistry';
import { useLanguage } from '@/components/LanguageProvider';
import './explore.css';
/* Imported after explore.css on purpose · the phone layout re-states a
 * number of the same properties and needs to win on equal specificity. */
import './mobile.css';

/* The 2D Leaflet map is lazy-loaded · it depends on browser APIs
 * and pulls Leaflet (~140 KB) that nobody sees until the user
 * flips to flat view. SSR off for the same reason. */
const WorkspaceFlatMap = dynamic(() => import('@/components/workspace/WorkspaceFlatMap'), { ssr: false });

/**
 * ALL IN SPACE · the workspace, and the whole product.
 *
 * Shell:
 *   · Topbar       · brand + settings
 *   · Tools rail   · left, single select, five tools (default Briefing)
 *   · Map          · full bleed behind everything
 *   · Atlas list   · right, only when Atlas is active (P2 fills it in)
 *   · Detail panel · right, when a selection is set
 *   · Legend stack · bottom right corner, only when a paint is active
 */
export default function ExplorePage() {
  /* `reducedMotion="user"` makes every framer-motion animation under the
   * workspace honour the OS "reduce motion" setting · transitions collapse
   * to instant for users who asked the system to limit motion. The globe's
   * own auto-rotate is owned by the store and handled separately. */
  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceProvider>
        <WorkspaceShell />
      </WorkspaceProvider>
    </MotionConfig>
  );
}

/** The map surface · 3D globe or 2D Leaflet map by the view switch. */
function WorkspaceMap() {
  const { flat } = useWorkspace();
  return flat ? <WorkspaceFlatMap /> : <WorkspaceGlobe />;
}

/**
 * Workspace-wide tooltip suppression. The user finds the OS-native
 * `title` tooltips intrusive (especially in Windows dark mode where
 * they render as opaque black chips). We translate every `title`
 * attribute under `.ws` into an `aria-label`, so screen readers
 * still get the hint but the browser never paints the native
 * tooltip. A MutationObserver keeps doing this for dynamically
 * inserted nodes (popovers, floating windows, polygon labels).
 */
function useSuppressNativeTooltips(): void {
    useEffect(() => {
        const root = document.querySelector('.ws');
        if (!root) return;
        const strip = (el: Element): void => {
            const t = el.getAttribute('title');
            if (t == null) return;
            if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', t);
            el.removeAttribute('title');
        };
        const sweep = (node: Element): void => {
            strip(node);
            node.querySelectorAll('[title]').forEach(strip);
        };
        sweep(root);
        const obs = new MutationObserver(mutations => {
            for (const m of mutations) {
                if (m.type === 'attributes' && m.target instanceof Element) {
                    strip(m.target);
                }
                m.addedNodes.forEach(n => {
                    if (n instanceof Element) sweep(n);
                });
            }
        });
        obs.observe(root, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['title'],
        });
        return () => obs.disconnect();
    }, []);
}

/**
 * One-shot deep-link consumer (PLAN the shared plumbing
 * FL2-FL5 reuse). On mount it reads the query params, applies the
 * matching store setters ONCE, then strips the query string with
 * history.replaceState so the state is never persisted · a reload
 * lands on the default Briefing experience.
 *
 * Implemented params (only what the explore view needs): `tool`, `paint`,
 * `w` (serialised weights), `iso3` (country selection). Reads
 * `window.location.search` directly so it stays SSR-safe without a
 * Suspense boundary · the effect only runs in the browser.
 */
const VALID_TOOLS: ToolId[] = ['briefing', 'atlas', 'companies', 'jurisdiction', 'compare', 'tracker', 'eo'];
/* `satellites` and `budgets` stay in the list so an old link is still
 * recognised rather than dropped · they are remapped to their Atlas
 * metric above before this is consulted. */
const VALID_PAINTS: OverlayId[] = ['info', 'satellites', 'companies', 'policy', 'budgets', 'eo', 'treaty'];

function useDeepLink(): void {
  const { setActiveTool, setActivePaint, setActiveMetric, setWeights, select } = useWorkspace();
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (![...params.keys()].length) return;

    const tool = params.get('tool');
    const paint = params.get('paint');
    const w = params.get('w');
    const iso3 = params.get('iso3');

    let touched = false;
    /* Back-compat · legacy links carried the surface in the
     * `paint` param (e.g. ?tool=atlas&paint=policy from the old /jurisdiction
     * CTA, or paint=companies). Companies + Jurisdiction are tools now, so
     * remap those legacy paints to their tool before applying. */
    let effectiveTool = tool;
    let effectiveMetric: string | null = null;
    if (paint === 'policy' || paint === 'treaty') effectiveTool = 'jurisdiction';
    else if (paint === 'companies') effectiveTool = 'companies';
    /* `budgets` and `satellites` are registered paints with full
     * choropleth definitions and legends, and NOTHING in the interface has
     * ever selected either of them · the Atlas paint chips that used to
     * were removed when paint became a property of the active
     * tool. They survived only as deep links.
     *
     * They are also duplicates. Atlas already paints both, as metrics,
     * with their own ramps and their own legends: `budget_tier` and
     * `satellites` in METRIC_GROUPS. So surfacing the paints would give a
     * reader two different controls that colour the map by budget, and
     * disagree about the colours.
     *
     * The links keep working and land on the one implementation. */
    else if (paint === 'budgets') { effectiveTool = 'atlas'; effectiveMetric = 'budget_tier'; }
    else if (paint === 'satellites') { effectiveTool = 'atlas'; effectiveMetric = 'satellites'; }

    if (effectiveTool && (VALID_TOOLS as string[]).includes(effectiveTool)) {
      setActiveTool(effectiveTool as ToolId);
      touched = true;
    }
    /* Paint is applied after the tool · setActiveTool resets the paint to
     * the tool default, so an explicit paint still wins. */
    if (effectiveMetric) {
      setActiveMetric(effectiveMetric);
      touched = true;
    } else if (paint && (VALID_PAINTS as string[]).includes(paint)) {
      setActivePaint(paint as OverlayId);
      touched = true;
    }
    if (w) {
      const parsed = parseWeights(w);
      if (parsed) { setWeights(parsed); touched = true; }
    }
    if (iso3) {
      /* Open ANY of the 208 dossier countries, not just the 58 jurisdiction
       * ones · the /country/[iso3] page CTA links here for every country. */
      const code = iso3.toUpperCase();
      const name = getDisplayName(code);
      if (name) { select({ type: 'country', iso3: code, name }); touched = true; }
    }

    /* Clean the URL regardless · a recognised link applied its state,
     * an unrecognised one is dropped silently. Never persisted. */
    if (touched || params.toString()) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function WorkspaceShell() {
  const { t } = useLanguage();
  useSuppressNativeTooltips();
  useDeepLink();
  return (
    <div className="ws">
      {/* Skip link · first thing a keyboard user reaches. Jumps past the
          top bar and tools rail straight to the map surface (WCAG 2.4.1). */}
      <a href="#ws-main" className="skip-to-content">Skip to map</a>

      {/* The page heading · visually hidden because the map is the canvas,
          but assistive tech and crawlers need one h1 per document. */}
      <h1 className="ws-sr-only">ALL IN SPACE space intelligence workspace</h1>

      <div className="ws-sky" />

      {/* ── Map surface · the main content region the skip link targets ── */}
      <main id="ws-main" tabIndex={-1} className="ws-main">
        <WorkspaceMap />
      </main>

      {/* ── Top bar ──────────────────────────────────────────── */}
      <header className="ws-topbar">
        <div className="ws-brand">
          {/* Brand glyph · the violet emblem, no tile, no frame. Coloured by
              CSS (.ws-brand-mark) so it reads on the light and dark topbar. */}
          <span className="ais-mark ws-brand-mark" aria-hidden />
          <span className="ws-wordmark">ALL IN SPACE</span>
          <span className="ws-sep" aria-hidden>/</span>
          <span className="ws-descriptor">{t('ws.descriptor')}</span>
        </div>
        <div className="ws-topbar-right">
          {/* Persistent honesty entry point · every figure on the platform
              links its source; this is the always-visible door to the full
              source registry and the coverage / methodology story, reachable
              from the globe and from any dossier without hunting in a menu. */}
          <a
            className="ws-sources-link"
            href="/sources"
            target="_blank"
            rel="noopener noreferrer"
            title="Every figure links its source · open the full source registry, coverage and methodology"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span>Sources</span>
          </a>
          <HelpButton />
          <SettingsDropdown />
        </div>
      </header>

      {/* ── Tools rail (left, always visible) ────────────────── */}
      <ToolsRail />

      {/* ── Tools, on a phone · the bottom tab bar ────────────
          Renders only under the mobile breakpoint, where ToolsRail
          renders nothing. Kept OUTSIDE `.ws-canvas` for the same reason
          as AskLauncher and the tour: the canvas is a z-index 10 stacking
          context, and the bar has to sit above the sheets docked in it. */}
      <MobileTabBar />

      {/* Spotlight clear-chip · lifted OUT of the globe's stacking context
          (.ws-globe z-index:1) and rendered as a direct child of `.ws`
          (a sibling of the topbar and the fixed floating windows) with
          position:fixed; z-index:23. That clears the topbar band entirely
          (top:62px) AND sits above the floating windows (z-index:22), so
          it is fully visible AND clickable at every width — including 390,
          where the drill-down list spans nearly the full viewport. Was the
          ground-station pill bug. */}
      <SpotlightChip />

      {/* ── Floating panels + tool surfaces ─────────────────── */}
      <div className="ws-canvas">
        <BriefingTool />
        <BriefingLaunchesWindow />
        <BriefingNewsWindow />
        <CountryListRail />
        <InfraExplorerWindow />
        <SatExplorerWindow />
        <TrackerSearchWindow />
        <AtlasMetricPicker />
        <JurisdictionSimWindow />
        <DetailPanel />
        <OverlayLegendStack />
        <BriefingPopover />
      </div>

      {/* Pill dock · the strip directly above the tab bar where every
          folded sheet parks its reopener, laid out in a row. A phone-only
          portal target: FloatingWindow renders its closed pill into this
          on a narrow viewport instead of floating it at a saved x/y, so
          two folded windows can never land on the same pixel (the two
          Briefing feeds did) or hang off the right edge. Empty and zero
          height when nothing is folded. */}
      <div id="ws-dock" className="ws-dock" />

      {/* Ask · lifted OUT of `.ws-canvas` (z-index:10) and rendered as a
          direct child of `.ws`, so its open panel sits ABOVE the floating
          windows and the Tools rail instead of being overlapped by them. */}
      <AskLauncher />

      {/* Onboarding · the first-run guided spotlight tour. MUST be a direct
          child of `.ws` (NOT inside `.ws-canvas`, a z-index:10 stacking
          context that would trap the tour below the Tools window at z-22).
          Lifted out for the same reason as AskLauncher · its dim + callout
          now sit above every floating window. Self-gates render. */}
      <GuidedTour />
    </div>
  );
}

/**
 * Spotlight clear-chip · the "<country> · N ground stations" pill that
 * sits at the top-centre of the canvas while a spotlight overlay paints
 * the globe. Rendered HERE (inside `.ws-canvas`, z-index:10) rather than
 * inside WorkspaceGlobe (`.ws-globe`, z-index:1) so it lives ABOVE the
 * 56px topbar band and stays fully visible and clickable. Anchored at
 * top:68px (= 56px topbar + 12px clearance), clear of the y0-56 band.
 */
function SpotlightChip() {
  const { spotlight, setSpotlight } = useWorkspace();
  if (!spotlight) return null;
  return (
    <button type="button" className="ws-spot-chip" onClick={() => setSpotlight(null)} title="Clear the overlay">
      <span className="ws-spot-chip-dot" />
      <span className="ws-spot-chip-txt">{spotlight.label}</span>
      <span className="ws-spot-chip-x">✕</span>
    </button>
  );
}

/**
 * Help re-entry · the '?' button in the topbar, right of nothing and
 * left of the gear. Reopens the onboarding carousel on demand without
 * clearing the persisted `seenOnboarding` flag. Visual idiom clones
 * `.ws-gear` (see onboarding.css `.ws-help`) minus the rotate, which is
 * the gear's signature alone.
 */
function HelpButton() {
  const { setOnboardingOpen } = useWorkspace();
  return (
    <button
      type="button"
      className="ws-help"
      data-tour="help"
      aria-label="How it works"
      title="How it works"
      onClick={() => setOnboardingOpen(true)}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
        aria-hidden>
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    </button>
  );
}
