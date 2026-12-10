import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/share";
import { articles, authors, categories, getPhotoAlbums, reports, stories } from "@/lib/articles";

export const dynamic = "force-static";

// The list of every public page, for Google Search Console (hulhangu.com/sitemap.xml).
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}${path}`,
    ...(lastModified ? { lastModified } : {}),
  });
  return [
    page("/"),
    ...["stories", "gallery", "graphics", "polls", "advertise", "contact", "privacy", "terms"].map((p) => page(`/${p}/`)),
    ...categories.map((c) => page(`/category/${c.slug}/`)),
    ...authors.map((a) => page(`/author/${a.slug}/`)),
    ...[...articles, ...reports].map((a) => page(`/article/${a.slug}/`, a.publishedAt)),
    ...stories.flatMap((s) => [
      page(`/story/${s.slug}/`, s.publishedAt),
      ...(s.episodes ?? []).map((_, i) => page(`/story/${s.slug}/${i + 1}/`, s.publishedAt)),
    ]),
    ...getPhotoAlbums().map((a) => page(`/gallery/${a.slug}/`)),
  ];
}
