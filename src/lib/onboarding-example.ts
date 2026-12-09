/**
 * The invented example the page "Onboarding" starts with: a filled-in
 * questionnaire and the transcript of an onboarding call. The facility and
 * the people do not exist.
 *
 * The example carries four cases on purpose:
 * - a contradiction: 3.600 € in the questionnaire, 3.800 € in the call
 * - a gap: nobody says anything about the shift model
 * - a benefit that appears only in the call (Fahrrad-Leasing)
 * - a remark made in confidence ("Unter uns: …")
 */
export const EXAMPLE_FRAGEBOGEN = `Fragebogen zur neuen Kampagne

1. Einrichtung
Name der Einrichtung: Haus Kranichwiese
Art der Einrichtung: Pflegeheim
PLZ und Ort: 23843 Bad Oldesloe

2. Stelle
Welche Stelle soll besetzt werden? Pflegefachkraft (m/w/d)
Arbeitszeit: Vollzeit oder Teilzeit ab 25 Stunden pro Woche
Schichtmodell:
Start: ab sofort

3. Wen suchen Sie?
Das muss die Person mitbringen: abgeschlossene Ausbildung als Pflegefachkraft
Das wäre schön: Berufserfahrung in der Altenpflege

4. Gehalt
Gehalt brutto im Monat (Vollzeit): 3.600 € bis 4.200 €
Zuschläge und Extras: Jahressonderzahlung im November

5. Das bieten wir
Benefits: 30 Tage Urlaub, betriebliche Altersvorsorge, bezahlte Fortbildungen

6. Ansprache
Anrede der Bewerber: du
So sollen die Texte klingen: herzlich, ehrlich, bodenständig`

export const EXAMPLE_TRANSKRIPT = `Transkript des Onboarding-Gesprächs vom 3. Dezember 2026
Teilnehmer: Maren Petersen (Pflegedienstleitung), Jonas Weber (Kundenbetreuer)

Jonas Weber: Danke für den Fragebogen, Frau Petersen. Ich habe nur noch ein paar Fragen dazu.
Maren Petersen: Gern, fragen Sie einfach.
Jonas Weber: Mit welchem Gehalt startet man bei Ihnen?
Maren Petersen: Bei uns startet man mit 3.800 Euro brutto im Monat.
Jonas Weber: Gibt es Vorteile, die im Fragebogen noch fehlen?
Maren Petersen: Ja, das Fahrrad-Leasing. Das gibt es bei uns seit dem Sommer und es wird gut angenommen.
Jonas Weber: Wen wünschen Sie sich für das Team?
Maren Petersen: Schön wäre Erfahrung mit Menschen mit Demenz. Das ist aber kein Muss.
Jonas Weber: Warum suchen Sie gerade jetzt?
Maren Petersen: Unter uns: In diesem Jahr haben drei Fachkräfte gekündigt. Das soll bitte nirgends stehen.
Jonas Weber: Das bleibt unter uns. Wir melden uns, sobald die ersten Texte fertig sind.
Maren Petersen: Wunderbar, vielen Dank.`
