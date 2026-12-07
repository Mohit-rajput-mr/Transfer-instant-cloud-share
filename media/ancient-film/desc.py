# Writes YOUTUBE_DESCRIPTION.md with chapter times from source/vo/lines.json (or est.json).
import json, os
src = "source/vo/lines.json" if os.path.exists("source/vo/lines.json") else "source/vo/est.json"
L = {l["key"]: l["at"] for l in json.load(open(src))["lines"]}
ch = [("a1", "Before jobs existed"), ("b1", "Clue #1: the bones"), ("c1", "A normal morning"), ("d1", "Hunting day"),
      ("e1", "The 17-hour week"), ("f1", "The afternoon: art and music"), ("g2", "The safety net"), ("h1", "The firelight"),
      ("i1", "Two sleeps"), ("j2", "The trap: farming"), ("k1", "The deal nobody signed"), ("l1", "You vs. them")]
fmt = lambda s: f"{int(s // 60)}:{int(s % 60):02d}"
chap = "\n".join(f"{fmt(0 if i == 0 else L[k])} {n}" for i, (k, n) in enumerate(ch))
open("YOUTUBE_DESCRIPTION.md", "w").write(f"""# YouTube — Before Jobs Existed

## Title (pick one, all < 100 chars)
1. What Did Humans Actually Do All Day Before Jobs Existed?
2. Hunter-Gatherers Worked 17 Hours a Week. So What Did They Do All Day?
3. Before Jobs Existed: A Normal Day 50,000 Years Ago

## Description
Before alarms, bosses and calendars, what did a normal human do all day? Old skeletons, a 1960s stopwatch study in the Kalahari and 75,000-year-old beads tell a story the textbooks got backwards — and it ends with the alarm clock on your nightstand.

Chapters
{chap}

Sources (pinned comment too)
- Richard B. Lee, "What hunters do for a living" (Man the Hunter, 1968) — !Kung San work time, Kalahari 1963–64
- Marshall Sahlins, "Stone Age Economics" (1972) — the "original affluent society"
- Mark Nathan Cohen & George Armelagos, "Paleopathology at the Origins of Agriculture" (1984); J. Lawrence Angel, stature in ancient Greece & Turkey
- Hawkes, O'Connell & Blurton Jones (Hadza); Hill & Hurtado (Aché); Bird & Bird (Martu) — foraging time
- Henshilwood et al. (2004) — Blombos Cave shell beads, ~75,000 years
- Conard, Malina & Münzel (2009) — Hohle Fels bone flute, ~40,000 years
- Polly Wiessner (2014), PNAS — "Embers of society: Firelight talk among the Ju/'hoansi Bushmen"
- A. Roger Ekirch, "At Day's Close" (2005); Thomas Wehr (1992) — two-part sleep
- Bramble & Lieberman (2004), Nature — endurance running and persistence hunting

Numbers are averages from studies of modern and recent foraging groups; real life varied a lot by place and season.
Animation, voice, music and sound are our own.

Want more videos like this? Subscribe, and share it with a friend.

#history #humanhistory #hunterGatherers #explained #animation
""")
print(chap)
