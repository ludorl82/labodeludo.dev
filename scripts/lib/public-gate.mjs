// The two halves of the public guard, shared by check-public-leaks.mjs (the
// casts, at deploy time) and console/instantane.mjs (the console, every
// evening). See the header of check-public-leaks.mjs for the why.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = new URL("../..", import.meta.url).pathname;

/* Public shapes with no innocent reading. The allowlist already covers IP
   addresses, emails and domain names. */
export const PUBLIC_RULES = [
  ["private key", /BEGIN [A-Z ]*PRIVATE KEY/],
  ["AWS key", /\bAKIA[0-9A-Z]{16}\b/],
  ["token", /\b(sk-ant-[\w-]{10,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|xox[abprs]-[\w-]{10,})/],
  ["JWT", /eyJ[\w-]{10,}\.eyJ[\w-]{10,}/],
  ["probe token", /api\/push\/(?!EXAMPLE)[A-Za-z0-9]{8,}/],
  ["session link", /claude\.ai\/code\/session_\w+/],
  ["MAC address", /\b(?!02:00:00:00:)([0-9a-f]{2}:){5}[0-9a-f]{2}\b/i],
  ["serial number", /\b(ata|nvme)-(?!EXAMPLE)[A-Za-z0-9]+_\w+/],
];

export function loadDenylist() {
  let text = process.env.PUBLIC_DENYLIST;
  let from = "PUBLIC_DENYLIST";
  if (!text) {
    const file =
      process.env.PUBLIC_DENYLIST_FILE ??
      join(homedir(), "git/ludorl82/labo/public-denylist.txt");
    if (!existsSync(file)) return null;
    text = readFileSync(file, "utf8");
    from = file;
  }
  let key = null;
  const rules = [];
  for (const [i, raw] of text.split("\n").entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("!cle ")) {
      key = line.slice(5).trim();
      continue;
    }
    // "label | regex", flags iu. "label [u] | regex" changes the flags: u
    // alone when case tells a proper name from a common word. No third
    // field: a regex already contains |.
    const bar = line.indexOf("|");
    if (bar < 0) throw new Error(`${from}:${i + 1}: "label [flags] | regex" expected`);
    const m = line.slice(0, bar).trim().match(/^(.*?)(?:\s*\[([a-z]+)\])?$/);
    rules.push([m[1], new RegExp(line.slice(bar + 1).trim(), m[2] ?? "iu")]);
  }
  if (!key) throw new Error(`${from}: "!cle <hex>" line missing`);
  return { key, rules, from };
}

function scanLines(mode, input) {
  const r = spawnSync("python3", [join(ROOT, "scripts/topology/scan-lines.py"), ...(mode ? [mode] : [])], {
    input: JSON.stringify(input),
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`scan-lines.py: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

/** The allowlist of scripts/topology/allowlist.py over a list of texts:
    Map index → kind of hit (never the value). `suffix`: extra public domains
    allowed (the console cites documentation, not infrastructure). */
export function allowlistHits(texts, suffix = []) {
  return new Map(suffix.length ? scanLines("--suffix", { texts, suffix }) : scanLines("", texts));
}

/** allowlist.redact(): every refused address, email or domain becomes its
    documentation twin. It only narrows; allowlistHits() must still pass
    afterwards. */
export function redactTexts(texts, suffix = []) {
  return scanLines("--redact", { texts, suffix });
}
