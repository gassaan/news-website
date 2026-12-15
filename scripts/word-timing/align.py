"""Word timings for an article's read-aloud audio.

Finds when each word of the article is spoken in its recording, so the website can
highlight the word being read. Uses Meta's MMS forced-alignment model (works for
Dhivehi: the text is first written in Latin letters with uroman) through torchaudio.

  python scripts/word-timing/align.py <slug> <out.json>

Reads the published article (title + text) and its audio from Sanity's public API.
Writes {"slug", "audio", "duration", "title", "words": [[word, start, end], ...]} with
times in seconds and words in reading order as they appear in the text (split on
spaces). "title" says whether the recording starts with the headline.
"""

import json
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request

import imageio_ffmpeg
import numpy as np
import torch
import uroman as ur
from torchaudio.pipelines import MMS_FA as bundle

PROJECT, DATASET = "b2549qo6", "production"
SR = bundle.sample_rate  # 16 kHz
CHUNK, CONTEXT = 20.0, 2.0  # seconds: the model hears long audio in pieces


def fetch_article(slug):
    q = f'*[_type in ["article","report"] && slug.current == "{slug}" && !(_id in path("drafts.**"))][0]{{title, body, "audio": audio.asset->url}}'
    url = f"https://{PROJECT}.apicdn.sanity.io/v2024-01-01/data/query/{DATASET}?query=" + urllib.parse.quote(q)
    with urllib.request.urlopen(url) as r:
        return json.load(r)["result"]


def text_lines(body):
    """The article's lines of text as the website shows them (src/lib/richText.ts),
    without the editor's markup. Photos, videos, posts, tables and charts are left out:
    they aren't read aloud."""
    out = []
    for line in body.split("\n"):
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


def load_audio(url):
    """The recording as 16 kHz mono samples (decoded with the ffmpeg that comes with
    imageio-ffmpeg, so nothing else needs installing)."""
    with tempfile.TemporaryDirectory() as d:
        src = f"{d}/in"
        urllib.request.urlretrieve(url, src)
        raw = subprocess.run(
            [imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
            check=True,
            capture_output=True,
        ).stdout
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return torch.from_numpy(samples).unsqueeze(0)


def emissions(model, wave):
    """The model's per-frame letter guesses for the whole recording, in pieces with overlap."""
    total = wave.size(1)
    step, ctx = int(CHUNK * SR), int(CONTEXT * SR)
    parts = []
    with torch.inference_mode():
        for start in range(0, total, step):
            end = min(start + step, total)
            a, b = max(0, start - ctx), min(total, end + ctx)
            em, _ = model(wave[:, a:b])
            fps = em.size(1) / (b - a)  # frames per sample
            keep_a = round((start - a) * fps)
            keep_b = keep_a + round((end - start) * fps)
            parts.append(em[:, keep_a:keep_b])
    return torch.cat(parts, dim=1)


def romanize(words):
    roman = ur.Uroman()
    vocab = bundle.get_dict(star="*")
    tokens = []
    for w in words:
        r = roman.romanize_string(w).lower()
        r = "".join(c for c in r if c in vocab and c not in "-*")
        tokens.append(r or "*")  # numbers and symbols: match whatever is said there
    return tokens


def align(em, words):
    """Each word's [start, end] frames, and how sure the model is overall (0-1)."""
    spans = bundle.get_aligner()(em[0], bundle.get_tokenizer()(romanize(words)))
    scores = [t.score for s in spans for t in s]
    return spans, sum(scores) / max(1, len(scores))


def main(slug, out_path):
    art = fetch_article(slug)
    if not art or not art.get("audio"):
        sys.exit(f"{slug}: no published article with audio")
    title = art["title"].split()
    body = [w for line in text_lines(art.get("body") or "") for w in line.split()]

    model = bundle.get_model(with_star=True)
    wave = load_audio(art["audio"])
    em = emissions(model, wave)
    sec = wave.size(1) / em.size(1) / SR

    # Some readers start with the headline, some don't: try both, keep the better match.
    with_title, score_t = align(em, title + body)
    body_only, score_b = align(em, body)
    read_title = score_t >= score_b
    words, spans = (title + body, with_title) if read_title else (body, body_only)
    timed = [[w, round(s[0].start * sec, 2), round(s[-1].end * sec, 2)] for w, s in zip(words, spans)]

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(
            {"slug": slug, "audio": art["audio"], "duration": round(wave.size(1) / SR, 2), "title": read_title, "words": timed},
            f,
            ensure_ascii=False,
        )
    print(f"{slug}: {len(timed)} words over {wave.size(1) / SR:.1f}s; headline read: {read_title} (match {score_t:.3f} with, {score_b:.3f} without)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
