import { cn } from "@/lib/utils";
import { brandMarks } from "./brand-marks";
import { KeyMark } from "./key-mark";
import { IsoDisc, WindowsMark } from "./logo";

/* 品牌图形使用单色路径；颜色统一跟随当前主题色，未知产品回落到通用光盘图标。 */

const OFFICE_TOOL_PLUS =
  "M525.6 120.22l323.9 161.51c5.61 3.25 10.14 7.55 12.94 12.74l90.34 160.87c7.99 14.86 2.8 32.99-11.64 41.4-1.08 0.42-2.36 0.86-3.44 1.5l-70.95 35.57v181.14c0 13.16-8.41 23.94-19.41 28.27L525.6 904.1c-8.85 4.31-18.99 3.89-27.18 0l-323.9-162.4c-10.36-5.17-16.8-15.94-16.8-26.74V533.82l-73.33-36.66c-15.08-7.11-21.13-25.88-13.8-40.54l0.86-1.28 89.94-160.87c3.67-6.27 8.83-10.58 14.86-13.38l322.18-160.87c8.84-4.52 18.98-4.52 27.17 0z m-31.49 713.79V541.37l-50.46 89.28c-4.75 8.63-15.97 11.86-24.6 6.91l-0.42-0.22-200.33-99.86v158.28l275.81 138.25z m0-392.47V190.31L242.24 316.03l251.87 125.51z m36.24-251.23v251.23l251.43-125.51-251.43-125.72z m0 351.51v292.19l275.14-138.23v-158.7L604.94 637.34l-0.42 0.22c-8.63 4.95-19.85 1.72-24.58-6.91l-49.59-88.83z m287.44-203.58l-280.55 140.6 65.98 118.6 280.77-140.38-66.2-118.82zM204.28 489.61l216.07 107.83 66.42-118.6-280.54-140.18-66.43 118.63 59.31 29.52c1.73 0.88 3.45 1.52 5.17 2.8z";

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
    return (
      <svg
        viewBox="0 0 1024 1024"
        xmlns="http://www.w3.org/2000/svg"
        fill="currentColor"
        className={cn("shrink-0", className)}
        aria-hidden="true"
      >
        <path d={OFFICE_TOOL_PLUS} />
      </svg>
    );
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
