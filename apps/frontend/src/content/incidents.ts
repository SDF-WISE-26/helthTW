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
    saveError: "Einsatz konnte nicht gespeichert werden. Versuche es erneut.",
  },
  tips: {
    saved: "Einsatz gespeichert",
    title: "Sofort-Tipps",
    article: "Was jetzt wichtig ist",
    chat: "Chat",
    contacts: "Kontakte",
    done: "Fertig",
  },
  list: {
    title: "Deine Einsätze",
    homeTitle: "Aktive Einsätze",
    active: "Aktiv",
    archive: "Abgeschlossen",
    // With the number of all incidents, so three rows above it don't read as all there is.
    all: (count: number) => `Alle Einsätze ansehen (${count})`,
    // Read after a bare count ("Aktiv 4 Einsätze"), shown to screen readers only.
    unit: (count: number) => (count === 1 ? "Einsatz" : "Einsätze"),
    empty: "Du hast noch keinen Einsatz festgehalten.",
    noneActive: "Gerade ist kein Einsatz offen.",
    noneClosed: "Noch kein Einsatz abgeschlossen.",
    loadError: "Deine Einsätze konnten nicht geladen werden.",
    loadErrorHint: "Prüfe deine Verbindung und versuche es noch einmal.",
    retry: "Erneut versuchen",
    // "18:20 Uhr · Tag 3", "03:30 Uhr · abgeschlossen am 20. November"
    time: (time: string) => `${time} Uhr`,
    day: (day: number) => `Tag ${day}`,
    closedOn: (date: string) => `abgeschlossen am ${date}`,
    // "1 von 3 Schritten"
    progress: (done: number, total: number) =>
      `${done} von ${total} ${total === 1 ? "Schritt" : "Schritten"}`,
  },
} as const;
