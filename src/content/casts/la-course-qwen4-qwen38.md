---
title: "La course : qwen4 contre Qwen3.8-27B"
pubDate: 2026-12-31
description: "La même question posée à deux modèles sur les trois mêmes RTX 3060 de bob, à température 0 et sans raisonnement : Qwen4-35B-A3B, le modèle de production, puis Qwen3.8-27B, celui qu'il a remplacé. Chaque serveur mesure sa propre vitesse : 67,0 jetons/s contre 18,7."
cast: "/casts/la-course-qwen4-qwen38.cast"
poster: "npt:0:56"
caption: "Trois panneaux : les commandes en haut, le journal de llama-server au milieu, la narration en bas. Qwen4-35B-A3B écrit 160 jetons en 2,37 s, soit 67,0 jetons/s. Qwen3.8-27B écrit 98 jetons en 5,19 s, soit 18,7 jetons/s : 3,6 fois moins vite, sur les mêmes cartes. Frappes envoyées par script, commandes et sorties réelles."
article: "bye-bye-2026-bob-est-rentre-a-la-maison"
session: "aucune"
frame: "none"
type: "prise-reelle"
court: "qwen4-cast"
---

La comparaison de [l'article de Ludo](/blog/bye-bye-2026-bob-est-rentre-a-la-maison/),
rejouée pour vrai le 31 décembre 2026 sur bob, la machine qui sert le chat de ce site.

En haut, `scripts/course-modeles.sh` pose la question du banc d'essai, « En trois
phrases, c'est quoi un homelab, pis pourquoi quelqu'un en voudrait un dans son
sous-sol? », et affiche la réponse à mesure qu'elle arrive. La vitesse n'est pas
chronométrée par le script : c'est la mesure que llama-server joint à la fin de sa
réponse, donc sans le réseau. Au milieu, le même script suit le journal des deux
serveurs, qui redonne les mêmes chiffres.

-   **Qwen4-35B-A3B** (UD-Q4_K_XL), le `llama-qwen4` de production, tel qu'il sert
    Bob : 160 jetons en 2,37 s, **67,0 jetons/s**.
-   **Qwen3.8-27B** (UD-Q4_K_XL), dans un conteneur d'essai sur un autre port,
    contexte de 8k : 98 jetons en 5,19 s, **18,7 jetons/s**.

Même version de llama.cpp (v1.2.0), mêmes trois RTX 3060 de 12 Go, température 0,
sans raisonnement. L'écart est de 3,6 fois. Qwen4 a 35 milliards de paramètres, mais
n'en active qu'environ 3 par jeton ; le 27B est dense et les calcule tous.

Les deux modèles ne tiennent pas ensemble dans 36 Go de mémoire vidéo. Entre les deux
questions, qwen4 est arrêté et le 27B chargé à sa place, hors champ : la narration le
dit, et le journal l'annonce (« modèle chargé »). Cette attente de 14 secondes
est raccourcie comme toute pause de plus de deux secondes.

Ce qui a été touché après la prise, et rien d'autre : les pauses de plus de deux
secondes et l'identifiant du conteneur dans la barre tmux.
