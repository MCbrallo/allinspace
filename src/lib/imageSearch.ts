"use server";

/**
 * Wikimedia Commons Image Search
 * Fetches CC-licensed images from Wikimedia Commons for use in editorial reports.
 * No API key required.
 */

export type WikimediaImage = {
    url: string;
    thumbUrl: string;
    title: string;
    attribution: string;
    pageUrl: string;
};

/**
 * Search Wikimedia Commons for images matching a query.
 * Returns the best match or null if none found.
 */
export async function searchWikimediaImage(
    query: string
): Promise<WikimediaImage | null> {
    try {
        const params = new URLSearchParams({
            action: "query",
            format: "json",
            generator: "search",
            gsrnamespace: "6", // File namespace
            gsrsearch: query,
            gsrlimit: "3",
            prop: "imageinfo",
            iiprop: "url|extmetadata|size|mime",
            iiurlwidth: "800",
            origin: "*",
        });

        const res = await fetch(
            `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
            { next: { revalidate: 86400 } } // cache for 24h
        );

        if (!res.ok) return null;

        const data = await res.json();
        const pages = data.query?.pages;
        if (!pages) return null;

        // Find the first valid image (skip SVGs and tiny images)
        for (const page of Object.values(pages) as any[]) {
            const info = page.imageinfo?.[0];
            if (!info) continue;

            const mime = info.mime || "";
            if (mime.includes("svg") || mime.includes("gif")) continue;
            if (info.width < 200 || info.height < 150) continue;

            const ext = info.extmetadata || {};
            const artist =
                ext.Artist?.value?.replace(/<[^>]*>/g, "").trim() || "Wikimedia Commons";
            const license = ext.LicenseShortName?.value || "CC";

            return {
                url: info.url,
                thumbUrl: info.thumburl || info.url,
                title: page.title?.replace("File:", "") || query,
                attribution: `${artist} · ${license}`,
                pageUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
            };
        }

        return null;
    } catch (err) {
        console.error("Wikimedia image search failed:", err);
        return null;
    }
}

/**
 * Batch search for multiple image queries.
 * Returns a map of query → WikimediaImage.
 */
export async function searchMultipleImages(
    queries: Record<string, string>
): Promise<Record<string, WikimediaImage>> {
    const results: Record<string, WikimediaImage> = {};

    const entries = Object.entries(queries);
    // Process in parallel, max 5 concurrent
    const batchSize = 5;
    for (let i = 0; i < entries.length; i += batchSize) {
        const batch = entries.slice(i, i + batchSize);
        const promises = batch.map(async ([key, query]) => {
            const img = await searchWikimediaImage(query);
            if (img) results[key] = img;
        });
        await Promise.all(promises);
    }

    return results;
}
