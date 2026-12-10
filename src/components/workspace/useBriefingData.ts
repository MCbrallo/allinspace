'use client';

/**
 * Briefing data hooks · live launches, news and space weather for the
 * Briefing department. Each hook polls its API at a sensible cadence with
 * abort on unmount and a shared module level cache, so panel re mounts
 * (mode switching) reuse fresh data without a flash of loading.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/* ── Types ───────────────────────────────────────────────────────────── */

export interface LaunchItem {
    name: string;
    net: string;               // ISO timestamp from Launch Library 2
    status: string;
    provider: string;
    pad: string;
    location: string;
    locationCC: string;
    lat: number | null;
    lng: number | null;
    /** Short mission narrative from LL2. */
    description?: string;
    /** Target orbit name (LEO, SSO, GEO …). */
    orbit?: string;
}

export interface NewsItem {
    title: string;
    url: string;
    source: string;
    publishedAt: string;       // ISO
    imageUrl?: string;
}

export interface WeatherSnapshot {
    kp: number;
    state: 'Quiet' | 'Unsettled' | 'Active' | 'Storm';
    note: string;
    timeTag: string;           // when the reading was measured
    fetchedAt: number;         // when we fetched it
}

/* ── Module level cache to survive panel re mounts ───────────────────── */

interface CacheEntry<T> { data: T; ts: number }
const CACHE = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string, ttlMs: number): T | null {
    const e = CACHE.get(key) as CacheEntry<T> | undefined;
    if (!e) return null;
    if (Date.now() - e.ts > ttlMs) return null;
    return e.data;
}

function setCached<T>(key: string, data: T) {
    CACHE.set(key, { data, ts: Date.now() });
}

/* ── Generic state shape ─────────────────────────────────────────────── */

interface BaseState<T> { data: T; loading: boolean; error: string | null }

/* ── Launches ────────────────────────────────────────────────────────── */

interface LaunchesData {
    items: LaunchItem[];
    /** ISO timestamp of the API's real upstream fetch · null until known. */
    fetchedAt: string | null;
}
const EMPTY_LAUNCHES: LaunchesData = { items: [], fetchedAt: null };

