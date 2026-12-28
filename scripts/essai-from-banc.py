#!/usr/bin/env python3
"""Turn one model's bench results into a test ("Bob l'a essayé"): the data
file, the four casts and the two pages.

    python3 scripts/essai-from-banc.py --list
        the models that could get a test tonight, one per line
    python3 scripts/essai-from-banc.py <model-id>
        -> scripts/essais/<id>.json
           src/data/banc-modeles.json   (the official names, from the bench)
           public/casts/essai-<id>[-en][-narrow].cast   (by mkcast-essai.py)
           src/content/casts/essai-<id>.md, src/content/casts-en/essai-<id>.md

Where the data comes from: the bench's PRIVATE bucket (k3s-iac banc-modeles/).
`index.json` has one summary row per run; each run's full result carries
`demo`, the answer the bench captured piece by piece (banc.py,
`demonstration()`). Only what the public bench file already shows leaves the
bucket, plus that answer: the figures are copied through the same whitelist
of fields, never the full result.

    --bucket s3://...     read from S3 with the aws CLI (the default, from
                          $BANC_BUCKET)
    --dir <path>          read index.json and resultats/ from a local copy

What makes a model eligible (--list):
  - it has no test yet (no scripts/essais/<id>.json);
  - it is not the reference model the others are paced against;
  - one of its runs is `ok` and carries a complete answer in both languages.

Nothing here is written by a model: every sentence of the pages is a
template filled with figures from the bench. The model's own answer appears
only inside the cast, as the thing being measured.
"""
import argparse
import datetime
import json
import os
import re
import subprocess
import sys
import zoneinfo

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# The model every test is paced against: the one behind the site's chat.
REFERENCE = {"id": "qwen4-35b-a3b", "config": "3x3060"}
# A gamer's cards, and the lab's own four-card set. A test always answers for
# the first two; the third is shown when the bench ran the model on it.
GAMER_CONFIGS = ("1x3060", "3x3060")
LAB_CONFIG = "3x3060-1x3050"
CONFIGS = (*GAMER_CONFIGS, LAB_CONFIG)
HARDWARE = {
    "1x3060": ("1 × RTX 3060 12 Go", "1 × RTX 3060 12 GB", "une RTX 3060 de 12 Go", "one 12 GB RTX 3060"),
    "3x3060": ("3 × RTX 3060 12 Go", "3 × RTX 3060 12 GB", "trois RTX 3060 de 12 Go", "three 12 GB RTX 3060s"),
    LAB_CONFIG: ("3 × RTX 3060 12 Go + 1 × RTX 3050 8 Go", "3 × RTX 3060 12 GB + 1 × RTX 3050 8 GB",
                 "quatre cartes (trois RTX 3060 de 12 Go et une RTX 3050 de 8 Go)",
                 "four cards (three 12 GB RTX 3060s and one 8 GB RTX 3050)"),
}
ENGINES = {"llamacpp": "llama.cpp"}
# The tests run on the engine the lab serves its models with (Ludo,
# 2026-12-17), the only one the bench measures since 2026-12-23. The older
# Ollama runs are still in its index: never read here.
ENGINE = "llamacpp"

# The same whitelist as the bench's public file (veille.py, ligne_publique):
# a row is copied only if every field has the expected shape.
NAME = re.compile(r"^[a-z0-9][a-z0-9._-]{0,80}$")
VERSION = re.compile(r"^[0-9a-z][0-9a-z.]{0,30}$")
QUANT = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$")
SCORE = re.compile(r"^\d{1,3}/\d{1,3}$")
NUMBERS = ("taille_go", "part_gpu", "decode_jps", "prefill_jps", "ttft_court_s",
           "chargement_s", "vram_pic_total_mio")

# The official names (src/data/banc-modeles.json): what a model's author calls
# it and where. The pages name a model by the bench's id and give this once.
REGISTRY = os.path.join(ROOT, "src", "data", "banc-modeles.json")
OFFICIAL = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ._-]{0,80}$")
REPO = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,95}/[A-Za-z0-9][A-Za-z0-9._-]{0,95}$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def read_registry():
    with open(REGISTRY, encoding="utf-8") as f:
        return json.load(f)


