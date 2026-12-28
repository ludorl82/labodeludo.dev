---
title: "Test: flint-q8 on four cards (three 12 GB RTX 3060s and one 8 GB RTX 3050)"
pubDate: 2026-12-23
addedAt: 2026-12-27T02:57:15Z
description: "flint-q8 tested by the lab's bench on four cards (three 12 GB RTX 3060s and one 8 GB RTX 3050): peak video memory, a real answer replayed at its measured speed (75.1 tokens per second), the bench figures and the verdict for each set of cards."
cast: "/casts/essai-flint-q8-en.cast"
poster: "npt:0:12"
caption: "Five scenes, the same from one test to the next: what is tested, video memory, an answer at the measured speed, the bench figures, the verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ This is not a capture of the console: it is a replayed measurement. The model's answer is real, word for word, and each piece appears at the instant it arrived during the bench run of December 23, 2026. The figures are copied from the public results file. The headings, the bars and the pauses between scenes are added. The second bar of scene 3 is not a replayed answer: it advances at the median pace the bench measured for qwen4-35b-a3b."
---

This test is produced untouched from the [bench](/en/banc/): the bench
measured flint-q8 on the night of December 23, 2026, kept one of its answers piece
by piece, and a single generator (`scripts/mkcast-essai.py`) turned it into
this recording. No sentence on this page is written by a model.

## What was measured

| | |
|---|---|
| Model | flint-q8, Q8_0 |
| Engine | llama.cpp b13409, 8k context (the bench's setting) |
| Hardware | four cards (three 12 GB RTX 3060s and one 8 GB RTX 3050) |
| Peak video memory | 11,511 + 11,363 + 7,401 + 11,363 = 41,638 MiB |
| Question | "In three sentences, what is a homelab, and why would anyone want one in their basement?" |
| Answer | 73 pieces at 75.1 tokens per second, after 7.1 s of reasoning |
| Settings | temperature 0, reasoning at its minimum (this model cannot turn it off); two runs, the second is shown |

## The bench figures

75.9 tokens per second writing, 3,644.9 reading,
0.20 s to the first token, 41,638 MiB of memory at the peak.
On the three test suites: 7/7 (basics), 4/4 (tools) and
6/8 (Québécois French).

The comparison pace, 68.4 tokens per second, is that of
qwen4-35b-a3b, the model behind the site's chat, on the bench run of
December 26, 2026, under llama.cpp and on three cards. flint-q8 writes at 1.1 times that
speed.

## The verdict

| | |
|---|---|
| One 12 GB card | not tested |
| Three 12 GB cards | not tested |
| The lab's four cards (44 GB) | yes |

## What the recording does not say

One question does not judge a model: quality shows in the bench's test
suites, not in this answer. The suites are short and graded as is; from one
night to the next, the same model's score can move by a point.
