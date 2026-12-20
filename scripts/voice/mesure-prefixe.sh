#!/usr/bin/env bash
# Measures what the model re-reads when one line of its prompt changes.
#
#   scripts/voice/mesure-prefixe.sh haut       # the time at the TOP of the system prompt
#   scripts/voice/mesure-prefixe.sh bas        # the time at the END of the system prompt
#   scripts/voice/mesure-prefixe.sh question   # the time in the QUESTION
#   scripts/voice/mesure-prefixe.sh journal    # what llama-server says it re-read
#   (top and end, in English, mean haut and bas)
#
# Three questions in a row, the same prompt each time, except for the time to
# the second. Ollama (llama.cpp) only reuses the longest common PREFIX with the
# previous request, and on a hybrid model (Qwen3.5 and later) it can only
# resume from a checkpoint taken BEFORE the first difference: at the start of
# the user's message, or 4 and 4 + n_ubatch tokens before the end of the
# prompt (1,028, with the n_ubatch of 1,024 that Ollama sets).
#
# The call goes through the OpenAI API (/v1/chat/completions), which Ollama
# and llama-server both speak. With llama-server the response carries its
# measurements (timings): the read time AND the number of tokens actually
# re-read. Ollama /v1 gives none: the request duration is shown instead (a
# single token generated, so almost all of it is reading). The "journal" mode
# reads the server's log, to be started in another terminal, on the host, or
# from elsewhere with OLLAMA_HOTE=<host> (over ssh); MESURE_UNITE names the
# systemd unit (ollama by default).
#
# MESURE_LANGUE=en prints the messages in English (the prompt stays the same).
#
# The prompt is made of the public parts of the voice prompt: Bob's persona
# and the voice rules. The real one adds the list of the house's devices.
#
# No num_ctx and no keep_alive: the server sets the context for everyone
# (131072); sending another one would make Ollama reload the model.
set -euo pipefail

WHERE=${1:-haut}
case $WHERE in top) WHERE=haut ;; end) WHERE=bas ;; esac
OLLAMA=${OLLAMA:-http://localhost:11434}
MODELE=${MODELE:-qwen4}
HERE=$(cd "$(dirname "$0")" && pwd)
EN=$([ "${MESURE_LANGUE:-fr}" = en ] && echo 1 || true)

if [ "$WHERE" = journal ]; then
  follow=(journalctl -u "${MESURE_UNITE:-ollama}" -f -n 0 -o cat)
  [ -n "${OLLAMA_HOTE:-}" ] && follow=(ssh -n "$OLLAMA_HOTE" "${follow[@]}")
  reread=$([ -n "$EN" ] && echo 'tokens re-read' || echo 'jetons relus')
  "${follow[@]}" |
    grep --line-buffered 'prompt eval time' |
    sed -u -E "s/.*prompt eval time = *[0-9.]+ ms \/ *([0-9]+) tokens.*/llama-server : \1 $reread/"
  exit
fi

PROMPT=$(cat "$HERE/../../src/data/bob-persona.md" "$HERE/voice-rules.txt")
QUESTION="Quel jour on est ?"

question() {
  local clock system ask
  clock="Il est $(date +%H:%M:%S)."
  system=$PROMPT ask=$QUESTION
  case $WHERE in
    haut)     system="$clock"$'\n\n'"$PROMPT" ;;
    bas)      system="$PROMPT"$'\n\n'"$clock" ;;
    question) ask="$clock $QUESTION" ;;
    *)        echo "usage : $0 haut|bas|question|journal (top|end en anglais)" >&2; exit 2 ;;
  esac
  jq -n --arg m "$MODELE" --arg s "$system" --arg q "$ask" '{
      model: $m, stream: false, reasoning_effort: "none", max_tokens: 1,
      messages: [ { role: "system", content: $s },
                  { role: "user",   content: $q } ] }' |
    curl -sf -w '\n%{time_total}\n' -H 'content-type: application/json' \
      "$OLLAMA/v1/chat/completions" -d @-
}

if [ -n "$EN" ]; then
  case $WHERE in
    haut)     echo "the time at the top of the system prompt" ;;
    bas)      echo "the time at the end of the system prompt" ;;
    question) echo "the time in the question" ;;
  esac
else
  case $WHERE in
    haut)     echo "l'heure en tête du prompt système" ;;
    bas)      echo "l'heure à la fin du prompt système" ;;
    question) echo "l'heure dans la question" ;;
  esac
fi
for i in 1 2 3; do
  reply=$(question)
  body=$(head -n -1 <<<"$reply") total=$(tail -1 <<<"$reply")
  # llama-server: timings.prompt_ms and prompt_n; Ollama /v1: nothing, the total duration.
  ms=$(jq -r '.timings.prompt_ms // empty' <<<"$body")
  n=$(jq -r '.timings.prompt_n // empty' <<<"$body")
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
