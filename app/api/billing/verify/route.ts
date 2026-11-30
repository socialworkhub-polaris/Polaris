import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { supabase, supabaseAdmin } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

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

    const { sessionId, organizationId } = await req.json();
    if (!sessionId) {
      return NextResponse.json({ error: 'SESSION_REQUIRED' }, { status: 400 });
    }

    // Retrieve checkout session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!session || (session.payment_status !== 'paid' && session.status !== 'complete')) {
      return NextResponse.json({ error: 'NOT_PAID', message: 'Zahlung noch nicht abgeschlossen.' }, { status: 400 });
    }

    const sessionOrgId = session.metadata?.organizationId;
    if (!sessionOrgId) {
      return NextResponse.json(
        { error: 'NO_ORG', message: 'Keine Organisation in der Zahlungs-Session zugeordnet.' },
        { status: 400 }
      );
    }

    const targetOrgId = organizationId || sessionOrgId;
    if (sessionOrgId !== targetOrgId) {
      return NextResponse.json(
        { error: 'ORG_MISMATCH', message: 'Organisations-ID stimmt nicht mit der Zahlungs-Session überein.' },
        { status: 403 }
      );
    }

    const customerId = (session.customer as string) || null;
    const subscriptionId = (session.subscription as string) || null;

    // 1. Verify user is admin of targetOrgId before any update
    const userClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    const { data: membership, error: memberErr } = await userClient
      .from('organization_members')
      .select('role')
      .eq('organization_id', targetOrgId)
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (memberErr || !membership || membership.role !== 'admin') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Nur Team-Admins können diese Organisation verifizieren.' },
        { status: 403 }
      );
    }

    const { error: userUpdateErr } = await userClient
      .from('organizations')
      .update({
        plan: 'pro',
        subscription_status: 'active',
        stripe_customer_id: customerId,
        stripe_subscription_id: subscriptionId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetOrgId);

    // 2. Also run RPC or admin update as fallback
    if (userUpdateErr) {
      console.warn('User client update fallback to admin client:', userUpdateErr.message);
      await supabaseAdmin
        .from('organizations')
        .update({
          plan: 'pro',
          subscription_status: 'active',
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetOrgId);
    }

    return NextResponse.json({
      success: true,
      message: 'Team-Lizenz erfolgreich aktiviert!',
      organizationId: targetOrgId,
    });
  } catch (err: any) {
    console.error('Fehler bei Verify Checkout:', err);
    return NextResponse.json({ error: 'VERIFY_FAILED', message: err.message }, { status: 500 });
  }
}
