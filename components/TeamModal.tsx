'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Users,
  UserPlus,
  Copy,
  Check,
  Building2,
  Shield,
  Trash2,
  LogOut,
  LogIn,
  Sparkles,
  Share2,
  CheckCircle2,
  AlertCircle,
  Plus,
  CreditCard,
  Loader2,
  ArrowUpRight,
  ShieldCheck,
  Info,
  Mail,
} from 'lucide-react';
import { useTeam, isPilotPhaseOrg } from '@/lib/TeamContext';
import { useAuth } from '@/lib/AuthContext';
import { LegalConsentCheckbox } from './LegalConsentCheckbox';
import { LegalFooter } from './LegalFooter';
import { useLanguage } from '@/lib/LanguageContext';

interface TeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCode?: string;
  initialTab?: 'overview' | 'invite' | 'create' | 'join';
}

export const TeamModal: React.FC<TeamModalProps> = ({
  isOpen,
  onClose,
  initialCode = '',
  initialTab,
}) => {
  const { user, signInWithEmail, signUpWithEmail } = useAuth();
  const {
    organizations,
    currentOrganization,
    setCurrentOrganization,
    createTeam,
    joinTeamByCode,
    leaveTeam,
    members,
    removeMember,
    updateMemberRole,
    updateSeats,
    openBillingPortal,
    startStripeCheckout,
    inviteMemberByEmail,
    hasUsedTrial,
    redeemTrialCode,
  } = useTeam();
  const [billingLoading, setBillingLoading] = useState(false);
  const [seatLoading, setSeatLoading] = useState(false);
  const [roleLoadingId, setRoleLoadingId] = useState<string | null>(null);
  const { t } = useLanguage();

  const [tab, setTab] = useState<'overview' | 'invite' | 'create' | 'join'>('overview');
  const [newTeamName, setNewTeamName] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState(initialCode);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Email invitation state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRecipientName, setInviteRecipientName] = useState('');
  const [sendingEmailInvite, setSendingEmailInvite] = useState(false);
  const [emailInviteSuccess, setEmailInviteSuccess] = useState<string | null>(null);
  const [emailInviteError, setEmailInviteError] = useState<string | null>(null);

  // Auth state for logged-out invitees
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [joinAcceptedLegal, setJoinAcceptedLegal] = useState(false);
  const [pendingPilotCode, setPendingPilotCode] = useState<string | null>(null);
  const autoJoinAttemptedRef = useRef<string | null>(null);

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

  // Sync incoming initialCode or pending localStorage code
  useEffect(() => {
    let resolvedCode = initialCode?.trim().toUpperCase() || '';
    if (!resolvedCode && typeof window !== 'undefined') {
      try {
        resolvedCode = localStorage.getItem('polaris_pending_join_code')?.trim().toUpperCase() || '';
      } catch {
        // ignore
      }
    }
    if (resolvedCode) {
      setJoinCodeInput(resolvedCode);
      setTab('join');
    } else if (isOpen && initialTab) {
      setTab(initialTab);
    }
  }, [initialCode, initialTab, isOpen]);

  // Auto-join team once user is authenticated and a pending join code exists
  useEffect(() => {
    if (!isOpen || !user || typeof window === 'undefined') return;
    let pendingCode = '';
    try {
      pendingCode = localStorage.getItem('polaris_pending_join_code')?.trim().toUpperCase() || '';
    } catch {
      // ignore
    }
    const codeToJoin = pendingCode || initialCode?.trim().toUpperCase() || '';
    if (!codeToJoin || autoJoinAttemptedRef.current === codeToJoin) return;

    autoJoinAttemptedRef.current = codeToJoin;
    setTab('join');
    setSubmitting(true);
    setErrorMsg(null);

    joinTeamByCode(codeToJoin)
      .then((joined) => {
        try {
          localStorage.removeItem('polaris_pending_join_code');
        } catch {
          // ignore
        }
        setSuccessMsg(`Erfolgreich dem Team "${joined.name}" beigetreten!`);
        setJoinCodeInput('');
        setTimeout(() => {
          setSuccessMsg(null);
          setTab('overview');
        }, 1500);
      })
      .catch((err: any) => {
        try {
          localStorage.removeItem('polaris_pending_join_code');
        } catch {
          // ignore
        }
        setErrorMsg(err?.message || 'Team-Beitritt fehlgeschlagen. Bitte Code prüfen.');
      })
      .finally(() => {
        setSubmitting(false);
      });
  }, [isOpen, user, initialCode, joinTeamByCode]);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://polaris-socialworkhub.net';
  const joinLink = currentOrganization
    ? `${origin}/?join=${currentOrganization.inviteCode}`
    : '';

  const handleCopyCode = async () => {
    if (!currentOrganization) return;
    try {
      await navigator.clipboard.writeText(currentOrganization.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (e) {
      console.warn('Copy failed', e);
    }
  };

  const handleCopyLink = async () => {
    if (!joinLink) return;
    try {
      await navigator.clipboard.writeText(joinLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (e) {
      console.warn('Copy failed', e);
    }
  };

  const handleShareWhatsApp = () => {
    if (!currentOrganization) return;
    const msg = `Hallo Team! Hier ist der Einladungslink für unseren Team-Space "${currentOrganization.name}" in Polaris:\n\n${joinLink}\n\nTeam-Code: ${currentOrganization.inviteCode}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSendEmailInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrganization || !inviteEmail.trim()) return;

    setSendingEmailInvite(true);
    setEmailInviteError(null);
    setEmailInviteSuccess(null);

    try {
      const msg = await inviteMemberByEmail(
        currentOrganization.id,
        inviteEmail.trim(),
        inviteRecipientName.trim() || undefined
      );
      setEmailInviteSuccess(msg);
      setInviteEmail('');
      setInviteRecipientName('');
      setTimeout(() => setEmailInviteSuccess(null), 5000);
    } catch (err: any) {
      setEmailInviteError(err.message || 'Fehler beim Versenden der Einladung.');
    } finally {
      setSendingEmailInvite(false);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await createTeam(newTeamName);
      if (pendingPilotCode) {
        try {
          await redeemTrialCode(created.id, pendingPilotCode);
          if (typeof window !== 'undefined') {
            localStorage.removeItem('polaris_pending_pilot_code');
            window.dispatchEvent(new CustomEvent('polaris:pilot-code-updated'));
          }
          setSuccessMsg(
            `🎉 Team "${created.name}" erfolgreich erstellt! Deine 60-Tage-Pilotphase (Code: ${pendingPilotCode}) ist jetzt aktiv.`
          );
          setPendingPilotCode(null);
        } catch (redeemErr: any) {
          setSuccessMsg(`Team "${created.name}" erstellt.`);
          setErrorMsg(
            redeemErr?.message ||
              'Team wurde erstellt, aber der Pilot-Code konnte nicht automatisch eingelöst werden.'
          );
        }
      } else if (created.isTrialGranted || created.subscriptionStatus === 'trialing') {
        const endDateStr = created.trialEndsAt ? new Date(created.trialEndsAt).toLocaleDateString('de-DE') : 'in 14 Tagen';
        setSuccessMsg(`🎉 Team "${created.name}" erfolgreich erstellt! Deine 14-tägige kostenlose Testphase ist aktiv (bis ${endDateStr}).`);
      } else {
        setSuccessMsg(`Team "${created.name}" erfolgreich erstellt!`);
      }
      setNewTeamName('');
      setTimeout(() => {
        setSuccessMsg(null);
        setTab('invite');
      }, 1600);
    } catch (err: any) {
      setErrorMsg(err.message || 'Fehler beim Erstellen des Teams.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const joined = await joinTeamByCode(joinCodeInput);
      setSuccessMsg(`Erfolgreich dem Team "${joined.name}" beigetreten!`);
      setJoinCodeInput('');
      setTimeout(() => {
        setSuccessMsg(null);
        setTab('overview');
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || 'Ungültiger Team-Code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaveCurrentTeam = async () => {
    if (!currentOrganization) return;
    if (!confirm(`Möchtest du das Team "${currentOrganization.name}" wirklich verlassen?`)) return;

    try {
      await leaveTeam(currentOrganization.id);
      setTab('overview');
    } catch (err: any) {
      alert('Fehler beim Verlassen des Teams: ' + err.message);
    }
  };

  const pendingDisplayCode =
    joinCodeInput.trim().toUpperCase() ||
    initialCode.trim().toUpperCase() ||
    (typeof window !== 'undefined' ? (localStorage.getItem('polaris_pending_join_code') || '').trim().toUpperCase() : '');

  if (!user) {
    const handleInviteAuthSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError(null);
      setAuthNotice(null);
      if (authMode === 'register' && !acceptedLegal) {
        setAuthError('Bitte akzeptiere die Pilot-Nutzungsbedingungen und die Datenschutzerklärung.');
        return;
      }
      setAuthSubmitting(true);
      try {
        if (pendingDisplayCode && typeof window !== 'undefined') {
          try {
            localStorage.setItem('polaris_pending_join_code', pendingDisplayCode);
          } catch {
            // ignore
          }
        }
        if (authMode === 'login') {
          await signInWithEmail(authEmail.trim(), authPassword);
        } else {
          const { session } = await signUpWithEmail(authEmail.trim(), authPassword, {
            full_name: authName.trim() || 'Fachkraft',
          });
          if (!session) {
            setAuthNotice(
              'Registrierung erfolgreich! Bitte bestätige kurz deine E-Mail-Adresse über den Link in deinem Postfach — danach wirst du automatisch dem Team hinzugefügt.'
            );
          }
        }
      } catch (err: any) {
        setAuthError(err?.message || 'Anmeldung fehlgeschlagen.');
      } finally {
        setAuthSubmitting(false);
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-900 text-white">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-600 rounded-xl">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-base leading-tight">
                  {pendingDisplayCode ? 'Team-Einladung annehmen' : 'Polaris Team-Workspace'}
                </h3>
                <p className="text-xs text-slate-400">
                  Anmelden oder kostenloses Fachkraft-Konto erstellen
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-5">
            {pendingDisplayCode && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3">
                <UserPlus className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-sm text-blue-950">
                  <p className="font-bold">
                    Du wurdest in ein Polaris-Team eingeladen – Code:{' '}
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-blue-300 text-blue-700">
                      {pendingDisplayCode}
                    </span>
                  </p>
                  <p className="text-xs text-blue-800 mt-1">
                    Melde dich kurz an oder registriere dich kostenfrei – der Beitritt zum Team erfolgt direkt im Anschluss automatisch.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full flex items-center justify-between gap-2.5 px-4 py-2.5 bg-slate-50 text-slate-600 border border-slate-300 rounded-xl text-sm font-semibold opacity-60 cursor-not-allowed"
            >
              <span className="flex items-center gap-2">
                <LogIn className="w-4 h-4 text-slate-500" />
                <span>Mit Google anmelden</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold">
                Bald verfügbar
              </span>
            </button>

            <p className="text-[11px] text-slate-600 text-center">
              Anmeldung und Registrierung erfolgen aktuell per E-Mail und Passwort.
            </p>

            <div className="relative flex py-1 items-center">
              <div className="grow border-t border-slate-200" />
              <span className="shrink mx-3 text-xs text-slate-400 font-medium">oder mit E-Mail</span>
              <div className="grow border-t border-slate-200" />
            </div>

            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setAuthError(null); setAuthNotice(null); }}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  authMode === 'register' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Neu registrieren
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setAuthError(null); setAuthNotice(null); }}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Bereits registriert (Login)
              </button>
            </div>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{authNotice}</span>
              </div>
            )}

            <form onSubmit={handleInviteAuthSubmit} className="space-y-3">
              {authMode === 'register' && (
                <div>
                  <label htmlFor="team-auth-name" className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
                  <input
                    id="team-auth-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Vor- und Nachname"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
              <div>
                <label htmlFor="team-auth-email" className="block text-xs font-semibold text-slate-700 mb-1">E-Mail-Adresse</label>
                <input
                  id="team-auth-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  spellCheck={false}
                  placeholder="name@traeger.de"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="team-auth-password" className="block text-xs font-semibold text-slate-700 mb-1">Passwort</label>
                <input
                  id="team-auth-password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  placeholder="Mindestens 6 Zeichen"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {authMode === 'register' && (
                <LegalConsentCheckbox
                  id="team-auth-legal-consent"
                  checked={acceptedLegal}
                  onChange={setAcceptedLegal}
                  className="pt-1"
                />
              )}
              <button
                type="submit"
                disabled={authSubmitting || (authMode === 'register' && !acceptedLegal)}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {authMode === 'register' ? 'Registrieren & Team beitreten' : 'Anmelden & Team beitreten'}
                </span>
              </button>
            </form>

            <LegalFooter openInNewTab className="mt-2" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl lg:max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-900 text-white">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-600 rounded-xl">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                {currentOrganization ? currentOrganization.name : 'Team-Workspaces & Träger'}
              </h3>
              <p className="text-xs text-slate-400">
                Gemeinsame Notizen, Ansprechpartner & Aufnahmestopps
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-2 gap-2 text-xs font-semibold text-slate-600 overflow-x-auto sm:overflow-visible">
          <button
            onClick={() => { setTab('overview'); setErrorMsg(null); }}
            className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'overview'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Übersicht</span>
          </button>

          {currentOrganization && (
            <button
              onClick={() => { setTab('invite'); setErrorMsg(null); }}
              className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'invite'
                  ? 'border-blue-600 text-blue-600 font-bold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Kolleg*innen einladen</span>
            </button>
          )}

          <button
            onClick={() => { setTab('join'); setErrorMsg(null); }}
            className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'join'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Team beitreten</span>
          </button>

          <button
            onClick={() => { setTab('create'); setErrorMsg(null); }}
            className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'create'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${pendingPilotCode ? 'text-emerald-500' : 'text-amber-500'}`} />
            <span>
              Neues Team{' '}
              {pendingPilotCode ? (
                <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                  60 Tage Pilot
                </span>
              ) : !hasUsedTrial ? (
                <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold border border-amber-200">
                  14 Tage gratis
                </span>
              ) : null}
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: OVERVIEW & TEAM SWITCHER */}
          {tab === 'overview' && (
            <div className="space-y-4">
              {/* Active Organization Switcher */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Aktiver Workspace:
                </label>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setCurrentOrganization(null)}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      currentOrganization === null
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900">👤 Persönlicher Modus</div>
                      <div className="text-[11px] text-slate-500">Nur eigene Lesezeichen, keine geteilten Team-Notizen</div>
                    </div>
                    {currentOrganization === null && <Check className="w-4 h-4 text-blue-600" />}
                  </button>

                  {organizations.map((org) => {
                    const isSelected = currentOrganization?.id === org.id;
                    const isAdmin = org.role === 'admin';
                    return (
                      <button
                        key={org.id}
                        type="button"
                        onClick={() => setCurrentOrganization(org)}
                        className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>{org.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              {org.inviteCode}
                            </span>
                            {org.subscriptionStatus === 'active' && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                Lizenz aktiv
                              </span>
                            )}
                            {org.subscriptionStatus === 'trialing' && (!org.trialEndsAt || new Date(org.trialEndsAt) > new Date()) && (
                              isPilotPhaseOrg(org) ? (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  60-Tage Pilotphase
                                </span>
                              ) : (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                  Testphase
                                </span>
                              )
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Deine Rolle: <span className="font-semibold text-slate-700 capitalize">{isAdmin ? 'Team-Admin' : 'Mitglied'}</span>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-blue-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* If team is selected: Member List */}
              {currentOrganization && (
                <>
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-600" />
                        Team-Mitglieder ({members.length} von {currentOrganization.seatLimit || 10} Plätzen belegt)
                      </span>
                      {members.length >= (currentOrganization.seatLimit || 10) && (
                        <span className="text-[10px] text-amber-700 font-semibold mt-0.5">
                          ⚠️ Kontingent voll belegt
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('invite')}
                      className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>Einladen</span>
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200 max-h-48 overflow-y-auto">
                    {members.map((m) => {
                      const isMe = m.userId === user?.id;
                      const isTeamAdmin = currentOrganization.role === 'admin';
                      return (
                        <div key={m.id} className="py-2 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-semibold text-slate-900">
                              {m.userName} {isMe && '(Du)'}
                            </span>
                            <span className="text-slate-400 block text-[10px]">{m.userEmail}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 text-[10px] rounded-full font-semibold ${
                                m.role === 'admin'
                                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {m.role === 'admin' ? 'Admin' : 'Mitglied'}
                            </span>
                            {isTeamAdmin && !isMe && (
                              <div className="flex items-center gap-1">
                                {m.role !== 'admin' && (
                                  <button
                                    type="button"
                                    disabled={roleLoadingId === m.userId}
                                    onClick={async () => {
                                      if (confirm(`Möchtest du ${m.userName} zum Team-Admin ernennen?`)) {
                                        setRoleLoadingId(m.userId);
                                        setErrorMsg(null);
                                        try {
                                          await updateMemberRole(currentOrganization.id, m.userId, 'admin');
                                          setSuccessMsg(`${m.userName} ist jetzt Team-Admin.`);
                                        } catch (err: any) {
                                          setErrorMsg(err.message || 'Fehler beim Ändern der Rolle.');
                                        } finally {
                                          setRoleLoadingId(null);
                                        }
                                      }
                                    }}
                                    className="p-1 text-slate-400 hover:text-blue-600 rounded transition-colors"
                                    title="Zum Team-Admin ernennen"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!confirm(`Möchtest du ${m.userName || 'dieses Mitglied'} wirklich aus dem Team "${currentOrganization.name}" entfernen?`)) {
                                      return;
                                    }
                                    setErrorMsg(null);
                                    try {
                                      await removeMember(m.id);
                                      setSuccessMsg(`${m.userName || 'Mitglied'} wurde aus dem Team entfernt.`);
                                    } catch (err: any) {
                                      setErrorMsg(err?.message || 'Fehler beim Entfernen des Mitglieds.');
                                    }
                                  }}
                                  className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                                  title="Mitglied entfernen"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Seat optimization helper banner for admins */}
                  {currentOrganization.role === 'admin' && (currentOrganization.seatLimit || 10) > 10 && (currentOrganization.seatLimit || 10) > members.length && (
                    <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-blue-900">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Info className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>
                          <strong>{(currentOrganization.seatLimit || 10) - members.length} ungenutzte bezahlte Plätze.</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={seatLoading}
                        onClick={async () => {
                          const target = Math.max(10, members.length);
                          if (confirm(`Möchtest du die bezahlten Plätze auf ${target} reduzieren? Die Monatsgebühr in Stripe wird sofort herabgestuft.`)) {
                            setSeatLoading(true);
                            setErrorMsg(null);
                            try {
                              await updateSeats(currentOrganization.id, target);
                              setSuccessMsg(`Plätze erfolgreich auf ${target} angepasst.`);
                            } catch (err: any) {
                              setErrorMsg(err.message || 'Fehler beim Anpassen der Plätze.');
                            } finally {
                              setSeatLoading(false);
                            }
                          }
                        }}
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-bold cursor-pointer transition shrink-0"
                      >
                        Auf {Math.max(10, members.length)} Plätze anpassen
                      </button>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    {currentOrganization.role === 'admin' ? (
                      <button
                        type="button"
                        disabled={seatLoading}
                        onClick={async () => {
                          const currentLimit = currentOrganization.seatLimit || 10;
                          const nextLimit = currentLimit + 1;
                          if (confirm(`Möchtest du 1 zusätzlichen Platz für dieses Team freischalten? Die monatlichen Kosten erhöhen sich um 7,90 € (inkl. MwSt.).`)) {
                            setSeatLoading(true);
                            setErrorMsg(null);
                            try {
                              await updateSeats(currentOrganization.id, nextLimit);
                              setSuccessMsg(`Team-Plätze erfolgreich auf ${nextLimit} erhöht.`);
                            } catch (err: any) {
                              setErrorMsg(err.message || 'Fehler beim Anpassen der Plätze.');
                            } finally {
                              setSeatLoading(false);
                            }
                          }
                        }}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                      >
                        {seatLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                        <span>+ Weiteren Platz zubuchen (+7,90 € / Monat inkl. MwSt.)</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Team-Limit: {currentOrganization.seatLimit || 10} Plätze</span>
                    )}

                    <button
                      type="button"
                      onClick={handleLeaveCurrentTeam}
                      className="text-[11px] font-medium text-red-600 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Team verlassen</span>
                    </button>
                  </div>
                </div>

                {/* Team Billing & License Card */}
                {(() => {
                  const isSubActive = currentOrganization.subscriptionStatus === 'active';
                  const isTrialActive = currentOrganization.subscriptionStatus === 'trialing' &&
                    (!currentOrganization.trialEndsAt || new Date(currentOrganization.trialEndsAt) > new Date());
                  const isPilotActive = isTrialActive && isPilotPhaseOrg(currentOrganization);

                  if (currentOrganization.role === 'admin') {
                    return (
                      <div className="border border-slate-200 rounded-xl p-4 bg-slate-900 text-slate-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-emerald-400" />
                            <span className="text-xs font-bold text-white uppercase tracking-wider">
                              Abrechnung & Lizenzstatus
                            </span>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isSubActive || isPilotActive
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : isTrialActive
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}>
                            {isSubActive
                              ? currentOrganization.stripeCustomerId ? '● Team-Lizenz Aktiv' : '● Träger-Lizenz Aktiv'
                              : isPilotActive
                              ? '● 60-Tage Pilotphase'
                              : isTrialActive
                              ? '● 14-Tage Testphase'
                              : '○ Inaktiv'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed">
                          {isSubActive
                            ? currentOrganization.stripeCustomerId
                              ? 'Dein Team nutzt die volle Polaris Team-Lizenz mit unbegrenzten KI-Triagen und geteiltem Wissen.'
                              : 'Dein Team nutzt die volle Polaris Team-Lizenz. Die Abrechnung erfolgt zentral über Trägervertrag / Rechnung.'
                            : isPilotActive
                            ? `Dein Team befindet sich in der kostenlosen 60-Tage-Pilotphase${currentOrganization.trialEndsAt ? ` (aktiv bis ${new Date(currentOrganization.trialEndsAt).toLocaleDateString('de-DE')})` : ''}. Alle Team-Funktionen sind freigeschaltet.`
                            : isTrialActive
                            ? `Dein Team befindet sich in der kostenlosen 14-Tage Testphase${currentOrganization.trialEndsAt ? ` (aktiv bis ${new Date(currentOrganization.trialEndsAt).toLocaleDateString('de-DE')})` : ''}. Alle Team-Funktionen sind freigeschaltet.`
                            : 'Aktiviere die Team-Lizenz für unbegrenzte KI-Triagen und geteiltes Wissen für das gesamte Team.'}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {isSubActive ? (
                            currentOrganization.stripeCustomerId ? (
                              <button
                                type="button"
                                disabled={billingLoading}
                                onClick={async () => {
                                  setBillingLoading(true);
                                  setErrorMsg(null);
                                  try {
                                    await openBillingPortal(currentOrganization.id);
                                  } catch (err: any) {
                                    setErrorMsg(err.message || 'Fehler beim Öffnen des Stripe Portals.');
                                  } finally {
                                    setBillingLoading(false);
                                  }
                                }}
                                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {billingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5 text-blue-400" />}
                                <span>Rechnungen & Zahlungsart (Stripe)</span>
                                <ArrowUpRight className="w-3 h-3 text-slate-400" />
                              </button>
                            ) : (
                              <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-950/60 border border-emerald-700/50 px-3 py-1.5 rounded-lg font-medium">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                <span>Vollversion aktiv (Zentraler Trägervertrag)</span>
                              </div>
                            )
                          ) : isTrialActive ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={billingLoading}
                                onClick={async () => {
                                  setBillingLoading(true);
                                  setErrorMsg(null);
                                  try {
                                    await startStripeCheckout(currentOrganization.id);
                                  } catch (err: any) {
                                    setErrorMsg(err.message || 'Fehler beim Starten des Checkouts.');
                                  } finally {
                                    setBillingLoading(false);
                                  }
                                }}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {billingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
                                <span>Jetzt reguläre Team-Lizenz aktivieren (89 € / Monat)</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={billingLoading}
                              onClick={async () => {
                                setBillingLoading(true);
                                setErrorMsg(null);
                                try {
                                  await startStripeCheckout(currentOrganization.id);
                                } catch (err: any) {
                                  setErrorMsg(err.message || 'Fehler beim Starten des Checkouts.');
                                } finally {
                                  setBillingLoading(false);
                                }
                              }}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {billingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
                              <span>Team-Lizenz aktivieren (89 € / Monat)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  } else {
                    return (
                      <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-slate-500" />
                          <span>Lizenzstatus deines Teams:</span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isSubActive || isPilotActive
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : isTrialActive
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-slate-200 text-slate-600'
                        }`}>
                          {isSubActive
                            ? '● Team-Lizenz Aktiv'
                            : isPilotActive
                            ? '● 60-Tage Pilotphase'
                            : isTrialActive
                            ? '● 14-Tage Testphase'
                            : '○ Inaktiv'}
                        </span>
                      </div>
                    );
                  }
                })()}
              </>
            )}
          </div>
        )}

          {/* TAB 2: INVITE COLLEAGUES */}
          {tab === 'invite' && currentOrganization && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
                <span className="text-xs font-bold text-blue-900 block">
                  Einladungs-Code für {currentOrganization.name}
                </span>
                <p className="text-xs text-blue-800 leading-relaxed">
                  Teile diesen Code oder Link mit Kolleg*innen. Nach der Anmeldung können sie dem Team mit 1 Klick beitreten.
                </p>
              </div>

              {/* 6-char Code Box */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Team-Code (6-stellig):
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 px-4 py-3 bg-slate-100 border border-slate-300 rounded-xl font-mono text-lg font-extrabold tracking-widest text-slate-900 text-center select-all">
                    {currentOrganization.inviteCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCode ? 'Kopiert!' : 'Code'}</span>
                  </button>
                </div>
              </div>

              {/* Direct Join Link */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Direkter 1-Klick Einladungs-Link:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={joinLink}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-600 select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLink ? 'Kopiert!' : 'Link'}</span>
                  </button>
                </div>
              </div>

              {/* 1-Tap WhatsApp / Messenger Share */}
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>In Team-Chat (WhatsApp / Signal) teilen</span>
              </button>

              {/* Direct Email Invite via Brevo */}
              <form onSubmit={handleSendEmailInvite} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 pt-3.5">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold text-slate-900">Per E-Mail einladen</span>
                  <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">Offiziell</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Senden Sie Kolleg*innen eine offizielle Einladung mit Team-Code und direktem Beitritts-Link.
                </p>

                {emailInviteSuccess && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{emailInviteSuccess}</span>
                  </div>
                )}

                {emailInviteError && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{emailInviteError}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <input
                    type="email"
                    required
                    placeholder="E-Mail-Adresse der Kollegin / des Kollegen"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    placeholder="Name der Fachkraft (optional)"
                    value={inviteRecipientName}
                    onChange={(e) => setInviteRecipientName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendingEmailInvite || !inviteEmail.trim()}
                  className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                >
                  {sendingEmailInvite ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                  <span>{sendingEmailInvite ? 'Wird versendet...' : 'Offizielle Einladung senden'}</span>
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: JOIN TEAM BY CODE */}
          {tab === 'join' && (
            <form onSubmit={handleJoinTeam} className="space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 leading-relaxed">
                Hast du einen 6-stelligen Team-Code von Kolleg*innen erhalten (z.B. <code className="font-bold text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-300">CAR72K</code>)? Gib ihn hier ein, um dem Workspace beizutreten.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Team-Code:
                </label>
                <input
                  type="text"
                  required
                  placeholder="z.B. GANG72"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-bold tracking-widest text-slate-900 uppercase focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <LegalConsentCheckbox
                id="team-join-legal-consent"
                checked={joinAcceptedLegal}
                onChange={setJoinAcceptedLegal}
              />

              <button
                type="submit"
                disabled={submitting || !joinCodeInput.trim() || !joinAcceptedLegal}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs shadow-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{submitting ? 'Beitreten...' : 'Team jetzt beitreten'}</span>
              </button>
            </form>
          )}

          {/* TAB 4: CREATE NEW TEAM */}
          {tab === 'create' && (
            <form onSubmit={handleCreateTeam} className="space-y-4">
              {pendingPilotCode ? (
                <div className="p-4 bg-gradient-to-br from-emerald-50 via-teal-50/70 to-blue-50/50 border border-emerald-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-emerald-600 text-white shadow-xs">
                        <Sparkles className="w-4 h-4 text-amber-200" />
                      </div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-950">
                        60-Tage-Pilotphase (Pilot-Code aktiv)
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                      Code: {pendingPilotCode}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    Erstelle jetzt einen gemeinsamen Workspace für dein Team (z. B. Streetwork-Team, Jugendwohngruppe oder Beratungsstelle). Alle Team-Funktionen werden direkt für <strong>60 Tage</strong> freigeschaltet.
                  </p>

                  <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 pt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Keine Zahlungsdaten nötig • Automatische Aktivierung mit deinem Pilot-Code</span>
                  </div>
                </div>
              ) : !hasUsedTrial ? (
                <div className="p-4 bg-gradient-to-br from-indigo-50/90 via-blue-50/60 to-amber-50/50 border border-indigo-200/80 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-indigo-600 text-white shadow-xs">
                        <Sparkles className="w-4 h-4 text-amber-300" />
                      </div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-950">
                        14 Tage kostenlos testen • Bis zu 10 Fachkräfte
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Endet automatisch • Kein Abo
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    Erstelle einen gemeinsamen Workspace für dein Team (z. B. Streetwork-Team, Jugendwohngruppe oder Beratungsstelle). Alle Team-Funktionen sind für 14 Tage sofort freigeschaltet:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                    <div className="p-2.5 rounded-xl bg-white/90 border border-slate-200/80 space-y-1 shadow-xs">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <span className="text-sm">📋</span>
                        <span>Schwarzes Brett</span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Verlustfreie Schichtübergaben & dringende Kältehilfe-Warnungen live im Team.
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white/90 border border-slate-200/80 space-y-1 shadow-xs">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <span className="text-sm">💡</span>
                        <span>Geteiltes Wissen</span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Klingelcodes, Ansprechpartner & Aufnahmetipps direkt an Berliner Einrichtungen.
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white/90 border border-slate-200/80 space-y-1 shadow-xs">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <span className="text-sm">⚡</span>
                        <span>Unbegrenzte Triage</span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Kein 3er-Monatslimit mehr – freie KI-Paragraphenberatung für alle 10 Kolleg*innen.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 pt-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Keine Zahlungsdaten nötig • Automatische Beendigung • DSGVO-konform nach § 35 SGB I</span>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-amber-700" />
                    <span>Weiteres Team erstellen</span>
                  </div>
                  <p className="leading-relaxed">
                    Dein Account hat die 14-tägige Testphase bereits für ein früheres Team genutzt. Dieses neue Team startet im Inaktiv-Modus und kann separat über eine Träger-Lizenz (89 € / Monat) oder einen Pilotcode aktiviert werden.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Name der Einrichtung oder des Teams:
                </label>
                <input
                  type="text"
                  required
                  placeholder="z.B. Streetwork Zoo, Jugendwohngruppe Neukölln, Caritas Mitte"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none placeholder:text-slate-400"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !newTeamName.trim()}
                className="w-full py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-500 text-white font-bold rounded-xl text-xs shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer hover:shadow-lg"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Erstelle Team-Workspace...</span>
                  </>
                ) : pendingPilotCode ? (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>60-Tage-Pilot-Team erstellen</span>
                  </>
                ) : !hasUsedTrial ? (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>Kostenlos testen & Team erstellen (14 Tage gratis) 🚀</span>
                  </>
                ) : (
                  <>
                    <Building2 className="w-4 h-4 text-amber-400" />
                    <span>Team-Workspace erstellen</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 pt-0.5">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Datenschutz by Design • Keine Klientendaten</span>
                </span>
                <span>KI-Verarbeitung in der EU (Mistral AI)</span>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
