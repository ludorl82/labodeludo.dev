#!/usr/bin/env bash
# Mesure ce que le modèle relit quand une ligne change dans son prompt.
#
#   scripts/voice/mesure-prefixe.sh haut       # l'heure en TÊTE du prompt système
#   scripts/voice/mesure-prefixe.sh bas        # l'heure en QUEUE du prompt système
#   scripts/voice/mesure-prefixe.sh question   # l'heure dans la QUESTION
#   scripts/voice/mesure-prefixe.sh journal    # ce que llama-server dit avoir relu
#   (top et end, en anglais, valent haut et bas)
#
# Trois questions de suite, le même prompt chaque fois, sauf l'heure à la
# seconde. Ollama (llama.cpp) ne réutilise que le plus long PRÉFIXE commun avec
# la requête précédente, et sur un modèle hybride (Qwen3.5 et suivants), il ne
# peut reprendre qu'à un point de contrôle pris AVANT la première différence :
# au début du message de l'utilisateur, ou 4 et 4 + n_ubatch jetons avant la
# fin du prompt (1 028, avec le n_ubatch de 1 024 que règle Ollama).
#
# L'appel passe par l'API OpenAI (/v1/chat/completions), que parlent Ollama et
# llama-server. Avec llama-server, la réponse porte ses mesures (timings) : le
# temps de lecture ET le nombre de jetons vraiment relus. Ollama /v1 n'en donne
# aucune : on affiche alors la durée de la requête (un seul jeton généré, donc
# presque toute de lecture). Le mode « journal » lit le journal du serveur, à
# lancer dans un autre terminal, sur l'hôte, ou d'ailleurs avec
# OLLAMA_HOTE=<hôte> (par ssh) ; MESURE_UNITE nomme l'unité systemd (ollama
# par défaut).
#
# MESURE_LANGUE=en affiche les messages en anglais (le prompt reste le même).
#
# Le prompt est fait des parties publiques de celui de la voix : la persona de
# Bob et les règles vocales. Le vrai ajoute la liste des appareils de la maison.
#
# Pas de num_ctx ni de keep_alive : le serveur règle le contexte pour tout le
# monde (131072) ; en envoyer un autre ferait recharger le modèle sous Ollama.
set -euo pipefail

OU=${1:-haut}
case $OU in top) OU=haut ;; end) OU=bas ;; esac
OLLAMA=${OLLAMA:-http://localhost:11434}
MODELE=${MODELE:-qwen4}
ICI=$(cd "$(dirname "$0")" && pwd)
EN=$([ "${MESURE_LANGUE:-fr}" = en ] && echo 1 || true)

if [ "$OU" = journal ]; then
  suivre=(journalctl -u "${MESURE_UNITE:-ollama}" -f -n 0 -o cat)
  [ -n "${OLLAMA_HOTE:-}" ] && suivre=(ssh -n "$OLLAMA_HOTE" "${suivre[@]}")
  relus=$([ -n "$EN" ] && echo 'tokens re-read' || echo 'jetons relus')
  "${suivre[@]}" |
    grep --line-buffered 'prompt eval time' |
    sed -u -E "s/.*prompt eval time = *[0-9.]+ ms \/ *([0-9]+) tokens.*/llama-server : \1 $relus/"
  exit
fi

PROMPT=$(cat "$ICI/../../src/data/bob-persona.md" "$ICI/voice-rules.txt")
QUESTION="Quel jour on est ?"

question() {
  local heure systeme demande
  heure="Il est $(date +%H:%M:%S)."
  systeme=$PROMPT demande=$QUESTION
  case $OU in
    haut)     systeme="$heure"$'\n\n'"$PROMPT" ;;
    bas)      systeme="$PROMPT"$'\n\n'"$heure" ;;
    question) demande="$heure $QUESTION" ;;
    *)        echo "usage : $0 haut|bas|question|journal (top|end en anglais)" >&2; exit 2 ;;
  esac
  jq -n --arg m "$MODELE" --arg s "$systeme" --arg q "$demande" '{
      model: $m, stream: false, reasoning_effort: "none", max_tokens: 1,
      messages: [ { role: "system", content: $s },
                  { role: "user",   content: $q } ] }' |
    curl -sf -w '\n%{time_total}\n' -H 'content-type: application/json' \
      "$OLLAMA/v1/chat/completions" -d @-
}

if [ -n "$EN" ]; then
  case $OU in
    haut)     echo "the time at the top of the system prompt" ;;
    bas)      echo "the time at the end of the system prompt" ;;
    question) echo "the time in the question" ;;
  esac
else
  case $OU in
    haut)     echo "l'heure en tête du prompt système" ;;
    bas)      echo "l'heure à la fin du prompt système" ;;
    question) echo "l'heure dans la question" ;;
  esac
fi
for i in 1 2 3; do
  rep=$(question)
  corps=$(head -n -1 <<<"$rep") total=$(tail -1 <<<"$rep")
  # llama-server : timings.prompt_ms et prompt_n ; Ollama /v1 : rien, la durée totale.
  ms=$(jq -r '.timings.prompt_ms // empty' <<<"$corps")
  n=$(jq -r '.timings.prompt_n // empty' <<<"$corps")
  if [ -n "$ms" ]; then
    s=$(awk -v ms="$ms" 'BEGIN { printf "%.2f", ms / 1e3 }')
    if [ -n "$EN" ]; then echo "  question $i: prompt read in $s s ($n tokens re-read)"
    else echo "  question $i : prompt lu en ${s/./,} s ($n jetons relus)"; fi
  else
    s=$(awk -v t="$total" 'BEGIN { printf "%.2f", t }')
    if [ -n "$EN" ]; then echo "  question $i: answered in $s s (whole request)"
    else echo "  question $i : réponse en ${s/./,} s (requête entière)"; fi
  fi
  sleep 2
done
