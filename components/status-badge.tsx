import { Badge } from "./ui/badge";
import { linkStatusLabel } from "@/lib/data";
import type { LinkStatus, SupportStatus } from "@/lib/types";

export function LinkStatusBadge({ status }: { status: LinkStatus }) {
  if (status === "active") {
    return (
      <Badge variant="success" className="gap-1">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        {linkStatusLabel.active}
      </Badge>
    );
  }
  if (status === "dead") {
    return (
      <Badge variant="danger" className="gap-1">
        <span className="size-1.5 rounded-full bg-rose-500" />
        {linkStatusLabel.dead}
      </Badge>
    );
  }
  return (
    <Badge variant="warning" className="gap-1">
      <span className="size-1.5 rounded-full bg-amber-500" />
      {linkStatusLabel.unchecked}
    </Badge>
  );
}

export function SupportBadge({ status }: { status: SupportStatus }) {
  return status === "supported" ? (
    <Badge variant="success">支持中</Badge>
  ) : (
    <Badge variant="neutral">已停止支持</Badge>
  );
}
