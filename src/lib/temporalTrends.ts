import temporalDump from './database/temporal_dump.json';

export interface TrendDataPoint {
    year: number;
    internet: number | null;
    urban: number | null;
    life: number | null;
}

/**
 * Raw historical data points spanning 2013-2023, from the World Bank audit
 * database. Returns an empty array for territories without indexed data.
 */
export function getRealTemporalHistory(iso3: string): TrendDataPoint[] {
    const rawData = (temporalDump as Record<string, any[]>)[iso3];
    return rawData || [];
}
