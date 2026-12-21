// Downloads published content from the Sanity dashboard before each build and saves it
// where the site reads it (src/content). Without a project ID, or with SKIP_CMS=1,
// it writes empty files so the site shows its built-in sample content.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url);
const out = (p) => new URL(p, root);
const { projectId, dataset } = JSON.parse(readFileSync(out("src/sanity/project.json"), "utf8"));

function write(cms, images, stamp) {
  mkdirSync(out("src/content"), { recursive: true });
  writeFileSync(out("src/content/cms.json"), JSON.stringify(cms, null, 1) + "\n");
  writeFileSync(out("src/content/cms-images.json"), JSON.stringify(images, null, 1) + "\n");
  if (stamp) {
    mkdirSync(out("public"), { recursive: true });
    writeFileSync(out("public/cms-stamp.txt"), stamp + "\n");
  }
}

if (!projectId || process.env.SKIP_CMS === "1") {
  console.log("[cms] No Sanity project configured (or SKIP_CMS=1): using sample content.");
  write({}, {});
  process.exit(0);
}

const img = `{ "url": asset->url, hotspot }`;
// Articles and stories with a later time are scheduled: they stay off the site until
// then. "due" counts the ones whose time has come, so the 10-minute check rebuilds
// the site when a scheduled item's time arrives.
const DUE = `count(*[_type in ["article", "story"] && publishedAt <= now()])`;
const QUERY = `{
  "authors": *[_type == "author" && defined(slug.current)] { "slug": slug.current, "name": title, role, bio, "photo": photo ${img} },
  "articles": *[_type == "article" && defined(slug.current) && publishedAt <= now()] | order(publishedAt desc) {
    "slug": slug.current, title, shortTitle, excerpt, body, category, "author": author->title, publishedAt, _createdAt, featured, "poll": poll._ref, "audio": audio.asset->url, photoCredit, sensitivePhoto, "image": image ${img} },
  "stories": *[_type == "story" && defined(slug.current) && publishedAt <= now()] | order(publishedAt desc) {
    "slug": slug.current, title, excerpt, "author": author->title, publishedAt, _createdAt, "poster": poster ${img}, episodes[] { title, body, "image": image ${img} } },
  "polls": *[_type == "poll"] | order(publishedAt desc) { _id, title, options, closesAt, "image": image ${img} },
  "graphics": *[_type == "graphic" && defined(slug.current)] | order(date desc) { "slug": slug.current, title, date, "image": image ${img} },
  "albums": *[_type == "photoAlbum" && defined(slug.current)] | order(date desc) {
    "slug": slug.current, title, date, "photographer": coalesce(photographer->title, photographer), "photos": photos[] ${img} },
  "contact": *[_type == "contactInfo"][0] { intro, email, phone, whatsapp, address, hours },
  "privacy": *[_type == "privacyPolicy"][0] { intro, sections[] { heading, body }, _updatedAt },
  "terms": *[_type == "termsOfUse"][0] { intro, sections[] { heading, body }, _updatedAt },
  "featured": *[_id == "featuredArticles"][0].articles[]->slug.current,
  "commentTargets": *[_type == "comment" && kind == "article"].target,
  "breaking": *[_id == "breakingNews"][0] { on, headline, "slug": article->slug.current, "title": article->title },
  "ads": *[_type == "ad" && paused != true && (!defined(endsAt) || endsAt > now())] | order(startsAt desc) {
    _id, name, link, places, weight, "start": startsAt, "end": endsAt,
    "wide": wide.asset->{ url, "w": metadata.dimensions.width, "h": metadata.dimensions.height },
    "square": square.asset->{ url, "w": metadata.dimensions.width, "h": metadata.dimensions.height } },
  "stamp": { "latest": *[_type != "comment"] | order(_updatedAt desc)[0]._updatedAt, "count": count(*[_type != "comment"]), "due": ${DUE} }
}`;

const url =
  `https://${projectId}.api.sanity.io/v2025-02-19/data/query/${dataset}` +
  `?perspective=published&query=${encodeURIComponent(QUERY)}`;