def sync_registry(src):
    """Copies the names the bench looked up (modeles.json in its bucket) into
    the site's registry, through the same whitelist as the bench's public
    file. A bucket without the file, or an entry that does not look like a
    name, changes nothing: the registry keeps what it had."""
    try:
        bench = src.read("modeles.json")
    except (OSError, RuntimeError, ValueError):
        return
    registry = read_registry()
    before = json.dumps(registry, sort_keys=True)
    for model, v in (bench if isinstance(bench, dict) else {}).items():
        model = str(model).removeprefix("hf-")
        if not NAME.match(model) or not isinstance(v, dict) or not OFFICIAL.match(str(v.get("nom", ""))):
            continue
        registry[model] = {"nom": v["nom"], **({"depot": v["depot"]} if REPO.match(str(v.get("depot", ""))) else {})}
        if "depot" in registry[model] and DAY.match(str(v.get("sortie", ""))):
            registry[model]["sortie"] = v["sortie"]
    if json.dumps(registry, sort_keys=True) == before:
        return
    doc = registry.pop("_doc", None)
    rows = ([("_doc", doc)] if doc else []) + sorted(registry.items())
    with open(REGISTRY, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in rows) + "\n}\n")
    print(os.path.relpath(REGISTRY, ROOT))


def official_row(model, lang):
    """The « official name » row of a page's table, or nothing when the
    registry does not know the model: a name is never made up."""
    v = read_registry().get(model)
    if not isinstance(v, dict) or not OFFICIAL.match(str(v.get("nom", ""))):
        return ""
    # The name alone: the link to its author's repo is on the model's bench
    # page (BancModele.astro). A cast page with a foreign host on it would
    # have to be acknowledged one by one in check-public-leaks.
    return f"\n| {'Nom officiel' if lang == 'fr' else 'Official name'} | {v['nom']} |"


class Source:
    def __init__(self, bucket, directory):
        self.bucket, self.dir = bucket, directory

    def read(self, key):
        if self.dir:
            with open(os.path.join(self.dir, key), encoding="utf-8") as f:
                return json.load(f)
        p = subprocess.run(["aws", "s3", "cp", f"{self.bucket.rstrip('/')}/{key}", "-"],
                           capture_output=True, text=True)
        if p.returncode != 0:
            raise RuntimeError(f"cannot read {key}: {p.stderr.strip()[:200]}")
        return json.loads(p.stdout)


def public_row(r):
    """An index row, reduced to what the public bench file shows."""
    if (not NAME.match(str(r.get("modele", ""))) or not VERSION.match(str(r.get("version", "")))
            or r.get("moteur") not in ENGINES or r.get("config") not in CONFIGS):
        return None
    row = {"date": str(r.get("date", ""))[:10], "moteur": r["moteur"], "version": str(r["version"]),
           "modele": r["modele"], "config": r["config"], "statut": str(r.get("statut", ""))}
    if r.get("quant") and QUANT.match(str(r["quant"])):
        row["quant"] = r["quant"]
    for k in NUMBERS:
        if isinstance(r.get(k), (int, float)) and not isinstance(r.get(k), bool):
            row[k] = r[k]
    q = {k: v for k, v in (r.get("qualite") or {}).items()
         if k in ("base", "outils-ha", "quebecois") and SCORE.match(str(v))}
    if q:
        row["qualite"] = q
    return row


def latest_per_engine(index, model, quant=None):
    """{config: [the latest run]} for one model, under ENGINE. Without a
    quantization, whichever one the bench measured last: one page per model."""
    keep = {}
    for r in index:
        if r.get("moteur") != ENGINE or r.get("modele") != model:
            continue
        if quant and r.get("quant") != quant:
            continue
        if r.get("config") not in CONFIGS:
            continue
        k = (r.get("config"), r.get("moteur"))
        if k not in keep or str(keep[k].get("date", "")) < str(r.get("date", "")):
            keep[k] = r
    by_config = {}
    for (config, _), r in keep.items():
        by_config.setdefault(config, []).append(r)
    return by_config


