import React from 'react';
import Link from 'next/link';

interface LegalFooterProps {
  variant?: 'light' | 'dark';
  openInNewTab?: boolean;
  className?: string;
}

export function LegalFooter({
  variant = 'light',
  openInNewTab = false,
  className = '',
}: LegalFooterProps) {
  const targetProps = openInNewTab
    ? { target: '_blank', rel: 'noopener noreferrer' }
    : {};

  const containerStyle =
    variant === 'dark'
      ? 'text-slate-400 border-slate-800'
      : 'text-slate-500 border-slate-200';

  const linkStyle =
    variant === 'dark'
      ? 'hover:text-slate-200 transition-colors'
      : 'hover:text-slate-900 transition-colors';

  return (
    <footer
      className={`print:hidden border-t pt-3 pb-2 text-[11px] flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-1.5 ${containerStyle} ${className}`}
    >
      <span className="font-medium">Polaris by socialworkhub</span>
      <nav aria-label="Rechtliches" className="flex items-center gap-3">
        <Link href="/impressum" {...targetProps} className={linkStyle}>
          Impressum
        </Link>
        <span aria-hidden="true" className="opacity-40">·</span>
        <Link href="/datenschutz" {...targetProps} className={linkStyle}>
          Datenschutz
        </Link>
        <span aria-hidden="true" className="opacity-40">·</span>
        <Link href="/nutzungsbedingungen" {...targetProps} className={linkStyle}>
          Nutzungsbedingungen
        </Link>
      </nav>
    </footer>
  );
}