const res = await fetch(url);
if (!res.ok) {
  // Fail the build rather than publishing the sample content over real content.
  console.error(`[cms] Sanity request failed: ${res.status} ${await res.text()}`);
  process.exit(1);
}
const { result: r } = await res.json();

const images = {};
function addImage(key, image, width) {
  if (!image?.url) return;
  const h = image.hotspot;
  images[key] = {
    src: `${image.url}?w=${width}&auto=format&q=75`,
    ...(h ? { pos: `${Math.round(h.x * 100)}% ${Math.round(h.y * 100)}%` } : {}),
  };
}
// Dashboard times are UTC; the site shows Maldives time (UTC+5).
const MV_OFFSET_MS = 5 * 60 * 60 * 1000;
function mvDateTime(publishedAt, createdAt) {
  // Older entries only have a date: keep it, and take the time from when the entry was created.
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(publishedAt ?? "");
  const moment = new Date(new Date(dateOnly ? createdAt : publishedAt).getTime() + MV_OFFSET_MS);
  const iso = moment.toISOString();
  return { date: dateOnly ? publishedAt : iso.slice(0, 10), time: iso.slice(11, 16) };
}

// Safety net for web addresses: anything other than a-z, 0-9 becomes "-" (e.g. "report/1000" -> "report-1000").
const cleanSlug = (slug) =>
  String(slug ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
for (const list of [r.authors, r.articles, r.stories, r.graphics, r.albums]) {
  for (const item of list) item.slug = cleanSlug(item.slug);
}

const paragraphs = (text) =>
  (text ?? "").split(/\n+/).map((p) => p.trim()).filter(Boolean);

const cms = {};

if (r.authors.length) {
  cms.authors = r.authors.map((a) => {
    addImage(`author-${a.slug}`, a.photo, 400);
    return { slug: a.slug, name: a.name, role: a.role ?? "", bio: a.bio ?? "" };
  });
}

const toArticle = (a) => {
  addImage(a.slug, a.image, 1600);
  const { date, time } = mvDateTime(a.publishedAt, a._createdAt);
  return {
    slug: a.slug,
    title: a.title,
    ...(a.shortTitle?.trim() ? { shortTitle: a.shortTitle.trim() } : {}),
    excerpt: a.excerpt ?? "",
    body: paragraphs(a.body),
    category: a.category,
    author: a.author ?? "",
    publishedAt: date,
    time,
    ...(a.featured ? { featured: true } : {}),
    ...(a.poll ? { poll: a.poll } : {}),
    ...(a.audio ? { audio: a.audio } : {}),
    ...(a.photoCredit?.trim() ? { photoCredit: a.photoCredit.trim() } : {}),
    ...(a.sensitivePhoto ? { sensitive: true } : {}),
  };
};
const news = r.articles.filter((a) => a.category !== "report");
const reports = r.articles.filter((a) => a.category === "report");
if (news.length) cms.articles = news.map(toArticle);
if (reports.length) cms.reports = reports.map(toArticle);

if (r.stories.length) {
  cms.stories = r.stories.map((s) => {
    addImage(s.slug, s.poster, 1600);
    const episodes = (s.episodes ?? []).map((e, i) => {
      addImage(`${s.slug}-ep-${i + 1}`, e.image, 1600);
      return { title: e.title, body: paragraphs(e.body) };
    });
    const { date, time } = mvDateTime(s.publishedAt, s._createdAt);
    return {
      slug: s.slug,
      title: s.title,
      excerpt: s.excerpt ?? "",
      body: episodes[0]?.body ?? [],
      category: "",
      author: s.author ?? "",
      publishedAt: date,
      time,
      episodes,
    };
  });
}

// Approved comments per article, as a starting point; author pages refresh it live.
cms.comments = {};
for (const t of r.commentTargets ?? []) cms.comments[t] = (cms.comments[t] ?? 0) + 1;

if (r.polls.length) {
  cms.polls = r.polls.map((p) => {
    addImage(p._id, p.image, 1200);
    const options = p.options ?? [];
    return { id: p._id, question: p.title, options, votes: options.map(() => 0), ...(p.closesAt ? { closesAt: p.closesAt } : {}) };
  });
}

if (r.graphics.length) {
  cms.graphics = r.graphics.map((g) => {
    addImage(g.slug, g.image, 1200);
    return { slug: g.slug, title: g.title, date: g.date };
  });
}

if (r.albums.length) {
  cms.photoAlbums = r.albums.map((a) => {
    (a.photos ?? []).forEach((p, i) => addImage(`${a.slug}-${i + 1}`, p, 1600));
    return {
      slug: a.slug,
      title: a.title,
      date: a.date,
      photographer: a.photographer ?? "",
      photoCount: (a.photos ?? []).length,
    };
  });
}

if (r.contact) cms.contact = r.contact;
if (r.privacy) cms.privacy = r.privacy;
if (r.terms) cms.terms = r.terms;
// The home page's top card: the articles picked in the dashboard, in that order,
// leaving out any not on the site yet (still scheduled for later).
const live = new Set(r.articles.map((a) => a.slug));
const featured = (r.featured ?? []).map(cleanSlug).filter((s) => s && live.has(s));
if (featured.length) cms.featured = featured;

// The red strip on article pages, only while it is switched on. The link is kept
// only if that article is on the site (not still scheduled for later).
if (r.breaking?.on) {
  const slug = cleanSlug(r.breaking.slug);
  const live = slug && r.articles.some((a) => a.slug === slug);
  const headline = (r.breaking.headline ?? "").trim() || (live ? r.breaking.title : "");
  if (headline) cms.breaking = { headline, ...(live ? { slug } : {}) };
}

// Adverts that haven't ended (the page itself hides them once their time is up, and
// shows ones that start later on their day). Links only to web addresses.
const AD_PLACES = new Set(["home", "article-top", "article-in", "article-end", "category", "other", "story-break"]);
const adPicture = (p) => (p?.url && p.w && p.h ? { src: p.url, w: p.w, h: p.h } : undefined);
const ads = (r.ads ?? [])
  .map((a) => ({
    id: a._id,
    name: a.name ?? "",
    ...(/^https?:\/\//i.test(a.link ?? "") ? { link: a.link } : {}),
    places: (a.places ?? []).filter((p) => AD_PLACES.has(p)),
    ...(a.start ? { start: a.start } : {}),
    ...(a.end ? { end: a.end } : {}),
    ...(["less", "more", "most"].includes(a.weight) ? { weight: a.weight } : {}),
    ...(adPicture(a.wide) ? { wide: adPicture(a.wide) } : {}),
    ...(adPicture(a.square) ? { square: adPicture(a.square) } : {}),
  }))
  .filter((a) => a.places.length && (a.wide || a.square));
if (ads.length) cms.ads = ads;

// Real numbers from the site's online service (api/), when it is set up: views per
// article, the week's most read, and story ratings. Missing numbers never stop a build.
const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
let stamp = `${r.stamp.latest ?? ""}|${r.stamp.count}|${r.stamp.due}`;
if (API) {
  const get = async (path) => {
    try {
      const res = await fetch(`${API}${path}`);
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  };
  const top = (await get("/top?days=7&limit=20")) ?? [];
  const slugs = [...(cms.articles ?? []), ...(cms.reports ?? [])].map((a) => a.slug);
  const views = {};
  for (let i = 0; i < slugs.length; i += 60) {
    Object.assign(views, (await get(`/views?slugs=${slugs.slice(i, i + 60).join(",")}`)) ?? {});
  }
  const liveSlugs = new Set(slugs);
  cms.views = views;
  cms.popular = top.map((t) => t.slug).filter((s) => liveSlugs.has(s));
  cms.ratings = (await get("/ratings")) ?? {};
  // The week's top eight is part of the stamp, so the 10-minute check rebuilds the
  // site when the "most read" list changes (the same rule is in deploy.yml).
  const top8 = (await get("/top?days=7&limit=8")) ?? [];
  stamp += `|${top8.map((t) => t.slug).join(",")}`;
}

write(cms, images, stamp);
console.log(
  `[cms] Loaded from Sanity: ${Object.entries(cms).map(([k, v]) => (Array.isArray(v) ? `${v.length} ${k}` : k)).join(", ") || "nothing yet (sample content stays)"}.`,
);
