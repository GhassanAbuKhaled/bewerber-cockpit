// A relative import: the n8n tests read this file too, and they do not know the app's path aliases.
import type { CustomerData } from '../../supabase/functions/_shared/customer-data.ts'

/**
 * What the n8n workflow "Kundendaten auslesen" answers for the example in
 * onboarding-example.ts. Recorded from a real run on 09.12.2026 and again on
 * 11.12.2026 with the longer transcript: the fields did not change. A test in
 * tests/n8n keeps it in step with the workflow file.
 */
export const EXAMPLE_ANSWER: CustomerData = {
  felder: [
    {
      key: 'einrichtung_name',
      gruppe: 'Einrichtung',
      name: 'Name',
      liste: false,
      verwendung: 'Landingpage: Überschrift. Anzeige: Absender.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Haus Kranichwiese',
          quelle: 'Fragebogen',
          zitat: 'Name der Einrichtung: Haus Kranichwiese',
          anzeige: 'Haus Kranichwiese',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'einrichtung_art',
      gruppe: 'Einrichtung',
      name: 'Art',
      liste: false,
      verwendung: 'Anzeigentext und Bildmotiv der Creatives.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Pflegeheim',
          quelle: 'Fragebogen',
          zitat: 'Art der Einrichtung: Pflegeheim',
          anzeige: 'Pflegeheim',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'stelle_titel',
      gruppe: 'Stelle',
      name: 'Titel',
      liste: false,
      verwendung: 'Landingpage: Überschrift. Anzeigentext.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Pflegefachkraft (m/w/d)',
          quelle: 'Fragebogen',
          zitat: 'Welche Stelle soll besetzt werden? Pflegefachkraft (m/w/d)',
          anzeige: 'Pflegefachkraft (m/w/d)',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'stelle_arbeitszeit',
      gruppe: 'Stelle',
      name: 'Arbeitszeit',
      liste: false,
      verwendung: 'Landingpage: Eckdaten der Stelle.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Vollzeit oder Teilzeit ab 25 Stunden pro Woche',
          quelle: 'Fragebogen',
          zitat: 'Arbeitszeit: Vollzeit oder Teilzeit ab 25 Stunden pro Woche',
          anzeige: 'Vollzeit oder Teilzeit ab 25 Stunden pro Woche',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'stelle_schichtmodell',
      gruppe: 'Stelle',
      name: 'Schichtmodell',
      liste: false,
      verwendung: 'Landingpage: Eckdaten der Stelle. Anzeigentext.',
      status: 'fehlt',
      markiert: true,
      angaben: [],
    },
    {
      key: 'stelle_beginn',
      gruppe: 'Stelle',
      name: 'Beginn',
      liste: false,
      verwendung: 'Landingpage: Eckdaten der Stelle.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'ab sofort',
          quelle: 'Fragebogen',
          zitat: 'Start: ab sofort',
          anzeige: 'ab sofort',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'zielgruppe_muss',
      gruppe: 'Zielgruppe',
      name: 'Muss-Kriterien',
      liste: true,
      verwendung: 'Vorauswahl der Bewerber: Kriterien.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'abgeschlossene Ausbildung als Pflegefachkraft',
          quelle: 'Fragebogen',
          zitat: 'Das muss die Person mitbringen: abgeschlossene Ausbildung als Pflegefachkraft',
          anzeige: 'abgeschlossene Ausbildung als Pflegefachkraft',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'zielgruppe_wunsch',
      gruppe: 'Zielgruppe',
      name: 'Wunsch-Kriterien',
      liste: true,
      verwendung: 'Anzeigentext: Ansprache der Zielgruppe.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Berufserfahrung in der Altenpflege',
          quelle: 'Fragebogen',
          zitat: 'Das wäre schön: Berufserfahrung in der Altenpflege',
          anzeige: 'Berufserfahrung in der Altenpflege',
          zitat_gefunden: true,
        },
        {
          wert: 'Erfahrung mit Menschen mit Demenz',
          quelle: 'Gespräch',
          zitat: 'Schön wäre Erfahrung mit Menschen mit Demenz.',
          anzeige: 'Erfahrung mit Menschen mit Demenz',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'benefits',
      gruppe: 'Benefits',
      name: 'Benefits',
      liste: true,
      verwendung: 'Landingpage: Liste der Vorteile. Anzeigentext.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: '30 Tage Urlaub',
          quelle: 'Fragebogen',
          zitat: 'Benefits: 30 Tage Urlaub, betriebliche Altersvorsorge, bezahlte Fortbildungen',
          anzeige: '30 Tage Urlaub',
          zitat_gefunden: true,
        },
        {
          wert: 'betriebliche Altersvorsorge',
          quelle: 'Fragebogen',
          zitat: 'Benefits: 30 Tage Urlaub, betriebliche Altersvorsorge, bezahlte Fortbildungen',
          anzeige: 'betriebliche Altersvorsorge',
          zitat_gefunden: true,
        },
        {
          wert: 'bezahlte Fortbildungen',
          quelle: 'Fragebogen',
          zitat: 'Benefits: 30 Tage Urlaub, betriebliche Altersvorsorge, bezahlte Fortbildungen',
          anzeige: 'bezahlte Fortbildungen',
          zitat_gefunden: true,
        },
        {
          wert: 'Fahrrad-Leasing',
          quelle: 'Gespräch',
          zitat: 'Ja, das Fahrrad-Leasing.',
          anzeige: 'Fahrrad-Leasing',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'gehalt_von',
      gruppe: 'Gehalt',
      name: 'von',
      liste: false,
      verwendung: 'Landingpage: Überschrift. Anzeigentext.',
      status: 'widerspruch',
      markiert: true,
      angaben: [
        {
          wert: 3600,
          quelle: 'Fragebogen',
          zitat: 'Gehalt brutto im Monat (Vollzeit): 3.600 € bis 4.200 €',
          anzeige: '3.600 €',
          zitat_gefunden: true,
        },
        {
          wert: 3800,
          quelle: 'Gespräch',
          zitat: 'Bei uns startet man mit 3.800 Euro brutto im Monat.',
          anzeige: '3.800 €',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'gehalt_bis',
      gruppe: 'Gehalt',
      name: 'bis',
      liste: false,
      verwendung: 'Landingpage: Gehaltsspanne.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 4200,
          quelle: 'Fragebogen',
          zitat: 'Gehalt brutto im Monat (Vollzeit): 3.600 € bis 4.200 €',
          anzeige: '4.200 €',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'gehalt_extras',
      gruppe: 'Gehalt',
      name: 'Zuschläge und Extras',
      liste: true,
      verwendung: 'Landingpage: Liste der Vorteile.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Jahressonderzahlung im November',
          quelle: 'Fragebogen',
          zitat: 'Zuschläge und Extras: Jahressonderzahlung im November',
          anzeige: 'Jahressonderzahlung im November',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'standort_ort',
      gruppe: 'Standort',
      name: 'Ort',
      liste: false,
      verwendung: 'Meta: Umkreis für die Anzeigen. Landingpage: Überschrift.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Bad Oldesloe',
          quelle: 'Fragebogen',
          zitat: 'PLZ und Ort: 23843 Bad Oldesloe',
          anzeige: 'Bad Oldesloe',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'standort_plz',
      gruppe: 'Standort',
      name: 'Postleitzahl',
      liste: false,
      verwendung: 'Landingpage: Anschrift der Einrichtung.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: '23843',
          quelle: 'Fragebogen',
          zitat: 'PLZ und Ort: 23843 Bad Oldesloe',
          anzeige: '23843',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'tonalitaet_anrede',
      gruppe: 'Tonalität',
      name: 'Anrede',
      liste: false,
      verwendung: 'Alle Texte: Anrede.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'du',
          quelle: 'Fragebogen',
          zitat: 'Anrede der Bewerber: du',
          anzeige: 'du',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'tonalitaet_stil',
      gruppe: 'Tonalität',
      name: 'Stil',
      liste: false,
      verwendung: 'Alle Texte: Tonfall.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'herzlich, ehrlich, bodenständig',
          quelle: 'Fragebogen',
          zitat: 'So sollen die Texte klingen: herzlich, ehrlich, bodenständig',
          anzeige: 'herzlich, ehrlich, bodenständig',
          zitat_gefunden: true,
        },
      ],
    },
    {
      key: 'intern',
      gruppe: 'Intern',
      name: 'Vertraulich gesagt',
      liste: true,
      verwendung: 'Nichts. Bleibt intern.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'In diesem Jahr haben drei Fachkräfte gekündigt.',
          quelle: 'Gespräch',
          zitat: 'Unter uns: In diesem Jahr haben drei Fachkräfte gekündigt.',
          anzeige: 'In diesem Jahr haben drei Fachkräfte gekündigt.',
          zitat_gefunden: true,
        },
      ],
    },
  ],
  offene_punkte: [
    {
      feld: 'Stelle: Schichtmodell',
      art: 'Fehlt',
      frage: 'Welches Schichtmodell gilt für die Stelle (zum Beispiel Früh- und Spätdienst, Nachtdienst, Wochenenden)?',
    },
    {
      feld: 'Gehalt: von',
      art: 'Widerspruch',
      frage: 'Im Fragebogen steht „3.600 €“, im Gespräch steht „3.800 €“. Was gilt?',
    },
  ],
  quellen: {
    Fragebogen:
      'Fragebogen zur neuen Kampagne\n\n1. Einrichtung\nName der Einrichtung: Haus Kranichwiese\nArt der Einrichtung: Pflegeheim\nPLZ und Ort: 23843 Bad Oldesloe\n\n2. Stelle\nWelche Stelle soll besetzt werden? Pflegefachkraft (m/w/d)\nArbeitszeit: Vollzeit oder Teilzeit ab 25 Stunden pro Woche\nSchichtmodell:\nStart: ab sofort\n\n3. Wen suchen Sie?\nDas muss die Person mitbringen: abgeschlossene Ausbildung als Pflegefachkraft\nDas wäre schön: Berufserfahrung in der Altenpflege\n\n4. Gehalt\nGehalt brutto im Monat (Vollzeit): 3.600 € bis 4.200 €\nZuschläge und Extras: Jahressonderzahlung im November\n\n5. Das bieten wir\nBenefits: 30 Tage Urlaub, betriebliche Altersvorsorge, bezahlte Fortbildungen\n\n6. Ansprache\nAnrede der Bewerber: du\nSo sollen die Texte klingen: herzlich, ehrlich, bodenständig',
    Gespräch:
      "Transkript des Onboarding-Gesprächs vom 3. Dezember 2026\nVideocall, automatisch transkribiert\nTeilnehmer: Maren Petersen (Pflegedienstleitung), Jonas Weber (Kundenbetreuer)\n\nJonas Weber: Hallo Frau Petersen, hören Sie mich?\nMaren Petersen: Jetzt ja. Entschuldigung, mein Mikro war noch aus.\nJonas Weber: Kein Problem, das passiert mir auch ständig. Wie geht's Ihnen, viel los gerade?\nMaren Petersen: Ach, wie jedes Jahr im Dezember. Die Weihnachtsfeier für die Bewohner steht an und alle Angehörigen wollen gleichzeitig zu Besuch kommen. Aber die halbe Stunde habe ich mir freigehalten.\nJonas Weber: Super, dann legen wir los. Erst mal danke für den Fragebogen, der war schon sehr vollständig. Ich gehe ihn einmal mit Ihnen durch und frage da nach, wo ich noch was brauche. Okay?\nMaren Petersen: Ja, gern.\nJonas Weber: Erzählen Sie mir kurz was zum Haus. Wie groß sind Sie?\nMaren Petersen: Wir haben 72 Plätze auf drei Wohnbereichen. Und einen großen Garten, auf den sind wir ein bisschen stolz. Im Sommer sitzen die Bewohner fast den ganzen Tag draußen.\nJonas Weber: Schön, den Garten nehmen wir vielleicht für die Bilder. Ähm, gut. Dann zum Gehalt. Im Fragebogen steht ja eine Spanne. Mit welchem Gehalt startet man bei Ihnen?\nMaren Petersen: Da müsste ich, ähm … ich glaube 3.700? Nein, warten Sie, das stimmt nicht mehr, wir haben im Herbst neu verhandelt. Ich schaue das gleich nach, bevor ich Ihnen was Falsches sage.\nJonas Weber: Klar, gern. Dann machen wir erst mal weiter. Gibt es Vorteile, die im Fragebogen noch fehlen? Oft vergisst man genau das, was die Leute am Ende überzeugt.\nMaren Petersen: Ja, das Fahrrad-Leasing. Das gibt es bei uns seit dem Sommer und es wird gut angenommen.\nJonas Weber: Sehr gut, das kommt in Anzeigen immer gut an. Machen viele mit?\nMaren Petersen: Elf oder zwölf Kolleginnen inzwischen, glaube ich. Ich fahre jetzt auch jeden Morgen mit dem Rad. Moment, da klopft es gerade.\nMaren Petersen: So, Entschuldigung. Eine Kollegin hatte eine Frage zu einem Bewohner. Wo waren wir?\nJonas Weber: Bei der Zielgruppe. Die Ausbildung als Pflegefachkraft ist Pflicht, das habe ich. Wen wünschen Sie sich darüber hinaus für das Team?\nMaren Petersen: Schön wäre Erfahrung mit Menschen mit Demenz. Das ist aber kein Muss.\nJonas Weber: Haben Sie dafür einen eigenen Bereich?\nMaren Petersen: Einer der drei Wohnbereiche, ja. Da machen wir viel Biografiearbeit. Wer das noch nicht kann, [unverständlich] bei uns.\nJonas Weber: Sorry, Sie waren kurz weg. Wer das noch nicht kann …?\nMaren Petersen: … lernt es bei uns. Wir haben eine Kollegin, die das sehr schön anleitet.\nJonas Weber: Verstanden. Und zum Ton: Sie haben „herzlich, ehrlich, bodenständig“ geschrieben und duzen in den Anzeigen. Bleibt das so?\nMaren Petersen: Ja, unbedingt. Bloß nichts Hochglänzendes, das passt nicht zu uns.\nJonas Weber: Gut. Warum suchen Sie gerade jetzt? Gibt es einen Anlass?\nMaren Petersen: Hm. Unter uns: In diesem Jahr haben drei Fachkräfte gekündigt. Das soll bitte nirgends stehen.\nJonas Weber: Das bleibt unter uns, versprochen. Das taucht in keinem Text auf.\nMaren Petersen: Danke. Ach, und zum Gehalt, ich habe es gerade nachgeschaut.\nJonas Weber: Ja?\nMaren Petersen: Bei uns startet man mit 3.800 Euro brutto im Monat.\nJonas Weber: Alles klar, habe ich notiert. Eine Bitte noch: Können Sie uns ein paar Fotos vom Team und vom Garten schicken? Echte Bilder funktionieren viel besser als Stockfotos.\nMaren Petersen: Mache ich. Ich frage die Kolleginnen, wer mit drauf möchte.\nJonas Weber: Super. Wir melden uns, sobald die ersten Texte fertig sind, wahrscheinlich Anfang nächster Woche.\nMaren Petersen: Wunderbar, vielen Dank. Und schöne Grüße ins Büro!\nJonas Weber: Danke, gleichfalls. Tschüss!",
  },
}
