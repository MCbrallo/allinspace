'use client';

import { useEffect, useState } from 'react';
import type { CountryMinimumProfile } from './dossierTypes';

/**
 * Client hook · fetch ONE country's full audited dossier from
 * `/api/country/[iso3]` (G4 payload diet).
 *
 * The 4.2 MB `audited_dump.json` is server-only; the workspace pulls a
 * single country on selection instead of bundling all 208. A
 * module-level promise cache makes re-selecting a country (or switching
 * dossier tabs, which remounts the consumer) instant and dedupes
 * concurrent fetches across the panel + compact card.
 */

export type ResolvedDossier = CountryMinimumProfile & { _is_specific: boolean };

const CACHE = new Map<string, Promise<ResolvedDossier>>();

export function fetchCountryDossier(iso3: string): Promise<ResolvedDossier> {
    const key = iso3.toUpperCase();
    let p = CACHE.get(key);
    if (!p) {
        p = fetch(`/api/country/${key}`)
            .then(r => {
                if (!r.ok) throw new Error(`country ${key}: ${r.status}`);
                return r.json() as Promise<ResolvedDossier>;
            })
            .catch(err => {
                // Drop the rejected promise so a later mount can retry.
                CACHE.delete(key);
                throw err;
            });
        CACHE.set(key, p);
    }
    return p;
}

/**
 * Returns the resolved dossier for `iso3`, or `null` while it loads.
 * Stable across tab switches thanks to the shared cache.
 */
export function useCountryDossier(iso3: string): ResolvedDossier | null {
    const [dossier, setDossier] = useState<ResolvedDossier | null>(() => {
        // Synchronous hit when the country was already fetched and the
        // promise has resolved · avoids a flash of the loading state when
        // re-opening a dossier. We can only read it synchronously if the
        // cached promise has settled, which we cannot inspect here, so we
        // start null and let the effect resolve it (usually same tick).
        return null;
    });

    useEffect(() => {
        let cancelled = false;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDossier(null);
        fetchCountryDossier(iso3)
            .then(d => { if (!cancelled) setDossier(d); })
            .catch(() => { if (!cancelled) setDossier(null); });
        return () => { cancelled = true; };
    }, [iso3]);

    return dossier;
}
