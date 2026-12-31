#!/usr/bin/env python3
"""Build the asciicasts of a race between two models, French and English.

    python3 scripts/mkcast-course.py scripts/courses/<id>.json
        -> public/casts/<sortie>[-en].cast          80 columns
           public/casts/<sortie>[-en]-narrow.cast   44 columns, for a phone

The data file holds two answers to the same question, each as the pieces the
server streamed and the instant each piece arrived, lifted from a real take
(`source` names it). The two models do not fit in the cards together, so the
take asked them one after the other; this cast replays the two streams side
by side, both starting at their first word.

What is real, and what is staging (the cast's type is `mesure`):

  real     each answer, word for word, and the instant of each piece; the
           token counts, times and speeds, which llama-server measured.
  staging  running the two answers at the same time, the headings, the
           countdown, the bars, the pauses, the list of the year's dates and
           the fireworks. The screen says so before anything else.

Same conventions as mkcast-essai.py: two widths because a terminal does not
reflow, a marker per scene, no randomness (the same data file gives the same
cast, byte for byte), and the model's text stripped of control characters.
"""
import json
import re
import sys

WIDE = {"cols": 80, "wrap": 76, "bar": 30, "narrow": False, "suffix": ""}
NARROW = {"cols": 44, "wrap": 42, "bar": 20, "narrow": True, "suffix": "-narrow"}

# Palette per labo/asciicast-style.md (sampled from the real terminal).
FG = "\x1b[38;5;253m"
DIM = "\x1b[38;5;246m"
YELLOW = "\x1b[38;5;220m"
GREEN = "\x1b[38;5;114m"
SPIN = "\x1b[38;5;174m"
CYAN = "\x1b[38;5;37m"
BOLD = "\x1b[1m"
R = "\x1b[0m"
LANE = (GREEN, CYAN)  # the second runner is cyan, not red: red reads as « worse »

T = {
    "fr": {
        "warn": "⚠  Mesure rejouée — pas une capture de la console.",
        "warn2": "Deux réponses réelles, captées l'une après l'autre le {} ; ici, "
                 "rejouées côte à côte, chacune à sa cadence. Titres, barres et feux ajoutés.",
        "s1": "# 1. La ligne de départ",
        "track": "piste", "cards": "trois RTX 3060 de 12 Go",
        "rules": "règles", "rules_v": "température 0, sans raisonnement",
        "go": "partez",
        "s2": "# 2. La course",
        "tok": "jetons", "tps": "j/s", "took": "{} jetons en {} s",
        "done_first": "{} a fini. {} en est à {} jetons.",
        "done_both": "{} finit sa réponse, plus courte : {} jetons.",
        "s3": "# 3. Le podium",
        "measured": "vitesses mesurées par llama-server",
        "ratio": "{} fois plus vite, sur les mêmes cartes",
        "s4": "# 4. Bye bye 2026",
        "year": [
            ("5 juil.", "Qwen3 8B allume les lumières"),
            ("14 sept.", "la nuit part chez Alibaba"),
            ("5 oct.", "Qwen3.8-27B : chat et voix"),
            ("26 oct.", "la voix passe à Haiku"),
            ("7 déc.", "la nuit revient, sur qwen4"),
            ("10 déc.", "clé d'Alibaba désactivée"),
            ("20 déc.", "la voix revient, sur qwen4"),
        ],
        "moral": "Un modèle, trois métiers, à la maison.",
        "bye": "Bye bye 2026",
        "more": "labodeludo.dev/terminal/",
        "title": "La course, côte à côte : {} contre {}",
    },
    "en": {
        "warn": "⚠  Replayed measurement — not a capture of the console.",
        "warn2": "Two real answers, captured one after the other on {}; here, "
                 "replayed side by side, each at its own pace. Headings, bars and fireworks added.",
        "s1": "# 1. The starting line",
        "track": "track", "cards": "three 12 GB RTX 3060 cards",
        "rules": "rules", "rules_v": "temperature 0, no reasoning",
        "go": "go",
        "s2": "# 2. The race",
        "tok": "tokens", "tps": "tok/s", "took": "{} tokens in {} s",
        "done_first": "{} is done. {} is at {} tokens.",
        "done_both": "{} finishes its shorter answer: {} tokens.",
        "s3": "# 3. The podium",
        "measured": "speeds measured by llama-server",
        "ratio": "{} times faster, on the same cards",
        "s4": "# 4. Bye bye 2026",
        "year": [
            ("Jul 5", "Qwen3 8B turns on the lights"),
            ("Sep 14", "the nights leave for Alibaba"),
            ("Oct 5", "Qwen3.8-27B: chat and voice"),
            ("Oct 26", "the voice moves to Haiku"),
            ("Dec 7", "the nights come back, on qwen4"),
            ("Dec 10", "Alibaba key disabled"),
            ("Dec 20", "the voice comes back, on qwen4"),
        ],
        "moral": "One model, three jobs, at home.",
        "bye": "Bye bye 2026",
        "more": "labodeludo.dev/en/terminal/",
        "title": "The race, side by side: {} against {}",
    },
}


