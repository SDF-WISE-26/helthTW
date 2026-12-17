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
    // The phases of the article "Nach dem Einsatz" (content/items/nach-dem-einsatz.md) as days of
    // the aftercare, the incident's day being day 1. They overlap there, here each day has one.
    // "Die ersten Stunden" get no bar of their own: the immediate tips cover them.
    phases: [
      { label: "Tag 1–3", lastDay: 3 },
      { label: "Woche 1–2", lastDay: 14 },
      { label: "Woche 2–4", lastDay: 28 },
    ],
    // Read instead of the bars, which screen readers skip.
    phaseNow: (phase: string) => `Phase ${phase}`,
    phasesDone: "Alle Phasen aus dem Artikel liegen hinter dir.",
    edit: "Bearbeiten",
    steps: {
      title: "Nachsorge",
      // One name per step type of the API, a new type needs a name here.
      names: { tips: "Sofort-Tipps" },
      done: "erledigt",
      open: "offen",
    },
    note: "Deine Notiz",
    talk: {
      title: "Wann reden?",
      // A short summary of "Wann du früher Hilfe holen solltest" and "Woche 2 bis 4" in
      // content/items/nach-dem-einsatz.md, nothing that is not said there. Change both together.
      // The points from "Woche 2 bis 4" keep their time: earlier, the article calls the same
      // reactions normal ("Tag 1 bis 3") and avoiding places fine ("Woche 1 bis 2").
      lead: "Such dir früh Unterstützung, nicht erst nach Wochen. Vor allem, wenn:",
      points: [
        "Dein Schlaf oder dein Essen ist über mehrere Tage stark gestört.",
        "Du brauchst Alkohol, Medikamente oder andere Mittel, um es auszuhalten.",
        "Du wurdest selbst verletzt oder hast früher schon Schlimmes erlebt.",
        "In Woche 2 bis 4 werden deine Beschwerden nicht weniger, sondern bleiben gleich oder werden stärker.",
        "In Woche 2 bis 4 meidest du immer mehr Orte und Situationen.",
      ],
      crisis:
        "Wenn du Gedanken hast, dir das Leben zu nehmen, oder den Drang verspürst, dich selbst zu verletzen: Wende dich bitte sofort an jemanden, etwa über den Notruf 112 oder die TelefonSeelsorge unter 0800 111 0 111.",
      article: "Mehr dazu im Artikel",
      // "Alle Hilfenummern für Einsatzkräfte (10)", with the group's name from the contacts.
      allContacts: (group: string, count: number) => `Alle ${group} (${count})`,
    },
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
  edit: {
    title: "Einsatz bearbeiten",
    submit: "Speichern",
    saved: "Änderungen gespeichert",
  },
} as const;
