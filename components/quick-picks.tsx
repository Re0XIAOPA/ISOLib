"use client";

import type { MouseEvent } from "react";
import type { Family } from "@/lib/types";

type PickItem = { label: string; slug: string; family: Family; href: string };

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
