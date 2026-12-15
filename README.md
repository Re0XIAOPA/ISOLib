# ISOLib · 系统镜像索引站

为国内用户做的系统镜像索引：收录 Windows / Linux / Office 的官方镜像信息、SHA-256 校验码，以及多家网盘的镜像备份链接。**不托管任何镜像文件**，只做「哪个版本能下、文件叫什么、校验码是多少、有哪些来源」的整理。

- 线上地址：<https://isolib.toolstd.cn>（中文 `/cn`、英文 `/en`）
- 技术栈：Next.js 15（`output: export` 纯静态）+ TypeScript + Tailwind CSS v4 + 本地 JSON 数据 + GitHub Actions + Cloudflare Pages

![首页（中文）](docs/preview/home-cn.png)

---

## 功能一览

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页 | `/`、`/en/` | 浅蓝纵向渐变顶栏与 Hero + 五步向导：系统类别 → 操作系统 → 版本 → 语言与系统架构 → 下载 |
| 分类页 | `/cn/[family]/` | Windows / Linux / Office 三个类别，按系统列出全部版本 |
| 系统页 | `/cn/[family]/[product]/` | 版本分组、支持中与已停止支持分区、每个镜像的语言 / 架构 / 版本类型 |
| 镜像详情 | `/cn/[family]/[product]/[version]/[edition]/[language]/[arch]/` | 完整文件信息、SHA-256、下载来源、校验命令、同版本其他镜像 |
| 巡检状态 | `/cn/status/` | 链接健康度看板：按下载源统计、失效清单、巡检机制说明 |
| 全部链接 | `/cn/status/all/` | 左侧按类别 / 系统筛选，右侧按版本展开、逐条查看 |
| 更新日志 | `/cn/changelog/` | 按新增 / 更新 / 修复 / 移除四类记录 |
| 常见问题 | `/cn/faq/` | 折叠问答列表（数据在 `data/site/faq.json`） |
| 关于 | `/cn/about/` | 站点定位、数据来源、版权与免责声明 |

设计上参照 <https://os.click/en> 的层级与交互：浅蓝纵向渐变顶栏、同色系 Hero、1024 内容容器、胶囊选项列、圆形数字步骤徽章、白色卡片；顶栏底、Hero 顶、内容区顶与页脚顶统一在 `#f6faff` 附近衔接，避免硬边。配色使用 <https://toolstd.cn/> 的主题蓝 `#0071E3`（浅底 `#F6FAFF`、正文 `#0F172A`），品牌标识另用鸢尾紫 `#5B4BFF` 与青色盘心 `#22D3EE`，以便与系统图标蓝区分。

SEO 侧：每页独立 `title` / `description` / canonical + `hreflang` 交替链接，`sitemap.xml`（含 `alternates.languages`）、`robots.txt`、JSON-LD（WebSite、BreadcrumbList、SoftwareApplication、ItemList、HowTo、FAQPage）、`_headers` 安全头。

---

## 多语言

- 中文在根路径 `/` 直接渲染，不再经 `/cn/` 跳转；生产环境由 `public/_redirects` 把旧 `/cn` 与 `/cn/` 以 301 收口到 `/`。
- 英文与中文路径一一对应：`/cn/windows/windows-11/` ↔ `/en/windows/windows-11/`，顶栏语言胶囊按当前路径切换。
- 文案集中在 `lib/i18n.ts` 的 `dict`（cn / en 同 key）；产品英文简介写在各自 `product.json` 的 `tagline_en` / `description_en`；问答与更新日志在 `data/site/faq.json`、`data/site/changelog.json`（每条 `q`/`a` 或 `title` 各有 cn / en）。
- 静态生成只输出 `en` 的 `[locale]` 页面，`app/[locale]/page.tsx` 的 `generateStaticParams` 仅返回 `en`；所有路径不带尾斜杠。

---

## 目录结构

