"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Briefcase, ExternalLink, RotateCcw, Terminal } from "lucide-react";
import { CopyButton } from "./copy-button";
import { WindowsMark } from "./logo";
import { ProviderBadge } from "./provider-icon";
import { cn } from "@/lib/utils";
import { statusNames, t, versionLabel, type Locale } from "@/lib/i18n";

export type FlowLink = {
  id: string;
  provider: string;
  providerName: string;
  url: string;
  accessCode: string | null;
  status: "active" | "dead" | "unchecked";
  requiresMembership: boolean;
  note: string;
};

export type FlowRelease = {
  id: string;
  version: string;
  build: string;
  channel: string;
  edition: string;
  arch: string;
  languageName: string;
  filename: string;
  size: string;
  sha256: string | null;
  latest: boolean;
  supportStatus: "supported" | "discontinued";
  eol: string | null;
  official: string;
  href: string;
  links: FlowLink[];
};

export type FlowProduct = {
  slug: string;
  name: string;
  family: string;
  tagline: string;
  href: string;
  releases: FlowRelease[];
};

export type FlowFamily = { id: string; name: string; zh: string; count: number };

const statusTone: Record<FlowLink["status"], string> = {
  active: "text-emerald-600",
  dead: "text-rose-600",
  unchecked: "text-amber-600",
};

function FamilyIcon({ id, className }: { id: string; className?: string }) {
  if (id === "windows") return <WindowsMark className={className} />;
  if (id === "linux") return <Terminal className={className} strokeWidth={1.9} />;
  return <Briefcase className={className} strokeWidth={1.9} />;
}

function StepBlock({
  index,
  title,
  hint,
  innerRef,
  children,
}: {
  index: number;
  title: string;
  hint?: string;
  innerRef?: React.Ref<HTMLDivElement>;
  children: React.ReactNode;
}) {
  return (
    <section ref={innerRef} className="step-block scroll-mt-28" aria-label={title}>
      <div className="flex justify-center">
        <span className="step-num">{index}</span>
      </div>
      <h2 className="step-title">{title}</h2>
      {hint ? <p className="step-hint">{hint}</p> : null}
      <div className="mx-auto mt-8 w-full max-w-[880px] space-y-2.5">{children}</div>
    </section>
  );
}

