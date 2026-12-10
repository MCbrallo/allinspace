import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { requireAdmin } from '@/lib/adminAuth';

export async function GET(req: Request) {
    const admin = await requireAdmin(req);
    if (!admin.ok) return admin.response;

    try {
        const projectRoot = path.resolve(process.cwd());
        const reportPath = path.join(projectRoot, 'scripts', 'audit_report.md');

        const content = await readFile(reportPath, 'utf-8');

        return NextResponse.json({
            success: true,
            content,
        });
    } catch {
        return NextResponse.json(
            { error: 'No audit report found. Run an audit first.' },
            { status: 404 }
        );
    }
}
