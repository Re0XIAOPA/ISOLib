"use client";

export type QuickPick = { slug: string; label: string };

/** 首屏快捷标签：不跳详情页，直接把向导切到该系统的版本步骤 */
export function QuickPicks({ items }: { items: QuickPick[] }) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
      {items.map((item) => (
        <button
          key={item.slug}
          type="button"
          className="chip-soft"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("isolib:pick", { detail: { slug: item.slug } }),
            );
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
