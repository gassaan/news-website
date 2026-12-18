"use client";

import { useEffect, useRef, useState } from "react";
import ArticleImage from "./ArticleImage";
import Lightbox from "./Lightbox";
import { GRAPHIC_RATIO, Graphic } from "@/lib/articles";
import { fillStepDots } from "@/lib/stepDots";

const AUTO_MS = 5000;
// After a touch, the next one comes this long after the finger lifts.
const RESUME_MS = 5000;
const FLY_MS = 1000;
// How far a card must be dragged before it counts as a swipe.
const SWIPE_PX = 60;

// How many graphics sit side by side on computers (globals.css, "gfx-row").
const ROW = 3;

// Phones: the graphics sit in a small pile; the top one slides away to show the next.
// Computers: three side by side, sliding along by one (the pile is hidden by CSS).
export default function GraphicsSwipe({ graphics }: { graphics: Graphic[] }) {
  const n = graphics.length;
  const boxRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  // Computers: how far the row has slid along. It runs on past the last graphic into
  // copies of the first ones, then jumps back without animating, so it never rewinds.
  const [pos, setPos] = useState(0);
  const posRef = useRef(0);
  // The step dots: the current graphic's dot fills over the time until the next one.
  const dotsRef = useRef<HTMLDivElement>(null);
  const [snap, setSnap] = useState(false);
  const hoverRef = useRef(false);
  const loops = n > ROW;
  const [leaving, setLeaving] = useState<{ index: number; dir: 1 | -1 } | null>(
    null,
  );
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  // Restarts the countdown to the next graphic; set up by the autoplay effect.
  const restartRef = useRef<(ms: number) => void>(() => {});
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const openRef = useRef(false);
  const triggerRef = useRef<HTMLElement | null>(null);

  function show(i: number) {
    activeRef.current = (i + n) % n;
    setActive(activeRef.current);
    posRef.current = activeRef.current;
    setPos(posRef.current);
  }

  // The top card flies off (right by default) and the next one rises.
  function next(dir: 1 | -1 = 1) {
    const from = activeRef.current;
    setLeaving({ index: from, dir });
    activeRef.current = (from + 1) % n;
    setActive(activeRef.current);
    posRef.current += 1;
    setPos(posRef.current);
    setTimeout(() => setLeaving((l) => (l?.index === from ? null : l)), FLY_MS);
  }

  // Computers: once the row has slid onto the copies, jump back to the real ones.
  function onRowSlid(e: React.TransitionEvent) {
    if (e.target !== e.currentTarget || posRef.current < n) return;
    posRef.current -= n;
    setSnap(true);
    setPos(posRef.current);
    requestAnimationFrame(() => requestAnimationFrame(() => setSnap(false)));
  }

  // Moves on every few seconds, only while on screen and nobody is touching it.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || n < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0.5 },
    );
    observer.observe(box);
    let timer: ReturnType<typeof setTimeout> | undefined;
    function restart(ms: number, fill = true) {
      clearTimeout(timer);
      fillStepDots(dotsRef.current, ms, fill);
      timer = setTimeout(() => {
        const wide = window.matchMedia("(min-width: 981px)").matches;
        const go = visible && !openRef.current && !document.hidden && !(wide && (hoverRef.current || !loops));
        if (go) next(1);
        restart(AUTO_MS, go);
      }, ms);
    }
    restartRef.current = restart;
    restart(AUTO_MS);
    return () => {
      clearTimeout(timer);
      restartRef.current = () => {};
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, loops]);

  function onPointerDown(e: React.PointerEvent) {
    restartRef.current(RESUME_MS);
    // A new touch starts fresh: the click after a drag may land outside the card.
    suppressClick.current = false;
    dragRef.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      // Up/down movement is a page scroll, not a swipe.
      if (
        Math.abs(e.clientY - d.y) > Math.abs(dx) &&
        Math.abs(e.clientY - d.y) > 8
      ) {
        dragRef.current = null;
        return;
      }
      if (Math.abs(dx) < 8) return;
      d.moved = true;
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    setDragX(dx);
  }
  function onPointerUp() {
    restartRef.current(RESUME_MS);
    const d = dragRef.current;
    dragRef.current = null;
    if (!d?.moved) return;
    suppressClick.current = true;
    setDragging(false);
    // Swipe right: next one. Swipe left: back to the one before.
    if (dragX > SWIPE_PX) next(1);
    else if (dragX < -SWIPE_PX) show(activeRef.current - 1);
    setDragX(0);
  }

  function open(i: number, trigger: HTMLElement) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    triggerRef.current = trigger;
    openRef.current = true;
    setOpenIndex(i);
  }

  function cardStyle(i: number): React.CSSProperties {
    if (leaving?.index === i) {
      return {
        zIndex: 200,
        opacity: 0,
        transform: `translateX(${leaving.dir * 115}%) rotate(${leaving.dir * 10}deg)`,
      };
    }
    const k = (i - active + n) % n;
    if (k === 0) {
      return {
        zIndex: 100,
        transform: `translateX(${dragX}px) rotate(${dragX / 25}deg)`,
        transition: dragging ? "none" : undefined,
      };
    }
    if (k < 3) {
      return {
        zIndex: 100 - k,
        opacity: 1 - k * 0.25,
        transform: `translateX(${-k * 16}px) translateY(${k * 10}px) scale(${1 - k * 0.06}) rotate(${-k * 3}deg)`,
      };
    }
    return {
      zIndex: 0,
      opacity: 0,
      transform: "translateX(-40px) scale(0.8)",
      pointerEvents: "none",
    };
  }

  // Computers: the row, plus copies of the first few so it can keep sliding along.
  const row = loops ? [...graphics, ...graphics.slice(0, ROW)] : graphics;

  return (
    <div ref={boxRef}>
      <div
        className="wrap gfx-row"
        onMouseEnter={() => (hoverRef.current = true)}
        onMouseLeave={() => (hoverRef.current = false)}
      >
        <div
          className={`gfx-track${snap ? " snap" : ""}${loops ? "" : " few"}`}
          style={{ "--pos": loops ? pos : 0 } as React.CSSProperties}
          onTransitionEnd={onRowSlid}
        >
          {row.map((graphic, j) => {
            const i = j % n;
            const shown = !loops || (j >= pos && j < pos + ROW);
            return (
              <button
                type="button"
                className="gfx-card"
                key={`${graphic.slug}-${j}`}
                aria-label={graphic.title}
                aria-hidden={!shown}
                tabIndex={shown ? 0 : -1}
                onClick={(e) => open(i, e.currentTarget)}
              >
                <ArticleImage slug={graphic.slug} alt="" className="gfx" sizes="400px" />
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="gfx-stack"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {graphics.map((graphic, i) => {
          const top = i === active;
          return (
            <button
              type="button"
              className="gfx-card"
              key={graphic.slug}
              style={cardStyle(i)}
              aria-label={graphic.title}
              aria-hidden={!top}
              tabIndex={top ? 0 : -1}
              onClick={(e) => open(i, e.currentTarget)}
            >
              <ArticleImage slug={graphic.slug} alt="" className="gfx" />
            </button>
          );
        })}
      </div>

      {n > 1 && (
        <div className={`wrap dots step${loops ? "" : " gfx-few-dots"}`} ref={dotsRef}>
          {graphics.map((graphic, i) => (
            <button
              key={graphic.slug}
              type="button"
              className={i < active ? "done" : undefined}
              aria-label={`${i + 1} / ${n}`}
              aria-current={i === active}
              onClick={() => {
                restartRef.current(RESUME_MS);
                show(i);
              }}
            />
          ))}
        </div>
      )}

      {openIndex !== null && (
        <Lightbox
          photos={graphics.map((g) => g.slug)}
          title="ގުރެފިކްސް"
          titles={graphics.map((g) => g.title)}
          startIndex={openIndex}
          ratio={GRAPHIC_RATIO}
          saveable
          onClose={() => {
            openRef.current = false;
            setOpenIndex(null);
            triggerRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
