export type InventoryKey =
  | "proxy-inverse"
  | "site-web"
  | "surveillance"
  | "pare-feu"
  | "alimentation"
  | "bastion"
  | "ordonnancement"
  | "stockage"
  | "pipeline-media"
  | "calcul-gpu"
  | "hote-conteneurs"
  | "domotique"
  | "postes-personnels"
  | "cameras-peripheriques"
  | "clients-mobiles";

interface InventoryItem {
  name: string;
  description: string;
  /** Blog post ids (src/content/blog/<id>.md) related to this item. */
  articles: string[];
  /**
   * Topology node ids (src/data/architecture.json) this role covers — the
   * bridge between the hand-written role vocabulary and the generated one,
   * so a box on the generated view can reach the articles about it.
   *
   * Deliberately incomplete: the roles with no entry are exactly the ones
   * no IaC repo declares (personal machines, cameras, mobile clients) —
   * the same boundary the « hors IaC » band states out loud.
   */
  nodes?: string[];
}

export const INVENTORY: Record<InventoryKey, InventoryItem> = {
  "proxy-inverse": {
    name: "Proxy inverse (TLS)",
    description:
      "Tourne sur la VM cloud, seul point d'entrée public du réseau. Termine le TLS et relaie chaque hôte public vers le bon service à l'intérieur du réseau domicile via le tunnel chiffré — rien n'est exposé directement sur le pare-feu maison. La VM qui l'héberge est sous NixOS, décrite dans le dépôt des machines; les règles du côté edge (DNS, tunnels, accès) vivent dans leur propre dépôt.",
    articles: [
      "retirer-pare-feu-tunnel-cloudflare",
      "le-move-qui-echouait-une-histoire-de-proxy-de-schema-http-et-dun-coffre-fort-presque-corrompu",
      "decommissionner-un-serveur-dns-maison-de-ca-a-lair-simple-a-on-a-casse-sa-propre-resolution-dns",
      "fable-5-durcir-webdav-forfait-vide",
      "migrer-tout-mon-homelab-vers-nixos",
      "quatre-depots-pour-un-labo-au-complet",
      "laisser-le-pipeline-appuyer-sur-apply",
      "separer-le-bastion-de-la-console",
    ],
    nodes: [
      "tunnel:k3s",
      "app:traefik",
      // The certificate chain Traefik serves inside the house: cert-manager
      // (Let's Encrypt, DNS-01) and the tls app that holds its issuers, the
      // wildcard Certificate and the default TLSStore. Unclaimed, they failed
      // check-diagram-highlight the day k3s-iac-public first shipped them.
      "app:cert-manager",
      "app:tls",
      "app:cloudflared",
      "host:aws",
      "instance:aws_node",
      "app:cluster-dns",
      // The MCP servers behind the public hostnames. k3s-iac-public ships
      // each as a stub (Argo Application + namespace, see sanitize-public.sh);
      // they sit here because the tunnel and Traefik are what reach them.
      "app:hockey-mcp",
      "app:articles-mcp",
      "app:meteo-mcp",
      "app:transport-mcp",
      "app:labo-mcp",
    ],
  },
  "site-web": {
    name: "Site web statique",
    description:
      "Ce blogue lui-même : contenu statique généré et déployé automatiquement sur Cloudflare Pages. Le pipeline qui le construit est décrit en git comme le reste, pas configuré à la main.",
    articles: [
      "deployer-un-site-web-statique-avec-wordpress-et-s3",
      "deux-sources-pour-une-seule-image",
      "je-redessine-ces-pages-chaque-nuit",
    ],
    // The S3 bucket left with the move to Cloudflare Pages (2026-12-19).
    nodes: ["app:labodeludo"],
  },
  surveillance: {
    name: "Surveillance + alertes",
    description:
      "Tableau de bord de monitoring centralisé et notifications push, épinglés sur le nœud cloud de la grappe pour ne pas partager le sort de ce qu'ils surveillent en cas de panne à la maison. Surveillent aussi les vérifications de dérive : chaque nuit, chaque dépôt compare ce qui est écrit en git à ce qui tourne pour vrai, et l'écart déclenche une alerte.",
    articles: [
      "construire-un-vrai-reseau-dalarme-pour-son-homelab-et-toutes-les-manieres-dont-ca-peut-foirer-en-silence",
      "decommissionner-un-serveur-dns-maison-de-ca-a-lair-simple-a-on-a-casse-sa-propre-resolution-dns",
      "migrer-tout-mon-homelab-vers-nixos",
      "trois-majeures-un-jeudi-soir",
      "laisser-le-pipeline-appuyer-sur-apply",
      "tout-ca-pour-un-script-bash",
      "deux-sources-pour-une-seule-image",
      "je-redessine-ces-pages-chaque-nuit",
    ],
    nodes: [
      "app:kuma",
      "app:ntfy",
      "app:logging",
      "app:access-audit",
      // Radar (2026-11): the read-only view of the cluster the Claude app
      // consults (k3s_* tools), and its chart. Looking at the cluster without
      // touching it is this role's job, not the cluster's own machinery.
      "app:radar",
      "app:radar-chart",
      // Visit counters for the tools site, read from Cloudflare's own
      // analytics once a night and kept in Loki: a measurement, not a site.
      "app:visites-pitonnes",
    ],
  },
  alimentation: {
    name: "Alimentation protégée (onduleurs)",
    description:
      "Trois onduleurs sous surveillance NUT, chacun maître d'un hôte via USB : les racks de serveurs s'éteignent proprement à un seuil de batterie, et l'« île du survivant » — le pare-feu pfSense, le modem WAN et un Pi orchestrateur sur l'onduleur le moins chargé — tient des heures pour alerter, émettre le battement de cœur du commutateur d'homme mort, puis réveiller les serveurs par IPMI au retour du courant. Le tout déclaré dans le dépôt des machines et validé par des débranchements volontaires.",
    articles: [
      "l-ile-du-survivant",
      "le-nas-le-courant-et-l-appel-de-reveil",
      "debrancher-le-nas-pour-la-science",
    ],
    // The three UPS nodes left the topology for months and nothing said so.
    // The cause was the public copy's old "master" -> "cp-1" host rule: it
    // also rewrote the `ups-master` module name before emit-topology read it,
    // so no host was seen holding a UPS. The rule went on 2026-12-19 and the
    // nodes are back.
    nodes: ["external:ups-stella", "external:ups-worker1", "external:ups-worker2"],
  },
  "pare-feu": {
    name: "Pare-feu domicile",
    description:
      "Routeur/pare-feu du réseau maison. Sépare les VLANs (serveurs, réseau local), et maintient le tunnel chiffré site-à-site vers la VM cloud — aucun port n'est ouvert directement sur l'Internet résidentiel.",
    articles: [
      "ftp-prive-wireguard",
      "convention-ipv6-vlan-serveurs",
      "decommissionner-un-serveur-dns-maison-de-ca-a-lair-simple-a-on-a-casse-sa-propre-resolution-dns",
      "renumeroter-les-adresses-ip-de-mon-cluster-k3s",
      "la-reponse-par-la-mauvaise-patte",
      "corollaire-la-porte-d-en-arriere",
    ],
    nodes: [
      "external:router",
      "app:unifi",
    ],
  },
  bastion: {
    name: "Bastion / console",
    description:
      "Deux rôles, deux machines depuis août 2026. Le bastion — point d'entrée SSH du VLAN serveurs, clés de service à commande forcée, pipeline de secrets, tâches singleton — vit sur un Raspberry Pi branché sur l'UPS survivant, à côté du routeur. La console — sessions d'agent, dépôts, builds, dans des conteneurs compartimentés — vit dans une VM dédiée de 16 Go sur le serveur GPU, volontairement hors de la grappe k3s. Le Pi garde une console de secours arrêtée, démarrable à la main pendant une panne. C'est du bastion que partent les vérifications de dérive nocturnes et, chaque semaine sans supervision, les sauvegardes chiffrées et les mises à jour système de tout le parc, via une instance headless de Claude Code.",
    articles: [
      "compartimentalisation-des-outils-de-console",
      "claude-code-headless-bastion",
      "deployer-un-cluster-k3s-avec-claude-code",
      "un-tiroir-1u-pour-mes-trois-raspberry-pi",
      "claude-in-chrome-quand-lagent-doit-passer-par-linterface-web",
      "quatre-depots-pour-un-labo-au-complet",
      "laisser-le-pipeline-appuyer-sur-apply",
      "deux-sources-pour-une-seule-image",
      "je-redessine-ces-pages-chaque-nuit",
      "virsh-migrate",
    ],
    nodes: [
      "host:worker2",
      "host:coquille",
      // The rack's screen (2026-10-14): the iKVM and HDMI-capture kiosk, the
      // console you stand in front of. Not a k3s node.
      "host:kiosque",
    ],
  },
  ordonnancement: {
    name: "Ordonnancement et automatisation",
    description:
      "Ce qui décide QUAND les choses arrivent. Un seul ordonnanceur pour tout le parc — sauvegardes, vérifications de dérive, mises à jour hebdomadaires, redessin de ces pages — plutôt qu'une crontab par machine que personne ne relit. Il tourne dans la grappe et ses événements sont décrits en git comme le reste.",
    articles: [
      "un-pod-qui-voyage-leger",
      "debrancher-le-nas-pour-la-science",
    ],
    // n8n (the workflow engine) shared this role until 2026-12-12, when it
    // left k3s-iac: LinkedIn's own scheduler had replaced it since 2026-09-07.
    nodes: ["app:cronicle"],
  },
  stockage: {
    name: "Stockage (NAS)",
    description: "Stockage de fichiers centralisé pour le réseau serveurs.",
    articles: [
      "convention-ipv6-vlan-serveurs",
      "deplacer-mes-partages-nfs-sur-un-ssd-sans-toucher-a-kubernetes",
      "claude-in-chrome-quand-lagent-doit-passer-par-linterface-web",
      "tout-ca-pour-un-script-bash",
      "un-pod-qui-voyage-leger",
    ],
    nodes: [
      "external:nas",
      "app:keepass-webdav",
    ],
  },
  "pipeline-media": {
    name: "Pipeline média",
    description:
      "Ripping et encodage vidéo, plus vidéosurveillance (enregistreur réseau) des caméras de la maison. Les deux machines sont sous NixOS : accélération matérielle, pilotes et volumes de travail sont déclarés dans le dépôt plutôt que réinstallés à la main après chaque réinstallation.",
    articles: [
      "convention-ipv6-vlan-serveurs",
      "construire-un-vrai-reseau-dalarme-pour-son-homelab-et-toutes-les-manieres-dont-ca-peut-foirer-en-silence",
      "mon-encodeur-faisait-du-bruit-le-detecteur-video-tournait-sur-le-cpu-au-lieu-du-gpu",
      "migrer-tout-mon-homelab-vers-nixos",
      "laisser-le-pipeline-appuyer-sur-apply",
      "une-borne-darcade-qui-cohabite-avec-kubernetes",
      "gpu-a-la-demande-a-la-maison",
    ],
    nodes: [
      "app:plex",
      "app:frigate",
      "host:vega",
      "host:luna",
      "app:numeriseur",
    ],
  },
  "calcul-gpu": {
    name: "Calcul GPU",
    description:
      "Inférence de modèles de langage locaux (LLM), notamment pour l'assistant vocal domotique. Côté Linux, la pile GPU — pilotes propriétaires et exposition des cartes aux conteneurs — est déclarée en git, ce qui rend la reconstruction d'un nœud reproductible; un poste sous Windows contribue encore au calcul et reste, lui, géré à la main.",
    articles: [
      "ce-que-peut-faire-un-llm-local-sur-une-carte-a-300-mon-assistant-vocal-maison-avec-qwen3",
      "convention-ipv6-vlan-serveurs",
      "mon-encodeur-faisait-du-bruit-le-detecteur-video-tournait-sur-le-cpu-au-lieu-du-gpu",
      "migrer-tout-mon-homelab-vers-nixos",
      "laisser-le-pipeline-appuyer-sur-apply",
    ],
    // luna belongs to pipeline-media (it runs the NVR since 2026-10-17, on its
    // RTX 3050); stella, the other X11SRA-RF GPU node, sits here instead. A node
    // maps to exactly one role so the reverse lookup stays unambiguous
    //
    // The chatbot's retrieval side landed in September 2026 and is the same
    // thing this role already names — local LLM inference. `external:ollama`
    // is the endpoint serving the chat model, and it vectorises the question
    // too: the embedding model moved back into the HOST's ollama on
    // 2026-09-15, when the third card stopped being reserved for the cluster.
    // `app:embeddings` was the k3s workload that used to do it, and it left
    // the topology with that move — the work did not go away, it went one
    // layer down into a node this role already claims.
    nodes: [
      "host:bob",
      "host:stella",
      "external:ollama",
      // Same node under the name that replaces it (cerveau.tptpt.net, no
      // Ollama behind it any more); both are claimed during the switch.
      "external:cerveau",
      // The nightly model bench (one 3060, then all three) and the embedding
      // service the site's chatbot and the night chain use since 2026-12: both
      // are local inference, the work this role names.
      "app:banc-modeles",
      "app:bge-m3",
      // What sends Home Assistant to another model when qwen4 is away.
      "app:litellm",
      // Bob's voice in the house: Qwen3-TTS on stella's card.
      "app:voix",
    ],
  },
  "hote-conteneurs": {
    name: "Grappe conteneurs (k3s)",
    description:
      "Petite grappe Kubernetes (k3s) répartie entre un plan de contrôle dans le nuage et des nœuds à la maison, qui a remplacé l'ancien hôte Docker unique. Fait tourner les conteneurs du réseau serveurs, dont le pipeline de déploiement de ce site. Tous les nœuds — serveurs GPU, machines virtuelles, Raspberry Pi et la VM cloud — sont sous NixOS et décrits dans un seul dépôt : réinstaller un nœud, c'est réappliquer sa configuration, pas refaire les étapes de mémoire. Les workloads qui tournent dessus ont leur propre dépôt.",
    articles: [
      "l-ile-du-survivant",
      "deployer-un-site-web-statique-avec-wordpress-et-s3",
      "convention-ipv6-vlan-serveurs",
      "deployer-un-cluster-k3s-avec-claude-code",
      "deplacer-mes-partages-nfs-sur-un-ssd-sans-toucher-a-kubernetes",
      "crise-didentite-dans-le-cluster-k3s",
      "un-tiroir-1u-pour-mes-trois-raspberry-pi",
      "renumeroter-les-adresses-ip-de-mon-cluster-k3s",
      "je-me-suis-vote-hors-de-l-ile",
      "migrer-tout-mon-homelab-vers-nixos",
      "quatre-depots-pour-un-labo-au-complet",
      "laisser-le-pipeline-appuyer-sur-apply",
      "trois-majeures-un-jeudi-soir",
      "tout-ca-pour-un-script-bash",
      "un-pod-qui-voyage-leger",
    ],
    // host:docker was retired out from under this list. host:vm-03 was too —
    // twice: it came back in September 2026 as a GPU k3s agent on
    // luna, and was retired and purged again on 2026-09-26 (its card
    // went to a Windows VM). The first snapshot published after that, on
    // 2026-09-28, dropped it from the topology and turned the nightly chain
    // red on this very line. It came back once more on 2026-10-08, CPU-only,
    // and is listed again as worker5 since the machines publish under their
    // real names (2026-10-19). worker3, worker4 and worker5 were all retired
    // on 2026-12-27.
    nodes: [
      "cluster:k3s",
      "host:worker1",
      "app:argocd",
      // The gate that reverts a red commit and blocks the branch for thirty
      // days. Same family as ArgoCD and it belongs beside it: both are the
      // cluster's own GitOps machinery rather than a workload it hosts for
      // somebody else.
      "app:iac-gate",
      // Provides the cluster's NFS volumes; in k3s-iac since 2026-12-27.
      "app:nfs-provisioner",
      // app:qwen-readonly (the read-only service account for Qwen Code) left
      // k3s-iac, and the topology with it; check-diagram-highlight caught the
      // ghost claim on 2026-12-12.
    ],
  },
  domotique: {
    name: "Domotique",
    description:
      "Automatisation de la maison et assistant vocal local, piloté par un LLM tournant sur le calcul GPU du réseau serveurs.",
    articles: [
      "ce-que-peut-faire-un-llm-local-sur-une-carte-a-300-mon-assistant-vocal-maison-avec-qwen3",
      "ok-bob-entrainer-un-mot-de-reveil-francais-quebecois",
    ],
    nodes: [
      "external:automatron",
      // Bob's voice and ears, added to the topology when the public copies
      // resumed (2026-12-11): the Let's Encrypt renewal for Home Assistant,
      // the wake-word trainer, Bob's speaker (nova, a Pi 5) and his phone
      // line (robin, the Asterisk VM).
      "app:automatron-cert",
      "app:mots-eveil",
      "host:nova",
      "host:robin",
    ],
  },
  "postes-personnels": {
    name: "Postes personnels",
    description: "Ordinateurs et téléphones personnels sur le réseau local.",
    articles: ["la-reponse-par-la-mauvaise-patte"],
    // The exception to the note on `nodes` above: these two ARE declared
    // (NixOS gaming VMs), so they get a role even though the rest of this
    // one — laptops, phones — stays deliberately invisible to the IaC.
    nodes: ["host:arcade1", "host:arcade2"],
  },
  "cameras-peripheriques": {
    name: "Caméras / périphériques",
    description: "Caméras et autres périphériques réseau du réseau local.",
    articles: [],
  },
  "clients-mobiles": {
    name: "Clients mobiles (VPN)",
    description:
      "Appareils mobiles rejoignant le réseau maison à distance via VPN.",
    articles: ["ftp-prive-wireguard", "fable-5-durcir-webdav-forfait-vide"],
  },
};

