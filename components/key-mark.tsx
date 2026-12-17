import { cn } from "@/lib/utils";

/** 激活工具分类图标：带明显圆环钥匙孔的钥匙，避免默认 KeyRound 的圆点在字号下看不清 */
export function KeyMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <circle cx="8.25" cy="8.25" r="4.75" />
      <path d="M11.75 11.75 21 21" />
      <path d="M15.9 15.9 13.5 18.3" />
      <path d="M18.8 18.8 16.4 21.2" />
    </svg>
  );
}