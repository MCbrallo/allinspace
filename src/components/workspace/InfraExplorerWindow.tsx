'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useWorkspace } from './workspaceStore';
import FloatingWindow from './FloatingWindow';

/**
 * InfraExplorerWindow · the left-anchored side panel that lives
 * over the 3D globe while the user explores a country's launch
 * centres or ground stations. Mirrors the `CountryListRail`
 * anatomy (FloatingWindow + leading back button + search + list)
 * so the dossier-to-globe transition feels native to the
 * workspace.
 *
 * Lifecycle:
 *   · User clicks a spatial IntelCard in the country dossier
 *     (Sovereign launch, Ground stations).
 *   · The card handler calls `setInfraExplorer({iso3, kind, ...})`
 *     which closes the dossier modal and seeds `spotlight` with
 *     the pins so the globe paints them in colour.
 *   · This window mounts (driven by `infraExplorer != null`),
 *     reads the spotlight stations and renders the list.
 *   · Row click → `setFlyTarget({lat, lng, altitude})` · the globe
 *     consumes this and animates pointOfView to the asset.
 *   · Back button → `setInfraExplorer(null)` · the store wrapper
 *     clears the spotlight and reopens the dossier modal.
 */

export default function InfraExplorerWindow() {
    const { infraExplorer, setInfraExplorer, spotlight, setFlyTarget } = useWorkspace();
    const [query, setQuery] = useState('');

    /* Visibility · don't mount when no drill-down active, or when the
     *  drill-down is for satellites (SatExplorerWindow handles that). */
    if (!infraExplorer || infraExplorer.kind === 'sats') return null;

    const rows = spotlight?.stations ?? [];
    const q = query.trim().toLowerCase();
    const filtered = q
        ? rows.filter(r =>
            r.name.toLowerCase().includes(q) ||
            (r.operator?.toLowerCase().includes(q) ?? false) ||
            (r.location?.toLowerCase().includes(q) ?? false),
        )
        : rows;

    const kindLabel = infraExplorer.kind === 'launch' ? 'Launch centres' : 'Ground stations';
    const dotColor = infraExplorer.kind === 'launch' ? '#D88A2E' : '#7C5CE6';

    const onBack = () => setInfraExplorer(null);
    const onRowClick = (lat: number, lng: number) => {
        setFlyTarget({ lat, lng, altitude: 0.9, duration: 900 });
    };

    return (
        <FloatingWindow
            id={`infra-explorer-${infraExplorer.kind}`}
            title={kindLabel}
            subtitle={infraExplorer.countryName}
            defaultSide="left"
            /* Sits in the same left anchor as CountryListRail (which
             * is hidden while this window is mounted) so the user's
             * eye stays in the same place when drilling in/out. */
            defaultOffset={20}
            defaultTop={80}
            defaultW={360}
            defaultH={640}
            minW={280}
            minH={360}
            resizable
            leadingAction={
                <button
                    type="button"
                    className="ws-atlas-back-btn"
                    onClick={onBack}
                    title="Back to dossier"
                    aria-label="Back to dossier"
                >
                    <ArrowLeft size={15} strokeWidth={2} />
                </button>
            }
        >
            {rows.length === 0 ? (
                <p className="ws-fw-empty">
                    No coordinates on record for this country’s {kindLabel.toLowerCase()}.
                </p>
            ) : (
                <>
                    <div className="ws-atlas-search">
                        <Search size={14} strokeWidth={1.8} aria-hidden />
                        <input
                            type="text"
                            value={query}
                            placeholder={`Search ${kindLabel.toLowerCase()}…`}
                            onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                            aria-label={`Search ${kindLabel.toLowerCase()}`}
                        />
                    </div>
                    <div className="ws-infra-count">
                        {filtered.length} of {rows.length}
                        {filtered.length === rows.length ? '' : ' shown'}
                    </div>
                    <ul className="ws-infra-list">
                        {filtered.map((s, i) => (
                            <li key={`${s.name}-${i}`}>
                                <button
                                    type="button"
                                    className="ws-infra-row"
                                    onClick={() => onRowClick(s.lat, s.lng)}
                                    title={`Fly to ${s.name}`}
                                >
                                    <span
                                        className="ws-infra-dot"
                                        style={{ background: dotColor }}
                                        aria-hidden
                                    />
                                    <span className="ws-infra-text">
                                        <span className="ws-infra-name">{s.name}</span>
                                        {(s.operator || s.location) && (
                                            <span className="ws-infra-sub">
                                                {[s.operator, s.location].filter(Boolean).join(' · ')}
                                            </span>
                                        )}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    {spotlight?.label && (
                        <p className="ws-infra-source">
                            Source · {spotlight.label}
                        </p>
                    )}
                </>
            )}
        </FloatingWindow>
    );
}
