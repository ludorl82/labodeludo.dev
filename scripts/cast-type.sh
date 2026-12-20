#!/usr/bin/env bash
# Types a line into a tmux pane at human pace (45–115 ms/character), then Enter.
t="$1"; shift; text="$*"
for ((i=0; i<${#text}; i++)); do
  tmux -L console send-keys -t "$t" -l -- "${text:$i:1}"
  sleep "$(awk -v r=$RANDOM 'BEGIN{printf "%.3f", 0.045 + (r%71)/1000}')"
done
tmux -L console send-keys -t "$t" Enter
