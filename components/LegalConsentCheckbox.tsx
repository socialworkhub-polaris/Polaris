import React from 'react';
import Link from 'next/link';

interface LegalConsentCheckboxProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

export function LegalConsentCheckbox({
  id,
  checked,
  onChange,
  className = '',
}: LegalConsentCheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={`flex items-start gap-2.5 cursor-pointer select-none text-slate-700 ${className}`}
    >
      <input
        id={id}
        name="legalConsent"
        type="checkbox"
        required
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
      />
      <span className="text-[11px] leading-snug text-slate-700">
        Ich akzeptiere die{' '}
        <Link
          href="/nutzungsbedingungen"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-blue-600 hover:text-blue-700 underline"
        >
          Pilot-Nutzungsbedingungen
        </Link>{' '}
        und habe die{' '}
        <Link
          href="/datenschutz"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-blue-600 hover:text-blue-700 underline"
        >
          Datenschutzerklärung
        </Link>{' '}
        zur Kenntnis genommen. Mir ist bekannt, dass keine Klarnamen oder personenbezogenen Klientendaten eingegeben werden dürfen.
      </span>
    </label>
  );
}
