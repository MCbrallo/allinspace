import type { DossierSource } from './dossierTypes';

/**
 * Canonical registry of every data source cited across the country dossiers.
 *
 * Before this file existed, each `dossierProfiles*.ts` re-declared the same
 * sources locally · with inconsistent years and abbreviations. This is now the
 * single source of truth: every dossier file imports from here.
 *
 * `year` is the publication year of the underlying report (the real edition
 * year), so it matches the report named in `title`. Continuously-updated
 * directories/registries use the year they were last consulted.
 */

// ── Global official statistics ───────────────────────────────────────────────
export const WB: DossierSource = { title: 'World Development Indicators 2023', publisher: 'World Bank', url: 'https://databank.worldbank.org/source/world-development-indicators', year: 2023, tier: 1, quality: 'official_data', supports: 'population, urbanization' };
export const ITU: DossierSource = { title: 'Global Connectivity Report 2023', publisher: 'ITU', url: 'https://datahub.itu.int/', year: 2023, tier: 1, quality: 'official_data', supports: 'internet access %' };
export const UNESCO_LANG: DossierSource = { title: 'UNESCO World Atlas of Languages', publisher: 'UNESCO', url: 'https://en.wal.unige.ch/', year: 2023, tier: 1, quality: 'official_data', supports: 'language diversity' };
export const UNOOSA: DossierSource = { title: 'UNOOSA World Space Agencies', publisher: 'UNOOSA', url: 'https://www.unoosa.org/oosa/en/ourwork/space-agencies.html', year: 2024, tier: 1, quality: 'official_data', supports: 'national space agency registry' };
export const ASTRO_NSL: DossierSource = { title: 'ASTRO National Space Law Database', publisher: 'UNOOSA ASTRO', url: 'https://astro.unoosa.org/', year: 2024, tier: 1, quality: 'official_data', supports: 'national space law and policy' };
export const EUROSTAT: DossierSource = { title: 'Eurostat Population and Social Conditions', publisher: 'Eurostat', url: 'https://ec.europa.eu/eurostat', year: 2024, tier: 1, quality: 'official_data', supports: 'demographics' };
export const ECLAC_DEMO: DossierSource = { title: 'Demographic Observatory LAC 2023', publisher: 'ECLAC (CEPAL)', url: 'https://www.cepal.org/en', year: 2023, tier: 1, quality: 'official_data', supports: 'regional demographics' };
export const STATGREEN: DossierSource = { title: 'Statistics Greenland', publisher: 'Statistics Greenland', url: 'https://stat.gl/', year: 2024, tier: 1, quality: 'official_data', supports: 'Greenland population and connectivity data' };

// ── Press freedom, internet freedom, digital rights ──────────────────────────
export const RSF: DossierSource = { title: 'World Press Freedom Index 2024', publisher: 'Reporters Without Borders', url: 'https://rsf.org/en/index', year: 2024, tier: 2, quality: 'survey_evidence', supports: 'press freedom environment' };
export const FOTN: DossierSource = { title: 'Freedom on the Net 2024', publisher: 'Freedom House', url: 'https://freedomhouse.org/report/freedom-net', year: 2024, tier: 2, quality: 'survey_evidence', supports: 'internet freedom classification' };
export const VDEM: DossierSource = { title: 'Digital Society Project', publisher: 'V-Dem', url: 'https://digitalsocietyproject.org/', year: 2024, tier: 2, quality: 'survey_evidence', supports: 'digital restrictions' };

// ── Trust, values & public-opinion surveys ───────────────────────────────────
export const WVS: DossierSource = { title: 'World Values Survey Wave 7 (2017–2022)', publisher: 'World Values Survey Association', url: 'https://www.worldvaluessurvey.org/', year: 2022, tier: 2, quality: 'survey_evidence', supports: 'institutional trust, social values' };
export const WELLCOME: DossierSource = { title: 'Wellcome Global Monitor 2020', publisher: 'Wellcome Trust', url: 'https://wellcome.org/reports/wellcome-global-monitor/2020', year: 2020, tier: 2, quality: 'survey_evidence', supports: 'trust in science' };
export const REUTERS: DossierSource = { title: 'Digital News Report 2024', publisher: 'Reuters Institute', url: 'https://reutersinstitute.politics.ox.ac.uk/', year: 2024, tier: 2, quality: 'survey_evidence', supports: 'news channel preferences, media trust' };
export const AFROBAROMETER: DossierSource = { title: 'Afrobarometer Round 9', publisher: 'Afrobarometer', url: 'https://www.afrobarometer.org/data/', year: 2023, tier: 2, quality: 'regional_survey', supports: 'institutional trust in Africa' };
export const ARAB_BAROMETER: DossierSource = { title: 'Arab Barometer Wave VIII', publisher: 'Arab Barometer', url: 'https://www.arabbarometer.org/surveys/arab-barometer-wave-viii/', year: 2024, tier: 2, quality: 'regional_survey', supports: 'institutional trust, MENA public attitudes' };
export const ASIAN_BAROMETER: DossierSource = { title: 'Asian Barometer Survey Wave 5', publisher: 'Asian Barometer', url: 'https://asianbarometer.org/', year: 2022, tier: 2, quality: 'regional_survey', supports: 'institutional and democratic trust' };
export const LATINOBAROMETRO: DossierSource = { title: 'Latinobarómetro 2023', publisher: 'Corporación Latinobarómetro', url: 'https://www.latinobarometro.org/', year: 2023, tier: 2, quality: 'regional_survey', supports: 'institutional trust in Latin America' };
export const LAPOP: DossierSource = { title: 'AmericasBarometer 2023', publisher: 'LAPOP', url: 'https://www.vanderbilt.edu/lapop/', year: 2023, tier: 2, quality: 'regional_survey', supports: 'democratic and institutional trust' };
export const PEW_SPACE: DossierSource = { title: 'NASA at 65: Still Popular with the Public', publisher: 'Pew Research Center', url: 'https://www.pewresearch.org/short-reads/2023/07/10/nasa-at-65/', year: 2023, tier: 2, quality: 'survey_evidence', supports: 'US space support public opinion' };
export const PEW_BRA: DossierSource = { title: 'Public Views about Science in Brazil', publisher: 'Pew Research Center', url: 'https://www.pewresearch.org/science/fact-sheet/public-views-about-science-in-brazil/', year: 2020, tier: 2, quality: 'survey_evidence', supports: 'Brazil science and space support' };

