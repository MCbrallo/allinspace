'use client';

import type { SpaceCountryProfile, MissionEntry } from '@/lib/spaceEnvironmentTypes';
import { C, sectionWrap } from '../dossierUI';

interface Props { profile: SpaceCountryProfile; }

const COLUMNS: { era: string; label: string; dot: string }[] = [
    { era: 'past_iconic', label: 'Milestones', dot: C.faint },
    { era: 'current_active', label: 'Active now', dot: '#1E9E5A' },
    { era: 'confirmed_future', label: 'On the horizon', dot: '#C8902F' },
];

function MissionRow({ m, dot }: { m: MissionEntry; dot: string }) {
    return (
        <a
            href={m.source_url} target="_blank" rel="noopener noreferrer"
            style={{
                display: 'flex', gap: 9, padding: '7px 9px',
                background: C.soft, border: `1px solid ${C.line}`, borderRadius: 8,
                textDecoration: 'none',
            }}
        >
            <span style={{
                flexShrink: 0, fontSize: 10, fontWeight: 700, color: C.accent,
                fontVariantNumeric: 'tabular-nums', paddingTop: 1, width: 26,
            }}>
                {m.year}
            </span>
            <span style={{ minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: dot, flexShrink: 0 }} />
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: C.ink, lineHeight: 1.25 }}>{m.name}</span>
                </span>
                <span style={{ display: 'block', fontSize: 9.5, color: C.faint, marginTop: 2 }}>
                    {m.type} · {m.target}
                </span>
            </span>
        </a>
    );
}

/** Timeline · the mission record, from milestones to what is coming next. */
export default function TimelineSection({ profile }: Props) {
    const missions = profile.key_missions;

    return (
        <div style={sectionWrap}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 9, alignItems: 'start' }}>
                {COLUMNS.map(col => {
                    const list = missions
                        .filter(m => m.era === col.era)
                        .sort((a, b) => a.year - b.year);
                    return (
                        <div key={col.era} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 2px 2px' }}>
                                <span style={{ width: 7, height: 7, borderRadius: '50%', background: col.dot }} />
                                <span style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.faint }}>
                                    {col.label}
                                </span>
                                <span style={{ fontSize: 9, fontWeight: 700, color: C.faint, marginLeft: 'auto' }}>{list.length}</span>
                            </div>
                            {list.length > 0
                                ? list.map(m => <MissionRow key={m.name} m={m} dot={col.dot} />)
                                : <p style={{ margin: 0, fontSize: 10, color: C.faint, padding: '6px 4px' }}>None indexed.</p>}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
