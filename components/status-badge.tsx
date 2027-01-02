import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ToolStatus } from "@/lib/types";

/**
 * 统一的状态 / 元信息徽标：带边框、浅色底与高对比文字。
 * 颜色语义固定：绿=正常 / 持续更新，黄=待巡检 / 低频更新，红=失效 / 已停止维护，蓝=版本 / 架构。
 */
export type BadgeTone = "success" | "warning" | "danger" | "info" | "brand" | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  brand: "border-amethyst-200 bg-amethyst-50 text-amethyst-700",
  neutral: "border-slate-200 bg-slate-50 text-slate-600",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  info: "bg-sky-500",
  brand: "bg-amethyst-500",
  neutral: "bg-slate-400",
};

export function StatusBadge({
  children,
  tone = "neutral",
  dot = false,
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[0.75rem] font-semibold leading-4",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot ? (
        <span className={cn("size-1.5 shrink-0 rounded-full", DOT_CLASSES[tone])} aria-hidden="true" />
      ) : null}
      {children}
    </span>
  );
}

/** 工具维护状态 → 徽标色调：持续更新=绿，低频更新=黄，已停止维护 / 源站已下线=红 */
export function toolStatusTone(status: ToolStatus): BadgeTone {
  if (status === "active") return "success";
  if (status === "low-frequency") return "warning";
  return "danger";
}