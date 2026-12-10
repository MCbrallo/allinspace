import { permanentRedirect } from 'next/navigation';

/**
 * Legacy route. It used to 307 to `/`, which itself 307s to `/explore`, so a
 * visitor and a crawler both paid two hops for one destination. It now goes
 * straight to the workspace with a permanent redirect.
 */
export default function Page() {
    permanentRedirect('/explore');
}
