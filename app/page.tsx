import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ISOLib · 系统镜像索引",
  robots: { index: false, follow: true },
  alternates: { canonical: "/cn/" },
};

export default function RootRedirect() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <meta httpEquiv="refresh" content="0; url=/cn/" />
      <div>
        <p className="text-[1.5rem] font-bold text-amethyst-700">ISOLib</p>
        <p className="mt-3 text-[0.9375rem] text-ink-600">
          正在前往中文站… / Taking you to the Chinese site…
        </p>
        <p className="mt-5 flex items-center justify-center gap-4 text-[0.875rem]">
          <a href="/cn/" className="text-amethyst-600 underline">
            中文
          </a>
          <a href="/en/" className="text-amethyst-600 underline">
            English
          </a>
        </p>
      </div>
    </div>
  );
}
