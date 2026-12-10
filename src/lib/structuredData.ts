import type { Article, Category } from "./articles";
import { findAuthorSlug, pseudoTime } from "./articles";
import { SITE_URL, croppedImage } from "./share";

// Google "structured data" (schema.org JSON-LD): tells search engines exactly what a
// page is: a news article, its headline, photo, author, section and time. This is what
// Google uses for Top Stories and Google News. Readers never see it.

const PUBLISHER = {
  "@type": "NewsMediaOrganization",
  "@id": `${SITE_URL}/#organization`,
  name: "Hulhangu",
  url: `${SITE_URL}/`,
  logo: { "@type": "ImageObject", url: `${SITE_URL}/hulhangu-logo-512.png`, width: 512, height: 512 },
};

// Dates on the site are Maldives time (UTC+5).
function isoTime(date: string, time: string): string {
  return `${date}T${time}:00+05:00`;
}

export function articleJsonLd(article: Article, category?: Category) {
  const url = `${SITE_URL}/article/${article.slug}/`;
  const published = isoTime(article.publishedAt, article.time ?? pseudoTime(article.slug));
  // Google asks for wide, 4:3 and square versions of the main photo (at least 1200 px).
  const images = [
    croppedImage(article.slug, 1200, 675, article.sensitive),
    croppedImage(article.slug, 1200, 900, article.sensitive),
    croppedImage(article.slug, 1200, 1200, article.sensitive),
  ].filter(Boolean);
  const authorSlug = findAuthorSlug(article.author);
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    headline: article.title.length > 110 ? `${article.title.slice(0, 109)}…` : article.title,
    description: article.excerpt?.trim() || undefined,
    ...(images.length ? { image: images } : {}),
    datePublished: published,
    dateModified: published,
    inLanguage: "dv",
    ...(category ? { articleSection: category.name } : {}),
    isAccessibleForFree: true,
    author: [
      {
        "@type": "Person",
        name: article.author,
        ...(authorSlug ? { url: `${SITE_URL}/author/${authorSlug}/` } : {}),
      },
    ],
    publisher: PUBLISHER,
  };
}

// For the home page: who publishes the site, and the site itself.
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      PUBLISHER,
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "Hulhangu",
        inLanguage: "dv",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}

// A <script type="application/ld+json"> body; "<" is escaped so text can't end the script.
export function jsonLdHtml(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
