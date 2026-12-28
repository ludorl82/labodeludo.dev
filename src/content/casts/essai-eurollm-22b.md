---
title: "Essai : eurollm-22b sur trois RTX 3060 de 12 Go"
pubDate: 2026-12-23
addedAt: 2026-12-24T07:39:07Z
description: "eurollm-22b essayé par le banc du labo sur trois RTX 3060 de 12 Go : la mémoire vidéo au pic, une vraie réponse rejouée à sa vitesse mesurée (23,6 jetons par seconde), les chiffres du banc et le verdict par jeu de cartes."
cast: "/casts/essai-eurollm-22b.cast"
poster: "npt:0:12"
caption: "Cinq scènes, toujours les mêmes d'un essai à l'autre : ce qu'on essaie, la mémoire vidéo, une réponse à la vitesse mesurée, les chiffres du banc, le verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ Ceci n'est pas une capture de la console : c'est une mesure rejouée. La réponse du modèle est réelle, mot pour mot, et chaque morceau s'affiche à l'instant où il est arrivé pendant le banc du 23 décembre 2026. Les chiffres sont recopiés du fichier public des résultats. Les titres, les barres et les pauses entre les scènes sont ajoutés. La deuxième barre de la scène 3 n'est pas une réponse rejouée : elle avance à la cadence médiane que le banc a mesurée pour qwen4-35b-a3b."
---

Cet essai est produit sans retouche à partir du [banc d'essai](/banc/) : le
banc a mesuré eurollm-22b dans la nuit du 23 décembre 2026, a gardé une de ses
réponses morceau par morceau, et un générateur unique
(`scripts/mkcast-essai.py`) en a fait cet enregistrement. Aucune phrase de
cette page n'est écrite par un modèle.

## Ce qui a été mesuré

| | |
|---|---|
| Modèle | eurollm-22b, Q4_K_M |
| Nom officiel | EuroLLM-22B-Instruct-2512 |
| Moteur | llama.cpp b13409, contexte de 8k (le réglage du banc) |
| Matériel | trois RTX 3060 de 12 Go |
| Mémoire vidéo au pic | 5 203 + 4 857 + 5 337 = 15 397 Mio |
| Question | « En trois phrases, c'est quoi un homelab, pis pourquoi quelqu'un en voudrait un dans son sous-sol? » |
| Réponse | 158 morceaux à 23,6 jetons par seconde |
| Réglages | température 0, sans raisonnement ; deux essais, le deuxième est montré |

## Les chiffres du banc

23,5 jetons par seconde en écriture, 1 569,1 en lecture,
0,46 s avant le premier jeton, 15 398 Mio de mémoire au pic.
Aux trois suites de tests : 5/7 (base), 1/4 (outils) et
7/8 (québécois).

La cadence de comparaison, 67,2 jetons par seconde, est celle de
qwen4-35b-a3b, le modèle qui répond dans le chat du site, au banc du
22 décembre 2026, sous llama.cpp et sur trois cartes. eurollm-22b écrit à 0,3 fois cette
vitesse.

## Le verdict

| | |
|---|---|
| Une carte de 12 Go | pas essayé |
| Trois cartes de 12 Go | oui |

## Ce que l'enregistrement ne dit pas

Une seule question ne juge pas un modèle : la qualité se lit dans les suites
de tests du banc, pas dans cette réponse. Les suites sont courtes et notées
brut ; d'une nuit à l'autre, la note d'un même modèle peut bouger d'un point.