// ── Space-sector public support ──────────────────────────────────────────────
export const ESA_SURVEY: DossierSource = { title: 'ESA Space for Europe · Harris Interactive Survey', publisher: 'ESA / Harris Interactive', url: 'https://www.esa.int/Newsroom/Press_Releases/Public_support_for_space', year: 2022, tier: 2, quality: 'survey_evidence', supports: 'European space public support' };
export const EUROBAROMETER: DossierSource = { title: 'Eurobarometer · Space Activities', publisher: 'European Commission', url: 'https://europa.eu/eurobarometer/', year: 2022, tier: 2, quality: 'survey_evidence', supports: 'European public space attitudes' };
export const AFSA: DossierSource = { title: 'African Space Agency / AUC', publisher: 'African Union', url: 'https://africanspaceagency.org/', year: 2024, tier: 1, quality: 'official_data', supports: 'continental space strategy, capabilities' };
export const TASA: DossierSource = { title: 'Taiwan Space Agency (TASA)', publisher: 'TASA', url: 'https://www.tasa.org.tw/', year: 2024, tier: 1, quality: 'official_data', supports: 'space capability' };
export const NADA: DossierSource = { title: 'Space Threat Assessment', publisher: 'CSIS', url: 'https://www.csis.org/analysis/space-threat-assessment-2023', year: 2023, tier: 2, quality: 'survey_evidence', supports: 'DPRK space capability' };

// ── Communities, minorities & culture ────────────────────────────────────────
export const MRG: DossierSource = { title: 'World Directory of Minorities and Indigenous Peoples', publisher: 'Minority Rights Group', url: 'https://minorityrights.org/world-directory/', year: 2023, tier: 3, quality: 'curated_directory', supports: 'minority / indigenous context' };
export const COE: DossierSource = { title: 'European Charter for Regional or Minority Languages', publisher: 'Council of Europe', url: 'https://www.coe.int/en/web/european-charter-regional-or-minority-languages', year: 2024, tier: 1, quality: 'official_data', supports: 'minority languages' };
export const IAU_HERITAGE: DossierSource = { title: 'Portal to the Heritage of Astronomy', publisher: 'IAU / UNESCO', url: 'https://web.astronomicalheritage.net/', year: 2024, tier: 3, quality: 'curated_directory', supports: 'astronomical heritage sites and traditions' };
export const IAU_OAD: DossierSource = { title: 'Astronomy for Development', publisher: 'IAU OAD', url: 'https://astro4dev.org/', year: 2024, tier: 3, quality: 'curated_directory', supports: 'cultural astronomy and outreach' };

// ── Humanitarian & special-status references ─────────────────────────────────
export const UNRWA: DossierSource = { title: 'UNRWA Palestine Statistics', publisher: 'UNRWA', url: 'https://www.unrwa.org/', year: 2024, tier: 1, quality: 'official_data', supports: 'Palestinian refugee population data' };
export const OCHA: DossierSource = { title: 'OCHA Yemen Humanitarian Situation', publisher: 'UN OCHA', url: 'https://www.unocha.org/yemen', year: 2024, tier: 1, quality: 'official_data', supports: 'Yemen conflict and humanitarian context' };
export const UNHCR_SYR: DossierSource = { title: 'UNHCR Syria Response', publisher: 'UNHCR', url: 'https://www.unhcr.org/syria.html', year: 2024, tier: 1, quality: 'official_data', supports: 'Syria conflict displacement context' };
export const ANTARCTIC_TREATY: DossierSource = { title: 'Antarctic Treaty System', publisher: 'Secretariat of the Antarctic Treaty', url: 'https://www.ats.aq/', year: 2024, tier: 1, quality: 'official_law', supports: 'Antarctic governance framework' };
export const SCAR: DossierSource = { title: 'Scientific Committee on Antarctic Research', publisher: 'SCAR', url: 'https://www.scar.org/', year: 2024, tier: 1, quality: 'official_data', supports: 'Antarctic science' };
export const ESA_ARCTIC: DossierSource = { title: 'ESA CryoSat and Arctic/Antarctic EO Programmes', publisher: 'ESA', url: 'https://earth.esa.int/web/guest/missions/esa-eo-missions/cryosat', year: 2024, tier: 1, quality: 'official_data', supports: 'ESA polar observation programme' };
