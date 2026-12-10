/* Generate the social share card public/og-default.png (1200x630) by
 * rendering a branded HTML card with Playwright. Run once (or whenever the
 * brand changes): node scripts/gen_og.mjs
 * Kept in the repo so the card is reproducible, not a mystery binary. */
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

/* Playwright is not a project dependency (this script runs once to make a
 * static asset), so it has to be installed by hand first. */
let chromium;
try {
  const mod = await import('playwright');
  chromium = mod.chromium ?? mod.default?.chromium;
} catch {
  throw new Error('Install playwright first: npm i -D playwright && npx playwright install chromium');
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const out = join(__dirname, '..', 'public', 'og-default.png');

const html = `<!doctype html><html><head><meta charset="utf-8">
<style>
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@500;700&display=swap');
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; }
  .card {
    width: 1200px; height: 630px; position: relative;
    background:
      radial-gradient(ellipse 60% 70% at 70% 30%, rgba(124,92,230,0.30) 0%, transparent 60%),
      radial-gradient(ellipse 50% 60% at 20% 80%, rgba(124,92,230,0.14) 0%, transparent 60%),
      linear-gradient(135deg, #0A0B14 0%, #12132A 60%, #1A1840 100%);
    color: #F1ECFF; font-family: 'Inter', system-ui, sans-serif;
    padding: 84px 96px; display: flex; flex-direction: column; justify-content: space-between;
  }
  .eyebrow { font-size: 22px; font-weight: 700; letter-spacing: 0.28em; text-transform: uppercase; color: #9D7FFF; }
  .wordmark { font-family: 'Cormorant Garamond', Georgia, serif; font-weight: 600; font-size: 132px; line-height: 0.98; letter-spacing: 0.01em; }
  .tagline { font-size: 34px; font-weight: 500; color: #ADA8C4; max-width: 760px; line-height: 1.35; margin-top: 26px; }
  .foot { font-size: 24px; font-weight: 600; letter-spacing: 0.04em; color: #C9C3E6; }
  .dot { display: inline-block; width: 13px; height: 13px; border-radius: 50%; background: #7C5CE6; margin-right: 14px; vertical-align: middle; box-shadow: 0 0 22px 4px rgba(124,92,230,0.7); }
</style></head>
<body>
  <div class="card">
    <div>
      <div class="eyebrow">Space intelligence platform</div>
    </div>
    <div>
      <div class="wordmark">ALL IN SPACE</div>
      <div class="tagline">Live satellites, the global space industry, country capability and launch briefings on one interactive globe.</div>
    </div>
    <div class="foot"><span class="dot"></span>allinspace.xyz</div>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
console.log('wrote', out);
