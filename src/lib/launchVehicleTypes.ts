/**
 * Launch vehicle entity contract.
 *
 * One record per orbital launch vehicle family catalogued by
 * Wikidata (60 entries · Falcon 9, Atlas V, Ariane 5/6, Soyuz, Long
 * March 5, PSLV, GSLV, H3, Electron, etc.).
 *
 * Single Wikidata-only tier · the dataset is small and well-covered.
 * GCAT launches.tsv supplies the NORAD → vehicle mapping at a
 * separate layer (noradToVehicle.json) consumed by satelliteFor()
 * to enrich each satellite's launchVehicle field.
 */

export interface LaunchVehicleRecord {
    id: string;
    wikidataQid?: string;
    name: string;
    altNames?: string[];
    description?: string;

    country?: string;
    countryQid?: string;
    /** How `country` was resolved when the Wikidata P17 join came back empty
     *  and was back-filled: 'manufacturer-hq' or 'vehicle-name'.
     *  Absent on rows where Wikidata supplied the country directly. */
    countrySource?: 'manufacturer-hq' | 'vehicle-name';
    manufacturers?: string[];

    firstFlight?: string;     // YYYY-MM-DD
    retiredDate?: string;
    status: 'active' | 'retired' | 'unknown';

    heightM?: number;
    payloadLeoKg?: number;
    payloadGtoKg?: number;

    wikipediaUrl?: string;
}
