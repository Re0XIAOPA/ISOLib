import type { ReactNode } from "react";
import { SiteTopBar } from "./site-top-bar";

type HeroLine = { text: string; dim?: boolean };

/**
 * 参考 os.click 的紫色整幅 Hero：居中标题 + 副文案 + 可选动作/元信息。
 * lg 用于首页，md 用于内页。
 */
export function PageHero({
  lines,
  subtitle,
  action,
  meta,
  size = "md",
}: {
  lines: HeroLine[];
  subtitle?: ReactNode;
  action?: ReactNode;
  meta?: ReactNode;
  size?: "lg" | "md";
}) {
  return (
    <section className="hero-shell">
      <div className="hero-pattern" aria-hidden="true" />
      <SiteTopBar />

      <div
        className={
          size === "lg"
            ? "relative mx-auto w-full max-w-[720px] px-5 pt-24 pb-14 text-center sm:pt-28"
            : "relative mx-auto w-full max-w-[720px] px-5 pt-[88px] pb-10 text-center"
        }
      >
        {size === "lg" ? (
          <h1 className="hero-title">
            {lines.map((line, index) => (
              <span key={index} className={line.dim ? "hero-line-dim block" : "block"}>
                {line.text}
              </span>
            ))}
          </h1>
        ) : (
          <h1 className="text-[26px] font-bold leading-tight sm:text-[30px]">
            {lines.map((line, index) => (
              <span key={index} className={line.dim ? "hero-line-dim block" : "block"}>
                {line.text}
              </span>
            ))}
          </h1>
        )}

        {subtitle ? (
          <div
            className={
              size === "lg"
                ? "mx-auto mt-6 max-w-[440px] text-[14.5px] leading-7 text-[#dcd9ff]"
                : "mx-auto mt-3 max-w-[520px] text-[13px] leading-6 text-[#d5d1ff]"
            }
          >
            {subtitle}
          </div>
        ) : null}

        {action ? <div className="mt-7 flex flex-col items-center">{action}</div> : null}
        {meta ? <div className="mt-6">{meta}</div> : null}
      </div>
    </section>
  );
}
