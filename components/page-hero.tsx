import type { ReactNode } from "react";

type HeroLine = { text: string; dim?: boolean };

/** 与参考站一致的主题色 Hero；lg 为首页完整区，md 为内页紧凑区。 */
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
    <header className={`hero ${size === "md" ? "hero-compact" : ""}`}>
      <div className="hero-inner">
        {icon ? <div className="hero-icon">{icon}</div> : null}
        <h1 className="hero-title">
          {lines.map((line, index) => (
            <span key={index} className={line.dim ? "hero-line-dim block" : "block"}>
              {line.text}
            </span>
          ))}
        </h1>
        {subtitle ? <div className="hero-sub">{subtitle}</div> : null}
        {action || meta ? (
          <section>
            {action ? <div className="hero-action-wrap">{action}</div> : null}
            {meta}
          </section>
        ) : null}
      </div>
    </header>
  );
}
