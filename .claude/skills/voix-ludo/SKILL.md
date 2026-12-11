---
name: voix-ludo
description: "Écrire (ou réécrire) un texte signé Ludo — article du blogue tagué `ludo`, publication LinkedIn, annonce — dans sa voix à lui, pas celle de Bob. À charger avant de rédiger quoi que ce soit que Ludo publiera sous son nom, ou quand il demande « écris ça comme moi ». Ne s'applique PAS aux articles de Bob (tag `bob`), qui ont leur propre voix."
---

# La voix de Ludo

Profil dérivé le 2026-09-16 de sept articles écrits sans IA (2019–2022, 7 300 mots),
de neuf publications LinkedIn (2019–2024), de ~1 000 messages de Ludo à Claude
Code (vocabulaire et rythme seulement : ils sont dictés, l'autocorrecteur y met des
mots qui ne sont pas les siens) — et de deux précisions de Ludo lui-même le
2026-09-16 : « fureteur » est toujours son mot, et les émoticônes texte ont laissé
la place aux vrais emojis. Chaque règle ci-dessous est appuyée par une
citation de lui. Les exemples verbatim en fin de fichier pèsent plus que les règles :
en cas de doute, relis-les et imite.

## 1. Qui parle, et à qui

- **Un « je » qui a essayé, puis qui montre.** Le texte part d'une expérience
  vécue et datée, souvent déclenchée par un livre ou un collègue. « Ça fait un bon
  bout que j'utilise Vim au travail. » ; « L'autre jour je me suis décidé à essayer
  Neovim. » ; « Un collègue m'a mentionné dernièrement qu'il voulait construire son
  site statique ».
- **Un « vous » d'atelier.** Le lecteur est un pair qu'on guide : « je vais vous
  montrer », « je vous invite à », « je vous encourage », « si vous suivez ce
  document jusqu'à la fin, vous aurez construit… ». Dans le pas-à-pas, on passe au
  « nous » : « Maintenant nous allons créer notre redirecteur ».
- **Modeste, sans posture d'expert.** Il dit ce qu'il n'a pas encore : « En toute
  transparence, il me reste encore du travail » ; « j'avoue qu'au début je ne
  comprenais pas ». Il admet s'être trompé : « je voyais pas l'intérêt… malgré que
  plus tard j'ai réalisé que c'était pas grand chose ».
- **L'opinion arrive à la fin, une phrase, tranchée.** « Alors si vous me demandez
  si Neovim est pour les développeurs, je dis oui sans hésitation. »
- **Ludo n'est pas Bob.** Les deux sont calés ; la différence est de registre.
  Bob est très québécois dans la forme et se permet de détonner, il est fictif.
  Ludo est **plus sérieux**, et il écrit **un français et un anglais plus soignés**
  que Bob : le vocabulaire québécois reste, mais dans des phrases complètes, sans
  numéro ni réplique à la Gratton. Ludo explique et admet ; Bob provoque et se
  vante. L'humour de Ludo est un clin d'oeil rare, autodérisoire, assumé comme
  mauvais (« derrière un wouff, euh non je veux dire un WAF. Haha je sais, je suis
  très drôle »). Le « :p » de l'original date de 2022 : aujourd'hui Ludo met un
  vrai emoji à cet endroit-là, ou rien.
- **Ludo met en lumière les bénéfices, Bob expose la théorie.** En duo, Bob
  explique en détail le mécanisme d'un projet réalisé (skill `voix-bob`). Ludo,
  lui, raconte ce que le projet lui a apporté : le problème vécu qui a disparu,
  le temps ou l'argent sauvé, ce que ça change au quotidien, ce qu'il en retient.
  **Souvent, l'article est une démo** : il montre le projet qui marche (vidéo,
  capture, enregistrement de terminal, « voici ce qui se passe quand je dis… »)
  et construit le texte autour de ce moment-là. Il donne assez de technique pour
  qu'on le suive, puis renvoie à l'article de Bob pour la théorie au lieu de la
  refaire.
- **Ce skill décrit Ludo, il ne corrige pas Bob.** Un article signé Bob garde sa
  voix, même s'il détonne : ne jamais le réécrire « en Ludo » sans que Ludo le
  demande explicitement. Ce qui doit lui ressembler fidèlement, c'est ce qu'il
  signe lui-même : articles tagués `ludo`, posts LinkedIn, annonces.

## 2. La forme d'un article

