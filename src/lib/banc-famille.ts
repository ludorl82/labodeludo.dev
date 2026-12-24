/**
 * One model, several quantizations.
 *
 * The bench gives each quantization of a model an id of its own
 * (« qwen4-35b-a3b », « qwen4-35b-a3b-q6 », « qwen4-35b-a3b-q8 »): its state
 * and its public file are keyed by it. For a reader they are one model. This
 * is the one place that says so, shared by the pages built at build time
 * (banc.ts) and by the scripts that read the live figures (banc-chart.ts).
 *
 * The rule is the bench's own naming (k3s-iac banc-modeles/catalogue.json): a
 * heavier quantization is the model's id plus « -q<bits> ».
 */
export const family = (id: string) => id.replace(/-q\d+$/, "");

/** « Q4 », « Q6 », « Q8 »: the bits, whatever the recipe (UD-Q4_K_XL, q4_0, Q4_K_M). */
export const quantBits = (quant: string | undefined, id = "") => {
  const bits = quant?.match(/q(\d+)/i)?.[1] ?? id.match(/-q(\d+)$/)?.[1];
  return bits ? `Q${bits}` : "";
};

/** Lightest first; a quantization nobody named goes last. */
export const byBits = (a: string, b: string) => (+a.slice(1) || 99) - (+b.slice(1) || 99);
