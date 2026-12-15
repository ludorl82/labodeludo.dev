---
title: "My VMs move house"
pubDate: 2026-10-08
description: "Three sessions around moving VMs between two hypervisors: the NAS ruled out as shared storage, the script and the Home Assistant buttons built in one afternoon, the refusals met along the way, the console that moves its own session, then the headroom rule that refuses a move for real."
cast: "/casts/deplacer-les-vm.cast"
poster: "npt:1:30"
caption: "The thread of three sessions: the NAS ruled out, the plan in three pieces, a missing tool and a broken build that CI did not see, win11 refused twice, the console that survives its own move, the k3s switches, then a refusal from the headroom rule, four days later. The recording is in French."
frame: "none"
type: "reconstitution"
disclaimer: "⚠ This is not a live capture: it is a condensed reconstruction, edited afterwards from the real transcripts of three sessions, on October 7, 8 and 12, 2026. Ludo's requests are quoted word for word, typos included, except for host names; tool output is rewritten and shortened, the timing is compressed and names are sanitized: console-vm is the console, k3s-a and k3s-b the two k3s nodes without a graphics card."
article: ["virsh-migrate", "corollaire-copier-une-cible-qui-bouge"]
---

A server reboot had just frozen the console. Ludo's first idea: put the
console's disk on the NAS and make it highly available between the two
hypervisors. The agent advises against it, with facts from the lab: the NAS
reboots on its own after a firmware update, and a stuck NFS mount freezes the
whole host. It proposes copying the disk instead. Ludo does not want automatic
failover, only moves he triggers himself, from Home Assistant.

The next day, the module, the script and the buttons arrive in one afternoon,
with their misses: a tool absent from the script's declared list, then a
simple shellcheck note that breaks the host's build while CI stays green,
because it evaluates the configuration without compiling it. win11 is refused
twice, for a graphics card and then for a feature of its virtual processor.
Then the console moves itself, with the session that is writing the script
inside it: seven minutes, and the session answers from the other server.

Four days later, the headroom rule refuses a move for real, before touching
anything.

The article: [A vMotion Without VMware, and Without Shared Storage](/en/blog/virsh-migrate/).