export function FlowSteps({
  locale,
  families,
  products,
}: {
  locale: Locale;
  families: FlowFamily[];
  products: FlowProduct[];
}) {
  const dict = t(locale);
  const [family, setFamily] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [rid, setRid] = useState<string | null>(null);
  const [tab, setTab] = useState<"supported" | "discontinued">("supported");

  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const step4Ref = useRef<HTMLDivElement | null>(null);

  const familyProducts = family ? products.filter((p) => p.family === family) : [];
  const product = slug ? products.find((p) => p.slug === slug) : undefined;
  const release = product && rid ? product.releases.find((r) => r.id === rid) : undefined;

  useEffect(() => {
    if (family && !slug) step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [family, slug]);

  useEffect(() => {
    if (slug) step3Ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [slug]);

  useEffect(() => {
    if (rid) step4Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [rid]);

  const grouped = product
    ? {
        supported: product.releases.filter((r) => r.supportStatus === "supported"),
        discontinued: product.releases.filter((r) => r.supportStatus === "discontinued"),
      }
    : { supported: [], discontinued: [] };
  const activeList = product ? grouped[tab] : [];

  function restart() {
    setFamily(null);
    setSlug(null);
    setRid(null);
    setTab("supported");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="container-flow pb-20 pt-20">
      {/* 1 · 大类 */}
      <StepBlock index={1} title={dict.flow.step1} hint={dict.flow.hint1}>
        {families.map((item) => (
          <button
            key={item.id}
            type="button"
            data-selected={family === item.id}
            onClick={() => {
              setFamily(item.id);
              setSlug(null);
              setRid(null);
            }}
            className="option-pill"
          >
            <span className="option-radio" />
            <FamilyIcon id={item.id} className="size-5 text-amethyst-500" />
            <span className="flex-1 font-semibold">{item.name}</span>
          </button>
        ))}
      </StepBlock>

      {/* 2 · 操作系统：选完大类才出现 */}
      {family ? (
        <div ref={step2Ref} className="mt-28">
          <StepBlock
            index={2}
            title={dict.flow.step2}
            hint={dict.flow.hint2(familyProducts.length)}
          >
            {familyProducts.map((item) => (
              <button
                key={item.slug}
                type="button"
                data-selected={slug === item.slug}
                onClick={() => {
                  setSlug(item.slug);
                  setRid(null);
                  setTab("supported");
                }}
                className="option-pill"
              >
                <span className="option-radio" />
                <FamilyIcon id={item.family} className="size-5 text-amethyst-500" />
                <span className="flex-1 font-semibold">{item.name}</span>
              </button>
            ))}
          </StepBlock>
        </div>
      ) : null}

      {/* 3 · 版本：选完系统才出现 */}
      {product ? (
        <div ref={step3Ref} className="mt-28">
          <StepBlock
            index={3}
            title={dict.flow.step3}
            hint={dict.flow.hint3(product.releases.length)}
          >
            <div className="flex justify-center pb-2">
              <div className="segment" role="tablist" aria-label={dict.flow.step3}>
                {(
                  [
                    ["supported", dict.flow.supported, grouped.supported.length],
                    ["discontinued", dict.flow.discontinued, grouped.discontinued.length],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    data-active={tab === key}
                    onClick={() => setTab(key)}
                    className="segment-item"
                  >
                    {label}
                    <span className="segment-count">{count}</span>
                  </button>
                ))}
              </div>
            </div>

            {activeList.length ? (
              activeList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-selected={rid === item.id}
                  onClick={() => setRid(item.id)}
                  className="option-pill items-start"
                >
                  <span className="option-radio mt-1.5" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{versionLabel(locale, item.version)}</span>
                      {item.latest ? <span className="badge-latest">{dict.flow.latest}</span> : null}
                    </span>
                    <span className="mt-1.5 block text-[0.9375rem] leading-6 text-[#94a3b8]">
                      {[item.build, item.languageName, item.eol ? `${dict.release.eol} ${item.eol}` : null].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <p className="option-pill cursor-default justify-center text-ink-400">
                {dict.flow.emptyGroup}
              </p>
            )}
          </StepBlock>
        </div>
      ) : null}

      {/* 4 · 下载：选完版本才出现 */}
      {release ? (
        <div ref={step4Ref} className="mt-28">
          <StepBlock index={4} title={dict.flow.step4} hint={dict.flow.hint4}>
            <div className="download-card">
              <div className="px-5 pb-4 pt-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[0.9375rem] font-medium text-ink-400">{dict.release.filename}</p>
                    <p className="mt-1.5 break-all font-mono text-[1rem] leading-6 text-ink-900">
                      {release.filename}
                    </p>
                  </div>
                  <CopyButton value={release.filename} compact label={dict.release.copyName} />
                </div>
              </div>

              <dl>
                <div className="meta-row">
                  <dt>{dict.release.sha}</dt>
                  <dd>
                    {release.sha256 ? (
                      <span className="font-mono text-[0.875rem]">{release.sha256}</span>
                    ) : (
                      <span className="text-amber-600">{dict.release.shaMissing}</span>
                    )}
                  </dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.size}</dt>
                  <dd>{release.size}</dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.version}</dt>
                  <dd>
                    {release.version} · {release.build} · {release.channel}
                  </dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.arch}</dt>
                  <dd>
                    {release.arch} · {release.languageName}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-[#eff5fb] px-5 py-4">
                <p className="text-[1rem] font-bold text-amethyst-600">
                  {dict.flow.downloadLink} · {release.links.length}
                </p>
                <div className="mt-3 space-y-2">
                  {release.links.map((link) => (
                    <div
                      key={link.id}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border border-[#dcebf9] px-3.5 py-3",
                        link.status === "dead" && "opacity-60",
                      )}
                    >
                      <ProviderBadge provider={link.provider} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[1rem] font-semibold text-ink-900">
                            {link.providerName}
                          </span>
                          {link.requiresMembership ? (
                            <span className="rounded bg-amber-50 px-2 py-px text-[12px] font-semibold text-amber-700">
                              {dict.flow.membership}
                            </span>
                          ) : null}
                          <span className={cn("text-[11.5px]", statusTone[link.status])}>
                            {statusNames[locale][link.status]}
                          </span>
                        </span>
                        {link.accessCode ? (
                          <span className="mt-0.5 block text-[12.5px] text-ink-400">
                            {dict.flow.accessCode(link.accessCode)}
                          </span>
                        ) : null}
                      </span>
                      {link.status === "dead" ? (
                        <span className="shrink-0 text-[12px] font-medium text-ink-400">
                          {dict.flow.dead}
                        </span>
                      ) : (
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary shrink-0"
                        >
                          {dict.flow.open}
                          <ArrowUpRight className="size-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <a
                    href={release.official}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-amethyst-600 hover:underline"
                  >
                    {dict.release.officialPage}
                    <ExternalLink className="size-4" />
                  </a>
                  <Link
                    href={release.href}
                    className="inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-amethyst-600 hover:underline"
                  >
                    {dict.release.breadcrumb}
                    <ArrowUpRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          </StepBlock>
        </div>
      ) : null}

      {family ? (
        <div className="mt-14 flex justify-center">
          <button type="button" onClick={restart} className="btn-outline">
            <RotateCcw className="size-4" />
            {dict.flow.restart}
          </button>
        </div>
      ) : null}
    </div>
  );
}
