import Link from "next/link";
import { Mail, ShieldAlert, Activity, ListFilter } from "lucide-react";
import { IsoDisc } from "./logo";
import { localeHref, t, type Locale } from "@/lib/i18n";
import { SITE } from "@/lib/site";

export function SiteFooter({ locale }: { locale: Locale }) {
  const dict = t(locale);

  return (
    <footer className="footer-cta">
      <div className="container-page py-14">
        <div className="flex justify-center text-iris">
          <IsoDisc className="size-16" strokeWidth={1.5} />
        </div>

        <p className="mt-4 text-[2.25rem] font-extrabold leading-none tracking-tight text-ink-900">ISO<span className="text-iris">Lib</span></p>
        <p className="mx-auto mt-5 max-w-[620px] text-[1.125rem] font-medium leading-8 sm:text-[1.375rem] sm:leading-9 text-ink-600">
          {dict.footer.tagline1}
          <br />
          {dict.footer.tagline2}
        </p>


        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          <Link href={localeHref(locale, "about")} className="footer-link">
            <ShieldAlert className="size-4" />
            {dict.footer.license}
          </Link>
          <Link href={localeHref(locale, "status")} className="footer-link">
            <Activity className="size-4" />
            {dict.footer.bugs}
          </Link>
          <Link href={localeHref(locale, "status/all")} className="footer-link">
            <ListFilter className="size-4" />
            {dict.footer.allLinks}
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

        <p className="mt-8 text-[0.875rem] text-ink-400">
          © {new Date().getFullYear()} {SITE.domain}
          {SITE.icp ? ` · ${SITE.icp}` : ""}
        </p>
      </div>
    </footer>
  );
}
