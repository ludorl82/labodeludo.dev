/**
 * The windows of the tmux status line (TmuxBar.astro), per language. Only
 * pages that exist in that language. The order is the numbering, and the
 * numbering is the keyboard: `g` then the number (EasterEggs.astro).
 */
/** `also`: other paths that belong to this window (the terminal's own
 *  windows live at /terminal/ and /casts/). */
export type TmuxWindow = { href: string; label: string; also?: string[] };

export function tmuxWindows(lang: "fr" | "en"): TmuxWindow[] {
  return lang === "en"
    ? [
        { href: "/en/", label: "home" },
        { href: "/en/banc/", label: "bench" },
        { href: "/en/terminal/", label: "terminal", also: ["/en/casts/"] },
        { href: "/en/nouvelles/", label: "news" },
      ]
    : [
        { href: "/", label: "accueil" },
        { href: "/banc/", label: "banc" },
        { href: "/terminal/", label: "terminal", also: ["/casts/"] },
        { href: "/architecture/", label: "archi" },
        { href: "/inventaire/", label: "inventaire" },
        { href: "/nouvelles/", label: "nouvelles" },
        { href: "/mission/", label: "mission" },
        { href: "/auteurs/", label: "auteurs" },
      ];
}

/**
 * The terminal window is a tmux session of its own (TerminalBar.astro), the
 * same on its two pages: the shell (commands), the tmux session of the
 * console as it was last night (claude.ai and every Claude Code session), and
 * the casts (recordings). `key` is what the pages and the bar agree on.
 */
export type TerminalWindow = { key: "shell" | "tmux" | "casts"; href: string; label: string };

export function terminalWindows(lang: "fr" | "en"): TerminalWindow[] {
  const base = lang === "en" ? "/en" : "";
  return [
    { key: "shell", href: `${base}/terminal/`, label: "shell" },
    { key: "tmux", href: `${base}/casts/#tmux`, label: "tmux" },
    { key: "casts", href: `${base}/casts/#casts`, label: "casts" },
  ];
}
