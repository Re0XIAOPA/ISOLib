import type { NextConfig } from "next";

// GitHub Pages 的仓库型站点挂在 /<repo>/ 子路径下，构建时通过 NEXT_BASE_PATH 注入；
// 绑定了自定义域或部署到 Cloudflare Pages 时留空即可。
const basePath = (process.env.NEXT_BASE_PATH || "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // 纯静态导出：构建产物为 out/，可直接部署到 Cloudflare Pages
  output: "export",
  trailingSlash: false,
  basePath: basePath || undefined,
  env: {
    // 客户端按需拉取 /vault/*.dat 时需要知道子路径前缀（GitHub Pages 项目页）
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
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
