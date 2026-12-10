import type { MetadataRoute } from "next";
import { COMING_SOON } from "@/lib/comingSoon";

export const dynamic = "force-static";

// Before launch: ask search engines to stay away. After launch: welcome, except the newsroom.
export default function robots(): MetadataRoute.Robots {
  return COMING_SOON
    ? { rules: { userAgent: "*", disallow: "/" } }
    : { rules: { userAgent: "*", allow: "/", disallow: "/studio/" }, sitemap: "https://hulhangu.com/sitemap.xml" };
}
