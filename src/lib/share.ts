import type { Metadata } from "next";
import { cmsImage } from "./cmsImages";

// The site's public address, used for links that leave the site (Facebook, WhatsApp, ...).
export const SITE_URL = "https://hulhangu.com";

// A JPEG of a dashboard photo cut to w × h around its chosen focus point.
export function croppedImage(key: string, w: number, h: number, blur = false): string | undefined {
  const image = cmsImage(key);
  if (!image) return undefined;
  const [x, y] = (image.pos ?? "50% 50%").split(" ").map((v) => parseFloat(v) / 100);
  return `${image.src.split("?")[0]}?w=${w}&h=${h}&fit=crop&crop=focalpoint&fp-x=${x}&fp-y=${y}&fm=jpg&q=85${blur ? "&blur=120" : ""}`;
}

// 1200 × 630: the size Facebook and WhatsApp show for a shared link.
function shareImage(key: string, blur = false): string | undefined {
  return croppedImage(key, 1200, 630, blur);
}

// Title, summary and picture for a page's shared-link preview.
export function shareMetadata({
  title,
  description,
  path,
  imageKey,
  type = "article",
  blurImage = false,
}: {
  title: string;
  description?: string;
  path: string;
  imageKey: string;
  type?: "article" | "website";
  // A distressing photo: link previews (Facebook, WhatsApp) show it blurred.
  blurImage?: boolean;
}): Metadata {
  const url = `${SITE_URL}${path}`;
  const image = shareImage(imageKey, blurImage);
  const images = image ? [{ url: image, width: 1200, height: 630, alt: title }] : undefined;
  return {
    title: `${title} · Hulhangu`,
    description,
    alternates: { canonical: url },
    openGraph: { type, url, title, description, siteName: "Hulhangu", locale: "dv_MV", images },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}
