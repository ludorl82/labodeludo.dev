#!/usr/bin/env bash
# The race: the same question to two models, and the speed each server measured.
#
#   scripts/course-modeles.sh <name> <url> [question]   # ask, stream the answer, print tokens/s
#   scripts/course-modeles.sh bilan                     # the runs so far, side by side
#   scripts/course-modeles.sh journal                   # what llama-server logs, on its host
#   scripts/course-modeles.sh oublie                    # forget the runs
#
# <url> is the base of an OpenAI-compatible llama-server (http://host:port).
# The answer is streamed from /v1/chat/completions at temperature 0, without
# reasoning (reasoning_effort "none"), and printed as it arrives. The speed is
# NOT timed here: it is the server's own measurement, the `timings` object
# llama-server puts in the last chunk of the stream (predicted_n tokens in
# predicted_ms, the same numbers as the "eval time" line of its log). So the
# network and this script's slowness are not in the figure.
#
# Each run leaves <name>.json in $COURSE_ETAT (~/.local/state/course-modeles);
# `bilan` prints them fastest first, with a bar scaled to the fastest.
#
# `journal` follows the servers' log through journalctl, over ssh when
# COURSE_HOTE is set; COURSE_UNITES lists the systemd units, comma-separated
# (llama-qwen4 by default). It prints one line when a model has loaded and one
# per answer: the tokens written and the speed, as the server logged them.
#
# COURSE_LANGUE=en prints the messages in English (the default question stays
# in French: it is the bench's question, scripts/essais/*.json).
set -euo pipefail

ETAT=${COURSE_ETAT:-${XDG_STATE_HOME:-$HOME/.local/state}/course-modeles}
EN=$([ "${COURSE_LANGUE:-fr}" = en ] && echo 1 || true)
QUESTION_DEFAUT="En trois phrases, c'est quoi un homelab, pis pourquoi quelqu'un en voudrait un dans son sous-sol?"
unit=$([ -n "$EN" ] && echo 'tokens/s' || echo 'jetons/s')
# 67.2 -> "67,2" in French, "67.2" in English.
num() { if [ -n "$EN" ]; then printf '%s' "$1"; else printf '%s' "${1/./,}"; fi; }

