---
title: "Test: qwen4-35b-a3b on three RTX 3060s"
pubDate: 2026-12-12
addedAt: 2026-12-14T21:26:42Z
description: "The model behind the site's chat, tested on the lab's three cards: the video memory it takes with a 256k context, a real answer replayed at its measured speed (about 68 tokens per second), the bench figures and the verdict."
cast: "/casts/essai-qwen4-35b-a3b-en.cast"
poster: "npt:0:17"
caption: "Five scenes, the same from one test to the next: what is tested, video memory, an answer at the measured speed, the bench figures, the verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ This is not a capture of the console: it is a replayed measurement. The model's answer is real, word for word, and each piece appears at the instant it arrived, on December 12, 2026, on the lab's server. The bench figures are copied from the public results file. The headings, the bars and the pauses between scenes are added. The second bar of scene 3 is not a replayed answer: it advances at the median pace the bench measured for qwen38-27b."
---

The first recording of a new type, "measurement": a bench test shown rather
than told. A single generator (`scripts/mkcast-essai.py`) builds it from a
measurements file; the same file gives the same recording, byte for byte.

The recording comes in two widths, 80 and 44 columns: on a phone the page
takes the narrow one, so the text stays readable. The buttons under the
player lead to the five scenes.

## What was measured

| | |
|---|---|
| Model | qwen4-35b-a3b, UD-Q4_K_XL (Unsloth) |
| Official name | Qwen4-35B-A3B |
| Engine | llama.cpp b13119, 256k context, one slot |
| Hardware | three 12 GB RTX 3060s |
| Video memory, model loaded | 11,505, 11,835 and 9,147 MiB, 32,487 MiB in all |
| Question | "In three sentences, what is a homelab, and why would anyone want one in their basement?" |
| Answer | 101 tokens at 67.2 tokens per second (the server's figure) |
| Settings | temperature 0, no reasoning; three runs, the second one is shown |

## What comes from the bench

The figures in scene 4 are from the [model bench](/en/banc/) of December 11,
2026 (llama.cpp b13043, three cards): 67.4 tokens per second writing, 1,885.2
reading, 0.28 s to the first token, 24,121 MiB of memory at the peak, and 7
of 7, 4 of 4 and 7 of 8 on the three test suites. The bench loads the model
with a smaller context than the chat does, hence the memory gap with scene 2.

The comparison pace, 18.5 tokens per second, is qwen38-27b's on the bench of
December 7, 2026, on the same cards.

## What the recording does not say

One question does not judge a model: quality is read in the bench's test
suites, not in this answer. And the bench did not try this model on a single
card; the verdict's "no" comes from the memory it takes, not from a failed
run.
