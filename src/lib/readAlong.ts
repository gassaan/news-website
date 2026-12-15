// Read along: while an article's recording plays, each word lights up as it's spoken
// (purple, grown 7% with a soft settle: "Pop B"), and words already read turn a little
// brighter. Tapping a word jumps the recording there. The word timings come from
// /word-timing/<slug>.json, made when the site is published (scripts/word-timing).
//
// The page's words are wrapped in spans only once the reader presses play, and only
// if they match the timings word for word (an article edited after its timings were
// made is left alone until the next publish makes new ones).

export type Timing = { title: boolean; words: [string, number, number][] };

// Text that isn't read aloud: photos and their captions, videos, posts, tables and
// charts, and the advert column beside the text.
const SKIP = "figure, .in-ad, .rt-video, .rt-post, .rt-data, button, svg";
const BLOCKS = "p, h1, h2, li";

type Piece = { node: Text; start: number; end: number };

// The words of these blocks, in reading order, as runs of text pieces (one word can be
// split across pieces, e.g. part of it in bold).
function words(blocks: Element[]): Piece[][] {
  const out: Piece[][] = [];
  for (const block of blocks) {
    let joined = false;
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
      const text = n.data;
      const re = /\S+/g;
      let m: RegExpExecArray | null;
      let last = 0;
      while ((m = re.exec(text))) {
        const piece = { node: n, start: m.index, end: m.index + m[0].length };
        // Continues the previous word when nothing but markup separates them.
        if (joined && m.index === 0 && out.length) out[out.length - 1].push(piece);
        else out.push([piece]);
        last = piece.end;
        joined = true;
      }
      joined = joined && last === text.length && text.length > 0;
    }
  }
  return out;
}

const textOf = (w: Piece[]) => w.map((p) => p.node.data.slice(p.start, p.end)).join("");

function leafBlocks(root: Element): Element[] {
  return [...root.querySelectorAll(BLOCKS)].filter((b) => !b.closest(SKIP) && !b.querySelector(BLOCKS));
}

// Wraps each word's pieces in spans; returns one list of spans per word.
function wrap(list: Piece[][]): HTMLElement[][] {
  const byNode = new Map<Text, { piece: Piece; word: number }[]>();
  list.forEach((w, i) => w.forEach((piece) => byNode.set(piece.node, [...(byNode.get(piece.node) ?? []), { piece, word: i }])));
  const spans: HTMLElement[][] = list.map(() => []);
  for (const [node, pieces] of byNode) {
    const frag = document.createDocumentFragment();
    let at = 0;
    for (const { piece, word } of pieces) {
      if (piece.start > at) frag.append(node.data.slice(at, piece.start));
      const s = document.createElement("span");
      s.className = "rw";
      s.dataset.w = String(word);
      s.textContent = node.data.slice(piece.start, piece.end);
      frag.append(s);
      spans[word].push(s);
      at = piece.end;
    }
    if (at < node.data.length) frag.append(node.data.slice(at));
    node.replaceWith(frag);
  }
  return spans;
}

export function startReadAlong(audio: HTMLAudioElement, timing: Timing, body: Element, headline: Element | null) {
  const blocks = [...(timing.title && headline ? [headline] : []), ...leafBlocks(body)];
  const list = words(blocks);
  const T = timing.words;
  if (list.length !== T.length || list.some((w, i) => textOf(w) !== T[i][0])) return null;

  const spans = wrap(list);
  let on = -1;
  let frame = 0;
  const header = () => document.querySelector("header.site")?.getBoundingClientRect().bottom ?? 0;
  const inView = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.top >= header() && r.bottom <= innerHeight;
  };
  const find = (t: number) => {
    let lo = 0, hi = T.length - 1, at = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (T[mid][1] <= t) {
        at = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return at;
  };
  const mark = (i: number, cls: string, yes: boolean) => spans[i]?.forEach((s) => s.classList.toggle(cls, yes));
  const show = (i: number) => {
    if (i === on) return;
    const wasVisible = on >= 0 && spans[on][0] && inView(spans[on][0]);
    // Words between the old and new place change between read and not read.
    for (let k = Math.min(on, i); k < Math.max(on, i); k++) if (k >= 0) mark(k, "past", k < i);
    mark(on, "on", false);
    mark(i, "on", true);
    on = i;
    // Keep following the reading if the reader was following it.
    const el = spans[i]?.[0];
    if (el && wasVisible && !inView(el)) {
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }
  };
  const tick = () => {
    show(audio.ended ? -1 : find(audio.currentTime));
    if (!audio.paused) frame = requestAnimationFrame(tick);
  };
  const onPlay = () => {
    cancelAnimationFrame(frame);
    tick();
  };
  const onJump = (e: Event) => {
    const w = (e.target as Element).closest?.(".rw") as HTMLElement | null;
    if (!w || w.closest("a")) return;
    audio.currentTime = T[Number(w.dataset.w)][1] + 0.01;
    if (audio.paused) audio.play().catch(() => {});
    tick();
  };
  audio.addEventListener("play", onPlay);
  audio.addEventListener("seeked", tick);
  audio.addEventListener("pause", tick);
  audio.addEventListener("ended", tick);
  for (const b of blocks) b.addEventListener("click", onJump);
  tick();
  return () => {
    cancelAnimationFrame(frame);
    audio.removeEventListener("play", onPlay);
    audio.removeEventListener("seeked", tick);
    audio.removeEventListener("pause", tick);
    audio.removeEventListener("ended", tick);
    for (const b of blocks) b.removeEventListener("click", onJump);
  };
}
