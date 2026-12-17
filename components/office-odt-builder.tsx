"use client";

import { useMemo, useState } from "react";
import { Download, ExternalLink, FileCode2, ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { OfficeOdtInfo, OfficeSeries } from "@/lib/office-types";
import { CopyButton } from "@/components/copy-button";

const CHANNELS = [
  "Current",
  "MonthlyEnterprise",
  "SemiAnnual",
  "SemiAnnualPreview",
  "PerpetualVL2024",
  "PerpetualVL2021",
  "PerpetualVL2019",
];

const LANGUAGES = [
  { id: "zh-cn", cn: "简体中文", en: "Chinese (Simplified)" },
  { id: "zh-tw", cn: "繁體中文", en: "Chinese (Traditional)" },
  { id: "en-us", cn: "English (US)", en: "English (US)" },
  { id: "ja-jp", cn: "日本語", en: "Japanese" },
  { id: "ko-kr", cn: "한국어", en: "Korean" },
  { id: "de-de", cn: "Deutsch", en: "German" },
  { id: "fr-fr", cn: "Français", en: "French" },
  { id: "es-es", cn: "Español", en: "Spanish" },
];

function defaultChannel(productId: string): string {
  if (productId.includes("2024Volume")) return "PerpetualVL2024";
  if (productId.includes("2021Volume")) return "PerpetualVL2021";
  if (productId.includes("2019Volume")) return "PerpetualVL2019";
  return "Current";
}

export function OfficeOdtBuilder({
  series,
  locale,
  odt,
}: {
  series: OfficeSeries[];
  locale: Locale;
  odt?: OfficeOdtInfo;
}) {
  const tr = (cn: string, en: string) => (locale === "cn" ? cn : en);
  const [seriesId, setSeriesId] = useState(series[0]?.id ?? "");
  const [productId, setProductId] = useState(series[0]?.editions[0]?.product_id ?? "");
  const [arch, setArch] = useState("64");
  const [language, setLanguage] = useState(locale === "cn" ? "zh-cn" : "en-us");
  const [channelOverride, setChannelOverride] = useState<string | null>(null);
  const [copiedHint, setCopiedHint] = useState(false);

  const currentSeries = useMemo(
    () => series.find((item) => item.id === seriesId) ?? series[0],
    [series, seriesId],
  );
  const currentEdition = useMemo(
    () =>
      currentSeries?.editions.find((item) => item.product_id === productId) ??
      currentSeries?.editions[0],
    [currentSeries, productId],
  );
  const channel = channelOverride ?? defaultChannel(currentEdition?.product_id ?? "");

  const xml = `<Configuration>
  <Add OfficeClientEdition="${arch}" Channel="${channel}">
    <Product ID="${currentEdition?.product_id ?? ""}">
      <Language ID="${language}" />
    </Product>
  </Add>
  <Display Level="None" AcceptEULA="TRUE" />
</Configuration>
`;

  const chooseSeries = (id: string) => {
    setSeriesId(id);
    const next = series.find((item) => item.id === id);
    const first = next?.editions[0];
    if (first) setProductId(first.product_id);
    setChannelOverride(null);
    setCopiedHint(false);
  };

  const chooseEdition = (id: string) => {
    setProductId(id);
    setChannelOverride(null);
  };

  const downloadXml = () => {
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `office-config-${currentEdition?.product_id ?? "office"}-${arch}-${language}.xml`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setCopiedHint(true);
    window.setTimeout(() => setCopiedHint(false), 1800);
  };

  return (
    <section id="office-odt" className="rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgba(79,60,190,0.06)] md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amethyst-500">
            {tr("现代架构 · 2016 至今", "Modern C2R · 2016 onward")}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-ink-900">
            {tr("官方 ODT 部署配置生成器", "Official ODT configuration builder")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-600">
            {tr(
              "选择版本与产品后生成微软官方 Office 部署工具（ODT）可用的 configuration.xml。安装包由 ODT 直接从微软服务器下载，本站不保存、不拼接任何零售版死链。",
              "Pick a series and edition to generate a configuration.xml for Microsoft's Office Deployment Tool (ODT). ODT downloads directly from Microsoft servers; this site stores no dead retail links.",
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {odt ? (
            <a
              href={odt.url}
              className="inline-flex items-center gap-1.5 rounded-full bg-amethyst-500 px-3.5 py-2 font-semibold text-white hover:bg-amethyst-600"
            >
              <Download className="size-3.5" />
              {tr("直接下载官方 ODT", "Direct download official ODT")}
              <span className="font-normal text-amethyst-100">
                v{odt.version} · {(odt.size_bytes / 1048576).toFixed(1)} MB
              </span>
            </a>
          ) : null}
          <a
            href={locale === "cn" ? "https://www.microsoft.com/zh-cn/download/details.aspx?id=49117" : "https://www.microsoft.com/en-us/download/details.aspx?id=49117"}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-amethyst-200 bg-amethyst-50 px-3 py-1.5 font-semibold text-amethyst-600 hover:border-amethyst-400"
          >
            {tr("微软 ODT 下载页", "Microsoft ODT page")} <ExternalLink className="size-3.5" />
          </a>
          <a
            href="https://config.office.com/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-semibold text-ink-600 hover:border-amethyst-300 hover:text-amethyst-600"
          >
            {tr("微软在线配置工具", "Microsoft Config.Office")} <ExternalLink className="size-3.5" />
          </a>
        </div>
      </div>

      {odt ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-amethyst-100 bg-amethyst-50/50 px-3.5 py-2.5 text-xs text-ink-600">
          <span className="font-semibold text-ink-900">{odt.filename}</span>
          <span>
            {tr("SHA-256", "SHA-256")}：
            <span className="break-all font-mono text-[0.72rem] text-ink-700">{odt.sha256}</span>
          </span>
          <CopyButton value={odt.sha256} label={tr("复制校验码", "Copy hash")} compact />
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        {series.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => chooseSeries(item.id)}
            aria-pressed={seriesId === item.id}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
              seriesId === item.id
                ? "border-amethyst-500 bg-amethyst-500 text-white"
                : "border-line bg-white text-ink-600 hover:border-amethyst-300 hover:text-amethyst-600"
            }`}
          >
            {locale === "cn" ? item.series : item.series_en ?? item.series}
          </button>
        ))}
      </div>

      <p className="mt-3 text-sm text-ink-600">
        {locale === "cn" ? currentSeries?.tagline : currentSeries?.tagline_en ?? currentSeries?.tagline}
      </p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="min-w-0 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-ink-600">
              {tr("产品 / 版本", "Product / edition")}
            </span>
            <select
              value={currentEdition?.product_id ?? ""}
              onChange={(event) => chooseEdition(event.target.value)}
              className="w-full min-w-0 rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm font-medium text-ink-900 outline-none focus:border-amethyst-400 focus:ring-2 focus:ring-amethyst-100"
            >
              {currentSeries?.editions.map((edition) => (
                <option key={edition.product_id} value={edition.product_id}>
                  {locale === "cn" ? edition.name : edition.name_en ?? edition.name} — {edition.product_id}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink-600">{tr("架构", "Architecture")}</span>
              <select
                value={arch}
                onChange={(event) => setArch(event.target.value)}
                className="w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-amethyst-400"
              >
                <option value="64">64-bit</option>
                <option value="32">32-bit</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink-600">{tr("语言", "Language")}</span>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
                className="w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-amethyst-400"
              >
                {LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {locale === "cn" ? item.cn : item.en} ({item.id})
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink-600">{tr("更新通道", "Channel")}</span>
              <select
                value={channel}
                onChange={(event) => setChannelOverride(event.target.value)}
                className="w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-amethyst-400"
              >
                {CHANNELS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-xl border border-amethyst-200 bg-amethyst-50/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-ink-600">{tr("Product ID", "Product ID")}</p>
                <p className="mt-0.5 font-mono text-base font-bold text-amethyst-700">
                  {currentEdition?.product_id}
                </p>
              </div>
              <CopyButton
                value={currentEdition?.product_id ?? ""}
                label={tr("复制 ID", "Copy ID")}
              />
            </div>
            <p className="mt-2 text-xs leading-5 text-ink-600">
              {tr(
                "产品 ID 必须与授权类型匹配；选错 ID 会导致无法激活。批量授权（Volume）版本通常使用对应的 PerpetualVL 通道。",
                "The Product ID must match your licence type; the wrong ID cannot activate. Volume editions normally use the matching PerpetualVL channel.",
              )}
            </p>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-line bg-[#17142d] p-4 text-slate-100">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-amethyst-200">
              <FileCode2 className="size-4" /> configuration.xml
            </span>
            <div className="flex items-center gap-2">
              <CopyButton
                value={xml}
                label={tr("复制 XML", "Copy XML")}
                className="border-amethyst-400/50 bg-amethyst-400/15 text-amethyst-100 hover:border-amethyst-300 hover:bg-amethyst-400/30"
              />
              <button
                type="button"
                onClick={downloadXml}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amethyst-400/50 bg-amethyst-400/15 px-2.5 py-1.5 text-xs font-semibold text-amethyst-100 hover:bg-amethyst-400/25"
              >
                <Download className="size-3.5" />
                {tr("下载", "Download")}
              </button>
            </div>
          </div>
          <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[0.8rem] leading-6 text-slate-200">
            {xml}
          </pre>
          <p className="mt-3 text-xs text-amber-200">
            {copiedHint ? tr("已开始下载 XML", "XML download started") : tr("XML 仅生成在本地浏览器，不会上传。", "The XML is generated locally in your browser.")}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-3 border-t border-line pt-5 text-sm text-ink-600 md:grid-cols-3">
        <div className="rounded-xl bg-amethyst-50/60 p-3.5">
          <p className="font-bold text-ink-900">1. {tr("下载并解压 ODT", "Download and extract ODT")}</p>
          <p className="mt-1 text-xs leading-5">
            {tr("从微软官方页面下载 Office Deployment Tool，解压到任意空目录。", "Get the Office Deployment Tool from Microsoft and extract it to an empty folder.")}
          </p>
        </div>
        <div className="rounded-xl bg-amethyst-50/60 p-3.5">
          <p className="font-bold text-ink-900">2. {tr("保存 configuration.xml", "Save configuration.xml")}</p>
          <p className="mt-1 text-xs leading-5">
            {tr("把上方生成的配置保存到与 setup.exe 同一目录。", "Save the generated configuration next to setup.exe.")}
          </p>
        </div>
        <div className="rounded-xl bg-amethyst-50/60 p-3.5">
          <p className="font-bold text-ink-900">3. {tr("官方工具下载 / 安装", "Download / install with ODT")}</p>
          <p className="mt-1 font-mono text-[0.72rem] leading-5 text-ink-900">
            setup.exe /download configuration.xml
            <br />
            setup.exe /configure configuration.xml
          </p>
        </div>
      </div>
      <p className="mt-4 flex items-start gap-1.5 text-xs leading-5 text-ink-600">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        {tr(
          "ODT 只从微软官方服务器下载文件，不经过任何第三方镜像；Office 2016 已停止支持，建议优先选择 2024 / LTSC 2024 或 Microsoft 365。",
          "ODT downloads only from Microsoft servers and never touches third-party mirrors. Office 2016 is end of support; prefer 2024 / LTSC 2024 or Microsoft 365.",
        )}
      </p>
    </section>
  );
}