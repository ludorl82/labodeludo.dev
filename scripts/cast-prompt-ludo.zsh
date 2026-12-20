# Prompt for the recording stage (Ludo, 2026-09-20): NO theme. Powerlevel10k
# is torn down for the session and the prompt is "ludo@labo:~$", all in white
# (BASE colour 15, which the player's `labo` theme renders as #ffffff, the
# site's white). No green: syntax highlighting paints the command green, and
# a green prompt blended into it. No bold either, it takes up room. The
# shell plugins (suggestions, highlighting, history) stay.
prompt_powerlevel9k_teardown 2>/dev/null
unset RPROMPT
PROMPT='%F{15}ludo@labo:%~$%f '

# Interactive comments, to narrate the take: "# what we are doing" typed in
# the console is shown without running anything. zsh does not accept them by
# default. Highlighting draws them in pale grey (246, the "dim" of the house
# palette) so they stand apart from the commands, in green.
setopt interactive_comments
ZSH_HIGHLIGHT_STYLES[comment]='fg=246'