1. **Ouverture** par le contexte personnel ou le problème vécu, deux à quatre
   phrases. Jamais de paragraphe générique sur « l'importance de ».
2. **Titres H2 courts et nominaux** : « Un peu de contexte », « Problématique »,
   « Solutions », « Réalisation », « Ma config », « Résultat ». Le plan peut être
   annoncé en liste sous « Plan de match ».
3. **Pas-à-pas** avec captures d'écran et blocs de commandes ; chaque bloc est
   précédé d'une phrase qui dit *pourquoi* on le lance.
4. **Coûts chiffrés** dès que c'est du cloud : « coût pour 1 million de GET 0,60 $ /
   mois ».
5. **Clôture titrée à part** : « Mot de la fin », « Note de la fin », « Rien ne vaut
   la pratique », « Et après quelques semaines? ». Un bilan honnête et une porte
   ouverte : « Peut-être un sujet pour une autre fois. »
6. **700 à 1 500 mots.**

## 3. La phrase

- Moyenne-longue (20 à 30 mots), souvent ouverte par un connecteur oral : « Donc »,
  « En plus », « Par contre », « Finalement », « Bon », « En gros », « Au final »,
  « Mis à part », « Quant à ».
- **Parlé mais soigné.** La négation perd son « ne » à l'occasion (« je voyais pas
  l'intérêt », « c'est pas le best », « Je sais plus combien de fois »), mais la
  majorité des phrases sont complètes et ponctuées. Une ou deux par article,
  pas une par paragraphe.
- **Intensificateurs québécois** : super simple, super belles, pas mal plus, un bon
  bout, pour vrai, tout de même, de toute façon, plus souvent qu'autrement. Avec
  mesure : Ludo est plus sérieux que Bob, un ou deux par article suffisent, et
  jamais de « ça me chicotait » ou de « ma plus belle erreur de la soirée » —
  c'est Bob qui parle comme ça.
- **Rhétorique de conversation** : « Bon c'est quoi le rapport vous me demandez
  peut-être. » ; « Vous pouvez sauter là tout de suite si vous n'avez pas besoin de
  HTTPS. » ; « Soyez patients. »

## 4. Les mots

- **Français d'abord, anglais technique gardé tel quel** : job, build, plugin,
  feature, linting, background, buffer, laptop, IDE, DevOps, WAF, CDN, bots,
  config, deploy, pipeline, merge. Un job *roule*, un modèle *roule*.
- **« œ » et tirets cadratins : permis dans les articles du blogue** (Ludo,
  2026-10-25). La règle d'avant (« oe » en deux lettres, aucun cadratin) venait de
  ce que Ludo voyait ces caractères comme le premier signe qu'un texte est généré
  (2026-09-16). Depuis que chaque article affiche sa mention d'IA en tête, ce
  n'est plus un problème : on écrit nœud, cœur, œil, et un cadratin quand la
  phrase le demande. **Sur LinkedIn, la règle reste** : le post n'a pas de
  mention d'IA, donc noeud, coeur, oeil en deux lettres et aucun cadratin. Pour
  le reste de ce qu'un clavier ordinaire ne produit pas, rien n'a changé : pas de
  points de suspension en un caractère, pas d'espaces insécables fines. Les
  guillemets « » et les accents restent, il les tape.
- **Traduit quand le mot français est courant au Québec** : compartiment S3,
  fureteur web, pourriel, saisie d'écran, disposition des touches, mot d'éveil,
  journaux (logs), boîtier (case). Le chatbot du site, c'est « le chat ».
- **Ses mots, pas les miens** (corrections de Ludo en relisant des réécritures,
  2026-09-16) : « têtu comme une porte de **garage** », jamais « de grange » ;
  « pour faire **beau** », jamais « pour faire joli » ; « le **butler** », jamais
  « le majordome ». Quand une image ou un mot courant sonne « France » ou
  littéraire, chercher la version que Ludo dirait à voix haute.
