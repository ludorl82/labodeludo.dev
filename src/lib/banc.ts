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

export type Measurement = {
  date: string;
  moteur: "llamacpp" | "ollama";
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
/** One RTX 3060, the three of them, and the three plus the lab's 8 GB RTX 3050. */
export const CONFIGS = ["1x3060", "3x3060", "3x3060-1x3050"] as const;
export type Config = (typeof CONFIGS)[number];
export type Bench = { genere: string; mesures: Measurement[]; contextes: ContextRun[]; source: "live" | "snapshot" };

const URL_LIVE = process.env.BANC_RESULTS_URL ?? "https://labodeludo.dev/banc/resultats.json";

const NAME = /^[a-z0-9][a-z0-9._-]{0,80}$/;
const VERSION = /^[0-9a-z][0-9a-z.]{0,30}$/;
const QUANT = /^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/;
const SCORE = /^\d{1,3}\/\d{1,3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS = /^[a-z_]{1,30}$/;
const NUMBERS = ["taille_go", "part_gpu", "decode_jps", "prefill_jps", "ttft_court_s", "chargement_s", "vram_pic_total_mio"] as const;
export const SUITES = ["base", "outils-ha", "quebecois", "nuit-verdicts", "outils-mcp"] as const;

function clean(raw: unknown): Measurement | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.modele !== "string" || !NAME.test(r.modele)) return null;
  if (typeof r.date !== "string" || !DATE.test(r.date)) return null;
  if (r.moteur !== "llamacpp" && r.moteur !== "ollama") return null;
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

function parse(raw: unknown, source: Bench["source"]): Bench | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { genere?: unknown; mesures?: unknown; contextes?: unknown };
  if (typeof r.genere !== "string" || Number.isNaN(Date.parse(r.genere)) || !Array.isArray(r.mesures)) return null;
  const mesures = r.mesures.map(clean).filter((m): m is Measurement => m !== null);
  const contextes = (Array.isArray(r.contextes) ? r.contextes : []).map(cleanContext).filter((m): m is ContextRun => m !== null);
  return mesures.length ? { genere: r.genere, mesures, contextes, source } : null;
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
export async function benchModels(): Promise<{ id: string; mesures: Measurement[] }[]> {
  const { mesures } = await loadBench();
  const by = new Map<string, Measurement[]>();
  for (const m of mesures) by.set(m.modele, [...(by.get(m.modele) ?? []), m]);
  return [...by.entries()]
    .map(([id, rows]) => ({ id, mesures: rows.sort((a, b) => a.date.localeCompare(b.date)) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export const ENGINES = { llamacpp: "llama.cpp", ollama: "Ollama" } as const;
/** The engine the lab serves its models with: a verdict rests on its runs first. */
export const ENGINE = "llamacpp";

/** True when part of the model ran on the processor (same rule as
 *  scripts/essai-from-banc.py): a run with no share recorded counts as whole. */
export const spilled = (r: Measurement) => typeof r.part_gpu === "number" && r.part_gpu < 0.995;

export type Verdict =
  | { kind: "ok"; run: Measurement }
  | { kind: "deborde"; run: Measurement; wholeUnder?: string }
  | { kind: "statut"; statut: string }
  | { kind: "none" };

/** For one set of cards: does the model run on it? Same reading as the tests'
 *  pages: the runs of the lab's own engine first, any engine's when it has
 *  none; « deborde » only if every run that counts spilled. */
export function verdict(rows: Measurement[], config: string): Verdict {
  const runs = rows.filter((r) => r.config === config);
  if (!runs.length) return { kind: "none" };
  const ok = runs.filter((r) => r.statut === "ok");
  const judged = ok.filter((r) => r.moteur === ENGINE).length ? ok.filter((r) => r.moteur === ENGINE) : ok;
  if (!judged.length) return { kind: "statut", statut: runs[runs.length - 1].statut };
  const latest = (rs: Measurement[]) => rs.reduce((a, b) => (b.date >= a.date ? b : a));
  if (judged.every(spilled)) {
    const whole = ok.filter((r) => !spilled(r)).map((r) => ENGINES[r.moteur]).sort()[0];
    return { kind: "deborde", run: latest(judged), wholeUnder: whole };
  }
  return { kind: "ok", run: latest(judged.filter((r) => !spilled(r))) };
}
