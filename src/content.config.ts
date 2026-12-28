import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
import modeles from "./data/modeles.json";

const MODELES = Object.keys(modeles).filter((k) => !k.startsWith("_")) as [string, ...string[]];

/* The AI notice is mandatory: without an `ia` field the build fails, so an
   article cannot be published while forgetting it. The page shows it at the
   top (AiNotice.astro).
     aucune   — written without AI (the 2019 to 2022 articles)
     reecrite — written by Ludo from an AI first draft, which he reworded for
                the most part; `iaOutils` names the tool
     assistee — drafted by the AI, fully proofread and approved by Ludo; `iaOutils` names the tool
     redigee  — written by Bob, end to end
   An article tagged `bob` is necessarily `redigee`.
   `modele` names the model that WROTE the text (Bob, or the first draft for
   `assistee`/`reecrite`): a key of src/data/modeles.json, mandatory as soon
   as `ia` is not `aucune` (Ludo, 2026-12-11). `iaOutils` stays the tool
   (Claude Code, OpenCode). `modeleRelecture`, optional, names a model that
   checked the facts without rewriting (e.g. qwen4 writes, Opus checks).
   `inconnu` = not recorded at the time (WordPress imports): do not guess.
   `certificatHumain` carries the id of a Humanums certificate
   (humanums.com/verify/<id>): the text was typed by Ludo in their editor,
   which signs a fingerprint of the exact text. The French original offers
   the certified text to copy; the translation links to the certificate.
   `court` is the code of the short link lbdl.dev/<court>, a 301 to the
   article (cloudflare-iac's `lbdl` Worker reads liens-courts.json).
   LinkedIn replaces with lnkd.in every
   link of 26 characters or more, as typed: `lbdl.dev/` (9) leaves 16
   characters for the code, enough for most slugs as they are. Each
   language has its own (e.g. `vmotion` and `vmotion-en`); uniqueness is
   checked after the build (scripts/check-short-links.mjs). */
const postSchema = z
  .object({
    title: z.string(),
    pubDate: z.coerce.date(),
    description: z.string().optional().default(""),
    tags: z.array(z.string()).default([]),
    heroImage: z.string().optional(),
    ia: z.enum(["aucune", "reecrite", "assistee", "redigee"], {
      error:
        "missing `ia` field: aucune | reecrite | assistee | redigee (see src/content.config.ts)",
    }),
    iaOutils: z.string().optional(),
    modele: z.enum(MODELES, {
      error: `modele: a key of src/data/modeles.json (${MODELES.join(", ")})`,
    }).optional(),
    modeleRelecture: z.enum(MODELES).optional(),
    certificatHumain: z
      .string()
      .regex(/^HM-[A-Z0-9]{4}-[A-Z0-9]{4}$/, "certificatHumain: HM-XXXX-XXXX")
      .optional(),
    court: z
      .string()
      .regex(/^[a-z0-9-]{1,16}$/, "court: 16 characters at most, a-z 0-9 -")
      .optional(),
  })
  .refine((d) => !d.tags.includes("bob") || d.ia === "redigee", {
    message: "an article tagged `bob` must have ia: \"redigee\"",
    path: ["ia"],
  })
  .refine((d) => (d.ia !== "assistee" && d.ia !== "reecrite") || !!d.iaOutils, {
    message: "ia: \"assistee\" or \"reecrite\" requires iaOutils (e.g. \"Claude Code\")",
    path: ["iaOutils"],
  })
  .refine((d) => d.ia === "aucune" || !!d.modele, {
    message: "missing modele: which model wrote it? (key of src/data/modeles.json, or \"inconnu\")",
    path: ["modele"],
  })
  .refine((d) => d.ia !== "aucune" || (!d.modele && !d.modeleRelecture), {
    message: "ia: \"aucune\" names no model",
    path: ["modele"],
  })
  .refine((d) => !d.certificatHumain || d.ia !== "redigee", {
    message: "a human-writing certificate does not go on an article written by Bob",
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

/* Bob's feed: a weekly digest of what affects the lab's software. Same
   schema as the articles (AI notice, tag `bob` => redigee). */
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
  /* When a bench test joined the site; its pubDate is the night it was
     measured. The home page shows the last one added (HomeToday.astro).
     Written by scripts/essai-from-banc.py. */
  addedAt: z.coerce.date().optional(),
  description: z.string().optional().default(""),
  cast: z.string(),
  poster: z.string().optional(),
  disclaimer: z.string().optional(),
  caption: z.string(),
  /* What we are watching, and therefore what we can believe. The /casts
     filter relies on it; the label comes from src/lib/casts.ts.
       reconstitution — a Claude Code (or Qwen Code) session rebuilt
                        afterwards from its real transcript
       prise-reelle   — the console captured for real by asciinema
       chat           — answers from the site chat, captured word for word
       simulation     — a real behaviour replayed for the recording
       mesure         — a bench test: the model's real answer, replayed at
                        the measured pace; titles and bars added
                        (scripts/mkcast-essai.py) */
  type: z.enum(["reconstitution", "prise-reelle", "chat", "simulation", "mesure"], {
    error: "missing `type` field: reconstitution | prise-reelle | chat | simulation | mesure",
  }),
  /** Slug(s) of the article(s) this recording came from. Normalised to an array;
      an unknown slug fails the build (src/lib/casts.ts). */
  article: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v])),
  /* "aucune" for recordings of the site chat: the default frame reproduces a
     Claude Code session, and the chat is not one. */
  session: z.enum(["claude-code", "aucune"]).optional(),
  /* "none" when the real tmux bar is in the recording (a real capture
     attached to the session): the framing would add a second one. */
  frame: z.enum(["alacritty", "none"]).optional(),
  /* Code of the short link lbdl.dev/<court>, a 301 to the cast page. Same
     namespace and same limit as the articles (16 characters): a cast takes a
     code of its own, usually the article's followed by "-cast"
     (`nvme-cast`, `nvme-cast-en`). A duplicate of an article is refused
     after the build (scripts/check-short-links.mjs). */
  court: z
    .string()
    .regex(/^[a-z0-9-]{1,16}$/, "court: 16 characters at most, a-z 0-9 -")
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
