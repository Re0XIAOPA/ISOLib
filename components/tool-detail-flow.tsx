"use client";

import { useState, type ReactNode } from "react";
import { ToolDownloadCard } from "./tool-download-card";
import { sortToolArchs, toolArchLabel } from "@/lib/tool-arch";
import {
  collectToolVariants,
  toolVariantLabel,
  toolVariantNote,
} from "@/lib/tool-variant";
import type { Locale } from "@/lib/i18n";
import type { ToolPublicLink } from "@/lib/types";

/** 工具详情页：多架构 / 多下载类型工具先分步选择，再展示下载表格与下载区 */
export function ToolDetailFlow({
  locale,
  links,
  vaultToken,
  downloadTitle,
  hint,
  info,
  after,
}: {
  locale: Locale;
  links: ToolPublicLink[];
  vaultToken: string;
  downloadTitle: string;
  hint: string;
  info: ReactNode;
  after: ReactNode;
}) {
  const archs = sortToolArchs(
    Array.from(
      new Set(links.map((link) => link.arch).filter((value): value is string => Boolean(value))),
    ),
  );
  const hasArch = archs.length > 1;
  const [arch, setArch] = useState<string | null>(() =>
    archs.includes("x64") ? "x64" : archs[0] ?? null,
  );
  const activeArch = arch && archs.includes(arch) ? arch : archs[0] ?? null;

  const variantLinks = activeArch
    ? links.filter((link) => !link.arch || link.arch === activeArch)
    : links;
  const variants = collectToolVariants(variantLinks);
  const hasVariant = variants.length > 1;
  const [variantKey, setVariantKey] = useState<string | null>(null);
  const activeVariant = variants.find((item) => item.key === variantKey) ?? variants[0] ?? null;

  const variantTitle = locale === "cn" ? "下载类型" : "Download type";
  const variantHint =
    locale === "cn"
      ? "选择是否内置 Runtime 以及压缩格式。"
      : "Choose whether Runtime is bundled and the archive format.";
  const variantStep = hasArch ? 2 : 1;
  const downloadStep = 1 + (hasArch ? 1 : 0) + (hasVariant ? 1 : 0);

  return (
    <>
      {hasArch ? (
        <section className="stage" aria-label={locale === "cn" ? "架构" : "Architecture"}>
          <div className="flex justify-center">
            <span className="step-num">1</span>
          </div>
          <h2 className="step-title">{locale === "cn" ? "架构" : "Architecture"}</h2>
          <p className="step-hint">
            {locale === "cn" ? "选择需要下载的工具架构。" : "Choose the architecture you need."}
          </p>
          <div className="stage-body mx-auto w-full max-w-[720px] space-y-2.5">
            {archs.map((value) => (
              <button
                key={value}
                type="button"
                data-selected={activeArch === value}
                onClick={() => setArch(value)}
                className="option-pill option-pill-stacked"
              >
                <span className="option-radio" />
                <span className="option-main">
                  <span className="option-title font-bold">{toolArchLabel(value)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {hasVariant ? (
        <section className="stage" aria-label={variantTitle}>
          <div className="flex justify-center">
            <span className="step-num">{variantStep}</span>
          </div>
          <h2 className="step-title">{variantTitle}</h2>
          <p className="step-hint">{variantHint}</p>
          <div className="stage-body mx-auto w-full max-w-[720px] space-y-2.5">
            {variants.map((item) => (
              <button
                key={item.key}
                type="button"
                data-selected={activeVariant?.key === item.key}
                onClick={() => setVariantKey(item.key)}
                className="option-pill option-pill-stacked"
              >
                <span className="option-radio" />
                <span className="option-main">
                  <span className="option-title font-bold">
                    {toolVariantLabel(locale, item.runtime, item.format)}
                  </span>
                  <span className="option-sub">
                    {toolVariantNote(locale, item.runtime, item.format)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="stage" aria-label={downloadTitle}>
        <div className="flex justify-center">
          <span className="step-num">{downloadStep}</span>
        </div>
        <h2 className="step-title">{downloadTitle}</h2>
        <p className="step-hint">{hint}</p>

        <div className="stage-body mx-auto w-full max-w-[720px] space-y-4">
          <div className="download-card tool-detail-card">
            {info}
            <div className="tool-download-wrap">
              <ToolDownloadCard
                locale={locale}
                vaultToken={vaultToken}
                links={links}
                arch={activeArch}
                runtime={activeVariant?.runtime ?? null}
                format={activeVariant?.format ?? null}
              />
            </div>
          </div>
          {after}
        </div>
      </section>
    </>
  );
}