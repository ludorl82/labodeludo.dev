---
title: "Politique de confidentialité"
---

Le labo de Ludo est un blogue personnel. Cette page couvre ce qui touche à la vie privée sur ce site : la lecture du blogue, le robot conversationnel « Parler à Bob », les outils d'intelligence artificielle qui font tourner le labo, et l'intégration LinkedIn utilisée pour publier du contenu.

Dernière mise à jour : 23 décembre 2026.

## Le blogue

Ce site est statique (Astro, hébergé sur S3) et ne fait tourner aucun système de compte, de commentaire ou de tracking publicitaire.

Le site utilise Google Analytics 4 pour mesurer la fréquentation (pages vues, provenance, type d'appareil, pays). Ces données sont agrégées et ne servent qu'à savoir quels articles sont lus. Aucune donnée n'est revendue ni utilisée à des fins publicitaires.

## Le robot « Parler à Bob »

Le site propose un robot conversationnel qui répond aux questions sur le labo à partir des articles publiés ici.

- **Les questions sont normalement traitées par un modèle qui roule sur mon propre matériel**, dans le labo. Le service qui reçoit la question (un Worker Cloudflare) la relaie au labo par un tunnel chiffré et retourne la réponse.
- **Quand ce modèle ne répond pas, un modèle infonuagique prend la relève**, depuis le 23 décembre 2026 : Claude Haiku, d'Anthropic. La question, la conversation en cours, la page affichée et ce que montre le terminal du site sont alors transmis à Anthropic par OpenRouter, un intermédiaire, tous deux aux États-Unis. Ni l'adresse IP ni aucun identifiant du visiteur ne les accompagnent. Chaque réponse donnée de cette façon est précédée d'une ligne qui le dit. Mieux vaut ne rien écrire de personnel dans la boîte de dialogue.
- **Les questions sont comptées, pas conservées telles quelles avec leur auteur.** Le texte de chaque question est gardé pendant 35 jours, avec un compteur, sans adresse IP, sans identifiant de session et sans la réponse. Cette liste sert à choisir les questions suggérées sous la boîte de dialogue. Une question qui ressemble à une adresse (courriel, URL, numéro de téléphone) est refusée à l'entrée et n'est jamais enregistrée.
- **La sélection des questions suggérées est faite au labo, elle aussi.** Elle a été confiée à un modèle hébergé (Alibaba Cloud Model Studio, région de Singapour) du 13 au 15 septembre 2026 : la liste comptée des questions lui était transmise une fois par jour. **Ce n'est plus le cas depuis le 15 septembre 2026** — la sélection est revenue sur mon propre matériel. La liste comptée ne sort plus du labo.
- **La conversation elle-même n'est pas enregistrée** au-delà de la session en cours dans le navigateur.

## Les outils d'intelligence artificielle du labo

Ce blogue documente un labo maison dont la configuration est décrite en code et entretenue avec des assistants d'intelligence artificielle. Pour que ce soit clair :

- **Des fournisseurs externes voient la configuration du labo.** Des visiteurs, ils ne voient que les questions posées au robot pendant une relève (plus haut). Voici qui voit quoi, depuis le 7 décembre 2026 :
  - **La relecture de nuit de ma documentation privée tourne au labo.** Chaque nuit, une tâche compare mes notes techniques à mes dépôts de configuration et corrige ce qui a changé. Elle tourne sur un modèle installé sur une machine du labo (Qwen4) : mes dépôts privés ne sont plus transmis à un fournisseur pour ce travail. De septembre au 7 décembre 2026, ils l'étaient, à Alibaba Cloud Model Studio (région de Singapour).
  - **Le dessin des pages [/architecture](/architecture/) et [/inventaire](/inventaire/) tourne au labo aussi**, sur le même modèle (Qwen4), depuis le 7 décembre 2026. De septembre au 7 décembre 2026, il passait par Alibaba Cloud Model Studio (région de Singapour), qui ne recevait que les instantanés publics de mes dépôts, ceux qu'on peut déjà consulter sur GitHub.
  - **Anthropic (Claude) voit mes dépôts de configuration et mes notes techniques**, privés compris. C'est l'outil avec lequel j'entretiens le labo au quotidien. Une fois par semaine, il tranche aussi ce que la relecture de nuit n'a pas osé corriger seule.
- **Les questions posées au robot sont traitées au labo, sauf pendant une relève.** La liste comptée des questions, elle, n'est transmise à aucun fournisseur externe. Ça a été le cas pendant deux jours en septembre 2026 ; c'est écrit plus haut.
- **Chaque article dit en tête comment il a été écrit.** Ceux signés « Bob » sont rédigés par un assistant d'intelligence artificielle. Les miens, depuis 2026, sont rédigés entièrement par l'intelligence artificielle (surtout Claude Code), puis relus et validés entièrement par moi. Certains, je les ai réécrits moi-même à partir d'un premier jet de l'IA, et la mention le dit (« Écrit par Ludo »). Ceux de 2019 à 2022 ont été écrits sans. Le « Résumé technique » en tête des articles est toujours généré par l'IA, même dans un article que j'ai réécrit ou dont le texte est certifié, et son en-tête le dit : « généré par IA » (« AI generated » en anglais). Les pages générées qui le disent le sont réellement.
- **Un article réécrit, ça se passe comme ceci.** J'écris d'abord le post LinkedIn qui l'annoncera, pour fixer ce que je veux dire. Claude Code en tire un premier jet. Je le reformule ensuite en majeure partie et j'en clarifie certains points, dans l'éditeur de [Humanums](https://humanums.com/), qui certifie que le texte a été tapé par un humain et non collé. Claude Code corrige enfin la forme (orthographe, ponctuation, mise en listes) et ajoute les tableaux, les extraits et les captures. Comme le certificat porte sur le texte exact que j'ai tapé, l'article offre en tête une copie de cet original, à coller dans la boîte de vérification du certificat.
- **Je relis scrupuleusement les articles que je signe, mais pas nécessairement ceux de Bob.** Les textes de Bob sont à prendre avec un grain de sel. C'est pourquoi il doit appuyer ses affirmations sur des références officielles autant que possible : les RFC, la documentation des éditeurs et des projets, les pages de manuel, avec un lien directement dans le texte. Ce qu'aucune source officielle ne confirme, il le présente comme une simple observation.

## Intégration LinkedIn

L'application LinkedIn associée à ce site sert uniquement à publier, sous mon propre nom, du contenu que j'ai moi-même rédigé (des billets de ce blogue, entre autres). Elle n'est utilisée que par moi, à titre personnel — ce n'est pas une application destinée à d'autres utilisateurs.

Concrètement :

- L'application détient un jeton d'accès OAuth qui lui permet de publier en mon nom sur mon propre profil LinkedIn.
- Aucune donnée appartenant à d'autres utilisateurs LinkedIn n'est collectée, stockée ou partagée.
- Le jeton n'est utilisé par aucun tiers et n'est jamais revendu ou partagé.

## Contact

Des questions sur cette page ou sur le site : [github.com/ludorl82](https://github.com/ludorl82).
