import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Node-side data ingest + audit scripts · CJS by design, not
    // app code. Linting them as TypeScript fired ~180 spurious
    // require-import errors that drowned the real-app signal.
    "scripts/**",
    "staging/**",
    // Gitignored local artifacts · audit screenshots + throwaway
    // Playwright probe scripts and the archived staging tooling are
    // not app code and must not count against the lint ratchet.
    ".audit-shots/**",
    /* Gitignored data-build scripts. They exist on a maintainer's disk and
     * not in CI, so linting them made the ratchet report 179 locally and 175
     * on the runner: the same commit, two different verdicts, and a baseline
     * that could only be set wrong for one of them. They are CJS build tools
     * like everything else already ignored above. */
    "src/lib/database/_staging/**",
  ]),
]);

export default eslintConfig;