def spilled(r):
    """True when part of the model ran on the processor: Ollama loads what the
    cards cannot hold into ordinary memory and answers anyway, slower. A run
    with no share recorded counts as whole: llama.cpp dies instead of spilling."""
    return isinstance(r.get("part_gpu"), (int, float)) and r["part_gpu"] < 0.995


def judged(runs, engine):
    """The ok runs a verdict rests on: those of the page's own engine, or any
    engine's when it has none. The same model can spill under Ollama and fit
    whole under llama.cpp (gpt-oss-20b on one card)."""
    ok = [r for r in runs if r.get("statut") == "ok"]
    return [r for r in ok if r.get("moteur") == engine] or ok


def verdict_of(by_config, engine):
    """For each set of cards: ok if it ran whole, « deborde » if a part ran on
    the processor, else the status the bench recorded, else None (not run)."""
    out = {}
    for config in CONFIGS:
        runs = by_config.get(config) or []
        ok = judged(runs, engine)
        if ok:
            out[config] = "deborde" if all(spilled(r) for r in ok) else "ok"
        elif runs:
            out[config] = sorted(runs, key=lambda r: str(r.get("date", "")))[-1].get("statut")
        else:
            out[config] = None
    # The lab's own cards say nothing when the bench did not try them.
    if out[LAB_CONFIG] is None:
        del out[LAB_CONFIG]
    return out


def spill_of(by_config, verdict, engine):
    """What is behind each « deborde »: the engine, the share that fit on the
    cards, the measured speed, and another engine that ran it whole, if any."""
    out = {}
    for config, v in verdict.items():
        if v != "deborde":
            continue
        r = max(judged(by_config[config], engine), key=lambda r: r.get("decode_jps") or 0)
        whole = sorted(ENGINES[o["moteur"]] for o in by_config[config]
                       if o.get("statut") == "ok" and not spilled(o) and o.get("moteur") in ENGINES)
        # Rounded down: 99.4 % must not read as « 100 % » next to « it spills ».
        out[config] = {"moteur": ENGINES[r["moteur"]], "part_pct": int(r["part_gpu"] * 100),
                       "decode_jps": r.get("decode_jps"), "entier_sous": whole[0] if whole else None}
    return out


def complete(demo):
    return all(isinstance(demo.get(l), dict) and demo[l].get("complet") and len(demo[l].get("events") or []) > 10
               for l in ("fr", "en"))


def candidates(index):
    """The models with a run that could be shown, under ENGINE."""
    return sorted({r["modele"] for r in index if r.get("moteur") == ENGINE and r.get("statut") == "ok"
                   and r.get("decode_jps") and r.get("fichier")})


def asked_off(demo):
    """True when the bench asked for the answers without reasoning (since
    2026-12-17). Before, each model reasoned or not by default, and the wait
    before the first word did not compare from one test to the next."""
    return all((demo.get(l) or {}).get("sans_raisonnement_demande") is True for l in ("fr", "en"))


def slug(model, quant):
    return model if not quant else f"{model}-{quant.lower().replace('_', '-')}"


def pick(src, index, model, quant):
    """The run to show: among the latest run of each engine on each set of
    cards, the fastest whose full result carries a complete answer. One asked
    without reasoning goes before one that was not, and a gamer's cards before
    the lab's four, which are shown only for a model that needs them."""
    by_config = latest_per_engine(index, model, quant)
    runs = [r for rs in by_config.values() for r in rs if r.get("statut") == "ok" and r.get("fichier")]
    older = None
    for r in sorted(runs, key=lambda r: (r["config"] == LAB_CONFIG, -(r.get("decode_jps") or 0))):
        full = src.read(r["fichier"])
        demo = full.get("demo") or {}
        if complete(demo) and asked_off(demo):
            return r, full, by_config
        if complete(demo) and older is None:
            older = (r, full, by_config)
    return older or (None, None, by_config)


def reference_row(index):
    """The reference model's pace: the latest run of each engine on its set
    of cards, whatever the quantization the bench names, fastest kept."""
    latest = {}
    for r in index:
        if (r.get("modele") != REFERENCE["id"] or r.get("config") != REFERENCE["config"]
                or r.get("moteur") != ENGINE
                or r.get("statut") != "ok" or not r.get("decode_jps")):
            continue
        k = r.get("moteur")
        if k not in latest or str(latest[k].get("date", "")) < str(r.get("date", "")):
            latest[k] = r
    if not latest:
        raise RuntimeError(f"no ok run of the reference model {REFERENCE['id']} on {REFERENCE['config']}")
    return public_row(max(latest.values(), key=lambda r: r["decode_jps"]))


