import { existsSync } from "node:fs";
import { join } from "node:path";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  articles,
  getArticle,
  getCategory,
  getPoll,
  getRelatedArticles,
  getSampleComments,
  viewCount,
  reports,
  formatDhivehiDate,
  getLatestArticles,
} from "@/lib/articles";
import ArticleImage from "@/components/ArticleImage";
import ArticleBody from "@/components/ArticleBody";
import ArticleTools from "@/components/ArticleTools";
import ArticleListen from "@/components/ArticleListen";
import DateStamp from "@/components/DateStamp";
import ArticleActions from "@/components/ArticleActions";
import PollCard from "@/components/PollCard";
import CommentSection from "@/components/CommentSection";
import ViewCount from "@/components/ViewCount";
import SectionCarousel from "@/components/SectionCarousel";
import SideLatest from "@/components/SideLatest";
import ArticlePhotos from "@/components/ArticlePhotos";
import Card from "@/components/Card";
import AdSlot, { InArticleAd } from "@/components/AdSlot";
import NewsTicker from "@/components/NewsTicker";
import { getBreakingNews } from "@/lib/breaking";
import { shareMetadata } from "@/lib/share";
import { plainText } from "@/lib/richText";
import { cmsImage } from "@/lib/cmsImages";
import { articleJsonLd, jsonLdHtml } from "@/lib/structuredData";

export function generateStaticParams() {
  return [...articles, ...reports].map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: PageProps<"/article/[slug]">) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) return {};
  return shareMetadata({
    title: article.title,
    description: article.excerpt,
    path: `/article/${article.slug}/`,
    imageKey: article.slug,
    blurImage: article.sensitive,
  });
}

export default async function ArticlePage({
  params,
}: PageProps<"/article/[slug]">) {
  const { slug } = await params;
  const article = getArticle(slug);

  if (!article) {
    notFound();
  }

  const category = getCategory(article.category);
  // The poll picked for this article in the dashboard, if any.
  const poll = article.poll ? getPoll(article.poll) : undefined;
  const related = getRelatedArticles(article);
  const breaking = getBreakingNews();

  return (
    <>
      {breaking && (
        <NewsTicker
          className="breaking"
          headlines={[breaking.headline]}
          href={breaking.slug ? `/article/${breaking.slug}` : undefined}
        />
      )}
      <AdSlot place="article-top" className="art-top-ad" />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(articleJsonLd(article, category)) }} />
      <article className="story-page art-page">
        <figure className="lead lead-hero">
          <ArticleImage slug={article.slug} alt={article.title} className="lead-img" priority sensitive={article.sensitive} reveal />
          <figcaption>
            {article.photoCredit && (
              <span className="credit">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
                  <circle cx="12" cy="13.5" r="3.5" />
                </svg>
                <span className="sr-only">ފޮޓޯ: </span>
                <span>{article.photoCredit}</span>
              </span>
            )}
            <span className="views">
              <ViewCount slug={article.slug} initial={viewCount(article.slug)} />
              <svg width="26" height="18" viewBox="0 0 26 18" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M1.5 9S5.5 1.5 13 1.5 24.5 9 24.5 9 20.5 16.5 13 16.5 1.5 9 1.5 9z" />
                <circle cx="13" cy="9" r="3.6" />
              </svg>
            </span>
          </figcaption>
        </figure>

        {/* Photo first; the headline card and article slide up over it as one block. */}
        <div className="art-sheet">
          <header className="wrap art-head">
            {category && (
              <Link className="cat-pill" href={`/category/${category.slug}`}>
                {category.name}
              </Link>
            )}
            <h1 className="headline art-headline">{article.title}</h1>
            {/* Computers only: the summary under the headline, beside the photo. */}
            {article.excerpt.trim() && <p className="art-sum">{article.excerpt.trim()}</p>}
            <DateStamp className="art-date" date={article.publishedAt} />
            {article.audio && (
              <ArticleListen
                src={article.audio}
                title={article.title}
                image={cmsImage(article.slug)?.src}
                slug={article.slug}
                // Word timings made at publish time (scripts/word-timing): the words light up as they're read.
                timed={existsSync(join(process.cwd(), "public", "word-timing", `${article.slug}.json`))}
              />
            )}
            <ArticleTools author={article.author} />
          </header>

          <div className="wrap">
            <ArticleBody
              slug={article.slug}
              paragraphs={article.body}
              author={article.author}
              tools={false}
              countRead
              ad={<InArticleAd placeholder={<ArticleImage slug={`${article.slug}-ad`} alt="" sizes="(max-width: 720px) 92vw, 570px" />} />}
              aside={<SideLatest articles={getLatestArticles(5).filter((a) => a.slug !== article.slug).slice(0, 4)} />}
            />
            <ArticleActions
              title={article.title}
              shortTitle={article.shortTitle}
              slug={article.slug}
              summary={article.excerpt.trim() || plainText(article.body).slice(0, 600)}
              date={formatDhivehiDate(article.publishedAt)}
              sensitive={article.sensitive}
            />
          </div>
        </div>
      </article>

      <ArticlePhotos />
      <AdSlot place="article-end" className="art-end-ad" />

      {poll && (
        <section className="wrap narrow">
          <PollCard poll={poll} />
        </section>
      )}

      <CommentSection initialComments={getSampleComments()} target={article.slug} />

      {related.length > 0 && (
        <SectionCarousel id="related" title="ގުޅުންހުރި ލިޔުން">
          {related.map((a) => (
            <Card key={a.slug} article={a} />
          ))}
        </SectionCarousel>
      )}
    </>
  );
}
