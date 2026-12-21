/**
 * The windows of the tmux status line (TmuxBar.astro), per language. Only
 * pages that exist in that language. The order is the numbering, and the
 * numbering is the keyboard: `g` then the number (EasterEggs.astro).
 */
export type TmuxWindow = { href: string; label: string };

export function tmuxWindows(lang: "fr" | "en"): TmuxWindow[] {
  return lang === "en"
    ? [
        { href: "/en/", label: "home" },
        { href: "/en/banc/", label: "bench" },
        { href: "/en/casts/", label: "casts" },
        { href: "/en/nouvelles/", label: "news" },
        { href: "/en/terminal/", label: "terminal" },
      ]
    : [
        { href: "/", label: "accueil" },
        { href: "/banc/", label: "banc" },
        { href: "/casts/", label: "casts" },
        { href: "/architecture/", label: "archi" },
        { href: "/inventaire/", label: "inventaire" },
        { href: "/nouvelles/", label: "nouvelles" },
        { href: "/terminal/", label: "terminal" },
        { href: "/mission/", label: "mission" },
        { href: "/auteurs/", label: "auteurs" },
      ];
}