def read_index(src):
    """The index, with the names the public file uses: the bench marks a model
    it found on Hugging Face with « hf- », and publishes it without."""
    index = src.read("index.json")
    for r in index:
        r["modele"] = str(r.get("modele", "")).removeprefix("hf-")
    return index


def fr_num(x, digits=1):
    if isinstance(x, int):
        return f"{x:,}".replace(",", " ")
    return f"{x:,.{digits}f}".replace(",", " ").replace(".", ",")


def en_num(x, digits=1):
    return f"{x:,}" if isinstance(x, int) else f"{x:,.{digits}f}"


MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
             "septembre", "octobre", "novembre", "décembre"]


def fr_date(iso):
    d = datetime.date.fromisoformat(iso)
    return f"{d.day}{'er' if d.day == 1 else ''} {MONTHS_FR[d.month - 1]} {d.year}"


def en_date(iso):
    d = datetime.date.fromisoformat(iso)
    return f"{d.strftime('%B')} {d.day}, {d.year}"


def local_day(iso):
    """The day of the run in Montréal: the bench dates in UTC, so an evening
    run carries tomorrow's date."""
    d = datetime.datetime.fromisoformat(iso)
    if d.tzinfo is None:
        return iso[:10]
    return d.astimezone(zoneinfo.ZoneInfo("America/Toronto")).date().isoformat()


def build(src, index, model, quant):
    row, full, by_config = pick(src, index, model, quant)
    if row is None:
        raise RuntimeError(f"{model}: no ok run with a complete answer in both languages")
    banc = public_row(row)
    if banc is None:
        raise RuntimeError(f"{model}: the run does not pass the public whitelist")
    ref = reference_row(index)
    vram = full.get("vram") or {}
    cards = sorted((vram.get("pic_mio") or {}).keys(), key=int)
    # Only the cards the run used: on one card the two others sit idle.
    used = [[int(vram["pic_mio"][i]), int(vram["total_mio"][i])] for i in cards
            if int(vram["pic_mio"][i]) > 500]
    hw = HARDWARE[row["config"]]
    flux = {}
    for lang in ("fr", "en"):
        d = full["demo"][lang]
        flux[lang] = {"question": d["question"], "events": d["events"], "jetons": len(d["events"]),
                      "jps_serveur": d["jps"], "reflexion_s": d.get("reflexion_s")}
    ctx = (full.get("modele") or {}).get("contexte") or 8192
    verdict = verdict_of(by_config, row["moteur"])
    spill = spill_of(by_config, verdict, row["moteur"])
    return {
        "_doc": "One test, built from the bench by scripts/essai-from-banc.py. `flux` is the answer "
                "the bench captured during the run (arrival time of each piece, seconds since the "
                "request); `banc` and `reference` are the rows the public bench file shows.",
        "id": slug(model, quant),
        "source": "banc",
        "date": local_day(str(row["date"])),
        "modele": model,
        "quant": row.get("quant") or (full.get("modele") or {}).get(row["moteur"], "") or "",
        "moteur": ENGINES[row["moteur"]],
        "version": banc["version"],
        "contexte": f"{round(ctx / 1024)}k",
        "materiel": hw[0], "materiel_en": hw[1],
        "vram_mio": used,
        "capture": {"temperature": 0, "essais_par_langue": 2, "garde": "le deuxième des deux",
                    **({"sans_raisonnement_demande": True} if asked_off(full["demo"]) else {})},
        "verdict": verdict,
        **({"debordement": spill} if spill else {}),
        "flux": flux,
        "banc": banc,
        "reference": ref,
        # Shown as the bench names it, like the model under test: one spelling on the site.
        "reference_nom": REFERENCE["id"],
    }


