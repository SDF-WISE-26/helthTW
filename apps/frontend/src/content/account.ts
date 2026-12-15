import { professionLabels } from "@helthtw/shared/accounts";

export const accountContent = {
  profile: {
    title: "Profil anpassen",
    saveError: "Speichern hat nicht geklappt. Bitte versuche es erneut.",
  },
  profession: {
    label: "Berufsgruppe",
    placeholder: "Berufsgruppe auswählen",
    emptyLabel: "Keine Berufsgruppe",
    options: professionLabels,
  },
  actions: {
    cancel: "Abbrechen",
    save: "Speichern",
    saving: "Speichert …",
  },
} as const;
