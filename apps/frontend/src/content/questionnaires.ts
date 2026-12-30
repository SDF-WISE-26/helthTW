export const checkInText = {
  title: "Check-ins",
  demo: "Check-ins (Beispieldaten)",
  error: "Check-ins konnten nicht geladen werden.",
  retry: "Erneut versuchen",
  empty: "Keine Check-ins geplant.",
  due: "Check-in starten",
  open: "Geplant",
  completed: "Abgeschlossen",
  latest: (score: number | null) =>
    score === null
      ? "Letzter Check-in abgeschlossen"
      : `Letztes Ergebnis: ${score} ${score === 1 ? "Punkt" : "Punkte"}`,
};
