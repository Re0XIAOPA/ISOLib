/**
 * 一次性迁移脚本：把 data/ 下平铺的 products.json / products.en.json / releases.json / links.json
 * 拆成 data/catalog/<family>/<product>/product.json + versions/<version>.json，并生成各层 README。
 * 迁移后旧的平铺 JSON 可删除（git 历史里仍可找回）。
 */
const fs = require("fs");
const path = require("path");

const root = process.cwd();
const dataDir = path.join(root, "data");
const catalogDir = path.join(dataDir, "catalog");
const siteDir = path.join(dataDir, "site");

const products = JSON.parse(fs.readFileSync(path.join(dataDir, "products.json"), "utf8"));
const productsEn = JSON.parse(fs.readFileSync(path.join(dataDir, "products.en.json"), "utf8"));
const releases = JSON.parse(fs.readFileSync(path.join(dataDir, "releases.json"), "utf8"));
const links = JSON.parse(fs.readFileSync(path.join(dataDir, "links.json"), "utf8"));
const providers = JSON.parse(fs.readFileSync(path.join(dataDir, "providers.json"), "utf8"));
const faq = JSON.parse(fs.readFileSync(path.join(dataDir, "faq.json"), "utf8"));
const changelog = JSON.parse(fs.readFileSync(path.join(dataDir, "changelog.json"), "utf8"));

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
};

const versionFolder = (version) => {
  const slug = String(version)
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9.-]/g, "")
    .replace(/\.+/g, ".")
    .replace(/-+/g, "-")
    .replace(/^[-.]|[-.]$/g, "");
  if (slug) return slug;
  // 纯中文版本名（例如「滚动版」）无法直接做目录名，用固定英文标识
  if (String(version).includes("滚动")) return "rolling";
  return "current";
};

const linksByRelease = {};
for (const link of links) (linksByRelease[link.release_id] ||= []).push(link);

// 站点级数据独立放置，避免和系统目录混在一起
fs.mkdirSync(siteDir, { recursive: true });
write(path.join(siteDir, "providers.json"), providers);
write(path.join(siteDir, "faq.json"), faq);
write(path.join(siteDir, "changelog.json"), changelog);

const familyInfo = {
  windows: { label: "Windows", desc: "Windows 11 / 10 / Server" },
  linux: { label: "Linux", desc: "Ubuntu / Debian / Rocky / Fedora / Arch" },
  office: { label: "Office", desc: "Office 2021 / LTSC 2024" },
};

const exampleLink = {
  provider: "123",
  url: "https://www.123pan.com/s/xxxx",
  access_code: "abcd",
  status: "active",
  requires_membership: false,
  note: "免登录下载，单文件 5.9 GB。",
  last_checked_at: "2026-12-14T06:25:00+08:00",
};

function productReadme(product, versions) {
  const first = versions[0];
  const exampleVariant = first?.variants?.[0];
  return `# ${product.name}

${product.tagline}

- 家族：\`${product.family}\`
- 厂商：${product.vendor}
- 官方页面：${product.official_url}
- 版本目录：${versions.map((v) => `\`versions/${v.file}.json\`（${v.version}）`).join("、") || "暂无"}

## 目录约定

