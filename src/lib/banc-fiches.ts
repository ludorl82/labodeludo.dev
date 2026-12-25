/**
 * What each model of the bench is, who makes it and under which licence:
 * src/data/banc-fiches.json, written from the authors' Hugging Face cards.
 * A model without an entry simply shows nothing.
 */
import data from "../data/banc-fiches.json";

export type Licence = { nom: string; nom_en?: string; url?: string; fr: string; en: string };
export type Provider = { nom: string; famille: string; hf: string; site?: string; fr: string; en: string };
export type Fiche = { fournisseur: string; licence: string; fr: string; en: string };

export const READ = data.lu;
export const LICENCES = data.licences as Record<string, Licence>;
export const PROVIDERS = data.fournisseurs as Record<string, Provider>;
const FICHES = data.modeles as Record<string, Fiche>;

/** The note of a model family (the bench's id without its quantization). */
export function ficheOf(famille: string) {
  const f = FICHES[famille];
  if (!f) return null;
  return { ...f, provider: PROVIDERS[f.fournisseur], licenceOf: LICENCES[f.licence] };
}

/** The families of a provider, as the registry lists them. */
export const familiesOf = (provider: string) =>
  Object.entries(FICHES).filter(([, f]) => f.fournisseur === provider).map(([id]) => id).sort((a, b) => a.localeCompare(b));
