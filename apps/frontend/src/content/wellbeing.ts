export const wellbeingContent = {
  title: "Wellbeing",
  // Never a diagnosis: hints and offers, no findings.
  levels: {
    ok: {
      title: "Gerade fällt nichts Besonderes auf.",
      description: "Gut, dass du auf dich achtest.",
    },
    watch: {
      title: "Gerade ist es vielleicht etwas viel.",
      description:
        "Nach belastenden Einsätzen ist das eine normale Reaktion. Oft hilft es schon, mit jemandem darüber zu reden.",
    },
    reach: {
      title: "Jetzt wäre ein guter Zeitpunkt, mit jemandem zu reden.",
      description:
        "Das Erlebte scheint dich noch zu belasten. Du musst damit nicht allein bleiben.",
    },
  },
  // Red is held back in the first days after an incident.
  firstDays:
    "In den ersten Tagen nach einem Einsatz sind starke Reaktionen normal. Oft hilft es schon, mit jemandem darüber zu reden.",
  none: {
    title: "Noch keine Einschätzung",
    description: "Dafür fehlen aktuelle Angaben von dir.",
    link: "Infomaterial und Kontakte",
  },
  helpTitle: { ok: "Zum Weiterlesen", watch: "Das kann dir helfen" },
  inputsTitle: "Was eingeflossen ist",
  inputs: {
    // By id, the title in the template is the scientific name.
    questionnaires: { isi: "Fragebogen zum Schlaf" } as Record<string, string | undefined>,
    questionnaire: {
      ok: "Im üblichen Bereich",
      watch: "Etwas über dem üblichen Bereich",
      reach: "Deutlich über dem üblichen Bereich",
    },
    notBetter: (level: string) => `${level}, seit mindestens einer Woche nicht besser`,
    chat: {
      title: "Gespräche im Chat",
      ok: "Nichts Auffälliges",
      watch: "Schlaf war öfter Thema",
      meta: "Letzte 2 Wochen",
    },
    fitness: {
      title: "Schlafdauer",
      ok: "Etwa so viel wie sonst",
      watch: "Kürzer als sonst",
      meta: "Letzte 7 Nächte",
    },
    incident: "Einsatz",
    today: "Heute",
    yesterday: "Gestern",
    days: (count: number) => `Vor ${count} Tagen`,
    weeks: (count: number) => `Vor ${count} Wochen`,
  },
  error: "Deine Einschätzung konnte nicht geladen werden.",
  retry: "Erneut versuchen",
  call: "Anrufen",
  contacts: "Alle Kontakte",
  tile: { eyebrow: "Wellbeing", cta: "Ansehen", none: "Hier siehst du, wie es dir geht." },
  example: {
    label: "Beispieldaten",
    ownLabel: "Ansicht",
    select: "Ansicht wählen",
    options: { own: "Meine Angaben", ok: "Grün", watch: "Gelb", reach: "Rot" },
  },
};
