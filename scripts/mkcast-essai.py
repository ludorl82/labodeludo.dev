#!/usr/bin/env python3
"""Build the asciicasts of one model test ("Bob l'a essayé"), French and English.

ONE generator for every test cast, unlike the mkcast-<topic>.py scripts: the
scenes are always the same, so two tests compare at a glance, and only the
data file changes.

    python3 scripts/mkcast-essai.py scripts/essais/<id>.json
        -> public/casts/essai-<id>[-en].cast          80 columns
           public/casts/essai-<id>[-en]-narrow.cast   44 columns, for a phone

Two widths, because a terminal does not reflow: 80 columns scaled down to a
phone leaves 4-pixel letters. The narrow cast is the same test with the same
timing, laid out again for 44 columns; the player (AsciiCast.astro) picks it
on a small screen. Each scene starts with a marker ("m" event), which the
page turns into a button a finger can hit.

What is real, and what is staging (the cast's type is `mesure`):

  real     the model's answer, word for word, and the instant each piece
           arrived: scene 3 replays the captured stream at its true pace;
           the bench figures, copied from /banc/resultats.json; the video
           memory read on the host.
  staging  the headings, the bars, the pauses between scenes, and the second
           bar of scene 3. That bar is NOT a replayed answer: it advances at
           the reference model's median speed from the bench, to show the
           same number of tokens at that pace. The screen says so.

No randomness: the same data file gives the same cast, byte for byte.
The model's text is untrusted: control characters are stripped before it is
written into the recording.
"""
import json
import re
import sys

# cols, wrap width of the running text, bar width, file suffix
WIDE = {"cols": 80, "wrap": 74, "bar": 28, "narrow": False, "suffix": ""}
NARROW = {"cols": 44, "wrap": 42, "bar": 20, "narrow": True, "suffix": "-narrow"}
MIN_ROWS = 24

# Palette per labo/asciicast-style.md (sampled from the real terminal).
FG = "\x1b[38;5;253m"
DIM = "\x1b[38;5;246m"
YELLOW = "\x1b[38;5;220m"
GREEN = "\x1b[38;5;114m"
SPIN = "\x1b[38;5;174m"
CYAN = "\x1b[38;5;37m"
BOLD = "\x1b[1m"
R = "\x1b[0m"

T = {
    "fr": {
        "warn": "⚠  Mesure rejouée — pas une capture de la console.",
        "warn2": "Réponse du modèle et cadence réelles ; titres, barres et pauses ajoutés.",
        "s1": "# 1. Ce qu'on essaie",
        "model": "modèle", "engine": "moteur", "hw": "matériel", "ctx": "contexte",
        "slot": "un créneau",
        "s2": "# 2. La mémoire vidéo, modèle chargé",
        "s2_peak": "# 2. La mémoire vidéo, au pic du banc",
        "bench_ctx": "réglage du banc",
        "untested": "pas essayé", "v_fail": "essai raté",
        "why_nofit": "le serveur n'a pas pu le charger sur une seule carte",
        "pace": "{} fois la vitesse de {}, mesurée sur {}",
        "card": "carte", "total": "total", "of": "sur", "each": "cartes de {} Mio", "and": "et",
        "s3": "# 3. Une question, à la vitesse mesurée",
        "measured": "{}, {}, rejoué tel quel",
        "paced": "{}, {}, pas une réponse",
        "thought": "{}, {}, {} s à raisonner",
        "cards1": "une carte", "cards": "{} cartes", "took": "{} jetons en {} s",
        "tok": "jetons", "tps": "j/s",
        "s4": "# 4. Le banc",
        "bench_of": "banc du", "write": "écriture", "read": "lecture",
        "first": "premier jeton", "peak": "mémoire au pic",
        "quality": "qualité", "q_base": "base", "q_tools": "outils", "q_qc": "québécois",
        "s5": "# 5. Verdict",
        "three": "Trois cartes de 12 Go", "one": "Une carte de 12 Go", "four": "Quatre cartes, 44 Go",
        "yes": "oui", "no": "non", "spill": "oui, mais déborde",
        "why_spill": "sous {} : {} % du modèle sur la carte, le reste sur le processeur, {} jetons par seconde",
        "whole": "il tient en entier sous {}",
        "why_no": "le banc l'a chargé en {} Mio, près de deux fois une carte",
        "versus": "{} fois plus vite que {}, mesuré sur les mêmes cartes",
        "more": "Les chiffres : labodeludo.dev/banc/",
    },
    "en": {
        "warn": "⚠  Replayed measurement — not a capture of the console.",
        "warn2": "The model's answer and pace are real; headings, bars and pauses are added.",
        "s1": "# 1. What is being tested",
        "model": "model", "engine": "engine", "hw": "hardware", "ctx": "context",
        "slot": "one slot",
        "s2": "# 2. Video memory, model loaded",
        "s2_peak": "# 2. Video memory, at the bench's peak",
        "bench_ctx": "the bench's setting",
        "untested": "not tested", "v_fail": "test failed",
        "why_nofit": "the server could not load it on a single card",
        "pace": "{} times the speed of {}, measured on {}",
        "card": "card", "total": "total", "of": "of", "each": "{} MiB cards", "and": "and",
        "s3": "# 3. One question, at the measured speed",
        "measured": "{}, {}, replayed as is",
        "paced": "{}, {}, not an answer",
        "thought": "{}, {}, {} s reasoning",
        "cards1": "one card", "cards": "{} cards", "took": "{} tokens in {} s",
        "tok": "tokens", "tps": "tok/s",
        "s4": "# 4. The bench",
        "bench_of": "bench of", "write": "writing", "read": "reading",
        "first": "first token", "peak": "peak memory",
        "quality": "quality", "q_base": "basics", "q_tools": "tools", "q_qc": "Québécois",
        "s5": "# 5. Verdict",
        "three": "Three 12 GB cards", "one": "One 12 GB card", "four": "Four cards, 44 GB",
        "yes": "yes", "no": "no", "spill": "yes, spills over",
        "why_spill": "under {}: {}% of the model on the card, the rest on the processor, {} tokens per second",
        "whole": "it fits whole under {}",
        "why_no": "the bench loaded it in {} MiB, nearly twice one card",
        "versus": "{} times faster than {}, measured on the same cards",
        "more": "The figures: labodeludo.dev/en/banc/",
    },
}


