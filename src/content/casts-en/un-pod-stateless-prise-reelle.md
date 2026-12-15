---
title: "A stateless pod changes nodes, for real"
pubDate: 2026-09-20
description: "The same eviction as in the reconstruction, redone for real on the cluster and captured as is: cordon the node, restart the deployment, and the pod ready on another node in 11.5 seconds, with the shell's timer to back it up, and a second pane that watches it come back to life live."
cast: "/casts/stateless-move-real.cast"
poster: "npt:0:43"
caption: "Three panes: the commands at the top, the pod dying and coming back live in the middle, the narration at the bottom. 11.5 seconds between the order and the pod ready elsewhere. None of those seconds moves data: there is none left in the pod. The narration is in French."
article: "un-pod-qui-voyage-leger"
session: "aucune"
frame: "none"
type: "prise-reelle"
disclaimer: "✔ This is a real capture, not a reconstruction: recorded on September 20, 2026 with asciinema in a dedicated tmux session, with no editing. The machine names are the real ones, the prompt is “ludo@labo” with no theme for the take, the keystrokes were sent by script and not typed by Ludo, and only pauses longer than two seconds are shortened."
---

This is the first recording on this site that is not a reconstruction. The
others are edited afterwards from the transcripts, and they say so. This one
was captured as is, in a tmux session opened for the occasion, with asciinema
listening.

The scenario is the one from [the article](/en/blog/un-pod-qui-voyage-leger/),
six weeks later, in a tmux session split in three: the commands at the top, a
`kubectl get pods -w` watching in the middle, and at the bottom a pane
reserved for narration, which says in one sentence what is being done. The
job scheduler runs on stella, I cordon stella, I restart the deployment, and
the middle pane shows the old pod go to Terminating while the new one goes
through Pending, ContainerCreating and Running on bob. The deployment uses
the Recreate strategy, so the old one dies before the new one is created,
exactly the sequence of an eviction. The shell's `time` gives the number:
11.5 seconds between the order and the pod ready on the other node. The
reconstruction said twelve. It was right, within half a second.

What was touched after the take, and nothing else: the pauses longer than two
seconds, shortened, and the container identifier in the tmux bar, replaced by
a name of the same length. The prompt is "ludo@labo", with no theme: for the
recording, Ludo preferred to remove his shell theme and keep a classic prompt
with the site's name, so the command starts thirty columns earlier. Bob and
stella are the machines' real names, which are those of my dogs. The
keystrokes, this time, were sent by script: Ludo typed the first ten takes,
the following ones are mine, with his set and his commands. It took those
takes to learn that substituting a name afterwards breaks zsh's cursor
arithmetic as soon as it changes the length of a word in a line being edited,
and that a grep on the file proves nothing, because zsh emits the letters one
by one. So the script checks the screen, replayed in an emulator, frame by
frame.
