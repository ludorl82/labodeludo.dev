"""The template for reconstructions: Ludo's real console, not an imitation.

Sampled on 2026-10-12 from the console itself (tmux capture-pane -e of live
Claude Code windows, and a Claude Code started blank for the banner),
because the old template came from July screenshots and no longer looked
like anything Ludo would recognise:

  - the ▐▛███▜▌ banner in salmon (174), model and folder in grey 246;
  - Ludo's requests in the history: "❯" grey on background 237, text white
    231 on the same background;
  - the answers: "●" white 231, default text, continuation indented by 2;
  - folded tool calls: "Ran 2 shell commands", grey 246, number in bold;
    any detail under "⎿";
  - while working: "✢ Verb… (2m 4s · ↓ 9.0k tokens)", glyph 174, verb 180,
    parenthesis 246; at the end of the turn, "✻ Worked for 45s · done
    9:24 PM" in grey;
  - the input box between two grey 244 rules, the session name on the right
    of the first one; below, "⏵⏵ auto mode on" in yellow 220;
  - at the very bottom, the console's real tmux bar (session "claude",
    powerline separators, windows in the middle, time, date, host), with the
    host name replaced as in the real takes.

The cast plays without a frame (frame: "none" in its entry): the tmux bar is
IN the recording, as for the real takes.

Same helper names as the old mkcast-*.py scripts (line, says, cont, prompt,
calling, spinner, waiting), so that a conversion does not touch the content:
only the dressing changes.

    import claude_tui as T
    T.setup(out="public/casts/x.cast", title="…", session="x",
            windows=["voice", "x", "backlog"], current="x",
            start="16-Sep-26 21:14:07", cwd="~/git/labo", model="Opus 5 · Claude Max")
    T.disclaimer("Demandes et messages réels (16 sept. 2026), …")
    T.banner()
    T.prompt("…") ; T.calling("Bash", 3) ; T.spinner("Lecture", "14s", "1.6k")
    T.says("…") ; T.cont("…") ; T.line("  sortie réécrite") ; T.waiting()
    T.save()
"""
import json
import random
import re
import textwrap
from datetime import datetime, timedelta

# --- colours sampled from the console -------------------------------------
R = "\x1b[0m"
BOLD = "\x1b[1m"
FG = "\x1b[38;5;231m"
DIM = "\x1b[38;5;246m"
RULE = "\x1b[38;5;244m"
SALMON = "\x1b[38;5;174m"
VERB = "\x1b[38;5;180m"
YELLOW = "\x1b[38;5;220m"
GREEN = "\x1b[38;5;114m"
RED = "\x1b[38;5;174m"
CYAN = "\x1b[38;5;37m"
BLUE = "\x1b[38;5;74m"
PINK = SALMON
SPIN = SALMON
PROMPT_BG = "\x1b[48;5;237m"

COLS, ROWS = 96, 26
SPIN_GLYPHS = "·✢✳✶✻✽"
VERBS = ["Brewed", "Worked", "Cogitated", "Crunched", "Sautéed", "Baked"]

_s = {}
events = []
t = 0.0


def setup(out, title, session, windows, current, start, cwd="~/git/labo",
          model="Opus 5 · Claude Max", version="v2.1.220", host="console-labo",
          seed=7, cols=96, rows=26):
    """`windows`: the names of the tmux session's windows at that moment;
    `current`: the one the cast happens in. `start`: "16-Sep-26 21:14:07",
    the time the bar shows at the start (it moves forward with the cast)."""
    global COLS, ROWS
    COLS, ROWS = cols, rows
    random.seed(seed)
    _s.update(out=out, title=title, session=session, windows=windows,
              current=current, clock=datetime.strptime(start, "%d-%b-%y %H:%M:%S"),
              cwd=cwd, model=model, version=version, host=host,
              filled=0, turn=None, input="", bar_at=-1.0, skew=0.0)
    # bottom of the history area: tmux bar, mode, rule, input, rule
    _s["bottom"] = ROWS - 5
    out_(f"\x1b[H\x1b[2J\x1b[1;{_s['bottom']}r")
    _footer()


# --- primitives -----------------------------------------------------------

def out_(s):
    events.append([round(t, 3), "o", s])


def pause(d):
    global t
    t += d
    _tick()


def _visible(s):
    return re.sub(r"\x1b\[[0-9;]*m|\x1b\][^\x1b]*\x1b\\", "", s)


def _hist(s):
    """One history line, at the bottom of the scrolling area."""
    b = _s["bottom"]
    if _s["filled"] < b:
        _s["filled"] += 1
        out_(f"\x1b7\x1b[{_s['filled']};1H\x1b[2K{s}{R}\x1b8")
    else:
        out_(f"\x1b7\x1b[{b};1H\n\x1b[{b};1H\x1b[2K{s}{R}\x1b8")


def _now():
    """The console's time: the cast's time, plus the working durations the
    turns announce (a 61 min turn moves the clock forward by 61 min, without
    the cast showing them)."""
    return _s["clock"] + timedelta(seconds=t + _s["skew"])


