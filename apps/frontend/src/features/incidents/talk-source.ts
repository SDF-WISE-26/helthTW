// "Wann reden?" on the detail page. Its text summarizes these sections of the article. Of the
// group's contacts, most are only for their own organisation's people. Shown are the one for all
// organisations (Landesbeauftragter PSNV) and the one around the clock (Netzwerk PSNV, for all
// medical professions). The link opens the whole group, where each person finds the team of their
// own. talk-source.test.ts fails if one of them is renamed or moved.
export const talkSource = {
  itemId: "nach-dem-einsatz",
  sections: ["Wann du früher Hilfe holen solltest", "Woche 2 bis 4"],
  contactIds: ["landesbeauftragter-psnv-berlin", "netzwerk-psnv"],
  categoryId: "psnv-e",
} as const;
