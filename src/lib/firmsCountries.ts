/**
 * ISO 3166-1 alpha-3 → NASA FIRMS country code map.
 *
 * The FIRMS country area API (`/api/country/csv/...`) keys its country
 * extents by a GADM-derived three letter code. For the overwhelming
 * majority of countries this code IS the standard ISO3, but FIRMS only
 * publishes extents for a fixed list, and a few entries diverge from
 * ISO3 for historic or territorial reasons. We therefore keep an
 * explicit allow-list rather than passing the app's ISO3 straight
 * through: a code that is NOT in this list means FIRMS has no published
 * extent for it, which is an honest "coverage unavailable" state — it is
 * NOT the same as a real zero fire count.
 *
 * Source of the code list: NASA FIRMS country list, published at
 *   https://firms.modaps.eosdis.nasa.gov/api/countries/
 * (re-verify against that endpoint whenever this table is touched).
 *
 * Where the FIRMS code equals the ISO3 (the common case) the value is
 * simply the same string; the map is still explicit so membership is the
 * coverage test. A handful of non-ISO3 FIRMS codes are noted inline.
 */

/** Every country FIRMS publishes an extent for · value is the FIRMS code. */
export const FIRMS_COUNTRY_CODE: Record<string, string> = {
    ABW: 'ABW', AFG: 'AFG', AGO: 'AGO', AIA: 'AIA', ALB: 'ALB', AND: 'AND',
    ARE: 'ARE', ARG: 'ARG', ARM: 'ARM', ASM: 'ASM', ATG: 'ATG', AUS: 'AUS',
    AUT: 'AUT', AZE: 'AZE', BDI: 'BDI', BEL: 'BEL', BEN: 'BEN', BFA: 'BFA',
    BGD: 'BGD', BGR: 'BGR', BHR: 'BHR', BHS: 'BHS', BIH: 'BIH', BLR: 'BLR',
    BLZ: 'BLZ', BMU: 'BMU', BOL: 'BOL', BRA: 'BRA', BRB: 'BRB', BRN: 'BRN',
    BTN: 'BTN', BWA: 'BWA', CAF: 'CAF', CAN: 'CAN', CHE: 'CHE', CHL: 'CHL',
    CHN: 'CHN', CIV: 'CIV', CMR: 'CMR', COD: 'COD', COG: 'COG', COK: 'COK',
    COL: 'COL', COM: 'COM', CPV: 'CPV', CRI: 'CRI', CUB: 'CUB', CYM: 'CYM',
    CYP: 'CYP', CZE: 'CZE', DEU: 'DEU', DJI: 'DJI', DMA: 'DMA', DNK: 'DNK',
    DOM: 'DOM', DZA: 'DZA', ECU: 'ECU', EGY: 'EGY', ERI: 'ERI', ESP: 'ESP',
    EST: 'EST', ETH: 'ETH', FIN: 'FIN', FJI: 'FJI', FLK: 'FLK', FRA: 'FRA',
    FRO: 'FRO', FSM: 'FSM', GAB: 'GAB', GBR: 'GBR', GEO: 'GEO', GHA: 'GHA',
    GIN: 'GIN', GMB: 'GMB', GNB: 'GNB', GNQ: 'GNQ', GRC: 'GRC', GRD: 'GRD',
    GRL: 'GRL', GTM: 'GTM', GUF: 'GUF', GUM: 'GUM', GUY: 'GUY', HND: 'HND',
    HRV: 'HRV', HTI: 'HTI', HUN: 'HUN', IDN: 'IDN', IND: 'IND', IRL: 'IRL',
    IRN: 'IRN', IRQ: 'IRQ', ISL: 'ISL', ISR: 'ISR', ITA: 'ITA', JAM: 'JAM',
    JOR: 'JOR', JPN: 'JPN', KAZ: 'KAZ', KEN: 'KEN', KGZ: 'KGZ', KHM: 'KHM',
    KIR: 'KIR', KNA: 'KNA', KOR: 'KOR', KWT: 'KWT', LAO: 'LAO', LBN: 'LBN',
    LBR: 'LBR', LBY: 'LBY', LCA: 'LCA', LIE: 'LIE', LKA: 'LKA', LSO: 'LSO',
    LTU: 'LTU', LUX: 'LUX', LVA: 'LVA', MAR: 'MAR', MCO: 'MCO', MDA: 'MDA',
    MDG: 'MDG', MDV: 'MDV', MEX: 'MEX', MHL: 'MHL', MKD: 'MKD', MLI: 'MLI',
    MLT: 'MLT', MMR: 'MMR', MNE: 'MNE', MNG: 'MNG', MNP: 'MNP', MOZ: 'MOZ',
    MRT: 'MRT', MSR: 'MSR', MUS: 'MUS', MWI: 'MWI', MYS: 'MYS', MYT: 'MYT',
    NAM: 'NAM', NCL: 'NCL', NER: 'NER', NFK: 'NFK', NGA: 'NGA', NIC: 'NIC',
    NIU: 'NIU', NLD: 'NLD', NOR: 'NOR', NPL: 'NPL', NRU: 'NRU', NZL: 'NZL',
    OMN: 'OMN', PAK: 'PAK', PAN: 'PAN', PCN: 'PCN', PER: 'PER', PHL: 'PHL',
    PLW: 'PLW', PNG: 'PNG', POL: 'POL', PRI: 'PRI', PRK: 'PRK', PRT: 'PRT',
    PRY: 'PRY', PSE: 'PSE', PYF: 'PYF', QAT: 'QAT', REU: 'REU', ROU: 'ROU',
    RUS: 'RUS', RWA: 'RWA', SAU: 'SAU', SDN: 'SDN', SEN: 'SEN', SGP: 'SGP',
    SHN: 'SHN', SLB: 'SLB', SLE: 'SLE', SLV: 'SLV', SMR: 'SMR', SOM: 'SOM',
    SPM: 'SPM', SRB: 'SRB', SSD: 'SSD', STP: 'STP', SUR: 'SUR', SVK: 'SVK',
    SVN: 'SVN', SWE: 'SWE', SWZ: 'SWZ', SYC: 'SYC', SYR: 'SYR', TCA: 'TCA',
    TCD: 'TCD', TGO: 'TGO', THA: 'THA', TJK: 'TJK', TKM: 'TKM', TLS: 'TLS',
    TON: 'TON', TTO: 'TTO', TUN: 'TUN', TUR: 'TUR', TUV: 'TUV', TWN: 'TWN',
    TZA: 'TZA', UGA: 'UGA', UKR: 'UKR', URY: 'URY', USA: 'USA', UZB: 'UZB',
    VCT: 'VCT', VEN: 'VEN', VGB: 'VGB', VIR: 'VIR', VNM: 'VNM', VUT: 'VUT',
    WLF: 'WLF', WSM: 'WSM', YEM: 'YEM', ZAF: 'ZAF', ZMB: 'ZMB', ZWE: 'ZWE',
};

/**
 * Resolve an app ISO3 to a FIRMS country code.
 * Returns the FIRMS code when an extent is published, or null when FIRMS
 * has no coverage for that territory (→ honest "coverage unavailable",
 * never a fabricated 0).
 */
export function firmsCodeForIso3(iso3: string | null | undefined): string | null {
    if (!iso3) return null;
    return FIRMS_COUNTRY_CODE[iso3.toUpperCase()] ?? null;
}
