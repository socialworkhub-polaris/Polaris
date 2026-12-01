import React from 'react';
import type { Metadata } from 'next';
import { LegalPageShell } from '@/components/LegalPageShell';

export const metadata: Metadata = {
  title: 'Nutzungsbedingungen | Polaris - SocialWorkHub',
  description: 'Nutzungsbedingungen für die kostenlose Pilotphase von Polaris.',
};

export default function NutzungsbedingungenPage() {
  return (
    <LegalPageShell
      activePage="nutzungsbedingungen"
      badgeText="Pilotphase-Bedingungen"
      title="Nutzungsbedingungen für die kostenlose Pilotphase von „Polaris“"
      subtitle="Stand: 1. Dezember 2026"
    >
      <article className="space-y-6 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            1. Geltungsbereich und Anbieter
          </h2>
          <p>
            1.1 Diese Nutzungsbedingungen regeln die Nutzung der webbasierten Softwareanwendung „Polaris“ (Polaris by socialworkhub) durch teilnehmende Einrichtungen, Träger und Fachkräfte im Rahmen der unentgeltlichen Pilotphase.
          </p>
          <p>
            1.2 Anbieter von Polaris ist Max Breith (Einzelunternehmen, nachfolgend „Anbieter“), erreichbar über die im Impressum angegebenen Kontaktdaten.
          </p>
          <p>
            1.3 Das Angebot richtet sich ausschließlich an Unternehmer im Sinne des § 14 BGB, freie Träger der Wohlfahrtspflege und sozialen Arbeit, juristische Personen des öffentlichen Rechts sowie öffentlich-rechtliche Sondervermögen (nachfolgend „Nutzer“). Eine Nutzung durch Verbraucher (§ 13 BGB) ist ausgeschlossen.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            2. Gegenstand der Pilotphase und Verfügbarkeit
          </h2>
          <p>
            2.1 Polaris ist ein digitales Recherche-, Triage- und Verweistool, das Fachkräfte der sozialen Arbeit dabei unterstützt, auf Basis anonymisierter Fallkonstellationen passende Anlaufstellen, Ämter und Beratungsangebote zu identifizieren und strukturierte Orientierungspläne („Klientenzettel“) zu erstellen.
          </p>
          <p>
            2.2 Während der Pilotphase stellt der Anbieter den Zugang zu Polaris unentgeltlich über individuelle Einladungs- bzw. Team-Zugänge zu Test- und Evaluationszwecken zur Verfügung.
          </p>
          <p>
            2.3 Ein Anspruch auf eine bestimmte Verfügbarkeit, unterbrechungsfreien Betrieb oder einen bestimmten Funktionsumfang besteht während der Pilotphase nicht. Der Anbieter ist berechtigt, Funktionen anzupassen, den Testbetrieb vorübergehend einzuschränken oder die Pilotphase jederzeit zu beenden.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            3. Pflicht zur Anonymisierung (Keine Klarnamen oder Sozialdaten)
          </h2>
          <p>
            3.1 Polaris ist ausschließlich für die Verarbeitung anonymisierter Fallkonstellationen konzipiert.
          </p>
          <p>
            3.2 Der Nutzer verpflichtet sich ausdrücklich, keine Klarnamen, Adressen, Geburtsdaten, Aktenzeichen oder sonstige personenbezogene Daten (§ 4 Nr. 1 DSGVO, Sozialdaten gem. § 67 SGB X sowie besondere Kategorien personenbezogener Daten gem. Art. 9 DSGVO) von Klientinnen und Klienten in die Eingabefelder von Polaris einzugeben.
          </p>
          <p>
            3.3 Der Nutzer stellt sicher, dass alle eingebundenen Mitarbeitenden seines Teams vor der ersten Nutzung auf dieses Verbot hingewiesen werden.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            4. Unverbindlichkeit der KI-Ausgaben und fachliche Verantwortung
          </h2>
          <p>
            4.1 Polaris nutzt zur Auswertung von Eingaben und zur Erstellung von Verweisvorschlägen automatisierte Sprachmodelle (Mistral AI) sowie eine strukturierte Einrichtungsdatenbank.
          </p>
          <p>
            4.2 Alle durch Polaris generierten Stufenpläne, Zuständigkeitsangaben, Adressen, Kontaktdaten und Dokumenten-Checklisten stellen unverbindliche Informations- und Orientierungshilfen dar. Trotz sorgfältiger Pflege können Angaben unvollständig, veraltet oder im Einzelfall fehlerhaft sein.
          </p>
          <p>
            4.3 Polaris ersetzt nicht die eigenverantwortliche fachliche, rechtliche und einzelfallbezogene Prüfung durch die jeweilige Fachkraft. Die Entscheidung über Verweise, Empfehlungen und die Weitergabe von Klientenzetteln liegt allein beim Nutzer.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            5. Zugangsdaten, Nutzungsrechte und Feedback
          </h2>
          <p>
            5.1 Alle Rechte an der Software Polaris, den zugrunde liegenden Datenbanken, Designs und Strukturen verbleiben beim Anbieter. Der Nutzer erhält für die Dauer der Pilotphase ein einfaches, nicht übertragbares Recht zur internen Nutzung innerhalb der eigenen Einrichtung.
          </p>
          <p>
            5.2 Einladungs-Links und Zugangsdaten sind vertraulich zu behandeln und dürfen nicht an unbefugte Dritte außerhalb der teilnehmenden Einrichtung weitergegeben werden.
          </p>
          <p>
            5.3 Rückmeldungen, Verbesserungsvorschläge und Fehlerberichte, die der Nutzer im Rahmen der Pilotphase übermittelt, darf der Anbieter unentgeltlich und zeitlich unbegrenzt zur Weiterentwicklung von Polaris verwenden.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            6. Haftung
          </h2>
          <p>
            6.1 Da die Bereitstellung von Polaris während der Pilotphase unentgeltlich erfolgt, haftet der Anbieter – gleich aus welchem Rechtsgrund – nur für Schäden, die auf Vorsatz oder grober Fahrlässigkeit beruhen.
          </p>
          <p>
            6.2 Die vorstehende Haftungsbeschränkung gilt nicht für Schäden aus der Verletzung des Lebens, des Körpers oder der Gesundheit sowie bei zwingender gesetzlicher Haftung (insbesondere nach dem Produkthaftungsgesetz).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            7. Schlussbestimmungen
          </h2>
          <p>
            7.1 Es gilt das Recht der Bundesrepublik Deutschland.
          </p>
          <p>
            7.2 Sofern der Nutzer Kaufmann, juristische Person des öffentlichen Rechts oder öffentlich-rechtliches Sondervermögen ist, ist ausschließlicher Gerichtsstand für alle Streitigkeiten aus diesem Nutzungsverhältnis der Geschäftssitz des Anbieters.
          </p>
        </section>
      </article>
    </LegalPageShell>
  );
}