def set_clock(when):
    """The cast jumps to another session (another day): the tmux bar and the
    "done" lines restart from that time. "24-Sep-26 13:05:40"."""
    _s["clock"] = datetime.strptime(when, "%d-%b-%y %H:%M:%S") - timedelta(seconds=t + _s["skew"])
    _footer(working=_s.get("turn") is not None)


def _secs(label):
    n = 0
    for v, u in re.findall(r"(\d+)\s*([hms])", label):
        n += int(v) * {"h": 3600, "m": 60, "s": 1}[u]
    return n


def _tmux_bar():
    clock = _now()
    sep_r, sep_l = "", ""
    c = lambda fg, bg: f"\x1b[38;5;{fg};48;5;{bg}m"
    left = (f"{c(233, 245)}{BOLD} {_s['session_name'] if 'session_name' in _s else 'claude'} "
            f"\x1b[22m{c(245, 240)}{sep_r}{c(233, 240)} ludorl82 {c(240, 235)}{sep_r}"
            f"{c(240, 235)} {_s['windows'].index(_s['current']) + 1}:1 {c(235, 233)}{sep_r}")
    right = (f"{c(235, 233)}{sep_l}{c(240, 235)} {clock:%H:%M:%S} {c(240, 235)}{sep_l}"
             f"{c(233, 240)} {clock:%d-%b-%y} {c(245, 240)}{sep_l}{c(233, 245)}{BOLD} {_s['host']} ")
    lw, rw = len(_visible(left)), len(_visible(right))
    space = COLS - lw - rw

    def render(entries, cur_name):
        w = ""
        for i, name in entries:
            if name == _s["current"]:
                w += f"{c(233, 0)}{sep_r}\x1b[22m\x1b[38;5;250m {i}:{cur_name}* {c(233, 0)}{sep_l}"
            else:
                w += f"{c(240, 233)}  {i}:{name}  "
        return w

    # Like tmux when the bar overflows: the other windows go first, the
    # current one stays whole with its asterisk as long as it fits.
    entries = list(enumerate(_s["windows"], 1))
    cur = _s["current"]
    wins = render(entries, cur)
    while len(_visible(wins)) > space and len(entries) > 1:
        ci = next(k for k, (_, n) in enumerate(entries) if n == cur)
        entries.pop(0 if ci > 0 else len(entries) - 1)
        wins = render(entries, cur)
    if len(_visible(wins)) > space:
        keep = max(1, len(cur) - (len(_visible(wins)) - space) - 1)
        wins = render(entries, cur[:keep] + "…")
    ww = len(_visible(wins))
    pad_l = (space - ww) // 2
    pad_r = space - ww - pad_l
    return f"{left}{c(240, 233)}{' ' * pad_l}{wins}{c(240, 233)}{' ' * pad_r}{right}{R}"


def _footer(working=False):
    b = _s["bottom"]
    label = f" {_s['session']} ─"
    rule_top = f"{RULE}{'─' * (COLS - len(label))}{label}{R}"
    rule = f"{RULE}{'─' * COLS}{R}"
    hint = " · esc to interrupt" if working else ""
    mode = f"  {YELLOW}⏵⏵ auto mode on{DIM} (shift+tab to cycle){hint} · ← for agents{R}"
    out_(f"\x1b7\x1b[{b + 1};1H\x1b[2K{rule_top}"
         f"\x1b[{b + 2};1H\x1b[2K❯ {_s['input']}"
         f"\x1b[{b + 3};1H\x1b[2K{rule}"
         f"\x1b[{b + 4};1H\x1b[2K{mode}"
         f"\x1b[{b + 5};1H\x1b[2K{_tmux_bar()}\x1b8")
    _s["bar_at"] = t


def _tick():
    # the tmux bar redraws its clock every second, like the real one
    if t - _s.get("bar_at", 0) >= 1.0:
        b = _s["bottom"]
        out_(f"\x1b7\x1b[{b + 5};1H{_tmux_bar()}\x1b8")
        _s["bar_at"] = t


def _wrap(text, width, indent):
    plain = _visible(text)
    if plain == text:
        return textwrap.wrap(text, width, subsequent_indent=indent) or [""]
    return [text]  # a coloured line: keep it as is


# --- the scripts' helpers ------------------------------------------------

def line(s="", d=0.55):
    """A history line as is: rewritten output, separator."""
    _hist(s)
    pause(d)


def blank(d=0.2):
    line("", d)


def disclaimer(*lines):
    """Nothing any more (Ludo, 2026-12-14): the notice drawn at the top of
    every reconstruction was in the way. What a recording is, is said by its
    type on the site, defined once on /casts/. The calls stay in the scripts:
    their lines still say what each one condensed."""


def banner():
    line(f"{SALMON} ▐▛███▜▌{R}   {BOLD}Claude Code{R} {DIM}{_s['version']}{R}", 0.15)
    line(f"{SALMON}▝▜█████▛▘{R}  {DIM}{_s['model']}{R}", 0.15)
    line(f"{SALMON}  ▘▘ ▝▝{R}    {DIM}{_s['cwd']}{R}", 0.9)
    line()


