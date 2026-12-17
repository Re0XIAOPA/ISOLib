import { LinuxMark, WindowsMark } from "./logo";
import { KeyMark } from "./key-mark";
import { ProductMark } from "./product-icon";

/** 系统大类图标：Windows 四格窗、Linux 企鹅、Office 标志、激活工具钥匙 */
export function FamilyIcon({
  family,
  className = "size-7",
}: {
  family: string;
  className?: string;
}) {
  if (family === "windows") return <WindowsMark className={className} />;
  if (family === "linux") return <LinuxMark className={className} />;
  if (family === "activation") return <KeyMark className={className} />;
  return <ProductMark family="office" className={className} />;
}
