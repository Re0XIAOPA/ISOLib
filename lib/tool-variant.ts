import type { Locale } from "./i18n";
import type { ToolArchiveFormat, ToolPublicLink, ToolRuntime } from "./types";

export type ToolVariantOption = {
  key: string;
  runtime: ToolRuntime;
  format: ToolArchiveFormat;
};

export function toolVariantKey(runtime: ToolRuntime, format: ToolArchiveFormat): string {
  return `${runtime}:${format}`;
}

/** 从下载链接里归纳出实际存在的“运行时 + 压缩格式”组合，按免 Runtime / ZIP 优先排序 */
export function collectToolVariants(links: ToolPublicLink[]): ToolVariantOption[] {
  const map = new Map<string, ToolVariantOption>();
  for (const link of links) {
    if (!link.runtime || !link.format) continue;
    const key = toolVariantKey(link.runtime, link.format);
    if (!map.has(key)) {
      map.set(key, { key, runtime: link.runtime, format: link.format });
    }
  }
  const runtimeOrder: Record<ToolRuntime, number> = {
    "no-runtime": 0,
    "with-runtime": 1,
  };
  const formatOrder: Record<ToolArchiveFormat, number> = { zip: 0, "7z": 1 };
  return Array.from(map.values()).sort(
    (a, b) =>
      runtimeOrder[a.runtime] - runtimeOrder[b.runtime] ||
      formatOrder[a.format] - formatOrder[b.format],
  );
}

function formatLabel(format: ToolArchiveFormat): string {
  return format === "zip" ? "ZIP" : "7z";
}

export function toolVariantLabel(
  locale: Locale,
  runtime: ToolRuntime,
  format: ToolArchiveFormat,
): string {
  if (locale === "en") {
    return `${runtime === "no-runtime" ? "Without Runtime" : "With Runtime"} · ${formatLabel(format)}`;
  }
  return `${runtime === "no-runtime" ? "免 Runtime" : "含 Runtime"} · ${formatLabel(format)}`;
}

export function toolVariantNote(
  locale: Locale,
  runtime: ToolRuntime,
  format: ToolArchiveFormat,
): string {
  if (locale === "en") {
    if (runtime === "no-runtime") return "Main program only, smaller download";
    return format === "7z" ? "Bundled Runtime, 7z archive" : "Bundled Runtime, ready to run";
  }
  if (runtime === "no-runtime") return "仅主程序，体积更小";
  return format === "7z" ? "内置 Runtime，7z 压缩包" : "内置 Runtime，解压即用";
}