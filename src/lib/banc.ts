/**
 * The bench results at BUILD time, for the pages that must exist as HTML
 * (one page per model: /banc/<model>/). The bench table itself still reads
 * /banc/resultats.json in the visitor's browser; this is the same file,
 * fetched once per build from production, where the bench drops it.
 *
 * If production does not answer, the build falls back on the copy committed
 * in src/data/banc-resultats.json, so a deployment never fails, and never
 * loses its model pages, because the site it is about to replace is down.
 * That copy is only as fresh as its last commit; the page prints the date of
 * the data it was built from.
 *
 * Every row goes through the same whitelist as the bench's public file
 * (k3s-iac banc-modeles/veille.py, ligne_publique): a model's name comes from
 * Hugging Face, and here it becomes a URL.
 */
import snapshot from "../data/banc-resultats.json";
import registry from "../data/banc-modeles.json";
import { byBits, family, quantBits } from "./banc-famille";

export type Measurement = {
  date: string;
  moteur: "llamacpp";
  version: string;
  modele: string;
  config: Config;
  statut: string;
  quant?: string;
  taille_go?: number;
  part_gpu?: number;
  decode_jps?: number;
  prefill_jps?: number;
  ttft_court_s?: number;
  chargement_s?: number;
  vram_pic_total_mio?: number;
  /** Peak video memory of each card of the run, in card order: [peak, size]
   *  in MiB. The bench samples it per card (k3s-iac banc-modeles/banc.py,
   *  `vram.pic_mio` and `vram.total_mio`); a row without it shows no split. */
  vram_cartes_mio?: [number, number][];
  qualite?: Record<string, string>;
};
/** A run with the context nearly full (k3s-iac banc-modeles, « Context
 *  sizes »): a list of its own, never mixed with the usual runs. */
export type ContextRun = Measurement & {
  contexte: number;
  cache_kv: "f16" | "q8_0";
  ttft_plein_s?: number;
  jetons_prompt?: number;
};
/** One RTX 3060, two, and the three of them: one kind of card only (Ludo,
 *  2026-12-24). A run on another set, like the older four-card ones with the
 *  lab's RTX 3050, is not shown. */
export const CONFIGS = ["1x3060", "2x3060", "3x3060"] as const;
export type Config = (typeof CONFIGS)[number];
/** How many cards a set has. */
export const CARDS: Record<Config, number> = { "1x3060": 1, "2x3060": 2, "3x3060": 3 };
/** A model's official name, as its author publishes it, and the author's
 *  Hugging Face repo. The site shows the bench's id everywhere a figure is
 *  compared; the official name says once, on the model's page, what it is.
 *  `sortie`: the day (UTC) that repo was created on Hugging Face, which the
 *  bench looks up with the name (k3s-iac banc-modeles/veille.py,
 *  release_days). The repo's day, not the announcement's. */
export type Official = { nom: string; depot?: string; sortie?: string };
export type Bench = {
  genere: string; mesures: Measurement[]; contextes: ContextRun[]; modeles: Record<string, Official>;
  source: "live" | "snapshot";
};

const URL_LIVE = process.env.BANC_RESULTS_URL ?? "https://labodeludo.dev/banc/resultats.json";

