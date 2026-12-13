#!/usr/bin/env python3
"""Build the asciicasts of one model test ("Bob l'a essayé"), French and English.

ONE generator for every test cast, unlike the mkcast-<topic>.py scripts: the
scenes are always the same, so two tests compare at a glance, and only the
data file changes.

    python3 scripts/mkcast-essai.py scripts/essais/<id>.json
        -> public/casts/essai-<id>.cast  and  public/casts/essai-<id>-en.cast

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

COLS, ROWS = 96, 24
WRAP = 90
BAR = 34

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
        "card": "carte", "total": "total", "of": "sur",
        "s3": "# 3. Une question, à la vitesse mesurée",
        "measured": "mesuré, rejoué tel quel",
        "paced": "cadence médiane du banc, pas une réponse",
        "tok": "jetons", "tps": "j/s",
        "s4": "# 4. Le banc",
        "bench_of": "banc du", "write": "écriture", "read": "lecture",
        "first": "premier jeton", "peak": "mémoire au pic",
        "quality": "qualité", "q_base": "base", "q_tools": "outils", "q_qc": "québécois",
        "s5": "# 5. Verdict",
        "three": "Trois cartes de 12 Go", "one": "Une carte de 12 Go",
        "yes": "oui", "no": "non",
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
        "card": "card", "total": "total", "of": "of",
        "s3": "# 3. One question, at the measured speed",
        "measured": "measured, replayed as is",
        "paced": "the bench's median pace, not an answer",
        "tok": "tokens", "tps": "tok/s",
        "s4": "# 4. The bench",
        "bench_of": "bench of", "write": "writing", "read": "reading",
        "first": "first token", "peak": "peak memory",
        "quality": "quality", "q_base": "basics", "q_tools": "tools", "q_qc": "Québécois",
        "s5": "# 5. Verdict",
        "three": "Three 12 GB cards", "one": "One 12 GB card",
        "yes": "yes", "no": "no",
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


def bar(done, total):
    full = round(BAR * done / total) if total else 0
    return "█" * full + "░" * (BAR - full)


def build(d, lang):
    s = T[lang]
    ev, t = [], 0.0

    def out(x):
        ev.append([round(t, 3), "o", x])

    def line(x="", pause=0.5):
        nonlocal t
        out(x + "\r\n")
        t += pause

    def at(row, col, x):
        out(f"\x1b[{row};{col}H{x}")

    def clear():
        nonlocal t
        out("\x1b[2J\x1b[H")
        t += 0.4

    def kv(k, v, pause=0.45):
        line(f"  {DIM}{k:<16}{R}{FG}{v}{R}", pause)

    banc, ref = d["banc"], d["reference"]
    hw = d["materiel_en"] if lang == "en" else d["materiel"]

    # --- what this is ---------------------------------------------------
    line(f"{YELLOW}  {s['warn']}{R}", 0.25)
    line(f"{DIM}     {s['warn2']}{R}", 2.2)
    line()

    # --- 1. what is being tested ----------------------------------------
    line(f"{DIM}{s['s1']}{R}", 1.0)
    kv(s["model"], f"{BOLD}{d['modele']}{R}{FG} · {d['quant']}")
    kv(s["engine"], f"{d['moteur']} {d['version']}")
    kv(s["ctx"], f"{d['contexte']} · {s['slot']}")
    kv(s["hw"], hw, 1.8)
    line()

    # --- 2. video memory -------------------------------------------------
    line(f"{DIM}{s['s2']}{R}", 1.0)
    used_all = 0
    for i, (used, total) in enumerate(d["vram_mio"]):
        used_all += used
        line(f"  {DIM}{s['card']} {i}{R}   {CYAN}{bar(used, total)}{R}  "
             f"{FG}{num(used, lang):>6}{R} {DIM}{s['of']} {num(total, lang)} {'MiB' if lang == 'en' else 'Mio'}{R}", 0.6)
    line(f"  {DIM}{s['total']:<9}{R}{' ' * BAR}  {BOLD}{FG}{num(used_all, lang):>6}{R} "
         f"{DIM}{'MiB' if lang == 'en' else 'Mio'}{R}", 3.0)

    # --- 3. the answer, at its real pace ---------------------------------
    clear()
    flux = d["flux"][lang]
    events = [(ts, clean(x)) for ts, x in flux["events"]]
    text = "".join(x for _, x in events)
    pos = layout(text, WRAP)
    n_tok = flux["jetons"]
    ref_tps, ref_ttft = ref["decode_jps"], ref["ttft_court_s"]

    at(1, 1, f"{DIM}{s['s3']}{R}")
    q = layout(flux["question"], WRAP)
    for ch, p in zip(flux["question"], q):
        if p:
            at(3 + p[0], 3 + p[1], f"{FG}{ch}{R}")
    at(3, 1, f"{GREEN}❯{R}")
    top = 3 + max(p[0] for p in q if p) + 2
    at(top, 1, f"{FG}●{R}")

    row_a, row_b = ROWS - 3, ROWS - 1
    label_a = f"{d['modele']}"
    label_b = f"{d['reference_nom']}"

    def bars(n_a, n_b, tps_a):
        at(row_a, 1, f"  {GREEN}{bar(n_a, n_tok)}{R} {FG}{n_a:>3}/{n_tok} {s['tok']}{R}  "
                     f"{BOLD}{FG}{label_a}{R}  {FG}{tps_a} {s['tps']}{R}\x1b[K")
        at(row_a + 1, 1, f"  {DIM}{' ' * BAR} {s['measured']}{R}\x1b[K")
        at(row_b, 1, f"  {SPIN}{bar(n_b, n_tok)}{R} {DIM}{n_b:>3}/{n_tok} {s['tok']}  "
                     f"{label_b}  {num(ref_tps, lang)} {s['tps']}{R}\x1b[K")
        at(row_b + 1, 1, f"  {DIM}{' ' * BAR} {s['paced']}{R}\x1b[K")

    def ghost(elapsed):
        return max(0, min(n_tok, int((elapsed - ref_ttft) * ref_tps)))

    bars(0, 0, "…")
    t += 1.6
    t0, first, last = t, events[0][0], events[-1][0]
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
        tick += 0.25
        t = t0 + tick
        bars(n_tok, ghost(tick), final_tps)
    t += 3.0

    # --- 4. the bench ----------------------------------------------------
    clear()
    line(f"{DIM}{s['s4']}{R}", 0.3)
    line(f"  {DIM}{s['bench_of']} {banc['date']} · {d['moteur']} {banc['version']} · {banc['config']}{R}", 1.0)
    line()
    mib = "MiB" if lang == "en" else "Mio"
    kv(s["write"], f"{BOLD}{num(banc['decode_jps'], lang)}{R}{FG} {s['tps']}")
    kv(s["read"], f"{num(banc['prefill_jps'], lang)} {s['tps']}")
    kv(s["first"], f"{num(banc['ttft_court_s'], lang, 2)} s")
    kv(s["peak"], f"{num(banc['vram_pic_total_mio'], lang)} {mib}", 1.2)
    line()
    ql = banc["qualite"]
    line(f"  {DIM}{s['quality']:<16}{R}{FG}{s['q_base']} {GREEN}{ql['base']}{R}{FG}   "
         f"{s['q_tools']} {GREEN}{ql['outils-ha']}{R}{FG}   {s['q_qc']} {GREEN}{ql['quebecois']}{R}", 3.0)
    line()

    # --- 5. verdict ------------------------------------------------------
    line(f"{DIM}{s['s5']}{R}", 1.0)
    line(f"  {FG}{s['three']:<24}{R}{GREEN}{BOLD}{s['yes']}{R}", 0.9)
    line(f"  {FG}{s['one']:<24}{R}{SPIN}{BOLD}{s['no']}{R}  "
         f"{DIM}{s['why_no'].format(num(banc['vram_pic_total_mio'], lang))}{R}", 1.4)
    ratio = num(banc["decode_jps"] / ref_tps, lang)
    line(f"  {FG}{s['versus'].format(ratio, d['reference_nom'])}{R}", 1.6)
    line()
    line(f"  {DIM}{s['more']}{R}", 4.0)

    header = {"version": 2, "width": COLS, "height": ROWS,
              "title": f"Essai : {d['modele']}" if lang == "fr" else f"Test: {d['modele']}",
              "env": {"TERM": "xterm-256color", "SHELL": "/bin/zsh"}}
    path = f"public/casts/essai-{d['id']}{'' if lang == 'fr' else '-en'}.cast"
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(header, ensure_ascii=False) + "\n")
        for e in ev:
            f.write(json.dumps(e, ensure_ascii=False) + "\n")
    print(f"{path}: {len(ev)} events, {t:.0f} s")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    for lang in ("fr", "en"):
        build(data, lang)