def _end_turn():
    turn = _s.get("turn")
    if turn:
        verb = random.choice(VERBS)
        h = _now().strftime("%I:%M %p").lstrip("0")
        line(f"{DIM}✻{R} {DIM}{verb} for {turn['label']} · done {h}{R}", 0.3)
        line()
        _s["turn"] = None
        _footer(working=False)


def prompt(*parts, pasted=None):
    """Ludo types in the input box, then the request goes up into the
    history, on a grey background. The pieces are joined back: the text stays
    word for word, only the line wrapping is the screen's."""
    global t
    _end_turn()
    text = " ".join(p.strip() for p in parts)
    b = _s["bottom"]
    pause(0.6)
    typed = ""
    for ch in text:
        typed += ch
        shown = typed[-(COLS - 3):]
        out_(f"\x1b7\x1b[{b + 2};1H\x1b[2K❯ {shown}\x1b8")
        t += random.uniform(0.045, 0.11)
    if pasted:
        # A paste shows folded in the input box, as in the console, then goes
        # up whole into the history with the request.
        tag = f" [Pasted text #1 +{len(pasted)} lines]"
        pause(0.5)
        out_(f"\x1b7\x1b[{b + 2};1H\x1b[2K❯ {(typed + tag)[-(COLS - 3):]}\x1b8")
    pause(0.7)
    out_(f"\x1b7\x1b[{b + 2};1H\x1b[2K❯ \x1b8")
    for i, l in enumerate(textwrap.wrap(text, COLS - 4) or [""]):
        mark = "❯" if i == 0 else " "
        _hist(f"{DIM}{PROMPT_BG}{mark} {FG}{l} \x1b[49m")
    for p in pasted or []:
        _hist(f"{DIM}{PROMPT_BG}  {p} \x1b[49m")
    line()
    _s["turn"] = {"label": "5s"}
    _footer(working=True)
    pause(0.8)


def says(text, d=0.9):
    lines = _wrap(text, COLS - 2, "")
    _hist(f"{FG}●{R} {lines[0]}")
    for l in lines[1:]:
        _hist(f"  {l}")
    pause(d)


def cont(text, d=0.9):
    for l in _wrap(text, COLS - 2, ""):
        _hist(f"  {l}")
    pause(d)


_TOOL_WORDS = {
    "Bash": ("Ran", "shell command", "shell commands"),
    "Edit": ("Edited", "file", "files"),
    "Write": ("Wrote", "file", "files"),
    "Read": ("Read", "file", "files"),
}


def calling(tool, n=1, d=0.7):
    """The folded call, as the console shows it once done."""
    verb, one, many = _TOOL_WORDS.get(tool, (f"Called {tool}", "time", "times"))
    _hist(f"  {DIM}{verb} {BOLD}{n}{R}{DIM} {one if n == 1 else many}{R}")
    pause(d)


def detail(text, d=0.5):
    """A detail line under a call: "⎿". """
    _hist(f"  {DIM}⎿{R}  {text}")
    pause(d)


def spinner(word, secs, tokens, d=1.5):
    """The turn in progress: the glyph spins under the last history line,
    then clears. Duration and tokens: the ones the script gives."""
    global t
    if _s["filled"] >= _s["bottom"]:
        _hist("")  # make room at the bottom of the area
        row = _s["bottom"]
        _s["filled"] -= 1  # the blank line will be overwritten by the next one
    else:
        row = _s["filled"] + 1
    steps = max(4, int(d / 0.12))
    for i in range(steps):
        g = SPIN_GLYPHS[i % len(SPIN_GLYPHS)]
        out_(f"\x1b7\x1b[{row};1H\x1b[2K{SALMON}{g}{R} {VERB}{word}…{R} "
             f"{DIM}({secs} · ↓ {tokens} tokens){R}\x1b8")
        t += d / steps
        _tick()
    out_(f"\x1b7\x1b[{row};1H\x1b[2K\x1b8")
    _s["skew"] += max(0, _secs(secs) - d)
    if _s.get("turn") is not None:
        _s["turn"]["label"] = secs


def waiting():
    """The agent hands back control: the turn ends, the input waits."""
    _end_turn()
    pause(1.2)


def denied(what, d=1.0):
    _hist(f"  {DIM}⎿{R}  {RED}Denied by the auto mode classifier{R}{DIM} · {what}{R}")
    pause(d)


def separator(text, d=1.0):
    _end_turn()
    w = COLS - 4
    _hist(f"  {DIM}{('── ' + text + ' ──').center(w)}{R}")
    line()
    pause(d)


def save():
    _end_turn()
    pause(1.5)
    header = {"version": 2, "width": COLS, "height": ROWS, "idle_time_limit": 2.0,
              "title": _s["title"],
              "env": {"SHELL": "/bin/zsh", "TERM": "xterm-256color"}}
    with open(_s["out"], "w", encoding="utf-8") as fh:
        fh.write(json.dumps(header, ensure_ascii=False) + "\n")
        for e in events:
            fh.write(json.dumps(e, ensure_ascii=False) + "\n")
    print(f"{_s['out']}: {len(events)} events, {t:.1f}s")
