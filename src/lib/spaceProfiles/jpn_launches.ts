// ═══════════════════════════════════════════════════════════════════
// JAPAN (JAXA/MHI) Complete Launch Manifest 2016-2026
// All H-IIA, H-IIB, H3, Epsilon launches
// Sources: JAXA, MHI, NASASpaceFlight
// ═══════════════════════════════════════════════════════════════════

import type { LaunchLogEntry } from '../spaceEnvironmentTypes';

/* ── 2016 (4 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2016: LaunchLogEntry[] = [
    { date: "2016-02-17", vehicle: "H-IIA", mission: "Astro-H (Hitomi)", payload: "Astro-H (Hitomi)", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/f1468f52-11d3-4e50-8a25-68628dc1743a/" },
    { date: "2016-11-02", vehicle: "H-IIA", mission: "Himawari-9", payload: "Himawari-9", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/03b1016f-0823-46f9-85d8-8383aeb02f02/" },
    { date: "2016-12-09", vehicle: "H-IIB", mission: "Kounotori 6 (HTV-6)", payload: "Kounotori 6 (HTV-6)", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/8c03f757-0e93-46b8-8c50-b23d6e8c3469/" },
    { date: "2016-12-20", vehicle: "Epsilon", mission: "ERG (Exploration of energization and Radiation in Geospace)", payload: "ERG (Exploration of energization and Radiation in Geospace)", orbit: "Elliptical", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/abb2b8b8-c03e-435e-b501-4fd04609164c/" },
];

/* ── 2017 (6 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2017: LaunchLogEntry[] = [
    { date: "2017-01-14", vehicle: "SS-520", mission: "TRICOM-1", payload: "TRICOM-1", orbit: "LEO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/decf3c30-a1af-46dd-a016-559af24e259b/" },
    { date: "2017-01-24", vehicle: "H-IIA", mission: "DSN 2 (Kirameki 2)", payload: "DSN 2 (Kirameki 2)", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/08a30217-344b-4d5e-85ff-c62b1b25643c/" },
    { date: "2017-03-17", vehicle: "H-IIA", mission: "IGS Radar 5", payload: "IGS Radar 5", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/a2bc4f36-bdbd-4daf-9663-9382bc11f0cb/" },
    { date: "2017-06-01", vehicle: "H-IIA", mission: "Michibiki 2 (QZS-2)", payload: "Michibiki 2 (QZS-2)", orbit: "GSTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/d68320e6-6584-4d0b-8da0-71e978d5b8cf/" },
    { date: "2017-07-30", vehicle: "MOMO v0", mission: "1st Test Flight", payload: "1st Test Flight", orbit: "Sub", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/5d6245e1-4b75-46bd-b2be-7f934341fb8a/" },
    { date: "2017-08-19", vehicle: "H-IIA", mission: "Michibiki 3 (QZS-3)", payload: "Michibiki 3 (QZS-3)", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/cd66cc77-f993-4a9d-ad42-fd164b20a35a/" },
    { date: "2017-10-09", vehicle: "H-IIA", mission: "Michibiki 4 (QZS-4)", payload: "Michibiki 4 (QZS-4)", orbit: "GSTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/2dd0f8af-5182-4a97-b8b4-4846983ddf59/" },
    { date: "2017-12-23", vehicle: "H-IIA", mission: "GCOM-C1 & SLATS", payload: "GCOM-C1 & SLATS", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/7bfb6154-84c3-411e-99e0-f9cf1ddc156d/" },
];

/* ── 2018 (6 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2018: LaunchLogEntry[] = [
    { date: "2018-01-17", vehicle: "Epsilon", mission: "ASNARO-2", payload: "ASNARO-2", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/200c0195-a31a-4e1e-98c5-3647cccbd940/" },
    { date: "2018-02-03", vehicle: "SS-520", mission: "TRICOM-1R", payload: "TRICOM-1R", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/bcc303eb-0a53-4b95-bbb2-a0296cca2f2a/" },
    { date: "2018-02-27", vehicle: "H-IIA", mission: "IGS Optical 6", payload: "IGS Optical 6", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/50fbc68f-5db2-4b11-99fc-0f778697139a/" },
    { date: "2018-06-12", vehicle: "H-IIA", mission: "IGS Radar 6", payload: "IGS Radar 6", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/d3b5bc49-e977-4b63-b17f-09b507af50aa/" },
    { date: "2018-06-29", vehicle: "MOMO v0", mission: "Launch 2", payload: "Launch 2", orbit: "Sub", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/3a09a678-46ef-4876-be1a-fd8068192a40/" },
    { date: "2018-09-22", vehicle: "H-IIB", mission: "Kounotori 7 (HTV-7)", payload: "Kounotori 7 (HTV-7)", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/fd7442f0-a98b-4abd-b48f-5f874ad2997e/" },
    { date: "2018-10-29", vehicle: "H-IIA", mission: "KhalifaSat & GOSAT-2", payload: "KhalifaSat & GOSAT-2", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/7132c569-0eac-46da-a013-73a488d27e1d/" },
];

/* ── 2019 (3 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2019: LaunchLogEntry[] = [
    { date: "2019-01-18", vehicle: "Epsilon", mission: "RAPIS-1 & others", payload: "RAPIS-1 & others", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/6ea10d01-2ae8-417e-b920-3f042056d486/" },
    { date: "2019-05-04", vehicle: "MOMO v0", mission: "Flight 3", payload: "Flight 3", orbit: "Sub", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/a1709ba1-057e-41e3-804c-5cca36b412c5/" },
    { date: "2019-07-27", vehicle: "MOMO v0", mission: "Flight 4", payload: "Flight 4", orbit: "Sub", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/2fd9bc54-8b78-4b23-962c-72acb4967d40/" },
    { date: "2019-09-24", vehicle: "H-IIB", mission: "Kounotori 8 (HTV-8)", payload: "Kounotori 8 (HTV-8)", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/3b901da4-e396-437e-aa16-63593c4dec40/" },
];

/* ── 2020 (4 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2020: LaunchLogEntry[] = [
    { date: "2020-02-09", vehicle: "H-IIA", mission: "IGS Optical 7", payload: "IGS Optical 7", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/7614f1a3-2ffe-4334-82b1-58aab43fe6d6/" },
    { date: "2020-05-20", vehicle: "H-IIB", mission: "Kounotori 9 (HTV-9)", payload: "Kounotori 9 (HTV-9)", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/0d178574-7b2c-456b-97f8-bbb5532248ad/" },
    { date: "2020-06-13", vehicle: "MOMO v0", mission: "Flight 5", payload: "Flight 5", orbit: "Sub", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/ac65e6af-5bdf-4f22-a00f-65f960b380fd/" },
    { date: "2020-07-19", vehicle: "H-IIA", mission: "Hope (Emirates Mars Mission)", payload: "Hope (Emirates Mars Mission)", orbit: "Helio-N/A", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/42370bdb-db93-4212-bda6-d91c177b2ea6/" },
    { date: "2020-11-29", vehicle: "H-IIA", mission: "JDRS-1", payload: "JDRS-1", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/3f8dd709-4231-49ca-aa9f-694a2c0c107f/" },
];

/* ── 2021 (3 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2021: LaunchLogEntry[] = [
    { date: "2021-07-03", vehicle: "MOMO v1", mission: "Flight 7", payload: "Flight 7", orbit: "Sub", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/504ba71a-bf09-48f1-9346-48c3d79e580b/" },
    { date: "2021-07-31", vehicle: "MOMO v1", mission: "Flight 6", payload: "Flight 6", orbit: "Sub", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/e3f345de-b866-4989-b2c2-edccf4305324/" },
    { date: "2021-10-26", vehicle: "H-IIA", mission: "QZS-1R", payload: "QZS-1R", orbit: "GSTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/56e548c8-ff60-4cf5-bc60-d50a546a6a79/" },
    { date: "2021-11-09", vehicle: "Epsilon", mission: "RAISE-2 & others", payload: "RAISE-2 & others", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/bc321d24-1c15-47e1-a966-497f1ca9dff2/" },
    { date: "2021-12-22", vehicle: "H-IIA", mission: "Inmarsat-6 F1", payload: "Inmarsat-6 F1", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/e7f1ab18-908c-46b0-a16d-7deb6a52a8c1/" },
];

/* ── 2022 (1 launch) ─────────────────────────────────────────── */
export const JPN_MANIFEST_2022: LaunchLogEntry[] = [
    { date: "2022-10-12", vehicle: "Epsilon", mission: "RAISE-3 & others", payload: "RAISE-3 & others", orbit: "SSO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/1017c305-e50d-4a0f-8414-f7220d36e332/" },
];

