import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 纯静态导出：构建产物为 out/，可直接部署到 Cloudflare Pages
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  typedRoutes: false,
  eslint: { ignoreDuringBuilds: true },
  // 默认 .next；本机同时开着 dev server 时，构建可用 NEXT_DIST_DIR 指定独立目录，避免争用
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