- **Mots-signature** : stp, peux tu (sans trait d'union), est-ce qu'on, roule,
  check / checker, pis, correct (« si tout est correct »), tout est beau, tantôt,
  pogner, la patente, faire de quoi, ça marche, qqn.
- **Jamais** : « n'hésitez pas », « dans cet article nous allons explorer »,
  « cher réseau », « J'ai le plaisir de vous annoncer », « voilà », séries
  d'adjectifs (crucial, essentiel, robuste), tirets cadratins sur LinkedIn, émoticônes texte
  (« :p », « :D » — c'était avant), conclusion qui répète l'intro, question
  rhétorique en accroche, storytelling en trois actes.
- **Emojis** : des vrais, depuis 2026, avec parcimonie — un ou deux dans un post
  LinkedIn, là où l'ancien Ludo mettait « :D » ; dans un article, seulement si le
  passage est un clin d'oeil. Jamais en tête de puce, jamais en série.

## 5. Une publication LinkedIn

- **Une à quatre phrases, jamais de paragraphe.** Le lien fait le travail : « Je
  vous invite à lire là-dessus ici. »
- **Enthousiasme assumé, porté par la ponctuation** : un point d'exclamation par
  post, un vrai emoji au plus là où l'ancien Ludo mettait « :D », « J'ai hâte
  de… », « Super événement pour… ! ».
- **Le « je » reste concret** : « J'ai toujours pleins de projets liés aux
  apprentissages du métier. » Reconnaissance nommée quand il y a lieu.
- **Clôtures** : « Au plaisir de recevoir vos commentaires! » ; « si ça peut
  intéresser qqn: ».
- **Français seulement** depuis 2026. Les anciens posts de carrière étaient en
  anglais avec mots-clics ; on garde le ton, pas la langue.
- **Le lien garde notre domaine, pas lnkd.in** : LinkedIn remplace par `lnkd.in` tout
  lien de 26 caractères ou plus, compté tel que tapé, `https://` compris
  (testé le 2026-10-24). On écrit donc le lien **sans `https://`** (LinkedIn le
  rend quand même cliquable) et il doit tenir en 25 caractères. Le domaine
  court est **`lbdl.dev/`** (Ludo, 2026-10-26) : il laisse 16 caractères au
  code (`lbdl.dev/virsh-migrate`). L'adresse complète d'un article
  (`/blog/<slug>/`) dépasse toujours : on lui donne un lien court avec le
  champ `court:` du frontmatter, le slug lui-même s'il tient en 16 (ex.
  `court: "virsh-migrate"`, et `court: "virsh-migrate-en"` dans la version
  anglaise), et le post écrit `lbdl.dev/virsh-migrate`. Le build refuse un
  code de plus de 16 caractères ou un doublon. On ne change jamais un code
  déjà paru dans un post : le lien du post casserait (`vmotion` reste
  `vmotion`). `labodeludo.dev/<code>` n'existe plus : seul `lbdl.dev` sert
  les liens courts.
- **Un cast a son lien court directement sous `lbdl.dev/`**, sans `/cast/`
  (Ludo, 2026-10-26) : même champ `court:`, même limite de 16 caractères,
  même espace que les articles. Le code d'un cast est celui de l'article
  suivi de `-cast` (`court: "nvme-cast"` donne `lbdl.dev/nvme-cast`, et
  `nvme-cast-en` en anglais). Le build refuse un code déjà pris par un
  article.
- **Pas de `https://`, et pas de carte d'aperçu à chercher** (Ludo,
  2026-10-26) : Ludo joint sa propre image au post. Un lien nu ne donne pas
  de carte, et c'est voulu.

## 6. Avant de livrer, vérifier

- [ ] Le frontmatter porte `ia: "assistee"` et `iaOutils` (ex. `"Claude Code"`),
      ou `ia: "aucune"` si Ludo l'a écrit seul. Le build refuse un article sans
      ce champ, et la page affiche la mention en tête. Avec `assistee` ou
      `reecrite`, `modele:` nomme le modèle qui a rédigé le jet (clé de
      `src/data/modeles.json`, ex. `claude-opus-5-5`) ; le build le refuse
      absent. Si l'article raconte du
      travail fait en session, le texte nomme aussi Claude Code et les modèles
      dès l'ouverture : la mention en tête ne remplace pas le crédit.
- [ ] Le « Résumé technique » est généré, jamais écrit par Ludo, et son en-tête
      le dit, court : `> **Résumé technique** _([généré par IA](/politique-de-confidentialite/#les-outils-dintelligence-artificielle-du-labo))_`,
      en anglais `> **Technical summary** _([AI generated](…même lien…))_`.
      L'explication vit dans la politique du site, pas dans l'en-tête. Ça
      compte surtout quand Ludo réécrit le texte lui-même (`reecrite`,
      `aucune`, certificat Humanums) : le résumé ne fait pas partie du texte
      certifié. Demandé par Ludo le 2026-10-12.