\`\`\`text
${product.family}/${product.slug}/
├── product.json          # 这个系统的元信息（名称、简介、厂商、标签）
├── README.md             # 当前文件
└── versions/
    └── <version>.json    # 一个版本一个文件，语言 / 架构 / 版本类型写在 variants 里
\`\`\`

一个版本文件对应「产品 + 版本号」，例如 Windows 11 的 \`25h2.json\`。同一版本下的
简体中文 / 英文 / x64 / Arm64 / 消费者版 / 商业版，都作为 \`variants\` 数组的元素，
不再为每种语言、每种架构单独建文件夹——否则 15 个版本会膨胀成几十个目录，改一个字段要翻很多层。

## 新增一个语言或架构

在对应版本文件的 \`variants\` 里追加一项即可。示例（节选自 \`versions/${first?.file ?? "25h2"}.json\`）：

\`\`\`json
{
  "version": "${first?.version ?? "25H2"}",
  "build": "${first?.build ?? "26200"}",
  "channel": "${first?.channel ?? "GAC"}",
  "support_status": "supported",
  "release_date": "${first?.release_date ?? "2025-09-30"}",
  "eol": "${first?.eol ?? "2027-10-12"}",
  "variants": [
    {
      "id": "${exampleVariant?.id ?? `${product.slug}-25h2-zh-cn-x64`}",
      "edition": "${exampleVariant?.edition ?? "Multi-Edition"}",
      "language": "${exampleVariant?.language ?? "zh-CN"}",
      "language_name": "${exampleVariant?.language_name ?? "简体中文"}",
      "arch": "${exampleVariant?.arch ?? "x64"}",
      "filename": "${exampleVariant?.filename ?? "example.iso"}",
      "size_bytes": ${exampleVariant?.size_bytes ?? 5900000000},
      "sha256": ${exampleVariant?.sha256 ? JSON.stringify(exampleVariant.sha256) : "null"},
      "sha1": null,
      "latest": ${exampleVariant?.latest ? "true" : "false"},
      "official_url": "${exampleVariant?.official_url ?? product.official_url}",
      "notes": "安装前请核对校验码；这里写这一条镜像的注意事项。",
      "links": []
    }
  ]
}
\`\`\`

再往这一项的 \`links\` 里加下载来源：

\`\`\`json
${JSON.stringify(exampleLink, null, 2)}
\`\`\`

## 字段说明

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| \`version\` | 是 | 展示用版本号，例如 \`25H2\`、\`24.04 LTS\`、\`滚动版\` |
| \`build\` | 是 | 内部构建号，例如 \`26200\`、\`24.04.5.1\` |
| \`channel\` | 是 | 发布通道：\`GAC\` / \`LTSC\` / \`LTS\` / \`Stable\` / \`Rolling\` |
| \`support_status\` | 是 | \`supported\` 或 \`discontinued\`，决定页面上的分组 |
| \`release_date\` | 是 | ISO 发布日期，\`YYYY-MM-DD\` |
| \`eol\` | 否 | 支持终止日期；没有明确期限的填 \`null\` |
| \`variants[].id\` | 是 | 全局唯一，发布页 URL 用它，命名规则见下 |
| \`variants[].edition\` | 是 | 版本类型，例如 \`Multi-Edition\`、\`ProPlus (Volume)\` |
| \`variants[].language\` | 是 | BCP 47 语言代码，例如 \`zh-CN\`、\`en-US\`；多语言包用 \`mul\` |
| \`variants[].language_name\` | 是 | 中文展示名，例如 \`简体中文\`、\`多语言（含中文）\` |
| \`variants[].arch\` | 是 | \`x64\` / \`x86_64\` / \`amd64\` / \`Arm64\` |
| \`variants[].filename\` | 是 | 官方 ISO 文件名，必须与校验码对应 |
| \`variants[].size_bytes\` | 是 | 字节数，页面会自动换算 GB |
| \`variants[].sha256\` | 否 | 官方 SHA-256；没有就填 \`null\`，页面显示「待补充」 |
| \`variants[].latest\` | 否 | 同一系统里最新的一组标 \`true\`，用于 Latest 徽标 |
| \`variants[].official_url\` | 是 | 厂商官方下载页 |
| \`variants[].notes\` | 否 | 安装注意事项，仅中文站展示 |
| \`links[]\` | 否 | 下载来源数组，见 \`data/README.md\` |

## id 命名规则

\`\`\`text
<产品>-<版本>-<语言>-<架构>
win11-25h2-zh-cn-x64
ubuntu-2404-desktop-amd64
office2021-proplus-zh-cn-x64
\`\`\`

- 一律小写，只用 \`-\` 分隔，不要空格和下划线。
- 版本里的点写成短横（\`24.04\` → \`2404\`），避免 URL 里出现 \`%2E\`。
- 同一版本新增语言时，只改语言段，例如 \`win11-25h2-ja-jp-x64\`。

## 维护建议

1. 只改这一个版本文件，不要动别的版本。
2. 新增版本 → 复制最近一个版本文件，改 \`version\` / \`build\` / \`release_date\` / \`eol\`，再把 \`latest\` 挪到新版本。
3. 官方校验码没公布就先填 \`null\`，不要抄网盘说明里的哈希。
4. 网盘链接失效把 \`status\` 改成 \`dead\`，保留记录方便回溯。
5. 改完执行 \`npx next build\` 与 \`node scripts/check-links.js\`。
`;
}

