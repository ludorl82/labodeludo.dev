---
title: "Test: gemma4-12b on one 12 GB RTX 3060"
pubDate: 2026-12-24
addedAt: 2026-12-29T07:38:54Z
description: "gemma4-12b tested by the lab's bench on one 12 GB RTX 3060: peak video memory, a real answer replayed at its measured speed (41.9 tokens per second), the bench figures and the verdict for each set of cards."
cast: "/casts/essai-gemma4-12b-en.cast"
poster: "npt:0:12"
caption: "Five scenes, the same from one test to the next: what is tested, video memory, an answer at the measured speed, the bench figures, the verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ This is not a capture of the console: it is a replayed measurement. The model's answer is real, word for word, and each piece appears at the instant it arrived during the bench run of December 24, 2026. The figures are copied from the public results file. The headings, the bars and the pauses between scenes are added. The second bar of scene 3 is not a replayed answer: it advances at the median pace the bench measured for qwen4-35b-a3b."
---

This test is produced untouched from the [bench](/en/banc/): the bench
measured gemma4-12b on the night of December 24, 2026, kept one of its answers piece
by piece, and a single generator (`scripts/mkcast-essai.py`) turned it into
this recording. No sentence on this page is written by a model.

## What was measured

| | |
|---|---|
| Model | gemma4-12b, q4_0 |
| Official name | gemma-4-12B-it-qat-q4_0-unquantized |
| Engine | llama.cpp v1.2.0, 8k context (the bench's setting) |
| Hardware | one 12 GB RTX 3060 |
| Peak video memory | 8,493 MiB |
| Question | "In three sentences, what is a homelab, and why would anyone want one in their basement?" |
| Answer | 84 pieces at 41.9 tokens per second |
| Settings | temperature 0, no reasoning; two runs, the second is shown |

## The bench figures

42.6 tokens per second writing, 1,199.1 reading,
0.30 s to the first token, 8,496 MiB of memory at the peak.
On the three test suites: 7/7 (basics), 4/4 (tools) and
8/8 (Québécois French).

The comparison pace, 68.4 tokens per second, is that of
qwen4-35b-a3b, the model behind the site's chat, on the bench run of
December 26, 2026, under llama.cpp and on three cards. gemma4-12b writes at 0.6 times that
speed.

## The verdict

| | |
|---|---|
| One 12 GB card | yes |
| Three 12 GB cards | yes |

## What the recording does not say

One question does not judge a model: quality shows in the bench's test
suites, not in this answer. The suites are short and graded as is; from one
night to the next, the same model's score can move by a point.
