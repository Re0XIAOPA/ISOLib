import type { ReactNode } from "react";

/** 参考站内页骨架：白底、36px 标题、淡紫分隔线与统一内容宽度。 */
export function ContentPage({
  title,
  lead,
  children,
  narrow = false,
  detail = false,
  beforeTitle,
}: {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  narrow?: boolean;
  detail?: boolean;
  beforeTitle?: ReactNode;
}) {
  const layout = detail ? "container-detail" : narrow ? "container-narrow" : "container-page";
  return (
    <div className={`content-page ${layout}`}>
      {beforeTitle}
      <h1 className="page-title">{title}</h1>
      {lead ? <div className="page-lead">{lead}</div> : null}
      <div className="w-full">{children}</div>
    </div>
  );
}
