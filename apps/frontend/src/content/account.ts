import type { Profession } from "@helthtw/shared/accounts";

export const accountContent = {
  profile: {
    title: "Profil anpassen",
    saveError: "Speichern hat nicht geklappt. Bitte versuche es erneut.",
  },
  profession: {
    label: "Berufsgruppe",
    placeholder: "Berufsgruppe auswählen",
    emptyLabel: "Keine Berufsgruppe",
    options: {
      first_responder: "Ersthelfer/in",
      emergency_medical_services: "Rettungsdienst",
      fire_service: "Feuerwehr",
      police: "Polizei",
      civil_protection: "Katastrophenschutz",
      armed_forces: "Bundeswehr",
      other: "Sonstige",
    } satisfies Record<Profession, string>,
  },
  actions: {
    cancel: "Abbrechen",
    save: "Speichern",
    saving: "Speichert …",
  },
} as const;
