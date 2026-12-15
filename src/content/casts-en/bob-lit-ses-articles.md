---
title: "Bob reads his articles"
pubDate: 2026-09-12
description: "Five questions asked to the site's chatbot, and its real answers, after it finally got access to the content of its own articles, and not only to their titles. A detail buried in the middle of a text, a publication date, a follow-up question with no subject, an answer that stays in English, and a refusal."
cast: "/casts/bob-lit-ses-articles.cast"
poster: "npt:0:08"
caption: "Each exchange shows a property that semantic search made possible, or a guardrail that had to be added after breaking it. Most of the recording is in French."
article: "bob-mon-jarvis-a-la-quebecoise"
session: "aucune"
type: "chat"
disclaimer: "⚠ Unlike the other recordings here, these are not reconstructed answers: they were captured word for word on September 11, 2026 on the site's public interface, links included. Only the timing is compressed and the questions were chosen."
---

There is already a recording of the chatbot on this site. That one showed
that it refuses to agree, that it refuses to make things up, and that it
changes language without changing voice. It showed it with a corpus it could
not read: at the time, it was only given the **catalogue** of the articles,
meaning title, date, and a description cut at 80 characters.

This one shows the difference that access to the text makes.

The first exchange is the easiest to verify and the hardest to fake: the
`mount.nfs` frozen in D state is written nowhere in the index. It is a detail
in the middle of an article of several thousand words. Before, the best
possible answer was "it is in such article". Now it is the answer, with the
link as a bonus.

The second one places the article **in time**: "le 11 septembre dernier"
(last September 11). That date is not decorative: it comes from a fix. Without
it, a passage cut out of the middle of a text reads like the present, and the
robot has already explained to a visitor that the blog's chatbot had been
unplugged for good. While being the chatbot. Live.

The third is the one I am happiest with, because it is the exact pair that
produced that bug. "Est-ce qu'il va y avoir une suite ?" (will there be a
sequel?) carries no subject: a sequel to what? The turn before says it, and
the search now vectorizes both phrasings so it does not go looking for just
anything. And the answer does not stop there: it resolves the question **and**
refuses to invent a date that does not exist.

The fourth stays in English from start to finish. It looks like a given, and
it is not: the retrieved excerpts are the closest thing to the question in the
prompt, and French excerpts were pulling the whole answer back into French,
more strongly than the language instruction, even though it comes after.

The last one closes the loop. Reading your own articles does not mean knowing
everything, and a robot with access to more text has no more right to make
things up.
