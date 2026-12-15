import Link from "next/link";
import { Home, Search } from "lucide-react";
import { families, familyHref } from "@/lib/data";
import { PageHero } from "@/components/page-hero";

export default function NotFound() {
  return (
    <>
      <PageHero
        lines={[{ text: "404" }, { text: "这一页不存在", dim: true }]}
        subtitle={
          <>
            可能是版本已下架、链接已调整，或者地址拼错了。
            <br />
            回首页重新挑选，或直接搜索。
          </>
        }
        action={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link href="/" className="btn-white">
              回到首页
              <Home className="size-4" />
            </Link>
            <Link
              href="/search/"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-white/40 px-4 py-3 text-[12.5px] font-medium text-white transition-colors hover:bg-white/10"
            >
              搜索镜像
              <Search className="size-3.5" />
            </Link>
          </div>
        }
      />

      <div className="container-flow pb-20 pt-12">
        <div className="mx-auto max-w-[520px]">
          <p className="text-center text-[11.5px] text-ink-400">按分类进入</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {families.map((f) => (
              <Link
                key={f.id}
                href={familyHref(f.id)}
                className="rounded-full border-2 border-amethyst-300 px-3.5 py-1.5 text-[12.5px] text-amethyst-600 transition-colors hover:bg-amethyst-50"
              >
                {f.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
