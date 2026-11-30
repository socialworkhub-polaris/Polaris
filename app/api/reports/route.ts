import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit } from '@/lib/rateLimit';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(req: Request) {
  // Max 10 submissions per 10 minutes per IP
  const rateLimit = checkRateLimit(req, 10, 600000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Zu viele Meldungen. Bitte in ${rateLimit.resetInSec} Sekunden erneut versuchen.` },
      { status: 429 }
    );
  }

  try {
    const { facilityId, facilityName, suggestedChanges, contactEmail } = await req.json();

    if (!facilityId || !suggestedChanges || typeof suggestedChanges !== 'string') {
      return NextResponse.json({ error: 'Unvollständige Angaben.' }, { status: 400 });
    }

    const cleanChanges = suggestedChanges.trim().slice(0, 1500);
    const cleanEmail = (contactEmail || '').trim().slice(0, 100);
    const cleanName = (facilityName || 'Unbekannt').trim().slice(0, 200);

    let savedToDb = false;
    let sentViaEmail = false;

    // 1. Persist in Supabase (via admin client so RLS does not drop anonymous/beta feedback)
    const { error: dbError } = await supabaseAdmin.from('facility_edits').insert([
      {
        facility_id: facilityId,
        facility_name: cleanName,
        suggested_changes: cleanChanges,
        contact_email: cleanEmail,
        status: 'pending',
        created_at: new Date().toISOString(),
      },
    ]);

    if (dbError) {
      console.warn('Fehler beim Speichern des Berichts in Supabase:', dbError.message);
    } else {
      savedToDb = true;
    }

    // 2. Send notification email via Brevo if configured
    const brevoApiKey = process.env.BREVO_API_KEY;
    if (brevoApiKey) {
      try {
        const senderEmail = process.env.BREVO_SENDER_EMAIL || 'news@socialworkhub.net';
        const senderName = process.env.BREVO_SENDER_NAME || 'Polaris Feedback';
        const targetEmail = process.env.FEEDBACK_TO_EMAIL || 'kontakt@socialworkhub.net';

        const subjectPrefix = facilityId === 'beta_feedback' ? 'Beta-Feedback' : 'Einrichtungs-Hinweis';
        const emailRes = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'api-key': brevoApiKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: { name: senderName, email: senderEmail },
            to: [{ email: targetEmail, name: 'Polaris Team' }],
            ...(cleanEmail ? { replyTo: { email: cleanEmail } } : {}),
            subject: `[Polaris ${subjectPrefix}] ${cleanName}`,
            htmlContent: `
              <h2>Neues ${escapeHtml(subjectPrefix)}</h2>
              <p><strong>Typ / Einrichtung:</strong> ${escapeHtml(cleanName)} (${escapeHtml(String(facilityId))})</p>
              <p><strong>Rückfragen-E-Mail:</strong> ${cleanEmail ? escapeHtml(cleanEmail) : 'Keine angegeben'}</p>
              <p><strong>Nachricht:</strong></p>
              <pre style="white-space:pre-wrap;font-family:sans-serif;background:#f8fafc;padding:12px;border-radius:6px;border:1px solid #e2e8f0;">${escapeHtml(cleanChanges)}</pre>
            `,
          }),
        });

        if (emailRes.ok) {
          sentViaEmail = true;
        } else {
          const errData = await emailRes.text().catch(() => '');
          console.warn('Brevo Feedback-E-Mail fehlgeschlagen:', emailRes.status, errData);
        }
      } catch (mailErr: any) {
        console.warn('Brevo Feedback-E-Mail Fehler:', mailErr?.message || mailErr);
      }
    }

    if (!savedToDb && !sentViaEmail) {
      return NextResponse.json(
        { error: 'Feedback konnte derzeit weder gespeichert noch zugestellt werden.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, savedToDb, sentViaEmail });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Serverfehler' }, { status: 500 });
  }
}
