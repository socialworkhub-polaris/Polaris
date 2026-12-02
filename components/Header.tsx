'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, ClipboardList, Landmark, KeyRound } from 'lucide-react';
import UserMenu from '@/components/UserMenu';
import TeamSelectorDropdown from '@/components/TeamSelectorDropdown';
import { TeamModal } from '@/components/TeamModal';
import { LegalModal } from '@/components/LegalModal';
import LicenseModal from '@/components/LicenseModal';
import FeedbackModal from '@/components/FeedbackModal';
import { NewsletterModal } from '@/components/NewsletterModal';
import TeamFeatureShowcaseModal from '@/components/TeamFeatureShowcaseModal';
import { useLanguage } from '@/lib/LanguageContext';
import { useTeam } from '@/lib/TeamContext';
import { useAuth } from '@/lib/AuthContext';

interface HeaderProps {
  onResetFilters?: () => void;
  hasActiveFilters?: boolean;
  onOpenTriage?: () => void;
  onOpenTeamHub?: () => void;
  onOpenJurisdiction?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onResetFilters,
  hasActiveFilters,
  onOpenTriage,
  onOpenTeamHub,
  onOpenJurisdiction,
}) => {
  const [isLegalOpen, setIsLegalOpen] = useState(false);
  const [legalDefaultTab, setLegalDefaultTab] = useState<'dsgvo' | 'disclaimer' | 'impressum'>('dsgvo');
  const [isLicenseOpen, setIsLicenseOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isNewsletterOpen, setIsNewsletterOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [teamModalTab, setTeamModalTab] = useState<'overview' | 'invite' | 'create' | 'join'>('overview');
  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const { lang, setLang, t } = useLanguage();
  const { currentOrganization, announcements } = useTeam();
  const { user } = useAuth();
  const hasUrgentOrPinned = (announcements || []).some((a) => a?.isPinned || a?.priority === 'urgent');
  const headerRef = useRef<HTMLElement>(null);

  const isTeamActive = !!currentOrganization && (
    currentOrganization.subscriptionStatus === 'active' ||
    (currentOrganization.subscriptionStatus === 'trialing' &&
      (!currentOrganization.trialEndsAt || new Date(currentOrganization.trialEndsAt) > new Date()))
  );

  const closeAllModals = () => {
    setIsLegalOpen(false);
    setIsLicenseOpen(false);
    setIsFeedbackOpen(false);
    setIsNewsletterOpen(false);
    setIsTeamModalOpen(false);
    setIsShowcaseOpen(false);
  };

  const isAnyModalOpen =
    isLegalOpen ||
    isLicenseOpen ||
    isFeedbackOpen ||
    isNewsletterOpen ||
    isTeamModalOpen ||
    isShowcaseOpen;

  useEffect(() => {
    const handleOpenShowcase = () => {
      closeAllModals();
      setIsShowcaseOpen(true);
    };
    const handleOpenLicense = () => {
      closeAllModals();
      setIsLicenseOpen(true);
    };
    const handleOpenTeam = (e?: Event) => {
      const customEvent = e as CustomEvent<{ tab?: 'overview' | 'invite' | 'create' | 'join' }>;
      closeAllModals();
      setTeamModalTab(customEvent?.detail?.tab || 'overview');
      setIsTeamModalOpen(true);
    };
    const handleOpenNewsletter = () => {
      closeAllModals();
      setIsNewsletterOpen(true);
    };
    const handleOpenLegal = (e?: Event) => {
      const customEvent = e as CustomEvent<{ tab?: 'dsgvo' | 'disclaimer' | 'impressum' }>;
      const tab = customEvent?.detail?.tab || 'dsgvo';
      closeAllModals();
      setLegalDefaultTab(tab);
      setIsLegalOpen(true);
    };
    const handleOpenFeedback = () => {
      closeAllModals();
      setIsFeedbackOpen(true);
    };

    const updateOnlineStatus = () => {
      setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    };
    updateOnlineStatus();
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    window.addEventListener('polaris:open-team-showcase', handleOpenShowcase);
    window.addEventListener('polaris:open-license', handleOpenLicense);
    window.addEventListener('polaris:open-team', handleOpenTeam);
    window.addEventListener('polaris:open-newsletter', handleOpenNewsletter);
    window.addEventListener('polaris:open-legal', handleOpenLegal);
    window.addEventListener('polaris:open-feedback', handleOpenFeedback);
    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      window.removeEventListener('polaris:open-team-showcase', handleOpenShowcase);
      window.removeEventListener('polaris:open-license', handleOpenLicense);
      window.removeEventListener('polaris:open-team', handleOpenTeam);
      window.removeEventListener('polaris:open-newsletter', handleOpenNewsletter);
      window.removeEventListener('polaris:open-legal', handleOpenLegal);
      window.removeEventListener('polaris:open-feedback', handleOpenFeedback);
    };
  }, []);

  useEffect(() => {
    if (!headerRef.current) return;
    const updateHeight = () => {
      if (headerRef.current) {
        document.documentElement.style.setProperty(
          '--header-height',
          `${headerRef.current.offsetHeight}px`
        );
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(headerRef.current);
    window.addEventListener('resize', updateHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateHeight);
    };
  }, []);

  const handleLogoClick = () => {
    onResetFilters?.();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <header ref={headerRef} className={`bg-slate-900 text-white border-b border-slate-800 sticky top-0 ${isAnyModalOpen ? 'z-50' : 'z-30'} shadow-sm`}>
      {isOffline && (
        <div className="w-full bg-amber-400 text-slate-950 px-3 py-1 text-center text-xs font-bold flex items-center justify-center gap-2 border-b border-amber-500 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-slate-950 animate-pulse" />
          <span>Offline-Streetwork aktiv: Lokaler Datenpuffer & Offline-Triage einsatzbereit.</span>
        </div>
      )}
      <div className="w-full px-3 sm:px-6 lg:px-8 py-2.5">
        <div className="flex items-center justify-between gap-2 sm:gap-4 flex-nowrap">

          {/* Linker Bereich: Klickbares Polaris-Signet & die zwei primären Arbeits-Tools */}
          <div className="flex items-center gap-2 sm:gap-4 md:gap-5 min-w-0">

            {/* Logo & Wortmarke (klickbar: Filter-Reset & Smooth Scroll Top) */}
            <button
              type="button"
              onClick={handleLogoClick}
              className="flex items-center gap-2 sm:gap-3 shrink-0 text-left group cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              title={hasActiveFilters ? 'Filter zurücksetzen & nach oben' : 'Nach oben scrollen'}
              aria-label="Polaris – Filter zurücksetzen und nach oben scrollen"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] ring-1 ring-slate-700/90 group-hover:ring-slate-500 transition-all shadow-sm overflow-hidden shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icon.svg"
                  alt="Polaris Logo"
                  width={36}
                  height={36}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="text-sm sm:text-lg font-extrabold tracking-wider text-white leading-none">
                  POLARIS
                </span>
                <span className="hidden sm:inline text-[11px] font-medium text-slate-400 tracking-tight whitespace-nowrap">
                  by socialworkhub
                </span>
              </div>
            </button>

            {/* Primäre Arbeits-Tools */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs shrink-0">
              {/* 1. Smart Triage Button */}
              {onOpenTriage && (
                <button
                  type="button"
                  onClick={onOpenTriage}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg shadow-sm transition-all hover:shadow cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-200 shrink-0" />
                  <span className="hidden sm:inline">{t.smartTriage}</span>
                  <span className="sm:hidden">Triage</span>
                </button>
              )}

              {/* 2. Ämter-Finder (JurisdictionFinderModal) */}
              {onOpenJurisdiction && (
                <button
                  type="button"
                  onClick={onOpenJurisdiction}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-amber-200 hover:text-white bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 hover:border-amber-400/70 rounded-lg transition-all cursor-pointer text-xs font-semibold shrink-0 shadow-xs"
                  title="Zuständige Pflichtbehörden (Jobcenter, RSD, Soziale Wohnhilfe, SpDi) nach Berliner LOR ermitteln"
                >
                  <Landmark className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="hidden sm:inline">Ämter-Finder</span>
                  <span className="sm:hidden">Ämter</span>
                </button>
              )}
            </div>

          </div>

          {/* Rechter Bereich: Team-Dropdown, Schwarzes Brett, Account/Profil & Abmelden, Language Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs shrink-0 ml-auto">
            {/* 1. Team Selector Dropdown (Links von Schwarzem Brett) */}
            {user && (
              <TeamSelectorDropdown onOpenTeamModal={() => {
                closeAllModals();
                setIsTeamModalOpen(true);
              }} />
            )}

            {/* 2. Schwarzes Brett & Dienstübergabe Button (gruppiert bei Team & Profil) */}
            {isTeamActive && onOpenTeamHub ? (
              <button
                type="button"
                onClick={onOpenTeamHub}
                className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-sm transition-all hover:shadow cursor-pointer shrink-0"
                title={`Schwarzes Brett & Dienstübergabe (${currentOrganization?.name || 'Team'})`}
              >
                <ClipboardList className="w-3.5 h-3.5 text-indigo-200" />
                <span className="hidden sm:inline">Schwarzes Brett</span>
                {hasUrgentOrPinned && (
                  <span className="w-2 h-2 rounded-full bg-rose-400 ring-2 ring-indigo-900 animate-pulse" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  closeAllModals();
                  setTeamModalTab('create');
                  setIsTeamModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 bg-indigo-950/40 hover:bg-indigo-900/60 text-indigo-200 hover:text-white border border-indigo-700/60 rounded-lg transition-colors cursor-pointer text-xs font-medium shrink-0"
                title="Schwarzes Brett & Dienstübergabe (Team erstellen oder beitreten)"
              >
                <ClipboardList className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline">Schwarzes Brett</span>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1 py-0.2 rounded border border-indigo-500/30 font-bold hidden md:inline">
                  Team
                </span>
              </button>
            )}

            {/* 2b. Pilot-Code einlösen (nur ausgeloggt, links neben Anmelden) */}
            {!user && (
              <button
                type="button"
                onClick={() => {
                  closeAllModals();
                  setIsLicenseOpen(true);
                }}
                aria-label="Pilot-Code einlösen"
                title="60-Tage-Pilot-Code einlösen"
                className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 hover:text-white border border-amber-500/40 hover:border-amber-400/70 rounded-lg transition-colors cursor-pointer text-xs font-semibold shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Pilot-Code einlösen</span>
              </button>
            )}

            {/* 3. Benutzer-Profil (Account) & Beta-Menüpunkte */}
            <UserMenu
              onOpenLicense={() => {
                closeAllModals();
                setIsLicenseOpen(true);
              }}
              onOpenNewsletter={() => {
                closeAllModals();
                setIsNewsletterOpen(true);
              }}
              onOpenFeedback={() => {
                closeAllModals();
                setIsFeedbackOpen(true);
              }}
            />

            {/* 4. Language Switcher (DE | EN) - Ganz rechts */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-800/90 border border-slate-700/80 text-[11px] font-bold shrink-0">
              <button
                type="button"
                onClick={() => setLang('de')}
                className={`px-1.5 sm:px-2 py-0.5 rounded transition cursor-pointer ${lang === 'de' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'}`}
                title="Auf Deutsch umschalten"
              >
                DE
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-1.5 sm:px-2 py-0.5 rounded transition cursor-pointer ${lang === 'en' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'}`}
                title="Switch to English"
              >
                EN
              </button>
            </div>
          </div>

        </div>
      </div>

      <LegalModal
        isOpen={isLegalOpen}
        onClose={() => setIsLegalOpen(false)}
        defaultTab={legalDefaultTab}
      />

      <LicenseModal
        isOpen={isLicenseOpen}
        onClose={() => setIsLicenseOpen(false)}
        onOpenTeamModal={() => setIsTeamModalOpen(true)}
      />

      <TeamFeatureShowcaseModal
        isOpen={isShowcaseOpen}
        onClose={() => setIsShowcaseOpen(false)}
        onOpenLicenseModal={() => setIsLicenseOpen(true)}
        onOpenTeamModal={() => setIsTeamModalOpen(true)}
      />

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />

      <NewsletterModal
        isOpen={isNewsletterOpen}
        onClose={() => setIsNewsletterOpen(false)}
      />

      <TeamModal
        isOpen={isTeamModalOpen}
        onClose={() => setIsTeamModalOpen(false)}
        initialTab={teamModalTab}
      />
    </header>
  );
};
