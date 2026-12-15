import type { ReactNode } from "react";

type HeroLine = { text: string; dim?: boolean };

/**
 * os.click 的紫色 Hero。lg 用于首页（超大四行标题），md 用于分类/产品页。
 */
export function PageHero({
  lines,
  subtitle,
  action,
  meta,
  icon,
  size = "md",
}: {
  lines: HeroLine[];
  subtitle?: ReactNode;
  action?: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
  size?: "lg" | "md";
}) {
  return (
    <section className={`hero ${size === "lg" ? "pb-16 pt-20" : "pb-14 pt-10"}`}>
      <div className="hero-pattern" aria-hidden="true" />

      <div className="relative mx-auto w-full max-w-[920px] px-6 text-center">
        {icon ? (
          <div className={`flex justify-center text-amethyst-500 ${size === "lg" ? "mb-5" : "mb-7"}`}>{icon}</div>
        ) : null}

        <h1 className={size === "lg" ? "hero-title" : "text-[2.5rem] font-extrabold leading-tight tracking-tight sm:text-[3rem]"}>
          {lines.map((line, index) => (
            <span key={index} className={line.dim ? "hero-line-dim block" : "block"}>
              {line.text}
            </span>
          ))}
        </h1>

        {subtitle ? (
          <div className={size === "lg" ? "hero-sub mx-auto mt-8 max-w-[560px]" : "mx-auto mt-5 max-w-[600px] text-[1.0625rem] leading-7 text-ink-600"}>
            {subtitle}
          </div>
        ) : null}

        {action ? <div className="mt-8 flex flex-col items-center">{action}</div> : null}
        {meta ? <div className="mt-7">{meta}</div> : null}
      </div>
    </section>
  );
}
