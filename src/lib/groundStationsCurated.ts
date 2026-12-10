/**
 * Curated ground-station roster · the authoritative list of principal sites
 * per country, with vetted operator names and per-record source citations.
 *
 * SERVER AND BUILD ONLY. Split out of groundStations.ts: it is
 * 117 KB that every client component pulled in merely by importing
 * `groundStationsFor` from the same module, and every record of it is already
 * inside the resolved index those components now read. The remaining readers
 * are the index builder and the source registry, neither of which runs in a
 * browser.
 */
import type { GroundStation } from './groundStations';

const KSAT = (url: string) => ({ label: 'KSAT network', url });
const SSC = { label: 'SSC · Our Stations', url: 'https://sscspace.com/services/satellite-ground-stations/our-stations/' };
const AWS = { label: 'AWS Ground Station · antenna locations', url: 'https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html' };
const VIASAT = { label: 'Viasat Real-Time Earth ground network', url: 'https://www.viasat.com/space-innovation/space-and-networking-technology/ground-network/' };
const ESTRACK = { label: 'ESA ESTRACK network', url: 'https://www.esa.int/Enabling_Support/Operations/ESA_Ground_Stations/Estrack_ESA_s_global_ground_station_network' };
const NSN = { label: 'NASA Near Space Network complexes', url: 'https://www.nasa.gov/technology/space-comms/near-space-network-complexes/' };
const DSN = { label: 'NASA Deep Space Network', url: 'https://www.nasa.gov/directorates/somd/space-communications-navigation-program/dsn-complexes/' };
const ISTRAC = { label: 'ISRO · ISTRAC', url: 'https://www.isro.gov.in/ISTRAC.html' };
const TELESAT = { label: 'Telesat teleports', url: 'https://www.telesat.com/teleports/' };
const INTELSAT = { label: 'Intelsat teleport network', url: 'https://www.intelsat.com/global-network/terrestrial-network/teleport-chart/' };

/** Principal ground stations per country, ISO 3166-1 alpha-3. */