const productIndex = [];
for (const product of products) {
  const en = productsEn[product.slug] || {};
  const productDir = path.join(catalogDir, product.family, product.slug);
  const productMeta = {
    slug: product.slug,
    family: product.family,
    name: product.name,
    short_name: product.short_name,
    vendor: product.vendor,
    official_url: product.official_url,
    accent: product.accent,
    mark: product.mark,
    featured: Boolean(product.featured),
    tags: product.tags,
    tags_en: en.tags || [],
    tagline: product.tagline,
    tagline_en: en.tagline || product.tagline,
    description: product.description,
    description_en: en.description || product.description,
    cadence: product.cadence,
    cadence_en: en.cadence || product.cadence,
    order: products.indexOf(product) + 1,
  };
  write(path.join(productDir, "product.json"), productMeta);

  const own = releases.filter((r) => r.product_slug === product.slug);
  const byVersion = new Map();
  for (const release of own) {
    const key = `${release.version}||${release.build}`;
    if (!byVersion.has(key)) byVersion.set(key, []);
    byVersion.get(key).push(release);
  }

  const versions = [];
  const usedFiles = new Set();
  for (const [key, group] of byVersion) {
    const base = group[0];
    let file = versionFolder(base.version);
    // 同一版本号可能存在多个构建（例如 Ubuntu 24.04.5 与 24.04.5.1），
    // 目录名重复时用版本类型区分，避免后写的文件覆盖前一个。
    if (usedFiles.has(file)) {
      file = `${file}-${versionFolder(base.edition)}`;
    }
    usedFiles.add(file);
    const versionDoc = {
      version: base.version,
      build: base.build,
      channel: base.channel,
      support_status: base.support_status,
      release_date: base.release_date,
      eol: base.eol,
      variants: group.map((r) => ({
        id: r.id,
        edition: r.edition,
        language: r.language,
        language_name: r.language_name,
        arch: r.arch,
        filename: r.filename,
        size_bytes: r.size_bytes,
        sha256: r.sha256 ?? null,
        sha1: r.sha1 ?? null,
        latest: Boolean(r.latest),
        official_url: r.official_url,
        notes: r.notes ?? "",
        links: (linksByRelease[r.id] || []).map((l) => ({
          id: l.id,
          provider: l.provider,
          url: l.url,
          access_code: l.access_code ?? null,
          link_type: l.link_type,
          status: l.status,
          speed: l.speed ?? null,
          requires_membership: Boolean(l.requires_membership),
          note: l.note ?? "",
          last_checked_at: l.last_checked_at ?? null,
        })),
      })),
    };
    write(path.join(productDir, "versions", `${file}.json`), versionDoc);
    versions.push({ ...versionDoc, file });
  }

  versions.sort((a, b) => (a.release_date < b.release_date ? 1 : -1));
  fs.writeFileSync(path.join(productDir, "README.md"), productReadme(product, versions), "utf8");
  productIndex.push({ family: product.family, slug: product.slug, versions: versions.map((v) => v.file) });
}

for (const family of Object.keys(familyInfo)) {
  const items = productIndex.filter((p) => p.family === family);
  const readme = `# ${familyInfo[family].label}

${familyInfo[family].desc}

## 目录

${items.map((p) => `- \`${p.slug}/\` — 版本：${p.versions.join("、") || "暂无"}`).join("\n")}

## 新增一个系统

