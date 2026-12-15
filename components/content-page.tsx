import type { ReactNode } from "react";

/** os.click 内页骨架：白底 + 大标题 + 细分隔线（无 Hero） */
export function ContentPage({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="container-page pb-20 pt-14">
      <h1 className="page-title">{title}</h1>
      {lead ? (
        <div className="mt-3 max-w-[680px] text-[0.9375rem] leading-7 text-ink-600">{lead}</div>
      ) : null}
      <div className="page-rule" />
      <div className="mt-8">{children}</div>
    </div>
  );
}
