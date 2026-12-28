---
title: "Essai : qwen4-35b-a3b sur trois RTX 3060"
pubDate: 2026-12-12
addedAt: 2026-12-14T21:26:42Z
description: "Le modèle qui répond dans le chat du site, essayé sur les trois cartes du labo : la mémoire vidéo qu'il occupe à 256k de contexte, une vraie réponse rejouée à sa vitesse mesurée (environ 68 jetons par seconde), les chiffres du banc et le verdict."
cast: "/casts/essai-qwen4-35b-a3b.cast"
poster: "npt:0:20"
caption: "Cinq scènes, toujours les mêmes d'un essai à l'autre : ce qu'on essaie, la mémoire vidéo, une réponse à la vitesse mesurée, les chiffres du banc, le verdict."
session: "aucune"
type: "mesure"
disclaimer: "⚠ Ceci n'est pas une capture de la console : c'est une mesure rejouée. La réponse du modèle est réelle, mot pour mot, et chaque morceau s'affiche à l'instant où il est arrivé, le 12 décembre 2026, sur le serveur du labo. Les chiffres du banc sont recopiés du fichier public des résultats. Les titres, les barres et les pauses entre les scènes sont ajoutés. La deuxième barre de la scène 3 n'est pas une réponse rejouée : elle avance à la cadence médiane que le banc a mesurée pour qwen38-27b."
---

Premier enregistrement d'un nouveau type, « mesure » : un essai du banc
montré plutôt que raconté. Un générateur unique
(`scripts/mkcast-essai.py`) le produit à partir d'un fichier de mesures ; le
même fichier redonne le même enregistrement, octet pour octet.

L'enregistrement existe en deux largeurs, 80 et 44 colonnes : sur un
téléphone, la page prend la version étroite, pour que le texte reste lisible.
Les boutons sous le lecteur mènent aux cinq scènes.

## Ce qui a été mesuré

| | |
|---|---|
| Modèle | qwen4-35b-a3b, UD-Q4_K_XL (Unsloth) |
| Nom officiel | Qwen4-35B-A3B |
| Moteur | llama.cpp b13119, contexte de 256k, un créneau |
| Matériel | trois RTX 3060 de 12 Go |
| Mémoire vidéo, modèle chargé | 11 505, 11 835 et 9 147 Mio, soit 32 487 Mio |
| Question | « En trois phrases, c'est quoi un homelab, pis pourquoi quelqu'un en voudrait un dans son sous-sol? » |
| Réponse | 192 jetons à 67,7 jetons par seconde (chiffre du serveur) |
| Réglages | température 0, sans raisonnement ; trois essais, le deuxième est montré |

## Ce qui vient du banc

Les chiffres de la scène 4 sont ceux du [banc d'essai](/banc/) du
11 décembre 2026 (llama.cpp b13043, trois cartes) : 67,4 jetons par seconde
en écriture, 1 885,2 en lecture, 0,28 s avant le premier jeton, 24 121 Mio de
mémoire au pic, et 7 sur 7, 4 sur 4 et 7 sur 8 aux trois suites de tests. Le
banc charge le modèle avec un contexte plus petit que celui du chat, d'où
l'écart de mémoire avec la scène 2.

La cadence de comparaison, 18,5 jetons par seconde, est celle de
qwen38-27b au banc du 7 décembre 2026, sur les mêmes cartes.

## Ce que l'enregistrement ne dit pas

Une seule question ne juge pas un modèle : la qualité se lit dans les suites
de tests du banc, pas dans cette réponse. Et le banc n'a pas essayé ce modèle
sur une seule carte ; le « non » du verdict vient de la mémoire qu'il occupe,
pas d'un essai raté.
