---
title: "Essai : gemma4-12b sur une RTX 3060 de 12 Go"
pubDate: 2026-12-24
addedAt: 2026-12-29T07:38:54Z
description: "gemma4-12b essayé par le banc du labo sur une RTX 3060 de 12 Go : la mémoire vidéo au pic, une vraie réponse rejouée à sa vitesse mesurée (42,0 jetons par seconde), les chiffres du banc et le verdict par jeu de cartes."
cast: "/casts/essai-gemma4-12b.cast"
poster: "npt:0:12"
caption: "Cinq scènes, toujours les mêmes d'un essai à l'autre : ce qu'on essaie, la mémoire vidéo, une réponse à la vitesse mesurée, les chiffres du banc, le verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ Ceci n'est pas une capture de la console : c'est une mesure rejouée. La réponse du modèle est réelle, mot pour mot, et chaque morceau s'affiche à l'instant où il est arrivé pendant le banc du 24 décembre 2026. Les chiffres sont recopiés du fichier public des résultats. Les titres, les barres et les pauses entre les scènes sont ajoutés. La deuxième barre de la scène 3 n'est pas une réponse rejouée : elle avance à la cadence médiane que le banc a mesurée pour qwen4-35b-a3b."
---

Cet essai est produit sans retouche à partir du [banc d'essai](/banc/) : le
banc a mesuré gemma4-12b dans la nuit du 24 décembre 2026, a gardé une de ses
réponses morceau par morceau, et un générateur unique
(`scripts/mkcast-essai.py`) en a fait cet enregistrement. Aucune phrase de
cette page n'est écrite par un modèle.

## Ce qui a été mesuré

| | |
|---|---|
| Modèle | gemma4-12b, q4_0 |
| Nom officiel | gemma-4-12B-it-qat-q4_0-unquantized |
| Moteur | llama.cpp v1.2.0, contexte de 8k (le réglage du banc) |
| Matériel | une RTX 3060 de 12 Go |
| Mémoire vidéo au pic | 8 493 Mio |
| Question | « En trois phrases, c'est quoi un homelab, pis pourquoi quelqu'un en voudrait un dans son sous-sol? » |
| Réponse | 118 morceaux à 42,0 jetons par seconde |
| Réglages | température 0, sans raisonnement ; deux essais, le deuxième est montré |

## Les chiffres du banc

42,6 jetons par seconde en écriture, 1 199,1 en lecture,
0,30 s avant le premier jeton, 8 496 Mio de mémoire au pic.
Aux trois suites de tests : 7/7 (base), 4/4 (outils) et
8/8 (québécois).

La cadence de comparaison, 68,4 jetons par seconde, est celle de
qwen4-35b-a3b, le modèle qui répond dans le chat du site, au banc du
26 décembre 2026, sous llama.cpp et sur trois cartes. gemma4-12b écrit à 0,6 fois cette
vitesse.

## Le verdict

| | |
|---|---|
| Une carte de 12 Go | oui |
| Trois cartes de 12 Go | oui |

## Ce que l'enregistrement ne dit pas

Une seule question ne juge pas un modèle : la qualité se lit dans les suites
de tests du banc, pas dans cette réponse. Les suites sont courtes et notées
brut ; d'une nuit à l'autre, la note d'un même modèle peut bouger d'un point.
