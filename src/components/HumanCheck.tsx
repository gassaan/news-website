"use client";

import { useEffect, useRef } from "react";

// Cloudflare Turnstile, the "are you human?" check, for comments and replies. It runs
// quietly in the background and only shows a box to tap when Cloudflare isn't sure.
// The online service checks its answer (api/src/index.js, "human"). Off until the
// site key is set (NEXT_PUBLIC_TURNSTILE_SITE_KEY); the script loads only when a
// comment or reply form is being written in.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
export const humanCheckOn = Boolean(SITE_KEY);

type Turnstile = {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;
function load(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("no turnstile")));
    s.onerror = () => {
      loading = null;
      reject(new Error("blocked"));
    };
    document.head.append(s);
  });
  return loading;
}

// The form asks for the answer when it sends, and resets the check afterwards
// (each answer can be used once).
export type HumanCheckHandle = { token: () => Promise<string>; reset: () => void };

export default function HumanCheck({ onHandle }: { onHandle: (h: HumanCheckHandle | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!SITE_KEY || !el) return;
    let ts: Turnstile | undefined;
    let id: string | undefined;
    let gone = false;
    let current = "";
    let waiting: ((t: string) => void)[] = [];
    const give = (t: string) => {
      current = t;
      if (!t) return;
      waiting.forEach((w) => w(t));
      waiting = [];
    };
    const theme = document.documentElement.dataset.theme;
    load()
      .then((t) => {
        if (gone) return;
        ts = t;
        id = t.render(el, {
          sitekey: SITE_KEY,
          action: "comment",
          appearance: "interaction-only",
          size: "flexible",
          theme: theme === "light" || theme === "dark" ? theme : "auto",
          callback: give,
          "expired-callback": () => give(""),
          "error-callback": () => give(""),
          // Shown (and given room in the form) only while Cloudflare asks for a tap.
          "before-interactive-callback": () => el.classList.add("ask"),
          "after-interactive-callback": () => el.classList.remove("ask"),
        });
      })
      .catch(() => {});
    onHandle({
      // Waits up to 15 seconds for the check to finish; an empty answer is refused.
      token: () =>
        current
          ? Promise.resolve(current)
          : new Promise((resolve) => {
              waiting.push(resolve);
              setTimeout(() => resolve(current), 15000);
            }),
      reset: () => {
        current = "";
        if (ts && id) ts.reset(id);
      },
    });
    return () => {
      gone = true;
      if (ts && id) ts.remove(id);
      onHandle(null);
    };
  }, [onHandle]);
  if (!SITE_KEY) return null;
  return <div ref={box} className="human-check" />;
}
