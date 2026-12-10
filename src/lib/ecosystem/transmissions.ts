// ══════════════════════════════════════════════════════════════════════════════
// SPACE ECOSYSTEM · Transmissions (Bulletin Board / Marketplace Announcements)
// ══════════════════════════════════════════════════════════════════════════════
//
// Short-lived marketing or partnership offers attached to specific
// companies in the COMPANIES dataset. Surfaced by the workspace bulletin
// board. Each entry must reference an existing CompanyDef.id.

import type { TransmissionDef } from './types';

export const TRANSMISSIONS: TransmissionDef[] = [
    {
        id: 'tx-001',
        companyId: 'spacex',
        sectorId: 'launch',
        title: 'Rideshare Capacity Available — Q4 2026',
        message: 'SpaceX Transporter-14 rideshare mission has remaining capacity for payloads up to 200 kg to SSO. Competitive pricing for cubesat and microsatellite deployers.',
        type: 'offering',
        contactUrl: 'https://www.spacex.com/rideshare/',
        postedDate: '2026-03-28',
        promoted: true,
    },
    {
        id: 'tx-002',
        companyId: 'planet',
        sectorId: 'earth_observation',
        title: 'New Daily Basemap API Now Available',
        message: 'Planet\'s Basemaps API now delivers cloud-free, analysis-ready mosaics updated daily at 3m resolution. Available for agricultural monitoring and supply chain verification.',
        type: 'announcement',
        contactUrl: 'https://www.planet.com/products/basemaps/',
        postedDate: '2026-04-01',
        promoted: true,
    },
    {
        id: 'tx-003',
        companyId: 'ksat',
        sectorId: 'ground_comms',
        title: 'Polar Ground Station Slots — Svalbard',
        message: 'KSAT has X-band and S-band antenna slots available at Svalbard for LEO satellite operators. Ideal for polar-orbiting missions requiring up to 14 passes per day.',
        type: 'offering',
        contactUrl: 'https://www.ksat.no/contact',
        postedDate: '2026-03-20',
    },
    {
        id: 'tx-004',
        companyId: 'york_space',
        sectorId: 'manufacturing',
        title: 'S-CLASS Bus: Rapid Delivery Program',
        message: 'York Space Systems is offering its S-CLASS satellite bus with 12-month delivery for constellation customers. Standardized design supports optical, SAR, and communications payloads.',
        type: 'offering',
        contactUrl: 'https://www.yorkspacesystems.com',
        postedDate: '2026-03-15',
    },
    {
        id: 'tx-005',
        companyId: 'axiom',
        sectorId: 'deep_space',
        title: 'Private Astronaut Mission 5 — Crew Slots Open',
        message: 'Axiom Space is now accepting applications for Ax-5, its fifth private mission to the International Space Station. Flight duration: 10+ days in orbit.',
        type: 'offering',
        contactUrl: 'https://www.axiomspace.com/missions',
        postedDate: '2026-04-02',
        promoted: true,
    },
    {
        id: 'tx-006',
        companyId: 'iceye',
        sectorId: 'earth_observation',
        title: 'SAR Monitoring for Insurance Sector',
        message: 'ICEYE is offering its flood and wildfire monitoring analytics platform to insurance underwriters. Near-real-time change detection with revisit times under 24 hours.',
        type: 'offering',
        contactUrl: 'https://www.iceye.com/insurance',
        postedDate: '2026-03-25',
    },
    {
        id: 'tx-007',
        companyId: 'astroscale',
        sectorId: 'deep_space',
        title: 'Seeking Partners: End-of-Life Servicing Contracts',
        message: 'Astroscale is building partnerships with GEO operators interested in end-of-life satellite deorbiting and relocation services. Contact us for long-term servicing agreements.',
        type: 'seeking',
        contactUrl: 'https://astroscale.com/contact',
        postedDate: '2026-03-10',
    },
    {
        id: 'tx-008',
        companyId: 'rocketlab',
        sectorId: 'launch',
        title: 'Electron — Dedicated Small-Sat Launches from LC-2',
        message: 'Rocket Lab is scheduling dedicated Electron launches from Launch Complex 2 in Wallops, Virginia for U.S. government and commercial small-sat customers. ITAR-free heritage vehicles available from LC-1B in New Zealand.',
        type: 'offering',
        contactUrl: 'https://www.rocketlabusa.com/launch/electron/',
        postedDate: '2026-04-03',
    },
];
