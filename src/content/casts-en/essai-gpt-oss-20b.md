---
title: "Test: gpt-oss-20b on three 12 GB RTX 3060s"
pubDate: 2026-12-17
description: "gpt-oss-20b tested by the lab's bench on three 12 GB RTX 3060s: peak video memory, a real answer replayed at its measured speed (72.7 tokens per second), the bench figures and the verdict for each set of cards."
cast: "/casts/essai-gpt-oss-20b-en.cast"
poster: "npt:0:12"
caption: "Five scenes, the same from one test to the next: what is tested, video memory, an answer at the measured speed, the bench figures, the verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ This is not a capture of the console: it is a replayed measurement. The model's answer is real, word for word, and each piece appears at the instant it arrived during the bench run of December 17, 2026. The figures are copied from the public results file. The headings, the bars and the pauses between scenes are added. The second bar of scene 3 is not a replayed answer: it advances at the median pace the bench measured for Qwen4-35B-A3B."
---

This test is produced untouched from the [bench](/en/banc/): the bench
measured gpt-oss-20b on the night of December 17, 2026, kept one of its answers piece
by piece, and a single generator (`scripts/mkcast-essai.py`) turned it into
this recording. No sentence on this page is written by a model.

## What was measured

| | |
|---|---|
| Model | gpt-oss-20b, gpt-oss:20b |
| Engine | Ollama 0.40.23, 8k context (the bench's setting) |
| Hardware | three 12 GB RTX 3060s |
| Peak video memory | 4,715 + 4,155 + 4,801 = 13,671 MiB |
| Question | "In three sentences, what is a homelab, and why would anyone want one in their basement?" |
| Answer | 123 pieces at 72.7 tokens per second, after 1.4 s of reasoning |
| Settings | temperature 0; two runs, the second is shown |

## The bench figures

73.7 tokens per second writing, 3,157.3 reading,
0.24 s to the first token, 13,671 MiB of memory at the peak.
On the three test suites: 7/7 (basics), 4/4 (tools) and
7/8 (Québécois French).

The comparison pace, 67.4 tokens per second, is that of
Qwen4-35B-A3B, the model behind the site's chat, on the bench run of
December 11, 2026 on three cards. gpt-oss-20b writes at 1.1 times that
speed.

## The verdict

| | |
|---|---|
| One 12 GB card | yes, but it spills over under Ollama: 90% of the model on the card, the rest on the processor, 36.7 tokens per second; it fits whole under llama.cpp |
| Three 12 GB cards | yes |

## What the recording does not say

One question does not judge a model: quality shows in the bench's test
suites, not in this answer. The suites are short and graded as is; from one
night to the next, the same model's score can move by a point.
