/**
 * What the bench's charts share (BancGraphique.astro, BancComparer.astro):
 * the metrics, which run stands for a model, and the bars. Runs in the
 * browser: it must not import a VALUE from ./banc, which carries the whole
 * committed results file.
 *
 * Two models are compared under the same conditions only: the same cards, the
 * reader's choice, and the same engine, llama.cpp. A model's name comes from
 * Hugging Face: everything here is written with textContent.
 */
import type { ContextRun, Measurement } from "./banc";

export type Lang = "fr" | "en";
/** The card sets the site shows (see CONFIGS in ./banc). */
export const CARD_SETS = ["1x3060", "2x3060", "3x3060"] as const;
export const shown = (m: { config: string }) => (CARD_SETS as readonly string[]).includes(m.config);
/** « llama.cpp b13409 », for a bar's title. */
export const engineOf = (m: Measurement) => `llama.cpp ${m.version}`;

type Metric = {
  key: string;
  fr: string;
  en: string;
  unit: { fr: string; en: string };
  digits: number;
  /** Smaller is better (a delay, memory used). */
  low?: boolean;
  /** A test suite: « 7/8 », on its own scale. */
  suite?: boolean;
  value: (m: Measurement) => number | undefined;
  /** The same with the context full, when it is another field. */
  full?: (m: ContextRun) => number | undefined;
};
const part = (s: string | undefined) => {
  const [a, b] = (s ?? "").split("/").map(Number);
  return Number.isFinite(a) && b > 0 ? a / b : undefined;
};
const suite = (key: string, fr: string, en: string): Metric => ({
  key, fr, en, unit: { fr: "", en: "" }, digits: 0, suite: true, value: (m) => part(m.qualite?.[key]),
});
export const METRICS: Metric[] = [
  { key: "ecriture", fr: "Écriture", en: "Output", unit: { fr: "j/s", en: "tok/s" }, digits: 1, value: (m) => m.decode_jps },
  { key: "lecture", fr: "Lecture", en: "Input", unit: { fr: "j/s", en: "tok/s" }, digits: 0, value: (m) => m.prefill_jps },
  { key: "jeton", fr: "Premier jeton", en: "First token", unit: { fr: "s", en: "s" }, digits: 2, low: true, value: (m) => m.ttft_court_s, full: (m) => m.ttft_plein_s },
  { key: "memoire", fr: "Mémoire vidéo", en: "Video memory", unit: { fr: "Gio", en: "GiB" }, digits: 1, low: true,
    value: (m) => (m.vram_pic_total_mio ? m.vram_pic_total_mio / 1024 : undefined) },
  suite("quebecois", "Québécois", "Québécois"),
  suite("base", "Base", "Basics"),
  suite("outils-ha", "Outils HA", "HA tools"),
  suite("outils-mcp", "Outils MCP", "MCP tools"),
  suite("nuit-verdicts", "Verdicts de nuit", "Night verdicts"),
];

export const TEXT = {
  fr: {
    locale: "fr-CA", base: "/banc/", compare: "/banc/comparer/",
    cards: { "1x3060": "1 carte", "2x3060": "2 cartes", "3x3060": "3 cartes" } as Record<string, string>,
    status: { ne_rentre_pas: "n'entre pas", trop_gros: "trop gros", echec: "essai raté", introuvable: "introuvable", contexte_trop_grand: "plus que son maximum" } as Record<string, string>,
    usual: "habituel", full: (k: number) => `${k}k plein`, cache8: "cache 8 bits", memory8: (v: string) => `≈ ${v} avec un cache 8 bits (estimé)`,
    none: "pas mesuré", spills: "déborde sur le processeur",
    low: "Plus court, c'est mieux.", high: "Plus long, c'est mieux.",
  },
  en: {
    locale: "en-CA", base: "/en/banc/", compare: "/en/banc/comparer/",
    cards: { "1x3060": "1 card", "2x3060": "2 cards", "3x3060": "3 cards" } as Record<string, string>,
    status: { ne_rentre_pas: "does not fit", trop_gros: "too big", echec: "test failed", introuvable: "not found", contexte_trop_grand: "beyond its maximum" } as Record<string, string>,
    usual: "usual", full: (k: number) => `${k}k full`, cache8: "8-bit cache", memory8: (v: string) => `≈ ${v} with an 8-bit cache (estimate)`,
    none: "not measured", spills: "spills onto the processor",
    low: "Shorter is better.", high: "Longer is better.",
  },
} as const;

