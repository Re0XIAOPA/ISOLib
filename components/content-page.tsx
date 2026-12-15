import type { ReactNode } from "react";

/** 内页骨架：顶部与导航同色系的极浅过渡，再落到白底 */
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
    <div className="content-ambient">
      <div className="content-page container-page pb-20 pt-12">
        <h1 className="page-title">{title}</h1>
        {lead ? (
          <div className="mt-4 max-w-[720px] text-[1.0625rem] leading-8 text-ink-600">{lead}</div>
        ) : null}
        <div className="page-rule" />
        <div className="mx-auto mt-10 w-full">{children}</div>
      </div>
    </div>
  );
}
