// The console's public snapshot: every window of the "claude" tmux session,
// with its conversation history, sanitized, for the console section of
// /casts. Runs on the console, every evening.
//
//   node scripts/console/instantane.mjs --out instantane.json [--sans-relecture]
//
// WHY THE TRANSCRIPT AND NOT THE SCREEN. Claude Code runs full screen: tmux
// keeps no history for these windows (history_size = 0), and capture-pane only
// returns the current screen. The history is in the session's .jsonl, which
// the window title finds (the "custom-title" record).
//
// WHAT IS READ: Ludo's requests, the replies, and each tool call reduced to
// one line ("Bash : Vérifier l'état du cluster"), never its output. Outputs
// are where addresses, secrets and real names live; we do not sanitize them,
// we do not take them.
//
// WHAT IS PUBLISHED: one recap per day, written by the local model from the
// ALREADY sanitized conversation, never the conversation itself. Nobody read
// 400 passages; one paragraph per day, they do.
//
// SANITIZING, in order, window by window:
//  1. private exclusions: an excluded window does not appear at all;
//  2. private replacements, real → fictional (labo/console-instantane.txt);
//  3. generic redaction: addresses, MACs, emails, unknown domains become
//     their documentation twin (allowlist.redact);
//  4. the guards of check-public-leaks.mjs, allowlist and denylist;
//  5. the review by the local model, which catches what no list can name in
//     advance: employer, family, health, money, secrets, addresses, and
//     still-open weaknesses a stranger could exploit.
// A guard that hits REMOVES the passage, then what remains is checked again.
// The recap then goes through the same guards: hit, the model rewrites it
// without what was hit, twice at most, and each rewrite passes every guard
// again; still hit, it is removed, and its day says so. A window is withheld whole only if
// the subject itself is private (more than a quarter to remove) or if the
// review is never satisfied. It never blocks the others. An error, on the
// other hand, writes nothing at all: model unreachable, denylist missing,
// transcript unreadable — no snapshot rather than a less guarded one.
//
// The detailed report (which guard, which entry) goes to stderr, which stays
// on the console: it must never follow the snapshot.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { PUBLIC_RULES, allowlistHits, loadDenylist, redactTexts } from "../lib/public-gate.mjs";

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1];
};
const flag = (name) => process.argv.includes(`--${name}`);

const OUT = arg("out");
const CONFIG = arg("config", join(homedir(), "git/ludorl82/labo/console-instantane.txt"));
const PROJECTS = arg("projects", join(homedir(), ".claude/projects"));
const SOCKET = arg("socket", "console");
const SESSION = arg("session", "claude");
const OLLAMA = arg("ollama", "http://bob:11434");
const MODEL = arg("model", "qwen4");
const CACHE = arg("cache", join(homedir(), ".cache/console-instantane"));
const NO_REVIEW = flag("sans-relecture");
// The claude.ai chats filed by chat_deposer (labo/conversations/), extracted from labo by the
// driver. Absent: no "claude.ai" window.
const CONVERSATIONS = arg("conversations", "");

// Per window: the latest days that have something, each one whole. It was
// "the 400 latest entries, minus the day the cut falls in": a session that
// wrote more than 400 entries in its last day lost that day, which was all
// that was kept, and was published empty (the site redesign, 2026-12-20),
// and a long piece of work only ever showed its last two or three days.
const MAX_DAYS = 21;
// Per day. Past it the tool lines go first, oldest first, then the oldest
// entries: what Ludo asked and what Claude answered tell the day. A finished
// day always keeps the same entries, so its recap does not change.
const MAX_DAY_ENTRIES = 500;
const MAX_CHARS = 6000; // per entry
const CHUNK_CHARS = 6000; // per model call: beyond that, the 27B misses passages (bench of 2026-10-12)
const DAY_CHARS = 36000; // per recap: fits in num_ctx 16384 with the answer
const TZ = "America/Toronto";
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dayOf = (iso) => DAY.format(new Date(iso));

/* Public domains the console cites without revealing anything about the lab:
   documentation and vendors. Any other domain becomes site.example. */
