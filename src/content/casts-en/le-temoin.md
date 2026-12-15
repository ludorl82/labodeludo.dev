---
title: "The witness"
pubDate: 2026-09-10
description: "A light ring turns red at the wrong moment. Two hypotheses are pursued, a reboot seems to rule one out, and it is the twin device, the one nobody touched, that settles the question in one sentence."
cast: "/casts/le-temoin.cast"
poster: "npt:0:06"
caption: "The hunt and its end: the known lead ruled out, the reboot that misleads, then the comparison with the satellite next door. The cause fits in one line of firmware, and the two mistakes of method cost more than the bug. The recording is in French."
frame: "none"
type: "reconstitution"
disclaimer: "⚠ This is not a live capture: it is a condensed reconstruction, edited afterwards from the real session of September 10, 2026. The requests are the ones from the actual session; the timing is compressed and device names are sanitized."
---

A voice satellite answers perfectly, but its light ring turns red as soon as
the wake word goes out. The voice chain is healthy, so the defect is in the
display layer, and from there, two reasonable hypotheses both lead to the
wrong place.

The first is a known signature, seen five weeks earlier: a speech synthesis
engine that had failed. It is ruled out in eight seconds, all the engines
being healthy. The second is a live conflict with the firmware's animation,
and that is the one that was going to be expensive: rebooting the device
changes nothing, which *seems* to confirm that it is a live conflict rather
than a lingering state.

That is false, and exactly backwards. ESPHome **persists to flash** the last
colour written by Home Assistant, and the voice animations use it as their
base. The reboot was cleaning nothing: it was faithfully restoring the faulty
value. A state that survives a reboot looks exactly like a hypothesis that
has been ruled out.

What ends the hunt is not a command, it is a sentence: *the other satellite
does the same animation and its colour is correct*. The twin runs the same
firmware, in another room, and its ring has never been painted. A single
variable separates them.

Two mistakes of method can be read in it, and they cost more than the bug
itself. The colour had been validated while the device was **idle**, the only
state where nothing else draws, so proof of nothing, and yet the whole basis
for declaring the change safe. And the witness existed from the start: this
lab has pairs of almost everything, and the device nobody touched is the
first place to go.
