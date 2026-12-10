'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SpaceCountryProfile } from '@/lib/spaceEnvironmentTypes';
import SpaceSectionNav from '@/components/space-environment/SpaceSectionNav';
import OverviewSection from '@/components/space-environment/sections/OverviewSection';
import EconomySection from '@/components/space-environment/sections/EconomySection';
import SatellitesSection from '@/components/space-environment/sections/SatellitesSection';
import LaunchesSection from '@/components/space-environment/sections/LaunchesSection';
import TimelineSection from '@/components/space-environment/sections/TimelineSection';
import SourcesSection from '@/components/space-environment/sections/SourcesSection';

/**
 * Full Space Programme Dossier · the deep intelligence file for the
 * indexed space powers. A spacious overlay: section tabs and the active
 * section on the left, a dark intelligence sidebar (evidence, sources,
 * capabilities, agencies) on the right.
 */
export default function ProgrammeDossier({ sp, name, iso2, onClose }: {
    sp: SpaceCountryProfile; name: string; iso2: string; onClose: () => void;
}) {
    const [section, setSection] = useState('overview');

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose]);

    const sectionEl =
        section === 'economy' ? <EconomySection profile={sp} />
            : section === 'satellites' ? <SatellitesSection profile={sp} />
                : section === 'launches' ? <LaunchesSection profile={sp} />
                    : section === 'timeline' ? <TimelineSection profile={sp} />
                        : section === 'sources' ? <SourcesSection profile={sp} />
                            : <OverviewSection profile={sp} />;

    return createPortal(
        <div className="pdx-overlay" onClick={onClose}>
            <div className="pdx-modal" onClick={e => e.stopPropagation()}>
                <header className="pdx-bar">
                    <span className="pdx-flag">
                        <img src={`https://flagcdn.com/w80/${iso2}.png`} alt="" />
                    </span>
                    <div>
                        <p className="pdx-eyebrow">Full Space Programme Dossier</p>
                        <h2 className="pdx-title">{name}</h2>
                    </div>
                    <button className="pdx-close" onClick={onClose} aria-label="Close">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                    </button>
                </header>

                <SpaceSectionNav activeSection={section} onSectionChange={setSection} />

                <div className="pdx-content">{sectionEl}</div>
            </div>
        </div>,
        document.body,
    );
}
