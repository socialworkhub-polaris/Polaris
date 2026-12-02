'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  FileText,
  Mail,
  Printer,
  Building2,
  Users,
  CreditCard,
  Sparkles,
  Loader2,
  KeyRound,
  Check,
  RotateCcw,
  ArrowRight,
  HelpCircle,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useTeam } from '@/lib/TeamContext';
import { useAuth } from '@/lib/AuthContext';
import AVVModal from '@/components/AVVModal';

interface LicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenTeamModal?: () => void;
}

export default function LicenseModal({ isOpen, onClose, onOpenTeamModal }: LicenseModalProps) {
  const { user } = useAuth();
  const { currentOrganization, startStripeCheckout, redeemTrialCode } = useTeam();

  const [teamNameInput, setTeamNameInput] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isAvvOpen, setIsAvvOpen] = useState(false);

  // Trial code state
  const [trialCode, setTrialCode] = useState('');
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pendingPilotCode, setPendingPilotCode] = useState<string | null>(null);

  useEffect(() => {
    const syncPilotCode = () => {
      if (typeof window === 'undefined') return;
      try {
        const stored = (localStorage.getItem('polaris_pending_pilot_code') || '').trim().toUpperCase();
        setPendingPilotCode(stored || null);
      } catch {
        setPendingPilotCode(null);
      }
    };
    syncPilotCode();
    window.addEventListener('polaris:pilot-code-updated', syncPilotCode);
    return () => window.removeEventListener('polaris:pilot-code-updated', syncPilotCode);
  }, [isOpen]);

  const isCurrentOrgActive = !!currentOrganization && (
    currentOrganization.subscriptionStatus === 'active' ||
    (currentOrganization.subscriptionStatus === 'trialing' &&
      (!currentOrganization.trialEndsAt || new Date(currentOrganization.trialEndsAt) > new Date()))
  );

  if (!isOpen) return null;

  const mailSubjectInquiry = encodeURIComponent('Frage zu Funktionen, Preisen oder Kauf auf Rechnung (Polaris)');
  const mailBodyInquiry = encodeURIComponent(
`Hallo SocialWorkHub-Team,

wir interessieren uns für die Polaris Team-Lizenz und haben folgende Fragen:

Träger / Einrichtung: 
Fachbereich (z.B. Jugendhilfe, RSD, Wohnungsnotfallhilfe): 
Ansprechpartner*in: 
Telefon: 

Unsere Frage / Gewünschte Information:
[ ] Frage zu speziellen Funktionen oder Berliner Bezirksdaten
[ ] Angebot / Kauf auf Rechnung nach § 14 UStG mit Zahlungsziel (30 Tage)
[ ] Träger-Rahmenvertrag für mehrere Einrichtungen / Standorte

Nachricht:


Mit freundlichen Grüßen,
`
  );

  const mailSubjectTrial = encodeURIComponent('Anfrage 14-Tage Testphase Polaris (Team-Pilot)');
  const mailBodyTrial = encodeURIComponent(
`Hallo SocialWorkHub-Team,

wir möchten Polaris gerne 14 Tage unverbindlich im Team testen:

Träger / Einrichtung: 
Fachbereich (z.B. Jugendhilfe, RSD, Streetwork): 
Teamgröße (Anzahl Fachkräfte): 
Ansprechpartner*in: 
Telefon / Diensthandy: 

Bitte sendet uns einen 14-Tage-Aktivierungscode für unser Team zu.

Mit freundlichen Grüßen,
`
  );

  const inquiryMailto = `mailto:kontakt@socialworkhub.net?subject=${mailSubjectInquiry}&body=${mailBodyInquiry}`;
  const trialMailto = `mailto:kontakt@socialworkhub.net?subject=${mailSubjectTrial}&body=${mailBodyTrial}`;

  const handleOnlineCheckout = async () => {
    if (!user) {
      onClose();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('polaris:open-auth'));
      }
      return;
    }

    setCheckoutLoading(true);
    setCheckoutError(null);
    try {
      if (currentOrganization) {
        await startStripeCheckout(currentOrganization.id);
      } else {
        const trimmed = teamNameInput.trim();
        if (!trimmed) {
          setCheckoutError('Bitte gib den Namen deiner Einrichtung oder deines Teams ein.');
          setCheckoutLoading(false);
          return;
        }
        await startStripeCheckout({ teamName: trimmed });
      }
    } catch (err: any) {
      setCheckoutError(err.message || 'Fehler beim Starten des Zahlungsvorgangs.');
      setCheckoutLoading(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trialCode.trim().toUpperCase();
    if (!cleaned) return;

    setRedeemLoading(true);
    setRedeemMsg(null);

    try {
      if (!user || !currentOrganization) {
        const res = await fetch(`/api/team/redeem-trial?code=${encodeURIComponent(cleaned)}`);
        const data = await res.json();
        if (!res.ok || !data.valid) {
          setRedeemMsg({ type: 'error', text: data.message || 'Ungültiger Pilot-Code.' });
          return;
        }

        const verifiedCode = String(data.code || cleaned).toUpperCase();
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('polaris_pending_pilot_code', verifiedCode);
            window.dispatchEvent(new CustomEvent('polaris:pilot-code-updated'));
          } catch {
            // ignore
          }
        }
        setPendingPilotCode(verifiedCode);
        setTrialCode('');
        onClose();

        if (typeof window !== 'undefined') {
          if (!user) {
            window.dispatchEvent(new CustomEvent('polaris:open-auth'));
          } else {
            window.dispatchEvent(new CustomEvent('polaris:open-team', { detail: { tab: 'create' } }));
          }
        }
        return;
      }

      const res = await redeemTrialCode(currentOrganization.id, cleaned);
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('polaris_pending_pilot_code');
          window.dispatchEvent(new CustomEvent('polaris:pilot-code-updated'));
        } catch {
          // ignore
        }
      }
      setPendingPilotCode(null);
      setRedeemMsg({ type: 'success', text: res.message || '60-Tage-Pilotphase erfolgreich aktiviert!' });
      setTrialCode('');
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setRedeemMsg({ type: 'error', text: err.message || 'Code ungültig oder abgelaufen.' });
    } finally {
      setRedeemLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                Team-Lizenz für Fachkräfte & Träger
              </h2>
              <p className="text-xs text-slate-400">
                Arbeitsplatzausstattung für Beratungsstellen, Jugendhilfe, Ämter und Krisendienste
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Schließen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="polaris-print-sheet p-6 overflow-y-auto space-y-5 text-slate-300 text-sm print:overflow-visible print:bg-white print:text-slate-900">

          {/* ========================================================================= */}
          {/* TOP: 60-DAY PILOT CODE REDEMPTION (DIRECTLY VISIBLE WITHOUT SCROLLING)    */}
          {/* ========================================================================= */}
          {!isCurrentOrgActive && (
            <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-slate-800/70 border-2 border-amber-500/40 rounded-2xl space-y-3 print:hidden">
              <form onSubmit={handleRedeemCode} className="space-y-2.5">
                <label htmlFor="license-pilot-code" className="text-xs font-bold text-amber-200 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Bereits einen 60-Tage-Pilot-Code erhalten?</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="license-pilot-code"
                    type="text"
                    value={trialCode}
                    onChange={(e) => setTrialCode(e.target.value)}
                    placeholder="PILOT-BERLIN-XX"
                    className="flex-1 uppercase font-mono text-xs px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={redeemLoading || !trialCode.trim()}
                    className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl disabled:opacity-50 transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    {redeemLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{redeemLoading ? 'Prüfe...' : 'Code einlösen'}</span>
                  </button>
                </div>
                {redeemMsg && (
                  <p className={`text-xs font-semibold ${redeemMsg.type === 'success' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {redeemMsg.text}
                  </p>
                )}
              </form>

              {pendingPilotCode && (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-xs text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      <strong>60-Tage-Pilotphase (Pilot-Code aktiv)</strong>: <code className="font-mono font-bold text-white">{pendingPilotCode}</code>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (typeof window !== 'undefined') {
                        window.dispatchEvent(
                          new CustomEvent(user ? 'polaris:open-team' : 'polaris:open-auth', {
                            detail: user ? { tab: 'create' } : undefined,
                          })
                        );
                      }
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    60-Tage-Pilot-Team erstellen
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* UNIFIED HERO CARD: STANDARD TRÄGER-PAKET + INSTANT DIRECT CHECKOUT        */}
          {/* ========================================================================= */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-800/95 via-slate-800/80 to-slate-900 border border-emerald-500/30 shadow-xl overflow-hidden">
            
            {/* Top Half: Pricing & Inclusions */}
            <div className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-700/60">
                <div>
                  <span className="text-xs uppercase tracking-wider font-extrabold text-emerald-400">
                    Standard Träger-Paket
                  </span>
                  <div className="text-3xl font-black text-white mt-1 flex items-baseline gap-2">
                    <span>89 €</span>
                    <span className="text-xs font-normal text-slate-400">/ Monat (inkl. 19 % MwSt.)</span>
                  </div>
                  {/* PROMINENT MONTHLY TERMINATION BADGE */}
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-[11px] font-bold mt-2">
                    <RotateCcw className="w-3 h-3 text-blue-400" />
                    <span>Monatlich kündbar • Keine Mindestvertragslaufzeit</span>
                  </div>
                </div>

                <div className="text-left sm:text-right space-y-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-semibold">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>10 Fachkraft-Zugänge inklusive</span>
                  </div>
                  <div className="text-xs text-slate-300 font-medium">
                    Zusatzplätze flexibel: <span className="text-emerald-400 font-bold">+7,90 €</span> / Monat (inkl. MwSt.)
                  </div>
                </div>
              </div>

              {/* Value Points */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Unbegrenzte KI-Smart-Triagen</strong> für das gesamte Team</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Geteilte Team-Notizen</strong> & interne Kontaktdaten</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Team-Hub</strong> mit Ankündigungen & Übergabe-Kalender</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    DSGVO-Auftragsverarbeitung & § 35 SGB I{' '}
                    <button
                      type="button"
                      onClick={() => setIsAvvOpen(true)}
                      className="text-emerald-300 underline hover:text-white ml-1 font-semibold cursor-pointer"
                    >
                      (AVV-Muster)
                    </button>
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Half: Seamless Integrated Direct Purchase Section */}
            <div className="p-5 bg-slate-900/90 border-t border-slate-700/80 space-y-3.5">
              {isCurrentOrgActive ? (
                <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/40 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>Dein Team hat bereits eine aktive Team-Lizenz!</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Für <strong>{currentOrganization?.name}</strong> ist die volle Polaris Team-Lizenz freigeschaltet (inklusive geteilter Notizen, Schwarzem Brett und unbegrenzten KI-Triagen).
                  </p>
                  {onOpenTeamModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTeamModal();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow transition cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      <span>Team-Einstellungen & Rechnungen öffnen</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-white">
                        Direkt online aktivieren
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      SEPA-Lastschrift oder Firmenkreditkarte
                    </span>
                  </div>

                  {/* Team Name Input if not selected yet */}
                  {!currentOrganization ? (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-200">
                        Name deiner Einrichtung oder deines Teams:
                      </label>
                      <input
                        type="text"
                        value={teamNameInput}
                        onChange={(e) => setTeamNameInput(e.target.value)}
                        placeholder="z.B. Jugendwohngruppe Neukölln oder Krisenteam Mitte"
                        className="w-full text-xs px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all placeholder:text-slate-500"
                      />
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs flex items-center justify-between">
                      <span className="text-slate-300">
                        Lizenz für Team: <strong className="text-emerald-400">{currentOrganization.name}</strong>
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                        Code: {currentOrganization.inviteCode}
                      </span>
                    </div>
                  )}

                  {checkoutError && (
                    <div className="p-3 bg-red-950/40 border border-red-800/60 text-red-300 rounded-xl text-xs">
                      {checkoutError}
                    </div>
                  )}

                  {/* Primary Buy Button */}
                  <button
                    type="button"
                    onClick={handleOnlineCheckout}
                    disabled={checkoutLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg transition-all cursor-pointer disabled:opacity-50"
                  >
                    {checkoutLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Öffne sichere Kasse...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>Team-Lizenz jetzt buchen (89 € / Monat)</span>
                        <ArrowRight className="w-4 h-4 ml-1" />
                      </>
                    )}
                  </button>

                  <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 space-y-1">
                    <div className="flex items-center justify-between text-slate-300 font-semibold text-[10px] sm:text-[11px]">
                      <span>89,00 € / Monat (inkl. 19 % MwSt. – 74,79 € netto)</span>
                      <span className="text-emerald-400">Monatlich kündbar</span>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-relaxed">
                      ⚖️ <strong>B2B-Angebot:</strong> Vertragsschluss ausschließlich für Träger, juristische Personen, Behörden und Fachkräfte (§ 14 BGB). Gemäß § 312g Abs. 1 BGB besteht kein Widerrufsrecht für gewerbliche Kunden.
                    </p>
                  </div>

                  <p className="text-[10px] text-slate-400 text-center">
                    🔒 Verschlüsselte Stripe-Zahlung • SEPA-Lastschrift & Kreditkarte • Rechnungen nach § 14 UStG mit USt-Ausweis
                  </p>
                </>
              )}
            </div>

          </div>

          {/* ========================================================================= */}
          {/* OPTION 2: 60-DAY PILOT (IF CODE ACTIVE) OR 14-DAY FREE TEAM TRIAL         */}
          {/* ========================================================================= */}
          {!isCurrentOrgActive && (
            <div className={`p-5 rounded-2xl space-y-3.5 print:hidden border-2 ${
              pendingPilotCode
                ? 'bg-gradient-to-r from-emerald-500/15 via-emerald-500/10 to-slate-800/60 border-emerald-500/40'
                : 'bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-slate-800/60 border-amber-500/40'
            }`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-lg ${pendingPilotCode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-extrabold text-white tracking-wide">
                    {pendingPilotCode
                      ? '60-Tage-Pilotphase (Pilot-Code aktiv)'
                      : 'Option 2: 14 Tage kostenlos als Team testen'}
                  </h3>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  pendingPilotCode
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-amber-400 text-slate-950'
                }`}>
                  {pendingPilotCode ? `Code: ${pendingPilotCode}` : 'Sofortstart ohne Code'}
                </span>
              </div>

              <p className={`text-xs leading-relaxed ${pendingPilotCode ? 'text-emerald-100/90' : 'text-amber-100/90'}`}>
                {pendingPilotCode
                  ? 'Dein 60-Tage-Pilot-Code ist vorgemerkt. Erstelle jetzt dein Team, um alle Team-Funktionen (unbegrenzte Triagen, Team-Notizen & Schwarzes Brett) für 60 Tage freizuschalten.'
                  : 'Erprobe alle Team-Features (unbegrenzte Triagen, Team-Notizen & Schwarzes Brett) sofort unverbindlich mit bis zu 10 Kolleg*innen. Endet automatisch ohne Abo.'}
              </p>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(
                      new CustomEvent(user ? 'polaris:open-team' : 'polaris:open-auth', {
                        detail: user ? { tab: 'create' } : undefined,
                      })
                    );
                  }
                }}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 font-bold rounded-xl text-xs transition-colors shadow-sm cursor-pointer ${
                  pendingPilotCode
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {pendingPilotCode
                    ? '60-Tage-Pilot-Team erstellen'
                    : '14 Tage kostenlos als Team testen'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* OPTION 3: INQUIRIES & OFFICIAL B2B PURCHASE ORDERS                         */}
          {/* ========================================================================= */}
          <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <HelpCircle className="w-4 h-4 text-blue-400" />
              <span>Option 3: Fragen zu Funktionen, Träger-Rahmenverträgen oder Kauf auf Rechnung</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Du hast Fragen zur Einbindung, benötigst ein offizielles Angebot für deinen Fachbereich oder möchtest per Überweisung mit 30 Tagen Zahlungsziel bestellen?
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <a
                href={inquiryMailto}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition-colors text-center"
              >
                <Mail className="w-3.5 h-3.5 text-blue-400" />
                <span>Frage stellen / Angebot anfordern (E-Mail)</span>
              </a>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-xs font-semibold transition-colors text-center cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-400" />
                <span>Beschaffungsantrag (PDF)</span>
              </button>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-900 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 transition-colors cursor-pointer"
          >
            Schließen
          </button>
        </div>

      </div>

      <AVVModal
        isOpen={isAvvOpen}
        onClose={() => setIsAvvOpen(false)}
      />
    </div>
  );
}
