/**
 * 一次性补丁脚本：把「首页筛选流版本步两级分段 + 代号副标题」和「发行版真实品牌图标」落进源码。
 * 只做精确字符串替换，任何锚点没匹配上就退出非零，避免改坏。
 */
import { readFileSync, writeFileSync } from "node:fs";

const SLUGS = {
  ubuntu: ["ubuntu", "#E95420"],
  debian: ["debian", "#A80030"],
  fedora: ["fedora", "#51A2DA"],
  archlinux: ["archlinux", "#1793D1"],
  rockylinux: ["rockylinux", "#10B981"],
  opensuse: ["opensuse", "#73BA25"],
  linuxmint: ["linuxmint", "#86BE43"],
  almalinux: ["almalinux", "#0F4266"],
  kalilinux: ["kalilinux", "#557C94"],
  deepin: ["deepin", "#007CFF"],
  centos: ["centos", "#262577"],
  alpinelinux: ["alpinelinux", "#0D597F"],
};

function must(cond, msg) {
  if (!cond) {
    console.error(`[patch] FAILED: ${msg}`);
    process.exit(1);
  }
}

function patch(file, pairs) {
  let text = readFileSync(file, "utf8");
  for (const [name, from, to] of pairs) {
    must(text.includes(from), `${file} · 找不到锚点 ${name}`);
    text = text.split(from).join(to);
  }
  writeFileSync(file, text);
  console.log(`[patch] ok ${file}`);
}

/* ---------- 1 · 品牌图标：从 Simple Icons 拉路径，写 brand-marks.ts ---------- */

async function writeBrandMarks() {
  const entries = [];
  for (const [key, [slug, color]] of Object.entries(SLUGS)) {
    const res = await fetch(`https://cdn.jsdelivr.net/npm/simple-icons@13/icons/${slug}.svg`);
    must(res.ok, `下载 ${slug}.svg 失败 (${res.status})`);
    const svg = await res.text();
    const m = svg.match(/<path[^>]*\sd="([^"]+)"/);
    must(m, `${slug}.svg 里没有 path`);
    entries.push(`  ${key}: {\n    color: "${color}",\n    d: "${m[1]}",\n  },`);
  }
  const body = `/* 品牌图形：Simple Icons 官方单色路径 + 品牌色，Linux 发行版不再统一回落 Tux */\n\nexport type BrandMark = { d: string; color: string };\n\nexport const brandMarks: Record<string, BrandMark> = {\n${entries.join("\n")}\n};\n`;
  writeFileSync("components/brand-marks.ts", body);
  console.log(`[patch] ok components/brand-marks.ts (${entries.length} 个品牌)`);
}

/* ---------- 2 · ProductMark 用品牌色，并绕开全局 svg color 规则 ---------- */

function writeProductIcon() {
  const old = readFileSync("components/product-icon.tsx", "utf8");
  const tux = old.match(/const TUX =\s*"([^"]+)"/);
  const office = old.match(/const OFFICE =\s*"([^"]+)"/);
  must(tux, "取不到 TUX 路径");
  must(office, "取不到 OFFICE 路径");

  const file = `import { cn } from "@/lib/utils";
import { brandMarks } from "./brand-marks";
import { WindowsMark } from "./logo";

/* 品牌图形取自 Simple Icons 的官方单色路径，颜色用 path 的 fill 写死品牌色：
   这样不会被全局 svg color 规则（svg.shrink-0[fill="currentColor"]）改成主题紫 */

const TUX =
  "${tux[1]}";

const OFFICE =
  "${office[1]}";

/** 产品 slug → brand-marks 里的键；没收录的（如 openEuler）回落到 Tux */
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
  "alpine-linux": "alpinelinux",
};

const WINDOWS_SLUGS = new Set(["windows-10", "windows-11", "windows-server", "windows-server-2008"]);

export function ProductMark({
  slug,
  family,
  className = "size-7",
}: {
  slug?: string;
  family?: string;
  className?: string;
}) {
  if (slug && WINDOWS_SLUGS.has(slug)) {
    return <WindowsMark className={cn("shrink-0", className)} />;
  }

  const brandKey = slug ? slugToBrand[slug] : undefined;
  const brand = brandKey ? brandMarks[brandKey] : undefined;
  if (brand) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn("shrink-0", className)} aria-hidden="true">
        <path d={brand.d} fill={brand.color} />
      </svg>
    );
  }

  const isOffice = slug === "office-2021" || slug === "office-ltsc-2024";
  const path = isOffice || family === "office" ? OFFICE : TUX;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("shrink-0", className)}
      style={{ color: isOffice || family === "office" ? "#d83b01" : "#333333" }}
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
`;
  writeFileSync("components/product-icon.tsx", file);
  console.log("[patch] ok components/product-icon.tsx");
}

/* ---------- 3 · 首页筛选流：版本步两级分段 + 代号副标题 ---------- */

