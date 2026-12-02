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
  },
  tips: {
    saved: "Einsatz gespeichert",
    title: "Sofort-Tipps",
    article: "Die nächsten Tage und Wochen",
    previous: "Vorheriger Tipp",
    next: "Nächster Tipp",
    // "3 von 7"
    of: "von",
    done: "Fertig",
  },
} as const;
