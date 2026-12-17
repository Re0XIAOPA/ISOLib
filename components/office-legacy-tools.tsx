"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, FileSearch, Hash, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { OfficeLegacyEntry } from "@/lib/office-types";
import { HASH_WORKER_CODE } from "@/lib/hash-worker";
import { CopyButton } from "@/components/copy-button";

function formatSize(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 2)} ${units[unit]}`;
}

function normalizeHash(value: string): string {
  return value.trim().replace(/\s+/g, "").replace(/^0x/i, "").toLowerCase();
}

export function OfficeLegacyTools({
  legacy,
  locale,
}: {
  legacy: OfficeLegacyEntry[];
  locale: Locale;
}) {
  const tr = (cn: string, en: string) => (locale === "cn" ? cn : en);
  const [seriesFilter, setSeriesFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [expected, setExpected] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [digests, setDigests] = useState<{ sha1: string; sha256: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const workerRef = useRef<Worker | null>(null);
  const verifierRef = useRef<HTMLDivElement | null>(null);

  const seriesList = useMemo(
    () => Array.from(new Set(legacy.map((entry) => entry.series))),
    [legacy],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return legacy.filter((entry) => {
      if (seriesFilter !== "all" && entry.series !== seriesFilter) return false;
      if (!q) return true;
      const haystack = [
        entry.series,
        entry.series_en ?? "",
        entry.edition,
        entry.edition_en ?? "",
        entry.filename,
        entry.language,
        entry.language_en ?? "",
        entry.sha1,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [legacy, query, seriesFilter]);

  const startHash = (file: File) => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setError("");
    setDigests(null);
    setBusy(true);
    setProgress(file.size > 0 ? { loaded: 0, total: file.size } : null);

    try {
      const blob = new Blob([HASH_WORKER_CODE], { type: "text/javascript" });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      URL.revokeObjectURL(url);
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent) => {
        const data = event.data as
          | { type: "progress"; loaded: number; total: number }
          | { type: "done"; sha1: string; sha256: string }
          | { type: "error"; message: string };
        if (data.type === "progress") {
          setProgress({ loaded: data.loaded, total: data.total });
        } else if (data.type === "done") {
          setDigests({ sha1: data.sha1, sha256: data.sha256 });
          setProgress({ loaded: file.size, total: file.size });
          setBusy(false);
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
        } else if (data.type === "error") {
          setError(data.message);
          setBusy(false);
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
        }
      };
      worker.onerror = (event) => {
        setError(event.message || tr("本地哈希计算失败", "Local hash calculation failed"));
        setBusy(false);
      };
      worker.postMessage({ file });
    } catch {
      setError(tr("当前浏览器无法创建本地计算线程，请更换现代浏览器重试。", "This browser cannot start a local worker. Please try a modern browser."));
      setBusy(false);
    }
  };

  const onFileChange = (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setFileSize(file.size);
    startHash(file);
  };

  const normalizedExpected = normalizeHash(expected);
  const expectedAlgo =
    normalizedExpected.length === 40
      ? "sha1"
      : normalizedExpected.length === 64
        ? "sha256"
        : null;
  const expectedValid = Boolean(expectedAlgo && /^[0-9a-f]+$/.test(normalizedExpected));
  const actual = expectedValid && expectedAlgo && digests ? digests[expectedAlgo] : "";
  const matched = Boolean(actual && normalizedExpected && actual === normalizedExpected);
  const percent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.loaded / progress.total) * 100))
      : digests
        ? 100
        : 0;

  const useHashForVerify = (sha1: string) => {
    setExpected(sha1);
    window.setTimeout(() => {
      verifierRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  return (
    <div className="space-y-6">
      <section
        id="office-legacy"
        className="rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgba(79,60,190,0.06)] md:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">
              {tr("经典 MSI · 2007 / 2010 / 2013", "Classic MSI · 2007 / 2010 / 2013")}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-ink-900">
              {tr("历史元数据与校验值库", "Legacy metadata & checksum archive")}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-600">
              {tr(
                "微软已停止分发这些版本。这里只收录文件名、版本、语言、架构、大小与历史 SHA-1 校验值，不提供任何下载链接或第三方镜像；请通过你合法持有的渠道获取文件后，用下方本地校验工具核对真伪。",
                "Microsoft no longer distributes these releases. Only file name, edition, language, architecture, size and historic SHA-1 values are listed — no download links or third-party mirrors. Obtain the file through a channel you are licensed to use, then verify it with the local tool below.",
              )}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-800">
            <p className="inline-flex items-center gap-1.5 font-bold">
              <ShieldAlert className="size-4" /> {tr("不提供第三方下载", "No third-party downloads")}
            </p>
            <p className="mt-1">
              {tr("SHA-1 仅作历史原版比对参考，不再作为现代安全强度标准。", "SHA-1 is only a historic reference, not a modern security strength.")}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSeriesFilter("all")}
            aria-pressed={seriesFilter === "all"}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
              seriesFilter === "all"
                ? "border-amethyst-500 bg-amethyst-500 text-white"
                : "border-line bg-white text-ink-600 hover:border-amethyst-300 hover:text-amethyst-600"
            }`}
          >
            {tr("全部", "All")} ({legacy.length})
          </button>
          {seriesList.map((series) => (
            <button
              key={series}
              type="button"
              onClick={() => setSeriesFilter(series)}
              aria-pressed={seriesFilter === series}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                seriesFilter === series
                  ? "border-amethyst-500 bg-amethyst-500 text-white"
                  : "border-line bg-white text-ink-600 hover:border-amethyst-300 hover:text-amethyst-600"
              }`}
            >
              {series} ({legacy.filter((entry) => entry.series === series).length})
            </button>
          ))}
          <label className="ml-auto flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 sm:max-w-xs">
            <FileSearch className="size-4 shrink-0 text-ink-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tr("搜索文件名 / 版本 / 语言…", "Search filename / edition / language…")}
              className="w-full bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400"
            />
          </label>
        </div>

        {filtered.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-400">
            {tr("没有匹配的历史版本条目。", "No matching legacy entries.")}
          </p>
        ) : (
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {filtered.map((entry) => (
              <article
                key={`${entry.series}-${entry.filename}`}
                className="rounded-xl border border-line bg-[#fcfbff] p-4"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  <span className="rounded-full bg-amethyst-100 px-2.5 py-1 text-amethyst-700">{entry.series}</span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-ink-600 ring-1 ring-line">{entry.arch}</span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-ink-600 ring-1 ring-line">
                    {locale === "cn" ? entry.language : entry.language_en ?? entry.language}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-ink-600 ring-1 ring-line">
                    {entry.size}
                  </span>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-ink-900">
                  {locale === "cn" ? entry.edition : entry.edition_en ?? entry.edition}
                </h3>
                <p className="mt-1 break-all font-mono text-xs leading-5 text-ink-600">{entry.filename}</p>
                <p className="mt-1.5 text-xs leading-5 text-ink-600">
                  {locale === "cn" ? entry.note : entry.note_en ?? entry.note}
                </p>
                <div className="mt-3 rounded-lg border border-line bg-white p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.7rem] font-bold uppercase tracking-wide text-ink-400">SHA-1</span>
                    <CopyButton value={entry.sha1} label={tr("复制", "Copy")} compact />
                  </div>
                  <p className="mt-1 break-all font-mono text-[0.78rem] leading-5 text-ink-900">{entry.sha1}</p>
                </div>
                <button
                  type="button"
                  onClick={() => useHashForVerify(entry.sha1)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amethyst-200 bg-amethyst-50 px-3 py-1.5 text-xs font-semibold text-amethyst-700 transition hover:border-amethyst-400 hover:bg-amethyst-100"
                >
                  <Hash className="size-3.5" />
                  {tr("用此哈希校验本地文件", "Verify a local file with this hash")}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section
        id="hash-verifier"
        ref={verifierRef}
        className="scroll-mt-24 rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_rgba(79,60,190,0.06)] md:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-600">
              {tr("纯本地计算 · 文件不上传", "100% local · no upload")}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-ink-900">
              {tr("本地文件 SHA-1 / SHA-256 校验工具", "Local file SHA-1 / SHA-256 verifier")}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-600">
              {tr(
                "选择本地 ISO / IMG / 安装包，浏览器会分块读取并同时计算 SHA-1 与 SHA-256，整个文件留在你的设备上，不会上传到服务器。",
                "Choose a local ISO, IMG or installer. The browser reads it in chunks and computes both SHA-1 and SHA-256 locally; nothing is uploaded.",
              )}
            </p>
          </div>
          <ShieldCheck className="size-10 shrink-0 text-emerald-500" />
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-xl border border-dashed border-amethyst-300 bg-amethyst-50/50 p-4">
            <label className="block cursor-pointer">
              <span className="block text-sm font-bold text-ink-900">
                {tr("选择本地文件", "Select a local file")}
              </span>
              <span className="mt-1 block text-xs leading-5 text-ink-600">
                {tr("支持任意大小文件，按 4 MB 分块在后台线程计算。", "Any file size; processed in 4 MB chunks inside a background worker.")}
              </span>
              <input
                type="file"
                onChange={(event) => onFileChange(event.target.files?.[0])}
                className="mt-3 block w-full cursor-pointer rounded-lg border border-line bg-white px-3 py-2 text-xs text-ink-600 file:mr-3 file:rounded-md file:border-0 file:bg-amethyst-500 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-amethyst-600"
              />
            </label>

            {fileName ? (
              <div className="mt-4 text-xs leading-5 text-ink-600">
                <p className="break-all font-semibold text-ink-900">{fileName}</p>
                <p className="mt-0.5 font-mono">{formatSize(fileSize)}</p>
                {busy ? (
                  <div className="mt-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-line">
                      <div
                        className="h-full rounded-full bg-amethyst-500 transition-[width] duration-150"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="mt-1.5 font-mono text-[0.7rem] text-amethyst-600">
                      {tr("计算中", "Hashing")} {percent}%{progress ? ` · ${formatSize(progress.loaded)} / ${formatSize(progress.total)}` : ""}
                    </p>
                  </div>
                ) : null}
                {error ? <p className="mt-2 text-rose-600">{error}</p> : null}
              </div>
            ) : null}
          </div>

          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink-600">
                {tr("对比目标哈希（SHA-1 40 位或 SHA-256 64 位）", "Expected hash (40-char SHA-1 or 64-char SHA-256)")}
              </span>
              <textarea
                value={expected}
                onChange={(event) => setExpected(event.target.value)}
                rows={3}
                spellCheck={false}
                placeholder={tr("在这里粘贴历史校验值或任意 SHA-1 / SHA-256…", "Paste a legacy checksum or any SHA-1 / SHA-256…")}
                className="w-full resize-y rounded-xl border border-line bg-white px-3 py-2.5 font-mono text-xs leading-5 text-ink-900 outline-none focus:border-amethyst-400 focus:ring-2 focus:ring-amethyst-100"
              />
            </label>

            {digests ? (
              <div className="space-y-2">
                {(["sha1", "sha256"] as const).map((algo) => (
                  <div key={algo} className="rounded-xl border border-line bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.7rem] font-bold uppercase tracking-wide text-ink-400">
                        {algo === "sha1" ? "SHA-1" : "SHA-256"}
                      </span>
                      <CopyButton value={digests[algo]} label={tr("复制", "Copy")} compact />
                    </div>
                    <p className="mt-1 break-all font-mono text-xs leading-5 text-ink-900">{digests[algo]}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-400">
                {busy
                  ? tr("正在计算文件哈希，请保持页面打开…", "Calculating hashes, please keep this tab open…")
                  : tr("选择文件后会在这里显示 SHA-1 和 SHA-256。", "Select a file to see its SHA-1 and SHA-256 here.")}
              </p>
            )}

            {expected.trim() ? (
              !expectedValid ? (
                <p className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  <ShieldAlert className="size-4" />
                  {tr("哈希格式不正确：应为 40 位 SHA-1 或 64 位 SHA-256（仅十六进制）。", "Invalid hash: expected 40 hex chars (SHA-1) or 64 hex chars (SHA-256).")}
                </p>
              ) : digests ? (
                matched ? (
                  <p className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="size-4" />
                    {tr(`校验通过：${expectedAlgo === "sha1" ? "SHA-1" : "SHA-256"} 一致`, `Verified: ${expectedAlgo === "sha1" ? "SHA-1" : "SHA-256"} matches`)}
                  </p>
                ) : (
                  <p className="inline-flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
                    <XCircle className="size-4 mt-0.5 shrink-0" />
                    {tr(
                      `不匹配：文件的 ${expectedAlgo === "sha1" ? "SHA-1" : "SHA-256"} 与目标值不一致，请勿使用该文件或核对版本。`,
                      `Mismatch: the file's ${expectedAlgo === "sha1" ? "SHA-1" : "SHA-256"} does not match. Do not use it until you verify the version/source.`,
                    )}
                  </p>
                )
              ) : (
                <p className="text-xs text-ink-600">
                  {tr("已识别目标哈希，等待本地文件计算完成后自动比对。", "Target hash recognised; it will be compared once hashing finishes.")}
                </p>
              )
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}