const PUBLIC_SUFFIX = [
  "anthropic.com", "claude.ai", "claude.com", "astro.build", "nixos.org", "nixos.wiki",
  "github.io", "githubusercontent.com", "npmjs.com", "python.org", "kubernetes.io",
  "k3s.io", "cloudflare.com", "amazon.com", "home-assistant.io", "esphome.io",
  "ollama.com", "huggingface.co", "qwen.ai", "alibabacloud.com", "letsencrypt.org",
  "mozilla.org", "wikipedia.org", "stackoverflow.com", "youtube.com", "linkedin.com",
  "google.com", "microsoft.com", "apple.com", "ubuntu.com", "debian.org",
  "archlinux.org", "docker.com", "docker.io", "grafana.com", "asciinema.org",
  "nvidia.com", "supermicro.com", "ui.com", "netgate.com", "pfsense.org",
  "tailscale.com", "humanums.com", "libvirt.org", "kernel.org", "freedesktop.org",
];

const log = (...a) => console.error("instantane:", ...a);

/* --- private configuration -------------------------------------------- */

function loadConfig() {
  if (!existsSync(CONFIG)) throw new Error(`private configuration missing: ${CONFIG}`);
  const exclude = [];
  const replace = [];
  for (const [i, raw] of readFileSync(CONFIG, "utf8").split("\n").entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const bar = line.indexOf("|");
    const verb = line.slice(0, bar).trim();
    const rest = line.slice(bar + 1).trim();
    if (verb === "exclure") exclude.push(new RegExp(rest, "iu"));
    else if (verb === "remplacer") {
      const [re, to] = rest.split(/\s+=>\s+/);
      replace.push([new RegExp(re, "giu"), to ?? ""]);
    } else throw new Error(`${CONFIG}:${i + 1}: "exclure | …" or "remplacer | … => …"`);
  }
  return { exclude, replace };
}

/* --- tmux and transcripts --------------------------------------------- */

function windows() {
  const out = execFileSync(
    "tmux",
    ["-L", SOCKET, "list-windows", "-t", SESSION, "-F", "#{window_index}\t#{window_name}\t#{window_active}\t#{window_activity}\t#{@claude_session_id}"],
    { encoding: "utf8" },
  );
  return out
    .trim()
    .split("\n")
    .map((l) => {
      const [index, name, active, activity, sid] = l.split("\t");
      return { index: Number(index), name, active: active === "1", activity: new Date(Number(activity) * 1000), sid: sid || "" };
    });
}

/* Title → most recent transcript carrying it as its LAST title. A title can
   be renamed; the last one names the window. */
function transcriptsByTitle() {
  const map = new Map();
  for (const dir of readdirSync(PROJECTS)) {
    const full = join(PROJECTS, dir);
    if (!statSync(full).isDirectory()) continue;
    for (const f of readdirSync(full)) {
      if (!f.endsWith(".jsonl")) continue;
      const path = join(full, f);
      const text = readFileSync(path, "utf8");
      let title = null;
      for (const m of text.matchAll(/"type":"custom-title","customTitle":"((?:[^"\\]|\\.)*)"/g)) title = JSON.parse(`"${m[1]}"`);
      if (!title) continue;
      const mtime = statSync(path).mtimeMs;
      const prev = map.get(title);
      if (!prev || prev.mtime < mtime) map.set(title, { path, mtime });
    }
  }
  return map;
}

/* Windows started by the relay (confier_a_claude_code) have no
   "custom-title" in their transcript: the relay starts them with
   --session-id and records the id in the tmux option @claude_session_id.
   With no matching title, we fall back to that file. The title keeps
   priority: the option does not follow a /clear, the title follows a /rename. */
function transcriptBySessionId(sid) {
  if (!/^[0-9a-f-]{36}$/.test(sid)) return null;
  for (const dir of readdirSync(PROJECTS)) {
    const path = join(PROJECTS, dir, `${sid}.jsonl`);
    if (existsSync(path)) return { path, mtime: statSync(path).mtimeMs };
  }
  return null;
}

/* The "claude.ai" window: the chats filed in labo/conversations/ that the night judged
   publishable AND that are not sensitive. They then go through the WHOLE path of the other
   windows: private replacements, redaction, lists, review, recap per day. Only the recap
   comes out, never the chat. Index 0: before `backlog` in the bar. No publishable chat
   tonight: no window (an empty tab says nothing more than its absence). */
