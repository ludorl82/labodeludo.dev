---
title: "A stateless pod changes nodes in 12 seconds"
pubDate: 2026-08-07
description: "The same drain, twice. Before: the pod is riveted to its node's disk and its replacement stays Pending in front of eight free nodes. After its state moved to S3: ready on another node in 12 seconds."
cast: "/casts/stateless-move.cast"
poster: "npt:0:12"
caption: "The same drain, before and after: the pod riveted to its disk that stays Pending in front of eight free nodes, then the stateless pod that is ready on another node 12 seconds after the eviction, because there is nothing left to move. The recording is in French."
type: "simulation"
disclaimer: "⚠ This is not a live capture: it is a teaching simulation. The migration to S3 is real and both behaviours shown are true, but the drains were replayed for the recording, the timing is condensed, the original storage is simplified to a “local disk”, and the host names are fictional."
article: "un-pod-qui-voyage-leger"
---

Draining the node where my job scheduler runs, before and after taking its
state out to S3.

Before, the drain "succeeds", and the replacement pod stays `Pending`
forever: `volume node affinity conflict`. Its data lives on the disk of the
node we just emptied, so eight healthy nodes give zero candidates. The only
way out is to put the node back in service.

After, the same eviction is settled in 12 seconds, history intact, and none
of those seconds is spent moving data, because there is none left in the pod.
That is the whole difference between a workload that *keeps* its state and a
workload that hands it to a service whose job it is.
