"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// The article read aloud (recorded in the dashboard): a round play button under the
// headline with a thin ring around it that fills as it plays. With word timings (`timed`), the words light up
// as they're read (lib/readAlong.ts).
export default function ArticleListen({
  src,
  title,
  image,
  slug,
  timed = false,
}: {
  src: string;
  title: string;
  image?: string;
  slug?: string;
  timed?: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  // Read along starts the first time the recording plays.
  const readAlong = useRef<"off" | "loading" | (() => void)>("off");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const done = length ? time / length : 0;

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onTime = () => setTime(a.currentTime);
    const onMeta = () => Number.isFinite(a.duration) && setLength(a.duration);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("durationchange", onMeta);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("ended", onPause);
    onMeta();
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("durationchange", onMeta);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("ended", onPause);
    };
  }, []);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (!a.paused) {
      a.pause();
      return;
    }
    // Title and photo on the phone's lock screen while it plays.
    if ("mediaSession" in navigator && typeof MediaMetadata !== "undefined")
      navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "ހުޅަނގު", artwork: image ? [{ src: image }] : [] });
    a.play().catch(() => setPlaying(false));
    if (timed && slug && readAlong.current === "off") {
      readAlong.current = "loading";
      Promise.all([import("@/lib/readAlong"), fetch(`/word-timing/${encodeURIComponent(slug)}.json`).then((r) => (r.ok ? r.json() : null))])
        .then(([{ startReadAlong }, timing]) => {
          const body = document.getElementById("artBody");
          const stop = timing && body ? startReadAlong(a, timing, body, document.querySelector(".art-headline")) : null;
          readAlong.current = stop ?? "off";
        })
        .catch(() => (readAlong.current = "off"));
    }
  };
  useEffect(
    () => () => {
      if (typeof readAlong.current === "function") readAlong.current();
    },
    [],
  );

  return (
    <div className="listen">
      <audio ref={audio} src={src} preload="metadata" />
      <button
        type="button"
        className="listen-play"
        aria-label={playing ? "ހުއްޓާ" : "ލިޔުން އަޑުއަހާ"}
        title={length ? `${clock(time)} / ${clock(length)}` : undefined}
        style={{ "--p": done } as CSSProperties}
        onClick={toggle}
      >
        <svg className="listen-ring" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" />
          <circle className="fill" cx="32" cy="32" r="29" />
        </svg>
        {playing ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>
    </div>
  );
}