1. 在本目录下新建系统文件夹，名字用产品 slug（全小写、短横线），例如 \`windows-12/\`。
2. 放一个 \`product.json\`，最少包含：

\`\`\`json
{
  "slug": "windows-12",
  "family": "${family}",
  "name": "Windows 12",
  "short_name": "Win 12",
  "vendor": "Microsoft",
  "official_url": "https://www.microsoft.com/software-download",
  "accent": "#0071e3",
  "mark": "12",
  "featured": false,
  "tags": ["桌面系统", "x64"],
  "tags_en": ["Desktop", "x64"],
  "tagline": "一句话说明这个系统定位",
  "tagline_en": "One line about this system",
  "description": "两三句详细介绍。",
  "description_en": "Two or three sentences in English.",
  "cadence": "更新节奏",
  "cadence_en": "Release cadence",
  "order": 99
}
\`\`\`

3. 新建 \`versions/\`，一个版本一个 JSON，字段见 \`${family}/${items[0]?.slug ?? "示例系统"}/README.md\`。
4. 跑构建和链接扫描。

> 版本文件按「产品 + 版本号」拆分；语言、架构、消费者版/商业版写在 \`variants\` 数组里，不要为每种语言建目录。
`;
  fs.writeFileSync(path.join(catalogDir, family, "README.md"), readme, "utf8");
}

const catalogReadme = `# data 目录结构

\`\`\`text
data/
├── README.md                 # 本文件：字段规范与维护流程
├── catalog/                  # 系统镜像目录（按系统分文件夹）
│   ├── README.md             # 目录约定、命名规则
│   ├── windows/
│   │   ├── README.md
│   │   └── windows-11/
│   │       ├── product.json  # 系统元信息
│   │       ├── README.md     # 该系统如何新增版本 / 语言 / 下载源
│   │       └── versions/
│   │           ├── 25h2.json
│   │           └── 24h2.json
│   ├── linux/
│   └── office/
└── site/                     # 站点级数据，与具体系统无关
    ├── providers.json        # 下载源定义（顺序、名称、图标 key）
    ├── faq.json              # 常见问题
    └── changelog.json        # 更新日志
\`\`\`

## 为什么按「版本」拆文件，而不是按「语言/架构」建文件夹

你设想的 \`Windows/11/26H1/简体中文/Arm64\` 目录能表达层级，但 6 个 Windows 版本 × 2 种语言 × 2 种架构
就会变成 24 个目录，改一个字段要在多层之间跳。现在把语言、架构、版本类型放进版本文件的
\`variants\` 数组：新增一个语言只加一个对象，新增一个版本只加一个文件，维护成本最低。

## 新增一个版本

1. 复制同系统最近的版本文件，重命名成新的版本号（例如 \`26h2.json\`）。
2. 改 \`version\` / \`build\` / \`channel\` / \`release_date\` / \`eol\`。
3. 把旧版本里的 \`latest\` 改成 \`false\`，给新版本标 \`true\`。
4. 逐个核对 \`variants\` 的 \`language_name\`、\`filename\`、\`size_bytes\`、\`sha256\`。
5. 在 \`links\` 里补下载来源，\`status\` 用 \`active\` / \`unchecked\` / \`dead\`。
6. \`npx next build\` → \`node scripts/check-links.js\`。

## 下载源 links 字段

| 字段 | 说明 |
| --- | --- |
| \`provider\` | 必须是 \`data/site/providers.json\` 里存在的 id |
| \`url\` | 分享页或直链；BT 填 \`.torrent\` 地址，eD2k 填 \`ed2k://\` |
| \`access_code\` | 提取码，没有填 \`null\` |
| \`status\` | \`active\` 可用 / \`unchecked\` 待巡检 / \`dead\` 已失效 |
| \`requires_membership\` | 是否必须网盘会员 |
| \`note\` | 一句说明，中文站展示；英文站不展示 |
| \`last_checked_at\` | 最近一次巡检时间，ISO 8601 |

## 数据真实性底线

- \`sha256\` 只能填厂商公布的官方值；未公布填 \`null\`，页面显示「待补充」。
- 网盘分享链接失效后改为 \`dead\`，不要删除，保留巡检记录。
- \`filename\` 必须与官方文件名一致，否则校验码对不上。
`;
fs.writeFileSync(path.join(catalogDir, "README.md"), catalogReadme, "utf8");

write(path.join(dataDir, "README.md"), catalogReadme.replace(/^# data 目录结构/, "# data 目录"));
console.log("migrated:", productIndex.length, "products,", productIndex.reduce((n, p) => n + p.versions.length, 0), "version files");
