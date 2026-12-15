import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 tracking-tight",
  {
    variants: {
      variant: {
        brand:
          "border-brand-500/20 bg-brand-50 text-brand-700 dark:border-brand-400/25 dark:bg-brand-500/12 dark:text-brand-200",
        success:
          "border-emerald-500/20 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/12 dark:text-emerald-300",
        warning:
          "border-amber-500/25 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/12 dark:text-amber-300",
        danger:
          "border-rose-500/20 bg-rose-50 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/12 dark:text-rose-300",
        neutral:
          "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300",
        outline:
          "border-zinc-300/80 bg-transparent text-zinc-600 dark:border-white/15 dark:text-zinc-300",
      },
    },
    defaultVariants: { variant: "brand" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
