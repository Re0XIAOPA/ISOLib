import Link from "next/link";
import { ArrowUpRight, FileText, Terminal } from "lucide-react";
import { familyHref, getProductsByFamily, getProductReleases } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { FamilyMeta } from "@/lib/types";
import { WindowsMark } from "./logo";

function FamilyIcon({ id }: { id: FamilyMeta["id"] }) {
  if (id === "windows") return <WindowsMark className="size-6" />;
  if (id === "linux") return <Terminal className="size-6" strokeWidth={1.9} />;
  return <FileText className="size-6" strokeWidth={1.9} />;
}

export function FamilyCard({ family }: { family: FamilyMeta }) {
  const items = getProductsByFamily(family.id);
  const versions = items.reduce((sum, p) => sum + getProductReleases(p.slug).length, 0);

  return (
    <Link
      href={familyHref(family.id)}
      className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-[0_1px_2px_rgb(16_16_32/0.04),0_10px_30px_-20px_rgb(16_16_32/0.22)] transition-all duration-300 hover:-translate-y-1 hover:border-transparent hover:shadow-[0_24px_60px_-24px_rgb(60_48_160/0.35)] dark:border-white/10 dark:bg-white/[0.035] dark:shadow-none dark:hover:bg-white/[0.06]"
    >
      <div
        className={cn(
          "glow-orb -right-10 -top-12 size-40 bg-gradient-to-br opacity-15 transition-opacity duration-500 group-hover:opacity-30",
          family.gradient,
        )}
      />
      <div className="relative">
        <span
          className={cn(
            "grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-[0_10px_24px_-14px_rgb(16_16_40/0.8)]",
            family.gradient,
          )}
        >
          <FamilyIcon id={family.id} />
        </span>
        <h3 className="mt-5 text-[19px] font-semibold tracking-tight text-zinc-900 dark:text-white">
          {family.name}
        </h3>
        <p className="mt-1 text-[12px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
          {family.zh}
        </p>
        <p className="mt-3 line-clamp-2 text-[13px] leading-6 text-zinc-500 dark:text-zinc-400">
          {family.desc}
        </p>
      </div>
      <div className="relative mt-5 flex items-center justify-between border-t border-zinc-100 pt-4 text-[12px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
        <span>
          {items.length} 个产品 · {versions} 个版本
        </span>
        <span className="flex items-center gap-1 font-medium text-brand-600 dark:text-brand-300">
          浏览
          <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