def num(x, lang, digits=1):
    """67.4 -> « 67,4 » in French; 24121 -> « 24 121 » / "24,121"."""
    if isinstance(x, int):
        s = f"{x:,}"
        return s.replace(",", " ") if lang == "fr" else s
    s = f"{x:,.{digits}f}"
    return s.replace(",", "\u202f").replace(".", ",") if lang == "fr" else s


def clean(text):
    """The model's text goes into a terminal recording: no control characters."""
    text = text.replace("\r", " ").replace("\n", " ").replace("\t", " ")
    return re.sub(r"[\x00-\x1f\x7f-\x9f]", "", text)


def layout(text, width):
    """Greedy word wrap. Returns, for each character, (line, col) or None for a
    space swallowed by a line break."""
    pos, line, col = [], 0, 0
    i = 0
    while i < len(text):
        if text[i] == " ":
            pos.append((line, col) if col else None)
            col += 1 if col else 0
            i += 1
            continue
        j = i
        while j < len(text) and text[j] != " ":
            j += 1
        if col and col + (j - i) > width:
            line, col = line + 1, 0
            # the space just before this word was at the end of the old line
            k = len(pos) - 1
            while k >= 0 and text[k] == " ":
                pos[k] = None
                k -= 1
        for _ in range(i, j):
            pos.append((line, col))
            col += 1
        i = j
    return pos


def wrap(text, width):
    """The same wrap, as a list of lines."""
    lines = {}
    for ch, p in zip(text, layout(text, width)):
        if p:
            lines[p[0]] = lines.get(p[0], "").ljust(p[1]) + ch
    return [lines[k] for k in sorted(lines)]


def bar(done, total, width):
    full = round(width * done / total) if total else 0
    return "█" * full + "░" * (width - full)


