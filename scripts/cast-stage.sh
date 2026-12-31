#!/usr/bin/env bash
# Sets up the stage for a REAL asciinema TAKE and starts the recorder.
#
#   scripts/cast-stage.sh <cast-name> <output-file.cast> [cols] [rows] [repo to clone]
#
# What it does, in this order (the order is half the lesson):
#   1. tmux session `cast` on the named socket -L console, FIXED size
#      (window-size manual + resize) — otherwise tmux sizes it after the last
#      attached client and the recorder reads the wrong geometry;
#   2. two panes: commands on top, a watcher (get pods -w…) below;
#   3. the window is named after the cast, automatic-rename off;
#   4. the tmux bar and the prompt show "ludo" (the site's short name), set
#      HERE, before the take — never substituted afterwards, a substitution
#      that changes a word's length breaks zsh's cursor arithmetic;
#   5. the recorder in a fixed-size pty ATTACHED to the session
#      (cast-rec-attach.py), so that the tmux bar is in the frame.
# Ludo then attaches with `tmux switch-client -t cast` (or prefix s) and
# plays. `exit` in both panes closes the session and stops the recorder.
set -eu
name="${1:?cast name}"; out="${2:?.cast file}"; cols="${3:-96}"; rows="${4:-26}"; repo="${5:-}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Working repo: a THROWAWAY clone directly under ~/<name>, on master,
# so the prompt stays short ("ludo@labo:~/cloudflare-iac$") and nothing touches the real working tree
# (~/git/ludorl82/…). Refuses to overwrite an existing folder; delete it afterwards.
cwd="$HOME"   # no repo: the prompt is plain "ludo@labo:~$"
if [ -n "$repo" ]; then
  cwd="$HOME/$(basename "$repo" .git)"
  [ -e "$cwd" ] && { echo "already exists, not overwriting: $cwd" >&2; exit 1; }
  git clone -q "$repo" "$cwd" && git -C "$cwd" checkout -q master
fi
T=(tmux -L console)
# Window and pane targets are written "cast:" (the session, explicitly): a bare
# "cast" is also matched against the WINDOW NAMES of the caller's own session,
# and a caller sitting in a window named "cast-…" got its own window resized
# and split instead (2026-12-31).
pane_rows=$((rows - 1))   # the bar takes one line of the recorder's pty
"${T[@]}" kill-session -t cast 2>/dev/null || true
# CAST_ENV="VAR=value VAR2=value": variables pushed into the tmux session,
# hence into both shells, without being typed on screen (e.g. LAB_HOST_MAP for
# a clone that no longer has its sibling repos).
envargs=(); for kv in ${CAST_ENV:-}; do envargs+=(-e "$kv"); done
"${T[@]}" new -d -s cast "${envargs[@]}" -x "$cols" -y "$pane_rows" -c "$cwd"
"${T[@]}" set -t cast: window-size manual
"${T[@]}" resize-window -t cast: -x "$cols" -y "$pane_rows"
# Layout, top to bottom: the COMMANDS, an optional watcher pane
# (CAST_WATCH=1: a `get pods -w` that shows the effect live), and the
# NARRATION pane, reserved for text — no prompt, no command, see
# cast-narrate.sh. Ludo, 2026-09-20: « on peut garder le panneau du bas pour
# la narration ».
if [ "${CAST_WATCH:-0}" = 1 ]; then
  # `-l` gives the size of the NEW pane, and the second split applies to the
  # pane just created: 13 first (8 + 4 + the divider), then 4.
  "${T[@]}" split-window -v -l 13 -t cast: -c "$cwd"
  "${T[@]}" split-window -v -l 4 -t cast: -c "$cwd"
else
  "${T[@]}" split-window -v -l 5 -t cast: -c "$cwd"
fi
win="$("${T[@]}" display -p -t cast: '#{window_index}')"
"${T[@]}" rename-window -t "cast:$win" "$name"
"${T[@]}" set -t "cast:$win" automatic-rename off
sl="$("${T[@]}" show -gv status-left)"
"${T[@]}" set -t cast: status-left "$(printf '%s' "$sl" | sed 's/#(whoami)/ludo/')"
for p in $("${T[@]}" list-panes -t "cast:$win" -F "#{pane_index}"); do
  "${T[@]}" send-keys -t "cast:$win.$p" " source $here/cast-prompt-ludo.zsh; clear" Enter
done
"${T[@]}" select-pane -t "cast:$win.1"
sleep 2
for p in $("${T[@]}" list-panes -t "cast:$win" -F "#{pane_index}"); do
  line="$("${T[@]}" capture-pane -p -t "cast:$win.$p" | grep -v '^\s*$' | head -1)"
  case "$line" in *"ludo@labo:"*) ;; *) echo "pane $p: unexpected prompt: $line" >&2; exit 1;; esac
done
nohup python3 "$here/cast-rec-attach.py" "$cols" "$rows" "$out" >/tmp/cast-rec-attach.log 2>&1 &
echo $! > /tmp/cast-rec.pid
sleep 3
if grep -q "$(whoami)" "$out"; then echo "the recorder still sees $(whoami): aborting" >&2; kill "$(cat /tmp/cast-rec.pid)"; exit 1; fi
echo "stage ready: session cast ($cols x $rows, window $name, folder $cwd), recorder pid $(cat /tmp/cast-rec.pid) → $out"
echo "Ludo: tmux switch-client -t cast  ·  end: exit in both panes"
