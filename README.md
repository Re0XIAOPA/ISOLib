# ISOLib · 系统镜像索引站

为国内用户做的系统镜像索引：收录 Windows / Linux / Office 的官方镜像信息、SHA-256 校验码，以及多家网盘的镜像备份链接。**不托管任何镜像文件**，只做「哪个版本能下、文件叫什么、校验码是多少、有哪些来源」的整理。

- 线上地址：<https://isolib.toolstd.cn>（中文 `/cn`、英文 `/en`）
- 技术栈：Next.js 15（`output: export` 纯静态）+ TypeScript + Tailwind CSS v4 + 本地 JSON 数据 + Pagefind + GitHub Actions + Cloudflare Pages

![首页（中文）](docs/preview/home-cn.png)

---

## 功能一览

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页 | `/cn/`、`/en/` | 紫色顶栏 + 紫色 Hero + 四步向导：选系统分类 → 选产品 → 选版本 → 拿下载，每步选完自动滚到下一步 |
| 分类页 | `/cn/browse/[family]/` | Windows / Linux / Office 三个家族，按产品列出全部版本 |
| 产品页 | `/cn/product/[slug]/` | 版本胶囊列表、支持中与已停止支持分组、同族其他产品 |
| 镜像详情 | `/cn/release/[id]/` | 完整文件信息、SHA-256 一键复制、下载方式按「免会员 / 需会员」分组、校验命令、其他版本 |
| 搜索 | `/cn/search/` | 客户端即时搜索（系统名 / 版本 / 语言 / 文件名 / 哈希），可按家族筛选 |
| 巡检状态 | `/cn/status/` | 链接健康度看板：按下载源统计、失效清单、巡检机制说明 |
| 更新日志 | `/cn/changelog/` | 收录、补链接、站改的时间轴，`added` / `updated` 标签 |
| 常见问题 | `/cn/faq/` | 折叠问答列表（数据在 `data/faq.json`） |
| 关于 | `/cn/about/` | 站点定位、数据来源、版权与免责声明 |

设计上整体照搬 <https://os.click/en> 的结构与尺寸：整条紫色顶栏（Home / 更新日志 / 常见问题 / 搜索 / 语言切换）、960 内容容器、580 宽的胶囊选项列、圆形数字步骤徽章、未达成步骤淡化、白色大写 CTA 按钮、紫色 CTA 页脚，主色 `#675FFF`（amethyst-500）。

SEO 侧：每页独立 `title` / `description` / canonical + `hreflang` 交替链接，`sitemap.xml`（含 `alternates.languages`）、`robots.txt`、JSON-LD（WebSite、BreadcrumbList、SoftwareApplication、ItemList、HowTo、FAQPage）、`_headers` 安全头。

---

## 多语言

- 默认中文：根路径 `/` 用 `<meta http-equiv="refresh">` + `public/_redirects`（`/ /cn/ 302`）跳到 `/cn/`。
- 英文与中文路径一一对应：`/cn/product/ubuntu/` ↔ `/en/product/ubuntu/`，顶栏语言胶囊按当前页面路径切换。
- 文案集中在 `lib/i18n.ts` 的 `dict`（cn / en 同 key）；产品英文简介在 `data/products.en.json`；问答与更新日志在 `data/faq.json`、`data/changelog.json`（每条 `q`/`a` 或 `title` 各有 cn / en）。
- 页面在 `app/[locale]/`，每个路由 `generateStaticParams` 生成 cn / en 两份静态页。

---

## 目录结构

```text
.
├── app/
│   ├── [locale]/                # cn / en 双语言路由（layout 带 hreflang）
│   │   ├── page.tsx             # 首页（Hero + 四步向导）
│   │   ├── browse/[family]/     # 分类页（generateStaticParams 静态生成）
│   │   ├── product/[slug]/      # 产品页
│   │   ├── release/[id]/        # 镜像详情页
│   │   ├── search/              # 搜索页（Pagefind 索引 + 即时筛选）
│   │   ├── status/              # 巡检看板
│   │   ├── changelog/           # 更新日志
│   │   ├── faq/                 # 常见问题
│   │   └── about/               # 关于与免责
│   ├── page.tsx                 # 根路径 → /cn/ 跳转
│   ├── not-found.tsx            # 404（双语入口）
│   ├── sitemap.ts / robots.ts   # 构建时生成 sitemap.xml / robots.txt
│   ├── layout.tsx               # 全局布局与 SEO
│   └── globals.css              # Tailwind v4 令牌与 os.click 风格样式类
├── components/                  # 顶栏 / Hero / 步骤向导 / 内容页 / 页脚 / 搜索 / FAQ / 时间轴
├── data/
│   ├── products.json            # 产品定义
│   ├── products.en.json         # 产品英文简介覆盖层
│   ├── releases.json            # 版本元数据 + 官方校验码
│   ├── links.json               # 每个版本对应的多网盘链接 + 状态
│   ├── providers.json           # 网盘 / P2P / 官方源定义
│   ├── faq.json                # 常见问题（cn / en）
│   └── changelog.json          # 更新日志（cn / en）
├── lib/
│   ├── types.ts                 # 数据模型
│   ├── data.ts                  # 查询函数、统计、本地化、搜索索引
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
    ├── build-check.yml          # push / PR：数据校验 + 构建 + Pagefind
    └── check-links.yml          # 每周一凌晨巡检并提交状态
```

---

