"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({
  value,
  label = "复制",
  copiedLabel = "已复制",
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
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copy = useCallback(async () => {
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
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }, [value]);

  return (
    <button
      type="button"
      onClick={copy}
      title={copied ? copiedLabel : label}
      aria-label={copied ? copiedLabel : label}
      className={cn(
        variant === "primary"
          ? "btn-primary shrink-0"
          : "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amethyst-200 bg-amethyst-50 px-2 py-1 text-[11px] font-medium text-amethyst-600 transition-colors hover:border-amethyst-400 hover:bg-amethyst-100",
        copied && (variant === "primary" ? "bg-emerald-600!" : "border-emerald-300 bg-emerald-50 text-emerald-700"),
        className,
      )}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {(!compact || variant === "primary") && (
        <span>{copied ? copiedLabel : label}</span>
      )}
    </button>
  );
}
