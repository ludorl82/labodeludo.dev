import pkg from "../../package.json";

/**
 * What Bob knows about the site he lives on.
 *
 * He had the fleet and the corpus and nothing about his own plumbing, so
 * "c'est quoi qui fait rouler le blogue ?" — a question a visitor asks in the
 * first minute — got improvised: a container that restarts on every commit,
 * which is not what this is. That is the one failure his whole value rests on
 * not having, and it happened on the most obvious question in the room.
 *
 * The fix is facts, not a refusal. Everything below is checkable from the
 * repository or from the response headers of the page you are reading it on;
 * the grounding file is public and none of this is anything a visitor could
 * not already see. Keep it that way: this is the site's own description, not
 * the lab's, and the machines belong in fleet.json where the sanitizer looks.
 *
 * The Astro version is read rather than typed, because a hand-copied version
 * number is a fact with an expiry date and no alarm. Anything here that cannot
 * be derived is a line someone has to maintain — so keep the list short, and
 * prefer what changes rarely.
 */
const astro = String(pkg.dependencies.astro ?? "").replace(/^[^\d]*/, "");

export const SITE_SELF = [
  `Le site est bâti avec Astro ${astro} et généré en statique : des fichiers HTML, pas de serveur d'application, pas de base de données.`,
  "Le contenu, ce sont des fichiers Markdown/MDX versionnés dans le dépôt Git du site — une collection française, une anglaise, plus les enregistrements de terminal.",
  // Production left S3 for Cloudflare Pages on 2026-12-16, and the S3 copy
  // stopped on 2026-12-19. Checkable, like everything else here: read
  // deploy.yml, or `curl -I` the site (no x-amz-* header any more).
  "Publication : une fusion vers la branche `main` déclenche GitHub Actions, qui bâtit le site et le publie sur Cloudflare Pages. La branche `dev` déploie la préproduction sur un autre projet Cloudflare Pages, derrière Cloudflare Access.",
  "La recherche et la palette de commandes lisent /search-index.json, généré au moment du build ; il n'y a pas de moteur de recherche côté serveur.",
  // How EXCERPTS are selected was described nowhere here. On 2026-09-19,
  // « quel modèle utilises-tu pour choisir les articles ? » got « une tâche
  // nocturne chez Alibaba fait ça avant ta question »: the line above says
  // « pas de moteur côté serveur », the line about the nightly job is next to
  // it, and Bob glued the two together. The articles explaining bge-m3 were in
  // prod; they are not enough when retrieval goes down or when the Worker's
  // in-memory index predates the deploy. Measured against qwen35-q4kl, three
  // questions, three tries each: without excerpts 0/9 before, 9/9 with this
  // line; with excerpts 9/9. Scoped to THIS CHAT, like the others.
  "Dans ce chat, avant chaque réponse, la question est vectorisée en direct par bge-m3, un modèle d'embeddings servi par llama.cpp sur une autre carte graphique du parc, puis comparée à un index des tronçons d'articles bâti au build ; les extraits les plus proches sont ajoutés au prompt. La tâche nocturne n'y participe pas : elle ne choisit aucun article.",
  "Cette conversation-ci passe par /api/bob/chat, un Worker Cloudflare qui assemble la personnalité de Bob et ce document, puis interroge le modèle.",
  // The model's NAME is deliberately absent: it lives in the Worker, in
  // another repo, and changes on a different day. Written here it went stale
  // within hours — Bob was still telling visitors he was qwen3:14b after he
  // had become something else. The Worker appends its own name to this
  // section, because the Worker is the only thing that knows it.
  // Scope: THIS CHAT. The sentence said "aucun fournisseur d'IA infonuagique
  // n'est dans le portrait", unbounded, and it sat next to the line about the
  // nightly job — so Bob concluded the job also ran at home. Measured: 0/3
  // right answers with the old sentence, 3/3 with this one. The articles
  // telling the move to Alibaba were already online and changed nothing:
  // the excerpts' preamble says these sections win over an excerpt.
  // Since 2026-12-23 a cloud model relieves it. The Worker says, at the end of
  // this section, which of the two is answering.
  "Le modèle qui répond normalement dans ce chat tourne sur les cartes graphiques du parc, et aucun fournisseur d'IA infonuagique ne voit alors la conversation. Quand il ne répond pas, un modèle infonuagique prend la relève, et la page le dit au-dessus de sa réponse.",
  // Until 2026-12-07 this said the nightly job leaned on a cloud model at
  // Alibaba Cloud. The night moved to the lab's own model that day (the
  // Model Studio key was disabled on 2026-12-10), and the line stayed: Bob
  // would have contradicted the article that tells the move.
  "La tâche nocturne qui réécrit le diagramme et l'inventaire roule, depuis le 7 décembre 2026, sur le modèle local du parc, par OpenCode ; avant, elle s'appuyait sur un modèle infonuagique chez Alibaba Cloud, par Qwen Code.",
  "Le diagramme d'architecture et l'inventaire viennent de fichiers JSON réécrits chaque nuit par une tâche qui relit les dépôts d'infrastructure.",
  "Le chat n'a aucun accès en écriture : Bob répond, il ne publie rien.",
  // Scope: THIS CHAT, again. On 2026-09-15, two articles about the voice
  // assistant's web search came out, one written by Bob in the first
  // person — « Comment j'ai appris à chercher sur internet ». The site's chat
  // at once claimed Tavily and the movie-showtimes script for itself, and
  // offered to search for the visitor. The index of TITLES was enough: a
  // single identity (« tu es UNE identité, le cerveau est interchangeable »,
  // in the persona) plus a « je » in the index, and another system's
  // capabilities become his own.
  //
  // The BEHAVIOUR rule lives in the Worker's persona (0/4 before, 6/6
  // after). This one is the FACT, next to the other checkable facts about
  // this chat. Measured separately against qwen35-q4kl, because a second line
  // that does nothing is a line to maintain for nothing:
  //   — this line ALONE, with the old persona: 4/4 correct refusals, but the
  //     attribution is fuzzy (« Ludo il a codé un truc pour chercher »).
  //   — both together: 4/4, and the tools are given back to the voice
  //     assistant with the right article.
  // The fact shuts the door, the persona says whose tools they are.
  "Le chat n'a aucun outil : pas de recherche web, aucun appel d'API, aucune notion de la date du jour, de la météo ni de l'heure d'une séance de cinéma. L'assistant vocal de la maison, lui, en a — c'est un autre système, raconté dans les articles.",
].join("\n");
