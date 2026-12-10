'use client';

import { Globe, Rocket, Satellite, DollarSign, Calendar, BookOpen } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const SECTIONS: { id: string; label: string; Icon: LucideIcon }[] = [
    { id: 'overview', label: 'Overview', Icon: Globe },
    { id: 'economy', label: 'Economy', Icon: DollarSign },
    { id: 'satellites', label: 'Satellites', Icon: Satellite },
    { id: 'launches', label: 'Launches', Icon: Rocket },
    { id: 'timeline', label: 'Timeline', Icon: Calendar },
    { id: 'sources', label: 'Sources', Icon: BookOpen },
];

const ACCENT = '#7C5CE6', INK = '#211F33', DIM = '#7B788F';

interface Props {
    activeSection: string;
    onSectionChange: (id: string) => void;
}

export default function SpaceSectionNav({ activeSection, onSectionChange }: Props) {
    return (
        <div style={{
            display: 'flex', gap: 0,
            padding: '0 32px',
            background: '#FFFFFF',
            borderBottom: '1px solid #E6E4EF',
            flexShrink: 0, overflowX: 'auto',
        }}>
            {SECTIONS.map(s => {
                const isActive = activeSection === s.id;
                return (
                    <button
                        key={s.id}
                        onClick={() => onSectionChange(s.id)}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 5,
                            padding: '10px 16px',
                            fontSize: 11, fontWeight: isActive ? 700 : 500,
                            fontFamily: "'Inter', sans-serif",
                            letterSpacing: '0.05em',
                            color: isActive ? ACCENT : DIM,
                            background: 'transparent', border: 'none',
                            borderBottom: isActive ? `2px solid ${ACCENT}` : '2px solid transparent',
                            cursor: 'pointer',
                            transition: 'all 160ms ease',
                            textTransform: 'uppercase', whiteSpace: 'nowrap',
                        }}
                        onMouseOver={e => { if (!isActive) e.currentTarget.style.color = INK; }}
                        onMouseOut={e => { if (!isActive) e.currentTarget.style.color = DIM; }}
                    >
                        <s.Icon size={13} strokeWidth={isActive ? 2.2 : 1.6} />
                        {s.label}
                    </button>
                );
            })}
        </div>
    );
}