/* ── 2023 (2 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2023: LaunchLogEntry[] = [
    { date: "2023-01-26", vehicle: "H-IIA", mission: "IGS Radar 7", payload: "IGS Radar 7", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/00af0700-46de-4438-bbc3-09b6c0721ee9/" },
    { date: "2023-03-07", vehicle: "H3-22", mission: "ALOS-3 (Maiden flight)", payload: "ALOS-3 (Maiden flight)", orbit: "SSO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/13439df6-e99b-42b3-ab82-c0a8a2afe4d1/" },
    { date: "2023-09-06", vehicle: "H-IIA", mission: "XRISM & SLIM", payload: "XRISM & SLIM", orbit: "LO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/2ba0b63c-e5f6-4899-b588-387c7c8e71ca/" },
];

/* ── 2024 (3 launches) ───────────────────────────────────────── */
export const JPN_MANIFEST_2024: LaunchLogEntry[] = [
    { date: "2024-01-12", vehicle: "H-IIA", mission: "IGS Optical 8", payload: "IGS Optical 8", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/46f4ff24-443b-46e3-b90d-ebae5dcdef37/" },
    { date: "2024-02-17", vehicle: "H3-22", mission: "VEP 4, CE-SAT-1E & TIRSAT", payload: "VEP 4, CE-SAT-1E & TIRSAT", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/71514e1b-5411-40b9-a0bf-a711f7e335d8/" },
    { date: "2024-03-13", vehicle: "KAIROS", mission: "Maiden Flight", payload: "Maiden Flight", orbit: "SSO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/9633c43d-c951-4e6d-be7a-dadd74f99734/" },
    { date: "2024-07-01", vehicle: "H3-22", mission: "Advanced Land Observing Satellite-4 (ALOS-4)", payload: "Advanced Land Observing Satellite-4 (ALOS-4)", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/a89737b0-4c09-4b4d-92f5-98730664eade/" },
    { date: "2024-09-26", vehicle: "H-IIA", mission: "IGS Radar 8", payload: "IGS Radar 8", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/ca78b818-63d5-4280-853e-478db107b022/" },
    { date: "2024-11-04", vehicle: "H3-22", mission: "DSN 3 (Kirameki 3)", payload: "DSN 3 (Kirameki 3)", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/aa429cd7-a947-430a-9956-72dff1ab9c60/" },
    { date: "2024-12-18", vehicle: "KAIROS", mission: "Flight 2", payload: "Flight 2", orbit: "SSO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/2baf1b13-6159-4640-864d-7959f9bfe978/" },
];

/* ── 2026 (3 launches — full year) ────────────────────────────── */
export const JPN_MANIFEST_2026: LaunchLogEntry[] = [
    { date: "2026-03-05", vehicle: "KAIROS", mission: "Flight 3", payload: "Flight 3", orbit: "SSO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/cd4bb934-0652-4425-9a5c-bbe5e467ade4/" },
    { date: "2026-06-10", vehicle: "H3-30", mission: "H3-30 Test Flight", payload: "H3-30 Test Flight", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/e1a3b702-464f-435d-8c1f-ade9be196b77/" },
    { date: "2026-07-31", vehicle: "H3-24", mission: "HTV-X2", payload: "HTV-X2", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/a2234679-5efe-4a00-9aff-cf82dbac22b0/" },
    { date: "2026-10-31", vehicle: "H3-24", mission: "Martian Moon eXplorer (MMX)", payload: "Martian Moon eXplorer (MMX)", orbit: "Mars", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/69ebbcd2-b257-4070-9ef9-21e7d1f8a883/" },
    { date: "2026-12-31", vehicle: "Epsilon S", mission: "JV-LOTUSat-1", payload: "JV-LOTUSat-1", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/cb0c27fd-496c-4f74-aa04-9c0e5af33e3c/" },
    { date: "2026-12-31", vehicle: "H3-22", mission: "ETS-9", payload: "ETS-9", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/ac02da00-6e8b-45a0-b829-09d614891e6a/" },
    { date: "2026-12-31", vehicle: "H3-22", mission: "Michibiki 7 (QZS-7)", payload: "Michibiki 7 (QZS-7)", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/b89ab080-66c3-4831-85a9-38d85da71d30/" },
    { date: "2026-12-31", vehicle: "H3-24", mission: "HTV-X3", payload: "HTV-X3", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/be50d3a3-1385-4371-a4dd-d7ab4969be59/" },
    { date: "2026-12-31", vehicle: "H3-24", mission: "Lunar Polar Exploration Mission (LUPEX)", payload: "Lunar Polar Exploration Mission (LUPEX)", orbit: "LO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/3a4dc969-d264-48a1-b113-bf69a798a5c4/" },
];

export const JPN_MANIFEST_2025: LaunchLogEntry[] = [
    { date: "2025-02-02", vehicle: "H3-22", mission: "Michibiki 6 (QZS-6)", payload: "Michibiki 6 (QZS-6)", orbit: "GTO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/0680d9c6-8b90-405e-bbe0-167cd48e36bb/" },
    { date: "2025-06-28", vehicle: "H-IIA", mission: "GOSAT-GW (Ibuki GW)", payload: "GOSAT-GW (Ibuki GW)", orbit: "SSO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/87d3fde4-e6f6-4e8b-bc9a-d5c28915acb3/" },
    { date: "2025-10-26", vehicle: "H3-24", mission: "HTV-X1", payload: "HTV-X1", orbit: "LEO", outcome: 'success', source_url: "https://ll.thespacedevs.com/2.2.0/launch/8c2412ae-fbef-443f-aae8-db538f38eec6/" },
    { date: "2025-12-22", vehicle: "H3-22", mission: "Michibiki 5 (QZS-5)", payload: "Michibiki 5 (QZS-5)", orbit: "GSTO", outcome: 'failure', source_url: "https://ll.thespacedevs.com/2.2.0/launch/dc1b1aea-7a5f-4b39-9df5-1fd38dd670cf/" },
];
