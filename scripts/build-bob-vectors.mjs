/**
 * Builds the semantic-search index Bob answers from.
 *
 * WHY: the chat grounding (src/pages/bob-grounding.json.ts) carries an INDEX of
 * the corpus — one line per article, title plus a description truncated to 80
 * characters. Bob can therefore name an article and link to it, but cannot
 * answer FROM it. The corpus itself is ~937 KB, about 354k tokens at the 2.65
 * chars/token this site measures, so it will never fit in a prompt. Retrieval
 * is the only way to put article *content* in front of the model.
 *
 * IT RUNS AS PART OF THE BUILD, and the artifact is committed as well. Both,
 * on purpose:
 *
 *   - Running it in the build is what keeps the index honest. Left as a manual
 *     step it went stale silently, and the symptom misleads — Bob keeps LINKING
 *     a new article while being unable to say a word about its content, so he
 *     looks like he knows it.
 *   - The committed copy is the fallback. With `--soft` (how the build calls
 *     it) an unreachable embedding server is a loud warning and the previous artifact
 *     ships unchanged, rather than a failed deploy.
 *
 * An earlier version of this comment argued the opposite — that embedding in
 * the build would couple a public deploy to the homelab. That was wrong on the
 * facts: the workflows run on `runs-on: [self-hosted, k3s]`, so the build
 * already happens INSIDE the lab and there is no runner at all when the cluster
 * is down. The only new dependency is the embedding server, and `--soft` covers
 * it.
 *
 * It is INCREMENTAL: chunks are keyed by a hash of their text, and unchanged
 * chunks keep their existing vector. Adding one article re-embeds that article
 * and nothing else. When nothing changed it does not rewrite the file at all,
 * so a build never produces a spurious diff.
 *
 * Usage:  node scripts/build-bob-vectors.mjs [--soft] [--host https://…]
 */
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * The embedding model (bge-m3) runs on vega's RTX 3050, served by llama.cpp in
 * the cluster (k3s-iac bge-m3/), and the build reaches it over the LAN at
 * embed.tptpt.in. Both the site's workflows (on the in-cluster runner) and a
 * laptop on the LAN resolve this name; from anywhere else, pass `--host`.
 *
 * It sat in bob's Ollama, beside the chat model, from 2026-09-15 to the move
 * to vega (2026-12): qwen4 at 256k context takes bob's three cards whole. The
 * GGUF is byte for byte the one Ollama served (sha256 daec91ff…) and the
 * vectors measured identical (cosine >= 0.99997), so the committed index stays
 * valid. The API is now OpenAI's (/v1/embeddings), which Ollama also speaks.
 *
 * Before that it lived in a cluster pod from 2026-09-12 to 2026-09-15, on a
 * card reserved for Kubernetes on worker5; game mode shut that node down, and
 * the site embeds the visitor's QUESTION on every request, so semantic search
 * went down for the length of a game — silently, since the health endpoint
 * does not test retrieval. vega has no game mode.
 */
const HOST = process.argv.includes("--host")
  ? process.argv[process.argv.indexOf("--host") + 1]
  : "https://embed.tptpt.in";
const MODEL = "bge-m3";
const OUT = "public/bob-vectors.json";
/** Build mode: a failure here must not take the deploy down with it. */
const SOFT = process.argv.includes("--soft");

/** Chunk size in characters. ~1200 keeps a whole argument together — a section
 *  with its example — while staying small enough that four of them fit in the
 *  prompt budget without crowding out the grounding. */
const TARGET_CHARS = 1200;
/** A code block is never split: a half-shown command is worse than none. */
const MAX_CHARS = 2600;

