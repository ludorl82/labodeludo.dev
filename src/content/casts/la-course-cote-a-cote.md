---
title: "La course, côte à côte : qwen4 contre Qwen3.8-27B"
pubDate: 2026-12-31
description: "Les deux réponses de la vraie prise du 31 décembre, rejouées en même temps : Qwen4-35B-A3B finit ses 160 jetons en 2,37 s pendant que Qwen3.8-27B en est à 44. Puis le podium, et l'année 2026 de Bob en sept dates."
cast: "/casts/la-course-cote-a-cote.cast"
poster: "npt:0:20"
caption: "Quatre scènes : la ligne de départ, la course, le podium, et l'année en sept dates. Les réponses et leur cadence sont réelles ; les faire courir en même temps est une mise en scène."
article: "bye-bye-2026-bob-est-rentre-a-la-maison"
session: "aucune"
type: "mesure"
court: "qwen4-course"
---

La [vraie prise](/casts/la-course-qwen4-qwen38/) montre les deux modèles l'un après
l'autre, parce qu'ils ne tiennent pas ensemble dans les trois cartes de bob. Ici, on
les fait courir en même temps.

Ce qui est réel : chaque réponse, mot pour mot, et l'instant où chaque morceau est
arrivé, repris de la prise ; les jetons, les temps et les vitesses, que llama-server a
mesurés (67,0 et 18,7 jetons/s). Les deux réponses partent à leur premier mot.

Ce qui est ajouté : le départ simultané, les titres, le décompte, les barres, les
pauses, la liste des dates et les feux d'artifice. Les barres sont à la même échelle,
160 jetons : celle du 27B s'arrête à 98 parce que sa réponse est plus courte, pas
parce qu'il abandonne.

Un générateur (`scripts/mkcast-course.py`) produit l'enregistrement à partir d'un
fichier de mesures (`scripts/courses/la-course-qwen4-qwen38.json`) ; le même fichier
redonne le même enregistrement, octet pour octet. Il existe en deux largeurs, 80 et
44 colonnes, pour rester lisible sur un téléphone.
