import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { localizedProduct } from "@/lib/data";
import { familyText, localeHref, t, type Locale } from "@/lib/i18n";
import type { Family, Product } from "@/lib/types";
import { ProductMark } from "./product-icon";

export type StepCrumb = { label: string; href?: string };

export type StepOption = {
  key: string;
  href: string;
  title: string;
  subtitle?: string;
  badge?: string;
};

/**
 * 产品页逐级选择的一页一步骨架：每一页只做一个选择，面包屑随 URL 逐级展开。
 * 与首页的单页分步向导区分开，避免所有步骤堆在同一页。
 */
export function StepChoicePage({
  locale,
  product,
  trail,
  step,
  title,
  hint,
  options,
  backHref,
  backLabel,
}: {
  locale: Locale;
  product: Product;
  trail: StepCrumb[];
  step: number;
  title: string;
  hint?: string;
  options: StepOption[];
  backHref?: string;
  backLabel?: string;
}) {
  const dict = t(locale);
  const local = localizedProduct(product, locale);
  const family = familyText[locale][product.family as Family];

  return (
    <div className="container-flow pb-16 pt-10">
      <nav
        className="mx-auto mb-7 flex w-full max-w-[680px] flex-wrap items-center justify-center gap-1.5 text-[0.8125rem] text-ink-400"
        aria-label="breadcrumb"
      >
        <Link href={localeHref(locale)} className="hover:text-amethyst-500">
          {dict.common.home}
        </Link>
        <ChevronRight className="size-3" />
        <Link href={localeHref(locale, product.family)} className="hover:text-amethyst-500">
          {family.label}
        </Link>
        <ChevronRight className="size-3" />
        <Link href={localeHref(locale, `${product.family}/${product.slug}`)} className="hover:text-amethyst-500">
          {local.name}
        </Link>
        {trail.map((crumb) => (
          <span key={crumb.label} className="contents">
            <ChevronRight className="size-3" />
            {crumb.href ? (
              <Link href={crumb.href} className="hover:text-amethyst-500">
                {crumb.label}
              </Link>
            ) : (
              <span className="text-ink-600">{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>

      <section className="stage" aria-label={title}>
        <div className="flex justify-center">
          <span className="step-num">{step}</span>
        </div>
        <div className="mb-2 flex justify-center">
          <ProductMark slug={product.slug} family={product.family} className="size-11" />
        </div>
        <h1 className="step-title">{title}</h1>
        {hint ? <p className="step-hint">{hint}</p> : null}

        <div className="stage-body mx-auto w-full max-w-[576px] space-y-3">
          {options.map((option) => (
            <Link
              key={option.key}
              href={option.href}
              className="option-pill option-pill-stacked"
            >
              <span className="option-main">
                <span className="option-title font-bold">{option.title}</span>
                {option.subtitle ? <span className="option-sub">{option.subtitle}</span> : null}
              </span>
              {option.badge ? <span className="badge-latest">{option.badge}</span> : null}
              <span className="inline-flex shrink-0 items-center justify-center text-amethyst-400">
                <ChevronRight className="size-5" />
              </span>
            </Link>
          ))}
        </div>

        {backHref && backLabel ? (
          <p className="mt-8 text-center">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1 text-[0.875rem] font-medium text-amethyst-600 hover:underline"
            >
              {backLabel}
            </Link>
          </p>
        ) : null}
      </section>
    </div>
  );
}