def build(d, lang, P):
    s = T[lang]
    cols, width, bw, narrow = P["cols"], P["wrap"], P["bar"], P["narrow"]
    ev, t = [], 0.0
    banc, ref = d["banc"], d["reference"]
    hw = d["materiel_en"] if lang == "en" else d["materiel"]
    mib = "MiB" if lang == "en" else "Mio"
    kw = 16

    # Scene 3 decides the height: question, answer, and the two bars.
    flux = d["flux"][lang]
    events = [(ts, clean(x)) for ts, x in flux["events"]]
    text = "".join(x for _, x in events)
    pos = layout(text, width)
    q = layout(flux["question"], width)
    top = 3 + max(p[0] for p in q if p) + 2
    n_lines = max(p[0] for p in pos if p) + 1
    bar_rows = 6 if narrow else 4
    rows = max(MIN_ROWS, top + n_lines + 1 + bar_rows - 1)

    def out(x):
        ev.append([round(t, 3), "o", x])

    def mark(key):
        ev.append([round(t, 3), "m", s[key].lstrip("# ")])

    def line(x="", pause=0.5):
        nonlocal t
        out(x + "\r\n")
        t += pause

    def para(x, color, pause=0.5, indent=2):
        """A sentence, wrapped to the screen; the pause comes after its last line."""
        ls = wrap(x, cols - indent - 1)
        for k, l in enumerate(ls):
            line(f"{' ' * indent}{color}{l}{R}", pause if k == len(ls) - 1 else 0.05)

    def at(row, col, x):
        out(f"\x1b[{row};{col}H{x}")

    def hold(seconds):
        """A pause long enough to read. The site's player cuts any silence to
        2 s (idleTimeLimit, AsciiCast.astro): an event that draws nothing,
        often enough, keeps the whole pause."""
        nonlocal t
        end = t + seconds
        while t < end:
            out("\x1b[m")
            t = min(end, t + 1.5)

    def clear():
        nonlocal t
        out("\x1b[2J\x1b[H")
        t += 0.4

    def kv(k, v, pause=0.45):
        line(f"  {DIM}{k:<{kw}}{R}{FG}{v}{R}", pause)

    # --- what this is ---------------------------------------------------
    para(s["warn"], YELLOW, 0.25)
    para(s["warn2"], DIM, 2.0, indent=5)
    line()

    # --- 1. what is being tested ----------------------------------------
    mark("s1")
    line(f"{DIM}{s['s1']}{R}", 1.0)
    if narrow:
        kv(s["model"], f"{BOLD}{d['modele']}{R}")
        kv("", d["quant"])
    else:
        kv(s["model"], f"{BOLD}{d['modele']}{R}{FG} · {d['quant']}")
    kv(s["engine"], f"{d['moteur']} {d['version']}")
    kv(s["ctx"], f"{d['contexte']} · {s['bench_ctx'] if d.get('source') == 'banc' else s['slot']}")
    # Two kinds of cards do not fit on one narrow line.
    kinds = hw.split(" + ") if narrow else [hw]
    for k, kind in enumerate(kinds):
        last_kind = k == len(kinds) - 1
        kv("" if k else s["hw"], kind if last_kind else kind + " +", 1.8 if last_kind else 0.3)
    line()

    # --- 2. video memory -------------------------------------------------
    s2 = "s2_peak" if d.get("source") == "banc" else "s2"
    mark(s2)
    line(f"{DIM}{s[s2]}{R}", 1.0)
    used_all = 0
    for i, (used, total) in enumerate(d["vram_mio"]):
        used_all += used
        tail = f" {mib}" if narrow else f" {s['of']} {num(total, lang)} {mib}"
        line(f"  {DIM}{s['card']} {i}{R}   {CYAN}{bar(used, total, bw)}{R}  "
             f"{FG}{num(used, lang):>6}{R}{DIM}{tail}{R}", 0.6)
    line(f"  {DIM}{s['total']:<{len(s['card']) + 5}}{R}{' ' * bw}  {BOLD}{FG}{num(used_all, lang):>6}{R} "
         f"{DIM}{mib}{R}", 0.3 if narrow else 2.0)
    if narrow:
        sizes = f" {s['and']} ".join(num(x, lang) for x in sorted({total for _, total in d["vram_mio"]}, reverse=True))
        line(f"  {DIM}{s['each'].format(sizes)}{R}", 2.0)

    # --- 3. the answer, at its real pace ---------------------------------
    clear()
    mark("s3")
    n_tok = flux["jetons"]
    ref_tps = ref["decode_jps"]

    at(1, 1, f"{DIM}{s['s3']}{R}")
    for ch, p in zip(flux["question"], q):
        if p:
            at(3 + p[0], 3 + p[1], f"{FG}{ch}{R}")
    at(3, 1, f"{GREEN}❯{R}")
    at(top, 1, f"{FG}●{R}")

    row_a = rows - bar_rows + 1
    label_a, label_b = d["modele"], d["reference_nom"]

    def cards_of(r):
        # "3x3060-1x3050" is four cards.
        n = sum(int(group.split("x")[0]) for group in r["config"].split("-"))
        return s["cards1"] if n == 1 else s["cards"].format(n)

    # Under each bar, the engine and the cards: two figures from two engines
    # compare the engines as much as the models.
    def run_on(r):
        return {"llamacpp": "llama.cpp", "ollama": "Ollama"}[r["moteur"]], cards_of(r)

    # The reasoning shows no text: say why the answer was late to start.
    if flux.get("reflexion_s"):
        measured = s["thought"].format(
            *run_on(banc), num(flux["reflexion_s"], lang))
    else:
        measured = s["measured"].format(*run_on(banc))
    paced = s["paced"].format(*run_on(ref))

    # A full bar says how long it took. Both bars end up full, so without the
    # times the last frame of the scene reads as a tie (Ludo, 2026-12-17).
    # The race is about writing speed, the figure next to each bar: both start
    # at the model's first word. Started at the question, gpt-oss-20b lost it
    # to a slower writer because of its 2 s of reasoning (Ludo, 2026-12-17).
    def tail(n, seconds):
        return s["took"].format(n_tok, num(seconds, lang)) if n >= n_tok else f"{n:>3}/{n_tok} {s['tok']}"

    # The reference is cyan, not red: red reads as « worse », and the
    # reference is often the faster of the two.
    def bars(n_a, n_b, tps_a):
        a = f"  {GREEN}{bar(n_a, n_tok, bw)}{R} {FG}{tail(n_a, n_tok / flux['jps_serveur'])}{R}"
        b = f"  {CYAN}{bar(n_b, n_tok, bw)}{R} {DIM}{tail(n_b, n_tok / ref_tps)}{R}"
        if narrow:
            at(row_a, 1, a + "\x1b[K")
            at(row_a + 1, 1, f"  {BOLD}{FG}{label_a}{R}{FG} · {tps_a} {s['tps']}{R}\x1b[K")
            at(row_a + 2, 1, f"  {DIM}{measured}{R}\x1b[K")
            at(row_a + 3, 1, b + "\x1b[K")
            at(row_a + 4, 1, f"  {DIM}{label_b} · {num(ref_tps, lang)} {s['tps']}{R}\x1b[K")
            at(row_a + 5, 1, f"  {DIM}{paced}{R}\x1b[K")
        else:
            at(row_a, 1, f"{a}  {BOLD}{FG}{label_a}{R}  {FG}{tps_a} {s['tps']}{R}\x1b[K")
            at(row_a + 1, 1, f"  {DIM}{' ' * bw} {measured}{R}\x1b[K")
            at(row_a + 2, 1, f"{b}  {DIM}{label_b}  {num(ref_tps, lang)} {s['tps']}{R}\x1b[K")
            at(row_a + 3, 1, f"  {DIM}{' ' * bw} {paced}{R}\x1b[K")

    def ghost(elapsed):
        return max(0, min(n_tok, int((elapsed - first) * ref_tps)))

    bars(0, 0, "…")
    t += 1.6
    t0, first, last = t, events[0][0], events[-1][0]
    hold(first)  # the wait for the first word, at its real length
    idx = 0
    for k, (ts, piece) in enumerate(events):
        t = t0 + ts
        run, where = "", None
        for ch in piece:
            p = pos[idx]
            idx += 1
            if p is None:
                continue
            if where is None or p[0] != where[0]:
                if run:
                    at(top + where[0], 3 + where[1], f"{FG}{run}{R}")
                run, where = "", p
            run += ch
        if run:
            at(top + where[0], 3 + where[1], f"{FG}{run}{R}")
        done = round(n_tok * (k + 1) / len(events))
        tps = num((done - 1) / (ts - first), lang) if ts > first and done > 1 else "…"
        bars(done, ghost(ts), tps)
    final_tps = num(flux["jps_serveur"], lang)
    bars(n_tok, ghost(last), final_tps)
    # the reference keeps going, at its own pace, after the model has finished
    tick = last
    while ghost(tick) < n_tok:
        tick += 0.1
        t = t0 + tick
        bars(n_tok, ghost(tick), final_tps)
    hold(6.0)

    # --- 4. the bench ----------------------------------------------------
    clear()
    mark("s4")
    line(f"{DIM}{s['s4']}{R}", 0.3)
    para(f"{s['bench_of']} {banc['date']} · {d['moteur']} {banc['version']} · {banc['config']}", DIM, 1.0)
    line()
    kv(s["write"], f"{BOLD}{num(banc['decode_jps'], lang)}{R}{FG} {s['tps']}")
    kv(s["read"], f"{num(banc['prefill_jps'], lang)} {s['tps']}")
    kv(s["first"], f"{num(banc['ttft_court_s'], lang, 2)} s")
    kv(s["peak"], f"{num(banc['vram_pic_total_mio'], lang)} {mib}", 1.2)
    line()
    ql = banc["qualite"]
    if narrow:
        line(f"  {DIM}{s['quality']}{R}", 0.3)
        kv("  " + s["q_base"], f"{GREEN}{ql['base']}", 0.3)
        kv("  " + s["q_tools"], f"{GREEN}{ql['outils-ha']}", 0.3)
        kv("  " + s["q_qc"], f"{GREEN}{ql['quebecois']}", 2.0)
    else:
        line(f"  {DIM}{s['quality']:<{kw}}{R}{FG}{s['q_base']} {GREEN}{ql['base']}{R}{FG}   "
             f"{s['q_tools']} {GREEN}{ql['outils-ha']}{R}{FG}   {s['q_qc']} {GREEN}{ql['quebecois']}{R}", 2.0)
    line()

    # --- 5. verdict ------------------------------------------------------
    mark("s5")
    line(f"{DIM}{s['s5']}{R}", 1.0)
    verdict = d.get("verdict")
    if verdict is None:
        # The first test, written by hand: three cards yes, one card no.
        line(f"  {FG}{s['three']:<24}{R}{GREEN}{BOLD}{s['yes']}{R}", 0.9)
        line(f"  {FG}{s['one']:<24}{R}{SPIN}{BOLD}{s['no']}{R}", 0.4)
        para(s["why_no"].format(num(banc["vram_pic_total_mio"], lang)), DIM, 1.4, indent=4)
        line()
        ratio = num(banc["decode_jps"] / ref_tps, lang)
        para(s["versus"].format(ratio, d["reference_nom"]), FG, 1.6)
    else:
        # A test built from the bench: one line per set of cards, from the
        # status the bench recorded. Nothing is inferred: a set of cards the
        # bench did not run says so.
        word = {"ok": (GREEN, s["yes"]), "deborde": (SPIN, s["spill"]), "ne_rentre_pas": (SPIN, s["no"]),
                "trop_gros": (SPIN, s["no"]), None: (DIM, s["untested"])}
        for key, label in (("1x3060", s["one"]), ("3x3060", s["three"]), ("3x3060-1x3050", s["four"])):
            # The lab's own four cards: only when the bench tried them.
            if key == "3x3060-1x3050" and key not in verdict:
                continue
            color, text = word.get(verdict.get(key), (SPIN, s["v_fail"]))
            line(f"  {FG}{label:<24}{R}{color}{BOLD}{text}{R}", 0.7)
            # Right under its own line: below the last one, it would read as
            # being about three cards.
            if verdict.get(key) == "deborde":
                spill = d["debordement"][key]
                para(s["why_spill"].format(spill["moteur"], spill["part_pct"], num(spill["decode_jps"], lang)),
                     DIM, 1.4, indent=4)
                if spill.get("entier_sous"):
                    para(s["whole"].format(spill["entier_sous"]), DIM, 1.0, indent=4)
        if verdict.get("1x3060") == "ne_rentre_pas":
            para(s["why_nofit"], DIM, 1.2, indent=4)
        line()
        ratio = num(banc["decode_jps"] / ref_tps, lang)
        para(s["pace"].format(ratio, d["reference_nom"], cards_of(ref)), FG, 1.6)
    line()
    line(f"  {DIM}{s['more']}{R}", 2.0)

    header = {"version": 2, "width": cols, "height": rows,
              "title": f"Essai : {d['modele']}" if lang == "fr" else f"Test: {d['modele']}",
              "env": {"TERM": "xterm-256color", "SHELL": "/bin/zsh"}}
    path = f"public/casts/essai-{d['id']}{'' if lang == 'fr' else '-en'}{P['suffix']}.cast"
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(header, ensure_ascii=False) + "\n")
        for e in ev:
            f.write(json.dumps(e, ensure_ascii=False) + "\n")
    print(f"{path}: {cols}x{rows}, {len(ev)} events, {t:.0f} s")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    for lang in ("fr", "en"):
        for profile in (WIDE, NARROW):
            build(data, lang, profile)