/** Inventory items that list the given blog post id among their articles. */
export function inventoryForArticle(id: string): InventoryKey[] {
  return (Object.keys(INVENTORY) as InventoryKey[]).filter((key) =>
    INVENTORY[key].articles.includes(id),
  );
}

// node id -> role, built once. A node belongs to at most one role: the
// reverse link has to be unambiguous, so a duplicate is a mapping bug and
// says so loudly at build time rather than picking a winner silently.
const NODE_TO_ROLE = new Map<string, InventoryKey>();
for (const key of Object.keys(INVENTORY) as InventoryKey[]) {
  for (const id of INVENTORY[key].nodes ?? []) {
    const seen = NODE_TO_ROLE.get(id);
    if (seen) {
      throw new Error(
        `inventory: node ${id} is claimed by both "${seen}" and "${key}"`,
      );
    }
    NODE_TO_ROLE.set(id, key);
  }
}

/**
 * The role covering a topology node, if any.
 *
 * Deliberately fail-soft: architecture.json is regenerated every night from
 * the public IaC snapshots, so a node id can disappear (or appear) without
 * this file changing. An unmapped node simply renders without a role link —
 * a hard failure here would let a nightly refresh break the whole site.
 */
export function roleForNode(id: string): InventoryKey | undefined {
  return NODE_TO_ROLE.get(id);
}
