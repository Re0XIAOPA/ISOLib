import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getProductReleases, productHref } from "@/lib/data";
import type { Product } from "@/lib/types";
import { ProductMark } from "./product-mark";
import { Badge } from "./ui/badge";

export function ProductCard({ product }: { product: Product }) {
  const releases = getProductReleases(product.slug);

  return (
    <Link href={productHref(product.slug)} className="card card-hover group flex flex-col p-5">
      <ProductMark product={product} />
      <h3 className="mt-4 text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-white">
        {product.name}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-5 text-zinc-500 dark:text-zinc-400">
        {product.tagline}
      </p>
      <div className="mt-4 flex items-center gap-2">
        <Badge variant="neutral">{product.vendor}</Badge>
        <Badge variant="outline">{releases.length} 个版本</Badge>
        <span className="ml-auto grid size-6 place-items-center rounded-full bg-zinc-100 text-zinc-400 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-white/[0.07] dark:text-zinc-500">
          <ArrowRight className="size-3" />
        </span>
      </div>
    </Link>
  );
}
