// ══════════════════════════════════════════════════════════════════════════════
// SPACE ECOSYSTEM · Companies (combined)
// ══════════════════════════════════════════════════════════════════════════════
//
// The full COMPANIES dataset is split across ./companiesPartA and
// ./companiesPartB so that each individual file stays under the Babel
// 500 KB code-generator deopt threshold and the TS literal type union
// stays under TS2590. This module re-assembles the chunks.

import type { CompanyDef } from './types';
import { COMPANIES_PART_A } from './companiesPartA';
import { COMPANIES_PART_B } from './companiesPartB';

export const COMPANIES: CompanyDef[] = [
    ...COMPANIES_PART_A,
    ...COMPANIES_PART_B,
];
