# Ubuntu

最普及的 Linux 发行版，LTS 版本五年支持

- 家族：`linux`
- 厂商：Canonical
- 官方页面：https://releases.ubuntu.com/
- 版本目录：`versions/24.04.5-lts.json`（24.04.5 LTS）、`versions/24.04.5-lts-live-server.json`（24.04.5 LTS）

## 目录约定

```text
linux/ubuntu/
├── product.json          # 这个系统的元信息（名称、简介、厂商、标签）
├── README.md             # 当前文件
└── versions/
    └── <version>.json    # 一个版本一个文件，语言 / 架构 / 版本类型写在 variants 里
```

一个版本文件对应「产品 + 版本号」，例如 Windows 11 的 `25h2.json`。同一版本下的
简体中文 / 英文 / x64 / Arm64 / 消费者版 / 商业版，都作为 `variants` 数组的元素，
不再为每种语言、每种架构单独建文件夹——否则 15 个版本会膨胀成几十个目录，改一个字段要翻很多层。

## 新增一个语言或架构

在对应版本文件的 `variants` 里追加一项即可。示例（节选自 `versions/24.04.5-lts.json`）：

```json
{
  "version": "24.04.5 LTS",
  "build": "24.04.5.1",
  "channel": "LTS",
  "support_status": "supported",
  "release_date": "2025-09-18",
  "eol": "2029-04-25",
  "variants": [
    {
      "id": "ubuntu-2404-desktop-amd64",
      "edition": "Desktop",
      "language": "zh-CN",
      "language_name": "简体中文",
      "arch": "amd64",
      "filename": "ubuntu-24.04.5.1-desktop-amd64.iso",
      "size_bytes": 5900000000,
      "sha256": "4da4a0c9035da8e68a59a838674f403f0a54472c78a83b4fb7f78d03588f85a7",
      "sha1": null,
      "latest": true,
      "official_url": "https://releases.ubuntu.com/24.04/",
      "notes": "安装前请核对校验码；这里写这一条镜像的注意事项。",
      "links": []
    }
  ]
}
```

再往这一项的 `links` 里加下载来源：

```json
{
  "id": "win11-25h2-zh-cn-123",
  "provider": "123",
  "url": "https://www.123pan.com/s/xxxx",
  "access_code": "abcd",
  "link_type": "share",
  "status": "active",
  "requires_membership": false,
  "note": "免登录下载，单文件 5.9 GB。",
  "last_checked_at": "2026-12-14T06:25:00+08:00"
}
```

## 字段说明

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `version` | 是 | 展示用版本号，例如 `25H2`、`24.04 LTS`、`滚动版` |
| `build` | 是 | 内部构建号，例如 `26200`、`24.04.5.1` |
| `channel` | 是 | 发布通道：`GAC` / `LTSC` / `LTS` / `Stable` / `Rolling` |
| `support_status` | 是 | `supported` 或 `discontinued`，决定页面上的分组 |
| `release_date` | 是 | ISO 发布日期，`YYYY-MM-DD` |
| `eol` | 否 | 支持终止日期；没有明确期限的填 `null` |
| `variants[].id` | 是 | 全局唯一，发布页 URL 用它，命名规则见下 |
| `variants[].edition` | 是 | 版本类型，例如 `Multi-Edition`、`ProPlus (Volume)` |
| `variants[].language` | 是 | BCP 47 语言代码，例如 `zh-CN`、`en-US`；多语言包用 `mul` |
| `variants[].language_name` | 是 | 中文展示名，例如 `简体中文`、`多语言（含中文）` |
| `variants[].arch` | 是 | `x64` / `x86_64` / `amd64` / `Arm64` |
| `variants[].filename` | 是 | 官方 ISO 文件名，必须与校验码对应 |
| `variants[].size_bytes` | 是 | 字节数，页面会自动换算 GB |
| `variants[].sha256` | 否 | 官方 SHA-256；没有就填 `null`，页面显示「待补充」 |
| `variants[].latest` | 否 | 同一系统里最新的一组标 `true`，用于 Latest 徽标 |
| `variants[].official_url` | 是 | 厂商官方下载页 |
| `variants[].notes` | 否 | 安装注意事项，仅中文站展示 |
| `links[]` | 否 | 下载来源数组，见 `data/README.md` |

## id 命名规则

```text
<产品>-<版本>-<语言>-<架构>
win11-25h2-zh-cn-x64
ubuntu-2404-desktop-amd64
office2021-proplus-zh-cn-x64
```

- 一律小写，只用 `-` 分隔，不要空格和下划线。
- 版本里的点写成短横（`24.04` → `2404`），避免 URL 里出现 `%2E`。
- 同一版本新增语言时，只改语言段，例如 `win11-25h2-ja-jp-x64`。

## 维护建议

1. 只改这一个版本文件，不要动别的版本。
2. 新增版本 → 复制最近一个版本文件，改 `version` / `build` / `release_date` / `eol`，再把 `latest` 挪到新版本。
3. 官方校验码没公布就先填 `null`，不要抄网盘说明里的哈希。
4. 网盘链接失效把 `status` 改成 `dead`，保留记录方便回溯。
5. 改完执行 `npx next build` 与 `node scripts/check-links.js`。

## 容易漏掉的两点

- `links` 至少填一条，否则 `validate_data.py` 会报「没有任何下载链接」。
- `id` 必须全局唯一，新增语言时不要复制旧 `id` 后忘了改语言段。