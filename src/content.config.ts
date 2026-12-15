import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
import modeles from "./data/modeles.json";

const MODELES = Object.keys(modeles).filter((k) => !k.startsWith("_")) as [string, ...string[]];

/* La mention d'IA est obligatoire : sans champ `ia`, le build échoue, donc un
   article ne peut pas être publié en l'oubliant. La page l'affiche en tête
   (AiNotice.astro).
     aucune   — écrit sans IA (les articles de 2019 à 2022)
     reecrite — écrit par Ludo à partir d'un premier jet de l'IA, qu'il a
                reformulé en majeure partie ; `iaOutils` nomme l'outil
     assistee — rédigé par l'IA, relu et validé entièrement par Ludo ; `iaOutils` nomme l'outil
     redigee  — rédigé par Bob, de bout en bout
   Un article tagué `bob` est forcément `redigee`.
   `modele` nomme le modèle qui a RÉDIGÉ le texte (Bob, ou le premier jet
   pour `assistee`/`reecrite`) : une clé de src/data/modeles.json, obligatoire
   dès que `ia` n'est pas `aucune` (Ludo, 2026-12-11). `iaOutils` reste l'outil
   (Claude Code, OpenCode). `modeleRelecture`, facultatif, nomme un modèle qui
   a vérifié les faits sans réécrire (ex. qwen4 rédige, Opus vérifie).
   `inconnu` = pas noté à l'époque (imports WordPress) : ne pas deviner.
   `certificatHumain` porte l'identifiant d'un certificat Humanums
   (humanums.com/verify/<id>) : le texte a été tapé par Ludo dans leur éditeur,
   qui signe une empreinte du texte exact. L'original français offre le texte
   certifié à copier; la traduction renvoie au certificat.
   `court` est le code du lien court lbdl.dev/<court>, une 301 vers
   l'article (le Worker `lbdl` de cloudflare-iac lit liens-courts.json).
   LinkedIn remplace par lnkd.in tout
   lien de 26 caractères ou plus, tel que tapé : `lbdl.dev/` (9) laisse 16
   caractères au code, assez pour la plupart des slugs tels quels. Chaque
   langue a le sien (ex. `vmotion` et `vmotion-en`) ; l'unicité est
   vérifiée après le build (scripts/check-short-links.mjs). */
const postSchema = z
  .object({
    title: z.string(),
    pubDate: z.coerce.date(),
    description: z.string().optional().default(""),
    tags: z.array(z.string()).default([]),
    heroImage: z.string().optional(),
    ia: z.enum(["aucune", "reecrite", "assistee", "redigee"], {
      error:
        "champ `ia` manquant : aucune | reecrite | assistee | redigee (voir src/content.config.ts)",
    }),
    iaOutils: z.string().optional(),
    modele: z.enum(MODELES, {
      error: `modele : une clé de src/data/modeles.json (${MODELES.join(", ")})`,
    }).optional(),
    modeleRelecture: z.enum(MODELES).optional(),
    certificatHumain: z
      .string()
      .regex(/^HM-[A-Z0-9]{4}-[A-Z0-9]{4}$/, "certificatHumain : HM-XXXX-XXXX")
      .optional(),
    court: z
      .string()
      .regex(/^[a-z0-9-]{1,16}$/, "court : 16 caractères au plus, a-z 0-9 -")
      .optional(),
  })
  .refine((d) => !d.tags.includes("bob") || d.ia === "redigee", {
    message: "un article tagué `bob` doit avoir ia: \"redigee\"",
    path: ["ia"],
  })
  .refine((d) => (d.ia !== "assistee" && d.ia !== "reecrite") || !!d.iaOutils, {
    message: "ia: \"assistee\" ou \"reecrite\" exige iaOutils (ex. \"Claude Code\")",
    path: ["iaOutils"],
  })
  .refine((d) => d.ia === "aucune" || !!d.modele, {
    message: "modele manquant : quel modèle a rédigé ? (clé de src/data/modeles.json, ou \"inconnu\")",
    path: ["modele"],
  })
  .refine((d) => d.ia !== "aucune" || (!d.modele && !d.modeleRelecture), {
    message: "ia: \"aucune\" ne nomme pas de modèle",
    path: ["modele"],
  })
  .refine((d) => !d.certificatHumain || d.ia !== "redigee", {
    message: "un certificat d'écriture humaine ne va pas sur un article rédigé par Bob",
    path: ["certificatHumain"],
  });

