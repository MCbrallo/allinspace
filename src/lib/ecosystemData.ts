// ══════════════════════════════════════════════════════════════════════════════
// SPACE ECOSYSTEM DATA · Backwards-compatible Barrel
// ══════════════════════════════════════════════════════════════════════════════
//
// This file used to hold the entire ecosystem dataset (DATA_VERSION,
// SECTORS, COMPANIES and TRANSMISSIONS) in a single 900 KB module, which
// triggered the Babel code-generator deopt warning at build time and
// inflated the workspace bundle.
//
// The dataset is now split across granular modules under ./ecosystem/.
// This file re-exports the public API so existing imports continue to
// work without changes. New code should import directly from the
// granular module that matches the data it needs:
//
//   import { COMPANIES } from '@/lib/ecosystem/companies';
//   import { SECTORS } from '@/lib/ecosystem/sectors';
//   import { TRANSMISSIONS } from '@/lib/ecosystem/transmissions';
//   import { DATA_VERSION, type CompanyDef } from '@/lib/ecosystem/types';
//
// Staging tools that append company entries should target
// `src/lib/ecosystem/companiesPartB.ts` (look for the `COMPANIES_PART_B`
// export, append before its closing `];`).

export { DATA_VERSION } from './ecosystem/types';
export type { SectorDef, CompanyDef, TransmissionDef } from './ecosystem/types';
export { SECTORS } from './ecosystem/sectors';
export { COMPANIES } from './ecosystem/companies';
export { TRANSMISSIONS } from './ecosystem/transmissions';
