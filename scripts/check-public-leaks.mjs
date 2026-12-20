// The guard for terminal recordings: nothing of the real lab gets onto the
// screen of a cast, nor into its page.
//
//   node scripts/check-public-leaks.mjs [file …]
//
// Without arguments: public/casts/*.cast and src/content/casts{,-en}/*.md.
//
// A cast does not read like a text file. A word is rarely in one piece in the
// stream: zsh writes it letter by letter between two redraws of the
// autosuggestion, a tmux bar covers it, a \r rewrites it. So we replay it in a
// real emulator (@xterm/headless) and read the screen after each event, line
// by line, as a visitor would see it. The raw stream, stripped of its escape
// sequences, goes through too: a word written then erased within the same
// event only exists there. Only before the sharp rules, not before the
// allowlist: the stream glues the tmux bar's redraws end to end, and its
// times strung together look like IPv6 (seen on both takes of the wrong leg).
//
// Two halves, like the guards of the *-iac repos:
//
//  - public: the allowlist of scripts/topology/allowlist.py (lab domains and
//    private addresses since 2026-12-19, documentation addresses, domains of
//    the example family) and a few shapes with no innocent reading (keys,
//    tokens, MACs), below;
//  - private: the denylist of the real inventory. Writing it here would be the
//    leak, so it comes from the PUBLIC_DENYLIST variable (repo secret in CI)
//    or from the file PUBLIC_DENYLIST_FILE, by default
//    ~/git/ludorl82/labo/public-denylist.txt. One line per rule:
//        label [flags] | regular expression   (iu by default)
//    plus one "!cle <hex>" line, the key of the private acks.
//    Without it, the guard runs at half strength and says so; with
//    GARDE_EXIGEE=1 (CI), it refuses.
//
// The CI log is public: in CI, a hit never shows the text, only the file, the
// place (t= seconds into the cast, or the line) and the label. Locally, the
// text is shown.
//
// False positives: several real hostnames are also French words. A line that
// was reviewed and judged correct is acknowledged in
// scripts/public-leaks-ack.txt with the fingerprint the guard prints. On the
// private side, the fingerprint is an HMAC keyed by the denylist's key:
// without the key, one cannot test a public line against the file to learn
// that it hit a real name.
import { createHash, createHmac } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import xterm from "@xterm/headless";
import { PUBLIC_RULES, allowlistHits, loadDenylist } from "./lib/public-gate.mjs";

const { Terminal } = xterm;
const ROOT = new URL("..", import.meta.url).pathname;
const IN_CI = !!process.env.CI || process.env.GARDE_SILENCE === "1";

// ESC 7 / ESC 8 (save / restore cursor) and ESC = / ESC > too: the console
// template (claude_tui.py) wraps every line in them, and their digit stayed
// glued to the raw stream's text.
const ESC = /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[PX^_][^\x1b]*\x1b\\|[@-Z\\-_]|[78=>])/g;

/* Every line a cast displayed, with the moment of its first appearance. */
async function castLines(path) {
  const [head, ...rest] = readFileSync(path, "utf8").split("\n").filter(Boolean);
  const hdr = JSON.parse(head);
  const seen = new Map();
  const note = (text, where, raw = false) => {
    const t = text.replace(/\s+$/, "");
    if (t.trim() && !seen.has(t)) seen.set(t, { where, raw });
  };
  note(hdr.title ?? "", "header");
  for (const v of Object.values(hdr.env ?? {})) note(String(v), "header");

  const term = new Terminal({
    cols: hdr.width,
    rows: hdr.height,
    scrollback: 0,
    allowProposedApi: true,
  });
  const buf = () => term.buffer.active;
  let raw = "";
  for (const l of rest) {
    const [time, kind, data] = JSON.parse(l);
    const where = `t=${Number(time).toFixed(1)} s`;
    if (kind !== "o") {
      note(String(data), where);
      continue;
    }
    raw += data;
    await new Promise((r) => term.write(data, r));
    // Wrapped lines are read again as one: a name cut by the margin is
    // still a name.
    let logical = "";
    for (let y = 0; y < term.rows; y++) {
      const line = buf().getLine(buf().viewportY + y);
      if (!line) continue;
      if (!line.isWrapped && logical) {
        note(logical, where);
        logical = "";
      }
      logical += line.translateToString(true);
    }
    if (logical) note(logical, where);
  }
  term.dispose();

  // The raw stream: escape sequences removed, backspaces applied, one line
  // per \n or \r.
  let flat = "";
  for (const ch of raw.replace(ESC, "")) {
    if (ch === "\b") flat = flat.slice(0, -1);
    else flat += ch;
  }
  for (const l of flat.split(/[\r\n]+/)) note(l, "raw stream", true);

  return [...seen].map(([text, { where, raw }]) => ({ text, where, raw }));
}

