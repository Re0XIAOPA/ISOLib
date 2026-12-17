"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { t, statusNames, type Locale } from "@/lib/i18n";
import type { LinkStatus, LinkType } from "@/lib/types";
import { loadReleaseVault, openVaultUrl } from "@/lib/vault-client";
import { ProviderIcon } from "./provider-icon";

export type ReleaseSourceLink = {
  id: string;
  provider: string;
  providerName: string;
  linkType: LinkType;
  status: LinkStatus;
  requiresSignin: boolean;
  note?: string;
  accessCode: string | null;
};

export function ReleaseSources({
  locale,
  vaultToken,
  directLinks,
  signinLinks,
}: {
  locale: Locale;
  vaultToken: string;
  directLinks: ReleaseSourceLink[];
  signinLinks: ReleaseSourceLink[];
}) {
  const dict = t(locale);
  const [urls, setUrls] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);

  // 进入页面就先解密到内存，用户点下载时可同步打开，避免被浏览器拦截弹窗
  useEffect(() => {
    let alive = true;
    setUrls(null);
    setFailed(false);
    loadReleaseVault(vaultToken)
      .then((map) => {
        if (alive) setUrls(map);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [vaultToken]);

  const handleDownload = async (linkId: string) => {
    let map = urls;
    if (!map) {
      try {
        map = await loadReleaseVault(vaultToken);
        setUrls(map);
        setFailed(false);
      } catch {
        setFailed(true);
        return;
      }
    }
    const url = map[linkId];
    if (url) openVaultUrl(url);
  };

  const linkRow = (link: ReleaseSourceLink) => (
    <div key={link.id} className={`source-row ${link.status === "dead" ? "is-dead" : ""}`}>
      <span className="source-icon" aria-hidden="true">
        {link.requiresSignin ? (
          <ProviderIcon provider={link.provider} className="size-[1.15rem]" />
        ) : (
          <Download className="size-[1.15rem]" strokeWidth={2.2} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[1rem] font-semibold leading-6 text-ink-900">
            {link.providerName}
          </span>
          {link.linkType === "ed2k" ||
          link.linkType === "magnet" ||
          link.linkType === "torrent" ? (
            <span className="rounded bg-sky-50 px-1.5 py-px text-[11px] font-medium text-sky-700">
              {link.linkType === "ed2k"
                ? "ED2K"
                : link.linkType === "magnet"
                  ? locale === "cn"
                    ? "BT 磁力"
                    : "BT magnet"
                  : "BT"}
            </span>
          ) : null}
          <span className="source-status" data-status={link.status}>
            {statusNames[locale][link.status]}
          </span>
          {link.requiresSignin ? (
            <span className="rounded bg-amber-50 px-1.5 py-px text-[11px] font-medium text-amber-700">
              {dict.flow.signin}
            </span>
          ) : null}
        </span>
        {link.accessCode ? (
          <span className="mt-0.5 block text-[12.5px] text-ink-400">
            {dict.flow.accessCode(link.accessCode)}
          </span>
        ) : locale === "cn" && link.note ? (
          <span className="mt-0.5 block truncate text-[12.5px] text-ink-400">{link.note}</span>
        ) : null}
      </span>
      {link.status === "dead" ? (
        <span className="shrink-0 text-[13px] font-medium text-ink-400">{dict.flow.dead}</span>
      ) : (
        <button
          type="button"
          className="source-download-btn"
          aria-busy={urls === null && !failed}
          onClick={() => void handleDownload(link.id)}
        >
          <Download className="size-4" strokeWidth={2.2} />
          {dict.flow.download}
        </button>
      )}
    </div>
  );

  return (
    <div className="border-t border-amethyst-100 pt-4">
      <p className="text-[1rem] font-bold text-amethyst-600">
        {dict.release.freeSources(directLinks.length)}
      </p>
      <div className="source-list mt-3">{directLinks.map(linkRow)}</div>

      {signinLinks.length ? (
        <>
          <p className="mt-6 text-[0.8125rem] font-semibold text-amethyst-600">
            {dict.release.memberSources(signinLinks.length)}
          </p>
          <div className="source-list mt-3">{signinLinks.map(linkRow)}</div>
        </>
      ) : null}

      {failed ? (
        <p className="mt-3 text-[0.8125rem] text-rose-600">
          {locale === "cn"
            ? "下载地址解密失败，请刷新页面重试。"
            : "Could not decrypt download links. Please refresh and try again."}
        </p>
      ) : null}

      <details className="status-note mt-5">
        <summary>{dict.release.statusNoteTitle}</summary>
        <p>{dict.release.statusNote}</p>
      </details>
    </div>
  );
}