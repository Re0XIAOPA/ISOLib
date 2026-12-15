import Link from "next/link";
import { Mail, ShieldAlert, Activity, Search, Download } from "lucide-react";
import { getStats, products } from "@/lib/data";
import { localeHref, t, type Locale } from "@/lib/i18n";
import { SITE } from "@/lib/site";

const picks = ["windows-11", "windows-10", "ubuntu", "debian", "office-2021"];

export function SiteFooter({ locale }: { locale: Locale }) {
  const dict = t(locale);
  const stats = getStats();

  return (
    <footer className="footer-cta">
      <div className="container-page py-16">
        <div className="flex justify-center text-white">
          <Download className="size-14" strokeWidth={1.4} />
        </div>

        <p className="mt-4 text-[2.25rem] font-bold leading-none">{SITE.name}</p>
        <p className="mx-auto mt-5 max-w-[420px] text-[1.375rem] leading-8 text-white/90">
          {dict.footer.tagline1}
          <br />
          {dict.footer.tagline2}
        </p>

        <div className="mt-7 flex justify-center">
          <Link href={localeHref(locale)} className="btn-white">
            {dict.footer.cta}
            <span aria-hidden="true">✨</span>
          </Link>
        </div>

        <p className="hero-count mt-4">{dict.footer.count(stats.releases)}</p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {picks
            .map((slug) => products.find((p) => p.slug === slug))
            .filter((p): p is (typeof products)[number] => Boolean(p))
            .map((product) => (
              <Link
                key={product.slug}
                href={localeHref(locale, `product/${product.slug}/`)}
                className="chip-dark"
              >
                {product.name}
              </Link>
            ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          <Link href={localeHref(locale, "about/")} className="footer-link">
            <ShieldAlert className="size-4" />
            {dict.footer.license}
          </Link>
          <Link href={localeHref(locale, "status/")} className="footer-link">
            <Activity className="size-4" />
            {dict.footer.bugs}
          </Link>
          <Link href={localeHref(locale, "search/")} className="footer-link">
            <Search className="size-4" />
            {dict.footer.search}
          </Link>
          {SITE.github ? (
            <a
              href={SITE.github}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link"
            >
              <Mail className="size-4" />
              GitHub
            </a>
          ) : null}
        </div>

        <p className="mt-8 text-[0.8125rem] text-white/60">
          © {new Date().getFullYear()} {SITE.domain}
          {SITE.icp ? ` · ${SITE.icp}` : ""}
        </p>
      </div>
    </footer>
  );
}
