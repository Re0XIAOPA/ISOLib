import { cn } from "@/lib/utils";
import type { Product } from "@/lib/types";

export function ProductMark({
  product,
  size = "md",
  className,
}: {
  product: Pick<Product, "accent" | "mark">;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const box =
    size === "lg"
      ? "size-14 rounded-2xl text-[15px]"
      : size === "sm"
        ? "size-9 rounded-[10px] text-[11px]"
        : "size-11 rounded-xl text-[12.5px]";

  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden font-bold tracking-tight text-white shadow-[0_6px_16px_-10px_rgb(16_16_40/0.7)]",
        box,
        className,
      )}
      style={{ backgroundColor: product.accent }}
      aria-hidden="true"
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_28%_12%,rgb(255_255_255/0.42),transparent_62%)]" />
      <span className="relative drop-shadow-[0_1px_1px_rgb(0_0_0/0.18)]">{product.mark}</span>
    </span>
  );
}
