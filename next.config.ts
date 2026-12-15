import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 纯静态导出：构建产物为 out/，可直接部署到 Cloudflare Pages
  output: "export",
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  typedRoutes: false,
  eslint: { ignoreDuringBuilds: true },
  // 图标库按需编译：lucide-react 全量有上千个图标，逐页编译会明显拖慢 dev
  experimental: { optimizePackageImports: ["lucide-react"] },
  // dev 与 build 用独立目录：避免 dev 复用 build 产物导致
  // "Page /[locale]/page is missing param /[locale] in generateStaticParams()" 报错
  distDir: process.env.NEXT_DIST_DIR || (process.env.NODE_ENV === "development" ? ".next-dev" : ".next"),
};

export default nextConfig;
