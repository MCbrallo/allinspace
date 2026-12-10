import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';

export const maxDuration = 60;

export async function POST(req: Request) {
    const admin = await requireAdmin(req);
    if (!admin.ok) return admin.response;

    // Updates modify source TypeScript / JSON files on disk and so
    // cannot run on Vercel's serverless read only file system. Apply
    // locally via the per source ingest scripts in package.json (see
    // `npm run ingest:*`), then redeploy.

    return NextResponse.json(
        {
            error: 'Update not available in production',
            output: 'Data updates modify source files and must be run locally.\n\n' +
                'To apply updates locally:\n' +
                '  1. Pick the relevant ingest from package.json (npm run ingest:*)\n' +
                '  2. Run it: npm run ingest:<source>\n' +
                '  3. Verify with: npx tsc --noEmit\n' +
                '  4. Commit and redeploy: npx vercel --prod',
            message: 'File system is read-only in production. Use the local ingest CLI workflow.',
        },
        { status: 400 }
    );
}
