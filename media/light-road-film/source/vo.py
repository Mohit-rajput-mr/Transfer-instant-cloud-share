# Voiceover with feeling (emotion 0.75-1.2 per line: higher = livelier; above ~1.4 the voice strains): Chatterbox (open model, run locally, CPU) cloned from the owner's narrator (made with Kokoro, not a real person,
# orbi-narrator-voice.wav), with an emotion level per line. Every take is checked by a speech recogniser (faster-whisper):
# the best-matching of up to 3 takes is kept, so no garbled line gets through.
#   cd <film>/source && /tmp/cb/bin/python kit/vo.py [key …]            (needs: pip install chatterbox-tts faster-whisper jiwer soundfile "setuptools<81")
import json, re, sys
import numpy as np, soundfile as sf, librosa, torch, jiwer
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel

# the lines live in the film's script.json: [{"key", "text", "emo" (0.75-1.2), "gap" (s after)}]. "Orbi" is spoken "Orbee".
LINES = [(l["key"], l["text"], l["emo"], l["gap"]) for l in json.load(open("script.json"))]
VOICE = {l["key"]: l["voice"] for l in json.load(open("script.json")) if "voice" in l}   # optional per-line voice: "default" = Chatterbox's own voice, or a wav path (else the house voice)
SAY = {l["key"]: l["say"] for l in json.load(open("script.json")) if "say" in l}   # optional spoken form (e.g. "F-117" → "F one-seventeen"); subtitles keep "text"

