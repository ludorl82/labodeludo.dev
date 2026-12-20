import json, os, re, sys
src, dst = sys.argv[1], sys.argv[2]
lines = open(src).read().splitlines()
hdr = json.loads(lines[0]); ev = [json.loads(l) for l in lines[1:]]
# 1. cut everything before the initial `clear`
start = next(i for i,e in enumerate(ev) if "\x1b[H\x1b[2J" in e[2])
ev = ev[start:]
# 1b. With the tmux bar in the frame, the clock redraws the last line every
#     second and the idle-time limit never sees silence. Each event is
#     classified: "bar only" if, replayed, it changes nothing but the last
#     line of the screen. Everything before the first real activity is cut
#     (minus 1.5 s), and any run of "bar only" events is shrunk to 2 s: the
#     first redraw keeps its instant, the others are merged into a single
#     event 2 s later (same final screen, the clock jumps).
import pyte
W, H = hdr["width"], hdr["height"]
scr = pyte.Screen(W, H); st = pyte.Stream(scr)
prev = list(scr.display); tagged = []
for e in ev:
    st.feed(e[2]); cur = list(scr.display)
    tagged.append((e[0], e[1], e[2], cur[:-1] == prev[:-1])); prev = cur
# NO cut by TIME. A cut "1.5 s before the first activity" lands in the middle
# of a command being typed (the characters go out one by one): the first
# characters vanish, the survivors print at the cursor left by the header —
# "watch -n 1 -t git diff --stat" became "t diff --" in the WRONG pane (seen
# by Ludo on staging, 2026-09-20). So no event is dropped: the "bar only"
# compression below shortens the wait at the start by itself, without ever
# cutting a burst of keystrokes.
keep, i, shift = [], 0, 0.0
while i < len(tagged):
    j = i
    if tagged[i][3]:
        while j + 1 < len(tagged) and tagged[j + 1][3]: j += 1
    run = tagged[i:j + 1]
    if len(run) > 1 and run[-1][0] - run[0][0] > 2.0:
        keep.append([run[0][0] - shift, run[0][1], run[0][2]])
        keep.append([run[0][0] - shift + 2.0, "o", "".join(r[2] for r in run[1:])])
        shift += run[-1][0] - run[0][0] - 2.0
    else:
        keep.extend([[r[0] - shift, r[1], r[2]] for r in run])
    i = j + 1
ev = keep; t0 = ev[0][0]
# 2. substitutions — on OUTPUTS only (the recording shell shows neither user
#    nor host). In a kubectl table the NODE column is sized to the longest
#    name: the line becomes alias + 3 spaces, and the header in the same event
#    widens by as much to stay aligned.
SUBS = json.loads(__import__("os").environ.get("CAST_SUBS", '[]'))
def sub(s):
    for a,b in SUBS:
        if re.search(r"NODE {3,}NOMINATED", s) and re.search(r"(?<![A-Za-z0-9_-])"+re.escape(a)+r" {3,}", s):
            s = re.sub(r"NODE {3,}NOMINATED", "NODE" + " "*(max(len(b),4)-4+3) + "NOMINATED", s)
        s = re.sub(r"(?<![A-Za-z0-9_-])"+re.escape(a)+r" {3,}", b + "   ", s)
    return s
STEPS=__import__('os').environ.get('STEPS','12b')
ev = [[round(e[0]-t0+3.4,3), e[1], sub(e[2]) if '2' in STEPS else e[2]] for e in ev]
# 2b. typing: zsh emits the letters one at a time, between escape sequences and
#     autosuggestion redraws — the word never exists as one block in the stream,
#     but it is very much on screen. Substitute on the JOINED stream, tolerating
#     escapes and event boundaries between the letters.
if 'b' in STEPS and SUBS:
    SEP = "\x00SEP\x00"
    joined = SEP.join(e[2] for e in ev)
    # Every escape sequence, backspace or event boundary becomes a \x01
    # (non-alphanumeric: a real word boundary, and tolerated BETWEEN the letters
    # of a typed word); they are put back in order after substitution.
    TOK = re.compile(r"(\x1b\[[0-9;?]*[ A-Za-z]|\x1b\][^\x07]*\x07|\x1b[=>]|\r|\x08|" + re.escape(SEP) + ")")
    pieces = TOK.split(joined)
    text = "".join(pc if i % 2 == 0 else "\x01" for i, pc in enumerate(pieces))
    seps = [pc for i, pc in enumerate(pieces) if i % 2 == 1]
    for a,b in SUBS:
        pat = r"(?<![A-Za-z0-9_-])" + re.escape(a[0]) + "".join("(\x01*)" + re.escape(c) for c in a[1:]) + r"(?![A-Za-z0-9_-])"
        text = re.sub(pat, lambda m: b + "".join(m.groups()), text)
    it = iter(seps)
    joined = "".join(next(it) if ch == "\x01" else ch for ch in text)
    parts = joined.split(SEP); assert len(parts) == len(ev)
    ev = [[e[0], e[1], parts[i]] for i,e in enumerate(ev)]
