import { Briefcase, Terminal } from "lucide-react";
import { WindowsMark } from "./logo";

/** 系统大类图标：Windows 用标志，Linux 用终端，Office 用公文包 */
export function FamilyIcon({
  family,
  className = "size-5",
}: {
  family: string;
  className?: string;
}) {
  if (family === "windows") return <WindowsMark className={className} />;
  if (family === "linux") return <Terminal className={className} strokeWidth={1.9} aria-hidden="true" />;
  return <Briefcase className={className} strokeWidth={1.9} aria-hidden="true" />;
}
