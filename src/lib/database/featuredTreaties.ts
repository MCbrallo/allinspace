/**
 * Featured treaties · the eight instruments that make up the
 * international legal regime for outer space.
 *
 *   FIVE UNOOSA TREATIES (in custody of the UN Secretary-General)
 *     Outer Space Treaty           1967
 *     Rescue Agreement             1968
 *     Liability Convention         1972
 *     Registration Convention      1975
 *     Moon Agreement               1979
 *
 *   THREE INFORMAL INSTRUMENTS
 *     Artemis Accords              2020
 *     Missile Technology Control Regime · MTCR   1987
 *     Hague Code of Conduct · HCoC               2002
 *
 * Each record carries a 2-3 paragraph editorial description, article
 * count, depositary, links to authoritative full text (UNOOSA for the
 * UN treaties, the host secretariat for the informal regimes) and a
 * sources array. Signatory lists are NOT stored here · the resolver
 * in src/lib/treaties.ts derives them at module load from the country
 * dossier registry (which already carries the per-country status for
 * all eight instruments via legal_framework) and optionally enriches
 * with the Wikidata SPARQL ingest in treaties.wikidata.json.
 *
 * Sources used in the curated copy
 * --------------------------------
 *   UNOOSA · Status of international agreements relating to activities
 *            in outer space, 1 January 2026
 *   UNOOSA · authoritative full texts of the five UN treaties
 *   NASA / US Department of State · Artemis Accords signatories
 *   MTCR Secretariat · mtcr.info partners list
 *   HCoC Secretariat · hcoc.at subscribing states list
 *
 * All copy follows the project style · simple, professional, natural,
 * no hyphens or em dashes; middle dot or full stops only.
 */

import type { TreatyRecord } from '../treatyTypes';

/* The featured records seed every field except signatories · those are
 * injected at resolve time by src/lib/treaties.ts. Declared here as
 * Omit<TreatyRecord, 'signatories'> so a missing manual signatory list
 * does not flag as a type error. */
type FeaturedTreaty = Omit<TreatyRecord, 'signatories'>;

