import { Files, Terminal } from "lucide-react";
import { WindowsMark } from "./logo";

/** 系统大类图标：Windows 四格窗，Linux 终端，Office 文档组 */
export function FamilyIcon({
  family,
  className = "size-5",
}: {
  family: string;
  className?: string;
}) {
  if (family === "windows") return <WindowsMark className={className} />;
  if (family === "linux") return <Terminal className={className} strokeWidth={1.9} aria-hidden="true" />;
  return <Files className={className} strokeWidth={1.9} aria-hidden="true" />;
}
