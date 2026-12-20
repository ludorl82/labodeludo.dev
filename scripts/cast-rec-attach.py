#!/usr/bin/env python3
# Starts the asciinema recorder from a pseudo-terminal of FIXED size, attached
# to the tmux session `cast`: the tmux bar is in the frame, and the geometry
# depends on no client. Usage: python3 scripts/cast-rec-attach.py 96 26 prise.cast
# (the `cast` session already exists, window-size manual, 96x25 to leave room for the bar).
import os, pty, sys, fcntl, termios, struct, signal
cols, rows, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
pid, fd = pty.fork()
if pid == 0:
    os.environ.pop("TMUX", None)
    os.environ["TERM"] = "xterm-256color"
    os.execvp(os.path.expanduser("~/.local/bin/asciinema"), ["asciinema", "rec", "--overwrite", "--idle-time-limit", "2",
        "-t", "Un pod stateless change de nœud", "-c", "tmux -L console attach -t cast", out])
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
os.kill(pid, signal.SIGWINCH)
while True:
    try:
        if not os.read(fd, 65536): break
    except OSError: break
os.waitpid(pid, 0)