function patchFlowSteps() {
  const newEos = `/** 版本副标题只给绝对日期，不算“还剩几年”，页面不会随日期漂移 */
function eosLine(locale: Locale, eol: string | null): string {
  if (!eol) return "";
  const end = new Date(\`\${eol}T00:00:00Z\`);
  if (Number.isNaN(end.getTime())) return "";
  const dateText = new Intl.DateTimeFormat(locale === "cn" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  }).format(end);
  if (end.getTime() < Date.now()) {
    return locale === "cn" ? \`已于 \${dateText} 停止支持\` : \`EOS \${dateText}\`;
  }
  return locale === "cn" ? \`支持至 \${dateText}\` : \`Supported until \${dateText}\`;
}
`;

  const file = "components/flow-steps.tsx";
  let text = readFileSync(file, "utf8");
  const out = text.replace(
    /\/\*\* 版本副标题：[^\n]*\nfunction eosLine\(locale: Locale, eol: string \| null\): string \{[\s\S]*?\n\}\n/,
    newEos,
  );
  must(out !== text, "eosLine 替换失败");
  writeFileSync(file, out);

  patch(file, [
    [
      "FlowRelease.codename",
      "  build: string;\n  channel: string;\n",
      "  build: string;\n  channel: string;\n  codename?: string | null;\n",
    ],
    [
      "VersionGroup.channel",
      "  build: string;\n  supportStatus: FlowRelease[\"supportStatus\"];\n",
      "  build: string;\n  channel: string;\n  codename: string | null;\n  supportStatus: FlowRelease[\"supportStatus\"];\n",
    ],
    [
      "groupVersions.channel",
      "      build: release.build,\n      supportStatus: release.supportStatus,\n",
      "      build: release.build,\n      channel: release.channel,\n      codename: release.codename ?? null,\n      supportStatus: release.supportStatus,\n",
    ],
    [
      "chan state",
      "  const [tab, setTab] = useState<\"supported\" | \"discontinued\">(\"supported\");\n",
      "  const [tab, setTab] = useState<\"supported\" | \"discontinued\">(\"supported\");\n  const [chan, setChan] = useState<string | null>(null);\n",
    ],
    [
      "channel tabs",
      "  const activeGroups = product ? grouped[tab] : [];\n",
      "  const activeGroups = product ? grouped[tab] : [];\n  /** 版本再按频道分段：Ubuntu 是 LTS / Interim，Debian 是 stable / oldstable / testing ... */\n  const channelTabs = Array.from(new Set(activeGroups.map((g) => g.channel).filter(Boolean)));\n  const chanKey = chan && channelTabs.includes(chan) ? chan : null;\n  const visibleGroups = chanKey ? activeGroups.filter((g) => g.channel === chanKey) : activeGroups;\n  const chanLabel = (value: string) =>\n    value.length <= 4 ? value.toUpperCase() : value.charAt(0).toUpperCase() + value.slice(1);\n"
    ],
    [
      "channel chips",
      "            {activeGroups.length ? (\n              activeGroups.map((group) => (",
      "            {channelTabs.length > 1 && activeGroups.length > 1 ? (\n              <div className=\"flex flex-wrap justify-center pb-2\">\n                <div className=\"segment\" role=\"tablist\" aria-label={dict.flow.step3}>\n                  <button\n                    type=\"button\"\n                    role=\"tab\"\n                    aria-selected={chanKey === null}\n                    data-active={chanKey === null}\n                    onClick={() => setChan(null)}\n                    className=\"segment-item\"\n                  >\n                    {locale === \"cn\" ? \"全部\" : \"All\"}\n                    <span className=\"segment-count\">{activeGroups.length}</span>\n                  </button>\n                  {channelTabs.map((value) => (\n                    <button\n                      key={value}\n                      type=\"button\"\n                      role=\"tab\"\n                      aria-selected={chanKey === value}\n                      data-active={chanKey === value}\n                      onClick={() => setChan(value)}\n                      className=\"segment-item\"\n                    >\n                      {chanLabel(value)}\n                      <span className=\"segment-count\">\n                        {activeGroups.filter((g) => g.channel === value).length}\n                      </span>\n                    </button>\n                  ))}\n                </div>\n              </div>\n            ) : null}\n\n            {visibleGroups.length ? (\n              visibleGroups.map((group) => ("
    ],
    [
      "codename subtitle",
      "                    <span className=\"mt-1.5 block text-[0.9375rem] leading-6 text-ink-400\">\n                      {eosLine(locale, group.eol)}\n                    </span>",
      "                    <span className=\"mt-1.5 block text-[0.9375rem] leading-6 text-ink-400\">\n                      {group.codename || eosLine(locale, group.eol)}\n                    </span>",
    ],
  ]);
}

function patchHomeScreen() {
  patch("components/home-screen.tsx", [
    [
      "codename passthrough",
      "        channel: release.channel,\n",
      "        channel: release.channel,\n        codename: release.codename ?? null,\n",
    ],
  ]);
}

await writeBrandMarks();
writeProductIcon();
patchFlowSteps();
patchHomeScreen();
console.log("[patch] done");
