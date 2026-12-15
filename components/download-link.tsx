import { ExternalLink } from "lucide-react";
import { getProvider } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { Link } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { LinkStatusBadge } from "./status-badge";
import { Badge } from "./ui/badge";

export function DownloadLinkRow({ link }: { link: Link }) {
  const provider = getProvider(link.provider);
  if (!provider) return null;

  const dead = link.status === "dead";
  const copyOnly = link.link_type === "ed2k" || link.link_type === "magnet";

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-zinc-200/80 bg-white p-3.5 transition-colors sm:flex-row sm:items-center",
        dead
          ? "opacity-60 dark:border-white/10 dark:bg-white/[0.03]"
          : "hover:border-brand-300/70 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-brand-400/30",
      )}
    >
      <span
        className="grid size-10 shrink-0 place-items-center self-start rounded-lg text-[11.5px] font-bold tracking-tight text-white shadow-[0_6px_14px_-10px_rgb(16_16_40/0.8)] sm:self-auto"
        style={{
          backgroundColor: provider.color,
          backgroundImage:
            "radial-gradient(circle at 30% 15%, rgb(255 255 255 / 0.28), transparent 60%)",
        }}
        aria-hidden="true"
      >
        {provider.short}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13.5px] font-semibold text-zinc-800 dark:text-zinc-100">
            {provider.name}
          </span>
          <LinkStatusBadge status={link.status} />
          {link.requires_membership ? (
            <Badge variant="neutral" className="border-amber-500/25 text-amber-600 dark:text-amber-300">
              需会员
            </Badge>
          ) : (
            <Badge variant="neutral">免会员</Badge>
          )}
        </div>
        <p className="mt-1 line-clamp-2 text-[11.5px] leading-5 text-zinc-500 dark:text-zinc-400">
          {link.note || provider.note}
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {link.access_code ? (
          <span className="mono inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-zinc-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
            提取码 <span className="font-semibold text-zinc-900 dark:text-white">{link.access_code}</span>
          </span>
        ) : null}

        {dead ? (
          <span className="inline-flex h-8 items-center rounded-lg border border-dashed border-zinc-300 px-3 text-[11.5px] text-zinc-400 dark:border-white/15 dark:text-zinc-500">
            链接已失效
          </span>
        ) : copyOnly ? (
          <CopyButton value={link.url} label="复制链接" />
        ) : (
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-brand-500"
          >
            <ExternalLink className="size-3.5" />
            打开
          </a>
        )}
      </div>
    </div>
  );
}

export function HashRow({ sha256 }: { sha256: string | null }) {
  if (!sha256) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-zinc-400 dark:text-zinc-500">未收录</span>
        <Badge variant="warning">待补充</Badge>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span
        className="mono min-w-0 break-all text-zinc-700 dark:text-zinc-200"
        title={sha256}
      >
        {sha256}
      </span>
      <CopyButton value={sha256} compact />
    </div>
  );
}
