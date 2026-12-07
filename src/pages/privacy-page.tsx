import { Link } from 'react-router'

export function PrivacyPage() {
  return (
    <article className="max-w-prose space-y-6">
      <h1 className="text-3xl leading-tight font-bold tracking-tight">Datenschutzhinweise</h1>

      <p className="rounded-lg border border-marker bg-marker-soft p-4 text-marker-ink">
        Diese Anwendung ist eine technische Demo ohne echten Bewerbungsprozess. Bitte geben Sie keine
        echten personenbezogenen Daten ein. Die folgenden Punkte zeigen, wie die Anwendung mit Daten
        umgeht.
      </p>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">Welche Daten erfasst werden</h2>
        <p>
          Nur die Angaben aus dem Kurzformular: Name, Telefonnummer, E-Mail-Adresse, Berufsgruppe,
          Berufserfahrung, Pflegeexamen, Arbeitszeit, Führerschein, frühester Starttermin und Ihre
          freiwillige Nachricht. Es gibt keinen Lebenslauf-Upload, kein Tracking und keine Cookies zu
          Werbezwecken.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">Wofür die Daten verwendet werden</h2>
        <p>
          Die Einrichtung, bei der Sie sich bewerben, sieht Ihre Angaben und kann Sie kontaktieren.
          Grundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), die mit Datum und Uhrzeit
          gespeichert wird. Jede Einrichtung sieht ausschließlich ihre eigenen Bewerbungen.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">Automatische Vorbewertung</h2>
        <p>
          Eine KI ordnet Bewerbungen nach fachlichen Kriterien der Stelle vor. Ausgewertet werden
          Berufsgruppe, Berufserfahrung, Examen, Arbeitszeit, Führerschein, Starttermin und Ihre
          freiwillige Nachricht. Name, Telefonnummer und E-Mail-Adresse werden nicht an die KI
          übermittelt. Merkmale wie Alter, Geschlecht, Herkunft oder Religion fließen nicht in die
          Bewertung ein (AGG). Die Bewertung ist eine Empfehlung: Über Einladung oder Absage entscheidet
          immer ein Mensch (Art. 22 DSGVO).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">Speicherdauer und Löschung</h2>
        <p>
          Bewerbungen werden nach sechs Monaten automatisch gelöscht, einschließlich des
          Kontaktprotokolls. Die Einrichtung kann eine Bewerbung jederzeit vorher vollständig löschen.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">Schutz vor Missbrauch</h2>
        <p>
          Zum Schutz des Formulars wird Ihre IP-Adresse kurzzeitig als nicht umkehrbarer Prüfwert
          verarbeitet und nach spätestens zwei Tagen gelöscht. Die IP-Adresse selbst wird nicht
          gespeichert.
        </p>
      </section>

      <p>
        <Link to="/" className="rounded-sm font-medium text-primary underline-offset-4 hover:underline">
          Zurück zu den Stellen
        </Link>
      </p>
    </article>
  )
}
