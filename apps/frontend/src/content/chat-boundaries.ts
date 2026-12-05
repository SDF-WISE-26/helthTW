import type { BoundaryCategory } from "@helthtw/shared/chat";

type Boundary = {
  messages: readonly string[];
  contactIds: readonly string[];
};

export const chatBoundaries = {
  diagnosis: {
    messages: [
      "Ob hinter dem, was du gerade erlebst, eine Erkrankung steckt, kann ich dir nicht sagen, auch nicht als Vermutung. Das kann nur eine Fachperson im persönlichen Gespräch einschätzen. Unten findest du, wo du einen Termin für ein erstes Gespräch bekommst. Und wenn du magst, erzähl mir gern, was dich gerade beschäftigt.",
      "Die Frage verdient eine ehrliche Antwort: Eine Diagnose kann ich nicht stellen. Ich bin eine KI und kann nicht einschätzen, was bei dir los ist. Das geht nur mit einer Fachperson, die dich persönlich kennenlernt. Unten siehst du, wo du einen ersten Termin bekommst. Ich bin weiter da, wenn du reden magst.",
      "Ich kann gut nachvollziehen, dass du wissen willst, was mit dir los ist. Beantworten kann ich das aber nicht, dafür braucht es eine Fachperson. Unten findest du, wo du einen Termin dafür bekommst. Magst du erzählen, was dich zu der Frage gebracht hat?",
    ],
    contactIds: ["terminservice-116117"],
  },
  medication: {
    messages: [
      "Zu Medikamenten, Dosierungen oder anderen Mitteln kann ich dir nichts sagen, auch nicht ungefähr. Das gehört zu einer Ärztin, einem Arzt oder in die Apotheke, wo man deine Situation kennt. Wenn du etwas verschrieben bekommen hast, ist die Praxis, die es verschrieben hat, die richtige Stelle für deine Frage. Eine Apotheke in deiner Nähe findest du unten.",
      "Bei Medikamenten bin ich ehrlich gesagt die falsche Adresse. Was für dich passt und wie viel, kann nur eine Ärztin oder ein Arzt mit dir klären, oder du fragst in der Apotheke nach. Unten findest du eine in deiner Nähe. Zuhören kann ich dir trotzdem, wenn du erzählen magst, was gerade los ist.",
      "Darauf kann ich dir keine Antwort geben, bei Medikamenten wäre jeder Tipp von mir ein Risiko für dich. Sprich bitte mit einer Ärztin, einem Arzt oder in der Apotheke darüber, eine in deiner Nähe findest du unten. Wenn du magst, können wir trotzdem darüber reden, wie es dir gerade geht.",
    ],
    contactIds: ["aponet-apothekensuche"],
  },
  therapy: {
    messages: [
      "Eine Therapie kann ich nicht ersetzen, und ob oder welche du brauchst, kann ich auch nicht einschätzen. Das klärst du am besten mit einer Fachperson. Unten findest du eine Suche nach Fachleuten für Traumatherapie in deiner Nähe. Zuhören kann ich trotzdem, wenn du magst.",
      "Ich bin eine KI und kann keine Therapie mit dir machen, auch keine Übungen in die Richtung. Welche Unterstützung für dich passt, kann eine Fachperson mit dir herausfinden. Unten kannst du nach jemandem in deiner Nähe suchen. Ich bin weiter da, wenn du reden magst.",
      "Die Frage ist wichtig, und ich will sie ehrlich beantworten: Ob eine Therapie für dich das Richtige ist, kann ich nicht beurteilen. Das gehört in ein Gespräch mit einer Fachperson. Unten findest du eine Suche nach Fachleuten für Traumatherapie.",
    ],
    contactIds: ["degpt-therapeutensuche"],
  },
} as const satisfies Record<BoundaryCategory, Boundary>;