```text
.
├── app/
│   ├── [locale]/                # 英文路由（layout 带 hreflang）
│   │   ├── page.tsx             # 首页（Hero + 五步向导）
│   │   ├── [family]/            # 类别页（Windows / Linux / Office）
│   │   │   ├── page.tsx
│   │   │   └── [product]/       # 系统页
│   │   │       └── [version]/[edition]/[language]/[arch]/page.tsx  # 镜像详情
│   │   ├── status/              # 巡检看板
│   │   ├── changelog/           # 更新日志
│   │   ├── faq/                 # 常见问题
│   │   └── about/               # 关于与免责
│   ├── page.tsx                 # 根路径 = 中文首页（不再跳转 /cn）
│   ├── not-found.tsx            # 404（双语入口）
│   ├── sitemap.ts / robots.ts   # 构建时生成 sitemap.xml / robots.txt
│   ├── layout.tsx               # 全局布局与 SEO
│   └── globals.css              # Tailwind v4 令牌与 os.click 风格样式类
├── components/                  # 顶栏 / Hero / 步骤向导 / 内容页 / 页脚 / FAQ / 时间轴
├── data/
│   ├── README.md                # 数据目录规范（字段、命名、维护流程）
│   ├── catalog/                 # 系统镜像目录，按系统分文件夹
│   │   ├── windows/windows-11/
│   │   │   ├── product.json     # 系统元信息（中英文名、简介、厂商）
│   │   │   ├── README.md        # 该系统如何加版本 / 语言 / 下载源
│   │   │   └── versions/        # 一个版本一个文件
│   │   │       ├── 25h2.json    # 内含 zh-CN / en-US 等 variants
│   │   │       └── 24h2.json
│   │   ├── linux/…              # ubuntu / debian / rocky / fedora / arch
│   │   └── office/…             # office-2021 / office-ltsc-2024
│   └── site/                    # 站点级数据（与具体系统无关）
│       ├── providers.json       # 官方直链与网盘来源定义（不含 P2P）
│       ├── faq.json             # 常见问题（cn / en）
│       └── changelog.json       # 更新日志（cn / en）
├── lib/
│   ├── types.ts                 # 数据模型
│   ├── data.ts                  # 查询函数、统计与本地化
│   ├── i18n.ts                  # cn / en 字典与路径辅助
│   ├── site.ts                  # 站点配置（域名、描述、仓库地址）
│   └── utils.ts
├── scripts/
│   ├── validate_data.py         # 构建前数据自检
│   └── check_links.py           # 链接巡检（GitHub Actions 调用）
├── public/
│   ├── favicon.svg
│   └── _headers                 # Cloudflare Pages 响应头
└── .github/workflows/
    ├── build-check.yml          # push / PR：数据校验 + 构建
    └── check-links.yml          # 每周一凌晨巡检并提交状态
```

---

## 数据结构

完整字段表、命名规则与逐步示例在 [`data/README.md`](data/README.md)，每个系统目录下还有各自的 README。要点：

### `data/catalog/<family>/<product>/product.json`

系统级元信息：`slug`、`family`、`name` / `short_name`、`vendor`、`tagline` / `tagline_en`、`description` / `description_en`、`cadence` / `cadence_en`、`official_url`、`accent`、`mark`、`featured`、`tags`。

### `data/catalog/<family>/<product>/versions/<version>.json`

一个版本一个文件，语言、架构、版本类型放在 `variants` 数组里：

```json
{
  "version": "25H2",
  "build": "26200",
  "channel": "GAC",
  "support_status": "supported",
  "release_date": "2025-09-30",
  "eol": "2027-10-12",
  "variants": [
    {
      "id": "win11-25h2-zh-cn-x64",
      "edition": "Multi-Edition",
      "language": "zh-CN",
      "language_name": "简体中文",
      "arch": "x64",
      "filename": "Win11_25H2_Chinese_Simplified_x64.iso",
      "size_bytes": 5900000000,
      "sha256": null,
      "latest": true,
      "official_url": "https://www.microsoft.com/zh-cn/software-download/windows11",
      "notes": "安装需满足 TPM 2.0 / Secure Boot。",
      "links": [
        {
          "id": "win11-25h2-zh-cn-123",
          "provider": "123",
          "url": "https://www.123pan.com/s/…",
          "access_code": "isol",
          "link_type": "share",
          "status": "active",
          "requires_membership": false,
          "note": "免登录下载。",
          "last_checked_at": "2026-12-08T06:10:00Z"
        }
      ]
    }
  ]
}
```

`build` 为版本级字段；同一版本号存在多个构建时（如 Ubuntu `24.04.5` 与 `24.04.5.1`），拆成两个版本文件，目录名追加版本类型避免覆盖。

### `data/site/providers.json`

`id`、`name`、`short`（角标文字）、`color`、`kind`（`pansite` / `official`）、`requires_membership`（默认值）、`homepage`、`note`。`links[].provider` 必须在这里存在。

> **重要**：仓库里的网盘链接是**示例占位**（`123pan.com/s/...` 等），只用于演示分组与状态展示。上线前请逐条替换成你自己的真实分享链接，否则用户点开会是 404。
>
> 官方直链只在厂商仍提供当前版本时保留；旧版本不放官方入口，只保留网盘分享与 SHA-256，避免把用户引到已下架或已更新的页面。

---

