#!/usr/bin/env bash
# Narration of a take, in a pane reserved for it.
#
#   scripts/cast-narrate.sh open  <tmux target>  → the pane shows nothing but
#       the narration: no prompt, no command. (A named pipe + `cat` in a loop,
#       started then cleared from the screen.)
#   scripts/cast-narrate.sh say   <text>         → one line, in pale grey (246,
#       the "dim" of the house palette), that appears at once: a sentence is
#       read, not watched being typed.
#   scripts/cast-narrate.sh close               → closes the pipe.
set -eu
F=/tmp/cast-narration
case "${1:?open|say|close}" in
  open)
    rm -f "$F"; mkfifo "$F"
    # `clear` is part of the command: it erases the prompt and the command
    # themselves. Above all no C-l afterwards, it would land in `cat`'s input
    # and show up as "^L".
    tmux -L console send-keys -t "${2:?target}" "clear; while :; do cat $F; done" Enter
    sleep 1.5 ;;
  say)
    printf '\033[38;5;246m  %s\033[0m\n' "${2:?text}" > "$F" ;;
  close)
    tmux -L console send-keys -t "${2:?target}" C-c 2>/dev/null || true
    rm -f "$F" ;;
esac