def verdict_words(d, config, lang):
    v = d["verdict"][config]
    if v == "deborde":
        s = d["debordement"][config]
        if lang == "fr":
            return (f"oui, mais il déborde sous {s['moteur']} : {s['part_pct']} % du modèle sur {'la carte' if config.startswith('1x') else 'les cartes'}, le reste sur le "
                    f"processeur, {fr_num(s['decode_jps'])} jetons par seconde"
                    + (f" ; il tient en entier sous {s['entier_sous']}" if s["entier_sous"] else ""))
        return (f"yes, but it spills over under {s['moteur']}: {s['part_pct']}% of the model on the {'card' if config.startswith('1x') else 'cards'}, the rest on the "
                f"processor, {en_num(s['decode_jps'])} tokens per second"
                + (f"; it fits whole under {s['entier_sous']}" if s["entier_sous"] else ""))
    fr = {"ok": "oui", "ne_rentre_pas": "non, il n'entre pas", "trop_gros": "non, trop gros", None: "pas essayé"}
    en = {"ok": "yes", "ne_rentre_pas": "no, it does not fit", "trop_gros": "no, too big", None: "not tested"}
    table = fr if lang == "fr" else en
    return table.get(v, "essai raté" if lang == "fr" else "test failed")


def page(d, lang, added):
    b, r, f = d["banc"], d["reference"], d["flux"][lang]
    q = b.get("qualite") or {}
    n = fr_num if lang == "fr" else en_num
    hw = HARDWARE[b["config"]][2 if lang == "fr" else 3]
    total = sum(u for u, _ in d["vram_mio"])
    ratio = n(b["decode_jps"] / r["decode_jps"])
    think = f.get("reflexion_s")
    suffix = "" if lang == "fr" else "-en"
    lab_row = ""
    if LAB_CONFIG in d["verdict"]:
        label = "Les quatre cartes du labo (44 Go)" if lang == "fr" else "The lab's four cards (44 GB)"
        lab_row = f"\n| {label} | {verdict_words(d, LAB_CONFIG, lang)} |"
    settings = ""
    if d["capture"].get("sans_raisonnement_demande"):
        if lang == "fr":
            settings = ", raisonnement au minimum (ce modèle ne le coupe pas)" if think else ", sans raisonnement"
        else:
            settings = ", reasoning at its minimum (this model cannot turn it off)" if think else ", no reasoning"
    if lang == "fr":
        date = fr_date(d["date"])
        head = {
            "title": f"Essai : {d['modele']} sur {hw}",
            "description": f"{d['modele']} essayé par le banc du labo sur {hw} : la mémoire vidéo au pic, une vraie réponse rejouée à sa vitesse mesurée ({n(f['jps_serveur'])} jetons par seconde), les chiffres du banc et le verdict par jeu de cartes.",
            "caption": "Cinq scènes, toujours les mêmes d'un essai à l'autre : ce qu'on essaie, la mémoire vidéo, une réponse à la vitesse mesurée, les chiffres du banc, le verdict.",
            "disclaimer": f"⚠ Ceci n'est pas une capture de la console : c'est une mesure rejouée. La réponse du modèle est réelle, mot pour mot, et chaque morceau s'affiche à l'instant où il est arrivé pendant le banc du {date}. Les chiffres sont recopiés du fichier public des résultats. Les titres, les barres et les pauses entre les scènes sont ajoutés. La deuxième barre de la scène 3 n'est pas une réponse rejouée : elle avance à la cadence médiane que le banc a mesurée pour {d['reference_nom']}.",
        }
        body = f"""Cet essai est produit sans retouche à partir du [banc d'essai](/banc/) : le
banc a mesuré {d['modele']} dans la nuit du {date}, a gardé une de ses
réponses morceau par morceau, et un générateur unique
(`scripts/mkcast-essai.py`) en a fait cet enregistrement. Aucune phrase de
cette page n'est écrite par un modèle.

## Ce qui a été mesuré

| | |
|---|---|
| Modèle | {d['modele']}{', ' + d['quant'] if d['quant'] else ''} |{official_row(d['modele'], 'fr')}
| Moteur | {d['moteur']} {d['version']}, contexte de {d['contexte']} (le réglage du banc) |
| Matériel | {hw} |
| Mémoire vidéo au pic | {' + '.join(n(u) for u, _ in d['vram_mio'])}{' = ' + n(total) if len(d['vram_mio']) > 1 else ''} Mio |
| Question | « {f['question']} » |
| Réponse | {f['jetons']} morceaux à {n(f['jps_serveur'])} jetons par seconde{f", après {n(think)} s de raisonnement" if think else ''} |
| Réglages | température 0{settings} ; deux essais, le deuxième est montré |

## Les chiffres du banc

{n(b['decode_jps'])} jetons par seconde en écriture, {n(b['prefill_jps'])} en lecture,
{n(b['ttft_court_s'], 2)} s avant le premier jeton, {n(int(b['vram_pic_total_mio']))} Mio de mémoire au pic.
Aux trois suites de tests : {q.get('base', '?')} (base), {q.get('outils-ha', '?')} (outils) et
{q.get('quebecois', '?')} (québécois).

La cadence de comparaison, {n(r['decode_jps'])} jetons par seconde, est celle de
{d['reference_nom']}, le modèle qui répond dans le chat du site, au banc du
{fr_date(r['date'])}, sous {ENGINES[r['moteur']]} et sur trois cartes. {d['modele']} écrit à {ratio} fois cette
vitesse.

## Le verdict

| | |
|---|---|
| Une carte de 12 Go | {verdict_words(d, '1x3060', 'fr')} |
| Trois cartes de 12 Go | {verdict_words(d, '3x3060', 'fr')} |{lab_row}

## Ce que l'enregistrement ne dit pas

Une seule question ne juge pas un modèle : la qualité se lit dans les suites
de tests du banc, pas dans cette réponse. Les suites sont courtes et notées
brut ; d'une nuit à l'autre, la note d'un même modèle peut bouger d'un point.
"""
    else:
        date = en_date(d["date"])
        head = {
            "title": f"Test: {d['modele']} on {hw}",
            "description": f"{d['modele']} tested by the lab's bench on {hw}: peak video memory, a real answer replayed at its measured speed ({n(f['jps_serveur'])} tokens per second), the bench figures and the verdict for each set of cards.",
            "caption": "Five scenes, the same from one test to the next: what is tested, video memory, an answer at the measured speed, the bench figures, the verdict.",
            "disclaimer": f"⚠ This is not a capture of the console: it is a replayed measurement. The model's answer is real, word for word, and each piece appears at the instant it arrived during the bench run of {date}. The figures are copied from the public results file. The headings, the bars and the pauses between scenes are added. The second bar of scene 3 is not a replayed answer: it advances at the median pace the bench measured for {d['reference_nom']}.",
        }
        body = f"""This test is produced untouched from the [bench](/en/banc/): the bench
measured {d['modele']} on the night of {date}, kept one of its answers piece
by piece, and a single generator (`scripts/mkcast-essai.py`) turned it into
this recording. No sentence on this page is written by a model.

## What was measured

| | |
|---|---|
| Model | {d['modele']}{', ' + d['quant'] if d['quant'] else ''} |{official_row(d['modele'], 'en')}
| Engine | {d['moteur']} {d['version']}, {d['contexte']} context (the bench's setting) |
| Hardware | {hw} |
| Peak video memory | {' + '.join(n(u) for u, _ in d['vram_mio'])}{' = ' + n(total) if len(d['vram_mio']) > 1 else ''} MiB |
| Question | "{f['question']}" |
| Answer | {f['jetons']} pieces at {n(f['jps_serveur'])} tokens per second{f", after {n(think)} s of reasoning" if think else ''} |
| Settings | temperature 0{settings}; two runs, the second is shown |

## The bench figures

{n(b['decode_jps'])} tokens per second writing, {n(b['prefill_jps'])} reading,
{n(b['ttft_court_s'], 2)} s to the first token, {n(int(b['vram_pic_total_mio']))} MiB of memory at the peak.
On the three test suites: {q.get('base', '?')} (basics), {q.get('outils-ha', '?')} (tools) and
{q.get('quebecois', '?')} (Québécois French).

The comparison pace, {n(r['decode_jps'])} tokens per second, is that of
{d['reference_nom']}, the model behind the site's chat, on the bench run of
{en_date(r['date'])}, under {ENGINES[r['moteur']]} and on three cards. {d['modele']} writes at {ratio} times that
speed.

## The verdict

| | |
|---|---|
| One 12 GB card | {verdict_words(d, '1x3060', 'en')} |
| Three 12 GB cards | {verdict_words(d, '3x3060', 'en')} |{lab_row}

## What the recording does not say

One question does not judge a model: quality shows in the bench's test
suites, not in this answer. The suites are short and graded as is; from one
night to the next, the same model's score can move by a point.
"""
    front = "\n".join([
        "---",
        f"title: {json.dumps(head['title'], ensure_ascii=False)}",
        f"pubDate: {d['date']}",
        f"addedAt: {added}",
        f"description: {json.dumps(head['description'], ensure_ascii=False)}",
        f"cast: \"/casts/essai-{d['id']}{suffix}.cast\"",
        "poster: \"npt:0:12\"",
        f"caption: {json.dumps(head['caption'], ensure_ascii=False)}",
        "session: \"aucune\"",
        "type: \"mesure\"",
        f"disclaimer: {json.dumps(head['disclaimer'], ensure_ascii=False)}",
        "---",
        "",
    ])
    return front + "\n" + body