## 数据结构

### `data/products.json`

| 字段 | 含义 |
| --- | --- |
| `slug` | URL 标识，如 `windows-11` |
| `name` / `short_name` | 展示名 / 短名 |
| `family` | `windows` \| `linux` \| `office` |
| `vendor` | 厂商，如 `Microsoft` |
| `tagline` | 一句话简介（卡片副标题） |
| `description` | 详情页长描述 |
| `official_url` | 官方下载页 |
| `accent` | 卡片主色 `#RRGGBB` |
| `cadence` | 版本策略，如“每年一次功能更新” |
| `tags` | 标签数组 |
| `featured` | 是否进入首页快捷入口 |
| `mark` | 卡片角标文字（如 `11`、`U`） |

### `data/releases.json`

| 字段 | 含义 |
| --- | --- |
| `id` | 唯一标识，如 `win11-25h2-zh-cn-x64`，同时是详情页 URL |
| `product_slug` | 关联产品 |
| `version` / `build` | 版本号 / 构建号 |
| `channel` | `GAC` \| `LTSC` \| `LTS` \| `Stable` \| `Rolling` |
| `edition` / `language` / `language_name` / `arch` | 版本类型 / 语言代码 / 语言名 / 架构 |
| `filename` | 官方原始文件名 |
| `size_bytes` | 参考体积（页面以 ≈ 展示） |
| `sha256` / `sha1` | 官方校验码，未收录填 `null`（页面显示“待补充”） |
| `release_date` / `eol` | 发布 / 支持终止日期 |
| `support_status` | `supported` \| `discontinued` |
| `latest` | 是否该产品最新版本 |
| `official_url` | 官方页面（与产品页可不同） |
| `notes` | 详情页提示语 |

### `data/links.json`

| 字段 | 含义 |
| --- | --- |
| `id` | 唯一标识，建议 `{release_id}-{provider}` |
| `release_id` | 关联版本 |
| `provider` | `providers.json` 中的 id |
| `url` | 分享页 / 直链 / `ed2k://` / magnet |
| `access_code` | 网盘提取码，可为 `null` |
| `link_type` | `share` \| `direct` \| `magnet` \| `ed2k` \| `torrent` |
| `status` | `active` \| `dead` \| `unchecked`（脚本维护） |
| `last_checked_at` | 最近探测时间，UTC ISO |
| `requires_membership` | 是否建议用会员下载（决定前端分组） |
| `speed` | `fast` \| `medium` \| `slow`，仅供参考 |
| `note` | 该链接的补充说明 |

> **重要**：仓库里的网盘链接是**示例占位**（`123pan.com/s/...` 等），只用于演示分组与状态展示。上线前请逐条替换成你自己的真实分享链接，否则用户点开会是 404。
>
> 官方直链（Ubuntu / Debian / Rocky / Fedora / Arch）与官方 BT 种子是真实地址，可以直接使用。

### `data/providers.json`

`id`、`name`、`short`（角标文字）、`color`、`kind`（`pansite` / `p2p` / `official`）、`requires_membership`（默认值）、`homepage`、`note`。

---

## 本地开发

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # 静态导出到 out/，随后自动执行 Pagefind 索引
npm run preview    # 预览 out/（需要 npx serve）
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

1. 在 `data/releases.json` 追加对象（字段照上面表格），`id` 不要和已有重复；
2. 在 `data/links.json` 为新版本补至少一条链接（否则 `validate_data.py` 会报错）；
3. 若它是该产品最新版，把旧版本的 `latest` 改为 `false`；
4. `python scripts/validate_data.py` 通过后提交。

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
| `ed2k` / `torrent` 这类 P2P 链接 | 跳过（无法通过 HTTP 判断） |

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
- `sitemap.xml` 覆盖 cn / en 两套首页、3 个分类、10 个产品、15 个镜像详情、搜索/状态/关于/更新日志/常见问题，带 `alternates.languages`；
- `robots.txt` 放行正文，屏蔽 `/_next/` 与 `/pagefind/`；
- JSON-LD：`WebSite`（含 SearchAction）、`ItemList`（分类与产品版本）、`SoftwareApplication`（镜像详情）、`BreadcrumbList`、`HowTo`（首页四步向导）；
- 语义化结构：每页一个 `h1`，分类/版本用 `h2`/`h3`，表格用 `dl`；
- 纯静态输出，首屏无 JS 依赖，LCP 友好。

上线后建议：在 Google Search Console / Bing 提交 sitemap；在国内搜索引擎提交站点；给 `lib/site.ts` 填上真实 `github` 地址。

---

## 需要你替换的地方

| 位置 | 内容 |
| --- | --- |
| `data/links.json` | 全部网盘分享链接与提取码（当前为示例占位） |
| `data/releases.json` | 各版本的 `sha256`（当前 4 条真实，其余待补） |
| `lib/site.ts` | `github` 仓库地址、`icp` 备案号（如有） |
| `data/providers.json` | 只用其中几家网盘时，删掉不需要的即可（前端会自动少显示） |

---

## 版权与免责

Windows、Office 等商业软件的版权归 Microsoft 所有，Linux 发行版归各自社区或基金会所有。本项目不主张镜像文件版权，不提供激活、破解或绕过授权的方法。所有第三方链接指向公开分享页，本站无法保证其内容完整性与合法性；下载后请务必用 SHA-256 校验，并自行判断是否符合你的授权条件。
