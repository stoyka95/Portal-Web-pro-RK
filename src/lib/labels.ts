/** České popisky číselníků z databáze. */
export type OfferType = "sale" | "rent" | "auction";
export type Category = "flat" | "house" | "land" | "commercial" | "other";

export const offerTypeLabel: Record<OfferType, string> = {
  sale: "Prodej",
  rent: "Pronájem",
  auction: "Dražba",
};

export const categoryLabel: Record<Category, string> = {
  flat: "Byt",
  house: "Dům",
  land: "Pozemek",
  commercial: "Komerční",
  other: "Ostatní",
};

export const categoryPlural: Record<Category, string> = {
  flat: "Byty",
  house: "Domy",
  land: "Pozemky",
  commercial: "Komerční prostory",
  other: "Ostatní",
};

/** Část URL vstupních stránek: /prodej/byty/praha */
export const categorySlug: Record<Category, string> = {
  flat: "byty",
  house: "domy",
  land: "pozemky",
  commercial: "komercni",
  other: "ostatni",
};

export const subtypeLabel: Record<string, string> = {
  retail: "obchodní prostor",
  office: "kancelář",
  garage: "garáž",
};

export const ownershipLabel: Record<string, string> = {
  personal: "osobní",
  cooperative: "družstevní",
  municipal: "obecní",
};

export const constructionLabel: Record<string, string> = {
  brick: "cihlová",
  panel: "panelová",
  wood: "dřevostavba",
  stone: "kamenná",
  mixed: "smíšená",
  other: "jiná",
};

export const conditionLabel: Record<string, string> = {
  new: "novostavba",
  very_good: "velmi dobrý",
  good: "dobrý",
  after_reconstruction: "po rekonstrukci",
  before_reconstruction: "před rekonstrukcí",
  project: "projekt",
};

export const furnishedLabel: Record<string, string> = {
  yes: "vybaveno",
  partly: "částečně vybaveno",
  no: "nevybaveno",
};

export const isOfferType = (v: string): v is OfferType => v in offerTypeLabel;
export const isCategory = (v: string): v is Category => v in categoryLabel;
