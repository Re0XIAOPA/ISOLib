import { cn } from "@/lib/utils";

/** ISOLib 标识：光盘意象 + 靛蓝渐变 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-9 place-items-center overflow-hidden rounded-[11px] bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 shadow-[0_6px_16px_-6px_rgb(90_72_232/0.6)]",
        className,
      )}
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgb(255_255_255/0.35),transparent_60%)]" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative size-5 text-white"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="3.1" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="0.9" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-baseline gap-1.5", className)}>
      <span className="text-[19px] font-semibold tracking-tight text-zinc-900 dark:text-white">
        ISOLib
      </span>
      <span className="hidden text-[11px] font-medium tracking-wide text-zinc-400 sm:inline dark:text-zinc-500">
        镜像索引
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