const NAME = /^[a-z0-9][a-z0-9._-]{0,80}$/;
const VERSION = /^[0-9a-z][0-9a-z.]{0,30}$/;
const QUANT = /^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/;
const SCORE = /^\d{1,3}\/\d{1,3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS = /^[a-z_]{1,30}$/;
const OFFICIAL = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,80}$/;
const REPO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,95}\/[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const NUMBERS = ["taille_go", "part_gpu", "decode_jps", "prefill_jps", "ttft_court_s", "chargement_s", "vram_pic_total_mio"] as const;
export const SUITES = ["base", "outils-ha", "quebecois", "nuit-verdicts", "outils-mcp"] as const;

/** One [peak, size] pair per card of the set, nothing else: a list of another
 *  length (the idle cards of a one-card run, say) is dropped whole, because
 *  nothing in it says which cards ran the model. */
function cleanCards(raw: unknown, config: Config): [number, number][] | undefined {
  if (!Array.isArray(raw) || raw.length !== CARDS[config]) return undefined;
  const out: [number, number][] = [];
  for (const pair of raw) {
    if (!Array.isArray(pair) || pair.length !== 2) return undefined;
    const [peak, size] = pair as unknown[];
    if (!Number.isInteger(peak) || !Number.isInteger(size)) return undefined;
    if ((size as number) < 1024 || (size as number) > 2 ** 20) return undefined;
    if ((peak as number) < 0 || (peak as number) > (size as number)) return undefined;
    out.push([peak as number, size as number]);
  }
  return out;
}

function clean(raw: unknown): Measurement | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.modele !== "string" || !NAME.test(r.modele)) return null;
  if (typeof r.date !== "string" || !DATE.test(r.date)) return null;
  // llama.cpp only (Ludo, 2026-12-23): the bench no longer measures Ollama.
  if (r.moteur !== "llamacpp") return null;
  if (typeof r.version !== "string" || !VERSION.test(r.version)) return null;
  if (!CONFIGS.includes(r.config as Config)) return null;
  if (typeof r.statut !== "string" || !STATUS.test(r.statut)) return null;
  const m: Measurement = {
    date: r.date, moteur: r.moteur, version: r.version, modele: r.modele, config: r.config as Config, statut: r.statut,
  };
  if (typeof r.quant === "string" && QUANT.test(r.quant)) m.quant = r.quant;
  for (const k of NUMBERS) {
    const v = r[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) m[k] = v;
  }
  const split = cleanCards(r.vram_cartes_mio, m.config);
  if (split) m.vram_cartes_mio = split;
  if (r.qualite && typeof r.qualite === "object") {
    const q: Record<string, string> = {};
    for (const k of SUITES) {
      const v = (r.qualite as Record<string, unknown>)[k];
      if (typeof v === "string" && SCORE.test(v)) q[k] = v;
    }
    if (Object.keys(q).length) m.qualite = q;
  }
  return m;
}

function cleanContext(raw: unknown): ContextRun | null {
  const m = clean(raw);
  if (!m) return null;
  const r = raw as Record<string, unknown>;
  if (!Number.isInteger(r.contexte) || (r.contexte as number) < 1024 || (r.contexte as number) > 2 ** 24) return null;
  if (r.cache_kv !== "f16" && r.cache_kv !== "q8_0") return null;
  const c: ContextRun = { ...m, contexte: r.contexte as number, cache_kv: r.cache_kv };
  for (const k of ["ttft_plein_s", "jetons_prompt"] as const) {
    const v = r[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) c[k] = v;
  }
  return c;
}

/** `modeles` of the public file, or the committed registry: same whitelist
 *  as the rows, a name that does not look like one is dropped. */
function cleanNames(raw: unknown): Record<string, Official> {
  const out: Record<string, Official> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!NAME.test(id) || !v || typeof v !== "object") continue;
    const { nom, depot, sortie } = v as Record<string, unknown>;
    if (typeof nom !== "string" || !OFFICIAL.test(nom)) continue;
    out[id] = typeof depot === "string" && REPO.test(depot) ? { nom, depot } : { nom };
    // The day belongs to the repo: no repo, no day.
    if (out[id].depot && typeof sortie === "string" && DAY.test(sortie) && !Number.isNaN(Date.parse(sortie))) out[id].sortie = sortie;
  }
  return out;
}

