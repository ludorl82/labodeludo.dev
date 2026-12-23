# The visitor's shell in the browser. The real console loads powerlevel10k and
# four plugins; under emulation that costs seconds at every prompt, so this is
# a plain zsh prompt drawn to look the same: the user, the time, the directory
# on cyan with the powerline arrow, an × on the right when a command fails.
setopt promptsubst
export LANG=C.UTF-8 TERM=${TERM:-xterm-256color} EDITOR=vi
# The directory segment opens with a notch (the arrow drawn in the terminal's
# background colour) and a blank line separates each prompt from the output
# above, as powerlevel10k does in the real console.
PROMPT=$'\n%n \uf017 %* %K{6}%F{0}\ue0b0 \uf07c %~ %k%F{6}\ue0b0%f '
RPROMPT='%(?..%F{1}×%f)'
HISTFILE=~/.zsh_history HISTSIZE=1000 SAVEHIST=1000
# The console's own key bindings (ludorl82/.shell-configs), unchanged.
source ~/.zsh/bindings.zsh
alias ll='ls -alF --color'
alias grep='grep --color=auto'
cd ~/tmp 2>/dev/null
# Straight into tmux on the serial line, as the console does on login.
if [[ -z "$TMUX" && "$(tty)" == /dev/ttyS0 ]]; then
  exec tmux new-session -A -s console -n console
fi