def added_at(id_):
    """When the test joined the site: the home page shows the last one added.
    The bench measures many models in one night and they come out one a day, so
    the date of the run cannot order them. A page written again keeps its own."""
    try:
        with open(os.path.join(ROOT, "src", "content", "casts", f"essai-{id_}.md"), encoding="utf-8") as f:
            known = re.search(r"^addedAt: (\S+)$", f.read().split("\n---\n", 1)[0], re.M)
    except FileNotFoundError:
        known = None
    return known[1] if known else datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def eligible(src, index):
    out = []
    for model in candidates(index):
        if model == REFERENCE["id"] or not NAME.match(model):
            continue
        if os.path.exists(os.path.join(HERE, "essais", f"{slug(model, None)}.json")):
            continue
        try:
            row, full, _ = pick(src, index, model, None)
        except (OSError, RuntimeError, ValueError) as e:
            # One unreadable result must not hide the other models.
            print(f"{model}: skipped, {e}", file=sys.stderr)
            continue
        if row is None:
            continue
        # A new test only from an answer asked without reasoning: the model
        # waits for its next night on the bench.
        if not asked_off(full["demo"]):
            print(f"{model}: waiting, its answer was not asked without reasoning", file=sys.stderr)
            continue
        out.append(model)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("model", nargs="?", help="model id, as the bench names it")
    ap.add_argument("--quant", help="quantization, when the bench names one (Q4_K_M)")
    ap.add_argument("--list", action="store_true", help="print the models that could get a test")
    ap.add_argument("--bucket", default=os.environ.get("BANC_BUCKET", ""))
    ap.add_argument("--dir", help="a local copy of the bucket, instead of S3")
    a = ap.parse_args()
    if not a.dir and not a.bucket:
        sys.exit("give --dir or --bucket (or set BANC_BUCKET)")
    src = Source(a.bucket, a.dir)
    index = read_index(src)
    if a.list:
        for model in eligible(src, index):
            print(model)
        return
    if not a.model:
        ap.error("a model id, or --list")
    sync_registry(src)
    d = build(src, index, a.model, a.quant)
    path = os.path.join(HERE, "essais", f"{d['id']}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{os.path.relpath(path, ROOT)}: {d['moteur']} {d['version']}, {d['banc']['config']}, "
          f"{d['banc']['decode_jps']} tok/s, verdict {d['verdict']}")
    subprocess.run([sys.executable, os.path.join(HERE, "mkcast-essai.py"), path], check=True, cwd=ROOT)
    added = added_at(d["id"])
    for lang, folder in (("fr", "casts"), ("en", "casts-en")):
        out = os.path.join(ROOT, "src", "content", folder, f"essai-{d['id']}.md")
        with open(out, "w", encoding="utf-8") as f:
            f.write(page(d, lang, added))
        print(os.path.relpath(out, ROOT))


if __name__ == "__main__":
    main()