case ${1:-} in
  journal)
    units=()
    IFS=, read -ra names <<<"${COURSE_UNITES:-llama-qwen4}"
    for u in "${names[@]}"; do units+=(-u "$u"); done
    follow=(journalctl "${units[@]}" -f -n 0 -o json)
    [ -n "${COURSE_HOTE:-}" ] && follow=(ssh -n "$COURSE_HOTE" "${follow[@]}")
    loaded=$([ -n "$EN" ] && echo 'model loaded' || echo 'modèle chargé')
    written=$([ -n "$EN" ] && echo 'tokens written' || echo 'jetons écrits')
    "${follow[@]}" |
      jq --unbuffered -r --arg loaded "$loaded" --arg written "$written" --arg unit "$unit" --arg en "$EN" '
        (._SYSTEMD_UNIT // .UNIT // "?" | sub("\\.service$"; "")) as $u
        | (.MESSAGE | if type == "string" then . else "" end) as $m
        | if ($m | test("model loaded")) then "\($u) : \($loaded)"
          elif ($m | test("prompt eval time") | not) and ($m | test(" eval time")) then
            ($m | capture("eval time = *[0-9.]+ ms / *(?<n>[0-9]+) tokens.*, *(?<s>[0-9.]+) tokens per second")) as $t
            | "\($u) : \($t.n) \($written), \(if $en == "" then ($t.s | sub("\\."; ",")) else $t.s end) \($unit)"
          else empty end'
    exit ;;

  oublie)
    rm -f "$ETAT"/*.json 2>/dev/null || true
    exit ;;

  bilan)
    shopt -s nullglob
    files=("$ETAT"/*.json)
    [ ${#files[@]} -gt 0 ] || { echo "no run yet: $0 <name> <url>" >&2; exit 1; }
    rows=$(jq -rs 'sort_by(-.jetons_s) | .[] | [.nom, .jetons_s] | @tsv' "${files[@]}")
    best=$(head -1 <<<"$rows" | cut -f2)
    last=$(tail -1 <<<"$rows" | cut -f2)
    while IFS=$'\t' read -r nom v; do
      bar=$(awk -v v="$v" -v b="$best" 'BEGIN { n = int(v / b * 44 + 0.5); if (n < 1) n = 1; while (n--) printf "█" }')
      printf '  %-15s %5s %s  %s\n' "$nom" "$(num "$(awk -v v="$v" 'BEGIN { printf "%.1f", v }')")" "$unit" "$bar"
    done <<<"$rows"
    if [ ${#files[@]} -gt 1 ]; then
      ratio=$(num "$(awk -v a="$best" -v b="$last" 'BEGIN { printf "%.1f", a / b }')")
      if [ -n "$EN" ]; then echo "  same question, same cards, temperature 0: $ratio times faster"
      else echo "  même question, mêmes cartes, température 0 : $ratio fois plus vite"; fi
    fi
    exit ;;

  ''|-h|--help)
    sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'
    exit 2 ;;
esac

NOM=$1 URL=${2:?url of the llama-server, http://host:port} QUESTION=${3:-$QUESTION_DEFAUT}
mkdir -p "$ETAT"
raw=$(mktemp)
trap 'rm -f "$raw"' EXIT
width=$(( $(tput cols 2>/dev/null || echo 80) - 2 ))

# Prints the pieces as they arrive, one per input line, wrapped at word
# boundaries (the terminal would cut in the middle of a word). A piece that
# starts with a space starts a word; one that does not continues the word in
# progress, and when that word no longer fits it is erased from the end of
# the line and written again on the next one (on a terminal only).
wrap() {
  local col=0 tok first=1 word=
  printf '  '
  while IFS= read -r tok; do
    [ -n "$first" ] && { tok=${tok# }; first=; }
    if [ "${tok:0:1}" = " " ]; then
      if [ $((col + ${#tok})) -gt "$width" ]; then printf '\n  '; tok=${tok# }; col=0; fi
      word=${tok# }
    else
      if [ $((col + ${#tok})) -gt "$width" ] && [ ${#word} -gt 0 ] && [ ${#word} -lt "$col" ] && [ -t 1 ]; then
        printf '\033[%dD\033[K\n  %s' "${#word}" "$word"; col=${#word}
      fi
      word+=$tok
    fi
    printf '%s' "$tok"; col=$((col + ${#tok}))
  done
  printf '\n'
}

printf '%s\n' "$NOM · $QUESTION" | fold -s -w "$((width + 2))"
jq -n --arg m "$NOM" --arg q "$QUESTION" '{
    model: $m, stream: true, temperature: 0, reasoning_effort: "none",
    messages: [ { role: "user", content: $q } ] }' |
  curl -sfN -H 'content-type: application/json' "$URL/v1/chat/completions" -d @- |
  tee "$raw" |
  sed -u -n 's/^data: //p' | grep --line-buffered -v '^\[DONE\]' |
  jq --unbuffered -rj '(.choices[0].delta.content // empty) | gsub("\n"; " ") + "\n"' |
  wrap

# The last chunk that carries `timings` is the server's own measurement.
timings=$(sed -n 's/^data: //p' "$raw" | grep -v '^\[DONE\]' | jq -c 'select(.timings) | .timings' | tail -1)
[ -n "$timings" ] || { echo "no timings in the stream: is $URL a llama-server?" >&2; exit 1; }
jq -c --arg nom "$NOM" --arg url "$URL" '{
    nom: $nom, url: $url, jetons: .predicted_n, ms: .predicted_ms,
    jetons_s: .predicted_per_second }' <<<"$timings" > "$ETAT/$NOM.json"
n=$(jq -r .predicted_n <<<"$timings")
s=$(num "$(jq -r '.predicted_ms / 1000 * 100 | round / 100' <<<"$timings")")
v=$(num "$(jq -r '.predicted_per_second * 10 | round / 10' <<<"$timings")")
if [ -n "$EN" ]; then echo "  → $n tokens in $s s: $v tokens/s (measured by llama-server)"
else echo "  → $n jetons en $s s : $v jetons/s (mesuré par llama-server)"; fi