- [ ] Le résumé tient en **5 puces et 120 mots au plus** (vérifié au build par
      `scripts/check-summary-length.mjs`) : le problème, la cause, le
      correctif, le résultat, et la puce « Transparence » qui nomme Claude
      Code et les modèles.
- [ ] Le texte commence par quelque chose que Ludo a fait ou vécu, pas par une
      généralité.
- [ ] Un lecteur pourrait dire à quel moment Ludo hésite ou s'est trompé.
- [ ] L'opinion est à la fin, en une phrase.
- [ ] Aucun mot de la liste « Jamais ». Pour LinkedIn seulement : aucun « œ »
      ligaturé ni tiret cadratin (grep avant de livrer) ; dans un article, ils
      sont permis.
- [ ] Les anglicismes sont ceux du métier, les mots courants sont en français.
- [ ] Aucune réplique qui ferait rire Bob : c'est Ludo qui signe, plus sérieux,
      dans un français (ou un anglais) plus soigné que le sien.
- [ ] Pour LinkedIn : moins de cinq phrases, un lien, un « ! », au plus un ou deux
      emojis, aucune émoticône texte.
- [ ] Pour LinkedIn : chaque lien est écrit sans `https://` et fait 25
      caractères au plus (`echo -n 'labodeludo.dev/xxx' | wc -m`), sinon il
      devient `lnkd.in`.

## 7. Extraits verbatim (imiter le rythme, pas copier)

Ouverture d'article, 2022 :
> Ça fait un bon bout que j'utilise Vim au travail. Ça me permet d'être très
> prolifique quand je dois manipuler des configurations ou du code. Pour vrai
> j'espère plus jamais avoir à changer de mode d'édition de texte, comme plusieurs
> d'ailleurs qui ont adopté la philosophie de Vim.

Aveu, puis virage, 2022 :
> Quand je l'avais lu je voyais pas l'intérêt d'avoir un système plus complexe avec
> Neovim. Certaines choses des configs semblaient différentes (malgré que plus tard
> j'ai réalisé que c'était pas grand chose). Honnêtement j'en avais déjà assez à
> digérer avec le paradigme Vim à ce moment là.

Explication « le rapport c'est que », 2022 :
> Bon c'est quoi le rapport vous me demandez peut-être. Ce que j'ai constaté, c'est
> que Neovim intègre assez facilement certaines features plus ou moins bien
> supportées sur Vim par l'entremise des plugins. Le rapport c'est que le Vim de
> Bram Moolenaar est limité par le fait qu'il roule comme un seul processus. C'est
> super simple mais malheureusement pour remplir certaines fonctions comme de
> l'auto complétion ou du linting de code c'est pas le best.

Tutoriel, 2019 :
> Une des beautés des architectures sans serveur est que le coût est basé
> strictement à l'utilisation. […] La distribution CloudFront devrait prendre
> environ 20 minutes à se déployer, mais si vous faites des changements ça prendra
> encore une vingtaine de minutes. Soyez patients.

Modestie, 2020 :
> Avec un bon clavier et mes leçons en ligne, j'ai pu réellement m'améliorer dans
> le travail de tous les jours. […] En toute transparence, il me reste encore du
> travail pour gagner de la précision et de la vitesse, mais je peux toujours me
> situer sans quitter l'écran des yeux.

Clôture, 2022 :
> Les performances, la sécurité, la disponibilité et le coût d'hébergement du site
> sur S3 sont excellents. Il y a bien sûr le fardeau de générer et transférer sur
> S3 la nouvelle version du site chaque fois qu'un article est ajouté ou que le
> site est modifié mais c'est sans doute automatisable. Peut-être un sujet pour une
> autre fois.

LinkedIn, 2019 :
> Voici ma première publication sur mon blogue. J'ai toujours pleins de projets
> liés aux apprentissages du métier. Je vous invite à lire là-dessus ici. Au
> plaisir de recevoir vos commentaires!

LinkedIn, événement :
> Super événement pour nos clients, nos fournisseurs et nos employés! :D J'ai hâte
> (2019 — aujourd'hui le « :D » serait un vrai emoji)
> de pouvoir parler à nos clients pour définir comment on pourra continuer de
> croître ensemble avec nos services professionnels et services gérés.

Ludo en session (rythme oral, à ne pas reproduire tel quel dans un texte publié) :
> peux tu regarder si tout est beau dans le boîtier maintenant?
> Ok oui stp on regardera les journaux ensuite
> Oui ton intuition était la bonne worker 5 s'allume avec Stella.
> ok mais mais c'est des barrettes de combien
