import {
  Bird,
  Box,
  Cloud,
  CloudDownload,
  Cloudy,
  Database,
  FolderDown,
  Globe,
  HardDrive,
  Link2,
  Share2,
} from "lucide-react";
import type { ComponentType } from "react";

const iconMap: Record<string, ComponentType<{ className?: string; strokeWidth?: number }>> = {
  official: Globe,
  itellyou: Share2,
  "123": Cloud,
  quark: CloudDownload,
  baidu: FolderDown,
  xunlei: Bird,
  guangya: Cloudy,
  weiyun: Cloud,
  tianyi: Cloudy,
  mcloud: CloudDownload,
  unicom: Cloud,
  "115": HardDrive,
  uc: CloudDownload,
  huawei_cloud: Cloud,
  nutstore: FolderDown,
  onedrive: Cloud,
  dropbox: Box,
  box: Box,
  pcloud: Cloud,
  mediafire: FolderDown,
  icloud: Cloud,
  yandex: Cloudy,
  proton: Database,
  sync: HardDrive,
  koofr: Cloud,
  "1fichier": Link2,
  other: Link2,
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
