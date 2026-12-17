# 手动添加下载数据说明

自动脚本只维护这几个文件，**不要手动改它们**（下次刷新会被覆盖或清理）：

- `data/site/windows-official.json`
- `data/site/windows-hashes.json`
- `data/site/linux-auto.json`
- 各 Linux 版本里带 `"auto_generated": true` 的自动条目

Windows 和 Linux 的手动数据统一写进 `data/site/manual-links.json`。它和自动抓取完全隔离，脚本不会碰；页面构建时会把两边合并，所以手动加网盘、镜像、备用直链、ED2K 或 BT 磁力链接都不会和自动数据冲突。改完提交并推送即可，GitHub Actions 部署后自动出现在页面上。

> `next.itellyou.cn` 明确禁止脚本抓取，本站不会自动采集，也不会用巡检脚本访问它：`scripts/check_links.py` 遇到 `provider: "itellyou"` 或域名含 `itellyou.cn` 的条目会直接跳过网络请求，只校验 URL 格式；ED2K / BT 仅做本地格式校验。iTellYou 相关内容全部由你手动复制、手动写入 `manual-links.json`。

## 字段说明

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `product` | 是 | 产品短名，如 `windows-11`、`windows-server`、`ubuntu`、`debian`、`centos` |
| `version` | 是 | 版本号，**必须和页面上显示的版本一致**，如 `25H2`、`26H2`、`2025`、`26.10` |
| `edition` | 否 | 版本类型，如 Windows 11 的 `多版本 ISO（消费者版）`、`家庭版（仅限中国）`、`专业中文版（仅限中国）`，Windows Server 的 `标准版 / 数据中心版`；不写则挂到该版本所有类型 |
| `language` | 否 | 语言代码，如 `zh-CN`、`en-US`；不写则挂到该版本所有语言 |
| `arch` | 否 | 架构，如 `x64`、`arm64`；不写则挂到该版本所有架构 |
| `provider` | 是 | 来源 ID，参考 `data/site/providers.json`，网盘如 `baidu`、`aliyunpan`、`quark`、`123`、`xunlei`、`uc`，镜像站如 `aliyun`、`tuna`、`ustc`、`official` |
| `url` | 是 | 下载链接或分享链接；`share`/`direct`/`torrent` 用 `http(s)://`，`ed2k` 用 `ed2k://`，`magnet` 用 `magnet:?` |
| `access_code` | 否 | 网盘提取码，没有就不写 |
| `link_type` | 否 | `share`（网盘分享页，默认）、`direct`（直链）、`ed2k`、`magnet`（BT 磁力）或 `torrent`（.torrent 文件 URL） |
| `status` | 否 | `active`（默认，可用）、`dead`（失效）、`unchecked`（待检查） |
| `requires_signin` | 否 | 是否需要登录，网盘一般写 `true` |
| `speed` | 否 | 标注速度：`fast`、`medium`、`slow`，可不写 |
| `note` | 否 | 备注，如“百度网盘备用”“阿里云镜像” |
| `last_checked_at` | 否 | 上次检查时间，`YYYY-MM-DD` 或 ISO 时间，可不写 |

匹配规则：`product` + `version` 必配，`edition` / `language` / `arch` 写哪个就只匹配哪个，没写的维度不限制。所以不写三个可选项时，一条链接会出现在该版本的全部变体里。

## 示例

### Windows 加一条百度网盘分享

挂到 Windows 11 26H2 的消费者版多版本 ISO、简体中文、x64：

```json
{
  "links": [
    {
      "product": "windows-11",
      "version": "26H2",
      "edition": "多版本 ISO（消费者版）",
      "language": "zh-CN",
      "arch": "x64",
      "provider": "baidu",
      "url": "https://pan.baidu.com/s/你的分享链接",
      "access_code": "abcd",
      "link_type": "share",
      "status": "active",
      "requires_signin": true,
      "speed": "fast",
      "note": "百度网盘备用"
    }
  ]
}
```

Windows Server 2025 标准版/数据中心版、英文、x64 同理，把 `product` 写成 `windows-server`、`version` 写成 `2025`、`edition` 写成 `标准版 / 数据中心版`、`language` 写成 `en-US`。

### Linux 加一条阿里云盘分享

只精准挂到 Ubuntu 26.10 的简体中文 x64 变体：