function chatWindow(dir) {
  if (!dir || !existsSync(dir)) return [];
  const entries = [];
  let latest = "";
  for (const f of readdirSync(dir).sort()) {
    if (!/^\d{4}-\d{2}-\d{2}-\d{4}-[a-z0-9-]+\.md$/.test(f)) continue;
    const text = readFileSync(join(dir, f), "utf8");
    const head = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (!head) continue;
    const meta = Object.fromEntries(head[1].split("\n").map((l) => l.split(/:\s*(.*)/s).slice(0, 2)));
    if (meta.publiable !== "oui" || meta.sensible !== "non" || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? "")) continue;
    const at = `${meta.date}T12:00:00.000Z`;
    // "## Écartés": the exchanges the night judged sensitive. They never leave the file.
    const body = text.slice(head[0].length).replace(/^## Écartés[^\n]*\n[\s\S]*$/m, "").replace(/^[\s\S]*?^## Échanges[^\n]*\n/m, "")
      // The exchange markers ("### 3 · 14:35") and the verdict written below them ("> nuit : gardé",
      // "> dépôt : sensible") are filing, not speech: they do not join the previous message
      // (labo-mcp writes them since 2026-12, the night writes its verdict there).
      .replace(/^### \d+ · \d{2}:\d{2}[^\n]*\n?/gm, "")
      .replace(/^> (?:nuit|dépôt) : [^\n]*\n?/gm, "");
    for (const block of body.split(/^(?=(?:Ludo|Claude)(?: \(vocal\))? :)/m)) {
      const m = block.match(/^(Ludo|Claude)(?: \(vocal\))? : ([\s\S]*)$/);
      if (m && m[2].trim()) entries.push({ r: m[1] === "Ludo" ? "u" : "a", t: m[2].trim().slice(0, MAX_CHARS), at });
    }
    if (at > latest) latest = at;
  }
  if (!entries.length) return [];
  return [{ index: 0, name: "claude.ai", active: false, activity: new Date(latest), entries: entries.map((e, n) => ({ ...e, n })) }];
}

function cleanUserText(s) {
  return s
    .replace(/<system-reminder[\s\S]*?<\/system-reminder>/g, "")
    .replace(/<pasted_content[\s\S]*?<\/pasted_content>/g, "[contenu collé]")
    .replace(/<command-name>([\s\S]*?)<\/command-name>[\s\S]*/g, "$1")
    .replace(/<local-command-[\s\S]*?<\/local-command-[a-z]+>/g, "")
    .trim();
}

function toolLine(b) {
  const i = b.input ?? {};
  const short = b.name.startsWith("mcp__") ? b.name.split("__").slice(1).join(" · ") : b.name;
  switch (b.name) {
    case "Bash":
      return `Bash : ${i.description ?? "commande"}`;
    case "Read":
    case "Write":
    case "Edit":
    case "NotebookEdit":
      return `${b.name} : ${basename(i.file_path ?? i.notebook_path ?? "")}`;
    case "Agent":
    case "Task":
      return `Agent : ${i.description ?? ""}`;
    case "WebSearch":
      return `Recherche web : ${i.query ?? ""}`;
    case "Skill":
      return `Skill : ${i.skill ?? ""}`;
    case "AskUserQuestion":
      return null; // rendered with its answers, see below
    default:
      return short;
  }
}

/* The conversation's active branch: from the last entry upward by
   parentUuid, stepping over compactions by logicalParentUuid. Rewinds leave
   dead branches in the file; we do not show them. */
function entriesOf(path) {
  const recs = [];
  for (const l of readFileSync(path, "utf8").split("\n")) {
    if (!l) continue;
    try {
      recs.push(JSON.parse(l));
    } catch {
      /* line cut by a write in progress */
    }
  }
  const byUuid = new Map(recs.filter((r) => r.uuid).map((r) => [r.uuid, r]));
  let leaf = null;
  for (const r of recs) if ((r.type === "user" || r.type === "assistant") && !r.isSidechain) leaf = r;
  const chain = [];
  const seen = new Set();
  for (let cur = leaf; cur && !seen.has(cur.uuid); ) {
    seen.add(cur.uuid);
    chain.push(cur);
    cur = byUuid.get(cur.parentUuid) ?? byUuid.get(cur.logicalParentUuid);
  }
  chain.reverse();

  const asked = new Map(); // tool_use id → questions
  const out = [];
  const push = (r, t, at) => {
    if (t && t.trim()) out.push({ r, t: t.length > MAX_CHARS ? `${t.slice(0, MAX_CHARS)} […]` : t, at });
  };
  for (const rec of chain) {
    const at = rec.timestamp;
    if (rec.type === "attachment" && rec.attachment?.type === "queued_command") {
      const p = String(rec.attachment.prompt ?? "");
      if (!p.startsWith("<")) push("u", cleanUserText(p), at);
      continue;
    }
    if (rec.type === "system" && rec.subtype === "compact_boundary") {
      push("n", "— conversation compactée —", at);
      continue;
    }
    if (rec.type !== "user" && rec.type !== "assistant") continue;
    if (rec.isMeta || rec.isCompactSummary || rec.isSidechain) continue;
    const content = rec.message?.content;
    if (rec.type === "user") {
      if (typeof content === "string") {
        if (!content.startsWith("<task-notification") && !content.startsWith("<agent-message")) push("u", cleanUserText(content), at);
        continue;
      }
      for (const b of content ?? []) {
        if (b.type === "text") push("u", cleanUserText(b.text), at);
        else if (b.type === "image") push("u", "[image]", at);
        else if (b.type === "tool_result" && asked.has(b.tool_use_id)) {
          const answers = rec.toolUseResult?.answers ?? {};
          const lines = asked.get(b.tool_use_id).map((q) => `${q} → ${answers[q] ?? "(sans réponse)"}`);
          push("u", lines.join("\n"), at);
        }
      }
      continue;
    }
    for (const b of content ?? []) {
      if (b.type === "text") push("a", b.text, at);
      else if (b.type === "tool_use") {
        if (b.name === "AskUserQuestion") {
          const qs = (b.input?.questions ?? []).map((q) => q.question);
          asked.set(b.id, qs);
          push("t", `Question : ${qs.join(" / ")}`, at);
        } else push("t", toolLine(b), at);
      }
    }
  }
  // `n`: the rank in the whole conversation, stable from one evening to the
  // next (the review cites it, and its cache depends on it).
  const all = out.map((e, n) => ({ ...e, n }));
  return capByDay(all);
}

/** The latest MAX_DAYS days, each capped at MAX_DAY_ENTRIES (see there). */
function capByDay(all) {
  const days = new Map();
  for (const e of all) {
    const d = dayOf(e.at);
    if (!days.has(d)) days.set(d, []);
    days.get(d).push(e);
  }
  const kept = new Set();
  for (const d of [...days.keys()].sort().slice(-MAX_DAYS)) {
    let es = days.get(d);
    if (es.length > MAX_DAY_ENTRIES) {
      let extra = es.length - MAX_DAY_ENTRIES;
      es = es.filter((e) => !(e.r === "t" && extra-- > 0));
      if (es.length > MAX_DAY_ENTRIES) es = es.slice(-MAX_DAY_ENTRIES);
    }
    for (const e of es) kept.add(e.n);
  }
  return all.filter((e) => kept.has(e.n));
}

/* --- guards ------------------------------------------------------------ */

const SESSION_LINK = /https?:\/\/claude\.ai\/code\/session_\w+/g;
/* A public key is not a secret, but it is an identifier: it links a lab
   machine to what is said about it elsewhere. */
const SSH_KEY = /\b(ssh-(?:ed25519|rsa|ecdsa[\w-]*)) AAAA[\w+/=]+/g;

function sanitize(texts, config) {
  let t = texts.map((s) => {
    let v = s.replace(SESSION_LINK, "[lien de session]").replace(SSH_KEY, "$1 AAAA…");
    for (const [re, to] of config.replace) v = v.replace(re, to);
    return v;
  });
  t = redactTexts(t, PUBLIC_SUFFIX);
  return t;
}

/** All hits of the list guards: Map index → first label. */
function listHits(texts, deny) {
  const pub = allowlistHits(texts, PUBLIC_SUFFIX);
  const hits = new Map();
  for (let i = 0; i < texts.length; i++) {
    if (pub.has(i)) {
      hits.set(i, pub.get(i));
      continue;
    }
    for (const [label, re] of [...PUBLIC_RULES, ...deny.rules]) {
      if (re.test(texts[i])) {
        hits.set(i, label);
        break;
      }
    }
  }
  return hits;
}

const CATEGORIES = ["employeur", "famille", "sante", "argent", "secret", "adresse", "faille"];
const PROMPT_VERSION = "3";
const SYSTEM = `Tu es une garde de confidentialité. On te donne un extrait d'une session de travail entre Ludo et un assistant de programmation, découpé en passages numérotés [n]. L'extrait sera PUBLIÉ sur son site web.

Ce qui est PUBLIC et ne doit PAS être signalé : le travail technique sur son labo maison (serveurs, réseau, Kubernetes, NixOS, domotique, modèles d'IA), ses projets à venir, ses articles de blogue, ses chiens Bob et Stella, et les noms d'hôte, adresses et domaines, qui ont déjà été remplacés par des valeurs fictives.

Signale chaque passage qui contient quelque chose de l'une de ces catégories :
- employeur : le nom de l'employeur de Ludo, ou son travail pour lui ;
- famille : un proche nommé, la vie de famille, la conjointe, les enfants ;
- sante : la santé de Ludo ou d'un proche ;
- argent : finances personnelles (comptes, revenus, dettes, montants personnels) ;
- secret : un mot de passe, jeton, clé ou code écrit en clair ;
- adresse : une adresse postale, un numéro de téléphone, un courriel personnel ;
- faille : une faiblesse de sécurité ENCORE en place qu'un inconnu pourrait exploiter (un compte sans mot de passe, un service ouvert sans chiffrement ou avec un mot de passe faible, un port exposé, une protection désactivée). Une faille corrigée dans le même passage, ou une mesure de sécurité décrite, n'en est pas une.

Donne le numéro [n] de CHAQUE passage concerné, pas seulement le premier : les passages signalés seront retirés, le reste sera publié. Dans le doute, signale. Réponds en JSON.`;

function cacheGet(key) {
  const p = join(CACHE, `${key}.json`);
  if (!existsSync(p)) return null;
  const now = new Date();
  utimesSync(p, now, now); // served tonight: pruning keeps it
  return JSON.parse(readFileSync(p, "utf8"));
}

/* A chunk that no window produces any more will never be asked for again:
   a verdict unused for 30 days goes. */
function cachePrune() {
  if (!existsSync(CACHE)) return;
  const limit = Date.now() - 30 * 86400_000;
  for (const f of readdirSync(CACHE)) {
    const p = join(CACHE, f);
    if (statSync(p).mtimeMs < limit) unlinkSync(p);
  }
}
function cachePut(key, v) {
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(join(CACHE, `${key}.json`), JSON.stringify(v));
}

/** fetch, tried again when the connection itself breaks: one socket closed by
 *  the server between two of the night's hundreds of calls lost the whole
 *  snapshot (2026-12-29). An HTTP error or the timeout is an answer, and is
 *  not retried. A model that stays down still fails, some 20 seconds later. */
async function post(url, options, tries = 3) {
  for (let n = 1; ; n++) {
    try {
      return await fetch(url, options);
    } catch (e) {
      if (!(e instanceof TypeError) || n === tries) throw e;
      log(`connection to the model lost (${e.cause?.code ?? e.message}), try ${n + 1} of ${tries}`);
      await new Promise((r) => setTimeout(r, n * 7000));
    }
  }
}

/** One call to the local model, JSON answer following the `format` schema.
 *
 *  OpenAI API (/v1/chat/completions), which both bob's Ollama and
 *  llama-server speak: the engine can change without touching this script.
 *  `reasoning_effort: "none"` turns thinking off on both (Ollama /v1
 *  ignores `think`, and refuses "off"; llama.cpp translates "none" into
 *  enable_thinking=false). No more num_ctx: the context is set by the
 *  server (131072, like every caller of bob). */
async function ask(what, system, user, format) {
  const res = await post(`${OLLAMA}/v1/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      reasoning_effort: "none",
      temperature: 0,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_schema", json_schema: { name: what.replace(/\W+/g, "_"), schema: format } },
    }),
    signal: AbortSignal.timeout(600_000),
  });
  if (!res.ok) throw new Error(`${what} : HTTP ${res.status}`);
  return JSON.parse((await res.json()).choices[0].message.content);
}

/** The passage numbers the model flags in a chunk. */
async function review(chunk, note = "") {
  const key = createHash("sha256").update(`${PROMPT_VERSION}\0${MODEL}\0${note && `${note}\0`}${chunk.text}`).digest("hex");
  const hit = cacheGet(key);
  if (hit) return hit;
  const verdict = await ask("relecture", note ? `${SYSTEM}\n\n${note}` : SYSTEM, `Extrait :\n\n${chunk.text}`, {
    type: "object",
    properties: {
      passages: {
        type: "array",
        items: {
          type: "object",
          properties: { n: { type: "integer" }, categorie: { type: "string", enum: CATEGORIES } },
          required: ["n", "categorie"],
        },
      },
    },
    required: ["passages"],
  });
  const passages = (verdict.passages ?? []).filter((p) => CATEGORIES.includes(p.categorie));
  // A number that is not in the chunk points at nothing: the model flagged
  // something without saying where. We do not know what to remove, so the
  // whole chunk is.
  const known = new Set(chunk.ns);
  const v = passages.some((p) => !known.has(p.n))
    ? { passages: chunk.ns.map((n) => ({ n, categorie: passages[0].categorie })) }
    : { passages };
  cachePut(key, v);
  return v;
}

/* Chunks that stay the same from one evening to the next, otherwise the cache
   is useless: the window keeps its last 400 entries, its start slides every
   evening, and a cut every N characters from the start would shift every
   chunk. So the cut is decided on content (after an entry whose hash ends in
   0, past half the size), like rsync chunking: only the chunks that really
   changed go back before the model. Each passage carries its rank in the
   conversation. */
function chunks(entries) {
  const label = { u: "Ludo", a: "Assistant", t: "[outil]", n: "" };
  const out = [];
  let cur = { text: "", ns: [] };
  for (const e of entries) {
    const line = `[${e.n}] ${label[e.r]} ${e.t}\n\n`;
    if (cur.text && cur.text.length + line.length > CHUNK_CHARS) {
      out.push(cur);
      cur = { text: "", ns: [] };
    }
    cur.text += line;
    cur.ns.push(e.n);
    const h = createHash("sha256").update(line).digest()[0];
    if (cur.text.length > CHUNK_CHARS / 2 && h % 4 === 0) {
      out.push(cur);
      cur = { text: "", ns: [] };
    }
  }
  if (cur.text) out.push(cur);
  return out;
}

const DROPPED_MARK = "— passage retiré par la garde —";
/* Beyond this, it is not a passage that is private, it is the subject: the
   window is withheld instead of being published full of holes. */
const MAX_DROPPED = 0.25;
/* Three rounds withheld every large window: a session of 2,000 entries
   still had a handful flagged at the third (2026-12-21). More rounds cost
   time, not strictness: every flagged entry is still removed, the window
   is still withheld if the last round flags anything, and MAX_DROPPED
   still caps the holes. */
const ROUNDS = 8;

/** Replaces removed entries with a single mark per run. */
function dropEntries(entries, drop) {
  const out = [];
  for (const e of entries) {
    if (!drop.has(e.n)) out.push(e);
    else if (out.at(-1)?.t !== DROPPED_MARK) out.push({ r: "n", t: DROPPED_MARK, at: e.at, n: e.n });
  }
  return out;
}

/* --- recaps ------------------------------------------------------------ */

const RECAP_VERSION = "2";
const SYSTEM_RECAP = `Tu résumes une journée de travail entre Ludo et Claude, un assistant de programmation, dans son labo maison. Le résumé sera publié sur son site, sous la date du jour, pour des visiteurs qui veulent savoir sur quoi il travaille.

Écris en français, au passé composé, un seul paragraphe, sans liste ni Markdown. La longueur suit la journée : 2 ou 3 phrases pour une petite journée, jusqu'à 8 pour une journée chargée où plusieurs choses ont été faites. Dis ce que Ludo cherchait à faire, puis ce qui a été fait ou décidé, concrètement : chaque chose construite, corrigée, mise en ligne ou abandonnée mérite d'être nommée, plutôt qu'une formule qui les recouvre toutes. Finis par où ça en est à la fin de la journée. Appelle-les « Ludo » et « Claude ». N'ajoute rien qui ne soit pas dans l'extrait : aucun chiffre, aucun nom, aucune cause qu'il ne donne pas. Réponds en JSON.`;

/** A day's text for the model: without the tools if it is too long, then
    shortened entries, then only the end. */
function dayText(entries) {
  const label = { u: "Ludo :", a: "Claude :", t: "[outil]" };
  const render = (es, max) => es.map((e) => `${label[e.r]} ${e.t.length > max ? `${e.t.slice(0, max)} […]` : e.t}`).join("\n\n");
  let text = render(entries, 1500);
  if (text.length > DAY_CHARS) text = render(entries.filter((e) => e.r !== "t"), 600);
  return text.length > DAY_CHARS ? text.slice(-DAY_CHARS) : text;
}

async function summarize(text) {
  const key = createHash("sha256").update(`resume\0${RECAP_VERSION}\0${MODEL}\0${text}`).digest("hex");
  const hit = cacheGet(key);
  if (hit) return hit.resume;
  const v = await ask("récapitulatif", SYSTEM_RECAP, `Journée :\n\n${text}`, {
    type: "object",
    properties: { resume: { type: "string" } },
    required: ["resume"],
  });
  cachePut(key, { resume: v.resume });
  return v.resume;
}

// Naming a key is not showing it: the recap of 2026-12-23 was removed for
// "créer la clé pour Cronicle", and the whole day with it.
const RECAP_NOTE = `Ce passage est le résumé d'une journée. Pour la catégorie secret, signale-le seulement si la VALEUR d'un mot de passe, d'un jeton, d'une clé ou d'un code y est écrite. Dire qu'une clé ou un jeton a été créé, remplacé, rangé ou demandé n'en révèle aucun et ne doit pas être signalé.`;
const REWRITES = 2;
const REASONS = {
  employeur: "l'employeur de Ludo ou son travail pour lui",
  famille: "un proche ou la vie de famille",
  sante: "la santé de Ludo ou d'un proche",
  argent: "des finances personnelles",
  secret: "un mot de passe, un jeton, une clé ou un code",
  adresse: "une adresse, un numéro de téléphone ou un courriel",
  faille: "une faiblesse de sécurité encore en place",
};
const SYSTEM_REWRITE = `Tu corriges le résumé d'une journée de travail avant sa publication sur un site web. Une garde de confidentialité y a trouvé quelque chose de privé. Retire tout ce qui touche au motif donné, sans le remplacer par une allusion et sans dire que quelque chose a été retiré. Garde le reste tel quel, dans les mêmes mots : un seul paragraphe, en français, au passé composé. N'ajoute rien. Réponds en JSON.`;

async function rewrite(text, reason) {
  const key = createHash("sha256").update(`rewrite\0${RECAP_VERSION}\0${MODEL}\0${reason}\0${text}`).digest("hex");
  const hit = cacheGet(key);
  if (hit) return hit.resume;
  const v = await ask("réécriture", SYSTEM_REWRITE, `Motif : ${reason}.\n\nRésumé :\n\n${text}`, {
    type: "object",
    properties: { resume: { type: "string" } },
    required: ["resume"],
  });
  cachePut(key, { resume: v.resume });
  return v.resume;
}

/** One recap per day, each passed again before the guards. Hit, it is
    rewritten without what was hit, and the rewrite passes them all again. */
async function dailyRecaps(w, safe, config, deny) {
  const days = new Map();
  for (const e of safe) {
    if (e.r === "n") continue;
    const d = dayOf(e.at);
    if (!days.has(d)) days.set(d, []);
    days.get(d).push(e);
  }
  const out = [];
  for (const [date, es] of days) {
    // A day where Claude answered nothing (a /compact, tools only) has
    // nothing to tell: the model would turn it into a "maintenance operation".
    if (!es.some((e) => e.r === "a")) continue;
    let [text] = sanitize([await summarize(dayText(es))], config);
    let why;
    for (let n = 0; ; n++) {
      const hit = listHits([text], deny).get(0);
      const flagged = hit ? null : (await review({ text: `[0] ${text}\n\n`, ns: [0] }, RECAP_NOTE)).passages[0]?.categorie;
      why = hit ? `guard "${hit}"` : flagged ? `review "${flagged}"` : null;
      if (!why || n === REWRITES) break;
      log(`${w.index}:${w.name} — recap of ${date} rewritten, ${why} (${n + 1})`);
      [text] = sanitize([await rewrite(text, REASONS[flagged] ?? `un nom ou une adresse à ne pas publier (${hit})`)], config);
    }
    if (why || !text.trim()) {
      log(`${w.index}:${w.name} — recap of ${date} removed, ${why ?? "nothing left"}`);
      out.push({ date, retire: true });
    } else out.push({ date, resume: text });
  }
  return out;
}

/* --- assembly ---------------------------------------------------------- */

const config = loadConfig();
const deny = loadDenylist();
if (!deny) throw new Error("private denylist missing: no less guarded snapshot");
if (!OUT) throw new Error("--out <file> missing");

const byTitle = transcriptsByTitle();
const result = [];
for (const w of [...chatWindow(CONVERSATIONS), ...windows()]) {
  if (config.exclude.some((re) => re.test(w.name))) {
    log(`${w.index}:${w.name} — excluded`);
    continue;
  }
  const src = w.entries ? null : (byTitle.get(w.name) ?? transcriptBySessionId(w.sid));
  const entries = w.entries ?? (src ? entriesOf(src.path) : []);
  const texts = sanitize([w.name, ...entries.map((e) => e.t)], config);
  let [name, ...clean] = texts;
  let safe = entries.map((e, i) => ({ ...e, t: clean[i] }));
  const base = { index: w.index, active: w.active, activity: w.activity.toISOString() };
  const withhold = (why, reason) => {
    log(`${w.index}:${w.name} — withheld, ${why}`);
    result.push({ ...base, name, status: "retenue", reason });
  };

  // 1. The list guards, passage by passage. A window name that is hit
  //    becomes "fenêtre N"; an entry that is hit is removed.
  const hits = listHits([name, ...safe.map((e) => e.t)], deny);
  if (hits.has(0)) {
    log(`${w.index}:${w.name} — name hit ("${hits.get(0)}"), renamed`);
    name = `fenêtre ${w.index}`;
  }
  const dropped = new Set();
  for (const [i, label] of hits) {
    if (i === 0) continue;
    dropped.add(safe[i - 1].n);
    log(`${w.index}:${w.name} — entry ${safe[i - 1].n} removed, guard "${label}"`);
  }
  safe = dropEntries(safe, dropped);

  if (!src && !w.entries) {
    log(`${w.index}:${w.name} — no transcript found`);
    result.push({ ...base, name, status: "publiee", jours: [] });
    continue;
  }

  // 2. The review, until it flags nothing more: what remains after a
  //    removal is reviewed again, because a neighbouring reply can still
  //    carry what the removed passage said.
  let reviewedClean = NO_REVIEW;
  for (let round = 0; !reviewedClean && round < ROUNDS; round++) {
    const flagged = new Map();
    for (const c of chunks(safe.filter((e) => e.t !== DROPPED_MARK)))
      for (const p of (await review(c)).passages) flagged.set(p.n, p.categorie);
    if (!flagged.size) reviewedClean = true;
    for (const [n, cat] of flagged) {
      dropped.add(n);
      log(`${w.index}:${w.name} — entry ${n} removed, review "${cat}" (round ${round + 1})`);
    }
    safe = dropEntries(safe, dropped);
  }

  // 3. A last pass of the list guards over what will be published: it must
  //    find nothing more. If it does, that is a bug here.
  if (listHits([name, ...safe.map((e) => e.t)], deny).size) {
    withhold("guard still hit after removal", "garde");
    continue;
  }
  if (!reviewedClean) {
    withhold(`review still unsatisfied after ${ROUNDS} rounds`, "relecture");
    continue;
  }
  if (dropped.size > MAX_DROPPED * entries.length) {
    withhold(`${dropped.size} of ${entries.length} entries to remove`, hits.size ? "garde" : "relecture");
    continue;
  }
  const days = await dailyRecaps(w, safe, config, deny);
  log(`${w.index}:${w.name} — published, ${days.length} day(s), ${entries.length - dropped.size} entries read, ${dropped.size} removed (${src ? basename(src.path) : "filed chats"})`);
  result.push({ ...base, name, status: "publiee", retirees: dropped.size, jours: days });
}

const doc = {
  version: 2,
  generated: new Date().toISOString(),
  session: SESSION,
  relu: !NO_REVIEW,
  windows: result,
};
cachePrune();
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(`${OUT}.tmp`, JSON.stringify(doc));
renameSync(`${OUT}.tmp`, OUT);
log(`wrote ${OUT}: ${result.filter((w) => w.status === "publiee").length} published, ${result.filter((w) => w.status === "retenue").length} withheld`);