const COLLECTIONS = [
  { dir: "src/content/blog", lang: "fr", url: (slug) => `/blog/${slug}/` },
  { dir: "src/content/blog-en", lang: "en", url: (slug) => `/en/blog/${slug}/` },
  // Since 2026-12-22, everything else the site publishes as prose: Bob could
  // name these pages and say nothing of what is on them.
  { dir: "src/content/nouvelles", kind: "fil", lang: "fr", url: (slug) => `/nouvelles/${slug}/` },
  { dir: "src/content/nouvelles-en", kind: "fil", lang: "en", url: (slug) => `/en/nouvelles/${slug}/` },
  { dir: "src/content/casts", kind: "cast", lang: "fr", url: (slug) => `/casts/${slug}/` },
  { dir: "src/content/casts-en", kind: "cast", lang: "en", url: (slug) => `/en/casts/${slug}/` },
  { dir: "src/content/pages", kind: "page", lang: "fr", url: (slug) => `/${slug}/` },
];
// The bench's notes are not a collection of files: see fiches() below.

/** Frontmatter, for the four fields this needs. Deliberately not a YAML
 *  dependency: the shapes here are `key: "quoted"`, `key: bare` and
 *  `key: ["a", "b"]`, and a parser for exactly that is easier to trust than a
 *  general one that might reinterpret a title full of colons. */
function frontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return { data: {}, body: raw };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
    else if (v.startsWith("[")) {
      try { v = JSON.parse(v.replace(/'/g, '"')); } catch { /* leave as text */ }
    }
    data[kv[1]] = v;
  }
  return { data, body: raw.slice(m[0].length) };
}

/** MDX noise that means nothing to a reader and nothing to retrieval. */
function stripMdx(body) {
  return body
    .replace(/^import\s+.*$/gm, "")
    .replace(/^export\s+const\s+.*$/gm, "")
    .replace(/<\/?[A-Z][\w.]*(\s[^>]*)?\/?>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Split into blocks, never inside a fenced code block. */
function blocks(body) {
  const out = [];
  let buf = [];
  let fence = null;
  for (const line of body.split(/\r?\n/)) {
    const f = line.match(/^\s*(```+|~~~+)/);
    if (f && !fence) fence = f[1];
    else if (f && fence && line.trim().startsWith(fence)) fence = null;
    if (!fence && line.trim() === "") {
      if (buf.length) out.push(buf.join("\n").trim());
      buf = [];
    } else {
      buf.push(line);
    }
  }
  if (buf.length) out.push(buf.join("\n").trim());
  return out.filter(Boolean);
}

function chunk(body) {
  const out = [];
  let cur = "";
  for (const b of blocks(body)) {
    if (b.length > MAX_CHARS) {
      // A single oversized block (a long cast transcript, a big table) goes out
      // on its own rather than dragging a neighbour over the limit with it.
      if (cur) { out.push(cur); cur = ""; }
      out.push(b.slice(0, MAX_CHARS));
      continue;
    }
    if (cur && cur.length + b.length + 2 > TARGET_CHARS) {
      out.push(cur);
      // Overlap: carry the last paragraph so an idea split across the seam is
      // still retrievable from both sides.
      const tail = cur.split("\n\n").pop();
      cur = tail && tail.length < 400 ? `${tail}\n\n${b}` : b;
    } else {
      cur = cur ? `${cur}\n\n${b}` : b;
    }
  }
  if (cur) out.push(cur);
  return out;
}

const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

/** Unit-normalise, then quantise to int8. Cosine similarity between two
 *  normalised vectors is their dot product, and the dot product of the
 *  quantised pair ranks identically — so the Worker never needs floats. */
function quantise(vec) {
  let norm = Math.sqrt(vec.reduce((a, x) => a + x * x, 0)) || 1;
  const q = Buffer.alloc(vec.length);
  for (let i = 0; i < vec.length; i++) {
    const v = Math.round((vec[i] / norm) * 127);
    q[i] = Math.max(-127, Math.min(127, v)) & 0xff;
  }
  return q.toString("base64");
}

async function embed(texts) {
  const res = await fetch(`${HOST}/v1/embeddings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, input: texts }),
  });
  if (!res.ok) throw new Error(`embed ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = await res.json();
  // OpenAI shape: data[] carries its own index; order by it rather than trust
  // the array order.
  const vectors = (body.data ?? [])
    .slice()
    .sort((a, b) => a.index - b.index)
    .map((d) => d.embedding);
  if (vectors.length !== texts.length) {
    throw new Error(`embed returned ${vectors.length} vectors for ${texts.length} texts`);
  }
  return vectors;
}

const previous = existsSync(OUT)
  ? JSON.parse(await readFile(OUT, "utf8"))
  : { chunks: [] };
const known = new Map(previous.chunks.map((c) => [c.h, c.v]));

const pending = [];
const chunks = [];
for (const col of COLLECTIONS) {
  for (const file of (await readdir(col.dir)).filter((f) => /\.mdx?$/.test(f))) {
    const raw = await readFile(path.join(col.dir, file), "utf8");
    const { data, body } = frontmatter(raw);
    // Outside the blog the slug carries its kind: the Worker groups passages
    // by slug, and a cast named like the article it illustrates would
    // otherwise be read as one text.
    const id = file.replace(/\.mdx?$/, "");
    const slug = col.kind ? `${col.kind}:${id}` : id;
    const title = data.title ?? id;
    const pieces = chunk(stripMdx(body));
    pieces.forEach((text, i) => {
      // The title rides along in the embedded text: a chunk deep inside an
      // article rarely repeats what the article is about, and without it the
      // vector drifts away from the question that names the subject.
      const embedded = `${title}\n\n${text}`;
      const h = hash(embedded);
      const entry = {
        h,
        slug,
        lang: col.lang,
        title,
        url: col.url(id),
        date: String(data.pubDate ?? "").slice(0, 10),
        i,
        text,
      };
      chunks.push(entry);
      if (!known.has(h)) pending.push({ entry, embedded });
    });
  }
}

/**
 * The bench's notes (src/data/banc-fiches.json): what each model is, who makes
 * it, under which licence. Added 2026-12-25. The grounding gives Bob the
 * bench's figures and a link to every model's page, and nothing of this: asked
 * « c'est qui qui fait Qwen ? » or « sous quelle licence ? » he could point at
 * /banc/fournisseurs/ and say no more.
 *
 * One passage per model family and one per provider, in both languages, built
 * from the same fields the pages show (BancModele, BancFournisseurs). They are
 * data, so there is no prose to cut: each is one chunk, written as sentences
 * because that is what both the embedding and the model read best.
 *
 * Read from the committed files, never from the live bench: the notes exist
 * only here, and the names are the build's fallback copy, which is enough for
 * a title. The date is the day the cards were read (`lu`).
 */
async function fiches() {
  const data = JSON.parse(await readFile("src/data/banc-fiches.json", "utf8"));
  const names = JSON.parse(await readFile("src/data/banc-modeles.json", "utf8"));
  const out = [];
  const families = (provider) =>
    Object.entries(data.modeles).filter(([, f]) => f.fournisseur === provider).map(([id]) => id).sort();
  for (const lang of ["fr", "en"]) {
    const en = lang === "en";
    const base = en ? "/en/banc/" : "/banc/";
    for (const [id, f] of Object.entries(data.modeles)) {
      const p = data.fournisseurs[f.fournisseur];
      const l = data.licences[f.licence];
      const official = names[id]?.nom;
      const lines = [
        en ? f.en : f.fr,
        official && (en
          ? `Official name: ${official}, published on Hugging Face as ${names[id].depot}.`
          : `Nom officiel : ${official}, publié sur Hugging Face sous ${names[id].depot}.`),
        p && (en ? `Made by ${p.nom} (${p.famille} family).` : `Fait par ${p.nom} (famille ${p.famille}).`),
        l && (en ? `Licence: ${l.nom_en ?? l.nom}. ${l.en}` : `Licence : ${l.nom}. ${l.fr}`),
      ];
      out.push({
        slug: `banc:${id}`,
        lang,
        title: en ? `${id} on the bench: what this model is` : `${id} au banc d'essai : ce qu'est ce modèle`,
        url: `${base}${id}/`,
        text: lines.filter(Boolean).join("\n\n"),
      });
    }
    for (const [id, p] of Object.entries(data.fournisseurs)) {
      const models = families(id);
      const lines = [
        en ? p.en : p.fr,
        models.length && (en ? `Its models in the bench's notes: ${models.join(", ")}.` : `Ses modèles dans les fiches du banc : ${models.join(", ")}.`),
        en
          ? `Official pages: ${[p.site, p.hf].filter(Boolean).join(" and ")}.`
          : `Pages officielles : ${[p.site, p.hf].filter(Boolean).join(" et ")}.`,
      ];
      out.push({
        slug: `fournisseur:${id}`,
        lang,
        title: en ? `${p.nom}, who makes ${p.famille}` : `${p.nom}, qui fait ${p.famille}`,
        url: `${base}fournisseurs/`,
        text: lines.filter(Boolean).join("\n\n"),
      });
    }
  }
  return out.map((e) => ({ ...e, date: data.lu }));
}

