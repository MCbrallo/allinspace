/**
 * Route loading fallback for the workspace. Deliberately quiet: the old
 * navy + gold "Booting the globe" splash was off-brand (the workspace is a
 * light, violet-accented surface) and read as a heavy transition. This is a
 * near-silent shell — the app's own background plus a small violet pulse —
 * that honours the colour scheme and carries no marketing copy.
 */
export default function Loading() {
    return (
        <div className="ws-loading">
            <span className="ws-loading-dot" aria-hidden />
            <span className="ws-sr-only">Loading the workspace</span>
            <style>{`
                .ws-loading {
                    min-height: 100dvh;
                    display: flex; align-items: center; justify-content: center;
                    background: #F1F0F6;
                }
                .ws-loading-dot {
                    width: 34px; height: 34px; border-radius: 50%;
                    border: 2px solid rgba(124, 92, 230, 0.18);
                    border-top-color: #7C5CE6;
                    animation: ws-loading-spin 0.9s linear infinite;
                }
                .ws-sr-only {
                    position: absolute; width: 1px; height: 1px;
                    padding: 0; margin: -1px; overflow: hidden;
                    clip: rect(0 0 0 0); white-space: nowrap; border: 0;
                }
                /* The app's theme, not the OS's. This was the only file in
                   the app keying off prefers-color-scheme, so a dark-app
                   user on a light OS got a white loader before a dark
                   workspace, and the reverse. The attribute is set before
                   paint by the snippet in layout.tsx. */
                html[data-theme='dark'] .ws-loading { background: #0A0B14; }
                html[data-theme='dark'] .ws-loading-dot {
                    border-color: rgba(157, 127, 255, 0.22); border-top-color: #9D7FFF;
                }
                @media (prefers-reduced-motion: reduce) {
                    .ws-loading-dot { animation: none; }
                }
                @keyframes ws-loading-spin { to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
