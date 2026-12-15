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
    <section className={`hero ${size === "lg" ? "pb-16 pt-10" : "pb-12 pt-8"}`}>
      <div className="hero-pattern" aria-hidden="true" />

      <div
        className={
          size === "lg"
            ? "relative mx-auto w-full max-w-[760px] px-5 text-center"
            : "relative mx-auto w-full max-w-[760px] px-5 text-center"
        }
      >
        {icon ? <div className="mb-6 flex justify-center text-white/70">{icon}</div> : null}

        <h1 className={size === "lg" ? "hero-title" : "text-[2.125rem] font-bold leading-tight sm:text-[2.5rem]"}>
          {lines.map((line, index) => (
            <span key={index} className={line.dim ? "hero-line-dim block" : "block"}>
              {line.text}
            </span>
          ))}
        </h1>

        {subtitle ? (
          <div className={size === "lg" ? "hero-sub mx-auto mt-7 max-w-[520px]" : "mx-auto mt-4 max-w-[560px] text-[0.9375rem] leading-7 text-[#e0ddff]"}>
            {subtitle}
          </div>
        ) : null}

        {action ? <div className="mt-7 flex flex-col items-center">{action}</div> : null}
        {meta ? <div className="mt-6">{meta}</div> : null}
      </div>
    </section>
  );
}
