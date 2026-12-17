"use client";

import type { Family } from "@/lib/types";

type PickItem = {
  label: string;
  slug: string;
  family: Family;
};

type PickDetail = { slug?: string; family?: string };

export function QuickPicks({
  items,
  label,
  variant = "dark",
  homeHref,
}: {
  items: PickItem[];
  label?: string;
  variant?: "dark" | "soft";
  /** 不在首页时，点击快捷入口跳回首页流程并带上 ?pick= 预选 */
  homeHref?: string;
}) {
  const pick = (item: PickItem) => {
    const flow = document.getElementById("flow");
    if (flow) {
      const detail: PickDetail = { slug: item.slug, family: item.family };
      window.dispatchEvent(new CustomEvent<PickDetail>("isolib:pick", { detail }));
      flow.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (!homeHref) return;
    const url = new URL(homeHref, window.location.origin);
    url.searchParams.set("pick", item.slug);
    url.hash = "flow";
    window.location.href = url.pathname + url.search + url.hash;
  };

  return (
    <ul className="quick-picks" aria-label={label}>
      {items.map((item) => (
        <li key={item.slug}>
          <button
            type="button"
            className={variant === "dark" ? "chip-dark" : "chip-soft"}
            onClick={() => pick(item)}
          >
            <span>{item.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}