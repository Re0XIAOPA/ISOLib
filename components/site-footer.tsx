import Link from "next/link";
import { SITE } from "@/lib/site";
import { formatDate, lastCheckedAt } from "@/lib/data";

export function SiteFooter() {
  const checked = lastCheckedAt();

  return (
    <footer className="border-t border-amethyst-100 bg-white py-12">
      <div className="container-flow text-center">
        <p className="text-[15px] font-semibold text-amethyst-500">{SITE.name}</p>
        <p className="mx-auto mt-2 max-w-[520px] text-[12.5px] leading-6 text-ink-400">
          只收录官方镜像信息与第三方分享链接，不存储、不上传任何镜像文件。所有系统与软件的版权归各自权利人所有。
        </p>

        <nav className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12.5px] text-ink-600">
          <Link href="/search/" className="transition-colors hover:text-amethyst-500">
            搜索镜像
          </Link>
          <Link href="/status/" className="transition-colors hover:text-amethyst-500">
            巡检状态
          </Link>
          <Link href="/about/" className="transition-colors hover:text-amethyst-500">
            关于与免责
          </Link>
          {SITE.github ? (
            <a
              href={SITE.github}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-amethyst-500"
            >
              GitHub
            </a>
          ) : null}
        </nav>

        <p className="mt-6 text-[11.5px] text-ink-400">
          © {new Date().getFullYear()} {SITE.domain}
          {checked ? ` · 链接巡检 ${formatDate(checked)}` : ""}
          {SITE.icp ? ` · ${SITE.icp}` : ""}
        </p>
      </div>
    </footer>
  );
}
