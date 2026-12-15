import { ChevronDown, CircleHelp } from "lucide-react";
import type { FaqItem } from "@/lib/types";
import type { Locale } from "@/lib/i18n";

export function FaqList({ items, locale }: { items: FaqItem[]; locale: Locale }) {
  return (
    <div className="mx-auto max-w-[920px] overflow-hidden rounded-xl border-[1.5px] border-[#e4e6f2] bg-white">
      {items.map((item, index) => (
        <details key={item.id} className="faq-item" open={index === 0}>
          <summary className="faq-summary">
            <CircleHelp className="size-4 shrink-0 text-amethyst-500" />
            <span className="min-w-0 flex-1">{item.q[locale]}</span>
            <ChevronDown className="size-4 shrink-0 text-ink-400" />
          </summary>
          <div className="faq-body">{item.a[locale]}</div>
        </details>
      ))}
    </div>
  );
}
