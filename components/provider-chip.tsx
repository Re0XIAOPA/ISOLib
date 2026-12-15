import { getProvider } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { Provider } from "@/lib/types";

export function ProviderChip({
  provider,
  size = "sm",
  className,
}: {
  provider: Provider | string;
  size?: "xs" | "sm";
  className?: string;
}) {
  const meta = typeof provider === "string" ? getProvider(provider) : provider;
  if (!meta) return null;
  const color = meta.color;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 font-medium leading-5",
        size === "xs" ? "text-[10.5px]" : "text-[11.5px]",
        className,
      )}
      style={{
        color,
        borderColor: `color-mix(in srgb, ${color} 26%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 9%, transparent)`,
      }}
      title={meta.note}
    >
      {meta.short}
    </span>
  );
}

export function ProviderDot({ color }: { color: string }) {
  return (
    <span
      className="size-1.5 shrink-0 rounded-full"
      style={{ backgroundColor: color }}
      aria-hidden="true"
    />
  );
}