function textLines(path) {
  return readFileSync(path, "utf8")
    .split("\n")
    .map((text, i) => ({ text, where: `line ${i + 1}` }));
}

function defaultFiles() {
  const list = (dir, ext) =>
    existsSync(join(ROOT, dir))
      ? readdirSync(join(ROOT, dir))
          .filter((f) => f.endsWith(ext))
          .sort()
          .map((f) => join(ROOT, dir, f))
      : [];
  return [
    ...list("public/casts", ".cast"),
    ...list("src/content/casts", ".md"),
    ...list("src/content/casts-en", ".md"),
  ];
}

const ackFile = join(ROOT, "scripts/public-leaks-ack.txt");
const acks = new Set(
  existsSync(ackFile)
    ? readFileSync(ackFile, "utf8")
        .split("\n")
        .map((l) => l.replace(/#.*/, "").trim())
        .filter(Boolean)
    : [],
);

const deny = loadDenylist();
if (!deny) {
  if (process.env.GARDE_EXIGEE === "1") {
    console.error("check-public-leaks: private denylist missing, and GARDE_EXIGEE=1 — refusing.");
    process.exit(2);
  }
  console.warn(
    "check-public-leaks: private denylist missing — only the public half runs.",
  );
}

const files = process.argv.slice(2).length
  ? process.argv.slice(2).map((f) => join(process.cwd(), f))
  : defaultFiles();

let unacked = 0;
const used = new Set();
for (const file of files) {
  const rel = relative(ROOT, file);
  const lines = file.endsWith(".cast") ? await castLines(file) : textLines(file);
  const pub = allowlistHits(lines.map((l) => (l.raw ? "" : l.text)));

  lines.forEach(({ text, where }, i) => {
    const hits = [];
    if (pub.has(i)) hits.push(["pub", pub.get(i)]);
    for (const [label, re] of PUBLIC_RULES) if (re.test(text)) hits.push(["pub", label]);
    for (const [label, re] of deny?.rules ?? []) if (re.test(text)) hits.push(["priv", label]);
    if (!hits.length) return;

    const material = `${rel}\0${text}`;
    const id = {
      pub: `pub:${createHash("sha256").update(material).digest("hex").slice(0, 32)}`,
      priv: deny ? `priv:${createHmac("sha256", deny.key).update(material).digest("hex").slice(0, 32)}` : null,
    };
    for (const [side, label] of hits) {
      const ack = id[side];
      if (ack && acks.has(ack)) {
        used.add(ack);
        continue;
      }
      unacked++;
      console.error(`LEAK [${label}] ${rel} (${where})  ${ack}`);
      if (!IN_CI) console.error(`    ${text.trim().slice(0, 200)}`);
    }
  });
}

/* An ack that no longer serves is a door left open for nothing. It is only
   reported once the whole corpus and both halves have been seen. */
if (deny && !process.argv.slice(2).length) {
  for (const a of acks) if (!used.has(a)) console.warn(`unused ack: ${a}`);
}

if (unacked) {
  console.error(
    `\ncheck-public-leaks: ${unacked} unacknowledged hit(s). Fix the cast or its page;` +
      `\nif the line is correct after review, add its fingerprint to scripts/public-leaks-ack.txt.`,
  );
  process.exit(1);
}
console.log(
  `check-public-leaks: ${files.length} clean file(s)` +
    (deny ? "" : " (public half only)"),
);
