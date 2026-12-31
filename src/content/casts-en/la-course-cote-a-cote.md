---
title: "The Race, Side by Side: qwen4 against Qwen3.8-27B"
pubDate: 2026-12-31
description: "The two answers from the real take of December 31, replayed at the same time: Qwen4-35B-A3B finishes its 160 tokens in 2.37 s while Qwen3.8-27B is at 44. Then the podium, and Bob's 2026 in seven dates."
cast: "/casts/la-course-cote-a-cote-en.cast"
poster: "npt:0:20"
caption: "Four scenes: the starting line, the race, the podium, and the year in seven dates. The answers and their pace are real; running them at the same time is staging. The question and the answers are in French."
article: "bye-bye-2026-bob-est-rentre-a-la-maison"
session: "aucune"
type: "mesure"
court: "qwen4-course-en"
---

The [real take](/en/casts/la-course-qwen4-qwen38/) shows the two models one after
the other, because they do not fit together in bob's three cards. Here, they run at
the same time.

What is real: each answer, word for word, and the instant each piece arrived, lifted
from the take; the tokens, times and speeds, which llama-server measured (67.0 and
18.7 tokens/s). Both answers start at their first word.

What is added: the simultaneous start, the headings, the countdown, the bars, the
pauses, the list of dates and the fireworks. The bars share one scale, 160 tokens:
the 27B's stops at 98 because its answer is shorter, not because it gives up.

One generator (`scripts/mkcast-course.py`) builds the recording from a data file
(`scripts/courses/la-course-qwen4-qwen38.json`); the same file gives the same
recording, byte for byte. It comes in two widths, 80 and 44 columns, to stay
readable on a phone.
