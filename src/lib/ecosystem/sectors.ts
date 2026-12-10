// ══════════════════════════════════════════════════════════════════════════════
// SPACE ECOSYSTEM · Sector Catalogue
// ══════════════════════════════════════════════════════════════════════════════
//
// The five top-level sectors used to classify every CompanyDef.sectorId.
// Keep this list short and stable. Adding a sector means re-tagging every
// company entry, so coordinate that change with a curation pass.

import { Rocket, Cpu, Globe, Radio, FlaskConical } from 'lucide-react';
import type { SectorDef } from './types';

export const SECTORS: SectorDef[] = [
    { id: 'launch', label: 'Launch & Propulsion', color: '#DC2626', icon: Rocket, description: 'Companies designing, manufacturing, and operating launch vehicles to deliver payloads into orbit.' },
    { id: 'manufacturing', label: 'Satellite Manufacturing', color: '#3B82F6', icon: Cpu, description: 'Firms building satellite buses, payloads, and integrated spacecraft for commercial and government clients.' },
    { id: 'earth_observation', label: 'Earth Observation & Data', color: '#10B981', icon: Globe, description: 'Operators of imaging constellations and analytics platforms that monitor the planet from orbit.' },
    { id: 'ground_comms', label: 'Ground Segment & Comms', color: '#F59E0B', icon: Radio, description: 'Providers of ground station networks, satellite internet, and space-to-ground communication infrastructure.' },
    { id: 'deep_space', label: 'Deep Space & R&D', color: '#8B5CF6', icon: FlaskConical, description: 'Organizations focused on beyond-Earth exploration, in-space servicing, and fundamental space research.' },
];
