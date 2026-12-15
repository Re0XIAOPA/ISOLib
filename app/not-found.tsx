import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { SearchBar } from "@/components/search-bar";
import { families, familyHref } from "@/lib/data";

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[70vh] max-w-2xl flex-col items-center justify-center pt-16 text-center">
      <span className="mono text-[56px] font-semibold leading-none tracking-tighter text-brand-500/70 dark:text-brand-400/60">
        404
      </span>
      <h1 className="mt-4 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-white">
        这个镜像页不存在
      </h1>
      <p className="mt-2 max-w-md text-[13px] leading-6 text-zinc-500 dark:text-zinc-400">
        可能是版本已下架、链接已调整，或者地址拼错了。试试直接搜索，或从分类重新进入。
      </p>

      <div className="mt-7 w-full max-w-md">
        <SearchBar placeholder="搜索 Windows 11、ubuntu、office…" />
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {families.map((f) => (
          <Link
            key={f.id}
            href={familyHref(f.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-[12.5px] font-medium text-zinc-700 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
          >
            <Compass className="size-3.5 text-zinc-400" />
            {f.name}
          </Link>
        ))}
      </div>

      <Link
        href="/"
        className="mt-7 inline-flex items-center gap-1.5 text-[12.5px] text-zinc-400 transition-colors hover:text-brand-600 dark:text-zinc-500"
      >
        <ArrowLeft className="size-3.5" />
        返回首页
      </Link>
    </div>
  );
}
