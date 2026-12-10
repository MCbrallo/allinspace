// ═══════════════════════════════════════════════════════════════════
// SOUTH KOREA (KARI/KASA) Complete Launch Manifest 2016-2026
// All Nuri (KSLV-II) launches
// Sources: KARI/KASA, SpaceflightNow
// ═══════════════════════════════════════════════════════════════════

import type { LaunchLogEntry } from '../spaceEnvironmentTypes';

/* ── 2016-2020: No domestic launches ─────────────────────────── */
export const KOR_MANIFEST_2016: LaunchLogEntry[] = [];
export const KOR_MANIFEST_2017: LaunchLogEntry[] = [];
export const KOR_MANIFEST_2018: LaunchLogEntry[] = [
    { date: "2018-11-28", vehicle: "KSLV 2 TLV", mission: "Test Flight", payload: "Test Flight", orbit: "Sub", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/a00842a0-ba6d-486e-a296-429e9943ac44/" },
];

/* ── 2022 (1 launch) ─────────────────────────────────────────── */
export const KOR_MANIFEST_2022: LaunchLogEntry[] = [
    { date: "2022-06-21", vehicle: "Nuri", mission: "Flight Test 2", payload: "Flight Test 2", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/69f95edd-9075-4176-a9a1-103b7863d5e6/" },
];

/* ── 2023 (1 launch) ─────────────────────────────────────────── */
export const KOR_MANIFEST_2023: LaunchLogEntry[] = [
    { date: "2023-05-25", vehicle: "Nuri", mission: "NEXTSat-2 & SNIPE", payload: "NEXTSat-2 & SNIPE", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/dc967d5c-7eb0-426c-8d70-f23dad6c0176/" },
];

/* ── 2024 (0 domestic launches) ──────────────────────────────── */
export const KOR_MANIFEST_2024: LaunchLogEntry[] = [];

/* ── 2026 YTD (0 domestic launches) ──────────────────────────── */
export const KOR_MANIFEST_2026: LaunchLogEntry[] = [
    { date: "2026-09-30", vehicle: "Nuri", mission: "NeonSat-2 to 6", payload: "NeonSat-2 to 6", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/e0741415-6c63-4236-9736-24a6c04485bc/" },
];

export const KOR_MANIFEST_2025: LaunchLogEntry[] = [
    { date: "2025-11-26", vehicle: "Nuri", mission: "CAS500-3", payload: "CAS500-3", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/5c7280f6-b793-4899-a6fe-1d274ed46493/" },
];

export const KOR_MANIFEST_2019: LaunchLogEntry[] = [
];
export const KOR_MANIFEST_2020: LaunchLogEntry[] = [
];
export const KOR_MANIFEST_2021: LaunchLogEntry[] = [
    { date: "2021-10-21", vehicle: "Nuri", mission: "Flight Test", payload: "Flight Test", orbit: "SSO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/1f79ce8e-dabc-4287-bb59-2a40f567c4e4/" },
];
