---
title: "The race: qwen4 against Qwen3.8-27B"
pubDate: 2026-12-31
description: "The same question asked to two models on bob's same three RTX 3060s, at temperature 0 and without reasoning: Qwen4-35B-A3B, the production model, then Qwen3.8-27B, the one it replaced. Each server measures its own speed: 67.0 tokens/s against 18.7."
cast: "/casts/la-course-qwen4-qwen38.cast"
poster: "npt:0:56"
caption: "Three panes: the commands on top, llama-server's log in the middle, the narration at the bottom, in French. Qwen4-35B-A3B writes 160 tokens in 2.37 s, or 67.0 tokens/s. Qwen3.8-27B writes 98 tokens in 5.19 s, or 18.7 tokens/s: 3.6 times slower, on the same cards. Keystrokes sent by a script, real commands and outputs."
article: "bye-bye-2026-bob-est-rentre-a-la-maison"
session: "aucune"
frame: "none"
type: "prise-reelle"
court: "qwen4-cast-en"
---

The comparison from [Ludo's article](/en/blog/bye-bye-2026-bob-est-rentre-a-la-maison/),
replayed for real on December 31, 2026 on bob, the machine that serves this site's chat.

On top, `scripts/course-modeles.sh` asks the bench's question, "En trois phrases,
c'est quoi un homelab, pis pourquoi quelqu'un en voudrait un dans son sous-sol?"
("In three sentences, what is a homelab, and why would anyone want one in their
basement?"), and prints the answer as it arrives. The script does not time the speed:
it is the measurement llama-server attaches to the end of its answer, so the network is
not in it. In the middle, the same script follows the log of both servers, which gives
the same figures again. The narration at the bottom is in French; the lines of the
recording that matter are the two speeds at the end, in "jetons/s" (tokens/s).

-   **Qwen4-35B-A3B** (UD-Q4_K_XL), the production `llama-qwen4`, as it serves Bob:
    160 tokens in 2.37 s, **67.0 tokens/s**.
-   **Qwen3.8-27B** (UD-Q4_K_XL), in a test container on another port, with an 8k
    context: 98 tokens in 5.19 s, **18.7 tokens/s**.

Same llama.cpp release (v1.2.0), same three 12 GB RTX 3060s, temperature 0, no
reasoning. The gap is 3.6 times. Qwen4 has 35 billion parameters but activates only
about 3 of them per token; the 27B is dense and computes them all.

The two models do not fit together in 36 GB of video memory. Between the two
questions, qwen4 is stopped and the 27B loaded in its place, off screen: the narration
says so, and the log announces it ("modèle chargé", model loaded). That wait of 14
seconds is shortened like any pause longer than two seconds.

What was touched after the take, and nothing else: pauses longer than two seconds and
the container ID in the tmux bar.