def num(x, lang, digits=1):
    s = f"{x:.{digits}f}"
    return s.replace(".", ",") if lang == "fr" else s


def date(iso, lang):
    y, m, d = (int(x) for x in iso.split("-"))
    fr = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()
    en = "January February March April May June July August September October November December".split()
    return f"{d} {fr[m - 1]} {y}" if lang == "fr" else f"{en[m - 1]} {d}, {y}"


def clean(text):
    text = text.replace("\r", " ").replace("\n", " ").replace("\t", " ")
    return re.sub(r"[\x00-\x1f\x7f-\x9f]", "", text)


def wrap(text, width):
    lines, cur = [], ""
    for word in text.split(" "):
        if cur and len(cur) + 1 + len(word) > width:
            lines.append(cur)
            cur = word
        else:
            cur = f"{cur} {word}" if cur else word
    return lines + [cur] if cur else lines


def bar(done, total, width):
    full = round(width * done / total) if total else 0
    return "█" * full + "░" * (width - full)


# Three bursts, drawn ring by ring. Offsets are (row, col) from the centre;
# a column step is twice a row step, a terminal cell being about that tall.
RINGS = [
    [(0, 0)],
    [(-1, 0), (1, 0), (0, -2), (0, 2)],
    [(-2, 0), (2, 0), (0, -4), (0, 4), (-1, -3), (-1, 3), (1, -3), (1, 3)],
    [(-3, 0), (3, 0), (0, -7), (0, 7), (-2, -5), (-2, 5), (2, -5), (2, 5)],
]


