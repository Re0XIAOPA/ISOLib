import { cn } from "@/lib/utils";

/** ISO 光盘 + 下载箭头：本站所有「镜像 / 下载」意象的统一来源 */
export function IsoDisc({
  className,
  strokeWidth = 2.2,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-6", className)}
      aria-hidden="true"
    >
      <path d="M8 4h12.5l4.5 4.5V28H8z" />
      <path d="M20.5 4v4.5H25" />
      <circle cx="16" cy="19" r="4.4" />
      <circle cx="16" cy="19" r="1.5" />
    </svg>
  );
}

/** ISOLib 标识：光盘意象 */
export function Logo({
  tone = "brand",
  size = 36,
  className,
}: {
  tone?: "brand" | "light";
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid place-items-center rounded-[10px]",
        tone === "light"
          ? "bg-white text-amethyst-500"
          : "bg-amethyst-500 text-white shadow-[0_8px_20px_-10px_rgb(0_113_227/0.45)]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <IsoDisc className="text-current" />
    </span>
  );
}

export function Wordmark({
  tone = "brand",
  className,
}: {
  tone?: "brand" | "light";
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span
        className={cn(
          "text-[17px] font-bold tracking-tight",
          tone === "light" ? "text-white" : "text-ink-900",
        )}
      >
        ISOLib
      </span>
      <span
        className={cn(
          "rounded px-1.5 py-0.5 text-[10px] font-medium leading-none",
          tone === "light" ? "bg-amethyst-900/45 text-white/85" : "bg-amethyst-50 text-amethyst-600",
        )}
      >
        beta
      </span>
    </span>
  );
}

/** Windows 四格标记 */
export function WindowsMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-5", className)} aria-hidden="true">
      <path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.2 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.2z" />
    </svg>
  );
}
