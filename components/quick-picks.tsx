"use client";

import type { MouseEvent } from "react";
import type { Family } from "@/lib/types";

type PickItem = {
  label: string;
  slug: string;
  family: Family;
  href: string;
  /** 非产品流程入口（例如独立 Office 工具页）直接跳转 */
  pickable?: boolean;
};

export function QuickPicks({
  items,
  label,
  variant = "dark",
}: {
  items: PickItem[];
  label?: string;
  variant?: "dark" | "soft";
}) {
  const pick = (event: MouseEvent<HTMLAnchorElement>, item: PickItem) => {
    if (item.pickable === false) return;
    if (!document.getElementById("flow")) return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent("isolib:pick", { detail: { slug: item.slug, family: item.family } }));
  };

  return (
    <ul className="quick-picks" aria-label={label}>
      {items.map((item) => (
        <li key={item.slug}>
          <a href={item.href} className={variant === "dark" ? "chip-dark" : "chip-soft"} onClick={(event) => pick(event, item)}>
            <span>{item.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