## 本地开发

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # 静态导出到 out/
npm run preview    # 预览 out/（node scripts/serve-clean.js，无尾斜杠）
```

> Windows 上如果 dev server 还开着，直接 `npm run build` 会争用 `.next` 目录并报 `EPERM ... trace`。
> 先停掉 dev，或指定独立构建目录：`$env:NEXT_DIST_DIR=".build-prod"; npm run build`。

数据自检与巡检：

```bash
python scripts/validate_data.py            # 引用关系、字段格式、哈希长度、日期格式
python scripts/check_links.py --dry-run    # 只打印探测结果，不写文件
python scripts/check_links.py --only 123 --force
```

Python 依赖：`pip install requests`。

---

## 日常维护

### 加一个版本

1. 复制同系统最近的版本文件，例如 `data/catalog/windows/windows-11/versions/25h2.json` → `26h1.json`；
2. 改 `version` / `build` / `release_date` / `eol`，把旧版的 `latest` 改为 `false`，给新版标 `true`；
3. 在同文件的 `variants` 里补齐语言、架构、文件名、体积（`links` 至少一条，否则 `validate_data.py` 会报错）；
4. `python scripts/validate_data.py` 通过后提交。

### 加一个语言或架构

只改对应版本文件的 `variants`，追加一个对象，不要新建目录。Windows 11 的简体中文与英文 25H2 就在同一个 `25h2.json` 里。

### 补一个失效链接

巡检脚本只标记 `dead`，不会自动替换。重新上传后：

1. 把该链接的 `url`（必要时 `access_code`）换成新地址；
2. `status` 改成 `unchecked`，`last_checked_at` 清为 `null`；
3. 下次巡检验证通过后会自动变 `active`。

### 补 SHA-256

从官方校验页复制（如 Ubuntu 的 `SHA256SUMS`、Rocky 的 `CHECKSUM`），必须是 64 位十六进制。没核实过的不要填，宁可显示“待补充”。

---

## 巡检是怎么跑的

`.github/workflows/check-links.yml` 每周一 03:00（北京时间）执行，也可以手动触发（支持只查某个网盘）。

判定规则（`scripts/check_links.py`）：

| 情况 | 结果 |
| --- | --- |
| HTTP 200 且页面无失效关键字 | `active` |
| HTTP 404 / 410，或命中「链接不存在」「分享已取消」「你来晚了」等 | `dead` |
| HTTP 5xx / 429、请求超时、疑似需要登录验证 | `unchecked`，**保留原状态**，下一轮重试 |

脚本写回 `status` 与 `last_checked_at` 后提交到 `main`，触发 Cloudflare Pages 重新构建，页面上的状态标签随之更新。

> 用 `GITHUB_TOKEN` 提交的 push 不会触发其它 GitHub Actions，但 Cloudflare Pages 的 Git 集成仍能收到。若未自动重建，可在 Pages 控制台手动 Trigger deployment。

---

## 部署到 Cloudflare Pages

1. 把仓库推到 GitHub（先 `git init`，`main` 分支）。
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git，选择该仓库。
3. 构建配置：
   - Framework preset：`Next.js (Static HTML Export)`（没有就选 `None`）
   - Build command：`npm run build`
   - Build output directory：`out`
   - Node 版本：`20`（环境变量 `NODE_VERSION=20`）
4. 自定义域：Pages → Custom domains → 添加 `isolib.toolstd.cn`。
   - 域名的 DNS 已托管在 Cloudflare：直接添加即可，会自动创建 CNAME 记录；
   - DNS 不在 Cloudflare：在域名商处添加 `CNAME isolib.toolstd.cn → <project>.pages.dev`。
5. 首次部署后访问 `https://isolib.toolstd.cn` 确认，`/sitemap.xml`、`/robots.txt` 可访问。

面向国内访问的注意点：

- 不要在推广里用 `*.pages.dev` 默认域名，务必用自定义域；
- Cloudflare 在国内的直连质量有波动，若主要面向大陆用户，可评估把静态产物同步到国内对象存储 / CDN（构建产物就是纯 `out/`，可直接整包上传）；
- 保持 HTTPS 与 HSTS（Pages 默认全站 HTTPS）。

---

## SEO 清单

- 每个页面独立的 `title`、`description`、canonical、OpenGraph，并输出 `hreflang`（`zh-CN` / `en` / `x-default`）；
- `sitemap.xml` 覆盖 cn / en 两套首页、3 个分类、10 个产品、15 个镜像详情、状态/关于/更新日志/常见问题，带 `alternates.languages`；
- `robots.txt` 放行正文，屏蔽 `/_next/`；
- JSON-LD：`WebSite`（含 SearchAction）、`ItemList`（类别与系统版本）、`SoftwareApplication`（镜像详情）、`BreadcrumbList`、`HowTo`（首页五步向导）；
- 语义化结构：每页一个 `h1`，分类/版本用 `h2`/`h3`，表格用 `dl`；
- 纯静态输出，首屏无 JS 依赖，LCP 友好。

上线后建议：在 Google Search Console / Bing 提交 sitemap；在国内搜索引擎提交站点；给 `lib/site.ts` 填上真实 `github` 地址。

---

## 需要你替换的地方

| 位置 | 内容 |
| --- | --- |
| `data/catalog/**/versions/*.json` 的 `links` | 全部网盘分享链接与提取码（当前为示例占位） |
| `data/catalog/**/versions/*.json` 的 `sha256` | 各版本校验码（当前 4 条真实，其余待补） |
| `lib/site.ts` | `github` 仓库地址、`icp` 备案号（如有） |
| `data/site/providers.json` | 只用其中几家网盘时，删掉不需要的即可（前端会自动少显示） |

---

## 版权与免责

Windows、Office 等商业软件的版权归 Microsoft 所有，Linux 发行版归各自社区或基金会所有。本项目不主张镜像文件版权，不提供激活、破解或绕过授权的方法。所有第三方链接指向公开分享页，本站无法保证其内容完整性与合法性；下载后请务必用 SHA-256 校验，并自行判断是否符合你的授权条件。
