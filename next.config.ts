import type { NextConfig } from "next";

// The site lives at the root of hulhangu.com (it used to be gassaan.github.io/news-website).
const basePath = "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
