import Link from "next/link";
import { Category } from "@/lib/articles";
import { getCategoryImage } from "@/lib/categoryImages";
import ArticleImage from "./ArticleImage";

export default function CategoryTile({ category, copy = false }: { category: Category; copy?: boolean }) {
  return (
    <Link href={`/category/${category.slug}`} className="cat" data-copy={copy || undefined}>
      {/* The row slides by itself: load straight away so no tile shows up empty, but
          after the top story's picture, so the first screen isn't kept waiting. */}
      <ArticleImage slug={`cat-${category.slug}`} src={getCategoryImage(category.slug)} alt="" sizes="(max-width: 720px) 45vw, 290px" early />
      <span>{category.name}</span>
    </Link>
  );
}