export const FEATURED_TREATIES: Record<string, FeaturedTreaty> = {

    /* ── UN treaties ──────────────────────────────────────────── */

    'outer-space-treaty': {
        id: 'outer-space-treaty',
        name: 'Outer Space Treaty',
        shortName: 'OST',
        altNames: [
            'Treaty on Principles Governing the Activities of States in the Exploration and Use of Outer Space, including the Moon and Other Celestial Bodies',
            'OST 1967',
        ],
        year: 1967,
        kind: 'un_treaty',
        articles: 17,
        deposited: 'Secretary-General of the United Nations',
        openedAt: 'London, Moscow and Washington, D.C.',
        wikidataQid: 'Q256608',
        description:
            'The foundational instrument of international space law. Opened for signature on 27 January 1967 and in force since 10 October 1967, the Outer Space Treaty sets out the basic principles that govern state activity in space: outer space and celestial bodies are free for exploration and use by all states, no national appropriation by claim of sovereignty is permitted, and states bear international responsibility for national activities in space whether carried out by governmental agencies or non-governmental entities.\n\n' +
            'The treaty also limits the militarisation of space. States parties undertake not to place nuclear weapons or any other weapons of mass destruction in orbit around the Earth, on celestial bodies, or otherwise station them in outer space. The Moon and other celestial bodies are to be used exclusively for peaceful purposes. Establishment of military bases, installations and fortifications, the testing of any type of weapons and the conduct of military manoeuvres on celestial bodies are forbidden.\n\n' +
            'With 115 ratifications and a further 22 signatures awaiting ratification, the OST is the most widely accepted of the five UN space treaties and forms the backbone on which the four subsequent treaties build.',
        fullTextUrl: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/outerspacetreaty.html',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Outer_Space_Treaty',
        sources: [
            { label: 'UNOOSA · Outer Space Treaty', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/outerspacetreaty.html', year: 2026 },
            { label: 'UNOOSA · Treaty status (1 January 2026)', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/status/index.html', year: 2026 },
        ],
    },

    'rescue-agreement': {
        id: 'rescue-agreement',
        name: 'Rescue Agreement',
        shortName: 'ARRA',
        altNames: [
            'Agreement on the Rescue of Astronauts, the Return of Astronauts and the Return of Objects Launched into Outer Space',
            'Rescue and Return Agreement',
        ],
        year: 1968,
        kind: 'un_treaty',
        articles: 10,
        deposited: 'Secretary-General of the United Nations',
        openedAt: 'London, Moscow and Washington, D.C.',
        wikidataQid: 'Q742575',
        description:
            'The Rescue Agreement elaborates on the obligation of states to assist astronauts in distress that was first set out in Article V of the Outer Space Treaty. Opened for signature on 22 April 1968 and in force since 3 December 1968, it requires states parties to take all possible steps to rescue and assist astronauts in distress and to promptly return them to the launching state.\n\n' +
            'The agreement also addresses the return of space objects. States that recover a space object or its component parts on territory under their jurisdiction must, upon request and with assistance from the launching authority, return them to the launching state. The launching state bears the costs of recovery and return.\n\n' +
            'With 98 ratifications and a further 23 signatures, the Rescue Agreement remains a touchstone for the principle that human spaceflight is a shared endeavour and that astronauts are envoys of mankind, owed assistance regardless of the political circumstances of their flight.',
        fullTextUrl: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introrescueagreement.html',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Rescue_Agreement',
        sources: [
            { label: 'UNOOSA · Rescue Agreement', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introrescueagreement.html', year: 2026 },
            { label: 'UNOOSA · Treaty status (1 January 2026)', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/status/index.html', year: 2026 },
        ],
    },

    'liability-convention': {
        id: 'liability-convention',
        name: 'Liability Convention',
        shortName: 'LIAB',
        altNames: [
            'Convention on International Liability for Damage Caused by Space Objects',
            'Space Liability Convention',
        ],
        year: 1972,
        kind: 'un_treaty',
        articles: 28,
        deposited: 'Secretary-General of the United Nations',
        openedAt: 'London, Moscow and Washington, D.C.',
        wikidataQid: 'Q1367747',
        description:
            'The Liability Convention develops the liability regime introduced by Article VII of the Outer Space Treaty. Opened for signature on 29 March 1972 and in force since 1 September 1972, it establishes that a launching state is absolutely liable for damage caused by its space object on the surface of the Earth or to aircraft in flight, and liable on the basis of fault for damage caused elsewhere than on the surface of the Earth.\n\n' +
            'The convention sets out detailed procedures for claims. A claim for compensation may be presented by the state that suffered damage, the state of nationality of injured persons or the state in whose territory damage was sustained. Where settlement cannot be reached through diplomatic negotiations within one year, a Claims Commission is established to make a determination of liability and the amount of compensation due.\n\n' +
            'The convention has been invoked formally only once, when Canada presented a claim to the Soviet Union following the 1978 crash of Cosmos 954, a nuclear-powered satellite that scattered radioactive debris across the Canadian Northwest Territories. The two states settled for three million Canadian dollars in 1981. With 98 ratifications and 18 further signatures, the convention remains the only space-law instrument that provides binding compensation rules.',
        fullTextUrl: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introliability-convention.html',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Space_Liability_Convention',
        sources: [
            { label: 'UNOOSA · Liability Convention', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introliability-convention.html', year: 2026 },
            { label: 'UNOOSA · Treaty status (1 January 2026)', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/status/index.html', year: 2026 },
        ],
    },

    'registration-convention': {
        id: 'registration-convention',
        name: 'Registration Convention',
        shortName: 'REG',
        altNames: [
            'Convention on Registration of Objects Launched into Outer Space',
        ],
        year: 1975,
        kind: 'un_treaty',
        articles: 12,
        deposited: 'Secretary-General of the United Nations',
        openedAt: 'New York',
        wikidataQid: 'Q7309441',
        description:
            'The Registration Convention operationalises the duty to maintain a registry of space objects that was first outlined in the Outer Space Treaty. Opened for signature on 14 January 1975 and in force since 15 September 1976, it requires each launching state to maintain a national registry of objects launched into outer space and to provide the Secretary-General of the United Nations with information about each object: the registering state, an appropriate designator, the date and territory of launch, basic orbital parameters and the general function of the object.\n\n' +
            'The UN Secretariat maintains a publicly accessible register that consolidates the national notifications. The information is intended to support the identification of space objects when liability questions arise under the Liability Convention and to support transparency between space-faring states.\n\n' +
            'With 75 ratifications and three further signatures, the convention covers most current space activity in terms of objects launched, although many states with active space programmes are not parties and instead furnish information voluntarily. Compliance has degraded as constellation operators launch hundreds of objects per flight, and the convention does not yet address mega-constellations or in-space manoeuvring as a matter of practice.',
        fullTextUrl: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introregistration-convention.html',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Convention_on_Registration_of_Objects_Launched_into_Outer_Space',
        sources: [
            { label: 'UNOOSA · Registration Convention', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introregistration-convention.html', year: 2026 },
            { label: 'UNOOSA · Treaty status (1 January 2026)', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/status/index.html', year: 2026 },
        ],
    },

    'moon-agreement': {
        id: 'moon-agreement',
        name: 'Moon Agreement',
        shortName: 'MOON',
        altNames: [
            'Agreement Governing the Activities of States on the Moon and Other Celestial Bodies',
            'Moon Treaty',
        ],
        year: 1979,
        kind: 'un_treaty',
        articles: 21,
        deposited: 'Secretary-General of the United Nations',
        openedAt: 'New York',
        wikidataQid: 'Q281140',
        description:
            'The Moon Agreement extends the principles of the Outer Space Treaty to the surface and resources of the Moon and other celestial bodies. Opened for signature on 18 December 1979 and in force since 11 July 1984, it reaffirms that the Moon shall be used exclusively for peaceful purposes, demilitarises lunar activity, and provides that the Moon and its natural resources are the common heritage of mankind.\n\n' +
            'The common-heritage principle is the agreement\'s most consequential and most contested feature. Article 11 calls on states parties to establish an international regime to govern the exploitation of natural resources of the Moon as such exploitation becomes feasible. The article requires the regime to assure orderly and safe development, rational management and equitable sharing of the benefits derived from those resources.\n\n' +
            'No major space-faring state has ratified the agreement. The United States, Russia, China, India, Japan and the European Union are not parties. The agreement currently has 18 states parties and four further signatures. Its practical relevance has narrowed further with the adoption of the Artemis Accords, which set out an alternative framework for resource utilisation that explicitly does not regard such activity as national appropriation under the Outer Space Treaty.',
        fullTextUrl: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/intromoon-agreement.html',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Moon_Treaty',
        sources: [
            { label: 'UNOOSA · Moon Agreement', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/intromoon-agreement.html', year: 2026 },
            { label: 'UNOOSA · Treaty status (1 January 2026)', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/status/index.html', year: 2026 },
        ],
    },

    /* ── Informal instruments ──────────────────────────────────── */

    'artemis-accords': {
        id: 'artemis-accords',
        name: 'Artemis Accords',
        shortName: 'AA',
        altNames: ['Artemis Accords 2020'],
        year: 2020,
        kind: 'informal_instrument',
        articles: 13,
        deposited: 'United States Department of State',
        openedAt: 'Washington, D.C.',
        wikidataQid: 'Q94568413',
        description:
            'The Artemis Accords are a US-led set of common principles to govern civil space exploration and use, signed bilaterally between the United States and each partner state. The accords were announced by NASA on 13 October 2020 with eight founding signatories: the United States, Australia, Canada, Italy, Japan, Luxembourg, the United Arab Emirates and the United Kingdom. The signatory list has since grown to 70 states as of August 2026, with Mauritius signing as the 70th on 17 July 2026.\n\n' +
            'The accords reaffirm a state\'s commitment to the Outer Space Treaty and the other UN space treaties to which it is a party. They go further by setting out common principles for peaceful purposes, transparency, interoperability of systems, emergency assistance, registration of space objects, release of scientific data, protection of heritage sites, deconfliction of activities through safety zones, and the orderly disposal of orbital debris.\n\n' +
            'The most contested provision is the framing of space-resource utilisation. The accords state that the extraction and use of space resources does not inherently constitute national appropriation under Article II of the Outer Space Treaty. China and Russia have not joined and view the accords as a unilateral framework that pre-empts a multilateral negotiation under the UN Committee on the Peaceful Uses of Outer Space (COPUOS).',
        fullTextUrl: 'https://www.nasa.gov/wp-content/uploads/2022/11/Artemis-Accords-signed-13Oct2020.pdf',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Artemis_Accords',
        sources: [
            { label: 'NASA · Artemis Accords', url: 'https://www.nasa.gov/artemis-accords/', year: 2026 },
            { label: 'US Department of State · Artemis Accords text', url: 'https://www.nasa.gov/wp-content/uploads/2022/11/Artemis-Accords-signed-13Oct2020.pdf', year: 2020 },
        ],
    },

    'mtcr': {
        id: 'mtcr',
        name: 'Missile Technology Control Regime',
        shortName: 'MTCR',
        altNames: ['MTCR 1987'],
        year: 1987,
        kind: 'informal_instrument',
        deposited: 'Informal regime · no single depositary',
        openedAt: 'Group of Seven (G7) members',
        wikidataQid: 'Q1072120',
        description:
            'The Missile Technology Control Regime is an informal political understanding among states that seek to limit the proliferation of missiles, complete rocket systems, unmanned air vehicles and related technology capable of delivering weapons of mass destruction. It was established in April 1987 by Canada, France, Germany, Italy, Japan, the United Kingdom and the United States as a coordinated set of national export controls.\n\n' +
            'The regime works through a published list of items grouped in two categories. Category I covers complete rocket systems, including ballistic missiles, space launch vehicles and sounding rockets capable of delivering a payload of at least 500 kilograms to a range of at least 300 kilometres. There is a strong presumption against the transfer of Category I items. Category II covers a wider range of materials, technologies and dual-use components subject to discretionary case-by-case national review.\n\n' +
            'Membership has grown to 35 partner states. The regime is not a treaty and creates no internationally binding obligations. Partners commit to apply the common export-control list and shared decision criteria in their national export-licensing systems. Its scope of space launch vehicles puts it in routine tension with civilian space programmes that seek access to launch technology.',
        fullTextUrl: 'https://web.archive.org/web/20230921222831/https://mtcr.info/guidelines-for-sensitive-missile-relevant-transfers/',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Missile_Technology_Control_Regime',
        sources: [
            { label: 'MTCR Secretariat · partners', url: 'https://www.mtcr.info/en/partners', year: 2026 },
            { label: 'MTCR Secretariat · guidelines', url: 'https://web.archive.org/web/20230921222831/https://mtcr.info/guidelines-for-sensitive-missile-relevant-transfers/', year: 2026 },
        ],
    },

    'hcoc': {
        id: 'hcoc',
        name: 'Hague Code of Conduct',
        shortName: 'HCoC',
        altNames: [
            'International Code of Conduct against Ballistic Missile Proliferation',
            'ICOC',
        ],
        year: 2002,
        kind: 'informal_instrument',
        deposited: 'Republic of Austria · Permanent Mission to the international organisations in Vienna',
        openedAt: 'The Hague',
        wikidataQid: 'Q1566329',
        description:
            'The Hague Code of Conduct against Ballistic Missile Proliferation is a voluntary, legally non-binding instrument adopted in The Hague on 25 November 2002 by an initial group of 93 subscribing states. It complements the MTCR by extending norms of behaviour and transparency to a wider community of states beyond those that maintain Category I export controls.\n\n' +
            'Subscribing states make a political commitment to exercise maximum possible restraint in the development, testing and deployment of ballistic missiles capable of delivering weapons of mass destruction, and to reduce their national holdings of such missiles. They also undertake to make annual declarations of their ballistic-missile and space launch policies and to issue pre-launch notifications for ballistic missile and space launch vehicle launches.\n\n' +
            'The code now has 145 subscribing states, making it the broadest of the missile-proliferation instruments. Austria serves as the Immediate Central Contact for the code. Its inclusion of space launch vehicles within the pre-launch notification regime makes it a routine touchpoint for civil space agencies, even though the substantive commitments are addressed to the ballistic-missile side of the dual-use boundary.',
        fullTextUrl: 'https://www.hcoc.at/?tab=what_is_hcoc&page=text_of_the_hcoc',
        wikipediaUrl: 'https://en.wikipedia.org/wiki/Hague_Code_of_Conduct_against_Ballistic_Missile_Proliferation',
        sources: [
            { label: 'HCoC Secretariat · subscribing states', url: 'https://www.hcoc.at/subscribing-states.html', year: 2026 },
            { label: 'HCoC Secretariat · code text', url: 'https://www.hcoc.at/?tab=what_is_hcoc&page=text_of_the_hcoc', year: 2002 },
        ],
    },
};
