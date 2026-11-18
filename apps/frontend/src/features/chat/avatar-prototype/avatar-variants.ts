export const AVATAR_VARIANTS = [
  { id: "kiesel", name: "Kiesel", description: "Ein weicher Stein mit neugierigem Blick." },
  { id: "luma", name: "Luma", description: "Ein gefalteter Lichtkörper mit warmem Kern." },
  { id: "orbit", name: "Orbit", description: "Ein kleiner Planet mit kreisenden Ringen." },
] as const;

export type AvatarVariant = (typeof AVATAR_VARIANTS)[number]["id"];