const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: postSchema,
});

const blogEn = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog-en" }),
  schema: postSchema,
});

/* Le fil de Bob : un digest hebdomadaire de ce qui touche les logiciels du
   labo. Même schéma que les articles (mention d'IA, tag `bob` => redigee). */
const nouvelles = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/nouvelles" }),
  schema: postSchema,
});

/* The same digest in English, same file name as the French one (Ludo,
   2026-12-13: everything in both languages). A week without a file here
   exists in French only; /en/nouvelles/ lists it and says so. */
const nouvellesEn = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/nouvelles-en" }),
  schema: postSchema,
});

/* Terminal recordings. The .cast file is the artifact; this collection holds
   the framing around it. What a recording is, is said by `type`, defined
   once on /casts/; `disclaimer` is kept for the older entries but no longer
   shown (Ludo, 2026-12-14). It was mandatory because
   every cast is a condensed reconstruction rather than a live capture. */
const castSchema = z.object({
  title: z.string(),
  pubDate: z.coerce.date(),
  description: z.string().optional().default(""),
  cast: z.string(),
  poster: z.string().optional(),
  disclaimer: z.string().optional(),
  caption: z.string(),
  /* Ce qu'on regarde, et donc ce qu'on peut croire. Le filtre de /casts
     s'appuie dessus ; le libellé vient de src/lib/casts.ts.
       reconstitution — une session Claude Code (ou Qwen Code) remontée après
                        coup à partir de sa transcription réelle
       prise-reelle   — la console capturée pour vrai par asciinema
       chat           — des réponses du chat du site, capturées mot pour mot
       simulation     — un comportement réel rejoué pour l'enregistrement
       mesure         — un essai du banc : la vraie réponse du modèle, rejouée
                        à la cadence mesurée ; titres et barres ajoutés
                        (scripts/mkcast-essai.py) */
  type: z.enum(["reconstitution", "prise-reelle", "chat", "simulation", "mesure"], {
    error: "champ `type` manquant : reconstitution | prise-reelle | chat | simulation | mesure",
  }),
  /** Slug(s) of the article(s) this recording came from. Normalised to an array;
      an unknown slug fails the build (src/lib/casts.ts). */
  article: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v])),
  /* « aucune » pour les enregistrements du chat du site : le cadre par défaut
     reproduit une session Claude Code, et le chat n'en est pas une. */
  session: z.enum(["claude-code", "aucune"]).optional(),
  /* « none » quand la vraie barre tmux est dans l'enregistrement (prise
     réelle attachée à la session) : l'habillage en ferait une deuxième. */
  frame: z.enum(["alacritty", "none"]).optional(),
  /* Code du lien court lbdl.dev/<court>, une 301 vers la page du cast. Même
     espace et même limite que les articles (16 caractères) : un cast prend
     un code à lui, d'habitude celui de l'article suivi de « -cast »
     (`nvme-cast`, `nvme-cast-en`). Un doublon avec un article est refusé
     après le build (scripts/check-short-links.mjs). */
  court: z
    .string()
    .regex(/^[a-z0-9-]{1,16}$/, "court : 16 caractères au plus, a-z 0-9 -")
    .optional(),
});

const casts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/casts" }),
  schema: castSchema,
});

const castsEn = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/casts-en" }),
  schema: castSchema,
});

const pages = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string(),
  }),
});

export const collections = { blog, blogEn, nouvelles, nouvellesEn, casts, castsEn, pages };
