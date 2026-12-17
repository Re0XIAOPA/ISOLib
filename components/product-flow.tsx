"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import flowConfigRaw from "@/data/site/flow.json";
import { editionLabel, t, versionLabel, type Locale } from "@/lib/i18n";

type SupportStatus = "supported" | "discontinued";

export type ProductFlowRelease = {
  id: string;
  version: string;
  edition: string;
  arch: string;
  language: string;
  languageName: string;
  eol: string | null;
  latest: boolean;
  supportStatus: SupportStatus;
  href: string;
};

export type ProductFlowGroup = {
  key: string;
  version: string;
  codename: string | null;
  channel: string;
  eol: string | null;
  latest: boolean;
  supportStatus: SupportStatus;
  releases: ProductFlowRelease[];
};

type FlowConfig = {
  labels?: Record<string, Record<string, { cn: string; en: string }>>;
  editionNotes?: Record<string, { cn: string; en: string }>;
  valueLabels?: Record<string, Record<string, { cn: string; en: string }>>;
};

const flowConfig = flowConfigRaw as FlowConfig;

function formatEol(locale: Locale, eol: string | null): string {
  if (!eol) return "";
  const date = new Date(`${eol}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  const text = new Intl.DateTimeFormat(locale === "cn" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
  return locale === "cn" ? `支持至 ${text}` : `Supported until ${text}`;
}

export function ProductFlow({
  locale,
  family,
  groups,
}: {
  locale: Locale;
  family: string;
  groups: ProductFlowGroup[];
}) {
  const dict = t(locale);
  type TabKey = "all" | SupportStatus;
  const [tab, setTab] = useState<TabKey>("all");
  const [versionKey, setVersionKey] = useState<string | null>(null);
  const [picks, setPicks] = useState<{ edition?: string; arch?: string; language?: string }>({});

  const supported = groups.filter((group) => group.supportStatus === "supported");
  const discontinued = groups.filter((group) => group.supportStatus === "discontinued");
  const visibleGroups = tab === "all" ? groups : groups.filter((group) => group.supportStatus === tab);
  const selectedGroup = groups.find((group) => group.key === versionKey);

  const stepEditionLabel =
    flowConfig.labels?.[family]?.edition?.[locale] ?? dict.flow.stepEdition;
  const archLabel = dict.flow.stepArch;

  const editionOptions = useMemo(() => {
    if (!selectedGroup) return [] as { value: string; count: number }[];
    return Array.from(new Set(selectedGroup.releases.map((item) => item.edition))).map(
      (value) => ({
        value,
        count: selectedGroup.releases.filter((item) => item.edition === value).length,
      }),
    );
  }, [selectedGroup]);

  const activeEdition =
    picks.edition ?? (editionOptions.length === 1 ? editionOptions[0].value : undefined);

  const editionPool = useMemo(() => {
    if (!selectedGroup) return [] as ProductFlowRelease[];
    return activeEdition
      ? selectedGroup.releases.filter((item) => item.edition === activeEdition)
      : selectedGroup.releases;
  }, [selectedGroup, activeEdition]);

  const archOptions = useMemo(
    () =>
      Array.from(new Set(editionPool.map((item) => item.arch))).map((value) => ({
        value,
        count: editionPool.filter((item) => item.arch === value).length,
      })),
    [editionPool],
  );

  const activeArch = picks.arch ?? (archOptions.length === 1 ? archOptions[0].value : undefined);

  const archPool = useMemo(() => {
    if (!activeArch) return [] as ProductFlowRelease[];
    return editionPool.filter((item) => item.arch === activeArch);
  }, [editionPool, activeArch]);

  const languageOptions = useMemo(
    () =>
      Array.from(new Set(archPool.map((item) => item.language))).map((value) => ({
        value,
        count: archPool.filter((item) => item.language === value).length,
        name: archPool.find((item) => item.language === value)?.languageName ?? value,
      })),
    [archPool],
  );

  const activeLanguage =
    picks.language && languageOptions.some((item) => item.value === picks.language)
      ? picks.language
      : languageOptions.length === 1
        ? languageOptions[0].value
        : undefined;

  const resolved = useMemo(() => {
    if (!activeLanguage) return undefined;
    return archPool.find((item) => item.language === activeLanguage);
  }, [archPool, activeLanguage]);

  const archText = (value: string) =>
    flowConfig.valueLabels?.arch?.[value]?.[locale] ?? value;
  const editionNote = (value: string) => flowConfig.editionNotes?.[value]?.[locale] ?? "";

  const chooseTab = (next: TabKey) => {
    setTab(next);
    setVersionKey(null);
    setPicks({});
  };

  const chooseVersion = (group: ProductFlowGroup) => {
    setVersionKey(group.key);
    setPicks({});
  };

  const chooseEdition = (value: string) => {
    setPicks((prev) => ({ ...prev, edition: value, arch: undefined, language: undefined }));
  };

  const summary = resolved
    ? [resolved.languageName, archText(resolved.arch), editionLabel(locale, resolved.edition)]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <div>
      <section className="stage" aria-label={dict.flow.step3}>
        <div className="flex justify-center">
          <span className="step-num">1</span>
        </div>
        <h2 className="step-title">{dict.flow.step3}</h2>

        {supported.length && discontinued.length ? (
          <div className="flex justify-center pb-2">
            <div className="segment" role="tablist" aria-label={dict.flow.step3}>
              {(
                [
                  ["all", locale === "cn" ? "全部" : "All", groups.length],
                  ["supported", dict.flow.supported, supported.length],
                  ["discontinued", dict.flow.discontinued, discontinued.length],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  data-active={tab === key}
                  onClick={() => chooseTab(key)}
                  className="segment-item"
                >
                  {label}
                  <span className="segment-count">{count}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="stage-body mx-auto w-full space-y-3 md:max-w-[576px]">
          {visibleGroups.map((group) => {
            const sub = group.codename || formatEol(locale, group.eol);
            return (
              <button
                key={group.key}
                type="button"
                data-selected={versionKey === group.key}
                onClick={() => chooseVersion(group)}
                className="option-pill option-pill-stacked"
              >
                <span className="option-radio" />
                <span className="option-main">
                  <span className="option-title font-bold">
                    {versionLabel(locale, group.version)}
                  </span>
                  {sub ? <span className="option-sub">{sub}</span> : null}
                </span>
                {group.latest ? <span className="badge-latest">{dict.flow.latest}</span> : null}
              </button>
            );
          })}
        </div>
      </section>

      {selectedGroup ? (
        <section className="stage" aria-label={stepEditionLabel}>
          <div className="flex justify-center">
            <span className="step-num">2</span>
          </div>
          <h2 className="step-title">{stepEditionLabel}</h2>
          <div className="stage-body mx-auto w-full space-y-3 md:max-w-[576px]">
            {editionOptions.map((item) => {
              const note = editionNote(item.value);
              return (
                <button
                  key={item.value}
                  type="button"
                  data-selected={activeEdition === item.value}
                  onClick={() => chooseEdition(item.value)}
                  className="option-pill option-pill-stacked"
                >
                  <span className="option-radio" />
                  <span className="option-main">
                    <span className="option-title font-bold">{editionLabel(locale, item.value)}</span>
                    {note ? <span className="option-sub">{note}</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {activeEdition ? (
        <section className="stage" aria-label={archLabel}>
          <div className="flex justify-center">
            <span className="step-num">3</span>
          </div>
          <h2 className="step-title">{archLabel}</h2>
          <div className="stage-body mx-auto w-full space-y-3 md:max-w-[576px]">
            {archOptions.map((item) => {
              return (
                <button
                  key={item.value}
                  type="button"
                  data-selected={activeArch === item.value}
                  onClick={() => setPicks((prev) => ({ ...prev, arch: item.value, language: undefined }))}
                  className="option-pill option-pill-stacked"
                >
                  <span className="option-radio" />
                  <span className="option-main">
                    <span className="option-title font-bold">{archText(item.value)}</span>
                    <span className="option-sub">{dict.flow.variantCount(item.count)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {activeArch && languageOptions.length > 1 ? (
        <section className="stage" aria-label={dict.flow.stepLanguage}>
          <div className="flex justify-center">
            <span className="step-num">4</span>
          </div>
          <h2 className="step-title">{dict.flow.stepLanguage}</h2>
          <div className="stage-body mx-auto w-full space-y-3 md:max-w-[576px]">
            {languageOptions.map((item) => (
              <button
                key={item.value}
                type="button"
                data-selected={activeLanguage === item.value}
                onClick={() => setPicks((prev) => ({ ...prev, language: item.value }))}
                className="option-pill option-pill-stacked"
              >
                <span className="option-radio" />
                <span className="option-main">
                  <span className="option-title font-bold">{item.name}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {resolved ? (
        <section className="stage" aria-label={dict.flow.step4}>
          <div className="flex justify-center">
            <span className="step-num">{languageOptions.length > 1 ? 5 : 4}</span>
          </div>
          <h2 className="step-title">{dict.flow.step4}</h2>
          <div className="stage-body mx-auto w-full md:max-w-[576px]">
            <Link href={resolved.href} className="ver-pick-go">
              <span className="min-w-0 truncate">{summary}</span>
              <span className="ver-pick-go-tag">
                {locale === "cn" ? "打开镜像" : "Open image"}
                <ChevronRight className="size-3.5" />
              </span>
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
