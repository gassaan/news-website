import Link from "next/link";
import HeroSlider from "@/components/HeroSlider";
import NewsTicker from "@/components/NewsTicker";
import CardGrid from "@/components/CardGrid";
import CategoryMarquee from "@/components/CategoryMarquee";
import AdSlot from "@/components/AdSlot";
import StoryCard from "@/components/StoryCard";
import GalleryShot from "@/components/GalleryShot";
import GraphicsSwipe from "@/components/GraphicsSwipe";
import { jsonLdHtml, siteJsonLd } from "@/lib/structuredData";
import {
  categories,
  getFeaturedArticles,
  getGraphics,
  getPhotoAlbums,
  getLatestArticles,
  getPopularArticles,
  reports,
  stories,
  articles,
} from "@/lib/articles";

export default function Home() {
  const featured = getFeaturedArticles();
  const heroArticles = featured.length > 0 ? featured : articles.slice(0, 3);
  const latest = getLatestArticles(8);
  const popular = getPopularArticles(8);
  const tickerHeadlines = latest.slice(0, 4).map((a) => a.title);
  const visibleCategories = categories.filter((c) => c.slug !== "report");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(siteJsonLd()) }} />
      <HeroSlider articles={heroArticles} />

      <NewsTicker headlines={tickerHeadlines} />

      <section id="latest" className="wrap">
        <div className="sec-head">
          <h2>އެންމެ ފަހުގެ ޚަބަރު</h2>
          <Link className="more" href="/category/siyaasee">
            އިތުރު ލިޔުން <span aria-hidden="true">›</span>
          </Link>
        </div>
        <CardGrid articles={latest} counts={[6, 8]} />
      </section>

      <section id="cats">
        <CategoryMarquee categories={visibleCategories} />
      </section>

      <AdSlot place="home" />

      <section id="popular" className="wrap">
        <div className="sec-head">
          <h2>އެންމެ މަގުބޫލް</h2>
          <Link className="more" href="/category/siyaasee">
            އިތުރު ލިޔުން <span aria-hidden="true">›</span>
          </Link>
        </div>
        <CardGrid articles={popular} counts={[6, 8]} />
      </section>

      <AdSlot place="home" />

      <section id="reports" className="wrap">
        <div className="sec-head">
          <h2>ރިޕޯޓް</h2>
          <Link className="more" href="/category/report">
            އިތުރު ލިޔުން <span aria-hidden="true">›</span>
          </Link>
        </div>
        <CardGrid articles={reports} counts={[6, 8]} />
      </section>

      <section className="gfx-sec" id="graphics">
        <div className="wrap">
          <div className="sec-head">
            <h2>ގުރެފިކްސް</h2>
            <Link className="more" href="/graphics">
              އިތުރު ގުރެފިކްސް <span aria-hidden="true">›</span>
            </Link>
          </div>
        </div>
        <GraphicsSwipe graphics={getGraphics()} />
      </section>

      <AdSlot place="home" />

      <section id="stories" className="wrap">
        <div className="sec-head">
          <h2>ވާހަކަ</h2>
          <Link className="more" href="/stories">
            އިތުރު ލިޔުން <span aria-hidden="true">›</span>
          </Link>
        </div>
        <div className="cat-grid story-grid home-stories">
          {stories.slice(0, 8).map((story) => (
            <StoryCard key={story.slug} article={story} />
          ))}
        </div>
      </section>

      <section className="wrap gallery" id="gallery">
        <div className="sec-head">
          <h2>ފޮޓޯ ގެލެރީ</h2>
          <Link className="more" href="/gallery">
            ހުރިހާ ގެލެރީ <span aria-hidden="true">›</span>
          </Link>
        </div>
        <div className="carousel">
          <div className="track news-track">
            {getPhotoAlbums().slice(0, 8).map((album) => (
              <GalleryShot key={album.slug} album={album} />
            ))}
          </div>
        </div>
      </section>

      <AdSlot place="home" />
    </>
  );
}
