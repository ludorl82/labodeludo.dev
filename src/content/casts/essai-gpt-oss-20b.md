---
title: "Essai : gpt-oss-20b sur trois RTX 3060 de 12 Go"
pubDate: 2026-12-18
addedAt: 2026-12-17T09:38:30Z
description: "gpt-oss-20b essayé par le banc du labo sur trois RTX 3060 de 12 Go : la mémoire vidéo au pic, une vraie réponse rejouée à sa vitesse mesurée (102,5 jetons par seconde), les chiffres du banc et le verdict par jeu de cartes."
cast: "/casts/essai-gpt-oss-20b.cast"
poster: "npt:0:12"
caption: "Cinq scènes, toujours les mêmes d'un essai à l'autre : ce qu'on essaie, la mémoire vidéo, une réponse à la vitesse mesurée, les chiffres du banc, le verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ Ceci n'est pas une capture de la console : c'est une mesure rejouée. La réponse du modèle est réelle, mot pour mot, et chaque morceau s'affiche à l'instant où il est arrivé pendant le banc du 18 décembre 2026. Les chiffres sont recopiés du fichier public des résultats. Les titres, les barres et les pauses entre les scènes sont ajoutés. La deuxième barre de la scène 3 n'est pas une réponse rejouée : elle avance à la cadence médiane que le banc a mesurée pour qwen4-35b-a3b."
---

Cet essai est produit sans retouche à partir du [banc d'essai](/banc/) : le
banc a mesuré gpt-oss-20b dans la nuit du 18 décembre 2026, a gardé une de ses
réponses morceau par morceau, et un générateur unique
(`scripts/mkcast-essai.py`) en a fait cet enregistrement. Aucune phrase de
cette page n'est écrite par un modèle.

## Ce qui a été mesuré

| | |
|---|---|
| Modèle | gpt-oss-20b, Q4_K_M |
| Nom officiel | gpt-oss-20b |
| Moteur | llama.cpp b13409, contexte de 8k (le réglage du banc) |
| Matériel | trois RTX 3060 de 12 Go |
| Mémoire vidéo au pic | 4 159 + 3 733 + 3 897 = 11 789 Mio |
| Question | « En trois phrases, c'est quoi un homelab, pis pourquoi quelqu'un en voudrait un dans son sous-sol? » |
| Réponse | 134 morceaux à 102,5 jetons par seconde, après 1,1 s de raisonnement |
| Réglages | température 0, raisonnement au minimum (ce modèle ne le coupe pas) ; deux essais, le deuxième est montré |

## Les chiffres du banc

104,0 jetons par seconde en écriture, 3 792,1 en lecture,
0,17 s avant le premier jeton, 11 789 Mio de mémoire au pic.
Aux trois suites de tests : 7/7 (base), 4/4 (outils) et
4/8 (québécois).

La cadence de comparaison, 67,6 jetons par seconde, est celle de
qwen4-35b-a3b, le modèle qui répond dans le chat du site, au banc du
18 décembre 2026, sous llama.cpp et sur trois cartes. gpt-oss-20b écrit à 1,5 fois cette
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