export function useUpcomingLaunches(limit = 5) {
    const cacheKey = `launches:${limit}`;
    const ttl = 5 * 60 * 1000;
    const [state, setState] = useState<BaseState<LaunchesData>>(() => {
        const cached = getCached<LaunchesData>(cacheKey, ttl);
        return { data: cached ?? EMPTY_LAUNCHES, loading: !cached, error: null };
    });
    const mountedRef = useRef(true);

    const load = useCallback(async (signal?: AbortSignal) => {
        try {
            const res = await fetch('/api/launches', { signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = (await res.json()) as { results?: LaunchItem[]; fetchedAt?: string };
            const data: LaunchesData = {
                items: (json.results || []).slice(0, limit),
                fetchedAt: json.fetchedAt ?? null,
            };
            setCached(cacheKey, data);
            if (mountedRef.current) {
                setState({ data, loading: false, error: null });
            }
        } catch (e) {
            if ((e as Error).name === 'AbortError') return;
            if (mountedRef.current) {
                setState(s => ({
                    data: s.data,
                    loading: false,
                    error: e instanceof Error ? e.message : 'Fetch failed',
                }));
            }
        }
    }, [cacheKey, limit]);

    useEffect(() => {
        mountedRef.current = true;
        const ctrl = new AbortController();
        load(ctrl.signal);
        const id = setInterval(() => load(ctrl.signal), ttl);
        return () => {
            mountedRef.current = false;
            clearInterval(id);
            ctrl.abort();
        };
    }, [load, ttl]);

    return {
        launches: state.data.items,
        /** When the API last fetched from Launch Library 2 · feeds the
         *  freshness caption (silence means fresh). */
        fetchedAt: state.data.fetchedAt,
        loading: state.loading,
        error: state.error,
        refetch: () => load(),
    };
}

/* ── Space news ──────────────────────────────────────────────────────── */

interface NewsData {
    items: NewsItem[];
    /** ISO timestamp · the API's own fetchedAt when it ships one,
     *  otherwise the moment this client received the payload. */
    fetchedAt: string | null;
}
const EMPTY_NEWS: NewsData = { items: [], fetchedAt: null };

export function useSpaceNews(limit = 8) {
    const cacheKey = `news:${limit}`;
    const ttl = 5 * 60 * 1000;
    const [state, setState] = useState<BaseState<NewsData>>(() => {
        const cached = getCached<NewsData>(cacheKey, ttl);
        return { data: cached ?? EMPTY_NEWS, loading: !cached, error: null };
    });
    const mountedRef = useRef(true);

    const load = useCallback(async (signal?: AbortSignal) => {
        /* A caller asking for no stories means "not now", not "fetch me
         * nothing". WorkspaceGlobe passes 0 whenever the Briefing tool is
         * closed, and this still issued a request for limit=0 on mount and
         * then every five minutes: a round trip that fans out to fourteen RSS
         * feeds on a cache miss, and always returns an empty array. It also
         * spent one of the thirty requests a minute the rate limiter allows,
         * which is how a sweep of the workspace started collecting 429s. */
        if (limit <= 0) return;
        try {
            /* Ask for exactly what we render.
             *
             * This used to request three times the number of rows and then
             * slice, on the reasoning that a client-side sort or dedupe might
             * thin the list. Neither exists here: the response is taken in the
             * order it arrives. The over-fetch was not free, because the API
             * spreads its results across publishers relative to the number
             * asked for. Requesting 90 for a 30 row window let the cap sit at
             * 30 per source, so it never bound, and the window filled with one
             * launch desk while the agencies waited below the fold. */
            const res = await fetch(`/api/space-news?q=space&limit=${limit}`, { signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = (await res.json()) as {
                results?: Array<{
                    title: string; url: string; source: string;
                    published_at: string; image_url?: string;
                }>;
                fetchedAt?: string;
            };
            const items: NewsItem[] = (json.results || []).slice(0, limit).map(r => ({
                title: r.title,
                url: r.url,
                source: r.source,
                publishedAt: r.published_at,
                imageUrl: r.image_url || undefined,
            }));
            const data: NewsData = {
                items,
                /* The API now states when it assembled the payload. Falling
                 * back to the client clock made a response served from the
                 * two minute server cache look freshly fetched, so the
                 * freshness caption could never fire. */
                fetchedAt: json.fetchedAt ?? null,
            };
            setCached(cacheKey, data);
            if (mountedRef.current) {
                setState({ data, loading: false, error: null });
            }
        } catch (e) {
            if ((e as Error).name === 'AbortError') return;
            if (mountedRef.current) {
                setState(s => ({
                    data: s.data,
                    loading: false,
                    error: e instanceof Error ? e.message : 'Fetch failed',
                }));
            }
        }
    }, [cacheKey, limit]);

    useEffect(() => {
        mountedRef.current = true;
        const ctrl = new AbortController();
        load(ctrl.signal);
        const id = setInterval(() => load(ctrl.signal), ttl);
        return () => {
            mountedRef.current = false;
            clearInterval(id);
            ctrl.abort();
        };
    }, [load, ttl]);

    return {
        news: state.data.items,
        /** Feeds the freshness caption · silence means fresh. */
        fetchedAt: state.data.fetchedAt,
        loading: state.loading,
        error: state.error,
        refetch: () => load(),
    };
}

/* ── Space weather ───────────────────────────────────────────────────── */

/* Band boundaries MUST match KP_BANDS / bandForKp in BriefingPopover so
 * the strip state and the explainer never disagree: quiet 0-3, unsettled
 * 4, active 5-6 (G1-G2), storm 7-9 (G3-G5). */
function classifyKp(kp: number): { state: WeatherSnapshot['state']; note: string } {
    if (kp >= 7) {
        return {
            state: 'Storm',
            note: 'Geomagnetic storm in progress, satellite operations and HF radio at risk.',
        };
    }
    if (kp >= 5) {
        return {
            state: 'Active',
            note: 'Minor to moderate geomagnetic storm, possible HF radio degradation.',
        };
    }
    if (kp >= 4) {
        return {
            state: 'Unsettled',
            note: 'Mild geomagnetic disturbance, weak high latitude auroras possible.',
        };
    }
    return {
        state: 'Quiet',
        note: 'Geomagnetic field quiet, no disruption to satellite operations expected.',
    };
}

function parseWeather(raw: unknown): WeatherSnapshot | null {
    try {
        const r = raw as { kp?: unknown; fetchedAt?: number };
        const series = Array.isArray(r.kp) ? (r.kp as unknown[]) : [];
        if (series.length === 0) return null;
        // NOAA SWPC currently returns an array of objects
        // ({ time_tag, Kp, ... }), but older snapshots use an array of arrays
        // with the first row as header. Support both defensively.
        const last = series[series.length - 1];
        let kpNum = NaN;
        let timeTag = '';
        if (Array.isArray(last)) {
            if (last.length < 2 || series.length < 2) return null;
            kpNum = parseFloat(String(last[1]));
            timeTag = String(last[0] ?? '');
        } else if (last && typeof last === 'object') {
            const rec = last as Record<string, unknown>;
            kpNum = parseFloat(String(rec.Kp ?? rec.kp ?? ''));
            timeTag = String(rec.time_tag ?? '');
        }
        if (!Number.isFinite(kpNum)) return null;
        const { state, note } = classifyKp(kpNum);
        return {
            kp: Math.round(kpNum * 10) / 10,
            state,
            note,
            timeTag,
            fetchedAt: typeof r.fetchedAt === 'number' ? r.fetchedAt : Date.now(),
        };
    } catch {
        return null;
    }
}

export function useSpaceWeather() {
    const cacheKey = 'weather';
    const ttl = 2 * 60 * 1000;
    const [state, setState] = useState<BaseState<WeatherSnapshot | null>>(() => {
        const cached = getCached<WeatherSnapshot | null>(cacheKey, ttl);
        return { data: cached ?? null, loading: !cached, error: null };
    });
    const mountedRef = useRef(true);

    const load = useCallback(async (signal?: AbortSignal) => {
        try {
            const res = await fetch('/api/space-weather', { signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const raw = await res.json();
            const snapshot = parseWeather(raw);
            setCached(cacheKey, snapshot);
            if (mountedRef.current) {
                setState({ data: snapshot, loading: false, error: null });
            }
        } catch (e) {
            if ((e as Error).name === 'AbortError') return;
            if (mountedRef.current) {
                setState(s => ({
                    data: s.data,
                    loading: false,
                    error: e instanceof Error ? e.message : 'Fetch failed',
                }));
            }
        }
    }, []);

    useEffect(() => {
        mountedRef.current = true;
        const ctrl = new AbortController();
        load(ctrl.signal);
        const id = setInterval(() => load(ctrl.signal), ttl);
        return () => {
            mountedRef.current = false;
            clearInterval(id);
            ctrl.abort();
        };
    }, [load, ttl]);

    return {
        weather: state.data,
        loading: state.loading,
        error: state.error,
        refetch: () => load(),
    };
}
