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
    <div className="content-page container-page pb-20 pt-12">
      <h1 className="page-title">{title}</h1>
      {lead ? (
        <div className="mt-4 max-w-[720px] text-[1.0625rem] leading-8 text-ink-600">{lead}</div>
      ) : null}
      <div className="page-rule" />
      <div className="mx-auto mt-10 w-full max-w-[920px]">{children}</div>
    </div>
  );
}