def build(d, lang, P):
    s = T[lang]
    cols, width, bw, narrow = P["cols"], P["wrap"], P["bar"], P["narrow"]
    ev, t = [], 0.0
    a, b = d["coureurs"]
    runners = (a, b)
    for r in runners:
        r["ev"] = [(ts, clean(x)) for ts, x in r["events"]]
        r["text"] = "".join(x for _, x in r["ev"])
    # The answer windows: whole in the wide cast, the last lines in the narrow one.
    heights = [5, 5] if narrow else [len(wrap(r["text"], width - 2)) for r in runners]
    # The note of scene 2 takes two lines on a phone.
    first = 5 if narrow else 4
    win_top = [first, first + heights[0] + 2]
    bars_top = win_top[1] + heights[1] + 1
    rows = max(24, bars_top + (5 if narrow else 3))
    scale = max(r["jetons"] for r in runners)

    def out(x):
        ev.append([round(t, 3), "o", x])

    def mark(key):
        ev.append([round(t, 3), "m", s[key].lstrip("# ")])

    def line(x="", pause=0.5):
        nonlocal t
        out(x + "\r\n")
        t += pause

    def para(x, color, pause=0.5, indent=2):
        ls = wrap(x, cols - indent - 1)
        for k, l in enumerate(ls):
            line(f"{' ' * indent}{color}{l}{R}", pause if k == len(ls) - 1 else 0.05)

    def at(row, col, x):
        out(f"\x1b[{row};{col}H{x}")

    def hold(seconds):
        """The site's player cuts any silence to 2 s: an event that draws
        nothing, often enough, keeps the whole pause."""
        nonlocal t
        end = t + seconds
        while t < end:
            out("\x1b[m")
            t = min(end, t + 1.5)

    def clear():
        nonlocal t
        out("\x1b[2J\x1b[H")
        t += 0.4

    # --- what this is ---------------------------------------------------
    para(s["warn"], YELLOW, 0.25)
    para(s["warn2"].format(date(d["prise"], lang)), DIM, 2.5, indent=5)
    line()

    # --- 1. the starting line -------------------------------------------
    mark("s1")
    line(f"{DIM}{s['s1']}{R}", 1.0)
    for k, l in enumerate(wrap(d["question"], cols - 5)):
        line(f"  {GREEN}{'❯' if k == 0 else ' '}{R} {FG}{l}{R}", 0.1)
    t += 1.2
    line()
    for r, color in zip(runners, LANE):
        line(f"  {color}█{R} {BOLD}{FG}{r['nom']}{R}{DIM} · {r['quant']}{R}", 0.3)
        para(r["genre"][lang], DIM, 1.0, indent=4)
    line()
    line(f"  {DIM}{s['track']:<8}{R}{FG}{s['cards']}{R}", 0.4)
    line(f"  {DIM}{'':<8}{R}{FG}{d['moteur']}{R}", 0.4)
    line(f"  {DIM}{s['rules']:<8}{R}{FG}{s['rules_v']}{R}", 1.6)
    line()
    out("  ")
    for n in ("3", "2", "1"):
        out(f"{FG}{n}{R}{DIM}… {R}")
        t += 0.7
    line(f"{BOLD}{GREEN}{s['go']}{R}", 0.9)

    # --- 2. the race ------------------------------------------------------
    clear()
    mark("s2")
    at(1, 1, f"{DIM}{s['s2']}{R}")
    note_row = 2
    for i, (r, color) in enumerate(zip(runners, LANE)):
        at(win_top[i] - 1, 1, f"{color}●{R} {BOLD}{FG}{r['nom']}{R}")

    state = [{"text": "", "shown": [], "n": 0, "tps": "…"} for _ in runners]

    def window(i):
        ls = wrap(state[i]["text"], width - 2)[-heights[i]:]
        old = state[i]["shown"]
        for k in range(heights[i]):
            new = ls[k] if k < len(ls) else ""
            if k >= len(old) or old[k] != new:
                at(win_top[i] + k, 3, f"{FG}{new}{R}\x1b[K")
        state[i]["shown"] = ls

    def tail(i):
        r, n = runners[i], state[i]["n"]
        if n >= r["jetons"]:
            return s["took"].format(r["jetons"], num(r["secondes"], lang, 2))
        return f"{n:>3} {s['tok']}"

    def bars():
        for i, (r, color) in enumerate(zip(runners, LANE)):
            st = state[i]
            b_ = f"  {color}{bar(st['n'], scale, bw)}{R} {FG}{tail(i)}{R}"
            label = f"{BOLD}{FG}{r['nom']}{R}{FG} · {st['tps']} {s['tps']}{R}"
            if narrow:
                at(bars_top + 2 * i, 1, b_ + "\x1b[K")
                at(bars_top + 2 * i + 1, 1, f"  {label}\x1b[K")
            else:
                at(bars_top + i, 1, f"{b_}\x1b[K")
                at(bars_top + i, 3 + bw + 24, label + "\x1b[K")

    bars()
    t += 1.2
    t0 = t
    # One timeline for both streams, each from its own first word.
    merged = sorted((ts, i, k) for i, r in enumerate(runners) for k, (ts, _) in enumerate(r["ev"]))
    finished = []
    for ts, i, k in merged:
        t = t0 + ts
        r, st = runners[i], state[i]
        st["text"] += r["ev"][k][1]
        st["n"] = round(r["jetons"] * (k + 1) / len(r["ev"]))
        last = k == len(r["ev"]) - 1
        if last:
            st["tps"] = num(r["jps"], lang)
        elif ts > 0 and st["n"] > 1:
            st["tps"] = num((st["n"] - 1) / ts, lang)
        window(i)
        bars()
        if last:
            finished.append(i)
            other = 1 - i
            if len(finished) == 1:
                msg = s["done_first"].format(r["nom"], runners[other]["nom"], state[other]["n"])
            else:
                msg = s["done_both"].format(r["nom"], r["jetons"])
            for n, l in enumerate((wrap(msg, cols - 3) + [""])[:2 if narrow else 1]):
                at(note_row + n, 1, f"  {YELLOW}{l}{R}\x1b[K")
    hold(6.0)

    # --- 3. the podium ----------------------------------------------------
    clear()
    mark("s3")
    line(f"{DIM}{s['s3']}{R}", 0.3)
    para(s["measured"], DIM, 1.0)
    line()
    fastest = max(r["jps"] for r in runners)
    for r, color in zip(runners, LANE):
        if narrow:
            line(f"  {BOLD}{FG}{r['nom']}{R}", 0.1)
            line(f"  {color}{'█' * max(1, round(bw * r['jps'] / fastest))}{R} "
                 f"{BOLD}{FG}{num(r['jps'], lang)}{R} {DIM}{s['tps']}{R}", 0.9)
        else:
            line(f"  {BOLD}{FG}{r['nom']:<16}{R}{color}{'█' * max(1, round(40 * r['jps'] / fastest))}{R} "
                 f"{BOLD}{FG}{num(r['jps'], lang)}{R} {DIM}{s['tps']}{R}", 0.9)
    line()
    para(s["ratio"].format(num(a["jps"] / b["jps"], lang)), FG, 0.6)
    hold(4.0)
    line()

    # --- 4. the year, and goodbye ----------------------------------------
    clear()
    mark("s4")
    line(f"{DIM}{s['s4']}{R}", 0.8)
    line()
    for when, what in s["year"]:
        home = "qwen4" in what
        line(f"  {DIM}{when:<9}{R}{GREEN if home else FG}{what}{R}", 0.75)
    line()
    line(f"  {BOLD}{FG}{s['moral']}{R}", 1.5)
    sky = 4 + len(s["year"]) + 3
    centres = [(sky + 3, cols // 5), (sky + 2, cols // 2), (sky + 3, cols - cols // 5)]
    colors = [YELLOW, GREEN, CYAN]
    for burst, ((r0, c0), color) in enumerate(zip(centres, colors)):
        for k, ring in enumerate(RINGS):
            for dr, dc in ring:
                row, col = r0 + dr, c0 + (dc if not narrow else round(dc * 0.6))
                if 1 <= row <= rows and 1 <= col <= cols:
                    at(row, col, f"{color}{'*' if k < 3 else '·'}{R}")
            t += 0.18
        t += 0.25
    at(rows - 1, max(1, (cols - len(s["bye"])) // 2), f"{BOLD}{FG}{s['bye']}{R}")
    t += 0.8
    at(rows, max(1, (cols - len(s["more"])) // 2), f"{DIM}{s['more']}{R}")
    hold(4.0)

    header = {"version": 2, "width": cols, "height": rows,
              "title": s["title"].format(a["nom"], b["nom"]),
              "env": {"TERM": "xterm-256color", "SHELL": "/bin/zsh"}}
    path = f"public/casts/{d['sortie']}{'' if lang == 'fr' else '-en'}{P['suffix']}.cast"
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(header, ensure_ascii=False) + "\n")
        for e in ev:
            f.write(json.dumps(e, ensure_ascii=False) + "\n")
    marks = ", ".join(f"{e[2]} @ {e[0]:.1f}" for e in ev if e[1] == "m")
    print(f"{path}: {cols}x{rows}, {len(ev)} events, {t:.0f} s ({marks})")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    for lang in ("fr", "en"):
        for profile in (WIDE, NARROW):
            build(json.load(open(sys.argv[1], encoding="utf-8")), lang, profile)
