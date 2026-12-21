"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { photoSrc } from "@/lib/richText";

export type ViewerPhoto = { src: string; caption?: string };

// An article's photos full screen (design "B"): the photo in the middle over a blurred,
// darkened copy of itself, the caption in a frosted pill. Swipe sideways or use the
// arrows for the next photo, pinch or double-tap to zoom (then drag to look around),
// swipe down or × / Escape to close.
export default function PhotoViewer({ photos, start, onClose }: { photos: ViewerPhoto[]; start: number; onClose: () => void }) {
  const n = photos.length;
  const [i, setI] = useState(start);
  const pic = useRef<HTMLImageElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const view = useRef({ z: 1, x: 0, y: 0 });
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const apply = (instant = false) => {
    const el = pic.current;
    if (!el) return;
    const { z, x, y } = view.current;
    el.classList.toggle("pv-drag", instant);
    el.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
  };
  const go = (k: number) => {
    view.current = { z: 1, x: 0, y: 0 };
    apply();
    setI(((k % n) + n) % n);
  };

  // Page behind stays still; the close button gets focus; Escape and arrows work.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Focus moves into the viewer, without a ring when it was opened by a tap.
    closeBtn.current?.focus({ focusVisible: false } as FocusOptions);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      // Right to left: the left arrow moves forward.
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        view.current = { z: 1, x: 0, y: 0 };
        setI((v) => (v + (e.key === "ArrowLeft" ? 1 : -1) + n) % n);
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [n]);

  // Touch: swipe, swipe down to close, pinch and double-tap to zoom.
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const lastTap = useRef(0);
  const dist = () => {
    const [a, b] = [...pts.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      pinch.current = { d: dist(), z: view.current.z };
      gesture.current = null;
      return;
    }
    const now = Date.now();
    if (now - lastTap.current < 300) {
      view.current = view.current.z > 1 ? { z: 1, x: 0, y: 0 } : { z: 2.5, x: 0, y: 0 };
      apply();
      gesture.current = null;
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    gesture.current = { x: e.clientX, y: e.clientY, ox: view.current.x, oy: view.current.y };
  }
  function move(e: React.PointerEvent) {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pts.current.size === 2) {
      view.current.z = Math.min(4, Math.max(1, (pinch.current.z * dist()) / pinch.current.d));
      apply(true);
      return;
    }
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    view.current.x = view.current.z > 1 ? g.ox + dx : dx;
    view.current.y = view.current.z > 1 ? g.oy + dy : Math.max(0, dy);
    apply(true);
  }
  function up(e: React.PointerEvent) {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
    const g = gesture.current;
    gesture.current = null;
    if (!g || pts.current.size) {
      apply();
      return;
    }
    if (view.current.z > 1) {
      if (view.current.z < 1.05) view.current = { z: 1, x: 0, y: 0 };
      apply();
      return;
    }
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (dy > 110 && Math.abs(dy) > Math.abs(dx)) return onClose();
    // Right to left: a swipe to the right moves forward.
    if (Math.abs(dx) > 70 && n > 1) return go(dx > 0 ? i + 1 : i - 1);
    view.current = { z: 1, x: 0, y: 0 };
    apply();
  }

  const photo = photos[i];
  return createPortal(
    <div className="pv" role="dialog" aria-modal="true" aria-label="ފޮޓޯ" dir="rtl">
      <div className="pv-bg" style={{ backgroundImage: `url("${photoSrc(photo.src, 200)}")` }} aria-hidden="true" />
      <button ref={closeBtn} className="pv-btn pv-x" type="button" aria-label="ބަންދުކުރޭ" onClick={onClose}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      {n > 1 && (
        <>
          <span className="pv-count num" aria-live="polite">
            {i + 1} / {n}
          </span>
          <button className="pv-btn pv-prev" type="button" aria-label="ކުރީގެ ފޮޓޯ" onClick={() => go(i - 1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
          <button className="pv-btn pv-next" type="button" aria-label="ދެން އޮތް ފޮޓޯ" onClick={() => go(i + 1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 6-6 6 6 6" />
            </svg>
          </button>
        </>
      )}
      <div className="pv-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the dashboard's image service sizes it */}
        <img ref={pic} key={photo.src} className="pv-pic" src={photoSrc(photo.src, 1600)} alt={photo.caption ?? ""} draggable={false} />
      </div>
      {photo.caption && <p className="pv-cap">{photo.caption}</p>}
    </div>,
    document.body,
  );
}
