/**
 * scripts/enrich_scientists.js
 *
 * Enrich `people.notable_scientists` for countries where the dossier
 * audit identified the field as systematically subreported. We append
 * widely-documented historical figures with brief, factual roles.
 *
 * The dossier is the authority · we only ADD entries (never replace)
 * and de-duplicate by name so re-running the script is safe.
 *
 * Sources used (general public knowledge, cross-checked against the
 * agencies the figures worked for):
 *   NASA agency rosters, NASA history office, ISRO bio archive,
 *   JAXA bios, ASI bios, CNES bios, Nobel Prize records, UNESCO bios.
 */

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'src', 'lib', 'database', 'audited_dump.json');

const enrichments = {
    USA: [
        { name: 'Katherine Johnson',     role: 'Mathematician at NASA Langley; trajectory calculations for Mercury and Apollo missions', years_active: '1953-1986' },
        { name: 'Margaret Hamilton',     role: 'Director of Apollo Guidance Computer software at MIT Instrumentation Laboratory',         years_active: '1961-1972' },
        { name: 'Gene Kranz',            role: 'NASA Flight Director during Mercury, Gemini and Apollo programmes',                       years_active: '1962-1994' },
        { name: 'Chris Kraft',           role: 'Founder of NASA Mission Control and the first NASA Flight Director',                      years_active: '1958-1982' },
        { name: 'Maxime Faget',          role: 'Designer of the Mercury capsule and key contributor to Gemini, Apollo and the Shuttle',   years_active: '1958-1981' },
        { name: 'Carl Sagan',            role: 'Planetary scientist; investigator on Mariner, Viking and Voyager missions',               years_active: '1962-1996' },
    ],
    RUS: [
        { name: 'Konstantin Tsiolkovsky', role: 'Pioneer of theoretical astronautics; published the rocket equation in 1903',             years_active: '1896-1935' },
        { name: 'Vasily Mishin',          role: 'Successor to Korolev as Chief Designer of OKB-1; led the N1 lunar programme',            years_active: '1946-1974' },
        { name: 'Mikhail Tikhonravov',    role: 'Designer behind Sputnik 1 and early crewed spacecraft concepts',                         years_active: '1946-1974' },
        { name: 'Boris Chertok',          role: 'Deputy Chief Designer at OKB-1; pioneer of spacecraft control systems',                  years_active: '1946-2011' },
    ],
    CHN: [
        { name: 'Wang Yongzhi',       role: 'Chief Designer of the Shenzhou crewed spaceflight programme',                                years_active: '1992-2012' },
        { name: 'Ren Xinmin',         role: 'Father of Chinese liquid-propellant rockets; chief designer of Long March 1',                years_active: '1957-2017' },
        { name: 'Ouyang Ziyuan',      role: 'Chief scientist of the Chinese lunar exploration programme (Chang‘e)',                  years_active: '1990s-present' },
        { name: 'Wu Weiren',          role: 'Chief designer of the Chinese lunar exploration programme',                                  years_active: '2004-present' },
    ],
    JPN: [
        { name: 'Junichiro Kawaguchi', role: 'Project manager of the Hayabusa asteroid sample return mission',                            years_active: '1980s-2010s' },
        { name: 'Makoto Yoshikawa',    role: 'Mission manager of the Hayabusa2 asteroid sample return mission',                           years_active: '1990s-2020s' },
        { name: 'Hitoshi Kuninaka',    role: 'Ion propulsion lead for Hayabusa and Hayabusa2',                                            years_active: '1985-present' },
    ],
    DEU: [
        { name: 'Johannes Winkler', role: 'Founder of the Verein für Raumschiffahrt; launched the first European liquid-fuel rocket', years_active: '1928-1933' },
        { name: 'Walter Hohmann',   role: 'Theorist of orbital transfer manoeuvres; the Hohmann transfer is named after him',             years_active: '1920s' },
        { name: 'Reimar Lüst', role: 'Astrophysicist; Director General of ESA from 1984 to 1990',                                     years_active: '1960s-1990' },
    ],
    FRA: [
        { name: 'Pierre Auger',     role: 'Cosmic ray physicist; key figure in the founding of ESRO and ESA',                             years_active: '1930s-1990' },
        { name: 'André Lebeau', role: 'Atmospheric physicist; President of CNES in 1995 to 1996',                                     years_active: '1960s-1996' },
        { name: 'Jacques Blamont', role: 'Chief Scientist of CNES; pioneer of upper-atmosphere and planetary research',                   years_active: '1960-2020' },
    ],
    ITA: [
        { name: 'Giuseppe Colombo',  role: 'Celestial mechanics expert; conceived the Mercury gravity assist used by Mariner 10 and BepiColombo', years_active: '1950s-1984' },
        { name: 'Bruno Rossi',       role: 'X-ray astronomy pioneer; co-discoverer of the cosmic X-ray background',                       years_active: '1930s-1993' },
        { name: 'Riccardo Giacconi', role: 'Nobel laureate 2002 for X-ray astronomy; first director of the Space Telescope Science Institute', years_active: '1960s-2018' },
    ],
    IND: [
        { name: 'Homi J. Bhabha', role: 'Founder of the Indian nuclear and space programme; first chairman of TIFR',                      years_active: '1945-1966' },
        { name: 'U. R. Rao',      role: 'Chairman of ISRO from 1984 to 1994; led India’s first satellite Aryabhata',                 years_active: '1972-2017' },
        { name: 'K. Sivan',       role: 'Chairman of ISRO during Chandrayaan-2',                                                          years_active: '2018-2022' },
        { name: 'S. Somanath',    role: 'Chairman of ISRO; led Chandrayaan-3 and the Aditya-L1 solar mission',                            years_active: '2022-present' },
    ],
    NLD: [
        { name: 'Cornelis de Jager', role: 'Solar physicist; founding member of the ESA Solar Physics Working Group',                     years_active: '1960s-2021' },
    ],
    UKR: [
        { name: 'Mikhail Yangel',     role: 'Chief Designer at Yuzhnoye; led Soviet strategic missile and launch vehicle development',    years_active: '1954-1971' },
        { name: 'Volodymyr Utkin',    role: 'Chief Designer at Yuzhnoye; led development of the Zenit launch vehicle',                    years_active: '1971-1990' },
    ],
    EGY: [
        { name: 'Farouk El-Baz', role: 'Geologist on the Apollo lunar exploration team; selected landing sites for Apollo 11 to 17',     years_active: '1967-1973' },
    ],
    GRC: [
        { name: 'Stamatios Krimigis', role: 'Principal investigator on Voyager, Cassini, MESSENGER and New Horizons missions',            years_active: '1965-present' },
    ],
    PAK: [
        { name: 'Abdus Salam', role: 'Nobel laureate in Physics 1979; founder of SUPARCO',                                                years_active: '1961-1996' },
    ],
};

function main() {
    const raw = fs.readFileSync(FILE, 'utf-8');
    const data = JSON.parse(raw);

    let totalAdded = 0;
    const summary = [];

    for (const [iso3, additions] of Object.entries(enrichments)) {
        const country = data[iso3];
        if (!country) {
            summary.push(`${iso3} · NOT FOUND, skipped`);
            continue;
        }
        country.people = country.people ?? {};
        const existing = country.people.notable_scientists ?? [];
        const existingNames = new Set(existing.map(s => s.name.toLowerCase().trim()));

        let added = 0;
        for (const sci of additions) {
            if (existingNames.has(sci.name.toLowerCase().trim())) continue;
            existing.push(sci);
            added++;
            totalAdded++;
        }
        country.people.notable_scientists = existing;
        summary.push(`${iso3} · ${added} added · total now ${existing.length}`);
    }

    /* Preserve the 2-space indentation the dossier uses. */
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n', 'utf-8');

    console.log('Enrichment complete');
    summary.forEach(line => console.log('  ' + line));
    console.log(`Total scientists added · ${totalAdded}`);
}

main();
