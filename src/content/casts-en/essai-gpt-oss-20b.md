---
title: "Test: gpt-oss-20b on three 12 GB RTX 3060s"
pubDate: 2026-12-18
addedAt: 2026-12-17T09:38:30Z
description: "gpt-oss-20b tested by the lab's bench on three 12 GB RTX 3060s: peak video memory, a real answer replayed at its measured speed (103.0 tokens per second), the bench figures and the verdict for each set of cards."
cast: "/casts/essai-gpt-oss-20b-en.cast"
poster: "npt:0:12"
caption: "Five scenes, the same from one test to the next: what is tested, video memory, an answer at the measured speed, the bench figures, the verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ This is not a capture of the console: it is a replayed measurement. The model's answer is real, word for word, and each piece appears at the instant it arrived during the bench run of December 18, 2026. The figures are copied from the public results file. The headings, the bars and the pauses between scenes are added. The second bar of scene 3 is not a replayed answer: it advances at the median pace the bench measured for qwen4-35b-a3b."
---

This test is produced untouched from the [bench](/en/banc/): the bench
measured gpt-oss-20b on the night of December 18, 2026, kept one of its answers piece
by piece, and a single generator (`scripts/mkcast-essai.py`) turned it into
this recording. No sentence on this page is written by a model.

## What was measured

| | |
|---|---|
| Model | gpt-oss-20b, Q4_K_M |
| Official name | gpt-oss-20b |
| Engine | llama.cpp b13409, 8k context (the bench's setting) |
| Hardware | three 12 GB RTX 3060s |
| Peak video memory | 4,159 + 3,733 + 3,897 = 11,789 MiB |
| Question | "In three sentences, what is a homelab, and why would anyone want one in their basement?" |
| Answer | 99 pieces at 103.0 tokens per second, after 0.5 s of reasoning |
| Settings | temperature 0, reasoning at its minimum (this model cannot turn it off); two runs, the second is shown |

## The bench figures

104.0 tokens per second writing, 3,792.1 reading,
0.17 s to the first token, 11,789 MiB of memory at the peak.
On the three test suites: 7/7 (basics), 4/4 (tools) and
4/8 (Québécois French).

The comparison pace, 67.6 tokens per second, is that of
qwen4-35b-a3b, the model behind the site's chat, on the bench run of
December 18, 2026, under llama.cpp and on three cards. gpt-oss-20b writes at 1.5 times that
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
