"use client";

import { useEffect, useState } from "react";
import PhotoViewer, { type ViewerPhoto } from "./PhotoViewer";

// Article pages: tapping the main photo or a photo in the text opens it full screen
// (PhotoViewer), with all the article's photos to swipe through. A distressing photo
// still under its cover isn't opened until the reader chooses to see it.
export default function ArticlePhotos() {
  const [open, setOpen] = useState<{ photos: ViewerPhoto[]; start: number } | null>(null);
  useEffect(() => {
    const lead = () => document.querySelector<HTMLImageElement>(".lead-hero img");
    const inText = () => [...document.querySelectorAll<HTMLImageElement>("#artBody .rt-fig img")];
    const all = () => {
      const list: { img: HTMLImageElement; caption?: string }[] = [];
      const l = lead();
      if (l && !document.querySelector(".lead-hero .ph-veil")) {
        const credit = document.querySelector(".lead-hero .credit > span:last-child")?.textContent?.trim();
        list.push({ img: l, caption: credit ? `ފޮޓޯ: ${credit}` : undefined });
      }
      for (const img of inText()) list.push({ img, caption: img.closest("figure")?.querySelector("figcaption")?.textContent?.trim() || undefined });
      return list;
    };
    const click = (e: MouseEvent) => {
      const img = (e.target as Element).closest?.("img");
      if (!img) return;
      const list = all();
      const at = list.findIndex((p) => p.img === img);
      if (at < 0) return;
      e.preventDefault();
      setOpen({ photos: list.map((p) => ({ src: p.img.currentSrc || p.img.src, caption: p.caption })), start: at });
    };
    const mark = () => all().forEach((p) => p.img.classList.add("pv-open"));
    mark();
    const veil = new MutationObserver(mark);
    const hero = document.querySelector(".lead-hero");
    if (hero) veil.observe(hero, { childList: true, subtree: true });
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("click", click);
      veil.disconnect();
    };
  }, []);
  return open ? <PhotoViewer photos={open.photos} start={open.start} onClose={() => setOpen(null)} /> : null;
}
