import Link from "next/link";
import { formatDhivehiDate, type Article } from "@/lib/articles";
import ArticleImage from "./ArticleImage";
import TimeAgo from "./TimeAgo";

// Article pages on wide computer screens: the newest stories, each in its own small
// card with its photo beside the headline, under the square advert beside the text (globals.css, "Latest beside
// the article"). Hidden on phones, tablets and narrower computer screens.
export default function SideLatest({ articles }: { articles: Article[] }) {
  if (articles.length === 0) return null;
  return (
    <nav className="side-latest" aria-label="ފަހުގެ ޚަބަރު">
      <div className="sl-head">
        <h2>ފަހުގެ ޚަބަރު</h2>
        <Link className="more" href="/#latest">
          އިތުރަށް <span aria-hidden="true">›</span>
        </Link>
      </div>
      <div className="sl-grid">
        {articles.map((a) => (
          <Link key={a.slug} href={`/article/${a.slug}`} className="sl-card">
            <ArticleImage slug={a.slug} alt="" sizes="120px" sensitive={a.sensitive} />
            <div>
              <h3>{a.shortTitle || a.title}</h3>
              <TimeAgo className="sl-time" iso={a.publishedAt} date={formatDhivehiDate(a.publishedAt)} />
            </div>
          </Link>
        ))}
      </div>
    </nav>
  );
}
