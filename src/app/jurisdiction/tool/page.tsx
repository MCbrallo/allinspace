import { redirect } from 'next/navigation';

/**
 * The standalone comparator has been folded into the unified workspace.
 * Jurisdiction mode inside /explore is now the decision tool: the same
 * dataset, the same scoring, with the globe, the simulator, the regime
 * network and the evolution timeline alongside it.
 */
export default function ToolPage() {
    redirect('/explore');
}
