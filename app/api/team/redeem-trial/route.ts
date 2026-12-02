import { NextResponse } from 'next/server';
import { supabase, supabaseAdmin } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCode = searchParams.get('code') || '';
    const cleanCode = rawCode.trim().toUpperCase();

    if (!cleanCode) {
      return NextResponse.json(
        { valid: false, error: 'BAD_REQUEST', message: 'Bitte gib einen Pilot-Code ein.' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('trial_codes')
      .select('code, days, is_redeemed, target_org_name')
      .eq('code', cleanCode)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { valid: false, error: 'LOOKUP_ERROR', message: 'Code konnte aktuell nicht geprüft werden.' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { valid: false, error: 'CODE_NOT_FOUND', message: 'Ungültiger Pilot-Code. Bitte überprüfe deine Eingabe.' },
        { status: 404 }
      );
    }

    if (data.is_redeemed) {
      return NextResponse.json(
        { valid: false, error: 'ALREADY_REDEEMED', message: 'Dieser Pilot-Code wurde bereits eingelöst.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      code: data.code,
      days: data.days || 60,
      targetOrgName: data.target_org_name || null,
    });
  } catch (err: any) {
    console.error('Fehler beim Prüfen des Pilot-Codes:', err);
    return NextResponse.json(
      { valid: false, error: 'SERVER_ERROR', message: err.message || 'Unbekannter Fehler' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { organizationId, code } = await req.json();

    if (!organizationId || !code) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'Team und Testcode sind erforderlich.' },
        { status: 400 }
      );
    }

    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    const { data: result, error: rpcErr } = await userClient.rpc('redeem_trial_code', {
      p_code: code,
      p_org_id: organizationId,
    });

    if (rpcErr) {
      return NextResponse.json({ error: 'REDEEM_ERROR', message: rpcErr.message }, { status: 400 });
    }

    if (!result?.success) {
      return NextResponse.json(
        { error: result?.error || 'INVALID_CODE', message: result?.message || 'Code ungültig' },
        { status: 400 }
      );
    }

    const grantedDays = Number(result.days) || 60;
    if (grantedDays > 14 && result.trial_ends_at) {
      try {
        const { data: welcomePost } = await supabaseAdmin
          .from('team_announcements')
          .select('id, content')
          .eq('organization_id', organizationId)
          .eq('title', '👋 Willkommen am Schwarzen Brett!')
          .maybeSingle();

        if (welcomePost) {
          const endDateStr = new Date(result.trial_ends_at).toLocaleDateString('de-DE');
          const updatedContent = (welcomePost.content || '').replace(
            /Eure 14-tägige kostenlose Testphase ist ab sofort aktiv \(bis zum [^)]+\)\./,
            `Eure ${grantedDays}-tägige Pilotphase ist ab sofort aktiv (bis zum ${endDateStr}).`
          );
          await supabaseAdmin
            .from('team_announcements')
            .update({
              author_name: 'Polaris',
              content: updatedContent,
            })
            .eq('id', welcomePost.id);
        }
      } catch {
        // Best-effort update of welcome announcement
      }
    }

    const message =
      grantedDays >= 30
        ? `${grantedDays}-Tage-Pilotphase erfolgreich aktiviert!`
        : `${grantedDays}-Tage Testphase erfolgreich aktiviert!`;

    return NextResponse.json({
      success: true,
      days: grantedDays,
      message,
      trialEndsAt: result.trial_ends_at,
    });
  } catch (err: any) {
    console.error('Fehler beim Einlösen des Testcodes:', err);
    return NextResponse.json({ error: 'SERVER_ERROR', message: err.message }, { status: 500 });
  }
}
