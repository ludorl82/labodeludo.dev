import { getCollection, type CollectionEntry } from "astro:content";

export type CastType = CollectionEntry<"casts">["data"]["type"];

/* The order is that of the filter chips: from most common to rarest. */
export const CAST_TYPES: CastType[] = ["reconstitution", "prise-reelle", "chat", "simulation", "mesure"];

export const CAST_TYPE_LABELS: Record<"fr" | "en", Record<CastType, string>> = {
  fr: {
    reconstitution: "Reconstitution",
    "prise-reelle": "Prise réelle",
    chat: "Chat du site",
    simulation: "Simulation",
    mesure: "Mesure",
  },
  en: {
    reconstitution: "Reconstruction",
    "prise-reelle": "Real capture",
    chat: "Site chat",
    simulation: "Simulation",
    mesure: "Measurement",
  },
};

/* One sentence per type, as the chip's tooltip: what the type promises. */
export const CAST_TYPE_HINTS: Record<"fr" | "en", Record<CastType, string>> = {
  fr: {
    reconstitution: "Une session Claude Code remontée après coup à partir de sa transcription réelle",
    "prise-reelle": "La console enregistrée pour vrai avec asciinema",
    chat: "Des réponses du chat du site, capturées mot pour mot",
    simulation: "Un comportement réel, rejoué pour l'enregistrement",
    mesure: "Un essai du banc : la vraie réponse du modèle, rejouée à la vitesse mesurée",
  },
  en: {
    reconstitution: "A Claude Code session rebuilt afterwards from its real transcript",
    "prise-reelle": "The console, recorded for real with asciinema",
    chat: "Answers from the site chat, captured word for word",
    simulation: "A real behaviour, replayed for the recording",
    mesure: "A bench test: the model's real answer, replayed at the measured speed",
  },
};

/* A mistyped article slug breaks nothing visible: the link simply vanishes
   on both sides. So the build is made to fail. */
async function checked(lang: "fr" | "en") {
  const casts = await getCollection(lang === "en" ? "castsEn" : "casts");
  const posts = await getCollection(lang === "en" ? "blogEn" : "blog");
  const known = new Set(posts.map((p) => p.id));
  for (const c of casts) {
    for (const slug of c.data.article) {
      if (!known.has(slug)) {
        throw new Error(`cast ${lang}/${c.id}: unknown article "${slug}"`);
      }
    }
  }
  return casts;
}

const byDateAsc = (a: { data: { pubDate: Date } }, b: { data: { pubDate: Date } }) =>
  a.data.pubDate.valueOf() - b.data.pubDate.valueOf();

/** The recordings attached to an article, oldest to newest: the order in
    which the sessions led to the text. In English, a cast that exists only in
    French is rendered anyway, marked `fallback`. */
export async function castsForArticle(slug: string, lang: "fr" | "en" = "fr") {
  const own = (await checked(lang)).filter((c) => c.data.article.includes(slug));
  if (lang === "fr") return own.sort(byDateAsc).map((c) => ({ cast: c, fallback: false }));

  const ownIds = new Set(own.map((c) => c.id));
  const french = (await checked("fr")).filter(
    (c) => c.data.article.includes(slug) && !ownIds.has(c.id),
  );
  return [
    ...own.map((c) => ({ cast: c, fallback: false })),
    ...french.map((c) => ({ cast: c, fallback: true })),
  ].sort((a, b) => byDateAsc(a.cast, b.cast));
}

/** The articles of a recording, in the order of its `article` field. */
export async function articlesForCast(cast: { data: { article: string[] } }, lang: "fr" | "en" = "fr") {
  await checked(lang);
  const posts = await getCollection(lang === "en" ? "blogEn" : "blog");
  return cast.data.article
    .map((slug) => posts.find((p) => p.id === slug))
    .filter((p): p is NonNullable<typeof p> => !!p);
}
