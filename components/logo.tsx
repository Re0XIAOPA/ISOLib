import { cn } from "@/lib/utils";

/** 光盘 + 索引条：圆角“镜像库卡片”里放一张索引过的光盘 */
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
      <rect x="2.5" y="2.5" width="27" height="27" rx="8.5" />
      <circle cx="13" cy="16" r="5.5" />
      <circle cx="13" cy="16" r="1.6" fill="currentColor" stroke="none" />
      <path d="M19.5 10.5h7.5M19.5 16h7.5M19.5 21.5h4.5" />
    </svg>
  );
}

/** ISOLib 标识：光盘与索引条 */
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
          ? "bg-white text-iris"
          : "bg-iris text-white shadow-[0_8px_20px_-10px_rgb(91_75_255/0.45)]",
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
    <span
      className={cn(
        "text-[17px] font-bold tracking-tight",
        tone === "light" ? "text-white" : "text-ink-900",
        className,
      )}
    >
      ISO<span className={tone === "light" ? "text-white/70" : "text-iris"}>Lib</span>
    </span>
  );
}

/** Hero 文件图形：对齐参考站的 64 × 76 轮廓，保留光盘识别元素。 */
export function IsoFile({ className = "h-[76px] w-16" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M8 2H39L56 19V70C56 72.2091 54.2091 74 52 74H8V2Z" stroke="currentColor" strokeWidth="4" />
      <path d="M39 2V19H56" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="29" cy="46" r="15" stroke="currentColor" strokeWidth="4" />
      <circle cx="29" cy="46" r="4" stroke="currentColor" strokeWidth="4" />
    </svg>
  );
}

/** Windows 四格标记 */
export function WindowsMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("size-5 text-current", className)}
      aria-hidden="true"
    >
      <path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.2 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.2z" />
    </svg>
  );
}
