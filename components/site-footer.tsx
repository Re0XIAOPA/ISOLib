import Link from "next/link";
import { Activity, Info, ListFilter } from "lucide-react";
import { getStats, localizedProduct, products } from "@/lib/data";
import { localeHref, t, type Locale } from "@/lib/i18n";
import { IsoDisc, Wordmark } from "@/components/logo";
import { QuickPicks } from "@/components/quick-picks";
import { StartFlowButton } from "@/components/start-flow-button";

export function SiteFooter({ locale }: { locale: Locale }) {
  const dict = t(locale);
  const stats = getStats();
  const quickPickItems = ["windows-11", "windows-10", "office", "ubuntu", "debian"].flatMap(
    (slug) => {
      if (slug === "office") {
        return [{ slug: "office", family: "office" as const, label: "Office" }];
      }
      const product = products.find((item) => item.slug === slug);
      return product
        ? [
            {
              slug: product.slug,
              family: product.family,
              label: localizedProduct(product, locale).name,
            },
          ]
        : [];
    },
  );

  return (
    <footer className="footer-cta">
      <div className="footer-inner container-page">
        <div className="footer-brand-art">
          <div className="footer-brand">
            <IsoDisc className="size-10 md:size-[50px]" strokeWidth={1.6} />
            <Wordmark tone="light" className="footer-wordmark" />
          </div>
        </div>

        <p className="footer-tagline">
          {dict.footer.tagline1}
          <br />
          {dict.footer.tagline2}
        </p>

        <section>
          <div className="hero-action-wrap">
            <StartFlowButton label={dict.footer.cta} href={`${localeHref(locale)}#flow`} />
          </div>
          <p className="hero-count">{dict.footer.count(stats.releases)}</p>
          <QuickPicks
            label={dict.hero.chips}
            homeHref={localeHref(locale)}
            items={quickPickItems}
          />
        </section>

        <div className="footer-links">
          <Link href={localeHref(locale, "about")} className="footer-link">
            <Info className="size-4" />
            <span>{dict.footer.license}</span>
          </Link>
          <Link href={localeHref(locale, "status")} className="footer-link">
            <Activity className="size-4" />
            <span>{dict.footer.bugs}</span>
          </Link>
          <Link href={localeHref(locale, "status/all")} className="footer-link">
            <ListFilter className="size-4" />
            <span>{dict.footer.allLinks}</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
