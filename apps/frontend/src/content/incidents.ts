export const incidentsContent = {
  recordButton: "Einsatz festhalten",
  form: {
    title: "Einsatz festhalten",
    // One line each.
    intro: ["Gut, dass du dir einen Moment nimmst.", "Du kannst es so kurz halten, wie du magst."],
    when: "Wann war der Einsatz?",
    whenNow: "Gerade eben",
    whenOther: "Zu einem anderen Zeitpunkt",
    date: "Datum",
    time: "Uhrzeit",
    optional: "(optional)",
    note: "Möchtest du etwas dazu notieren?",
    noteHint: "Nur für dich sichtbar",
    notePlaceholder: "Was dich gerade beschäftigt …",
    submit: "Speichern und weiter",
    invalidDate: "Bitte gib ein Datum an.",
    futureDate: "Das Datum darf nicht in der Zukunft liegen.",
    futureTime: "Die Uhrzeit darf nicht in der Zukunft liegen.",
    invalidTime: "Bitte gib die Uhrzeit vollständig an oder lass das Feld leer.",
    saveError: "Konnte nicht gespeichert werden. Bitte versuche es erneut.",
    saved: "Einsatz gespeichert",
  },
  tips: {
    title: "Sofort-Tipps",
    lead: "Für die ersten Stunden nach dem Einsatz.",
    // A short summary of "Die ersten Stunden" in content/items/nach-dem-einsatz.md, nothing that
    // is not said there. Change both together.
    points: [
      "Geh an einen sicheren, ruhigen Ort.",
      "Hol eine Person dazu, der du vertraust.",
      "Lass auch kleine Verletzungen ärztlich anschauen.",
      "Trink etwas, iss eine Kleinigkeit, halte dich warm.",
      "Verzichte auf Alkohol und Beruhigungsmittel.",
      "Du musst nicht über das Erlebte sprechen.",
    ],
    article: "Ganzen Artikel lesen",
    done: "Fertig",
  },
} as const;
