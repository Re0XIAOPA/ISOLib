import { PackageOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { brandMarks } from "./brand-marks";
import { KeyMark } from "./key-mark";
import { IsoDisc, WindowsMark } from "./logo";

/* 品牌图形使用单色路径；颜色统一跟随当前主题色，未知产品回落到通用光盘图标。 */

const OFFICE =
  "M21.53 4.306v15.363q0 .807-.472 1.433-.472.627-1.253.85l-6.888 1.974q-.136.037-.29.055-.156.019-.293.019-.396 0-.72-.105-.321-.106-.656-.292l-4.505-2.544q-.248-.137-.391-.366-.143-.23-.143-.515 0-.434.304-.738.304-.305.739-.305h5.831V4.964l-4.38 1.563q-.533.187-.856.658-.322.472-.322 1.03v8.078q0 .496-.248.912-.25.416-.683.651l-2.072 1.13q-.286.148-.571.148-.497 0-.844-.347-.348-.347-.348-.844V6.563q0-.62.33-1.19.328-.571.874-.881L11.07.285q.248-.136.534-.21.285-.075.57-.075.211 0 .38.031.166.031.364.093l6.888 1.899q.384.11.7.329.317.217.547.52.23.305.353.67.125.367.125.764zm-1.588 15.363V4.306q0-.273-.16-.478-.163-.204-.423-.28l-3.388-.93q-.397-.111-.794-.23-.397-.117-.794-.216v19.68l4.976-1.427q.26-.074.422-.28.161-.204.161-.477z";

/** 产品 slug → brand-marks 里的键；未收录产品回落到通用光盘图标 */
const slugToBrand: Record<string, string> = {
  ubuntu: "ubuntu",
  debian: "debian",
  "fedora-workstation": "fedora",
  "arch-linux": "archlinux",
  "rocky-linux": "rockylinux",
  "opensuse-leap": "opensuse",
  "linux-mint": "linuxmint",
  almalinux: "almalinux",
  "kali-linux": "kalilinux",
  deepin: "deepin",
  "centos-stream": "centos",
  centos: "centos",
  "alpine-linux": "alpinelinux",
  openeuler: "openeuler",
};

export function ProductMark({
  slug,
  family,
  className = "size-7",
}: {
  slug?: string;
  family?: string;
  className?: string;
}) {
  if (family === "windows") {
    return <WindowsMark className={cn("shrink-0", className)} />;
  }
  if (family === "activation") {
    return <KeyMark className={cn("shrink-0", className)} />;
  }
  if (slug === "office-tool-plus") {
    return <PackageOpen className={cn("shrink-0", className)} strokeWidth={2} />;
  }

  const brandKey = slug ? slugToBrand[slug] : undefined;
  const brand = brandKey ? brandMarks[brandKey] : undefined;
  if (brand) {
    return (
      <svg viewBox={brand.viewBox ?? "0 0 24 24"} fill="none" className={cn("shrink-0", className)} aria-hidden="true">
        <path d={brand.d} fill="currentColor" fillRule="evenodd" />
      </svg>
    );
  }

  const isOffice = family === "office" || slug === "office-2021" || slug === "office-ltsc-2024";

  if (isOffice) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className={cn("shrink-0", className)}
        aria-hidden="true"
      >
        <path d={OFFICE} />
      </svg>
    );
  }

  return <IsoDisc className={cn("shrink-0", className)} strokeWidth={2} />;
}
