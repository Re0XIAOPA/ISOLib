#!/usr/bin/env python3
"""数据自检脚本

在构建前校验 data/*.json 的字段完整性与引用关系，避免出现
“链接指向不存在的 release”“产品没有版本”“哈希格式错误”等问题。

用法：python scripts/validate_data.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

FILES = {
    "products": DATA_DIR / "products.json",
    "releases": DATA_DIR / "releases.json",
    "links": DATA_DIR / "links.json",
    "providers": DATA_DIR / "providers.json",
}

REQUIRED = {
    "products": ["slug", "name", "family", "vendor", "tagline", "official_url", "accent", "mark"],
    "releases": [
        "id",
        "product_slug",
        "version",
        "build",
        "channel",
        "edition",
        "language",
        "arch",
        "filename",
        "size_bytes",
        "release_date",
        "support_status",
    ],
    "links": ["id", "release_id", "provider", "url", "link_type", "status", "requires_membership"],
    "providers": ["id", "name", "short", "color", "kind"],
}

HEX64 = re.compile(r"^[a-fA-F0-9]{64}$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

errors: list[str] = []
warnings: list[str] = []


def load() -> dict[str, list]:
    data = {}
    for key, path in FILES.items():
        if not path.exists():
            errors.append(f"缺少文件：{path.relative_to(ROOT)}")
            data[key] = []
            continue
        try:
            data[key] = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{path.name} JSON 语法错误：{exc}")
            data[key] = []
    return data


def check_required(kind: str, items: list) -> None:
    optional_empty = {"language", "eol", "access_code", "note"}
    for index, item in enumerate(items):
        for field in REQUIRED[kind]:
            if field not in item:
                errors.append(f"{kind}[{index}] 缺少字段 {field}（id={item.get('id', index)}）")
            elif item[field] in (None, "") and field not in optional_empty:
                errors.append(
                    f"{kind}[{index}] 字段 {field} 为空（id={item.get('id', index)}）"
                )


def check_unique(kind: str, items: list, key: str = "id") -> None:
    seen = set()
    for item in items:
        value = item.get(key)
        if not value:
            continue
        if value in seen:
            errors.append(f"{kind} 中 {key} 重复：{value}")
        seen.add(value)


def main() -> int:
    data = load()
    products, releases, links, providers = (
        data["products"],
        data["releases"],
        data["links"],
        data["providers"],
    )

    for kind in ("products", "releases", "links", "providers"):
        check_required(kind, data[kind])
        check_unique(kind, data[kind])

    product_slugs = {p.get("slug") for p in products}
    release_ids = {r.get("id") for r in releases}
    provider_ids = {p.get("id") for p in providers}

    # 产品：family 合法、accent 是色值
    for product in products:
        if product.get("family") not in {"windows", "linux", "office"}:
            errors.append(f"产品 {product.get('slug')} 的 family 非法：{product.get('family')}")
        accent = product.get("accent", "")
        if not re.match(r"^#[0-9a-fA-F]{6}$", accent):
            errors.append(f"产品 {product.get('slug')} 的 accent 需为 #RRGGBB：{accent}")

    # 版本：产品存在、哈希格式、日期格式、体积为正
    for release in releases:
        rid = release.get("id")
        if release.get("product_slug") not in product_slugs:
            errors.append(f"版本 {rid} 关联的产品不存在：{release.get('product_slug')}")
        sha = release.get("sha256")
        if sha and not HEX64.match(sha):
            errors.append(f"版本 {rid} 的 sha256 格式不正确")
        for field in ("release_date", "eol"):
            value = release.get(field)
            if value and not DATE.match(value):
                errors.append(f"版本 {rid} 的 {field} 需为 YYYY-MM-DD：{value}")
        size = release.get("size_bytes")
        if not isinstance(size, int) or size <= 0:
            errors.append(f"版本 {rid} 的 size_bytes 必须为正整数")
        if release.get("support_status") not in {"supported", "discontinued"}:
            errors.append(f"版本 {rid} 的 support_status 非法")
        if not release.get("sha256"):
            warnings.append(f"版本 {rid} 未收录 SHA-256")

    # 链接：版本 / 网盘存在，状态与类型合法
    for link in links:
        lid = link.get("id")
        if link.get("release_id") not in release_ids:
            errors.append(f"链接 {lid} 关联的版本不存在：{link.get('release_id')}")
        if link.get("provider") not in provider_ids:
            errors.append(f"链接 {lid} 的网盘未定义：{link.get('provider')}")
        if link.get("status") not in {"active", "dead", "unchecked"}:
            errors.append(f"链接 {lid} 的 status 非法：{link.get('status')}")
        if link.get("link_type") not in {"share", "direct", "magnet", "ed2k", "torrent"}:
            errors.append(f"链接 {lid} 的 link_type 非法：{link.get('link_type')}")
        url = link.get("url", "")
        if not url.startswith(("http://", "https://", "ed2k://", "magnet:")):
            errors.append(f"链接 {lid} 的 url 不可识别：{url[:40]}")
        if link.get("link_type") == "ed2k" and not url.startswith("ed2k://"):
            errors.append(f"链接 {lid} 标记为 ed2k 但 url 不是 ed2k://")
        if link.get("link_type") in {"share", "direct"} and not url.startswith("http"):
            errors.append(f"链接 {lid} 标记为 {link.get('link_type')} 但 url 不是 http(s)")

    # 交叉检查：每个版本至少有一条链接；每个产品至少一个 latest
    link_by_release: dict[str, int] = {}
    for link in links:
        link_by_release[link.get("release_id")] = link_by_release.get(link.get("release_id"), 0) + 1
    for release in releases:
        if link_by_release.get(release.get("id"), 0) == 0:
            errors.append(f"版本 {release.get('id')} 没有任何下载链接")

    for product in products:
        own = [r for r in releases if r.get("product_slug") == product.get("slug")]
        if not own:
            errors.append(f"产品 {product.get('slug')} 没有任何版本")
        elif not any(r.get("latest") for r in own):
            warnings.append(f"产品 {product.get('slug')} 没有标记 latest 的版本")

    # 输出
    print(f"产品 {len(products)} · 版本 {len(releases)} · 链接 {len(links)} · 网盘 {len(providers)}")
    for warning in warnings[:20]:
        print(f"WARN  {warning}")
    if len(warnings) > 20:
        print(f"WARN  …… 另有 {len(warnings) - 20} 条警告")

    if errors:
        print()
        for error in errors:
            print(f"ERROR {error}")
        print(f"\n共 {len(errors)} 个错误")
        return 1

    print("\n数据校验通过")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