```json
{
  "links": [
    {
      "product": "ubuntu",
      "version": "26.10",
      "language": "zh-CN",
      "arch": "x64",
      "provider": "aliyunpan",
      "url": "https://www.alipan.com/s/你的分享链接",
      "access_code": "",
      "link_type": "share",
      "status": "active",
      "requires_signin": true,
      "note": "阿里云盘备用"
    }
  ]
}
```

如果这条链接涵盖该版本所有架构/语言（比如一个合集中的网盘链接），删掉 `language` 和 `arch` 即可。Windows 的 `edition`、Linux 的 `edition` 不确定时可以省略，先让链接挂到整个版本，不要猜。

### Linux 加一条直链镜像

```json
{
  "links": [
    {
      "product": "debian",
      "version": "13.8.0",
      "provider": "aliyun",
      "url": "https://mirrors.aliyun.com/debian-cd/13.8.0/amd64/iso-cd/debian-13.8.0-amd64-netinst.iso",
      "link_type": "direct",
      "status": "active",
      "requires_signin": false,
      "speed": "fast",
      "note": "阿里云镜像手动补充"
    }
  ]
}
```

### iTellYou 原版索引（跳转 iTellYou 官网）

`provider` 写 `itellyou`、`link_type` 写 `share`，`url` 写 iTellYou 原版索引页面地址。详情页按钮会显示该条镜像的 `filename`（文件名 + 扩展名），点击后在新标签页打开 iTellYou 页面，不会改成“前往下载”之类的文案，也不搬运 iTellYou 的 BT / ED2K：

```json
{
  "links": [
    {
      "product": "windows-11",
      "version": "26H2",
      "edition": "多版本 ISO（消费者版）",
      "language": "zh-CN",
      "arch": "x64",
      "provider": "itellyou",
      "url": "https://next.itellyou.cn/Original/Index?id=你的目标页面",
      "link_type": "share",
      "status": "active",
      "requires_signin": true,
      "note": "手动登记的 iTellYou 原版索引入口"
    }
  ]
}
```

### ED2K / BT 磁力链接（复制，不点击下载 ISO）

`provider` 写 `itellyou`（或你自己新增的 P2P 来源），`link_type` 写 `ed2k` / `magnet` / `torrent`。详情页和全部镜像页里，这类条目点击后是**复制链接**按钮，不会打开 ISO 下载：

```json
{
  "links": [
    {
      "product": "windows-11",
      "version": "26H2",
      "edition": "多版本 ISO（消费者版）",
      "language": "zh-CN",
      "arch": "x64",
      "provider": "itellyou",
      "url": "magnet:?xt=urn:btih:40位或32位infohash&dn=zh-cn_windows_11_consumer_editions_version_26h2_x64_dvd_xxx.iso",
      "link_type": "magnet",
      "status": "unchecked",
      "requires_signin": false,
      "note": "手动整理自 iTellYou，未自动抓取"
    },
    {
      "product": "windows-11",
      "version": "26H2",
      "edition": "多版本 ISO（消费者版）",
      "language": "zh-CN",
      "arch": "x64",
      "provider": "itellyou",
      "url": "ed2k://|file|zh-cn_windows_11_consumer_editions_version_26h2_x64_dvd_xxx.iso|8984|32位MD4|/",
      "link_type": "ed2k",
      "status": "unchecked",
      "requires_signin": false
    }
  ]
}
```

巡检说明：ED2K / BT 无法像 HTTP 直链那样用 HEAD 判断做种情况。`scripts/check_links.py` 会校验协议格式、文件大小与哈希字段：格式合法记为 `active`，格式错误记为 `dead`，并更新 `last_checked_at`；不会访问 iTellYou 或任何第三方站点。

## 生效方式

1. 编辑 `data/site/manual-links.json`，JSON 必须合法，`links` 是数组。
2. 本地验证：`npm run build`，打开对应产品页检查是否出现。
3. 提交并推送到 GitHub：`git add data/site/manual-links.json`、`git commit`、`git push`，等待部署工作流完成即可。

注意：`manual-links.json` 里写错的 `product` / `version` 不会报错，只会匹配不到任何版本；确认页面上显示的版本号与文件里一致。如果产品页面本身被撤掉或版本被删除，对应手动链接也不会显示，但文件内容仍保留，之后恢复版本会重新生效。