export const num = (v: number, digits: number, lang: Lang) =>
  v.toLocaleString(TEXT[lang].locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Part of the model ran on the processor (same rule as `spilled` in ./banc). */
export const spills = (m: Measurement) => typeof m.part_gpu === "number" && m.part_gpu < 0.995;

export type Cell =
  | { kind: "ok"; run: Measurement; value: number; text: string }
  | { kind: "none"; text: string };

/** The bench, looked up by model and cards. */
export class Runs {
  private by = new Map<string, Measurement[]>();
  readonly models: string[];
  /** The context sizes the bench filled, smallest first. */
  readonly sizes: number[];

  private contexts: ContextRun[];

  constructor(all: Measurement[], contexts: ContextRun[] = []) {
    // The live file can still hold a set the site no longer shows.
    this.contexts = contexts = contexts.filter(shown);
    this.sizes = [...new Set(contexts.map((m) => m.contexte))].sort((a, b) => a - b);
    // The live file is read as is: only llama.cpp is shown (see ./banc).
    const rows = all.filter((m) => m.moteur === "llamacpp" && shown(m));
    // Oldest first, so the last of a list is the latest.
    for (const row of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
      // « q4_0 » in some file names, « Q4_0 » in others.
      const m = row.quant ? { ...row, quant: row.quant.toUpperCase() } : row;
      const k = `${m.modele}|${m.config}`;
      this.by.set(k, [...(this.by.get(k) ?? []), m]);
    }
    this.models = [...new Set(rows.map((m) => m.modele))].sort((a, b) => a.localeCompare(b));
  }

  all(model: string, config: string): Measurement[] {
    return this.by.get(`${model}|${config}`) ?? [];
  }

  /** The latest run that worked. */
  ok(model: string, config: string): Measurement | undefined {
    return this.all(model, config).findLast((m) => m.statut === "ok");
  }

  /** The model's quantization: its latest recorded one, « Q4_K_M » (empty if
   *  no run recorded any). */
  quant(model: string): string {
    return CARD_SETS.flatMap((c) => this.all(model, c))
      .filter((m) => m.quant)
      .reduce<Measurement | undefined>((a, b) => (a && a.date > b.date ? a : b), undefined)?.quant ?? "";
  }

  /** The run with a context of `size` full. The 16-bit cache first; the 8-bit
   *  one is what the bench tries when 16 bits do not fit. */
  context(model: string, config: string, size: number): ContextRun | undefined {
    const of = this.contexts.filter((m) => m.modele === model && m.config === config && m.contexte === size);
    const ok = of.filter((m) => m.statut === "ok");
    return ok.find((m) => m.cache_kv === "f16") ?? ok[0] ?? of[0];
  }

  contextCell(model: string, config: string, size: number, metric: Metric, lang: Lang): Cell {
    const run = this.context(model, config, size);
    if (!run) return { kind: "none", text: TEXT[lang].none };
    if (run.statut !== "ok") return { kind: "none", text: TEXT[lang].status[run.statut] ?? run.statut };
    const value = (metric.full ?? metric.value)(run);
    if (value === undefined) return { kind: "none", text: TEXT[lang].none };
    return { kind: "ok", run, value, text: `${num(value, metric.digits, lang)} ${metric.unit[lang]}` };
  }

  /** Video memory (MiB) this run would take with an 8-bit cache. What the
   *  context weighs is the slope between two measured sizes; q8_0 stores in 34
   *  bytes what f16 stores in 64. Undefined with a single size measured. */
  memory8(run: ContextRun): number | undefined {
    if (run.cache_kv !== "f16" || !run.vram_pic_total_mio) return;
    const known = this.sizes
      .map((s) => this.context(run.modele, run.config, s))
      .filter((m): m is ContextRun => m?.statut === "ok" && m.cache_kv === "f16" && !!m.vram_pic_total_mio);
    const [low, high] = [known[0], known[known.length - 1]];
    if (!low || low === high) return;
    const slope = (high.vram_pic_total_mio! - low.vram_pic_total_mio!) / (high.contexte - low.contexte);
    return slope > 0 ? run.vram_pic_total_mio - slope * run.contexte * (1 - 34 / 64) : undefined;
  }

  has(config: string): boolean {
    return this.models.some((m) => this.ok(m, config));
  }

  /** One model on one metric. The latest run that HAS the figure: the suites
   *  were added over time, and a run cut short publishes no score. */
  cell(model: string, config: string, metric: Metric, lang: Lang): Cell {
    const all = this.all(model, config);
    const run = all.findLast((m) => m.statut === "ok" && metric.value(m) !== undefined);
    if (run) {
      const value = metric.value(run)!;
      return { kind: "ok", run, value, text: metric.suite ? run.qualite![metric.key] : `${num(value, metric.digits, lang)} ${metric.unit[lang]}` };
    }
    const last = all[all.length - 1];
    const failed = last && !this.ok(model, config);
    return { kind: "none", text: failed ? TEXT[lang].status[last.statut] ?? last.statut : TEXT[lang].none };
  }
}

/** The figures as of the build, then the live ones: the page is never empty,
 *  and a night's bench shows without a deployment. */
export function onBench(root: HTMLElement, draw: (runs: Runs) => void) {
  const built = (name: string) => JSON.parse(root.querySelector(`[data-${name}]`)?.textContent || "[]");
  draw(new Runs(built("rows"), built("contexts")));
  fetch("/banc/resultats.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((res) => {
      if (Array.isArray(res.mesures) && res.mesures.length) draw(new Runs(res.mesures, Array.isArray(res.contextes) ? res.contextes : []));
    })
    .catch(() => {});
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** A bar, `share` of the full width. Decorative: its figure is next to it. */
export function track(share: number, main = true): HTMLElement {
  const t = el("span", "track");
  t.setAttribute("aria-hidden", "true");
  const fill = el("span", main ? "fill" : "fill other");
  fill.style.width = `${Math.max(0, Math.min(1, share)) * 100}%`;
  t.append(fill);
  return t;
}

/** Adds or removes `k`, in the list's own order; the last one stays. */
export function toggle<K extends string>(all: readonly K[], on: K[], k: string): K[] {
  const next = all.filter((x) => (x === k) !== on.includes(x));
  return next.length ? next : on;
}

/** A row of buttons; `current` lists the pressed ones. */
export function choices(host: HTMLElement, items: { key: string; label: string }[], current: string | string[], pick: (key: string) => void) {
  // Redrawn in place: the pressed button must keep the keyboard's focus.
  const focused = host.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined;
  host.replaceChildren(
    ...items.map(({ key, label }) => {
      const b = el("button", "", label);
      b.type = "button";
      b.dataset.key = key;
      b.setAttribute("aria-pressed", String([current].flat().includes(key)));
      b.addEventListener("click", () => pick(key));
      return b;
    }),
  );
  if (focused) host.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus();
}
