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
 *
 * The call reads like a real one: small talk, an interruption, a gap in the
 * transcription, and the starting salary is first guessed (3.700), taken back
 * and only given near the end.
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
Videocall, automatisch transkribiert
Teilnehmer: Maren Petersen (Pflegedienstleitung), Jonas Weber (Kundenbetreuer)

Jonas Weber: Hallo Frau Petersen, hören Sie mich?
Maren Petersen: Jetzt ja. Entschuldigung, mein Mikro war noch aus.
Jonas Weber: Kein Problem, das passiert mir auch ständig. Wie geht's Ihnen, viel los gerade?
Maren Petersen: Ach, wie jedes Jahr im Dezember. Die Weihnachtsfeier für die Bewohner steht an und alle Angehörigen wollen gleichzeitig zu Besuch kommen. Aber die halbe Stunde habe ich mir freigehalten.
Jonas Weber: Super, dann legen wir los. Erst mal danke für den Fragebogen, der war schon sehr vollständig. Ich gehe ihn einmal mit Ihnen durch und frage da nach, wo ich noch was brauche. Okay?
Maren Petersen: Ja, gern.
Jonas Weber: Erzählen Sie mir kurz was zum Haus. Wie groß sind Sie?
Maren Petersen: Wir haben 72 Plätze auf drei Wohnbereichen. Und einen großen Garten, auf den sind wir ein bisschen stolz. Im Sommer sitzen die Bewohner fast den ganzen Tag draußen.
Jonas Weber: Schön, den Garten nehmen wir vielleicht für die Bilder. Ähm, gut. Dann zum Gehalt. Im Fragebogen steht ja eine Spanne. Mit welchem Gehalt startet man bei Ihnen?
Maren Petersen: Da müsste ich, ähm … ich glaube 3.700? Nein, warten Sie, das stimmt nicht mehr, wir haben im Herbst neu verhandelt. Ich schaue das gleich nach, bevor ich Ihnen was Falsches sage.
Jonas Weber: Klar, gern. Dann machen wir erst mal weiter. Gibt es Vorteile, die im Fragebogen noch fehlen? Oft vergisst man genau das, was die Leute am Ende überzeugt.
Maren Petersen: Ja, das Fahrrad-Leasing. Das gibt es bei uns seit dem Sommer und es wird gut angenommen.
Jonas Weber: Sehr gut, das kommt in Anzeigen immer gut an. Machen viele mit?
Maren Petersen: Elf oder zwölf Kolleginnen inzwischen, glaube ich. Ich fahre jetzt auch jeden Morgen mit dem Rad. Moment, da klopft es gerade.
Maren Petersen: So, Entschuldigung. Eine Kollegin hatte eine Frage zu einem Bewohner. Wo waren wir?
Jonas Weber: Bei der Zielgruppe. Die Ausbildung als Pflegefachkraft ist Pflicht, das habe ich. Wen wünschen Sie sich darüber hinaus für das Team?
Maren Petersen: Schön wäre Erfahrung mit Menschen mit Demenz. Das ist aber kein Muss.
Jonas Weber: Haben Sie dafür einen eigenen Bereich?
Maren Petersen: Einer der drei Wohnbereiche, ja. Da machen wir viel Biografiearbeit. Wer das noch nicht kann, [unverständlich] bei uns.
Jonas Weber: Sorry, Sie waren kurz weg. Wer das noch nicht kann …?
Maren Petersen: … lernt es bei uns. Wir haben eine Kollegin, die das sehr schön anleitet.
Jonas Weber: Verstanden. Und zum Ton: Sie haben „herzlich, ehrlich, bodenständig“ geschrieben und duzen in den Anzeigen. Bleibt das so?
Maren Petersen: Ja, unbedingt. Bloß nichts Hochglänzendes, das passt nicht zu uns.
Jonas Weber: Gut. Warum suchen Sie gerade jetzt? Gibt es einen Anlass?
Maren Petersen: Hm. Unter uns: In diesem Jahr haben drei Fachkräfte gekündigt. Das soll bitte nirgends stehen.
Jonas Weber: Das bleibt unter uns, versprochen. Das taucht in keinem Text auf.
Maren Petersen: Danke. Ach, und zum Gehalt, ich habe es gerade nachgeschaut.
Jonas Weber: Ja?
Maren Petersen: Bei uns startet man mit 3.800 Euro brutto im Monat.
Jonas Weber: Alles klar, habe ich notiert. Eine Bitte noch: Können Sie uns ein paar Fotos vom Team und vom Garten schicken? Echte Bilder funktionieren viel besser als Stockfotos.
Maren Petersen: Mache ich. Ich frage die Kolleginnen, wer mit drauf möchte.
Jonas Weber: Super. Wir melden uns, sobald die ersten Texte fertig sind, wahrscheinlich Anfang nächster Woche.
Maren Petersen: Wunderbar, vielen Dank. Und schöne Grüße ins Büro!
Jonas Weber: Danke, gleichfalls. Tschüss!`
