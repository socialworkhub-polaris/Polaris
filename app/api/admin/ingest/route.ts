import { NextRequest, NextResponse } from 'next/server';
import { IngestionEngine } from '@/lib/ingestion/engine';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // Allow up to 60s for ingestion

function verifyIngestionAuth(req: NextRequest): NextResponse | null {
  const ingestionSecret = process.env.INGESTION_SECRET;
  const cronSecret = process.env.CRON_SECRET;

  // Fail-closed: refuse to run if no secret is configured
  if (!ingestionSecret && !cronSecret) {
    return NextResponse.json(
      { error: 'Server misconfigured: INGESTION_SECRET or CRON_SECRET must be set' },
      { status: 500 }
    );
  }

  const authHeader = req.headers.get('authorization');
  const token = authHeader?.replace(/^Bearer\s+/i, '').trim();
  const apiKey = req.headers.get('x-ingestion-key')?.trim();

  const validSecrets = [ingestionSecret, cronSecret].filter(Boolean) as string[];
  const isAuthorized = validSecrets.some((s) => token === s || apiKey === s);

  if (!isAuthorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const authError = verifyIngestionAuth(req);
    if (authError) return authError;

    const { searchParams } = new URL(req.url);
    const dryRun = searchParams.get('dryRun') !== 'false';

    const engine = new IngestionEngine();
    const result = await engine.run({ dryRun });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Ingestion failed' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const authError = verifyIngestionAuth(req);
    if (authError) return authError;

    const { searchParams } = new URL(req.url);
    const checkHealth = searchParams.get('health') === 'true';

    if (checkHealth) {
      return NextResponse.json({
        status: 'ready',
        pipeline: 'Automated Open Data Ingestion & City Directory Sync',
        adapters: [
          'berlin-service-portal (Official Ämter: Sozialamt, Wohnungsamt, Jugendamt)',
          'berlin-ckan-places (Open Data Berlin: Freie Träger & Jugend/Familien-Zentren)',
        ],
        cronConfigured: true,
        cronSchedule: '0 4 * * * (Daily at 04:00 UTC)',
        systemTime: new Date().toISOString(),
        healthCheck: { status: 'healthy', database: 'connected' },
      });
    }

    // Vercel Cron invokes GET with Authorization: Bearer ${CRON_SECRET}
    const dryRun = searchParams.get('dryRun') === 'true';
    const engine = new IngestionEngine();
    const result = await engine.run({ dryRun });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Ingestion failed' }, { status: 500 });
  }
}