for (const f of await fiches()) {
  const embedded = `${f.title}\n\n${f.text}`;
  const h = hash(embedded);
  const entry = { h, slug: f.slug, lang: f.lang, title: f.title, url: f.url, date: f.date, i: 0, text: f.text };
  chunks.push(entry);
  if (!known.has(h)) pending.push({ entry, embedded });
}

console.log(`${chunks.length} chunks, ${pending.length} to embed`);
const BATCH = 16;
try {
  for (let i = 0; i < pending.length; i += BATCH) {
    const slice = pending.slice(i, i + BATCH);
    const vectors = await embed(slice.map((p) => p.embedded));
    slice.forEach((p, j) => known.set(p.entry.h, quantise(vectors[j])));
    process.stdout.write(`\r  ${Math.min(i + BATCH, pending.length)}/${pending.length}`);
  }
  if (pending.length) process.stdout.write("\n");
} catch (e) {
  // Nothing is written on a partial run: chunks that never got a vector would
  // serialise as undefined and the artifact would be quietly corrupt. The
  // committed copy is complete and stale, which is strictly better than
  // published and broken.
  if (!SOFT) throw e;
  console.warn(`\n!! bob-vectors: cannot embed (${e.message}).`);
  console.warn(`!! THE SEMANTIC INDEX STAYS THE COMMITTED ONE — Bob will be able to link`);
  console.warn(`!! new articles without being able to talk about them. Run \`npm run embed\``);
  console.warn(`!! again once bge-m3 is reachable (embed.tptpt.in), then commit ${OUT}.`);
  process.exit(0);
}

const dim = Buffer.from(known.values().next().value, "base64").length;
const fresh = chunks.map((c) => ({ ...c, v: known.get(c.h) }));

// Nothing changed? Leave the file alone. Rewriting it would only bump
// `generated`, and a 2.4 MB diff that means nothing is a diff people stop
// reading.
const unchanged =
  previous.model === MODEL &&
  previous.chunks.length === fresh.length &&
  previous.chunks.every((c, i) => c.h === fresh[i].h && c.v === fresh[i].v);
if (unchanged) {
  console.log(`${OUT} already up to date — ${chunks.length} chunks, nothing to write`);
} else {
  const artifact = { model: MODEL, dim, generated: new Date().toISOString(), chunks: fresh };
  const json = JSON.stringify(artifact);
  await writeFile(OUT, json);
  console.log(`wrote ${OUT} — ${chunks.length} chunks, ${dim} dimensions, ${(Buffer.byteLength(json) / 1e6).toFixed(2)} MB`);
}
