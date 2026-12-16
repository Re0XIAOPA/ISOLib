"use client";

import { Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({
  value,
  label = "复制",
  className,
  compact = false,
  variant = "soft",
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  compact?: boolean;
  variant?: "soft" | "primary";
}) {
  const copy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const el = document.createElement("textarea");
        el.value = value;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
    } catch {
      /* 剪贴板不可用时保持静默，不打断操作 */
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={label}
      aria-label={label}
      className={cn(
        variant === "primary"
          ? "btn-primary shrink-0 transition-transform active:scale-[0.98]"
          : compact
            ? "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-amethyst-200 bg-amethyst-50 text-amethyst-600 transition-[color,background-color,border-color,transform] hover:border-amethyst-400 hover:bg-amethyst-100 active:scale-[0.94] active:border-amethyst-400 active:bg-amethyst-100"
            : "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amethyst-200 bg-amethyst-50 px-2.5 py-1.5 text-xs font-medium text-amethyst-600 transition-[color,background-color,border-color,transform] hover:border-amethyst-400 hover:bg-amethyst-100 active:scale-[0.94] active:border-amethyst-400 active:bg-amethyst-100",
        className,
      )}
    >
      <Copy className="size-4" />
      {(!compact || variant === "primary") && <span>{label}</span>}
    </button>
  );
}