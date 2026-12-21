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
  detail: {
    // Floating at the bottom right, so questions are one tap away on every part of the page.
    chat: "Frag im Chat",
    // The bar of the aftercare: day 1 to 30, dots on the days something is planned.
    timeline: {
      summary: (day: number, of: number) => `Tag ${day} von ${of}`,
      today: (day: number) => `Heute, Tag ${day}`,
      milestones: [1, 7, 30],
    },
    edit: "Bearbeiten",
    steps: {
      title: "Nachsorge",
      // One name per step type of the API, a new type needs a name here.
      names: { tips: "Sofort-Tipps" },
      done: "erledigt",
      open: "offen",
      // The aftercare plan from the review. Placeholders until #67 and #140 bring them.
      planned: [
        { title: "Artikel lesen (Platzhalter)", when: "bis Tag 7" },
        { title: "Schlaf-Fragebogen (Platzhalter)", when: "ab Tag 7" },
        { title: "Fragebogen und Artikel (Platzhalter)", when: "ab Tag 30" },
      ],
    },
    note: "Deine Notiz",
    closed: {
      label: "Abgeschlossen",
      hint: "Abgeschlossene Einsätze stehen im Archiv. Du kannst das jederzeit zurückstellen.",
      error: "Änderung konnte nicht gespeichert werden. Versuche es erneut.",
    },
    delete: {
      button: "Einsatz löschen",
      title: "Einsatz wirklich löschen?",
      text: "Der Einsatz und deine Notiz werden gelöscht. Das lässt sich nicht rückgängig machen.",
      confirm: "Endgültig löschen",
      cancel: "Abbrechen",
      done: "Einsatz gelöscht",
      error: "Einsatz konnte nicht gelöscht werden. Versuche es erneut.",
    },
    notFound: {
      title: "Einsatz nicht gefunden",
      text: "Vielleicht wurde er gelöscht.",
      back: "Zu deinen Einsätzen",
    },
    loadError: "Der Einsatz konnte nicht geladen werden.",
  },
  // One day of the aftercare. The three parts are placeholders until their features exist.
  day: {
    soon: "Kommt bald",
    parts: {
      info: "Infos für heute (Platzhalter)",
      task: "Aufgabe für heute (Platzhalter)",
      questionnaire: "Offener Fragebogen (Platzhalter)",
    },
    later: {
      title: "Dieser Tag kommt noch",
      text: "Du kannst die Tage bis heute ansehen.",
      back: "Zum Einsatz",
    },
  },
  edit: {
    title: "Einsatz bearbeiten",
    submit: "Speichern",
    saved: "Änderungen gespeichert",
  },
} as const;
