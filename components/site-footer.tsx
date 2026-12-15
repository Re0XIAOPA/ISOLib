import Link from "next/link";
import { families, familyHref, lastCheckedAt, formatDate } from "@/lib/data";
import { SITE } from "@/lib/site";
import { Logo, Wordmark } from "./logo";

export function SiteFooter() {
  const checked = lastCheckedAt();

  return (
    <footer className="mt-20 border-t border-zinc-200/70 bg-zinc-50/60 dark:border-white/[0.07] dark:bg-white/[0.015]">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <Logo />
              <Wordmark />
            </Link>
            <p className="mt-4 max-w-sm text-[13.5px] leading-6 text-zinc-500 dark:text-zinc-400">
              {SITE.description}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-50 px-3 py-1 text-[11.5px] text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
              </span>
              链接巡检运行中 · 最近一次 {formatDate(checked)}
            </div>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">
              镜像分类
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13.5px]">
              {families.map((f) => (
                <li key={f.id}>
                  <Link
                    href={familyHref(f.id)}
                    className="text-zinc-600 transition-colors hover:text-brand-600 dark:text-zinc-400 dark:hover:text-brand-300"
                  >
                    {f.name} <span className="text-zinc-400 dark:text-zinc-600">· {f.zh}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">
              站点
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13.5px]">
              <li>
                <Link
                  href="/search/"
                  className="text-zinc-600 transition-colors hover:text-brand-600 dark:text-zinc-400 dark:hover:text-brand-300"
                >
                  搜索镜像
                </Link>
              </li>
              <li>
                <Link
                  href="/wizard/"
                  className="text-zinc-600 transition-colors hover:text-brand-600 dark:text-zinc-400 dark:hover:text-brand-300"
                >
                  分步挑选镜像
                </Link>
              </li>
              <li>
                <Link
                  href="/status/"
                  className="text-zinc-600 transition-colors hover:text-brand-600 dark:text-zinc-400 dark:hover:text-brand-300"
                >
                  链接巡检状态
                </Link>
              </li>
              <li>
                <Link
                  href="/about/"
                  className="text-zinc-600 transition-colors hover:text-brand-600 dark:text-zinc-400 dark:hover:text-brand-300"
                >
                  关于与免责声明
                </Link>
              </li>
              {SITE.github ? (
                <li>
                  <a
                    href={SITE.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-zinc-600 transition-colors hover:text-brand-600 dark:text-zinc-400 dark:hover:text-brand-300"
                  >
                    GitHub 仓库
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-zinc-200/70 pt-6 dark:border-white/[0.07]">
          <p className="text-[12px] leading-6 text-zinc-400 dark:text-zinc-500">
            © {new Date().getFullYear()} {SITE.name} · {SITE.domain}
            <br className="sm:hidden" />
            <span className="hidden sm:inline"> · </span>
            本站不存储、不上传任何镜像文件，仅收录厂商公开信息与第三方网盘分享链接。所有系统与软件的版权归各自权利人所有，请勿用于商业分发。
          </p>
          {SITE.icp ? (
            <p className="mt-2 text-[12px] text-zinc-400 dark:text-zinc-500">
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
                {SITE.icp}
              </a>
            </p>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