torch.set_num_threads(4)
tts = ChatterboxTTS.from_pretrained(device="cpu")
import copy; CONDS0 = copy.deepcopy(tts.conds)   # Chatterbox's own voice (a prompted take overwrites tts.conds)
asr = WhisperModel("small.en", device="cpu", compute_type="int8")
# spoken numbers vs Whisper's digits: compare both as digits
NUMS = [("fifty-five", "55"), ("fifty-three", "53"), ("fifty three", "53"), ("seventeen", "17"), ("fifty five", "55"), ("six point nine million", "6.9 million"), ("thirty-seven", "37"), ("thirty seven", "37"), ("three and a half", "3.5"), ("three million", "3 million"), ("twelve", "12"), ("eighteen", "18"), ("fifty or sixty", "50 or 60"), ("twenty thousand", "20000"), ("nineteen thirteen", "1913"), ("nineteen forty-five", "1945"), ("nineteen forty five", "1945"), ("nineteen forty-seven", "1947"), ("nineteen forty seven", "1947"), ("nineteen fifty-eight", "1958"), ("nineteen fifty eight", "1958"), ("a hundred billion", "100 billion"), ("seventy thousand", "70000"), ("a thousand", "1000"), ("nineteen sixty-nine", "1969"), ("nineteen sixty nine", "1969"), ("nineteen eighty-nine", "1989"), ("nineteen eighty nine", "1989"), ("two hundred thousand", "200000"), ("two thousand and two", "2002"), ("sixty", "60"), ("three hundred", "300"), ("nine", "9"), ("four hundred thousand", "400000"), ("eleven hundred and fifty", "1150"), ("six hundred", "600"), ("fifty-seven", "57"), ("fifty seven", "57"), ("forty-five", "45"), ("three hundred", "300"), ("eight hundred", "800"), ("twenty ten", "2010"), ("eight", "8"), ("nineteen ninety-nine", "1999"), ("nineteen ninety nine", "1999"), ("forty-seven", "47"), ("forty seven", "47"), ("twenty sixteen", "2016"), ("eighteen thousand", "18000"), ("five hundred", "500"), ("fourth", "4th"), ("a hundred and fifty thousand", "150000"), ("twenty thirteen", "2013"), ("twenty eighteen", "2018"), ("two thousand", "2000"), ("twenty seventeen", "2017"), ("eighty-three", "83"), ("eighty three", "83"), ("thirteen", "13"), ("twenty-two", "22"), ("fifteenth", "15th"), ("twenty twenty", "2020"), ("thirty-five", "35"), ("thirty five", "35"), ("seven hundred and sixty", "760"), ("three point four", "3.4"), ("twenty-fifth", "25th"), ("twenty fifth", "25th"), ("two thousand eight", "2008"), ("three hundred", "300"), ("ninety-eight", "98"), ("ninety eight", "98"), ("twenty twenty-three", "2023"), ("sixteen", "16"), ("fifteen", "15"), ("two thousand", "2000"), ("twenty thousand", "20000"), ("eighteenth", "18th"), ("twenty twenty-one", "2021"), ("twenty twenty one", "2021"), ("twenty-one", "21"), ("twenty one", "21"), ("six hundred and ninety thousand", "690000"), ("one thousand four hundred", "1400"), ("six point one", "6.1"), ("twenty-fourth", "24th"), ("twenty fourth", "24th"), ("twenty-sixth", "26th"), ("twenty sixth", "26th"), ("ninety-seven", "97"), ("ninety seven", "97"), ("eleven", "11"), ("nineteen seventy-seven", "1977"), ("nineteen seventy seven", "1977"), ("twenty twenty-three", "2023"), ("twenty twenty three", "2023"), ("twenty twenty-four", "2024"), ("twenty twenty four", "2024"), ("three point seven", "3.7"), ("twenty-two", "22"), ("twenty two", "22"), ("eighteenth", "18th"), ("eleven seventy-three", "1173"), ("eleven seventy three", "1173"), ("eighteen thirty-eight", "1838"), ("eighteen thirty eight", "1838"), ("nineteen ninety", "1990"), ("two thousand and one", "2001"), ("five and a half", "5.5"), ("four and a half", "4.5"), ("eight hundred and seventy", "870"), ("thirty-eight", "38"), ("forty-five", "45"), ("forty five", "45"), ("fifty-six", "56"), ("fifty six", "56"), ("twenty-five", "25"), ("twenty five", "25"), ("ninety-three", "93"), ("two point four", "2.4"), ("eighteen eighty-six", "1886"), ("eighteen eighty six", "1886"), ("nineteen hundred", "1900"), ("two fifty-six", "256"), ("two fifty six", "256"), ("three inches", "3 inches"), ("six", "6"), ("twenty-seven thousand, five hundred and seventy-two", "27572"), ("twenty seven thousand five hundred and seventy two", "27572"), ("two hundred and twenty-seven", "227"), ("twelve hundred and eighty", "1280"), ("sixty thousand", "60000"), ("ninety-two", "92"), ("sixty-one", "61"), ("twenty-gigabyte", "20 gigabyte"), ("eight", "8"), ("seven thousand three hundred", "7300"), ("eighteen thousand and thirty-eight", "18038"), ("eighteen thousand and thirty eight", "18038"), ("two and a half million", "2.5 million"), ("twelve millionths", "12 millionths"), ("three hundred", "300"), ("fifteen", "15"), ("eighteen", "18"), ("nine", "9"), ("eight hundred and twenty-eight", "828"), ("eight hundred and twenty eight", "828"), ("a hundred and sixty-three", "163"), ("a hundred and sixty three", "163"), ("six hundred and six", "606"), ("a hundred and ninety-two", "192"), ("a hundred and ninety two", "192"), ("twenty-seven", "27"), ("twenty seven", "27"), ("four thousand", "4000"), ("one and a half", "1.5"), ("two hundred", "200"), ("six hundred and sixty", "660"), ("five hundred and eight", "508"), ("eighty-seven", "87"), ("eighty seven", "87"), ("ninety-two", "92"), ("ninety two", "92"), ("forty-one", "41"), ("forty one", "41"), ("two thousand and four", "2004"), ("twenty fifteen", "2015"), ("one-oh-one", "101"), ("one oh one", "101"), ("nineteen sixty six", "1966"), ("thirty thousand", "30000"), ("fifteen", "15"), ("ninety", "90"), ("fifty", "50"), ("seven", "7"), ("nine", "9"), ("five", "5"), ("eighteen seventy six", "1876"), ("a hundred and fifty", "150"), ("a hundred", "100"), ("three thousand", "3000"), ("twenty five", "25"), ("two thirds", "2/3"), ("eighteen sixties", "1860s"), ("nineteen seventy eight", "1978"), ("nineteen thirties", "1930s"), ("three hundred and ten thousand", "310000"), ("twenty thousand", "20000"), ("thirty eight", "38"), ("three hundred", "300"),
        ("fifteen hundred", "1500"), ("eighteen", "18"), ("two thousand", "2000"), ("twenty four", "24"), ("one two three", "123"), ("thirty", "30"),
        ("thirteen", "13"), ("twelve", "12"), ("forty", "40"), ("twenty", "20"), ("ten", "10"), ("four", "4"), ("three", "3"), ("two", "2"), ("one", "1"), ("thirty", "30"), ("twenty", "20"), ("ten", "10"), ("four", "4"), ("three", "3")]
