import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getProduct, getReleaseLinks } from "@/lib/data";
import { formatBytes, releaseHref, releaseSummary } from "@/lib/data";
import type { Release } from "@/lib/types";
import { ProductMark } from "./product-mark";
import { ProviderChip } from "./provider-chip";
import { Badge } from "./ui/badge";

export function ReleaseCard({ release }: { release: Release }) {
  const product = getProduct(release.product_slug);
  const links = getReleaseLinks(release.id);
  const usable = links.filter((l) => l.status !== "dead");
  const shown = usable.slice(0, 4);
  const rest = usable.length - shown.length;

  if (!product) return null;

  return (
    <Link
      href={releaseHref(release.id)}
      className="card card-hover group flex flex-col p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <ProductMark product={product} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[15px] font-semibold text-zinc-900 dark:text-white">
                {product.name}
              </h3>
              {release.latest ? (
                <Badge variant="brand" className="shrink-0">
                  最新
                </Badge>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-[12.5px] text-zinc-500 dark:text-zinc-400">
              {release.version} · {release.build}
            </p>
          </div>
        </div>
        <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-zinc-300 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-500 dark:text-zinc-600" />
      </div>

      <p className="mono mt-4 truncate text-zinc-400 dark:text-zinc-500">{release.filename}</p>

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-white/[0.07] dark:text-zinc-300">
          {release.arch}
        </span>
        <span className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
          {release.language_name}
        </span>
        <span className="text-[11.5px] text-zinc-400 dark:text-zinc-500">
          ≈ {formatBytes(release.size_bytes)}
        </span>
        <span className="ml-auto flex items-center gap-1">
          {shown.map((l) => (
            <ProviderChip key={l.id} provider={l.provider} size="xs" />
          ))}
          {rest > 0 ? (
            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">+{rest}</span>
          ) : null}
        </span>
      </div>
    </Link>
  );
}

export function ReleaseRow({ release, versions }: { release: Release; versions: number }) {
  const product = getProduct(release.product_slug);
  const links = getReleaseLinks(release.id);
  const activeCount = links.filter((l) => l.status === "active").length;

  if (!product) return null;

  return (
    <Link
      href={releaseHref(release.id)}
      className="card card-hover group flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5"
    >
      <ProductMark product={product} size="sm" className="hidden sm:grid" />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
            {release.version}
          </h3>
          {release.latest && versions > 1 ? (
            <Badge variant="brand" className="shrink-0">
              最新
            </Badge>
          ) : null}
          {release.support_status === "discontinued" ? (
            <Badge variant="neutral">已停止支持</Badge>
          ) : null}
          <Badge variant="outline">{release.channel}</Badge>
        </div>
        <p className="mt-1.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
          Build {release.build} · {release.edition} · {release.arch} · {release.language_name}
        </p>
        <p className="mono mt-1.5 truncate text-zinc-400 dark:text-zinc-500">{release.filename}</p>
      </div>

      <div className="flex items-center gap-4 border-t border-zinc-100 pt-3 sm:w-52 sm:flex-none sm:flex-col sm:items-end sm:gap-1.5 sm:border-0 sm:pt-0">
        <div className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
          ≈ {formatBytes(release.size_bytes)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {links
            .filter((l) => l.status === "active")
            .slice(0, 3)
            .map((l) => (
              <ProviderChip key={l.id} provider={l.provider} size="xs" />
            ))}
          {activeCount === 0 ? (
            <Badge variant="danger">全部失效</Badge>
          ) : (
            <span className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
              {links.length} 个来源
            </span>
          )}
        </div>
      </div>

      <ArrowUpRight className="hidden size-4 shrink-0 text-zinc-300 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-500 sm:block dark:text-zinc-600" />
    </Link>
  );
}