# 3. house preamble (DIM), 3 s, then clear
DIM="\x1b[38;5;246m"; YEL="\x1b[38;5;220m"; R="\x1b[0m"
# The date of the take: hard-coded to 20 September 2026 until the second real
# take (24 September), which would have shown it wrongly. CAST_DATE gives it.
CAST_DATE = __import__("os").environ.get("CAST_DATE", "20 septembre 2026")
# CAST_LANG=en: the same notice in English, for takes redone with an English
# narration (the date then comes from CAST_DATE, in English).
if __import__("os").environ.get("CAST_LANG") == "en":
    pre = ("\x1b[H\x1b[2J\r\n"
           f"  {YEL}⚠{R}  {DIM}Real take — not a reconstruction. Recorded on {CAST_DATE}{R}\r\n"
           f"     {DIM}with asciinema in a dedicated tmux session, as is. Only pauses longer{R}\r\n"
           f"     {DIM}than two seconds are shortened.  labodeludo.dev/en/casts/{R}\r\n")
else:
    pre = ("\x1b[H\x1b[2J\r\n"
           f"  {YEL}⚠{R}  {DIM}Prise réelle — pas une reconstitution. Enregistrée le {CAST_DATE}{R}\r\n"
           f"     {DIM}avec asciinema dans une session tmux dédiée, telle quelle. Seules les pauses{R}\r\n"
           f"     {DIM}de plus de deux secondes sont raccourcies.  labodeludo.dev/casts/{R}\r\n")
ev = [[0.0,"o",pre]] + ev
# 1c. The exit from the stage is not recorded. Cut just before the first typed
#     `exit`, and hold the last frame for three seconds: the viewer has time to
#     read the result, and nobody needs to watch the panes close. Detection by
#     the SCREEN, never by time (see 1b): find the first frame where a prompt
#     ends in "$ exit", then walk back while it shows the word being typed.
scr = pyte.Screen(W, H); st = pyte.Stream(scr)
partial = re.compile(r"\$ e(x(i(t)?)?)?\s*$")
full = re.compile(r"\$ exit\s*$")
# The `^C` that stops the narration pane is part of the exit from the stage
# too: cut at the FIRST of the two.
seen_full = None; flags = []
for i, e in enumerate(ev):
    st.feed(e[2])
    lines = [l.rstrip() for l in scr.display]
    flags.append(any(partial.search(l) for l in lines))
    if seen_full is None and (any(full.search(l) for l in lines)
                              or any("^C" in l for l in lines)):
        seen_full = i
if seen_full is not None:
    cut = seen_full
    while cut > 0 and flags[cut - 1]: cut -= 1
    ev = ev[:cut]
    ev.append([round(ev[-1][0] + 3.0, 3), "o", "\x1b[0m"])

# The title is IN the file: it is what asciinema.org picks up, and a title
# frozen in this script gave two published casts the same name.
hdr["title"] = os.environ.get("CAST_TITLE", "Prise réelle — labodeludo.dev")
hdr.pop("timestamp", None)
with open(dst,"w") as f:
    f.write(json.dumps(hdr, ensure_ascii=False)+"\n")
    for e in ev: f.write(json.dumps(e, ensure_ascii=False)+"\n")
# 4. blocking grep: replay in an emulator and read the SCREEN after every event
import pyte
scr = pyte.Screen(hdr["width"], hdr["height"]); st = pyte.Stream(scr)
# Lab domains and private addresses left this list on 2026-12-19: they are public.
BAD = [__import__("os").environ.get("USER","ludorl82"),"labodeludo.dev/api"]
seen = {}
for e in ev:
    st.feed(e[2])
    text = "\n".join(scr.display)
    for w in BAD:
        if re.search(r"(?<![A-Za-z0-9_-])"+re.escape(w)+r"(?![A-Za-z0-9_-])", text) and w not in seen:
            seen[w] = e[0]
raw = "".join(e[2] for e in ev)
# The three report lines stay in French: the cast skill's checklist
# (.claude/skills/cast/SKILL.md) looks for « écran : PROPRE ».
print("durée %.0f s, %d événements, %d Ko" % (ev[-1][0], len(ev), len(raw)//1024))
print("écran : " + ("PROPRE" if not seen else "FUITE " + str(seen)))
print("flux brut :", {w: raw.count(w) for w in BAD if raw.count(w)})
sys.exit(1 if seen else 0)
