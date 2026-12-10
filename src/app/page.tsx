import { permanentRedirect } from 'next/navigation';

/**
 * Root entry · the marketing splash was removed (owner decision) so the
 * product opens straight into the workspace. The public, crawlable surface
 * lives on the dossier pages (/country/[iso3]), /methodology and /sources;
 * the root now sends visitors directly to the globe.
 */
export default function Home() {
    /* permanentRedirect (308), not redirect (307). The move is permanent: the
     * splash is gone by decision, not temporarily. A 307 told crawlers to keep
     * treating / as the canonical entry and to re-check indefinitely. */
    permanentRedirect('/explore');
}