function parse(raw: unknown, source: Bench["source"]): Bench | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { genere?: unknown; mesures?: unknown; contextes?: unknown; modeles?: unknown };
  if (typeof r.genere !== "string" || Number.isNaN(Date.parse(r.genere)) || !Array.isArray(r.mesures)) return null;
  const mesures = r.mesures.map(clean).filter((m): m is Measurement => m !== null);
  const contextes = (Array.isArray(r.contextes) ? r.contextes : []).map(cleanContext).filter((m): m is ContextRun => m !== null);
  // The bench's own names win; the committed registry covers a file without them.
  const modeles = { ...cleanNames(registry), ...cleanNames(r.modeles) };
  return mesures.length ? { genere: r.genere, mesures, contextes, modeles, source } : null;
}

let cached: Promise<Bench> | undefined;

export function loadBench(): Promise<Bench> {
  cached ??= (async () => {
    if (process.env.BANC_RESULTS_OFFLINE !== "1") {
      try {
        const res = await fetch(URL_LIVE, { signal: AbortSignal.timeout(15000) });
        if (res.ok) {
          const live = parse(await res.json(), "live");
          if (live) return live;
        }
        console.warn(`[banc] ${URL_LIVE}: unusable answer, using the committed copy`);
      } catch (e) {
        console.warn(`[banc] ${URL_LIVE}: ${(e as Error).message}, using the committed copy`);
      }
    }
    const local = parse(snapshot, "snapshot");
    if (!local) throw new Error("src/data/banc-resultats.json is not a bench results file");
    return local;
  })();
  return cached;
}

/** The models that have a page, each with its measurements, oldest first. */
export async function benchModels(): Promise<{ id: string; mesures: Measurement[]; officiel?: Official }[]> {
  const { mesures, modeles } = await loadBench();
  const by = new Map<string, Measurement[]>();
  for (const m of mesures) by.set(m.modele, [...(by.get(m.modele) ?? []), m]);
  return [...by.entries()]
    .map(([id, rows]) => ({ id, mesures: rows.sort((a, b) => a.date.localeCompare(b.date)), officiel: modeles[id] }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** A quantization of a model: its page, and the label of its button. */
export type Variant = { id: string; bits: string; quant: string };

/** For each model that has a page: the model's name and every quantization
 *  the bench measured of it, lightest first. */
export async function benchFamilies(): Promise<Map<string, { name: string; variants: Variant[] }>> {
  const models = await benchModels();
  const out = new Map<string, { name: string; variants: Variant[] }>();
  for (const m of models) {
    const name = family(m.id);
    const variants = models
      .filter((x) => family(x.id) === name)
      .map((x) => {
        const q = [...x.mesures].reverse().find((r) => r.quant)?.quant ?? "";
        return { id: x.id, bits: quantBits(q, x.id) || q || x.id, quant: q };
      })
      .sort((a, b) => byBits(a.bits, b.bits) || a.id.localeCompare(b.id));
    out.set(m.id, { name, variants });
  }
  return out;
}

export const ENGINES = { llamacpp: "llama.cpp" } as const;

/** True when part of the model ran on the processor (same rule as
 *  scripts/essai-from-banc.py): a run with no share recorded counts as whole. */
export const spilled = (r: Measurement) => typeof r.part_gpu === "number" && r.part_gpu < 0.995;

export type Verdict =
  | { kind: "ok"; run: Measurement }
  | { kind: "deborde"; run: Measurement }
  | { kind: "statut"; statut: string }
  | { kind: "none" };

/** For one set of cards: does the model run on it? « deborde » only if every
 *  run that worked spilled. */
export function verdict(rows: Measurement[], config: string): Verdict {
  const runs = rows.filter((r) => r.config === config);
  if (!runs.length) return { kind: "none" };
  const ok = runs.filter((r) => r.statut === "ok");
  if (!ok.length) return { kind: "statut", statut: runs[runs.length - 1].statut };
  const latest = (rs: Measurement[]) => rs.reduce((a, b) => (b.date >= a.date ? b : a));
  if (ok.every(spilled)) return { kind: "deborde", run: latest(ok) };
  return { kind: "ok", run: latest(ok.filter((r) => !spilled(r))) };
}
