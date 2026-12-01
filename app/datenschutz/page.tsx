import React from 'react';
import type { Metadata } from 'next';
import { LegalPageShell } from '@/components/LegalPageShell';
import { readPublicLegalHtml } from '@/lib/legalHtml';

export const metadata: Metadata = {
  title: 'Datenschutzerklärung | Polaris - SocialWorkHub',
  description: 'Datenschutzerklärung von Polaris by socialworkhub gemäß DSGVO.',
};

export default function DatenschutzPage() {
  const htmlContent = readPublicLegalHtml('Homepage-Datenschutz.html');

  return (
    <LegalPageShell
      activePage="datenschutz"
      badgeText="Datenschutz & Privatsphäre"
      title="Datenschutzerklärung"
      subtitle="Informationen zum Umgang mit personenbezogenen Daten gemäß DSGVO"
    >
      <article
        className="legal-html-content"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    </LegalPageShell>
  );
}
