import React from 'react';
import type { Metadata } from 'next';
import { LegalPageShell } from '@/components/LegalPageShell';
import { readPublicLegalHtml } from '@/lib/legalHtml';

export const metadata: Metadata = {
  title: 'Impressum | Polaris - SocialWorkHub',
  description: 'Rechtliche Anbieterkennzeichnung gemäß § 5 Digitale-Dienste-Gesetz (DDG).',
};

export default function ImpressumPage() {
  const htmlContent = readPublicLegalHtml('Impressum.html');

  return (
    <LegalPageShell
      activePage="impressum"
      badgeText="Rechtliche Anbieterkennzeichnung"
      title="Impressum"
      subtitle="Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)"
    >
      <article
        className="legal-html-content"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    </LegalPageShell>
  );
}
