import {
  BadgeCheck,
  Cloud,
  CloudDownload,
  Cloudy,
  FolderDown,
  Globe,
  Link2,
  Magnet,
  Zap,
} from "lucide-react";
import type { ComponentType } from "react";

const iconMap: Record<string, ComponentType<{ className?: string; strokeWidth?: number }>> = {
  official: BadgeCheck,
  "123": Cloud,
  quark: CloudDownload,
  baidu: FolderDown,
  xunlei: Zap,
  guangya: Cloudy,
  ed2k: Link2,
  torrent: Magnet,
  other: Globe,
};

/** 下载源图标：每个来源一个语义明确的图标，避免云端类来源都用同一个云朵 */
export function ProviderIcon({
  provider,
  className = "size-4",
}: {
  provider: string;
  className?: string;
}) {
  const Icon = iconMap[provider] ?? Globe;
  return <Icon className={className} strokeWidth={1.9} aria-hidden="true" />;
}

export function ProviderBadge({
  provider,
  className = "size-9",
}: {
  provider: string;
  className?: string;
}) {
  return (
    <span
      className={`grid ${className} shrink-0 place-items-center rounded-lg bg-amethyst-50 text-amethyst-600`}
    >
      <ProviderIcon provider={provider} className="size-4" />
    </span>
  );
}
