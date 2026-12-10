/**
 * countrySpaceTerms · the set of phrases that count as "about this
 * country's space activity" for the dossier news feed.
 *
 * The old feed query was just `"<name> space"` and the API only kept
 * articles whose title or URL literally contained `<name>`. That is far
 * too strict: a France story almost always reads "CNES", "Arianespace",
 * "Ariane 6" or "Kourou", never the bare word "France". So most
 * countries showed an empty feed.
 *
 * Here we expand each country into the terms a relevant headline would
 * actually carry — the country name, demonyms, the national space
 * agency, and the major national space companies / launch vehicles —
 * so the API can match ANY of them. The helper is intentionally a
 * curated map for the space-active states (where a country-specific
 * feed is meaningful) plus a name-only fallback for everyone else.
 */

interface CountryTerms {
    /** Country name + demonym(s). */
    names: string[];
    /** National space agencies (acronyms + expansions worth matching). */
    agencies?: string[];
    /** Major national space companies / operators / launch vehicles. */
    companies?: string[];
}

/* Curated for the space-active states · keyed by ISO3. Lower-cased on
 * read, so entries can stay readable. Demonyms included because RSS
 * titles say "Indian rocket" more often than "India rocket". */
const TERMS: Record<string, CountryTerms> = {
    USA: { names: ['united states', 'u.s.', 'american', 'america'], agencies: ['NASA', 'Space Force', 'NOAA', 'NRO'], companies: ['SpaceX', 'Starlink', 'Starship', 'Falcon 9', 'Falcon Heavy', 'Blue Origin', 'New Glenn', 'ULA', 'Vulcan', 'Rocket Lab', 'Boeing', 'Lockheed Martin', 'Northrop Grumman', 'Firefly Aerospace', 'Sierra Space', 'Relativity Space', 'Maxar', 'Planet Labs', 'Intuitive Machines', 'Axiom Space', 'Astrobotic'] },
    RUS: { names: ['russia', 'russian'], agencies: ['Roscosmos'], companies: ['Soyuz', 'Progress', 'Angara', 'Proton', 'Glonass', 'Energia', 'Khrunichev'] },
    CHN: { names: ['china', 'chinese'], agencies: ['CNSA'], companies: ['Long March', 'CASC', 'CASIC', 'Tiangong', 'Shenzhou', 'Chang’e', 'Galactic Energy', 'LandSpace', 'Zhuque', 'iSpace', 'Space Pioneer', 'CAS Space', 'BeiDou', 'Tianzhou', 'Tianwen'] },
    FRA: { names: ['france', 'french'], agencies: ['CNES'], companies: ['Arianespace', 'Ariane 6', 'Ariane', 'Vega', 'Kourou', 'Eutelsat', 'Thales Alenia', 'ArianeGroup', 'Exotrail', 'Latitude', 'Loft Orbital', 'U-Space'] },
    DEU: { names: ['germany', 'german'], agencies: ['DLR'], companies: ['OHB', 'Rocket Factory Augsburg', 'Isar Aerospace', 'Spectrum rocket', 'HyImpulse', 'The Exploration Company', 'Mynaric'] },
    GBR: { names: ['united kingdom', 'britain', 'british', 'uk space'], agencies: ['UK Space Agency', 'UKSA'], companies: ['OneWeb', 'Skyrora', 'Orbex', 'SaxaVord', 'Reaction Engines', 'Inmarsat', 'Surrey Satellite', 'Spire Global'] },
    ITA: { names: ['italy', 'italian'], agencies: ['ASI'], companies: ['Avio', 'Vega', 'Vega-C', 'Leonardo', 'Thales Alenia Space', 'D-Orbit', 'Telespazio', 'Sitael'] },
    JPN: { names: ['japan', 'japanese'], agencies: ['JAXA'], companies: ['H3', 'H-IIA', 'Mitsubishi Heavy', 'ispace', 'Astroscale', 'Epsilon', 'Interstellar Technologies', 'Synspective'] },
    IND: { names: ['india', 'indian'], agencies: ['ISRO', 'IN-SPACe'], companies: ['PSLV', 'GSLV', 'LVM3', 'Chandrayaan', 'Aditya', 'Gaganyaan', 'Skyroot', 'Agnikul', 'Pixxel', 'Dhruva Space'] },
    KOR: { names: ['south korea', 'korea', 'korean'], agencies: ['KASA', 'KARI'], companies: ['Nuri', 'KSLV', 'Innospace', 'Perigee Aerospace', 'Hanwha'] },
    CAN: { names: ['canada', 'canadian'], agencies: ['CSA', 'Canadian Space Agency'], companies: ['MDA', 'Canadarm', 'Telesat', 'NorthStar'] },
    ISR: { names: ['israel', 'israeli'], agencies: ['ISA'], companies: ['Shavit', 'SpaceIL', 'Beresheet', 'Spacecom', 'Amos satellite'] },
    IRN: { names: ['iran', 'iranian'], agencies: ['ISA Iran'], companies: ['Simorgh', 'Qased', 'Safir', 'Zuljanah'] },
    BRA: { names: ['brazil', 'brazilian'], agencies: ['AEB'], companies: ['Alcantara', 'VLS', 'Visiona'] },
    ARE: { names: ['united arab emirates', 'uae', 'emirati'], agencies: ['UAE Space Agency', 'MBRSC'], companies: ['Hope probe', 'Rashid rover', 'Yahsat', 'Thuraya', 'Space42'] },
    AUS: { names: ['australia', 'australian'], agencies: ['Australian Space Agency'], companies: ['Gilmour Space', 'Eris rocket', 'Fleet Space', 'Myriota'] },
    NZL: { names: ['new zealand'], companies: ['Rocket Lab', 'Electron', 'Mahia', 'Neutron rocket'] },
    UKR: { names: ['ukraine', 'ukrainian'], agencies: ['SSAU'], companies: ['Zenit', 'Cyclone', 'Yuzhmash', 'Firefly Aerospace'] },
    ESP: { names: ['spain', 'spanish'], agencies: ['AEE', 'INTA'], companies: ['PLD Space', 'Miura 1', 'Miura 5', 'Hisdesat', 'Hispasat', 'Elecnor Deimos', 'Sener', 'GMV', 'PangeaAero', 'Pangea Aerospace', 'Orbital Paradigm'] },
    LUX: { names: ['luxembourg'], agencies: ['Luxembourg Space Agency'], companies: ['SES satellites', 'Intelsat', 'Spire Global'] },
    SWE: { names: ['sweden', 'swedish'], agencies: ['SNSA'], companies: ['Esrange', 'OHB Sweden'] },
    NOR: { names: ['norway', 'norwegian'], agencies: ['Norwegian Space Agency'], companies: ['Andøya Spaceport', 'KSAT'] },
    KAZ: { names: ['kazakhstan'], companies: ['Baikonur'] },
    POL: { names: ['poland', 'polish'], agencies: ['POLSA'], companies: ['Creotech', 'SatRevolution', 'ICEYE Poland'] },
    FIN: { names: ['finland', 'finnish'], companies: ['ICEYE', 'Kuva Space'] },
    NLD: { names: ['netherlands', 'dutch'], agencies: ['NSO'], companies: ['Airbus Netherlands', 'ISISpace', 'Hyperion Technologies'] },
    ARG: { names: ['argentina', 'argentine'], agencies: ['CONAE'], companies: ['SAOCOM', 'Satellogic', 'Tronador'] },
    TUR: { names: ['turkey', 'türkiye', 'turkish'], agencies: ['TUA', 'Turkish Space Agency'], companies: ['Türksat', 'Roketsan', 'Deltav'] },
    PRT: { names: ['portugal', 'portuguese'], agencies: ['Portugal Space'], companies: ['Santa Maria spaceport', 'CEiiA'] },
    BEL: { names: ['belgium', 'belgian'], companies: ['Aerospacelab', 'Redwire Space Europe'] },
    CHE: { names: ['switzerland', 'swiss'], companies: ['ClearSpace', 'Beyond Gravity', 'Astrocast'] },
};

/** Title-cased country name fallback for ISO3s not in the curated map. */
function fallbackTerms(name: string): CountryTerms {
    return { names: [name] };
}

/**
 * Build the de-duplicated lower-case term list for a country. Used both
 * to construct the news query and (server-side) to relax the match.
 */
export function spaceTermsFor(iso3: string, name: string): string[] {
    const t = TERMS[iso3?.toUpperCase()] ?? fallbackTerms(name);
    const all = [...t.names, ...(t.agencies ?? []), ...(t.companies ?? [])];
    if (!all.some(s => s.toLowerCase() === name.toLowerCase())) all.unshift(name);
    return Array.from(new Set(all.map(s => s.trim().toLowerCase()).filter(Boolean)));
}