export const GROUND_STATIONS: Record<string, GroundStation[]> = {
    DZA: [
        { name: 'Centre de Développement des Satellites', operator: 'ASAL (Algerian Space Agency)', location: 'Bir El-Djir, Oran', bands: 'Satellite command, control and imagery processing (AlSat series)', source: { label: 'Algerian Space Agency', url: 'https://en.wikipedia.org/wiki/Algerian_Space_Agency' }, lat: 35.7203, lng: -0.5447 },
    ],
    ARG: [
        { name: 'Malargüe deep-space antenna (DSA 3)', operator: 'ESA', location: 'Malargüe, Mendoza', bands: '35 m, X/Ka uplink, X/K/Ka downlink, deep-space', source: ESTRACK, lat: -35.776, lng: -69.3982 },
        { name: 'Espacio Lejano deep-space station', operator: 'CLTC (Chinese Deep Space Network)', location: 'Las Lajas, Neuquén', bands: '35 m antenna, deep-space tracking', source: { label: 'Chinese Deep Space Network', url: 'https://en.wikipedia.org/wiki/Chinese_Deep_Space_Network' }, lat: -38.494, lng: -70.359 },
        { name: 'Córdoba Ground Station (Teófilo Tabanera Space Center)', operator: 'CONAE / VENG', location: 'Falda del Carmen, near Córdoba', bands: 'S-band TT&C, X-band downlink; 3.6–13.5 m antennas', source: { label: 'VENG · Ground Stations', url: 'https://veng.com.ar/en/ground-segment/ground-stations/' }, lat: -31.4201, lng: -64.1888 },
        { name: 'Tierra del Fuego Ground Station', operator: 'CONAE / VENG', location: 'Near Tolhuin, Tierra del Fuego', bands: 'S-band TT&C, X/Ka downlink; 7.3–13.5 m antennas', source: { label: 'VENG · Ground Stations', url: 'https://veng.com.ar/en/ground-segment/ground-stations/' }, lat: -54.5103, lng: -67.115 },
        { name: 'Ushuaia ground station', operator: 'Viasat Real-Time Earth', location: 'Ushuaia', bands: '7.3 m, S/X-band', source: VIASAT, lat: -54.8019, lng: -68.303 },
    
        { name: "Espacio Lejano Deep Space Station", operator: "CLTC / Chinese Deep Space Network", location: "Quintuco, Las Lajas, Neuquén, Argentina (Overseas, ARG)", bands: "35 m deep-space antenna, S/X-band; CDSN southern node; supported Chang'e 4 farside landing", source: { label: "Chinese Deep Space Network · Wikipedia", url: "https://en.wikipedia.org/wiki/Chinese_Deep_Space_Network" }, lat: -38.494, lng: -70.359 },
        { name: "Río Gallegos ground station (Emposat / CLTC)", operator: "Emposat (commercial Chinese ground-segment), with CLTC links", location: "Río Gallegos, Santa Cruz, Argentina (Overseas, ARG)", bands: "Commercial LEO TT&C and downlink; new southern site", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -51.623, lng: -69.2168 },
        { name: "Bariloche ground-segment cooperation", operator: "CLTC cooperation with CONAE / INVAP", location: "Bariloche, Río Negro, Argentina (Overseas, ARG)", bands: "Joint satellite ground-segment activities under bilateral cooperation", source: { label: "The Diplomat · China-Latin America Space Cooperation: An Overview", url: "https://thediplomat.com/2024/02/china-latin-america-space-cooperation-an-overview/" }, lat: -41.1335, lng: -71.3103 },
    ],
    ATA: [
        { name: "Zhongshan Station BeiDou ground segment", operator: "Polar Research Institute of China / CLTC", location: "Zhongshan Station, Larsemann Hills, Prydz Bay, East Antarctica (Overseas, ATA)", bands: "BeiDou reference station and polar LEO satellite downlink antennas", source: { label: "GPS World · China Plans BeiDou Ground Station in Antarctica", url: "https://www.gpsworld.com/china-plans-beidou-ground-station-in-antarctica/" }, lat: -69.3833, lng: 76.3833 },
        { name: "Great Wall Station BeiDou reference site", operator: "Polar Research Institute of China / CLTC", location: "Great Wall Station, King George Island, Antarctica (Overseas, ATA)", bands: "BeiDou reference station and satellite ground receivers", source: { label: "Asia Times · China building new satellite station in Antarctica", url: "https://asiatimes.com/2023/02/china-building-new-satellite-station-in-antarctica/" }, lat: -62.1981, lng: -58.9614 },
    ],
    AUS: [
        { name: 'Canberra Deep Space Communication Complex', operator: 'NASA / CSIRO', location: 'Tidbinbilla, near Canberra', bands: '70 m + 34 m dishes, S/X/Ka, deep-space', source: DSN, lat: -35.4014, lng: 148.9817 },
        { name: 'New Norcia deep-space station (DSA 1)', operator: 'ESA', location: 'New Norcia, Western Australia', bands: '35 m, S/X-band, deep-space', source: ESTRACK, lat: -31.0482, lng: 116.1914 },
        { name: 'New Norcia deep-space antenna (DSA 4)', operator: 'ESA', location: 'New Norcia, Western Australia', bands: '35 m, X/K/Ka-band, operational from 2026', source: { label: 'ESA · deep-space antenna in Australia', url: 'https://www.esa.int/Enabling_Support/Operations/ESA_inaugurates_deep_space_antenna_in_Australia' }, lat: -31.0482, lng: 116.1914 },
        { name: 'Dongara ground station', operator: 'SSC', location: 'Dongara region, Western Australia', bands: '13 m, S/X-band (Near Space Network)', source: NSN, lat: -29.253, lng: 114.93 },
        { name: 'Dubbo 1', operator: 'AWS Ground Station', location: 'Dubbo, New South Wales', bands: 'S/X-band GSaaS', source: AWS, lat: -32.2569, lng: 148.6011 },
        { name: 'Alice Springs ground station', operator: 'Viasat Real-Time Earth', location: 'Alice Springs', bands: 'Two 7.3 m, L/S/X/Ka-band', source: VIASAT, lat: -23.698, lng: 133.8807 },
        { name: 'Mingenew tracking station', operator: 'JAXA (overseas)', location: 'Mingenew, Western Australia', bands: 'Overseas TT&C and data acquisition', source: { label: 'JAXA tracking facilities', url: 'https://track.sfo.jaxa.jp/en/facilities/index.html' }, lat: -29.194, lng: 115.441 },
    
        { name: "Dongara TT&C Station (Mingenew area)", operator: "Swedish Space Corporation site, historically used by CLTC (contract not renewed 2013)", location: "Dongara / Mingenew, Western Australia (Overseas, AUS)", bands: "S-band LEO TT&C for Chinese satellites until contract lapsed", source: { label: "GlobalSecurity · Chinese Space Facilities", url: "https://www.globalsecurity.org/space/world/china/facility.htm" }, lat: -29.194, lng: 115.441 },
    ],
    BEL: [
        { name: 'Redu station', operator: 'ESA', location: 'Redu, Luxembourg province', bands: '15 m, S-band, near-Earth', source: ESTRACK, lat: 50.0027, lng: 5.1462 },
    ],
    BOL: [
        { name: "Amachuma Ground Control Station", operator: "CGWIC / Bolivian Space Agency (ABE)", location: "Amachuma, near La Paz, Bolivia (Overseas, BOL)", bands: "Primary control for Tupac Katari-1 (TKSat-1) communications satellite", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -16.5167, lng: -68.15 },
        { name: "La Guardia secondary ground station", operator: "CGWIC / Bolivian Space Agency (ABE)", location: "La Guardia, Santa Cruz, Bolivia (Overseas, BOL)", bands: "Backup control for TKSat-1", source: { label: "Washington Post · China's space program in Latin America", url: "https://www.washingtonpost.com/world/interactive/2023/china-space-program-south-america-defense/" }, lat: -17.9, lng: -63.3 },
    ],
    BRA: [
        { name: 'Cuiabá Ground Station', operator: 'INPE', location: 'Cuiabá, Mato Grosso', bands: 'S/X-band; 10–11 m antennas; CBERS/Amazonia data', source: { label: 'INPE / USGS Landsat ground network', url: 'https://landsat.usgs.gov/CUB' }, lat: -15.5553, lng: -56.0697 },
        { name: 'Alcântara Ground Station', operator: 'INPE', location: 'Alcântara, Maranhão', bands: 'TT&C station', source: { label: 'INPE tracking and control network', url: 'https://www.globalsecurity.org/space/world/brazil/cuiaba.htm' }, lat: -2.3717, lng: -44.3964 },
        { name: 'Belo Horizonte teleport', operator: 'Telesat', location: 'Belo Horizonte', bands: 'Commercial teleport', source: TELESAT, lat: -19.9167, lng: -43.9345 },
    
        { name: "INPE Cuiaba ground station", operator: "Instituto Nacional de Pesquisas Espaciais (INPE)", location: "Cuiaba, Mato Grosso", bands: "S and X band reception for CBERS, Amazonia-1 and partner EO satellites", source: { label: "INPE", url: "https://www.gov.br/inpe/pt-br" }, lat: -15.5553, lng: -56.0697 },
        { name: "INPE Cachoeira Paulista ground station", operator: "INPE", location: "Cachoeira Paulista, Sao Paulo", bands: "S and X band TT&C and EO data processing centre", source: { label: "INPE", url: "https://www.gov.br/inpe/pt-br" }, lat: -22.67, lng: -45.01 },
        { name: "INPE Atibaia tracking and telemetry station", operator: "INPE", location: "Atibaia, Sao Paulo", bands: "S band TT&C for SCD and CBERS missions", source: { label: "INPE", url: "https://www.gov.br/inpe/pt-br" }, lat: -23.11, lng: -46.55 },
        { name: "Alcantara tracking station", operator: "Brazilian Air Force / INPE", location: "Alcantara, Maranhao", bands: "S band launch and downrange tracking", source: { label: "Brazilian Space Agency (AEB)", url: "https://www.gov.br/aeb/pt-br" }, lat: -2.3717, lng: -44.3964 },
        { name: "INPE Sao Jose dos Campos control centre", operator: "INPE", location: "Sao Jose dos Campos, Sao Paulo", bands: "Mission control hub for INPE satellites and Amazonia-1", source: { label: "INPE", url: "https://www.gov.br/inpe/pt-br" }, lat: -23.2237, lng: -45.9009 },
        { name: "INPE Comandante Ferraz Antarctic station support", operator: "INPE with Brazilian Antarctic Programme", location: "King George Island, Antarctica", bands: "Space-weather and ionospheric monitoring", source: { label: "INPE", url: "https://www.gov.br/inpe/pt-br" }, lat: -62.1981, lng: -58.9614 },
    
        { name: "Alcântara cooperation site (CBERS)", operator: "CRESDA / INPE cooperation", location: "Alcântara / Cuiabá, Brazil (Overseas, BRA)", bands: "Joint China-Brazil CBERS Earth-observation ground segment", source: { label: "INPE / CBERS ground network", url: "https://www.cbers.inpe.br/" }, lat: -2.3717, lng: -44.3964 },
    ],
    BGR: [
        { name: 'Plana Teleport', operator: 'Vivacom', location: 'Plana, south of Sofia', bands: '50+ antennas up to 18.3 m; OneWeb gateway', source: { label: 'Vivacom satellite gateway', url: 'https://www.datacenterdynamics.com/en/news/vivacom-kicks-off-construction-of-a-new-satellite-gateway-for-oneweb-in-bulgaria/' }, lat: 42.6977, lng: 23.3219 },
        { name: 'Leaf Line Bulgaria station', operator: 'Leaf Space', location: 'Bulgaria', bands: 'UHF/S/X/Ka network bands', source: { label: 'Leaf Space network', url: 'https://leaf.space/leaf-space-adds-five-new-ground-stations-to-global-network-increases-capacity-to-address-growing-customer-demand/' }, lat: 42.7339, lng: 25.4858 },
    ],
    CAN: [
        { name: 'Inuvik Satellite Station Facility', operator: 'KSAT / SSC', location: 'Inuvik, Northwest Territories', bands: 'Multi-band polar ground station', source: NSN, lat: 68.3176, lng: -133.5339 },
        { name: 'Allan Park Teleport', operator: 'Telesat', location: 'Allan Park, Ontario', bands: 'Flagship teleport; Lightspeed LEO landing station', source: TELESAT, lat: 44.15, lng: -80.9333 },
        { name: 'Calgary Teleport', operator: 'Telesat', location: 'Calgary, Alberta', bands: 'Redundant teleport operations', source: TELESAT, lat: 51.0447, lng: -114.0719 },
        { name: 'Winnipeg Teleport', operator: 'Telesat', location: 'Winnipeg, Manitoba', bands: 'Commercial teleport', source: TELESAT, lat: 49.8951, lng: -97.1384 },
        { name: 'Montreal Teleport', operator: 'Telesat', location: 'Montreal, Quebec', bands: 'Commercial teleport', source: TELESAT, lat: 45.5019, lng: -73.5674 },

        /* Cross-border */
        { name: "Mount Jackson Teleport (Telesat)", operator: "Telesat", location: "Mount Jackson, Virginia, United States (Overseas, USA)", bands: "Owned teleport; Lightspeed gateway candidate", source: { label: "Telesat teleports", url: "https://www.telesat.com/teleports/" }, lat: 38.7468, lng: -78.6420 },
        { name: "Belo Horizonte teleport (Telesat)", operator: "Telesat", location: "Belo Horizonte, Minas Gerais, Brazil (Overseas, BRA)", bands: "Commercial teleport", source: { label: "Telesat teleports", url: "https://www.telesat.com/teleports/" }, lat: -19.9167, lng: -43.9345 },
    ],
    CHL: [
        { name: 'Santiago ground station', operator: 'SSC', location: 'Santiago', bands: '9–13 m, S-band (Near Space Network)', source: NSN, lat: -33.4489, lng: -70.6693 },
        { name: 'Punta Arenas ground station', operator: 'SSC', location: 'Punta Arenas', bands: 'Polar ground station', source: SSC, lat: -53.1626, lng: -70.9081 },
        { name: 'Punta Arenas 1', operator: 'AWS Ground Station', location: 'Punta Arenas', bands: 'S/X-band GSaaS', source: AWS, lat: -53.1626, lng: -70.9081 },
        { name: 'Punta Arenas teleport', operator: 'Leaf Space', location: 'Punta Arenas', bands: 'Two full-motion tracking antennas', source: { label: 'Leaf Space in Chile', url: 'https://leaf.space/leaf-space-in-chile/' }, lat: -53.1626, lng: -70.9081 },
        { name: 'FASat mission control', operator: 'Chilean Air Force (FACh)', location: 'Cerrillos Air Force Base, Santiago', bands: 'Mission control for FASat / SSOT', source: { label: 'eoPortal · SSOT', url: 'https://www.eoportal.org/satellite-missions/ssot' }, lat: -33.4489, lng: -70.6693 },
    
        { name: "Cerro Calán ground station (cooperation)", operator: "CLTC cooperation with Universidad de Chile / ACE", location: "Cerro Calán, Santiago, Chile (Overseas, CHL)", bands: "Cooperative satellite tracking site (Santiago)", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -33.395, lng: -70.535 },
        { name: "Santiago Satellite Station (cooperation)", operator: "Swedish Space Corporation site, used by CLTC (SSC ended Chinese support in 2020)", location: "Peldehue, Santiago, Chile (Overseas, CHL)", bands: "Southern Hemisphere LEO TT&C; ended 2020", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -33.05, lng: -70.65 },
    ],
    CHN: [
        { name: 'Kashgar Deep Space Station', operator: 'CLTC (Chinese Deep Space Network)', location: 'Kashgar, Xinjiang', bands: '35 m antenna, deep-space tracking', source: { label: 'Chinese Deep Space Network', url: 'https://en.wikipedia.org/wiki/Chinese_Deep_Space_Network' }, lat: 39.4704, lng: 75.9899 },
        { name: 'Jiamusi Deep Space Station', operator: 'CLTC (Chinese Deep Space Network)', location: 'Jiamusi, Heilongjiang', bands: '64 m antenna, deep-space tracking', source: { label: 'Chinese Deep Space Network', url: 'https://en.wikipedia.org/wiki/Chinese_Deep_Space_Network' }, lat: 46.7984, lng: 130.3656 },
    
        { name: "Beijing Aerospace Control Center (BACC)", operator: "PLA Aerospace Force", location: "Beijing (Domestic)", bands: "Mission control centre for crewed flight, lunar and planetary missions", source: { label: "China Manned Space Agency · TT&C and Communications", url: "https://en.cmse.gov.cn/constitutes/ttcandcommunications/" }, lat: 39.9042, lng: 116.4074 },
        { name: "Xi'an Satellite Control Center (XSCC, Base 26)", operator: "PLA Aerospace Force", location: "Xi'an, Shaanxi (Domestic)", bands: "Primary operational TT&C centre for Chinese satellites in LEO/MEO/GEO", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 34.3416, lng: 108.9398 },
        { name: "Weinan TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Weinan, Shaanxi (Domestic)", bands: "Central tracking station; S-band TT&C for launch vehicles and satellites", source: { label: "China Aerospace Studies Institute · China's Ground Segment", url: "https://www.airuniversity.af.edu/Portals/10/CASI/Conference-2020/CASI%20Conference%20China%E2%80%99s%20Ground%20Segment-%20Wood.pdf" }, lat: 34.499, lng: 109.5006 },
        { name: "Qingdao TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Qingdao, Shandong (Domestic)", bands: "Coastal TT&C station; downrange tracking", source: { label: "GlobalSecurity · Chinese Space Facilities", url: "https://www.globalsecurity.org/space/world/china/facility.htm" }, lat: 36.0671, lng: 120.3826 },
        { name: "Xiamen TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Xiamen, Fujian (Domestic)", bands: "S-band TT&C for crewed and unmanned missions", source: { label: "GlobalSecurity · Chinese Space Facilities", url: "https://www.globalsecurity.org/space/world/china/facility.htm" }, lat: 24.4798, lng: 118.0894 },
        { name: "Kashgar (Kashi) TT&C Station and Deep Space Station", operator: "CLTC / Chinese Deep Space Network", location: "Kashgar, Xinjiang (Domestic)", bands: "35 m deep-space antenna plus S/X-band TT&C; westernmost link in CDSN", source: { label: "Chinese Deep Space Network · Wikipedia", url: "https://en.wikipedia.org/wiki/Chinese_Deep_Space_Network" }, lat: 39.4704, lng: 75.9899 },
        { name: "Sanya TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Sanya, Hainan (Domestic)", bands: "S-band TT&C; supports crewed missions and Wenchang launches; operational since 2008", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 18.2528, lng: 109.5119 },
        { name: "Nanning TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Nanning, Guangxi (Domestic)", bands: "S-band TT&C; downrange tracking for southern launches", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 22.817, lng: 108.3669 },
        { name: "Changchun TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Changchun, Jilin (Domestic)", bands: "S/X-band; remote-sensing data downlink and TT&C", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 43.8171, lng: 125.3235 },
        { name: "Lingshui TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Lingshui, Hainan (Domestic)", bands: "Coastal southern TT&C; tracking support for Wenchang launches", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 18.505, lng: 110.0376 },
        { name: "Western Fujian (Minxi) TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Minxi, Fujian (Domestic)", bands: "S-band TT&C", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 25.0918, lng: 117.0244 },
        { name: "Yilan TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Yilan County, Heilongjiang (Domestic)", bands: "Northeast tracking node; LEO TT&C and BeiDou support", source: { label: "GlobalSecurity · Chinese Space Facilities", url: "https://www.globalsecurity.org/space/world/china/facility.htm" }, lat: 46.3209, lng: 129.5547 },
        { name: "Zhanyi TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Zhanyi, Qujing, Yunnan (Domestic)", bands: "Southwest TT&C and downrange tracking", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 25.5811, lng: 103.8359 },
        { name: "Wenchang TT&C Station", operator: "Xi'an Satellite Control Center (XSCC) / Wenchang Launch Centre", location: "Wenchang, Hainan (Domestic)", bands: "S-band TT&C; on-site tracking for Long March 5/7/8", source: { label: "China Manned Space Agency · TT&C and Communications", url: "https://en.cmse.gov.cn/constitutes/ttcandcommunications/" }, lat: 19.6147, lng: 110.7547 },
        { name: "Menghai TT&C Station", operator: "Xi'an Satellite Control Center (XSCC)", location: "Menghai, Yunnan (Domestic)", bands: "Forward tracking station in southwest China", source: { label: "Xi'an Satellite Control Center · Wikipedia", url: "https://en.wikipedia.org/wiki/Xi%27an_Satellite_Control_Center" }, lat: 21.962, lng: 100.4585 },
        { name: "China Satellite Maritime Tracking and Control Department (CSMC) · Yuanwang fleet homeport", operator: "PLA Aerospace Force / CSMC", location: "Jiangyin, Jiangsu (Domestic)", bands: "Homeport for the Yuanwang-class TT&C ships (Yuanwang 3, 5, 6, 7) providing sea-based tracking", source: { label: "China Maritime Satellite Telemetry and Control Department · Wikipedia", url: "https://en.wikipedia.org/wiki/China_Maritime_Satellite_Telemetry_and_Control_Department" }, lat: 31.9094, lng: 120.2839 },
    
        { name: "Swakopmund TT&C Station", operator: "CLTC (China Satellite Launch and Tracking Control General)", location: "Swakopmund, Namibia (Overseas, NAM)", bands: "S-band TT&C; crewed-flight and LEO satellite support; opened July 2001", source: { label: "Swakopmund tracking station · Wikipedia", url: "https://en.wikipedia.org/wiki/Swakopmund_tracking_station" }, lat: -22.6794, lng: 14.5269 },
        { name: "Karachi TT&C Station", operator: "CLTC, hosted by SUPARCO", location: "Karachi, Pakistan (Overseas, PAK)", bands: "S-band TT&C; longstanding overseas node since the 1990s", source: { label: "FAS · CLTC", url: "https://nuke.fas.org/guide/china/contractor/cltc.htm" }, lat: 24.8607, lng: 67.0011 },
        { name: "Lahore TT&C support site", operator: "CLTC, cooperative with SUPARCO", location: "Lahore, Pakistan (Overseas, PAK)", bands: "TT&C cooperation site for Chinese launches over the Indian Ocean", source: { label: "GlobalSecurity · Chinese Space Facilities", url: "https://www.globalsecurity.org/space/world/china/facility.htm" }, lat: 31.5497, lng: 74.3436 },
        { name: "Malindi TT&C Station (cooperation)", operator: "CLTC, cooperative with the Italian Space Agency Broglio Space Centre", location: "Malindi, Kenya (Overseas, KEN)", bands: "S-band TT&C cooperation for Chinese crewed and LEO missions", source: { label: "China Manned Space Agency · TT&C and Communications", url: "https://en.cmse.gov.cn/constitutes/ttcandcommunications/" }, lat: -3.2175, lng: 40.1191 },
        { name: "Espacio Lejano Deep Space Station", operator: "CLTC / Chinese Deep Space Network", location: "Quintuco, Las Lajas, Neuquén, Argentina (Overseas, ARG)", bands: "35 m deep-space antenna, S/X-band; CDSN southern node; supported Chang'e 4 farside landing", source: { label: "Chinese Deep Space Network · Wikipedia", url: "https://en.wikipedia.org/wiki/Chinese_Deep_Space_Network" }, lat: -38.494, lng: -70.359 },
        { name: "Río Gallegos ground station (Emposat / CLTC)", operator: "Emposat (commercial Chinese ground-segment), with CLTC links", location: "Río Gallegos, Santa Cruz, Argentina (Overseas, ARG)", bands: "Commercial LEO TT&C and downlink; new southern site", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -51.623, lng: -69.2168 },
        { name: "Bariloche ground-segment cooperation", operator: "CLTC cooperation with CONAE / INVAP", location: "Bariloche, Río Negro, Argentina (Overseas, ARG)", bands: "Joint satellite ground-segment activities under bilateral cooperation", source: { label: "The Diplomat · China-Latin America Space Cooperation: An Overview", url: "https://thediplomat.com/2024/02/china-latin-america-space-cooperation-an-overview/" }, lat: -41.1335, lng: -71.3103 },
        { name: "El Sombrero TT&C Station", operator: "China Great Wall Industry Corporation (CGWIC) / Venezuelan Bolivarian Agency for Space Activities", location: "Capitán Manuel Ríos Air Base, El Sombrero, Guárico, Venezuela (Overseas, VEN)", bands: "Primary control station for VRSS-1/VRSS-2 and Venesat-1 satellites", source: { label: "Washington Post · China's space program in Latin America", url: "https://www.washingtonpost.com/world/interactive/2023/china-space-program-south-america-defense/" }, lat: 9.3833, lng: -67.05 },
        { name: "Luepa backup control facility", operator: "CGWIC / Venezuelan ABAE", location: "Fort Manikuyá, Luepa, Bolívar, Venezuela (Overseas, VEN)", bands: "Backup satellite control facility for Venezuelan satellites", source: { label: "Sinopsis · China's Ground Stations in Latin America", url: "https://sinopsis.cz/en/the-overlooked-front-in-missile-defense-chinas-ground-stations-in-latin-america/" }, lat: 5.943, lng: -61.447 },
        { name: "Amachuma Ground Control Station", operator: "CGWIC / Bolivian Space Agency (ABE)", location: "Amachuma, near La Paz, Bolivia (Overseas, BOL)", bands: "Primary control for Tupac Katari-1 (TKSat-1) communications satellite", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -16.5167, lng: -68.15 },
        { name: "La Guardia secondary ground station", operator: "CGWIC / Bolivian Space Agency (ABE)", location: "La Guardia, Santa Cruz, Bolivia (Overseas, BOL)", bands: "Backup control for TKSat-1", source: { label: "Washington Post · China's space program in Latin America", url: "https://www.washingtonpost.com/world/interactive/2023/china-space-program-south-america-defense/" }, lat: -17.9, lng: -63.3 },
        { name: "Cerro Calán ground station (cooperation)", operator: "CLTC cooperation with Universidad de Chile / ACE", location: "Cerro Calán, Santiago, Chile (Overseas, CHL)", bands: "Cooperative satellite tracking site (Santiago)", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -33.395, lng: -70.535 },
        { name: "Alcântara cooperation site (CBERS)", operator: "CRESDA / INPE cooperation", location: "Alcântara / Cuiabá, Brazil (Overseas, BRA)", bands: "Joint China-Brazil CBERS Earth-observation ground segment", source: { label: "INPE / CBERS ground network", url: "https://www.cbers.inpe.br/" }, lat: -2.3717, lng: -44.3964 },
        { name: "Dongara TT&C Station (Mingenew area)", operator: "Swedish Space Corporation site, historically used by CLTC (contract not renewed 2013)", location: "Dongara / Mingenew, Western Australia (Overseas, AUS)", bands: "S-band LEO TT&C for Chinese satellites until contract lapsed", source: { label: "GlobalSecurity · Chinese Space Facilities", url: "https://www.globalsecurity.org/space/world/china/facility.htm" }, lat: -29.194, lng: 115.441 },
        { name: "Kiruna ground station (cooperation)", operator: "Swedish Space Corporation site, used by CLTC (SSC ended Chinese support in 2020)", location: "Esrange, Kiruna, Sweden (Overseas, SWE)", bands: "Polar S/X-band TT&C for Chinese LEO satellites", source: { label: "SpaceDaily · Chinese and Swedish satellite operators agreement", url: "https://www.spacedaily.com/news/china-01p.html" }, lat: 67.8839, lng: 21.09 },
        { name: "Santiago Satellite Station (cooperation)", operator: "Swedish Space Corporation site, used by CLTC (SSC ended Chinese support in 2020)", location: "Peldehue, Santiago, Chile (Overseas, CHL)", bands: "Southern Hemisphere LEO TT&C; ended 2020", source: { label: "CSIS Hidden Reach · China's Growing Space Footprint in South America", url: "https://features.csis.org/hiddenreach/china-ground-stations-space/" }, lat: -33.05, lng: -70.65 },
        { name: "Tarawa TT&C Station (historical)", operator: "CLTC (operational 1997–2003)", location: "Bikenibeu, South Tarawa, Kiribati (Overseas, KIR)", bands: "Pacific TT&C for crewed and unmanned missions; dismantled in 2003 after Kiribati recognised Taiwan", source: { label: "GlobalSecurity · Chinese Space Facilities in Kiribati", url: "https://www.globalsecurity.org/space/world/china/kiribati.htm" }, lat: 1.4518, lng: 172.9717 },
        { name: "Zhongshan Station BeiDou ground segment", operator: "Polar Research Institute of China / CLTC", location: "Zhongshan Station, Larsemann Hills, Prydz Bay, East Antarctica (Overseas, ATA)", bands: "BeiDou reference station and polar LEO satellite downlink antennas", source: { label: "GPS World · China Plans BeiDou Ground Station in Antarctica", url: "https://www.gpsworld.com/china-plans-beidou-ground-station-in-antarctica/" }, lat: -69.3833, lng: 76.3833 },
        { name: "Great Wall Station BeiDou reference site", operator: "Polar Research Institute of China / CLTC", location: "Great Wall Station, King George Island, Antarctica (Overseas, ATA)", bands: "BeiDou reference station and satellite ground receivers", source: { label: "Asia Times · China building new satellite station in Antarctica", url: "https://asiatimes.com/2023/02/china-building-new-satellite-station-in-antarctica/" }, lat: -62.1981, lng: -58.9614 },
        { name: "Khartoum cooperation ground station", operator: "CLTC / Sudanese Remote Sensing Authority cooperation", location: "Khartoum, Sudan (Overseas, SDN)", bands: "Earth-observation ground reception and TT&C cooperation", source: { label: "American Security Project · China's Space Infrastructure Diplomacy", url: "https://www.americansecurityproject.org/national-security-and-space/chinas-space-infrastructure-diplomacy/" }, lat: 15.5007, lng: 32.5599 },
    ],
    COL: [
        { name: 'FACSAT Space Operations Center', operator: 'Colombian Aerospace Force', location: 'Cali', bands: 'S/X-band; command uplink and data downlink for FACSAT', source: { label: 'Colombian Aerospace Force', url: 'https://dialogo-americas.com/articles/space-colombias-new-frontier/' }, lat: 3.4516, lng: -76.532 },
    ],
    DEU: [
        { name: 'Ground Station Weilheim (GSOC)', operator: 'DLR', location: 'Weilheim, Bavaria', bands: '4.5–30 m; L/S/X/Ku/Ka-band; deep-space and near-Earth', source: { label: 'DLR · Ground Station Weilheim', url: 'https://www.dlr.de/en/rb/research-operation/infrastructure/ground-station-weilheim-zdbs' }, lat: 47.8806, lng: 11.0942 },
        { name: 'Usingen Ground Station', operator: 'EUMETSAT', location: 'Usingen, Hesse', bands: 'TT&C and data downlink', source: { label: 'EUMETSAT · telemetry, tracking and control', url: 'https://www.eumetsat.int/telemetry-tracking-and-control' }, lat: 50.3344, lng: 8.5378 },
        { name: 'Fuchsstadt Teleport', operator: 'Intelsat', location: 'Fuchsstadt, near Frankfurt', bands: '70+ antennas; intercontinental teleport', source: INTELSAT, lat: 50.113, lng: 10.0289 },

        /* Cross-border */
        { name: "Inuvik Satellite Station (DLR antennas)", operator: "DLR (in cooperation with NRCan and SSC)", location: "Inuvik, Northwest Territories, Canada (Overseas, CAN)", bands: "13 m X/S-band; TanDEM-X and Sentinel-5P polar downlink", source: { label: "DLR · Inuvik receiving station", url: "https://www.dlr.de/content/en/research-facilities/ground-station-inuvik.html" }, lat: 68.3176, lng: -133.5339 },
        { name: "GARS O'Higgins Antarctic Receiving Station (DLR)", operator: "DLR German Remote Sensing Data Center", location: "Base General Bernardo O'Higgins, Antarctic Peninsula (Overseas, ATA)", bands: "9 m X/S-band; TerraSAR-X, TanDEM-X, Sentinel polar downlink; operational since 1991", source: { label: "DLR · GARS O'Higgins", url: "https://www.dlr.de/en/eoc/research-transfer/research-infrastructure/german-antarctic-receiving-station-gars-ohiggins" }, lat: -63.3208, lng: -57.9000 },
        { name: "Svalbard EPS station (EUMETSAT)", operator: "EUMETSAT", location: "Platåberget, Longyearbyen, Svalbard, Norway (Overseas, NOR)", bands: "Triple-frequency 10 m antennas; Metop TT&C and mission data", source: { label: "EUMETSAT · Metop ground segment", url: "https://www.eumetsat.int/metop-ground-segment" }, lat: 78.2297, lng: 15.4075 },
        { name: "Leuk Earth Station (EUMETSAT)", operator: "EUMETSAT", location: "Leuk, Valais, Switzerland (Overseas, CHE)", bands: "Ka-band data acquisition for Meteosat Third Generation; inaugurated 2022", source: { label: "EUMETSAT · ground network", url: "https://www.eumetsat.int/about-us/ground-network" }, lat: 46.3170, lng: 7.6303 },
        { name: "Harwell EDRS ground station (DLR participation)", operator: "DLR with UK Space Agency at Harwell", location: "Harwell Campus, Oxfordshire, United Kingdom (Overseas, GBR)", bands: "EDRS-A receiving station; data relay support", source: { label: "DLR · EDRS network", url: "https://geospatialworld.net/news/astrium-selects-dlr-for-the-edrs-ground-network/" }, lat: 51.5713, lng: -1.3083 },
    ],
    EGY: [
        { name: 'Aswan X-band Receiving Station', operator: 'NARSS / EgSA', location: 'Aswan', bands: 'X-band payload data reception', source: { label: 'NARSS', url: 'https://en.wikipedia.org/wiki/National_Authority_for_Remote_Sensing_and_Space_Sciences' }, lat: 24.0889, lng: 32.8998 },
        { name: 'Satellite Mission Control Centre', operator: 'Egyptian Space Agency (EgSA)', location: 'Egyptian Space City, New Administrative Capital', bands: 'Satellite mission control and TT&C', source: { label: 'EgSA', url: 'https://egsa-space-technology-portal.com/' } },
    ],
    EST: [
        { name: 'Tartu Observatory ground station', operator: 'University of Tartu', location: 'Tõravere, near Tartu', bands: '70 cm / 2 m band; CubeSat ground station', source: { label: 'University of Tartu · ESTCube', url: 'https://en.wikipedia.org/wiki/ESTCube-1' }, lat: 58.2647, lng: 26.466 },
    ],
    FIN: [
        { name: 'NorthBase Muonio station', operator: 'Atlas Space Operations', location: 'Muonio, Lapland', bands: '3.9 m, S/X-band', source: { label: 'Atlas Space Operations · Federated Ground Network', url: 'https://atlasspace.com/federated-ground-network/' }, lat: 67.9576, lng: 23.681 },
    ],
    FRA: [
        { name: 'Kourou ESTRACK station', operator: 'ESA', location: 'Kourou, French Guiana', bands: '15 m, S/X-band; launcher and near-Earth tracking', source: ESTRACK, lat: 5.2515, lng: -52.8047 },
        { name: 'Rambouillet Teleport', operator: 'Eutelsat', location: 'Rambouillet, near Paris', bands: 'Main Eutelsat teleport', source: { label: 'Eutelsat teleports', url: 'https://www.eutelsat.com/en/home.html' }, lat: 48.5495, lng: 1.7826 },
    
        { name: "CNES Toulouse Space Centre (CST)", operator: "CNES", location: "Toulouse, Occitanie", bands: "Mission control hub, multi-band TT&C and payload operations", source: { label: "CNES", url: "https://cnes.fr/" }, lat: 43.6047, lng: 1.4442 },
        { name: "Aussaguel tracking station", operator: "CNES", location: "Issus-Aussaguel, Haute-Garonne", bands: "S band TT&C, telecommand for CNES missions", source: { label: "CNES", url: "https://cnes.fr/" }, lat: 43.45, lng: 1.5 },
        { name: "Kourou CNES ground station", operator: "CNES", location: "Kourou, French Guiana", bands: "S and X band TT&C for launcher and LEO support", source: { label: "CNES", url: "https://cnes.fr/" }, lat: 5.2515, lng: -52.8047 },
        { name: "Hartebeesthoek CNES collaboration", operator: "CNES with SANSA", location: "Hartebeesthoek, South Africa", bands: "S band downrange TT&C for Ariane and LEO missions", source: { label: "CNES", url: "https://cnes.fr/" }, lat: -25.8897, lng: 27.6856 },
        { name: "ESTRACK Cebreros (ESA, French participation)", operator: "ESA with CNES contribution", location: "Cebreros, Avila, Spain", bands: "35 m deep-space X and Ka band", source: { label: "ESA ESTRACK", url: "https://www.esa.int/Enabling_Support/Operations/ESTRACK" }, lat: 40.4528, lng: -4.3672 },
        { name: "Pleumeur-Bodou earth station", operator: "Orange and CNES heritage site", location: "Pleumeur-Bodou, Cotes-d'Armor", bands: "Historic Telstar telecom site; current Ku and C band telecom relay", source: { label: "CNES", url: "https://cnes.fr/" }, lat: 48.7833, lng: -3.5333 },
        { name: "Kerguelen tracking station", operator: "CNES", location: "Port-aux-Francais, Kerguelen Islands", bands: "S band TT&C, downrange support and Argos reception", source: { label: "CNES", url: "https://cnes.fr/" }, lat: -49.35, lng: 70.22 },

        /* Cross-border */
        { name: "Hartebeesthoek CNES tracking station", operator: "CNES (hosted by SANSA HartRAO)", location: "Hartebeesthoek, near Pretoria, South Africa (Overseas, ZAF)", bands: "S-band downrange TT&C for Ariane and CNES LEO missions", source: { label: "CNES · Centre Spatial Guyanais tracking", url: "https://centrespatialguyanais.cnes.fr/en/localisation-telemesure" }, lat: -25.8897, lng: 27.6856 },
        { name: "Natal downrange tracking station (CNES)", operator: "CNES (hosted by AEB Barreira do Inferno)", location: "Natal, Rio Grande do Norte, Brazil (Overseas, BRA)", bands: "S-band downrange tracking for Ariane upper-stage ignition", source: { label: "CNES · Centre Spatial Guyanais tracking", url: "https://centrespatialguyanais.cnes.fr/en/localisation-telemesure" }, lat: -5.9215, lng: -35.1689 },
        { name: "Libreville downrange tracking station (CNES)", operator: "CNES (hosted by Gabonese telecom partner)", location: "Libreville, Gabon (Overseas, GAB)", bands: "S-band downrange tracking for Ariane third-stage propulsion end", source: { label: "CNES · Centre Spatial Guyanais tracking", url: "https://centrespatialguyanais.cnes.fr/en/localisation-telemesure" }, lat: 0.4162, lng: 9.4673 },
        { name: "Madeira teleport (Eutelsat / Skylogic)", operator: "Eutelsat", location: "Madeira Island, Portugal (Overseas, PRT)", bands: "Ku/Ka-band gateway; Eutelsat Konnect support", source: { label: "Advanced Television · Eutelsat teleports", url: "https://www.advanced-television.com/2024/05/07/eutelsat-mulls-teleport-options/" }, lat: 32.7607, lng: -16.9595 },
        { name: "Mexico teleport (Eutelsat Americas)", operator: "Eutelsat Americas", location: "Iztapalapa region, Mexico City, Mexico (Overseas, MEX)", bands: "C/Ku-band gateway for Latin America", source: { label: "Advanced Television · Eutelsat teleports", url: "https://www.advanced-television.com/2024/05/07/eutelsat-mulls-teleport-options/" }, lat: 19.3574, lng: -99.0716 },
    ],
    GHA: [
        { name: 'Accra ground station', operator: 'Viasat Real-Time Earth', location: 'Accra', bands: '7.3 m, L/S/X/Ka-band', source: VIASAT, lat: 5.6037, lng: -0.187 },
        { name: 'Sunyani station', operator: 'Atlas Space Operations', location: 'Sunyani', bands: '3 m, S-band', source: { label: 'Atlas Space Operations', url: 'https://atlasspace.com/federated-ground-network/' }, lat: 7.3349, lng: -2.3268 },
    ],
    GRC: [
        { name: 'Nemea station', operator: 'KSAT', location: 'Nemea', bands: 'Multi-band ground station', source: KSAT('https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services'), lat: 39.0742, lng: 21.8243 },
    ],
    GRL: [
        { name: 'Nuuk station', operator: 'KSAT', location: 'Nuuk', bands: 'Multi-band polar ground station', source: KSAT('https://www.eoportal.org/other-space-activities/ksat'), lat: 64.1814, lng: -51.6941 },
    ],
    IND: [
        { name: 'Indian Deep Space Network (IDSN)', operator: 'ISRO', location: 'Byalalu, near Bengaluru', bands: '32 m + 18 m antennas; S/X-band deep-space', source: { label: 'Indian Deep Space Network', url: 'https://en.wikipedia.org/wiki/Indian_Deep_Space_Network' }, lat: 12.901, lng: 77.3678 },
        { name: 'ISTRAC Bengaluru', operator: 'ISRO (ISTRAC)', location: 'Bengaluru, Karnataka', bands: 'TT&C network headquarters', source: ISTRAC, lat: 12.9716, lng: 77.5946 },
        { name: 'ISTRAC Lucknow', operator: 'ISRO (ISTRAC)', location: 'Lucknow, Uttar Pradesh', bands: 'TT&C', source: ISTRAC, lat: 26.8467, lng: 80.9462 },
        { name: 'ISTRAC Sriharikota', operator: 'ISRO (ISTRAC)', location: 'Sriharikota, Andhra Pradesh', bands: 'Launch-vehicle tracking and TT&C', source: ISTRAC, lat: 13.72, lng: 80.23 },
        { name: 'ISTRAC Port Blair', operator: 'ISRO (ISTRAC)', location: 'Port Blair, Andaman & Nicobar', bands: 'TT&C', source: ISTRAC, lat: 11.6234, lng: 92.7265 },
        { name: 'ISTRAC Thiruvananthapuram', operator: 'ISRO (ISTRAC)', location: 'Thiruvananthapuram, Kerala', bands: 'TT&C', source: ISTRAC, lat: 8.5241, lng: 76.9366 },
    
        { name: "ISTRAC Bangalore Spacecraft Control Centre", operator: "ISRO Telemetry Tracking and Command Network (ISTRAC)", location: "Peenya, Bangalore, Karnataka", bands: "Multi-mission control centre; S and X band TT&C network hub", source: { label: "ISRO ISTRAC", url: "https://www.isro.gov.in/ISTRAC.html" }, lat: 12.9716, lng: 77.5946 },
        { name: "ISTRAC Lucknow tracking station", operator: "ISTRAC", location: "Lucknow, Uttar Pradesh", bands: "S band TT&C for LEO launch ascent and on-orbit support", source: { label: "ISRO ISTRAC", url: "https://www.isro.gov.in/ISTRAC.html" }, lat: 26.8467, lng: 80.9462 },
        { name: "ISTRAC Sriharikota SHAR ground station", operator: "ISTRAC", location: "Sriharikota, Andhra Pradesh", bands: "S band launch TT&C and downrange support", source: { label: "ISRO ISTRAC", url: "https://www.isro.gov.in/ISTRAC.html" }, lat: 13.72, lng: 80.23 },
        { name: "ISTRAC Port Blair tracking station", operator: "ISTRAC", location: "Port Blair, Andaman and Nicobar Islands", bands: "S band TT&C and launch downrange tracking", source: { label: "ISRO ISTRAC", url: "https://www.isro.gov.in/ISTRAC.html" }, lat: 11.6234, lng: 92.7265 },
        { name: "ISTRAC Mauritius ground station", operator: "ISTRAC (overseas)", location: "Mauritius", bands: "S band TT&C for launch ascent over the Indian Ocean", source: { label: "ISRO ISTRAC", url: "https://www.isro.gov.in/ISTRAC.html" }, lat: -20.3484, lng: 57.5522 },
        { name: "ISTRAC Brunei ground station", operator: "ISTRAC (overseas)", location: "Brunei Darussalam", bands: "S band TT&C downrange support", source: { label: "ISRO ISTRAC", url: "https://www.isro.gov.in/ISTRAC.html" }, lat: 4.5353, lng: 114.7277 },
        { name: "Indian Deep Space Network (IDSN) Byalalu", operator: "ISRO", location: "Byalalu, Karnataka", bands: "32 m and 18 m antennas, S and X band deep-space (Chandrayaan, Mangalyaan, Aditya-L1)", source: { label: "ISRO IDSN", url: "https://www.isro.gov.in/" }, lat: 12.901, lng: 77.3678 },
        { name: "Master Control Facility Hassan", operator: "ISRO", location: "Hassan, Karnataka", bands: "C and Ku band TT&C for INSAT and GSAT geostationary satellites", source: { label: "ISRO MCF", url: "https://www.isro.gov.in/" } },
        { name: "Master Control Facility Bhopal", operator: "ISRO", location: "Bhopal, Madhya Pradesh", bands: "C and Ku band TT&C for INSAT and GSAT fleet (redundant to Hassan)", source: { label: "ISRO MCF", url: "https://www.isro.gov.in/" } },
        { name: "National Remote Sensing Centre Shadnagar", operator: "ISRO NRSC", location: "Shadnagar, Telangana", bands: "X band EO reception for Resourcesat, Cartosat and partner satellites", source: { label: "ISRO NRSC", url: "https://www.nrsc.gov.in/" } },
        { name: "Antarctic Bharati ground station", operator: "ISRO with National Centre for Polar and Ocean Research", location: "Bharati Station, Larsemann Hills, Antarctica", bands: "X band polar EO data reception for Indian and partner satellites", source: { label: "ISRO NRSC", url: "https://www.nrsc.gov.in/" }, lat: -69.3833, lng: 76.3833 },
        { name: "IRNSS / NavIC ground network operations", operator: "ISRO Satellite Navigation Programme", location: "Multiple sites incl. Hassan and Bhopal control facilities", bands: "L5 and S band navigation monitoring and uplink", source: { label: "ISRO", url: "https://www.isro.gov.in/" } },

        /* Cross-border */
        { name: "ISTRAC Biak ground station", operator: "ISTRAC (overseas)", location: "Biak, Papua, Indonesia (Overseas, IDN)", bands: "S-band TT&C for equatorial launches", source: { label: "ISRO ISTRAC · Wikipedia", url: "https://en.wikipedia.org/wiki/ISRO_Telemetry,_Tracking_and_Command_Network" }, lat: -1.1900, lng: 136.1100 },
        { name: "Antarctic Bharati ground station (NRSC)", operator: "ISRO with National Centre for Polar and Ocean Research", location: "Bharati Station, Larsemann Hills, East Antarctica (Overseas, ATA)", bands: "X-band polar EO data reception; commissioned 2013", source: { label: "ISRO NRSC", url: "https://www.nrsc.gov.in/" }, lat: -69.4067, lng: 76.1908 },
    ],
    IDN: [
        { name: 'Rumpin Ground Station', operator: 'BRIN (formerly LAPAN)', location: 'Rumpin, West Java', bands: 'Main satellite control station; TT&C and data acquisition', source: { label: 'BRIN / LAPAN', url: 'https://en.wikipedia.org/wiki/National_Institute_of_Aeronautics_and_Space' }, lat: -6.3811, lng: 106.6311 },
        { name: 'Parepare Earth Station', operator: 'BRIN (formerly LAPAN)', location: 'Parepare, South Sulawesi', bands: 'Remote-sensing satellite data reception', source: { label: 'BRIN / USGS Landsat ground network', url: 'https://landsat.usgs.gov/RPI' }, lat: -3.9844, lng: 119.6256 },
        { name: 'Biak Ground Station', operator: 'BRIN', location: 'Biak, Papua', bands: 'TT&C and satellite data acquisition', source: { label: 'eoPortal · LAPAN-A3', url: 'https://www.eoportal.org/satellite-missions/lapan-a3' }, lat: -1.19, lng: 136.11 },
    ],
    IRN: [
        { name: 'Mahdasht Satellite Control Centre (Alborz Space Centre)', operator: 'Iranian Space Agency', location: 'Mahdasht, Karaj', bands: 'Satellite ground control and remote-sensing data reception', source: { label: 'Iranian Space Agency', url: 'https://en.wikipedia.org/wiki/Iranian_Space_Agency' } },
    ],
    IRL: [
        { name: 'Ireland 1', operator: 'AWS Ground Station', location: 'Ireland', bands: 'S/X-band GSaaS', source: AWS, lat: 53.4129, lng: -8.2439 },
        { name: 'Leaf Line Ireland station', operator: 'Leaf Space', location: 'Ireland', bands: 'UHF/S/X/Ka network bands', source: { label: 'Leaf Space network', url: 'https://spacenews.com/leaf-space-adds-five-ground-stations/' }, lat: 53.4129, lng: -8.2439 },
    ],
    ISR: [
        { name: 'IAI Mabat Ground Control Station', operator: 'Israel Aerospace Industries', location: 'Yehud', bands: 'Satellite control and command (Ofeq / EROS programmes)', source: { label: 'eoPortal · OPTSAT-3000', url: 'https://www.eoportal.org/satellite-missions/optsat-3000' }, lat: 31.0461, lng: 34.8516 },
    ],
    ITA: [
        { name: 'Turin Teleport', operator: 'Eutelsat', location: 'Near Turin', bands: 'Eutelsat teleport', source: { label: 'Eutelsat', url: 'https://www.eutelsat.com/en/home.html' } },
        { name: 'Cagliari Teleport', operator: 'Eutelsat', location: 'Cagliari, Sardinia', bands: 'Eutelsat teleport', source: { label: 'Eutelsat', url: 'https://www.eutelsat.com/en/home.html' } },
        { name: 'Fucino Space Centre', operator: 'Telespazio', location: 'Fucino, Abruzzo', bands: 'Major civilian teleport and satellite control', source: { label: 'SSC partner stations', url: 'https://sscspace.com/services/satellite-ground-stations/our-stations/' } },

        /* Cross-border */
        { name: "Luigi Broglio Malindi Space Centre (ASI)", operator: "Italian Space Agency (ASI), operated with Telespazio and Kenyan staff", location: "Ngomeni Bay, Malindi, Kilifi County, Kenya (Overseas, KEN)", bands: "S-band TT&C and satellite communications; historic San Marco launch site", source: { label: "ASI · Broglio Space Centre", url: "https://www.asi.it/en/the-agency/the-space-centers/luigi-broglio-space-center/" }, lat: -2.9956, lng: 40.1944 },
        { name: "Telespazio Brazil teleport", operator: "Telespazio Brazil", location: "Rio de Janeiro region, Brazil (Overseas, BRA)", bands: "C/Ku-band commercial teleport; Italian commercial subsidiary", source: { label: "Telespazio · space centres and teleports", url: "https://www.telespazio.com/en/business/space-centres-teleports" }, lat: -22.9068, lng: -43.1729 },
        { name: "Telespazio Argentina teleport (Benavidez)", operator: "Telespazio Argentina", location: "Benavidez, Buenos Aires Province, Argentina (Overseas, ARG)", bands: "C/Ku-band commercial teleport", source: { label: "Telespazio · space centres and teleports", url: "https://www.telespazio.com/en/business/space-centres-teleports" }, lat: -34.4078, lng: -58.7044 },
        { name: "Cheia Satellite Communications Centre (Telespazio / RARTEL)", operator: "RARTEL (Telespazio joint venture)", location: "Cheia, Prahova County, Romania (Overseas, ROU)", bands: "12 antennas, C and Ku bands; teleport and in-orbit control", source: { label: "Telespazio · space centres and teleports", url: "https://www.telespazio.com/en/business/space-centres-teleports" }, lat: 45.4500, lng: 25.9333 },
        { name: "Leaf Line Bulgaria station", operator: "Leaf Space", location: "Bulgaria (Overseas, BGR)", bands: "UHF/S/X/Ka network bands", source: { label: "Leaf Space network", url: "https://leaf.space/gs-network-and-deployment-plan/" }, lat: 42.6977, lng: 23.3219 },
        { name: "Leaf Line Ireland station", operator: "Leaf Space", location: "Ireland (Overseas, IRL)", bands: "UHF/S/X/Ka network bands", source: { label: "Leaf Space network", url: "https://leaf.space/gs-network-and-deployment-plan/" }, lat: 53.3498, lng: -6.2603 },
        { name: "Leaf Line Lithuania station", operator: "Leaf Space", location: "Lithuania (Overseas, LTU)", bands: "UHF/S/X/Ka network bands", source: { label: "Leaf Space network", url: "https://leaf.space/gs-network-and-deployment-plan/" }, lat: 54.6872, lng: 25.2797 },
        { name: "Leaf Line Punta Arenas teleport", operator: "Leaf Space", location: "Punta Arenas, Magallanes, Chile (Overseas, CHL)", bands: "Two full-motion antennas", source: { label: "Leaf Space in Chile", url: "https://leaf.space/leaf-space-in-chile/" }, lat: -53.1626, lng: -70.9081 },
        { name: "Leaf Line Iceland station", operator: "Leaf Space", location: "Iceland (Overseas, ISL)", bands: "UHF/S/X/Ka", source: { label: "Leaf Space · 2024 deployment", url: "https://leaf.space/leaf-space-adds-five-new-ground-stations-to-global-network-increases-capacity-to-address-growing-customer-demand/" }, lat: 64.1466, lng: -21.9426 },
    ],
    JPN: [
        { name: 'Usuda Deep Space Center', operator: 'JAXA', location: 'Saku, Nagano', bands: '64 m antenna, deep-space tracking', source: { label: 'JAXA · Usuda Deep Space Center', url: 'https://global.jaxa.jp/about/centers/udsc/index.html' } },
        { name: 'Uchinoura Space Center', operator: 'JAXA', location: 'Kimotsuki, Kagoshima', bands: '34 m + 20 m antennas; deep-space and Earth-orbit tracking', source: { label: 'JAXA · Uchinoura Space Center', url: 'https://global.jaxa.jp/about/centers/usc/index.html' } },
        { name: 'Katsuura Tracking and Communications Station', operator: 'JAXA', location: 'Katsuura, Chiba', bands: 'Satellite tracking and control', source: { label: 'JAXA · Katsuura', url: 'https://global.jaxa.jp/about/centers/ktcs/index.html' }, lat: 35.15, lng: 140.2997 },
        { name: 'Masuda Tracking and Communications Station', operator: 'JAXA', location: 'Tanegashima, Kagoshima', bands: 'Satellite tracking and control', source: { label: 'JAXA · Masuda', url: 'https://global.jaxa.jp/about/centers/mtcs/index.html' } },
        { name: 'Okinawa Tracking and Communications Station', operator: 'JAXA', location: 'Okinawa', bands: 'Satellite tracking and control', source: { label: 'JAXA · Okinawa', url: 'https://global.jaxa.jp/about/centers/otcs/index.html' }, lat: 26.5013, lng: 127.9454 },
    
        { name: "Tsukuba Space Center", operator: "JAXA", location: "Tsukuba, Ibaraki", bands: "Mission control hub; multi-band TT&C for ISS Kibo and Earth-observation", source: { label: "JAXA", url: "https://global.jaxa.jp/" }, lat: 36.083, lng: 140.0769 },
        { name: "Sagamihara Campus (ISAS)", operator: "JAXA Institute of Space and Astronautical Science", location: "Sagamihara, Kanagawa", bands: "Deep-space and planetary mission operations centre", source: { label: "JAXA ISAS", url: "https://www.isas.jaxa.jp/en/" }, lat: 35.576, lng: 139.418 },
        { name: "Misasa Deep Space Station", operator: "JAXA", location: "Saku, Nagano", bands: "54 m GREAT antenna, X and Ka band deep-space (successor to Usuda)", source: { label: "JAXA", url: "https://global.jaxa.jp/" } },
        { name: "Ogasawara Downrange Station", operator: "JAXA", location: "Chichijima, Ogasawara Islands", bands: "S band downrange tracking for Tanegashima launches", source: { label: "JAXA", url: "https://global.jaxa.jp/" } },
        { name: "Uchinoura Tracking and Communications Station", operator: "JAXA", location: "Kimotsuki, Kagoshima", bands: "S band launch TT&C co-located with Uchinoura Space Center", source: { label: "JAXA", url: "https://global.jaxa.jp/" } },

        /* Cross-border */
        { name: "Mingenew Tracking Station (JAXA)", operator: "JAXA (overseas)", location: "Mingenew, Western Australia (Overseas, AUS)", bands: "S/X-band downrange TT&C and LEO data acquisition", source: { label: "JAXA tracking facilities", url: "https://track.sfo.jaxa.jp/en/facilities/index.html" }, lat: -29.1940, lng: 115.4410 },
        { name: "Maspalomas Tracking Station (JAXA, INTA co-host)", operator: "JAXA (hosted by INTA)", location: "Maspalomas, Gran Canaria, Spain (Overseas, ESP)", bands: "Overseas TT&C and data acquisition", source: { label: "JAXA tracking facilities", url: "https://track.sfo.jaxa.jp/en/facilities/index.html" }, lat: 27.7639, lng: -15.6336 },
        { name: "Santiago Tracking Station (JAXA)", operator: "JAXA (overseas)", location: "Santiago, Chile (Overseas, CHL)", bands: "S-band TT&C; southern hemisphere downrange tracking", source: { label: "JAXA tracking facilities", url: "https://track.sfo.jaxa.jp/en/facilities/index.html" }, lat: -33.4489, lng: -70.6693 },
        { name: "Kiruna Tracking Station (JAXA)", operator: "JAXA (hosted by SSC Esrange)", location: "Esrange, Kiruna, Sweden (Overseas, SWE)", bands: "Polar S/X-band downlink for JAXA LEO satellites", source: { label: "JAXA tracking facilities", url: "https://track.sfo.jaxa.jp/en/facilities/index.html" }, lat: 67.8939, lng: 21.1069 },
    ],
    KAZ: [
        { name: 'Akkol Space Communications Centre', operator: 'JSC RCSC', location: 'Akkol, Akmola Region', bands: 'Primary ground control for KazSat satellites', source: { label: 'RCSC · Infrastructure', url: 'https://www.rcsc.kz/Infrastructure/AkkolEng' }, lat: 51.9908, lng: 70.9436 },
        { name: 'Kokterek backup control station', operator: 'JSC RCSC', location: 'Ili district, Almaty Region', bands: 'Backup ground control for KazSat', source: { label: 'RCSC · Infrastructure', url: 'https://www.rcsc.kz/Infrastructure/AkkolEng' }, lat: 48.0196, lng: 66.9237 },
    ],
    KEN: [
        { name: 'Luigi Broglio Malindi Space Centre', operator: 'Italian Space Agency (ASI), with Kenyan personnel', location: 'Malindi, Kilifi County', bands: 'TT&C and satellite communications ground station', source: { label: 'Broglio Space Centre', url: 'https://en.wikipedia.org/wiki/Broglio_Space_Center' }, lat: -3.2175, lng: 40.1191 },
    
        { name: "Malindi TT&C Station (cooperation)", operator: "CLTC, cooperative with the Italian Space Agency Broglio Space Centre", location: "Malindi, Kenya (Overseas, KEN)", bands: "S-band TT&C cooperation for Chinese crewed and LEO missions", source: { label: "China Manned Space Agency · TT&C and Communications", url: "https://en.cmse.gov.cn/constitutes/ttcandcommunications/" }, lat: -3.2175, lng: 40.1191 },
    ],
    KIR: [
        { name: "Tarawa TT&C Station (historical)", operator: "CLTC (operational 1997–2003)", location: "Bikenibeu, South Tarawa, Kiribati (Overseas, KIR)", bands: "Pacific TT&C for crewed and unmanned missions; dismantled in 2003 after Kiribati recognised Taiwan", source: { label: "GlobalSecurity · Chinese Space Facilities in Kiribati", url: "https://www.globalsecurity.org/space/world/china/kiribati.htm" }, lat: 1.4518, lng: 172.9717 },
    ],
    KOR: [
        { name: 'Korea Deep Space Antenna (KDSA)', operator: 'KARI', location: 'Yeoju, Gyeonggi-do', bands: '35 m antenna; deep-space communication', source: { label: 'KARI', url: 'https://www.kari.re.kr//eng/contents/197' } },
        { name: 'Seoul 1', operator: 'AWS Ground Station', location: 'Seoul', bands: 'S/X-band GSaaS', source: AWS, lat: 37.5665, lng: 126.978 },
    
        { name: "KARI Daejeon headquarters control centre", operator: "Korea Aerospace Research Institute (KARI)", location: "Daejeon", bands: "S and X band TT&C; mission control for KOMPSAT and Nuri programmes", source: { label: "KARI", url: "https://www.kari.re.kr/eng/" }, lat: 36.3504, lng: 127.3845 },
        { name: "Naro Space Center tracking station", operator: "KARI", location: "Goheung, South Jeolla", bands: "S band launch TT&C and downrange tracking", source: { label: "KARI", url: "https://www.kari.re.kr/eng/" }, lat: 34.431, lng: 127.535 },
        { name: "Jeju Tracking Station", operator: "KARI", location: "Jeju Island", bands: "S band downrange tracking and telemetry for Naro launches", source: { label: "KARI", url: "https://www.kari.re.kr/eng/" }, lat: 33.4996, lng: 126.5312 },
        { name: "Korea Astronomy and Space Science Institute (KASI) Daejeon", operator: "KASI", location: "Daejeon", bands: "Radio astronomy and VLBI; space-weather monitoring", source: { label: "KASI", url: "https://www.kasi.re.kr/eng/" }, lat: 36.3504, lng: 127.3845 },
        { name: "Korean VLBI Network Yonsei station", operator: "KASI", location: "Seoul", bands: "21 m radio telescope, K and Q band VLBI", source: { label: "KASI", url: "https://www.kasi.re.kr/eng/" }, lat: 37.5665, lng: 126.978 },
        { name: "Korean VLBI Network Ulsan station", operator: "KASI", location: "Ulsan", bands: "21 m radio telescope, K and Q band VLBI", source: { label: "KASI", url: "https://www.kasi.re.kr/eng/" } },

        /* Cross-border */
        { name: "Palau Tracking Station (KARI)", operator: "KARI", location: "Palau (Overseas, PLW)", bands: "S-band downrange TT&C for Nuri (KSLV-II) Pacific tracks", source: { label: "KARI · Palau Tracking Station", url: "https://www.kari.re.kr/eng/" }, lat: 7.5150, lng: 134.5825 },
    ],
    LVA: [
        { name: 'Irbene Ground Station', operator: 'SSC', location: 'Irbene, near Ventspils', bands: 'Ground station services', source: SSC, lat: 57.5535, lng: 21.8543 },
    ],
    LTU: [
        { name: 'Leaf Line Lithuania station', operator: 'Leaf Space', location: 'Lithuania', bands: 'UHF/S/X/Ka network bands', source: { label: 'Leaf Space network', url: 'https://spacenews.com/leaf-space-adds-five-ground-stations/' }, lat: 55.1694, lng: 23.8813 },
    ],
    LUX: [
        { name: 'Betzdorf Teleport', operator: 'SES', location: 'Betzdorf', bands: 'Primary SES teleport and headquarters', source: { label: 'SES', url: 'https://www.ses.com/' }, lat: 49.8153, lng: 6.1296 },

        /* Cross-border */
        { name: "Woodbine Teleport (SES)", operator: "SES", location: "Woodbine, Maryland, United States (Overseas, USA)", bands: "Major US teleport; GEO and O3b mPOWER gateway", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 39.3372, lng: -77.0667 },
        { name: "Manassas Teleport (SES)", operator: "SES", location: "Manassas, Virginia, United States (Overseas, USA)", bands: "GEO teleport and O3b mPOWER gateway", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 38.7509, lng: -77.4753 },
        { name: "Vernon Valley Teleport (SES)", operator: "SES", location: "Vernon Valley, New Jersey, United States (Overseas, USA)", bands: "GEO teleport", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 41.2270, lng: -74.4860 },
        { name: "Brewster Teleport (SES)", operator: "SES", location: "Brewster, Washington, United States (Overseas, USA)", bands: "Pacific GEO teleport", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 48.0978, lng: -119.7800 },
        { name: "Hawley Teleport (SES)", operator: "SES", location: "Hawley, Pennsylvania, United States (Overseas, USA)", bands: "O3b mPOWER gateway", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 41.4762, lng: -75.1816 },
        { name: "Bucharest Teleport (SES)", operator: "SES", location: "Bucharest, Romania (Overseas, ROU)", bands: "European GEO teleport", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 44.4268, lng: 26.1025 },
        { name: "Stockholm Teleport (SES)", operator: "SES", location: "Stockholm, Sweden (Overseas, SWE)", bands: "Northern GEO teleport", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 59.3293, lng: 18.0686 },
        { name: "Riga Teleport (SES)", operator: "SES", location: "Riga, Latvia (Overseas, LVA)", bands: "European hub teleport", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 56.9496, lng: 24.1052 },
        { name: "Fujairah Teleport (SES)", operator: "SES", location: "Fujairah, United Arab Emirates (Overseas, ARE)", bands: "Middle East regional teleport", source: { label: "SES · network map", url: "https://www.ses.com/" }, lat: 25.1288, lng: 56.3265 },
    ],
    MYS: [
        { name: 'MEASAT Teleport & Broadcast Centre', operator: 'MEASAT Satellite Systems', location: 'Cyberjaya', bands: 'Hybrid teleport across five satellites', source: { label: 'MEASAT · Facilities', url: 'https://www.measat.com/about-us/facilities/' }, lat: 2.9213, lng: 101.6559 },
        { name: 'Gunung Raya satellite control facility', operator: 'MEASAT Satellite Systems', location: 'Gunung Raya, Langkawi', bands: 'Satellite control facility', source: { label: 'MEASAT Satellite Systems', url: 'https://en.wikipedia.org/wiki/MEASAT_Satellite_Systems' }, lat: 6.37, lng: 99.74 },
        { name: 'Malaysia Space Centre', operator: 'MYSA (Malaysian Space Agency)', location: 'Banting', bands: 'Mission Operations Centre and ground stations', source: { label: 'Malaysian Space Agency', url: 'https://en.wikipedia.org/wiki/National_Space_Agency_(Malaysia)' }, lat: 4.2105, lng: 101.9758 },
    ],
    MEX: [
        { name: 'Iztapalapa Satellite Control Centre', operator: 'Telecomm (MEXSAT)', location: 'Iztapalapa, Mexico City', bands: 'TT&C for the MEXSAT system', source: { label: 'Sistema Satelital Mexicano', url: 'https://es.wikipedia.org/wiki/Sistema_Satelital_Mexicano_(MEXSAT)' }, lat: 19.3574, lng: -99.0716 },
        { name: 'Hermosillo Satellite Control Centre', operator: 'Telecomm (MEXSAT)', location: 'Hermosillo, Sonora', bands: 'Backup TT&C centre for MEXSAT', source: { label: 'Sistema Satelital Mexicano', url: 'https://es.wikipedia.org/wiki/Sistema_Satelital_Mexicano_(MEXSAT)' }, lat: 29.0729, lng: -110.9559 },
    ],
    MUS: [
        { name: 'Mauritius ground station', operator: 'KSAT', location: 'Mauritius', bands: 'Mid-latitude multi-band ground station', source: KSAT('https://www.eoportal.org/other-space-activities/ksat'), lat: -20.3484, lng: 57.5522 },
    ],
    NZL: [
        { name: 'Awarua Satellite Ground Station', operator: 'Space Operations New Zealand', location: 'Awarua, near Invercargill', bands: 'LEO TT&C and data downlink; hosts KSAT and Leaf Space antennas', source: { label: 'Awarua Satellite Ground Station', url: 'https://en.wikipedia.org/wiki/Awarua_Satellite_Ground_Station' }, lat: -46.5167, lng: 168.4 },
    ],
    NGA: [
        { name: 'Obasanjo Space Centre · Mission Control Ground Station', operator: 'NASRDA', location: 'Lugbe, Abuja', bands: 'Satellite command, control and EO data processing (NigeriaSat)', source: { label: 'NASRDA', url: 'https://en.wikipedia.org/wiki/National_Space_Research_and_Development_Agency' }, lat: 9.0765, lng: 7.4225 },
    ],
    NAM: [
        { name: "Swakopmund TT&C Station", operator: "CLTC (China Satellite Launch and Tracking Control General)", location: "Swakopmund, Namibia (Overseas, NAM)", bands: "S-band TT&C; crewed-flight and LEO satellite support; opened July 2001", source: { label: "Swakopmund tracking station · Wikipedia", url: "https://en.wikipedia.org/wiki/Swakopmund_tracking_station" }, lat: -22.6794, lng: 14.5269 },
    ],
    NOR: [
        { name: 'SvalSat (Svalbard Satellite Station)', operator: 'KSAT', location: 'Longyearbyen, Svalbard', bands: 'C/L/S/X/Ka; 100+ antennas; hosts NASA and EUMETSAT antennas', source: KSAT('https://www.eoportal.org/other-space-activities/ksat'), lat: 78.2232, lng: 15.6267 },
        { name: 'Tromsø Station (TNOC)', operator: 'KSAT', location: 'Tromsø', bands: 'Multi-band; KSAT Network Operations Centre', source: KSAT('https://www.eoportal.org/other-space-activities/ksat'), lat: 69.6628, lng: 18.9389 },
        { name: 'Vardø station', operator: 'KSAT', location: 'Vardø', bands: 'Multi-mission ground station', source: KSAT('https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services'), lat: 70.37, lng: 31.1 },
        { name: 'Svalbard EPS station', operator: 'EUMETSAT', location: 'Svalbard', bands: 'Triple-frequency 10 m antennas; Metop TT&C and mission data', source: { label: 'EUMETSAT · Metop ground segment', url: 'https://www.eumetsat.int/metop-ground-segment' }, lat: 78.2232, lng: 15.6267 },

        /* Cross-border */
        { name: "Inuvik Satellite Station Facility (KSAT)", operator: "KSAT", location: "Inuvik, Northwest Territories, Canada (Overseas, CAN)", bands: "Multi-band polar ground station; co-managed with SSC and NRCan", source: { label: "KSAT · global ground network", url: "https://www.ksat.no/services/ground-network/ksatlite-ground-station-network/" }, lat: 68.3176, lng: -133.5339 },
        { name: "TrollSat ground station (KSAT)", operator: "KSAT", location: "Troll Station, Queen Maud Land, Antarctica (Overseas, ATA)", bands: "Polar S/X-band; southern-pole complement to SvalSat", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: -72.0117, lng: 2.5350 },
        { name: "Punta Arenas station (KSAT)", operator: "KSAT", location: "Punta Arenas, Chile (Overseas, CHL)", bands: "Multi-band southern hemisphere ground station", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: -53.1626, lng: -70.9081 },
        { name: "Awarua station (KSAT antennas, SpaceOps NZ host)", operator: "KSAT", location: "Awarua, Invercargill, New Zealand (Overseas, NZL)", bands: "S/X-band LEO TT&C and downlink", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: -46.5167, lng: 168.4000 },
        { name: "Mauritius station (KSAT)", operator: "KSAT", location: "Mauritius (Overseas, MUS)", bands: "Mid-latitude multi-band ground station", source: { label: "KSAT · eoPortal", url: "https://www.eoportal.org/other-space-activities/ksat" }, lat: -20.2333, lng: 57.5000 },
        { name: "Singapore station (KSAT)", operator: "KSAT", location: "Singapore (Overseas, SGP)", bands: "9.1 m, S/X-band; equatorial node (Near Space Network)", source: { label: "NASA · Near Space Network complexes", url: "https://www.nasa.gov/technology/space-comms/near-space-network-complexes/" }, lat: 1.3521, lng: 103.8198 },
        { name: "Dubai station (KSAT)", operator: "KSAT", location: "Dubai, United Arab Emirates (Overseas, ARE)", bands: "Mid-latitude multi-band ground station", source: { label: "KSAT · eoPortal", url: "https://www.eoportal.org/other-space-activities/ksat" }, lat: 25.1185, lng: 55.3895 },
        { name: "Panama station (KSAT)", operator: "KSAT", location: "Panama (Overseas, PAN)", bands: "Multi-band ground station", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: 8.9824, lng: -79.5199 },
        { name: "Azores station (KSAT)", operator: "KSAT", location: "Santa Maria, Azores, Portugal (Overseas, PRT)", bands: "Multi-band ground station", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: 36.9971, lng: -25.1359 },
        { name: "Hartebeesthoek antennas (KSAT at SANSA host)", operator: "KSAT", location: "Hartebeesthoek, near Pretoria, South Africa (Overseas, ZAF)", bands: "L/S/X-band; KSAT antennas hosted at SANSA HBK", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: -25.8897, lng: 27.6856 },
        { name: "Tokyo station (KSAT)", operator: "KSAT", location: "Tokyo region, Japan (Overseas, JPN)", bands: "Multi-band ground station", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: 35.6762, lng: 139.6503 },
        { name: "Hawaii station (KSAT)", operator: "KSAT", location: "Hawaii, United States (Overseas, USA)", bands: "Multi-band Pacific ground station", source: { label: "KSAT · Wikipedia", url: "https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services" }, lat: 19.8968, lng: -155.5828 },
    ],
    PAK: [
        { name: "Karachi TT&C Station", operator: "CLTC, hosted by SUPARCO", location: "Karachi, Pakistan (Overseas, PAK)", bands: "S-band TT&C; longstanding overseas node since the 1990s", source: { label: "FAS · CLTC", url: "https://nuke.fas.org/guide/china/contractor/cltc.htm" }, lat: 24.8607, lng: 67.0011 },
        { name: "Lahore TT&C support site", operator: "CLTC, cooperative with SUPARCO", location: "Lahore, Pakistan (Overseas, PAK)", bands: "TT&C cooperation site for Chinese launches over the Indian Ocean", source: { label: "GlobalSecurity · Chinese Space Facilities", url: "https://www.globalsecurity.org/space/world/china/facility.htm" }, lat: 31.5497, lng: 74.3436 },
    ],
    PAN: [
        { name: 'Panama station', operator: 'KSAT', location: 'Panama', bands: 'Multi-band ground station', source: KSAT('https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services'), lat: 8.538, lng: -80.7821 },
    ],
    PHL: [
        { name: 'PEDRO Center Ground Receiving Station', operator: 'DOST-ASTI / PhilSA', location: 'Diliman, Quezon City', bands: '3.7 m tracking antenna; multi-mission satellite data reception', source: { label: 'PEDRO Center', url: 'https://en.wikipedia.org/wiki/PEDRO_Center' }, lat: 14.65, lng: 121.0667 },
        { name: 'PEDRO Davao Ground Receiving Station', operator: 'PhilSA', location: 'Davao', bands: 'Multi-mission ground receiving station', source: { label: 'PEDRO Center', url: 'https://en.wikipedia.org/wiki/PEDRO_Center' }, lat: 7.1907, lng: 125.4553 },
        { name: 'PEDRO Iloilo Ground Receiving Station', operator: 'PhilSA', location: 'Iloilo', bands: 'Multi-mission ground receiving station', source: { label: 'PEDRO Center', url: 'https://en.wikipedia.org/wiki/PEDRO_Center' }, lat: 10.7202, lng: 122.5621 },
    ],
    PRT: [
        { name: 'Santa Maria ESTRACK station', operator: 'ESA', location: 'Santa Maria Island, Azores', bands: '5.5 m, S/X-band; launcher and near-Earth tracking', source: ESTRACK, lat: 36.9971, lng: -25.1359 },
        { name: 'Azores station', operator: 'KSAT', location: 'Azores', bands: 'Multi-band ground station', source: KSAT('https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services'), lat: 36.9971, lng: -25.1359 },
    ],
    ROU: [
        { name: 'Cheia Satellite Communications Centre', operator: 'RARTEL (Telespazio / Radiocomunicaţii)', location: 'Cheia, Prahova County', bands: '12 antennas, C and Ku bands; teleport and in-orbit control', source: { label: 'RARTEL · teleport services', url: 'https://www.rartel.ro/en/satellite-communications/teleport-services' }, lat: 45.45, lng: 25.9333 },
    ],
    RUS: [
        { name: "Yevpatoria RT-70 deep-space station", operator: "Roscosmos / Russian Space Forces (status disputed)", location: "Yevpatoria, Crimea (status disputed post-2014)", bands: "70 m antenna, S and X band deep-space communications", source: { label: "Roscosmos", url: "https://www.roscosmos.ru/" }, lat: 45.1956, lng: 33.3683 },
        { name: "Ussuriysk RT-70 deep-space station", operator: "Roscosmos", location: "Galenki, Primorsky Krai", bands: "70 m antenna, deep-space S and X band", source: { label: "Roscosmos", url: "https://www.roscosmos.ru/" }, lat: 44.0356, lng: 131.8389 },
        { name: "Bear Lakes (Medvezhi Ozyora) deep-space station", operator: "Roscosmos / RKS", location: "Medvezhi Ozyora, Moscow Oblast", bands: "64 m TNA-1500 antenna, deep-space and lunar communications", source: { label: "Russian Space Systems (RKS)", url: "https://www.russianspacesystems.ru/" }, lat: 55.88, lng: 38.01 },
        { name: "Korolyov Mission Control Centre (TsUP)", operator: "TsNIIMash / Roscosmos", location: "Korolyov, Moscow Oblast", bands: "Mission control hub for crewed and robotic missions; multi-band relay", source: { label: "TsNIIMash", url: "https://www.tsniimash.ru/" }, lat: 55.9219, lng: 37.8131 },
        { name: "Galenki TT&C complex (OKIK-15)", operator: "Russian Aerospace Forces", location: "Galenki, Primorsky Krai", bands: "Telemetry, tracking and command for military and civil spacecraft", source: { label: "Russian Ministry of Defence", url: "https://mil.ru/" }, lat: 44.0356, lng: 131.8389 },
        { name: "Klin-7 tracking station", operator: "Russian Aerospace Forces", location: "Klin, Moscow Oblast", bands: "TT&C and early warning support", source: { label: "Russian Ministry of Defence", url: "https://mil.ru/" }, lat: 56.3333, lng: 36.7167 },
        { name: "Shchyolkovo tracking station", operator: "Russian Aerospace Forces", location: "Shchyolkovo, Moscow Oblast", bands: "Optical and radio tracking", source: { label: "Russian Ministry of Defence", url: "https://mil.ru/" }, lat: 55.921, lng: 38.0011 },
        { name: "Yenisei (Krasnoyarsk) GLONASS monitoring station", operator: "Roscosmos / IAC PNT", location: "Krasnoyarsk, Siberia", bands: "GLONASS L1, L2, L3 monitoring", source: { label: "Information Analytical Center for PNT", url: "https://www.glonass-iac.ru/" }, lat: 56.0153, lng: 92.8932 },
        { name: "Yakutsk GLONASS monitoring station", operator: "Roscosmos / IAC PNT", location: "Yakutsk, Sakha Republic", bands: "GLONASS monitoring", source: { label: "Information Analytical Center for PNT", url: "https://www.glonass-iac.ru/" }, lat: 62.0339, lng: 129.7331 },
        { name: "Petropavlovsk-Kamchatsky tracking station", operator: "Russian Aerospace Forces", location: "Yelizovo, Kamchatka Krai", bands: "TT&C downrange support for eastern launches", source: { label: "Russian Ministry of Defence", url: "https://mil.ru/" }, lat: 53.1833, lng: 158.4 },
        { name: "Ulan-Ude tracking and command station", operator: "Russian Aerospace Forces", location: "Ulan-Ude, Buryatia", bands: "TT&C, low Earth orbit support", source: { label: "Russian Ministry of Defence", url: "https://mil.ru/" }, lat: 51.8333, lng: 107.6 },
        { name: "Vorkuta northern tracking station", operator: "Russian Aerospace Forces", location: "Vorkuta, Komi Republic", bands: "High-latitude TT&C", source: { label: "Russian Ministry of Defence", url: "https://mil.ru/" }, lat: 67.5, lng: 64.0333 },

        /* ── Domestic OKIK / KIK additions · cosmodromes + control centres ── */
        { name: "Krasnoznamensk Main Space Test Centre (Titov GTsIKI, OKIK-14)", operator: "Russian Aerospace Forces · Titov Main Test and Space Systems Control Centre", location: "Krasnoznamensk, Moscow Oblast", bands: "Central coordination hub of the OKIK / KIK ground network; military and civil TT&C", source: { label: "RussianSpaceWeb · Russia's space command and control infrastructure", url: "https://www.russianspaceweb.com/kik.html" }, lat: 55.60, lng: 37.05 },
        { name: "Plesetsk cosmodrome on-site TT&C complex", operator: "Russian Aerospace Forces · Plesetsk Cosmodrome", location: "Mirny, Arkhangelsk Oblast", bands: "Launch tracking and downrange TT&C for Soyuz and Angara launches", source: { label: "GlobalSecurity · Russia space facilities", url: "https://www.globalsecurity.org/space/world/russia/facility.htm" }, lat: 62.927, lng: 40.574 },
        { name: "Vostochny cosmodrome on-site TT&C complex", operator: "Roscosmos · Vostochny Cosmodrome", location: "Tsiolkovsky, Amur Oblast", bands: "Launch tracking and TT&C for Soyuz-2 launches from Vostochny", source: { label: "RussianSpaceWeb · Russia's space command and control infrastructure", url: "https://www.russianspaceweb.com/kik.html" }, lat: 51.884, lng: 128.334 },
        { name: "Yeniseisk tracking station (NIP-4)", operator: "Russian Aerospace Forces", location: "Yeniseisk, Krasnoyarsk Krai", bands: "Long-standing OKIK node; S-band TT&C for Soyuz, GLONASS and military spacecraft", source: { label: "Sven Grahn · Soviet/Russian OKIK ground station sites", url: "http://www.svengrahn.pp.se/radioind/okik/okik.htm" }, lat: 58.45, lng: 92.17 },
        { name: "Komsomolsk-on-Amur tracking station (NIP-20)", operator: "Russian Aerospace Forces", location: "Komsomolsk-on-Amur, Khabarovsk Krai", bands: "Far-East OKIK node; LEO TT&C and downrange tracking", source: { label: "Sven Grahn · Soviet/Russian OKIK ground station sites", url: "http://www.svengrahn.pp.se/radioind/okik/okik.htm" }, lat: 50.55, lng: 137.00 },
        { name: "Kaliningrad / Chkalovsk GLONASS monitoring station", operator: "Roscosmos / IAC PNT", location: "Chkalovsk, Kaliningrad Oblast", bands: "Westernmost GLONASS monitoring node (operational since 2009)", source: { label: "Information Analytical Center for PNT · station network", url: "https://www.glonass-iac.ru/" }, lat: 54.785, lng: 20.504 },

        /* ── Overseas Roscosmos GLONASS / SDCM reference network ─────── */
        { name: "Brasília GLONASS reference station (SDCM)", operator: "Roscosmos / Glavkosmos, in cooperation with the University of Brasília (UnB) and AEB", location: "University of Brasília campus, Brasília, Brazil (Overseas, RUS)", bands: "GLONASS L1/L2/L3 monitoring; first overseas SDCM site, commissioned 2014", source: { label: "GPS World · First GLONASS Station Outside Russia Opens in Brazil", url: "https://www.gpsworld.com/first-glonass-station-outside-russia-opens-brazil/" }, lat: -15.7649, lng: -47.8723 },
        { name: "Hartebeesthoek GLONASS / Sazhen-TM-BIS station", operator: "Roscosmos (Precision Instrument Systems Corporation) / SANSA / HartRAO", location: "Hartebeesthoek Radio Astronomy Observatory, near Pretoria, South Africa (Overseas, RUS)", bands: "Laser and radio ranging for GLONASS and GPS; second overseas SDCM site, commissioned 2017", source: { label: "TASS · GLONASS terrestrial station goes live in South Africa", url: "https://tass.com/science/933258" }, lat: -25.890, lng: 27.687 },
        { name: "Managua GLONASS ground station (Laguna de Nejapa)", operator: "Roscosmos / Glavkosmos, with Nicaraguan Institute of Telecommunications (Telcor)", location: "Laguna de Nejapa, near Managua, Nicaragua (Overseas, RUS)", bands: "GLONASS measurement and verification; first Central-American Roscosmos site, commissioned April 2017", source: { label: "GPS World · Russia commissions GLONASS station in Nicaragua", url: "https://www.gpsworld.com/russia-commissions-glonass-station-in-nicaragua/" }, lat: 12.151, lng: -86.290 },

        /* ── Antarctic GLONASS reference trio (Roscosmos · RAE) ──────── */
        { name: "Bellingshausen GLONASS reference station", operator: "Roscosmos / Russian Antarctic Expedition", location: "Bellingshausen Station, Collins Harbour, King George Island, Antarctica (Overseas, RUS)", bands: "GLONASS differential reference and orbit determination; first foreign augmentation site", source: { label: "Russia Beyond · New GLONASS stations to appear in Antarctica", url: "https://www.rbth.com/science_and_tech/2015/04/24/new_glonass_stations_to_appear_in_antarctica_45513.html" }, lat: -62.198, lng: -58.961 },
        { name: "Novolazarevskaya GLONASS reference station", operator: "Roscosmos / Russian Antarctic Expedition", location: "Novolazarevskaya Station, Schirmacher Oasis, Queen Maud Land, Antarctica (Overseas, RUS)", bands: "GLONASS differential reference, operational from 2010", source: { label: "Russia Beyond · New GLONASS stations to appear in Antarctica", url: "https://www.rbth.com/science_and_tech/2015/04/24/new_glonass_stations_to_appear_in_antarctica_45513.html" }, lat: -70.7667, lng: 11.8333 },
        { name: "Progress GLONASS reference station", operator: "Roscosmos / Russian Antarctic Expedition", location: "Progress Station, Larsemann Hills, East Antarctica (Overseas, RUS)", bands: "GLONASS differential reference, commissioned 2012", source: { label: "Siberian Federal University · GLONASS stations to be placed in Antarctica", url: "https://www.sfu-kras.ru/en/news/15458" }, lat: -69.3833, lng: 76.3833 },

        /* ── Heritage Soviet / Russian Navy overseas relay ───────────── */
        { name: "Vileyka 43rd Communications Centre (RJH69)", operator: "Russian Navy", location: "Vileyka, Minsk Region, Belarus (Overseas, RUS)", bands: "VLF transmitter for submarine command links; co-located time signal RJH69", source: { label: "Vileyka VLF transmitter · Wikipedia", url: "https://en.wikipedia.org/wiki/Vileyka_VLF_transmitter" }, lat: 54.488, lng: 26.929 },
    ],
    RWA: [
        { name: 'Mwulire station', operator: 'Atlas Space Operations', location: 'Mwulire, Rwamagana', bands: 'New antenna, COSMIC-2 support', source: { label: 'Atlas Space Operations · Rwanda antenna', url: 'https://atlasspace.com/atlas-enhances-global-ground-network-2-addition-new-antenna-in-rwanda/' }, lat: -1.8767, lng: 30.5117 },
    ],
    SAU: [
        { name: 'KACST Satellite Control & Receiving Station', operator: 'KACST National Satellite Technology Center', location: 'Riyadh', bands: 'Multi-satellite TT&C and image reception (SaudiSat)', source: { label: 'KACST satellite earth station', url: 'https://www.globalsecurity.org/space/world/saudi/earth.htm' }, lat: 24.7136, lng: 46.6753 },
    ],
    SGP: [
        { name: 'Singapore 1', operator: 'AWS Ground Station', location: 'Singapore', bands: 'S/X-band GSaaS', source: AWS, lat: 1.3521, lng: 103.8198 },
        { name: 'Singapore KSAT station', operator: 'KSAT', location: 'Singapore', bands: '9.1 m, S/X-band (Near Space Network)', source: NSN, lat: 1.3521, lng: 103.8198 },
        { name: 'Bukit Timah Satellite Earth Station', operator: 'Singtel', location: 'Bukit Timah', bands: 'Teleport and satellite data communications', source: { label: 'Bukit Timah Satellite Earth Station', url: 'https://en.wikipedia.org/wiki/Bukit_Timah_Satellite_Earth_Station' }, lat: 1.3521, lng: 103.8198 },
        { name: 'Seletar Teleport', operator: 'Singtel', location: 'Yio Chu Kang', bands: 'Satellite teleport', source: { label: 'Seletar Teleport', url: 'https://en.wikipedia.org/wiki/Seletar_Teleport' }, lat: 1.3521, lng: 103.8198 },
    ],
    ZAF: [
        { name: 'Hartebeesthoek (HBK)', operator: 'SANSA Space Operations', location: 'Magaliesburg, near Pretoria', bands: 'L/S/C/X/Ku/Ka/UHF; TT&C for LEO/GEO; supports lunar missions', source: { label: 'SANSA Space Operations', url: 'https://www.sansa.org.za/programmes/space-operations/' }, lat: -25.7479, lng: 28.2293 },
        { name: 'Matjiesfontein deep-space complex', operator: 'SANSA Space Operations', location: 'Matjiesfontein, Western Cape', bands: 'Deep-space ground complex (under development)', source: { label: 'SANSA Space Operations', url: 'https://www.sansa.org.za/programmes/space-operations/' }, lat: -33.2333, lng: 20.5833 },
        { name: 'Cape Town 1', operator: 'AWS Ground Station', location: 'Cape Town', bands: 'S/X-band GSaaS', source: AWS, lat: -33.9249, lng: 18.4241 },
        { name: 'Pretoria ground station', operator: 'Viasat Real-Time Earth', location: 'Pretoria', bands: '7.3 m, S/X/Ka-band', source: VIASAT, lat: -25.7479, lng: 28.2293 },
    ],
    ESP: [
        { name: 'Cebreros deep-space station (DSA 2)', operator: 'ESA', location: 'Cebreros, Ávila', bands: '35 m, X-band uplink, X/K/Ka downlink, deep-space', source: ESTRACK, lat: 40.4528, lng: -4.3672 },
        { name: 'Madrid Deep Space Communications Complex', operator: 'NASA / INTA', location: 'Robledo de Chavela, near Madrid', bands: '70 m + 34 m dishes; S/X/Ka deep-space', source: DSN, lat: 40.4318, lng: -4.248 },
        { name: 'Maspalomas Tracking Station', operator: 'INTA (also JAXA, ESA use)', location: 'Maspalomas, Gran Canaria', bands: 'Overseas TT&C and data acquisition', source: { label: 'JAXA tracking facilities', url: 'https://track.sfo.jaxa.jp/en/facilities/index.html' }, lat: 27.7639, lng: -15.6336 },
        { name: 'Puertollano station', operator: 'KSAT', location: 'Puertollano', bands: 'Multi-band ground station', source: KSAT('https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services'), lat: 38.69, lng: -4.107 },
    ],
    SDN: [
        { name: "Khartoum cooperation ground station", operator: "CLTC / Sudanese Remote Sensing Authority cooperation", location: "Khartoum, Sudan (Overseas, SDN)", bands: "Earth-observation ground reception and TT&C cooperation", source: { label: "American Security Project · China's Space Infrastructure Diplomacy", url: "https://www.americansecurityproject.org/national-security-and-space/chinas-space-infrastructure-diplomacy/" }, lat: 15.5007, lng: 32.5599 },
    ],
    SWE: [
        { name: 'Esrange Ground Station', operator: 'SSC', location: 'Esrange Space Centre, Kiruna', bands: 'Ground station services; 13 m S/X-band antennas (Near Space Network)', source: SSC, lat: 67.8839, lng: 21.09 },
        { name: 'Stockholm Teleport', operator: 'SSC', location: 'Ågesta, south of Stockholm', bands: 'Teleport services', source: SSC },
        { name: 'Stockholm 1', operator: 'AWS Ground Station', location: 'Stockholm', bands: 'S/X-band GSaaS', source: AWS },
        { name: 'Öjebyn ground station', operator: 'Viasat Real-Time Earth', location: 'Öjebyn, Piteå', bands: '7.3 m, X-band', source: VIASAT },
    
        { name: "Kiruna ground station (cooperation)", operator: "Swedish Space Corporation site, used by CLTC (SSC ended Chinese support in 2020)", location: "Esrange, Kiruna, Sweden (Overseas, SWE)", bands: "Polar S/X-band TT&C for Chinese LEO satellites", source: { label: "SpaceDaily · Chinese and Swedish satellite operators agreement", url: "https://www.spacedaily.com/news/china-01p.html" }, lat: 67.8839, lng: 21.09 },

        /* Cross-border */
        { name: "Inuvik Satellite Station (SSC)", operator: "SSC", location: "Inuvik, Northwest Territories, Canada (Overseas, CAN)", bands: "Multi-band polar ground station; co-located with KSAT antennas", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: 68.3176, lng: -133.5339 },
        { name: "North Pole Ground Station (SSC)", operator: "SSC", location: "North Pole, Alaska, United States (Overseas, USA)", bands: "5 to 13 m, S/X-band (Near Space Network)", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: 64.7511, lng: -147.3494 },
        { name: "South Point Ground Station (SSC)", operator: "SSC", location: "South Point, Hawaii, United States (Overseas, USA)", bands: "13 m, S/X-band", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: 18.9728, lng: -155.6739 },
        { name: "Clewiston Ground Station (SSC)", operator: "SSC", location: "Clewiston, Florida, United States (Overseas, USA)", bands: "Ground station services", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: 26.7542, lng: -80.9337 },
        { name: "Santiago Satellite Station (SSC)", operator: "SSC", location: "Peldehue, Santiago, Chile (Overseas, CHL)", bands: "9 to 13 m, S-band; former CLTC tenant until 2020", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: -33.4940, lng: -70.7060 },
        { name: "Punta Arenas Ground Station (SSC)", operator: "SSC", location: "Punta Arenas, Magallanes, Chile (Overseas, CHL)", bands: "Polar southern-hemisphere ground station", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: -53.1626, lng: -70.9081 },
        { name: "Western Australia Space Centre (SSC)", operator: "SSC", location: "Mingenew region, Western Australia (Overseas, AUS)", bands: "13 m, S/X-band; former CLTC tenant until 2013", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: -29.1940, lng: 115.4410 },
        { name: "Sri Racha Ground Station (SSC)", operator: "SSC", location: "Sri Racha, Chon Buri, Thailand (Overseas, THA)", bands: "Ground station services; co-located with GISTDA reception", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: 13.1742, lng: 100.9310 },
        { name: "Irbene Ground Station (SSC)", operator: "SSC", location: "Irbene, near Ventspils, Latvia (Overseas, LVA)", bands: "Ground station services at Ventspils radio astronomy site", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: 57.5535, lng: 21.8543 },
        { name: "O'Higgins station (SSC partner at DLR GARS)", operator: "SSC partner site (host: DLR GARS O'Higgins)", location: "Bernardo O'Higgins Base, Antarctic Peninsula (Overseas, ATA)", bands: "9 m S/X-band; polar TanDEM-X and Sentinel reception", source: { label: "SSC · our stations", url: "https://sscspace.com/services/satellite-ground-stations/our-stations/" }, lat: -63.3208, lng: -57.9000 },
    ],
    THA: [
        { name: 'Sri Racha Ground Station', operator: 'SSC', location: 'Sri Racha, Chon Buri', bands: 'Ground station services', source: SSC, lat: 13.1742, lng: 100.931 },
        { name: 'Sri Racha Ground Receiving Station', operator: 'GISTDA', location: 'Sri Racha, Chon Buri', bands: 'EO satellite data reception (THEOS, THEOS-2)', source: { label: 'GISTDA / USGS Landsat ground network', url: 'https://landsat.usgs.gov/SRT' }, lat: 13.1742, lng: 100.931 },
    ],
    TUR: [
        { name: 'Gölbaşı Ground Station', operator: 'Türksat', location: 'Gölbaşı, Ankara', bands: '9 m and 11 m antennas; TT&C and telecom for Türksat satellites', source: { label: 'Gölbaşı Ground Station', url: 'https://en.wikipedia.org/wiki/G%C3%B6lba%C5%9F%C4%B1_Ground_Station' }, lat: 39.7889, lng: 32.8125 },
    ],
    UKR: [
        { name: 'Dunaivtsi Control Station (NIP-19)', operator: 'State Space Agency of Ukraine', location: 'Near Dunaivtsi, Khmelnytskyi Oblast', bands: 'Spacecraft control; Sazhen-S laser/optical space surveillance', source: { label: 'National Space Facilities Control and Test Center', url: 'https://en.wikipedia.org/wiki/National_Space_Facilities_Control_and_Test_Center' }, lat: 48.88, lng: 26.908 },
    ],
    ARE: [
        { name: 'MBRSC Ground Station', operator: 'Mohammed Bin Rashid Space Centre', location: 'Dubai', bands: 'X-band downlink; mission control and image processing (KhalifaSat)', source: { label: 'MBRSC · KhalifaSat', url: 'https://en.wikipedia.org/wiki/KhalifaSat' }, lat: 25.2048, lng: 55.2708 },
        { name: 'Dubai KSAT station', operator: 'KSAT', location: 'Dubai', bands: 'Mid-latitude multi-band ground station', source: KSAT('https://www.eoportal.org/other-space-activities/ksat'), lat: 25.2048, lng: 55.2708 },
    
        { name: "Mohammed Bin Rashid Space Centre (MBRSC) ground station", operator: "MBRSC", location: "Al Khawaneej, Dubai", bands: "S and X band TT&C and EO downlink; mission control for KhalifaSat and Emirates Mars Mission", source: { label: "MBRSC", url: "https://www.mbrsc.ae/" }, lat: 25.2048, lng: 55.2708 },
        { name: "Yahsat Al Ain primary gateway", operator: "Al Yah Satellite Communications Company (Yahsat)", location: "Al Ain, Abu Dhabi", bands: "C, Ku, Ka band telecom gateway for Y1A, Y1B and Thuraya fleet", source: { label: "Yahsat", url: "https://www.yahsat.com/" }, lat: 24.4539, lng: 54.3773 },
        { name: "UAE Space Agency headquarters operations centre", operator: "UAE Space Agency", location: "Abu Dhabi", bands: "Programme coordination and data relay for national missions", source: { label: "UAE Space Agency", url: "https://space.gov.ae/" }, lat: 24.4539, lng: 54.3773 },
        { name: "Thuraya primary gateway", operator: "Yahsat / Thuraya Telecommunications", location: "Sharjah", bands: "L band mobile satellite gateway for Thuraya constellation", source: { label: "Thuraya", url: "https://www.thuraya.com/" } },
        { name: "Sharjah Academy for Astronomy Space Sciences and Technology ground station", operator: "Sharjah Academy / University of Sharjah", location: "Sharjah", bands: "S band CubeSat TT&C and educational ground operations", source: { label: "Sharjah Academy", url: "https://www.sharjah.ac.ae/en/Research/saasst" } },
        { name: "Masdar Institute ground station", operator: "Khalifa University / Masdar Institute", location: "Abu Dhabi", bands: "S band TT&C for MeznSat and CubeSat research missions", source: { label: "Khalifa University", url: "https://www.ku.ac.ae/" }, lat: 24.4539, lng: 54.3773 },
    ],
    GBR: [
        { name: 'Goonhilly Earth Station', operator: 'Goonhilly Earth Station Ltd', location: 'Goonhilly Downs, Cornwall', bands: '32 m dish upgraded for commercial deep-space tracking', source: { label: 'ESA · Goonhilly goes deep space', url: 'https://www.esa.int/Enabling_Support/Operations/ESA_Ground_Stations/Goonhilly_goes_deep_space' }, lat: 50.0476, lng: -5.182 },
        { name: 'Guildford ground station', operator: 'Viasat Real-Time Earth', location: 'Guildford', bands: '5.4 m, S/X-band', source: VIASAT, lat: 51.2362, lng: -0.5704 },
    
        { name: "Chilbolton Observatory", operator: "UKRI Science and Technology Facilities Council", location: "Chilbolton, Hampshire", bands: "25 m radio telescope; Earth-observation calibration and atmospheric radar", source: { label: "STFC Chilbolton", url: "https://www.stfc.ukri.org/about-us/where-we-work/chilbolton-observatory/" }, lat: 51.145, lng: -1.438 },
        { name: "Harwell Space Cluster ground segment", operator: "UK Space Agency, ESA ECSAT, STFC RAL Space", location: "Harwell Campus, Oxfordshire", bands: "S and X band TT&C, mission operations support for ESA and UK missions", source: { label: "UK Space Agency", url: "https://www.gov.uk/government/organisations/uk-space-agency" }, lat: 51.5713, lng: -1.3083 },
        { name: "RAL Space ground station, Chilbolton", operator: "STFC RAL Space", location: "Chilbolton, Hampshire", bands: "S band TT&C for CubeSats and small satellites", source: { label: "STFC RAL Space", url: "https://www.ralspace.stfc.ac.uk/" }, lat: 51.145, lng: -1.438 },
        { name: "Dstl Portsdown West", operator: "Defence Science and Technology Laboratory (Dstl)", location: "Portsdown, Hampshire", bands: "Defence TT&C and signals research", source: { label: "Dstl", url: "https://www.gov.uk/government/organisations/defence-science-and-technology-laboratory" } },
        { name: "NSL Tonbridge teleport", operator: "NSSLGlobal / NSL", location: "Tonbridge, Kent", bands: "C, Ku, Ka band commercial satcom and TT&C", source: { label: "NSSLGlobal", url: "https://www.nsslglobal.com/" } },
        { name: "Lasham Earth Station", operator: "Inmarsat / Viasat", location: "Lasham, Hampshire", bands: "L, C, Ka band gateway for Inmarsat fleet", source: { label: "Inmarsat", url: "https://www.inmarsat.com/" }, lat: 51.181, lng: -1.024 },

        /* Cross-border */
        { name: "Southbury Teleport (Goonhilly ex-COMSAT)", operator: "Goonhilly Earth Station Ltd", location: "Southbury, Connecticut, United States (Overseas, USA)", bands: "C/Ku/Ka-band teleport; acquired from COMSAT/Satcom Direct in 2023", source: { label: "Via Satellite · Goonhilly acquires Comsat teleports", url: "https://www.satellitetoday.com/technology/2023/11/01/goonhilly-acquires-two-us-based-comsat-teleports/" }, lat: 41.4806, lng: -73.2120 },
        { name: "Santa Paula Teleport (Goonhilly ex-COMSAT)", operator: "Goonhilly Earth Station Ltd", location: "Santa Paula, California, United States (Overseas, USA)", bands: "C/Ku/Ka-band teleport; acquired from COMSAT/Satcom Direct in 2023", source: { label: "Via Satellite · Goonhilly acquires Comsat teleports", url: "https://www.satellitetoday.com/technology/2023/11/01/goonhilly-acquires-two-us-based-comsat-teleports/" }, lat: 34.3542, lng: -119.0593 },
        { name: "Burum Satellite Access Station (Inmarsat)", operator: "Inmarsat", location: "Burum, Netherlands (Overseas, NLD)", bands: "L/C-band primary SAS; legacy and Global Xpress", source: { label: "Inmarsat · facilities", url: "https://www.inmarsat.com/" }, lat: 52.9925, lng: 6.2697 },
        { name: "Fucino Satellite Access Station (Inmarsat)", operator: "Inmarsat (Telespazio host)", location: "Fucino Space Centre, Avezzano, Italy (Overseas, ITA)", bands: "Primary L/Ka-band SAS for Inmarsat fleet", source: { label: "Inmarsat · Wikipedia", url: "https://en.wikipedia.org/wiki/Inmarsat" }, lat: 41.9790, lng: 13.6007 },
        { name: "Paumalu Satellite Access Station (Inmarsat)", operator: "Inmarsat", location: "Paumalu, Oahu, Hawaii, United States (Overseas, USA)", bands: "Pacific L/Ka-band SAS", source: { label: "Inmarsat · Wikipedia", url: "https://en.wikipedia.org/wiki/Inmarsat" }, lat: 21.6743, lng: -158.0356 },
        { name: "Perth Satellite Access Station (Inmarsat)", operator: "Inmarsat", location: "Perth, Western Australia (Overseas, AUS)", bands: "Ka-band Global Xpress gateway", source: { label: "Inmarsat · Wikipedia", url: "https://en.wikipedia.org/wiki/Inmarsat" }, lat: -31.9505, lng: 115.8605 },
        { name: "Auckland TT&C station (Inmarsat backup)", operator: "Inmarsat", location: "Auckland, New Zealand (Overseas, NZL)", bands: "Backup TT&C; three antennas", source: { label: "Inmarsat · Wikipedia", url: "https://en.wikipedia.org/wiki/Inmarsat" }, lat: -36.8485, lng: 174.7633 },
        { name: "Eik TT&C station (Inmarsat backup)", operator: "Inmarsat", location: "Eik, Rogaland, Norway (Overseas, NOR)", bands: "Backup TT&C; single antenna", source: { label: "Inmarsat · Wikipedia", url: "https://en.wikipedia.org/wiki/Inmarsat" }, lat: 58.6850, lng: 5.6450 },
        { name: "Lake Cowichan transfer-orbit support (Inmarsat)", operator: "Inmarsat", location: "Lake Cowichan, Vancouver Island, British Columbia, Canada (Overseas, CAN)", bands: "C-band dual-polarisation antenna for transfer-orbit support", source: { label: "Inmarsat · Wikipedia", url: "https://en.wikipedia.org/wiki/Inmarsat" }, lat: 48.8246, lng: -124.0561 },
        { name: "Hong Kong Satellite Access Station (Inmarsat)", operator: "Inmarsat", location: "Hong Kong (Overseas, HKG)", bands: "Asia-Pacific L/Ka-band SAS", source: { label: "Inmarsat · Wikipedia", url: "https://en.wikipedia.org/wiki/Inmarsat" }, lat: 22.3193, lng: 114.1694 },
    ],
    USA: [
        { name: 'Goldstone Deep Space Communications Complex', operator: 'NASA / JPL', location: 'Fort Irwin, California', bands: '70 m + 34 m dishes; S/X/Ka deep-space', source: DSN, lat: 35.2722, lng: -116.6878 },
        { name: 'Alaska Satellite Facility', operator: 'NASA', location: 'Fairbanks, Alaska', bands: '9–11 m antennas; S/X-band', source: NSN, lat: 64.8378, lng: -147.7164 },
        { name: 'White Sands Complex', operator: 'NASA', location: 'Las Cruces, New Mexico', bands: 'Near Space Network and TDRS ground terminal', source: NSN, lat: 32.3199, lng: -106.7637 },
        { name: 'Kennedy Uplink Station', operator: 'NASA', location: 'Kennedy Space Center, Florida', bands: '6.1 m, S-band; Launch Communications Segment', source: NSN, lat: 28.5728, lng: -80.6489 },
        { name: 'SSC North Pole Ground Station', operator: 'SSC', location: 'North Pole, Alaska', bands: '5–13 m, S/X-band', source: SSC, lat: 64.7511, lng: -147.3494 },
        { name: 'SSC South Point Ground Station', operator: 'SSC', location: 'South Point, Hawaii', bands: '13 m, S/X-band', source: SSC, lat: 18.9728, lng: -155.6739 },
        { name: 'SSC Clewiston Ground Station', operator: 'SSC', location: 'Clewiston, Florida', bands: 'Ground station services', source: SSC, lat: 26.7542, lng: -80.9337 },
        { name: 'Oregon 1', operator: 'AWS Ground Station', location: 'Oregon', bands: 'S/X-band GSaaS', source: AWS, lat: 44, lng: -123 },
        { name: 'Ohio 1', operator: 'AWS Ground Station', location: 'Ohio', bands: 'S/X-band GSaaS', source: AWS, lat: 40.4173, lng: -82.9071 },
        { name: 'Fairbanks ground station', operator: 'KSAT', location: 'Fairbanks, Alaska', bands: 'Multi-band polar ground station', source: KSAT('https://en.wikipedia.org/wiki/Kongsberg_Satellite_Services'), lat: 64.8378, lng: -147.7164 },
        { name: 'Fairbanks ground station', operator: 'Viasat Real-Time Earth', location: 'Fairbanks, Alaska', bands: '7.3 m, S/X/Ka-band', source: VIASAT, lat: 64.8378, lng: -147.7164 },
        { name: 'Atlanta Teleport', operator: 'Intelsat', location: 'Near Atlanta, Georgia', bands: '68 antennas; intercontinental media teleport', source: INTELSAT, lat: 33.749, lng: -84.388 },
        { name: 'Mountainside Teleport', operator: 'Intelsat', location: 'Mountainside, Maryland', bands: '45+ antennas; teleport', source: INTELSAT, lat: 40.6776, lng: -74.3582 },
        { name: 'Riverside Teleport', operator: 'Intelsat', location: 'Riverside, California', bands: 'Spacecraft operations control teleport', source: INTELSAT, lat: 33.9806, lng: -117.3755 },
        { name: 'Woodbine Teleport', operator: 'SES', location: 'Woodbine, Maryland', bands: 'Teleport', source: { label: 'SES', url: 'https://www.ses.com/' }, lat: 39.3372, lng: -77.0667 },
        { name: 'Mount Jackson Teleport', operator: 'Telesat', location: 'Mount Jackson, Virginia', bands: 'Owned teleport', source: TELESAT, lat: 38.7468, lng: -78.642 },

        /* ── Overseas US TT&C footprint · NASA DSN partner complexes ── */
        { name: "Madrid Deep Space Communications Complex (MDSCC)", operator: "NASA / JPL operated with INTA (Spanish co-host)", location: "Robledo de Chavela, near Madrid, Spain (Overseas, ESP)", bands: "70 m + multiple 34 m dishes; S/X/Ka deep-space; one of the three DSN longitudes", source: { label: "NASA Deep Space Network · DSN Complexes", url: "https://www.nasa.gov/directorates/somd/space-communications-navigation-program/dsn-complexes/" }, lat: 40.4318, lng: -4.2480 },
        { name: "Canberra Deep Space Communication Complex (CDSCC)", operator: "NASA / JPL operated with CSIRO (Australian co-host)", location: "Tidbinbilla, near Canberra, Australia (Overseas, AUS)", bands: "70 m + 34 m dishes; S/X/Ka deep-space; covers the southern DSN longitude", source: { label: "NASA Deep Space Network · DSN Complexes", url: "https://www.nasa.gov/directorates/somd/space-communications-navigation-program/dsn-complexes/" }, lat: -35.4014, lng: 148.9817 },

        /* ── Overseas US TT&C footprint · NASA Near Space Network polar ── */
        { name: "Svalbard Satellite Station NASA antennas (SG-1, SG-3)", operator: "KSAT, hosting NASA NSN antennas", location: "Platåberget, Longyearbyen, Svalbard, Norway (Overseas, NOR)", bands: "Polar S/X/Ka-band downlink for NOAA, NASA EOS and Joint Polar Satellite System", source: { label: "NASA Near Space Network · Complexes", url: "https://www.nasa.gov/technology/space-comms/near-space-network-complexes/" }, lat: 78.2297, lng: 15.4075 },
        { name: "McMurdo Ground Station (MGS)", operator: "NASA Goddard Space Flight Center, hosted on NSF McMurdo Station", location: "Arrival Heights, Ross Island, Antarctica (Overseas, ATA)", bands: "Southern-hemisphere polar S/X-band downlink for EOS, JPSS, AIM and NPP", source: { label: "NASA · McMurdo Ground Station", url: "https://www.nasa.gov/wp-content/uploads/2017/03/mcmurdo_ground_station_fact_sheet.pdf" }, lat: -77.8333, lng: 166.6667 },

        /* ── Overseas US TT&C footprint · USSF AFSCN / Space Force ───── */
        { name: "Diego Garcia Tracking Station (AFSCN Remote Tracking Station)", operator: "US Space Force · 22nd Space Operations Squadron", location: "Diego Garcia Naval Support Facility, British Indian Ocean Territory (Overseas, IOT)", bands: "S-band TT&C node of the Air Force Satellite Control Network (AFSCN)", source: { label: "Space Force · 22nd Space Operations Squadron", url: "https://www.spaceforce.mil/" }, lat: -7.3133, lng: 72.4111 },
        { name: "Guam Tracking Station (AFSCN Remote Tracking Station)", operator: "US Space Force · 22nd Space Operations Squadron", location: "Andersen Air Force Base, Yigo, Guam (Overseas, GUM)", bands: "Pacific S-band TT&C node of the AFSCN", source: { label: "Space Force · 22nd Space Operations Squadron", url: "https://www.spaceforce.mil/" }, lat: 13.5840, lng: 144.9243 },
        { name: "Thule / Pituffik Tracking Station (POGO, AFSCN)", operator: "US Space Force · 23rd Space Operations Squadron", location: "Pituffik Space Base, Greenland (Overseas, GRL)", bands: "High-latitude S-band TT&C node of the AFSCN", source: { label: "Space Force · Pituffik Space Base", url: "https://www.spaceforce.mil/" }, lat: 76.5310, lng: -68.7032 },
        { name: "RAF Oakhanger Tracking Station (AFSCN heritage)", operator: "US Space Force AFSCN partner site, hosted by UK MoD", location: "Oakhanger, Hampshire, England (Overseas, GBR)", bands: "Former AFSCN remote tracking station; partial operations continued by UK", source: { label: "RAF Oakhanger · Wikipedia", url: "https://en.wikipedia.org/wiki/RAF_Oakhanger" }, lat: 51.1192, lng: -0.8889 },

        /* ── Overseas US TT&C footprint · commercial · Iridium SNOCs ─── */
        { name: "Fucino Space Centre · Iridium teleport gateway", operator: "Telespazio site hosting Iridium NEXT US gateway", location: "Fucino Space Centre, Avezzano, Abruzzo, Italy (Overseas, ITA)", bands: "Ka-band gateway link for Iridium NEXT constellation", source: { label: "Telespazio · Fucino Space Centre", url: "https://www.telespazio.com/en/about-us/fucino-space-centre" }, lat: 41.9790, lng: 13.6007 },

        /* Cross-border */
        { name: "AWS Ground Station Dubbo gateway", operator: "AWS Ground Station", location: "Dubbo, New South Wales, Australia (Overseas, AUS)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: -32.2569, lng: 148.6011 },
        { name: "AWS Ground Station Bahrain gateway", operator: "AWS Ground Station", location: "Manama region, Bahrain (Overseas, BHR)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: 26.0667, lng: 50.5577 },
        { name: "AWS Ground Station Cape Town gateway", operator: "AWS Ground Station", location: "Cape Town, South Africa (Overseas, ZAF)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: -33.9249, lng: 18.4241 },
        { name: "AWS Ground Station Ireland gateway", operator: "AWS Ground Station", location: "Dublin, Ireland (Overseas, IRL)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: 53.3498, lng: -6.2603 },
        { name: "AWS Ground Station Punta Arenas gateway", operator: "AWS Ground Station", location: "Punta Arenas, Magallanes, Chile (Overseas, CHL)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: -53.1626, lng: -70.9081 },
        { name: "AWS Ground Station Seoul gateway", operator: "AWS Ground Station", location: "Seoul, South Korea (Overseas, KOR)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: 37.5665, lng: 126.9780 },
        { name: "AWS Ground Station Singapore gateway", operator: "AWS Ground Station", location: "Singapore (Overseas, SGP)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: 1.3521, lng: 103.8198 },
        { name: "AWS Ground Station Stockholm gateway", operator: "AWS Ground Station", location: "Stockholm, Sweden (Overseas, SWE)", bands: "S/X-band GSaaS antenna", source: { label: "AWS Ground Station · antenna locations", url: "https://docs.aws.amazon.com/ground-station/latest/ug/aws-ground-station-antenna-locations.html" }, lat: 59.3293, lng: 18.0686 },
        { name: "Atlas Muonio station (Finland)", operator: "Atlas Space Operations", location: "Muonio, Lapland, Finland (Overseas, FIN)", bands: "3.9 m, S/X-band", source: { label: "Atlas Space Operations · Federated Ground Network", url: "https://atlasspace.com/federated-ground-network/" }, lat: 67.9576, lng: 23.6810 },
        { name: "Atlas Sunyani station (Ghana)", operator: "Atlas Space Operations", location: "Sunyani, Ghana (Overseas, GHA)", bands: "3 m, S-band", source: { label: "Atlas Space Operations", url: "https://atlasspace.com/federated-ground-network/" }, lat: 7.3349, lng: -2.3268 },
        { name: "Atlas Mwulire station (Rwanda)", operator: "Atlas Space Operations", location: "Mwulire, Rwamagana, Rwanda (Overseas, RWA)", bands: "Atlas antenna; COSMIC-2 support", source: { label: "Atlas Space Operations · Rwanda antenna", url: "https://atlasspace.com/atlas-enhances-global-ground-network-2-addition-new-antenna-in-rwanda/" }, lat: -1.8767, lng: 30.5117 },
        { name: "Viasat Real-Time Earth Ushuaia station", operator: "Viasat Real-Time Earth", location: "Ushuaia, Tierra del Fuego, Argentina (Overseas, ARG)", bands: "7.3 m, S/X-band", source: { label: "Viasat Real-Time Earth ground network", url: "https://www.viasat.com/space-innovation/space-and-networking-technology/ground-network/" }, lat: -54.8019, lng: -68.3030 },
        { name: "Viasat Real-Time Earth Alice Springs station", operator: "Viasat Real-Time Earth", location: "Alice Springs, Northern Territory, Australia (Overseas, AUS)", bands: "Two 7.3 m, L/S/X/Ka-band", source: { label: "Viasat Real-Time Earth ground network", url: "https://www.viasat.com/space-innovation/space-and-networking-technology/ground-network/" }, lat: -23.6980, lng: 133.8807 },
        { name: "Viasat Real-Time Earth Accra station", operator: "Viasat Real-Time Earth", location: "Accra, Ghana (Overseas, GHA)", bands: "7.3 m, L/S/X/Ka-band", source: { label: "Viasat Real-Time Earth ground network", url: "https://www.viasat.com/space-innovation/space-and-networking-technology/ground-network/" }, lat: 5.6037, lng: -0.1870 },
        { name: "Viasat Real-Time Earth Öjebyn station", operator: "Viasat Real-Time Earth", location: "Öjebyn, Piteå, Sweden (Overseas, SWE)", bands: "7.3 m, X-band", source: { label: "Viasat Real-Time Earth ground network", url: "https://www.viasat.com/space-innovation/space-and-networking-technology/ground-network/" }, lat: 65.3320, lng: 21.3925 },
        { name: "Viasat Real-Time Earth Pretoria station", operator: "Viasat Real-Time Earth", location: "Pretoria, South Africa (Overseas, ZAF)", bands: "7.3 m, S/X/Ka-band", source: { label: "Viasat Real-Time Earth ground network", url: "https://www.viasat.com/space-innovation/space-and-networking-technology/ground-network/" }, lat: -25.7479, lng: 28.2293 },
        { name: "Viasat Real-Time Earth Guildford station", operator: "Viasat Real-Time Earth", location: "Guildford, Surrey, United Kingdom (Overseas, GBR)", bands: "7.3 m, S/X/Ka-band", source: { label: "Viasat Real-Time Earth ground network", url: "https://www.viasat.com/space-innovation/space-and-networking-technology/ground-network/" }, lat: 51.2362, lng: -0.5704 },
        { name: "Iridium Svalbard gateway", operator: "Iridium Communications (host: KSAT SvalSat)", location: "Longyearbyen, Svalbard, Norway (Overseas, NOR)", bands: "Polar L/Ka-band gateway", source: { label: "Iridium · facilities", url: "https://www.iridium.com/" }, lat: 78.2297, lng: 15.4075 },
        { name: "Iridium Punta Arenas gateway", operator: "Iridium Communications", location: "Punta Arenas, Magallanes, Chile (Overseas, CHL)", bands: "Southern hemisphere L/Ka-band gateway; commissioned 2019", source: { label: "Iridium · new SH ground station", url: "https://investor.iridium.com/2019-03-28-Iridium-Enhances-Network-with-New-Southern-Hemisphere-Ground-Station" }, lat: -53.1626, lng: -70.9081 },
        { name: "Fuchsstadt Teleport (Intelsat)", operator: "Intelsat", location: "Fuchsstadt, near Frankfurt, Germany (Overseas, DEU)", bands: "70+ antennas; intercontinental teleport", source: { label: "Intelsat · teleport network", url: "https://www.intelsat.com/global-network/terrestrial-network/teleport-chart/" }, lat: 50.1130, lng: 10.0289 },
    ],
    VEN: [
        { name: "El Sombrero TT&C Station", operator: "China Great Wall Industry Corporation (CGWIC) / Venezuelan Bolivarian Agency for Space Activities", location: "Capitán Manuel Ríos Air Base, El Sombrero, Guárico, Venezuela (Overseas, VEN)", bands: "Primary control station for VRSS-1/VRSS-2 and Venesat-1 satellites", source: { label: "Washington Post · China's space program in Latin America", url: "https://www.washingtonpost.com/world/interactive/2023/china-space-program-south-america-defense/" }, lat: 9.3833, lng: -67.05 },
        { name: "Luepa backup control facility", operator: "CGWIC / Venezuelan ABAE", location: "Fort Manikuyá, Luepa, Bolívar, Venezuela (Overseas, VEN)", bands: "Backup satellite control facility for Venezuelan satellites", source: { label: "Sinopsis · China's Ground Stations in Latin America", url: "https://sinopsis.cz/en/the-overlooked-front-in-missile-defense-chinas-ground-stations-in-latin-america/" }, lat: 5.943, lng: -61.447 },
    ],
    VNM: [
        { name: 'Hoa Lac Ground Station', operator: 'Vietnam National Space Center', location: 'Hoa Lac Hi-Tech Park, Hanoi', bands: '9.3 m antenna; satellite control and data reception (VNREDSat-1, LOTUSat-1)', source: { label: 'eoPortal · LOTUSat-1', url: 'https://www.eoportal.org/satellite-missions/lotusat-1' }, lat: 21.0285, lng: 105.8542 },
    ],
};

/**
 * Coordinates (decimal degrees) for every station, in the flat iteration
 * order of GROUND_STATIONS. Curated 2026-05: site-level where verifiable,
 * otherwise the named town. Attached to the records at module load.
 */
const STATION_COORDS: [number, number][] = [
    [35.7203, -0.5447], [-35.7760, -69.3982], [-38.1931, -70.1490], [-31.5248, -64.4672],
    [-54.5103, -67.1150], [-54.8019, -68.3030], [-35.4014, 148.9817], [-31.0482, 116.1914],
    [-31.0482, 116.1914], [-29.0453, 115.3514], [-32.2569, 148.6011], [-23.6980, 133.8807],
    [-29.1940, 115.4410], [50.0027, 5.1462], [-15.5553, -56.0697], [-2.4090, -44.4096],
    [-19.9167, -43.9345], [42.5650, 23.3060], [42.6977, 23.3219], [68.3176, -133.5339],
    [44.1500, -80.9333], [51.0447, -114.0719], [49.8951, -97.1384], [45.5019, -73.5674],
    [-33.4489, -70.6693], [-53.1626, -70.9081], [-53.1626, -70.9081], [-53.1626, -70.9081],
    [-33.4940, -70.7060], [39.5076, 76.0089], [46.4933, 130.7703], [3.4516, -76.5320],
    [47.8806, 11.0942], [50.3344, 8.5378], [50.1130, 10.0289], [24.0889, 32.8998],
    [30.0086, 31.7430], [58.2647, 26.4660], [67.9576, 23.6810], [5.2515, -52.8047],
    [48.6447, 1.8294], [5.6037, -0.1870], [7.3349, -2.3268], [37.8205, 22.6577],
    [64.1814, -51.6941], [12.9010, 77.3678], [13.0344, 77.5121], [26.8467, 80.9462],
    [13.7200, 80.2300], [11.6234, 92.7265], [8.5241, 76.9366], [-6.3811, 106.6311],
    [-3.9844, 119.6256], [-1.1900, 136.1100], [35.7310, 50.7940], [53.3498, -6.2603],
    [53.3498, -6.2603], [32.0334, 34.8867], [45.0703, 7.6869], [39.2238, 9.1217],
    [41.9790, 13.6007], [36.1317, 138.3650], [31.2523, 131.0785], [35.1500, 140.2997],
    [30.5612, 130.9744], [26.5013, 127.9454], [51.9908, 70.9436], [43.8800, 77.0500],
    [-2.9956, 40.1944], [37.2980, 127.6372], [37.5665, 126.9780], [57.5535, 21.8543],
    [54.6872, 25.2797], [49.6850, 6.3500], [2.9213, 101.6559], [6.3700, 99.7400],
    [2.8167, 101.5000], [19.3574, -99.0716], [29.0729, -110.9559], [-20.2333, 57.5000],
    [-46.5167, 168.4000], [8.9764, 7.4225], [78.2297, 15.4075], [69.6628, 18.9389],
    [70.3700, 31.1000], [78.2297, 15.4075], [8.9824, -79.5199], [14.6488, 121.0509],
    [7.0731, 125.6128], [10.7202, 122.5621], [36.9971, -25.1359], [36.9971, -25.1359],
    [45.4500, 25.9333], [-1.9500, 30.4333], [24.7136, 46.6753], [1.3521, 103.8198],
    [1.3521, 103.8198], [1.3294, 103.7764], [1.4042, 103.8694], [-25.8897, 27.6856],
    [-33.2333, 20.5833], [-33.9249, 18.4241], [-25.7479, 28.2293], [40.4527, -4.3676],
    [40.4314, -4.2481], [27.7639, -15.6336], [38.6900, -4.1070], [67.8939, 21.1069],
    [59.2167, 18.1167], [59.3293, 18.0686], [65.3333, 21.4167], [13.1742, 100.9310],
    [13.1742, 100.9310], [39.7906, 32.8094], [48.8939, 26.8500], [25.1185, 55.3895],
    [25.2048, 55.2708], [50.0481, -5.1814], [51.2362, -0.5704], [35.4267, -116.8900],
    [64.8589, -147.8500], [32.5447, -106.6125], [28.5230, -80.6490], [64.7511, -147.3494],
    [18.9728, -155.6739], [26.7542, -80.9337], [44.0000, -120.5000], [40.0000, -82.9000],
    [64.8589, -147.8500], [64.8589, -147.8500], [33.7490, -84.3880], [39.3573, -77.0411],
    [33.9806, -117.3755], [39.3372, -77.0667], [38.7468, -78.6420], [21.0136, 105.5253],
];
(() => {
    /* STATION_COORDS is the legacy flat array of coord pairs assigned
     * post-hoc by iteration order. Newer curation passes embed lat/lng
     * directly on the object literal · we honour those by skipping
     * the post-hoc fill so the indices stay aligned across the file. */
    let i = 0;
    for (const iso of Object.keys(GROUND_STATIONS)) {
        for (const s of GROUND_STATIONS[iso]) {
            if (s.lat != null && s.lng != null) continue;
            const c = STATION_COORDS[i++];
            if (c) { s.lat = c[0]; s.lng = c[1]; }
        }
    }
})();
