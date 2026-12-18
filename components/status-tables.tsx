"use client";

import { Children, useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { StatusBadge, type BadgeTone } from "./status-badge";

function CountCell({ value, tone }: { value: number; tone: BadgeTone }) {
  if (value <= 0) {
    return <span className="text-ink-400">0</span>;
  }
  return (
    <StatusBadge tone={tone} className="min-w-7 justify-center tabular-nums">
      {value}
    </StatusBadge>
  );
}

export type StatusTableRow = {
  id: string;
  name: string;
  href: string;
  active: number;
  unchecked: number;
  dead: number;
  latest: string;
};

export type StatusTableSection = {
  key: string;
  title: string;
  note: string;
  rows: StatusTableRow[];
};

function toggleLabel(expanded: boolean, hidden: number, total: number, locale: Locale): string {
  return expanded
    ? locale === "cn"
      ? "收起"
      : "Collapse"
    : locale === "cn"
      ? `展开全部（还有 ${hidden} 条，共 ${total} 条）`
      : `Show all (${hidden} more of ${total})`;
}

function ToggleButton({
  expanded,
  hidden,
  total,
  locale,
  onClick,
}: {
  expanded: boolean;
  hidden: number;
  total: number;
  locale: Locale;
  onClick: () => void;
}) {
  const label = toggleLabel(expanded, hidden, total, locale);
  return (
    <div className="mt-3 text-center">
      <button type="button" className="status-toggle-btn" onClick={onClick} aria-expanded={expanded}>
        {label}
        <ChevronDown className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>
    </div>
  );
}

function StatusTableSectionView({
  section,
  tableHeads,
  never,
  locale,
  initial,
  emptyText,
}: {
  section: StatusTableSection;
  tableHeads: string[];
  never: string;
  locale: Locale;
  initial: number;
  emptyText: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? section.rows : section.rows.slice(0, initial);
  const hidden = section.rows.length - initial;
  return (
    <div>
      <p className="group-divider">{section.title}</p>
      {section.rows.length ? (
        <>
          <div className="overflow-hidden rounded-xl border-[1.5px] border-amethyst-100">
            <table className="w-full text-[1rem]">
              <thead>
                <tr className="bg-amethyst-50/70 text-ink-400">
                  {tableHeads.map((head) => (
                    <th key={head} className="px-3 py-2.5 text-left font-normal last:text-right">
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.id} className="border-t border-amethyst-50">
                    <td className="px-3 py-2.5 font-medium text-ink-900">
                      {row.href ? (
                        <a
                          href={row.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-amethyst-600 hover:underline"
                        >
                          {row.name}
                          <ExternalLink className="size-3.5 shrink-0" />
                        </a>
                      ) : (
                        <span>{row.name}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <CountCell value={row.active} tone="success" />
                    </td>
                    <td className="px-3 py-2.5">
                      <CountCell value={row.unchecked} tone="warning" />
                    </td>
                    <td className="px-3 py-2.5">
                      <CountCell value={row.dead} tone="danger" />
                    </td>
                    <td className="px-3 py-2.5 text-right text-ink-400">
                      {row.latest ? row.latest : never}
                    </td>
                  </tr>
                ))}
                {hidden > 0 ? (
                  <tr className="border-t border-amethyst-100 bg-amethyst-50/30">
                    <td colSpan={tableHeads.length} className="p-0">
                      <button
                        type="button"
                        className="status-toggle-row"
                        onClick={() => setExpanded((value) => !value)}
                        aria-expanded={expanded}
                      >
                        {toggleLabel(expanded, hidden, section.rows.length, locale)}
                        <ChevronDown
                          className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="rounded-xl bg-amethyst-50 px-4 py-5 text-center text-[0.875rem] text-ink-400">
          {emptyText}
        </p>
      )}
      <p className="mt-3 text-[0.875rem] leading-6 text-ink-400">{section.note}</p>
    </div>
  );
}

export function StatusTables({
  sections,
  tableHeads,
  never,
  locale,
  initial = 8,
  emptyText,
}: {
  sections: StatusTableSection[];
  tableHeads: string[];
  never: string;
  locale: Locale;
  initial?: number;
  emptyText: string;
}) {
  return (
    <>
      {sections.map((section) => (
        <StatusTableSectionView
          key={section.key}
          section={section}
          tableHeads={tableHeads}
          never={never}
          locale={locale}
          initial={initial}
          emptyText={emptyText}
        />
      ))}
    </>
  );
}

/** 非表格明细列表（待补校验码、不可访问链接）：最多展示 initial 条，其余折叠 */
export function ExpandableList({
  children,
  initial = 10,
  locale,
}: {
  children: React.ReactNode;
  initial?: number;
  locale: Locale;
}) {
  const [expanded, setExpanded] = useState(false);
  const items = Children.toArray(children);
  const shown = expanded ? items : items.slice(0, initial);
  const hidden = items.length - initial;
  return (
    <>
      <div className="space-y-2.5">{shown}</div>
      {hidden > 0 ? (
        <ToggleButton
          expanded={expanded}
          hidden={hidden}
          total={items.length}
          locale={locale}
          onClick={() => setExpanded((value) => !value)}
        />
      ) : null}
    </>
  );
}