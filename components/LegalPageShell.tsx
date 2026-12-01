import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText, Lock, Scale } from 'lucide-react';

interface LegalPageShellProps {
  activePage: 'impressum' | 'datenschutz' | 'nutzungsbedingungen';
  badgeText: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  activePage,
  badgeText,
  title,
  subtitle,
  children,
}: LegalPageShellProps) {
  const BadgeIcon =
    activePage === 'datenschutz'
      ? Lock
      : activePage === 'nutzungsbedingungen'
      ? Scale
      : FileText;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900 text-white sticky top-0 z-20 shadow-sm print:hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800/80 hover:bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-blue-400" />
            <span>Zurück zur App</span>
          </Link>

          <nav aria-label="Rechtliche Navigation" className="flex items-center gap-2 sm:gap-3 text-xs">
            <Link
              href="/impressum"
              aria-current={activePage === 'impressum' ? 'page' : undefined}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                activePage === 'impressum'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Impressum
            </Link>
            <Link
              href="/datenschutz"
              aria-current={activePage === 'datenschutz' ? 'page' : undefined}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                activePage === 'datenschutz'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Datenschutz
            </Link>
            <Link
              href="/nutzungsbedingungen"
              aria-current={activePage === 'nutzungsbedingungen' ? 'page' : undefined}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                activePage === 'nutzungsbedingungen'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Nutzungsbedingungen
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="border-b border-slate-200 pb-5">
          <div className="flex items-center gap-2 text-blue-600 font-semibold text-xs tracking-wider uppercase mb-1.5">
            <BadgeIcon className="w-3.5 h-3.5" />
            <span>{badgeText}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 sm:p-8 text-slate-800">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-6 text-xs text-slate-500 print:hidden">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} Polaris by socialworkhub</span>
          <div className="flex items-center gap-4">
            <Link href="/impressum" className="hover:text-slate-900 transition-colors">
              Impressum
            </Link>
            <Link href="/datenschutz" className="hover:text-slate-900 transition-colors">
              Datenschutz
            </Link>
            <Link href="/nutzungsbedingungen" className="hover:text-slate-900 transition-colors">
              Nutzungsbedingungen
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
