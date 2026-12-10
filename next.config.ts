import type { NextConfig } from 'next';

/**
 * Content Security Policy — built once and reused for every route.
 *
 * The allowlist mirrors what the app actually loads at runtime:
 *   • script  — Google Analytics tag (prod only). `'unsafe-inline'` /
 *               `'unsafe-eval'` are required because the app ships inline
 *               bootstrap scripts (GA init, styled-jsx) and Next.js needs
 *               eval in dev (HMR / React refresh). No nonce pipeline yet, so
 *               a nonce-based policy would break those inline scripts.
 *   • style   — `'unsafe-inline'` for the many inline styles + styled-jsx,
 *               plus Google Fonts stylesheets.
 *   • img     — flag CDN, NASA GIBS tiles, ESRI / Carto basemap tiles,
 *               Google favicon + profile-photo hosts, data: / blob: for
 *               generated previews.
 *   • connect — Firebase (auth / Firestore / installations) and Google
 *               Analytics collection endpoints, plus the GIBS WMS host.
 *   • frame   — Firebase auth hosts (the auth SDK uses a hidden iframe on
 *               some flows). frame-ancestors names the only pages allowed to
 *               frame this site: the portfolio at mcebral.com, which shows a
 *               live preview of it. Everyone else is still refused, so the
 *               clickjacking defence holds.
 *
 * The API upstreams (Gemini, Firebase Admin, RSS feeds) are all called
 * server-side, so they are deliberately NOT in connect-src.
 */
const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    [
        "img-src 'self' data: blob:",
        'https://flagcdn.com',
        'https://gibs.earthdata.nasa.gov',
        'https://server.arcgisonline.com',
        'https://*.arcgisonline.com',
        'https://basemaps.cartocdn.com',
        'https://*.basemaps.cartocdn.com',
        'https://www.google.com',
        'https://*.googleusercontent.com',
        'https://www.googletagmanager.com',
        'https://www.google-analytics.com',
        /* Company logos · Wikidata P154 resolved through Commons, which
         * redirects to upload.wikimedia.org. BOTH hosts are needed: a CSP
         * checks the redirect target as well as the first hop. Missing that
         * is exactly what silently broke the previous logo route, which used
         * Google's favicon service and was blocked at its redirect to
         * t0.gstatic.com after a first hop that looked allowed. */
        'https://commons.wikimedia.org',
        'https://upload.wikimedia.org',
        /* Favicon fallbacks. Google's service is the widest (it resolved an
         * icon for 68% of the 1,186 company domains against DuckDuckGo's
         * 43%), but it answers with a 301 to t0.gstatic.com, so gstatic must
         * be allowed too or the image dies at the redirect. That omission is
         * what made the logos disappear in the first place. */
        'https://*.gstatic.com',
        'https://icons.duckduckgo.com',
    ].join(' '),
    [
        "connect-src 'self'",
        'https://*.googleapis.com',
        'https://*.firebaseio.com',
        'https://*.firebaseapp.com',
        'https://firebaseinstallations.googleapis.com',
        'https://identitytoolkit.googleapis.com',
        'https://securetoken.googleapis.com',
        'https://gibs.earthdata.nasa.gov',
        'https://www.googletagmanager.com',
        'https://www.google-analytics.com',
        'https://*.google-analytics.com',
        'https://*.analytics.google.com',
    ].join(' '),
    [
        'frame-src',
        'https://*.firebaseapp.com',
        'https://*.web.app',
    ].join(' '),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self' https://mcebral.com https://www.mcebral.com https://michael-cebral-site.vercel.app http://localhost:3000",
    'upgrade-insecure-requests',
].join('; ');

// X-Frame-Options is deliberately absent: it only understands "everyone" or
// "nobody", so it would keep blocking mcebral.com no matter what the CSP says.
// frame-ancestors above is the modern header and does allow a named list.
const securityHeaders = [
    { key: 'Content-Security-Policy', value: csp },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=()' },
];

const nextConfig: NextConfig = {
    // Hide the floating dev badge so the workspace reads as a finished product.
    devIndicators: false,

    async headers() {
        return [
            {
                source: '/:path*',
                headers: securityHeaders,
            },
        ];
    },
};

export default nextConfig;
