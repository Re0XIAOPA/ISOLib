# 下载链接健康度与失效链接的处理

## 为什么会失效

本站的下载源分三类：官方直链、国内高校/企业镜像站、需要登录的网盘分享页。镜像站会定期淘汰旧东西：

- 发行版 EOL 后，镜像站陆续清掉旧版本目录（Alpine 3.20、openSUSE Leap 15.3）；
- Kali、CentOS Stream 这类滚动/快照发行版，镜像站只保留当前一轮（Kali 2026.2 被 2026.3 顶掉，CentOS Stream 9 换快照后旧 ISO 就没）；
- 部分镜像站会自行清理不再活跃的 releases 目录（如沈阳航空航天大学、兰州大学的旧 release）。

这些文件是上游真的删了，不是本站写错地址，重试也回不来。

## 站点怎么处理

1. `scripts/check_links.py` 每周巡检：直链只用 HEAD / Range GET 读前 1KB，不整包下载；404/410 才判 `dead`，403/429/5xx 一律 `unchecked`，不会被误判成失效。
2. `scripts/prune_dead_links.py` 紧跟着清理：同一镜像条目还有可用源时，只删掉失效的那几条来源；全部来源失效的条目整条下线，页面与 sitemap 一并消失。
3. 状态页 `/status` 仍保留「已失效」分组作为兜底，正常情况下这个数字应该是 0。

## 手动处理

```bash
python scripts/prune_dead_links.py --dry-run   # 先看会删什么
python scripts/prune_dead_links.py             # 真删
```

也可以在 Actions 里手动跑 `Prune dead links`。

## 维护建议

同一个镜像条目尽量保留 3 条以上不同来源，这样单个镜像淘汰时页面不会立刻变成无源可用；官方直链优先保留，镜像站作为加速备选。
