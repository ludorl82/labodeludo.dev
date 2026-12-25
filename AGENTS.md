## Project context

This is the source for labodeludo.dev, migrated from WordPress in July 2026. See README.md for architecture, content structure, and the deploy pipeline.

Key operational rules:
- `main` is protected and deploys straight to production (Cloudflare Pages) — never push half-finished content there. Push to `dev` (or a feature branch) first; it deploys to the staging container automatically.
- Any change to the old-URL mapping (`public/_redirects`) should be tested against the actual `git log`/deploy history, not assumed — WordPress's permalink category prefix didn't always match the post's first assigned category.
- Article frontmatter `tags` array does double duty (category chip color + author badge) — see `src/lib/category.ts` / `src/lib/author.ts` before changing how tags are parsed.

## Two voices, two skills

Every text on this site is signed by one of two people, and each has a skill
under `.claude/skills/` that is the only description of how they write:

- **Ludo** (articles tagged `ludo`, LinkedIn posts, anything signed « — Ludo »)
  → load `voix-ludo` before writing or rewriting a single sentence. Ludo is a
  real person; a text that does not sound like him is a text he cannot post.
- **Bob** (articles tagged `bob`, the chat, the voice assistant, the nightly
  prompts) → load `voix-bob`. Bob's character itself lives in
  `src/data/bob-persona.md`; the skill is how to write him, the persona is who
  he is.

They work as a duo on the same projects, with a split of roles: **Bob
explains the theory in detail** (how and why it works, down to the mechanism,
with real commands and numbers) so that Ludo understands what was built, and
**Ludo's article highlights the benefits** the project delivered, often as a
demo of it working, linking to Bob's for the theory. When writing about a finished project, decide which half
the text is.

Never cross them: a Bob article is not rewritten in Ludo's voice, and Ludo's
prose never borrows Bob's catchphrases. When a request does not say who
signs, the tag on the article decides. The skills are the source; the copies
under `~/.claude/skills/` on the console are symlinks to these files.

**Every article declares its use of AI.** The frontmatter field `ia` is
required by the content schema (`src/content.config.ts`), and the page shows a
notice at the top (`src/components/AiNotice.astro`): `aucune` (written without
AI, the 2019–2022 posts), `assistee` (Ludo, with `iaOutils` naming the tool,
e.g. `"Claude Code"`), or `redigee` (Bob, always). A missing field fails the
build, in both languages. Unless `ia` is `aucune`, `modele` is required too:
the model that wrote the text (Bob's brain of the day, or the first draft), a
key of `src/data/modeles.json` (add a new model there first); `inconnu` only
for old posts where it was never recorded. `modeleRelecture` (optional) names
a model that checked the facts without rewriting. The notice shows both.
The notice does not replace the credit in the text: a Ludo article about session work still names Claude Code and the models in
its opening.

A third skill, `cast`, is not a voice: it is the procedure for recording a
terminal cast **for real** (stage, take, sanitize with an on-screen check,
integrate, PR). Load it whenever a cast is to be recorded, redone or
published; the look itself is documented in `labo/asciicast-style.md`.

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

### The semantic index rebuilds itself during `npm run build`

Bob answers from `public/bob-vectors.json`, a semantic index of the corpus. The
build regenerates it (`--soft`) and the result is also committed, which is two
things for two reasons:

- **In the build**, so it cannot go stale silently. It used to be a manual step
  and the symptom of forgetting it misleads: Bob keeps LINKING a new article
  while unable to say a word about its content, so he looks like he knows it.
- **Committed**, so an unreachable Ollama is a loud warning and the previous
  index ships unchanged, instead of a failed deploy.

It is incremental — one new article re-embeds that article only — and it does
not rewrite the file when nothing changed, so a build never produces a spurious
2.4 MB diff.

Besides the prose collections, the index carries the bench's notes
(`src/data/banc-fiches.json`): one passage per model family and one per
provider, in both languages. They are read from that file at every build, so a
note added or edited there is indexed by the next build with nothing else to
touch.

Run `npm run embed` (no `--soft`) by hand when you want it to FAIL on a broken
embedding service, and commit the result so the fallback copy stays current.

The model (`bge-m3`) runs in the cluster on vega's RTX 3050 (k3s-iac `bge-m3/`,
llama.cpp, OpenAI API at `/v1/embeddings`). The build reaches it at
`https://embed.tptpt.in` from the in-cluster runner or any machine on the LAN.
From elsewhere, forward the port first:

```
kubectl port-forward -n bge-m3 svc/bge-m3 11435:80
npm run embed -- --host http://127.0.0.1:11435
```

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
