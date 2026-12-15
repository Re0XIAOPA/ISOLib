# data 目录结构

```text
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
```

## 为什么按「版本」拆文件，而不是按「语言/架构」建文件夹

你设想的 `Windows/11/26H1/简体中文/Arm64` 目录能表达层级，但 6 个 Windows 版本 × 2 种语言 × 2 种架构
就会变成 24 个目录，改一个字段要在多层之间跳。现在把语言、架构、版本类型放进版本文件的
`variants` 数组：新增一个语言只加一个对象，新增一个版本只加一个文件，维护成本最低。

## 新增一个版本

1. 复制同系统最近的版本文件，重命名成新的版本号（例如 `26h2.json`）。
2. 改 `version` / `build` / `channel` / `release_date` / `eol`。
3. 把旧版本里的 `latest` 改成 `false`，给新版本标 `true`。
4. 逐个核对 `variants` 的 `language_name`、`filename`、`size_bytes`、`sha256`。
5. 在 `links` 里补下载来源，`status` 用 `active` / `unchecked` / `dead`。
6. `npx next build` → `node scripts/check-links.js`。

## 下载源 links 字段

| 字段 | 说明 |
| --- | --- |
| `id` | 全局唯一，建议 `{release_id}-{provider}` |
| `provider` | 必须是 `data/site/providers.json` 里存在的 id |
| `url` | 分享页或直链；BT 填 `.torrent` 地址，eD2k 填 `ed2k://` |
| `link_type` | `share` / `direct` / `magnet` / `ed2k` / `torrent` |
| `speed` | `fast` / `medium` / `slow`，仅作展示参考，可填 `null` |
| `access_code` | 提取码，没有填 `null` |
| `status` | `active` 可用 / `unchecked` 待巡检 / `dead` 已失效 |
| `requires_signin` | 是否需要登录该网盘账号；不代表必须开通会员 |
| `note` | 一句说明，中文站展示；英文站不展示 |
| `last_checked_at` | 最近一次巡检时间，ISO 8601 |

## 数据真实性底线

- `sha256` 只能填厂商公布的官方值；未公布填 `null`，页面显示「待补充」。
- 网盘分享链接失效后改为 `dead`，不要删除，保留巡检记录。
- `filename` 必须与官方文件名一致，否则校验码对不上。

## 消费者版 / 商业版怎么表示

不需要为「消费者版」和「商业版」各建一层目录。它们属于同一个版本号，用 `variants[].edition` 区分：

| 实际镜像 | `edition` | 说明 |
| --- | --- | --- |
| Windows 11 消费者版（家庭版 / 专业版 / 教育版合一） | `Multi-Edition (Consumer)` | 安装时按授权选择具体版本 |
| Windows 11 商业版（企业版 / 教育版 / 专业版） | `Multi-Edition (Business)` | 批量授权场景 |
| 单独的企业版 | `Enterprise` | 只含企业版 |
| 单独的 LTSC | `Enterprise LTSC` | 长期服务频道 |

家庭版、专业版、专业工作站版、教育版、教育工作站版本身不再单独建条目——它们都在
Multi-Edition 镜像里，页面用 `edition` + `notes` 说明「安装时可选择哪些版本」即可。
只有厂商单独发布（独立文件名、独立校验码）的镜像才新增一条 variant。

## 和「Windows > 11 > 26H1 > 简体中文 > Arm64」怎么对应

```text
data/catalog/windows/windows-11/versions/26h1.json   ← 版本这一层是文件，不是文件夹
└── variants[] 里的一条：
    language = "zh-CN"        ← 简体中文
    arch = "Arm64"            ← 架构
    edition = "Multi-Edition (Business)"  ← 消费者版 / 商业版
```

这样 6 个 Windows 版本 × 2 种语言 × 2 种架构 × 2 类版本，只需要 6 个版本文件，
每条镜像仍然能精确定位到语言、架构与版本类型。
