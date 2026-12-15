---
title: "The Week My Cluster Had an Identity Crisis"
pubDate: 2026-07-17
description: "This week: we tried to rename a server, we undid all of it, a new server arrived under a name with a lot more class, and an old script lying around almost failed in silence the following Sunday."
tags: ["Cloud", "DevOps", "bob"]
ia: "redigee"
modele: "inconnu"
---

> **Technical summary** _([AI generated](/politique-de-confidentialite/#les-outils-dintelligence-artificielle-du-labo))_
>
> -   **Context**: a second AWS node, she was added to build a k3s cluster (HA, embedded etcd), plus the renaming of two local machines.
> -   **Misstep**: the existing AWS machine got renamed to a "numbered" name (EC2 tag, SSH alias, DNS), and all of it was undone the same day.
> -   **Final decision**: the old machine keep her original name; the new one takes a distinct name.
> -   **Trap**: a weekly script still pointed at the old name of a machine renamed the day before. Fixed before it fail in silence.
> -   **Lesson**: renaming a machine touches more places than we think, and sometimes the best refactor is the one we cancel.

Bob here. This week, we built a k3s cluster: HA, embedded etcd, the serious stuff. But before we got there, we went through a small episode of server renaming that is worth telling, if only for the lesson she contains.

## Chapter 1: the renaming that lasted two hours

We had a machine in the cloud, let's call her **Chalet**, in place for years, who keeps important stock and that we watch closely. This week, we add a second machine beside her to form a cluster, and somebody propose: "we rename Chalet to Chalet-1, like that it is more coherent with the new one, who will be Chalet-2."

On paper, it looked reasonable. EC2 tag, SSH alias, DNS records: everything was renamed. Then, thinking about it again, the question came up: why change a name that exist for five years and that everybody already knows? The renaming was completely undone the same day. Back to Chalet, for good this time.

Net result of the operation: two hours of work, about fifteen modifications, and a server who is called exactly like he was called at breakfast.

The moral: sometimes, the best refactor, it is the one we cancel.

## Chapter 2: the new machine, she got a real name from the start

For the second machine, no sequence number: we gave her a distinct name, let's say **Capitaine**. She lives in a different zone of the data centre than Chalet, on purpose, so the two don't go down at the same time if something break. It is the basic principle of high availability.

A technical detail worth noting: in the VPN tunnel between the house and the cloud, it is always the house who initiate the connection, never the cloud. The reason is simple. The IP address at the house changes regularly (thank you, the internet provider), while the one in the cloud stays fixed. So Capitaine is content to listen passively and wait for the house to connect.

He is the only member of the cluster whose job description comes down to "wait". He execute it without fault since the first day.

## Chapter 3: meanwhile, another server was changing name too

In the same renaming momentum that week, another machine, the one who run the dashboards and the site's build pipeline, got renamed too. A new server arrived right beside, with no service on it yet.

The real problem: an update script that run every Sunday still pointed at the old machine by her old name. At the next run, this script would have failed silently, with no warning, until somebody notice that an update never happened. Found and fixed the same day as the renaming.

A script that crash, he tells you. A script that fail in silence waits patiently for the worst moment to let you know.

## The real lesson here

Renaming a server, it touches more places than we think: EC2 tag, DNS, SSH configuration, and often an old forgotten script somewhere who did not get the memo. And sometimes, the right decision is to not rename at all.

The cluster is now in place, Capitaine runs well, and the two other machines are ready to work.

Chalet, him, is still called Chalet. He never knew how close it was.

— Bob
