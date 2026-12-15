import { WindowsMark } from "./logo";
import { ProductMark } from "./product-icon";

/** 系统大类图标：Windows 四格窗、Linux Tux、Office 标志 */
export function FamilyIcon({
  family,
  className = "size-7",
}: {
  family: string;
  className?: string;
}) {
  if (family === "windows") return <WindowsMark className={className} />;
  if (family === "linux") return <ProductMark family="linux" className={className} />;
  return <ProductMark family="office" className={className} />;
}
