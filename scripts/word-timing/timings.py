"""Word timings for articles read aloud, so the website can light up each word as it's
spoken (ArticleListen.tsx, lib/readAlong.ts).

  python scripts/word-timing/timings.py public/word-timing

For every published article with audio, writes <slug>.json:
  {"key", "title", "words": [[word, start, end], ...]}   (times in seconds)
"words" are the article's words in reading order, split on spaces exactly as the page
shows them; "title" says whether the recording starts with the headline.

Timings already on the live site are reused when the recording and text are unchanged
("key"), so only new or edited recordings are worked out. That uses Meta's MMS
forced-alignment model through torchaudio (it handles Dhivehi: the words are first
written in Latin letters with uroman); those tools are installed only when needed.
Run by the "Publish Hulhangu" workflow before the site is built. If anything fails,
that article simply has no highlighting.
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request

PROJECT, DATASET = "b2549qo6", "production"
SITE = os.environ.get("SITE_URL", "https://hulhangu.com")
SR = 16000
CHUNK, CONTEXT = 20.0, 2.0  # seconds: the model hears long recordings in pieces
TOOLS = [
    ["torch==2.5.1", "torchaudio==2.5.1", "--index-url", "https://download.pytorch.org/whl/cpu"],
    ["uroman==1.3.1.1", "imageio-ffmpeg==0.6.0", "numpy"],
]


def query(groq):
    url = f"https://{PROJECT}.apicdn.sanity.io/v2025-02-19/data/query/{DATASET}?perspective=published&query=" + urllib.parse.quote(groq)
    with urllib.request.urlopen(url, timeout=30) as r:
        return json.load(r)["result"]


def text_lines(body):
    """The article's lines of text as the website shows them (src/lib/richText.ts),
    without the editor's markup. Photos, videos, posts, tables and charts are left out:
    they aren't read aloud."""
    out = []
    for line in (body or "").split("\n"):
        line = line.strip()
        if not line or line == "---" or re.match(r"^(!\[.*\]\(\S+\)|@\[(video|post|table|chart)\].*)$", line):
            continue
        if line.startswith("\\"):
            line = line[1:]
        else:
            line = re.sub(r"^(## |>\s?|::\s?|(-|\d+\.)\s+)", "", line)
        line = re.sub(r"\*\*(.+?)\*\*", r"\1", line)
        line = re.sub(r"\[([^\]]+)\]\(https?://[^\s)]+\)", r"\1", line)
        if line.strip():
            out.append(line)
    return out


def existing(slug, key):
    """The timings already on the live site, if they're for this recording and text."""
    url = f"{SITE}/word-timing/{urllib.parse.quote(slug)}.json"
    # A browser-like name: Cloudflare turns away requests that look like bare scripts.
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; HulhanguPublish/1.0)", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            data = json.load(r)
    except Exception as e:
        print(f"{slug}: no timings on the site yet ({e})")
        return None
    if data.get("key") != key:
        print(f"{slug}: recording or text changed since the timings were made")
        return None
    return data


# ---------- Working out new timings (heavy tools, loaded only when needed) ----------

def install_tools():
    for args in TOOLS:
        subprocess.run([sys.executable, "-m", "pip", "install", "--quiet", *args], check=True)


class Aligner:
    def __init__(self):
        import torch
        import uroman
        from torchaudio.pipelines import MMS_FA

        self.torch, self.bundle = torch, MMS_FA
        self.model = MMS_FA.get_model(with_star=True)
        self.roman = uroman.Uroman()
        self.vocab = MMS_FA.get_dict(star="*")

    def load(self, url):
        import imageio_ffmpeg
        import numpy as np

        with tempfile.TemporaryDirectory() as d:
            src = f"{d}/in"
            urllib.request.urlretrieve(url, src)
            raw = subprocess.run(
                [imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
                check=True,
                capture_output=True,
            ).stdout
        samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        return self.torch.from_numpy(samples).unsqueeze(0)

    def emissions(self, wave):
        total, step, ctx = wave.size(1), int(CHUNK * SR), int(CONTEXT * SR)
        parts = []
        with self.torch.inference_mode():
            for start in range(0, total, step):
                end = min(start + step, total)
                a, b = max(0, start - ctx), min(total, end + ctx)
                em, _ = self.model(wave[:, a:b])
                fps = em.size(1) / (b - a)
                keep_a = round((start - a) * fps)
                parts.append(em[:, keep_a : keep_a + round((end - start) * fps)])
        return self.torch.cat(parts, dim=1)

    def tokens(self, words):
        out = []
        for w in words:
            r = "".join(c for c in self.roman.romanize_string(w).lower() if c in self.vocab and c not in "-*")
            out.append(r or "*")  # numbers and symbols: match whatever is said there
        return out

    def align(self, em, words):
        spans = self.bundle.get_aligner()(em[0], self.bundle.get_tokenizer()(self.tokens(words)))
        scores = [t.score for s in spans for t in s]
        return spans, sum(scores) / max(1, len(scores))

    def timings(self, url, title, body):
        wave = self.load(url)
        em = self.emissions(wave)
        sec = wave.size(1) / em.size(1) / SR
        # Some readers start with the headline, some don't: try both, keep the better match.
        with_title, score_t = self.align(em, title + body)
        body_only, score_b = self.align(em, body)
        read_title = score_t >= score_b
        words, spans = (title + body, with_title) if read_title else (body, body_only)
        timed = [[w, round(s[0].start * sec, 2), round(s[-1].end * sec, 2)] for w, s in zip(words, spans)]
        return read_title, timed


def main(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    arts = query('*[_type in ["article", "report"] && defined(audio.asset) && publishedAt <= now()]{"slug": slug.current, title, body, "audio": audio.asset->url}')
    todo = []
    for a in arts:
        if not a.get("slug") or not a.get("audio"):
            continue
        title = (a.get("title") or "").split()
        body = [w for line in text_lines(a.get("body")) for w in line.split()]
        key = hashlib.sha1(f"{a['audio']}\n{' '.join(title)}\n{' '.join(body)}".encode()).hexdigest()
        data = existing(a["slug"], key)
        if data:
            write(out_dir, a["slug"], data)
        else:
            todo.append((a, title, body, key))
    print(f"{len(arts)} articles with audio; {len(arts) - len(todo)} timings reused, {len(todo)} to work out")
    if not todo:
        return
    install_tools()
    aligner = Aligner()
    for a, title, body, key in todo:
        try:
            read_title, timed = aligner.timings(a["audio"], title, body)
            write(out_dir, a["slug"], {"key": key, "title": read_title, "words": timed})
            print(f"{a['slug']}: {len(timed)} words, headline read: {read_title}")
        except Exception as e:  # one bad recording mustn't stop the others
            print(f"::warning::{a['slug']}: no word timings ({e})")


def write(out_dir, slug, data):
    with open(os.path.join(out_dir, f"{slug}.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "public/word-timing")
