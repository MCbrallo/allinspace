'use client';

import type { SpaceCountryProfile } from '@/lib/spaceEnvironmentTypes';
import { C, sectionWrap, Card, StatTile, BarList, Donut, SourceLinks } from '../dossierUI';

interface Props { profile: SpaceCountryProfile; }

// Four cool, clearly-distinguishable hues · indigo, violet, orchid, blue.
const SEGMENT_COLORS = ['#4338CA', '#7C5CE6', '#C24FD6', '#3E92D6'];

/** Satellites · the orbital fleet, by orbit, operator and purpose. */
export default function SatellitesSection({ profile }: Props) {
    const oa = profile.orbital_assets;

    const orbit = [
        { label: 'LEO · low', value: oa.by_orbit.LEO },
        { label: 'MEO · medium', value: oa.by_orbit.MEO },
        { label: 'GEO · geostationary', value: oa.by_orbit.GEO },
        { label: 'HEO · elliptical', value: oa.by_orbit.HEO },
    ].map((s, i) => ({ ...s, color: SEGMENT_COLORS[i] }));

    const operator = [
        { label: 'Government', value: oa.by_operator.government },
        { label: 'Commercial', value: oa.by_operator.commercial },
        { label: 'Military', value: oa.by_operator.military },
        { label: 'Academic', value: oa.by_operator.academic },
    ].map((s, i) => ({ ...s, color: SEGMENT_COLORS[i] }));

    const purpose = [...oa.by_purpose]
        .sort((a, b) => b.count - a.count)
        .map(p => ({ label: p.category, value: p.count }));

    return (
        <div style={sectionWrap}>
            <div style={{ display: 'flex', gap: 8 }}>
                {/* "State-operated", not "Active". This is the state's own figure from a
      national source (India's 42 is a Rajya Sabha written reply naming 42
      operational Indian satellites). GCAT counts operational payloads by
      owner state, private operators included, and puts India at 111. Both
      are true; sharing one label made them look like a contradiction. */}
                <StatTile label="State-operated satellites" value={oa.total_active_satellites.toLocaleString()} accent />
                <StatTile label="Registered · UNOOSA" value={oa.registered_objects_unoosa != null ? oa.registered_objects_unoosa.toLocaleString() : ' · '} />
                <StatTile label="Share of global fleet" value={`${oa.global_share_pct}%`} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Card label="By orbit"><Donut segments={orbit} /></Card>
                <Card label="By operator"><Donut segments={operator} /></Card>
            </div>

            <Card label="By purpose · share of the fleet">
                <BarList rows={purpose} share />
            </Card>

            {oa.methodology_note && (
                <p style={{ margin: 0, fontSize: 10, lineHeight: 1.5, color: C.faint, padding: '0 2px' }}>
                    {oa.methodology_note}
                </p>
            )}

            <SourceLinks items={[...oa.total_active_meta.sources, ...oa.registered_meta.sources]} />
        </div>
    );
}