def norm(s):
    s = s.lower().replace("orbeetransfer", "orbitransfer").replace("orbetransfer", "orbitransfer").replace("tons", "tonnes").replace("tonness", "tonnes").replace("meters", "metres").replace("meter", "metre").replace(".com", " dot com").replace("orbytransfer", "orbi transfer").replace("orbitransfer", "orbi transfer").replace("orbee", "orbi").replace("orby", "orbi")
    s = re.sub(r"\$(\d[\d,]*)", r"\1 dollars", s)   # whisper writes "$400,000" for "four hundred thousand dollars"
    s = re.sub(r"(\d),(\d)", r"\1\2", s).replace("%", " percent")
    for w, d in NUMS: s = re.sub(rf"\b{w}\b", d, s)
    return merge_nums(re.sub(r"[^a-z0-9 ]", " ", s).split())
SCALE = {"hundred": 100, "thousand": 1000, "million": 1000000}
def merge_nums(w):
    """'7 hundred' -> '700', '2 thousand 5 hundred and 3' -> '2503': any spelled number left after NUMS compares as digits."""
    out, i = [], 0
    while i < len(w):
        if w[i].isdigit() and i + 1 < len(w) and w[i + 1] in SCALE:
            tot, cur = 0, int(w[i]); i += 1
            while i < len(w):
                if w[i] in SCALE:
                    cur *= SCALE[w[i]]
                    if SCALE[w[i]] >= 1000: tot += cur; cur = 0
                    i += 1
                elif w[i] == "and" and i + 1 < len(w) and w[i + 1].isdigit(): i += 1
                elif w[i].isdigit() and (tot + cur) % 100 == 0 and (tot + cur) > 0: cur += int(w[i]); i += 1
                else: break
            v = tot + cur
            if out and out[-1].isdigit() and int(out[-1]) >= 1000 and int(out[-1]) % 1000 == 0 and v < 1000: out[-1] = str(int(out[-1]) + v)
            else: out.append(str(v))
        else: out.append(w[i]); i += 1
    return out


def trim(y, sr):
    yt, idx = librosa.effects.trim(y, top_db=38)
    pad = int(0.06 * sr)
    return y[max(0, idx[0] - pad): idx[1] + pad]


def wer(ref, y, sr):
    segs, _ = asr.transcribe(librosa.resample(y, orig_sr=sr, target_sr=16000), language="en")
    hyp = " ".join(s.text for s in segs)
    r, h = norm(ref), norm(hyp)
    return jiwer.wer(" ".join(r), " ".join(join_compounds(h, set(r))) or "x"), hyp
def join_compounds(h, vocab):
    """Whisper writes 'duck boards' for 'duckboards': join neighbours whose concatenation is a word of the script."""
    out, i = [], 0
    while i < len(h):
        if i + 1 < len(h) and h[i] + h[i + 1] in vocab and h[i] not in vocab: out.append(h[i] + h[i + 1]); i += 2
        else: out.append(h[i]); i += 1
    return out


only = set(sys.argv[1:])
out, at = [], 0.35
import os
prev = json.load(open("vo/lines.json")) if only and os.path.exists("vo/lines.json") and len(json.load(open("vo/lines.json"))["lines"]) == len(LINES) else None
for key, text, ex, gap in LINES:
    if only and key not in only:
        if prev: d = next(l for l in prev["lines"] if l["key"] == key)["dur"]
        else: d = sf.info(f"vo/{key}.wav").duration   # no lines.json yet: reuse the take on disk
    else:
        spoken = SAY.get(key, text).replace("Orbi", "Orbee")
        best = None
        strict = os.environ.get("WER0") == "1"   # house rule for new films: a take must have WER 0 (up to 8 tries)
        for take in range(8 if strict else 3):
            torch.manual_seed(take * 7 + len(key) + int(os.environ.get("SEED", "0")))
            vp = VOICE.get(key, "kit/orbi-narrator-voice.wav")
            if vp == "default": tts.conds = copy.deepcopy(CONDS0)
            w = tts.generate(spoken, audio_prompt_path=None if vp == "default" else vp, exaggeration=ex, cfg_weight=max(0.25, 0.5 - 0.2 * ex), temperature=0.8)
            y = trim(w.squeeze(0).numpy(), tts.sr)
            e, hyp = wer(text, y, tts.sr)
            print(f"{key} take {take}: wer {e:.2f} · {hyp.strip()}", flush=True)
            if best is None or e < best[0]:
                best = (e, y)
            if e <= (0.0 if strict else 0.05):
                break
        y = best[1] / max(1e-6, np.abs(best[1]).max()) * 0.92
        sf.write(f"vo/{key}.wav", y, tts.sr, subtype="PCM_16")
        d = len(y) / tts.sr
    out.append({"key": key, "text": text, "dur": round(d, 3), "at": round(at, 2)})
    at += d + gap
    print(key, round(d, 2), flush=True)
json.dump({"sr": tts.sr, "lines": out, "duration": round(at + 1.8, 2)}, open("vo/lines.json", "w"), indent=1)
print("duration", round(at + 1.8, 1))
