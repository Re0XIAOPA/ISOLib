#!/usr/bin/env python3
"""数据自检脚本

校验 data/catalog 分层目录与 data/site 站点数据的字段完整性与引用关系，
避免出现“链接指向不存在的版本”“产品没有版本”“哈希格式错误”等问题。

用法：python scripts/validate_data.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_DIR = ROOT / "data" / "catalog"
SITE_DIR = ROOT / "data" / "site"

REQUIRED_PRODUCT = [
    "slug", "name", "family", "vendor", "tagline", "tagline_en", "description",
    "description_en", "official_url", "accent", "mark", "tags",
]
REQUIRED_VERSION = ["version", "build", "channel", "release_date", "support_status", "variants"]
REQUIRED_VARIANT = [
    "id", "edition", "language", "language_name", "arch", "filename",
    "size_bytes", "official_url",
]
REQUIRED_LINK = ["id", "provider", "url", "link_type", "status", "requires_signin"]
REQUIRED_PROVIDER = ["id", "name", "short", "color", "kind"]

HEX64 = re.compile(r"^[a-fA-F0-9]{64}$")
HEX128 = re.compile(r"^[a-fA-F0-9]{128}$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

errors: list[str] = []
warnings: list[str] = []


def read_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        errors.append(f"{path.relative_to(ROOT)} JSON 语法错误：{exc}")
        return None


def load() -> tuple[list, list, list, list]:
    products, releases, links = [], [], []
    if not CATALOG_DIR.exists():
        errors.append("缺少目录 data/catalog")
        return products, releases, links, []

    for family_dir in sorted(p for p in CATALOG_DIR.iterdir() if p.is_dir()):
        for product_dir in sorted(p for p in family_dir.iterdir() if p.is_dir()):
            product_file = product_dir / "product.json"
            if not product_file.exists():
                # 只剩 README 的历史目录（例如 Windows 已迁到 site/windows-catalog.json）不算错误
                warnings.append(f"{product_dir.relative_to(ROOT)} 没有 product.json，已跳过")
                continue
            product = read_json(product_file)
            if product is None:
                continue
            for field in REQUIRED_PRODUCT:
                if field not in product:
                    errors.append(f"{product_dir.name}/product.json 缺少字段 {field}")
            product["_family_dir"] = family_dir.name
            product["_dir"] = str(product_dir.relative_to(ROOT))
            products.append(product)

            versions_dir = product_dir / "versions"
            if not versions_dir.exists():
                warnings.append(f"{product_dir.name} 没有 versions 目录")
                continue
            for version_file in sorted(versions_dir.glob("*.json")):
                doc = read_json(version_file)
                if doc is None:
                    continue
                for field in REQUIRED_VERSION:
                    if field not in doc:
                        errors.append(f"{version_file.relative_to(ROOT)} 缺少字段 {field}")
                variants = doc.get("variants") or []
                if not variants:
                    errors.append(f"{version_file.relative_to(ROOT)} 的 variants 为空")
                for index, variant in enumerate(variants):
                    label = f"{version_file.name}#{index}"
                    for field in REQUIRED_VARIANT:
                        if field not in variant:
                            errors.append(f"{label} 缺少字段 {field}")
                    release = dict(variant)
                    release.update(
                        product_slug=product.get("slug"),
                        version=doc.get("version"),
                        build=doc.get("build"),
                        channel=doc.get("channel"),
                        release_date=doc.get("release_date"),
                        eol=doc.get("eol"),
                        support_status=doc.get("support_status"),
                        _source=str(version_file.relative_to(ROOT)),
                    )
                    releases.append(release)
                    for link in variant.get("links") or []:
                        link = dict(link)
                        link["release_id"] = variant.get("id")
                        link["_source"] = str(version_file.relative_to(ROOT))
                        links.append(link)

    providers_file = SITE_DIR / "providers.json"
    providers = read_json(providers_file) if providers_file.exists() else []
    if not providers_file.exists():
        errors.append("缺少 data/site/providers.json")
    return products, releases, links, providers or []


def main() -> int:
    products, releases, links, providers = load()

    product_slugs = {p.get("slug") for p in products}
    release_ids = {r.get("id") for r in releases}
    provider_ids = {p.get("id") for p in providers}

    seen_ids: dict[str, str] = {}
    for release in releases:
        rid = release.get("id")
        if rid in seen_ids:
            errors.append(f"版本 id 重复：{rid}（{seen_ids[rid]} 与 {release.get('_source')}）")
        seen_ids[rid] = release.get("_source", "")

    seen_links: set[str] = set()
    for link in links:
        if link.get("id") in seen_links:
            errors.append(f"链接 id 重复：{link.get('id')}（{link.get('_source')}）")
        seen_links.add(link.get("id"))

    for product in products:
        if product.get("family") not in {"windows", "linux", "office"}:
            errors.append(f"产品 {product.get('slug')} 的 family 非法：{product.get('family')}")
        if product.get("_family_dir") != product.get("family"):
            errors.append(
                f"产品 {product.get('slug')} 放在 {product.get('_family_dir')} 目录，但 family 写的是 {product.get('family')}"
            )
        if product.get("slug") != Path(product["_dir"]).name:
            errors.append(f"{product['_dir']} 的 slug 与文件夹名不一致")
        accent = product.get("accent", "")
        if not re.match(r"^#[0-9a-fA-F]{6}$", accent):
            errors.append(f"产品 {product.get('slug')} 的 accent 需为 #RRGGBB：{accent}")

    link_release_ids = {link.get("release_id") for link in links}

    # Office 现代版本统一走自动刷新的官方 ODT 直链（data/site/office-official.json）
    office_official_file = SITE_DIR / "office-official.json"
    office_linked_ids: set[str] = set()
    if office_official_file.exists():
        office_official = read_json(office_official_file) or {}
        odt = office_official.get("odt") or {}
        odt_url = str(odt.get("url", ""))
        odt_name = str(odt.get("filename", ""))
        odt_sha = str(odt.get("sha256", ""))
        if not odt_url.startswith("https://download.microsoft.com/"):
            errors.append("office-official.json 的 ODT 直链必须位于 download.microsoft.com")
        if not odt_name.startswith("officedeploymenttool_") or not odt_name.endswith(".exe"):
            errors.append("office-official.json 的 ODT 文件名不合法")
        if not HEX64.match(odt_sha):
            errors.append("office-official.json 的 ODT sha256 格式不正确")
        if not isinstance(odt.get("size_bytes"), int) or odt.get("size_bytes", 0) <= 0:
            errors.append("office-official.json 的 ODT size_bytes 不合法")
        office_slugs = {p.get("slug") for p in products if p.get("family") == "office"}
        if odt_url.startswith("https://download.microsoft.com/") and HEX64.match(odt_sha):
            office_linked_ids = {
                r.get("id") for r in releases if r.get("product_slug") in office_slugs
            }
    else:
        warnings.append("缺少 data/site/office-official.json，Office 现代版本暂无直链")
    link_release_ids |= office_linked_ids

    for release in releases:
        rid = release.get("id")
        if release.get("product_slug") not in product_slugs:
            errors.append(f"版本 {rid} 关联的产品不存在：{release.get('product_slug')}")
        sha = release.get("sha256")
        sha512 = release.get("sha512")
        if sha and not HEX64.match(sha):
            errors.append(f"版本 {rid} 的 sha256 格式不正确")
        if sha512 and not HEX128.match(sha512):
            errors.append(f"版本 {rid} 的 sha512 格式不正确")
        for field in ("release_date", "eol"):
            value = release.get(field)
            if value and not DATE.match(value):
                errors.append(f"版本 {rid} 的 {field} 需为 YYYY-MM-DD：{value}")
        size = release.get("size_bytes")
        if not isinstance(size, int) or size < 0:
            errors.append(f"版本 {rid} 的 size_bytes 必须是非负整数（0 表示尚未登记）")
        if release.get("support_status") not in {"supported", "discontinued"}:
            errors.append(f"版本 {rid} 的 support_status 非法")
        if rid in link_release_ids and rid not in office_linked_ids and not sha and not sha512:
            errors.append(f"版本 {rid} 有下载链接但缺少 SHA-256 / SHA-512 校验码")

    for link in links:
        lid = link.get("id")
        label = f"链接 {lid}（{link.get('_source')}）"
        if link.get("release_id") not in release_ids:
            errors.append(f"{label} 关联的版本不存在：{link.get('release_id')}")
        if link.get("provider") not in provider_ids:
            errors.append(f"{label} 的下载源未定义：{link.get('provider')}")
        if link.get("status") not in {"active", "dead", "unchecked"}:
            errors.append(f"{label} 的 status 非法：{link.get('status')}")
        link_type = link.get("link_type")
        if link_type not in {"share", "direct", "magnet", "ed2k", "torrent"}:
            errors.append(f"{label} 的 link_type 非法：{link_type}")
        url = link.get("url", "")
        if not url.startswith(("http://", "https://", "ed2k://", "magnet:")):
            errors.append(f"{label} 的 url 不可识别：{url[:40]}")
        if link_type == "ed2k" and not url.startswith("ed2k://"):
            errors.append(f"{label} 标记为 ed2k 但 url 不是 ed2k://")
        if link_type == "magnet" and not url.startswith("magnet:"):
            errors.append(f"{label} 标记为 magnet 但 url 不是 magnet:")
        if link_type in {"share", "direct", "torrent"} and not url.startswith("http"):
            errors.append(f"{label} 标记为 {link_type} 但 url 不是 http(s)")

    windows_path = SITE_DIR / "windows-catalog.json"
    if windows_path.exists():
        windows_spec = read_json(windows_path)
        for entry in windows_spec.get("products") or []:
            product_defaults = entry.get("defaults") or {}
            for version in entry.get("versions") or []:
                version_label = f"{entry.get('slug')}/{version.get('slug')}"
                editions = version.get("editions") or product_defaults.get("editions") or [{"name": "多版本合集"}]
                archs = version.get("archs") or product_defaults.get("archs") or ["x64"]
                languages = (
                    version.get("languages")
                    or product_defaults.get("languages")
                    or (windows_spec.get("defaults") or {}).get("languages")
                    or [{"code": "zh-CN", "name": "简体中文"}]
                )
                w_links = version.get("links") or []
                w_sha = version.get("sha256")
                w_sha512 = version.get("sha512")
                if w_sha and not HEX64.match(w_sha):
                    errors.append(f"{version_label} 的 sha256 格式不正确")
                if w_sha512 and not HEX128.match(w_sha512):
                    errors.append(f"{version_label} 的 sha512 格式不正确")
                if w_links and not w_sha and not w_sha512:
                    errors.append(f"{version_label} 有下载链接但缺少 SHA-256 / SHA-512 校验码")
                for link in w_links:
                    link_label = f"清单链接 {link.get('id')}（{version_label}）"
                    if link.get("provider") not in provider_ids:
                        errors.append(f"{link_label} 的下载源未定义：{link.get('provider')}")
                    if link.get("status") not in {"active", "dead", "unchecked"}:
                        errors.append(f"{link_label} 的 status 非法")
                    link_url = link.get("url", "")
                    if not link_url.startswith(("http://", "https://", "ed2k://", "magnet:")):
                        errors.append(f"{link_label} 的 url 不可识别：{link_url[:40]}")

    manual_file = SITE_DIR / "manual-links.json"
    if manual_file.exists():
        manual_doc = read_json(manual_file)
        manual_links = []
        if isinstance(manual_doc, list):
            manual_links = manual_doc
        elif isinstance(manual_doc, dict):
            manual_links = manual_doc.get("links") or []
        for index, entry in enumerate(manual_links):
            label = f"手动链接 manual-{index + 1}"
            if not isinstance(entry, dict):
                errors.append(f"{label} 不是对象")
                continue
            for field in ("product", "version", "provider", "url"):
                if not entry.get(field):
                    errors.append(f"{label} 缺少字段 {field}")
            if entry.get("provider") and entry.get("provider") not in provider_ids:
                errors.append(f"{label} 的下载源未定义：{entry.get('provider')}")
            link_type = entry.get("link_type", "share")
            if link_type not in {"share", "direct", "magnet", "ed2k", "torrent"}:
                errors.append(f"{label} 的 link_type 非法：{link_type}")
            if entry.get("status", "active") not in {"active", "dead", "unchecked"}:
                errors.append(f"{label} 的 status 非法")
            url = str(entry.get("url") or "")
            if link_type == "ed2k" and not url.startswith("ed2k://"):
                errors.append(f"{label} 标记为 ed2k 但 url 不是 ed2k://")
            elif link_type == "magnet" and not url.startswith("magnet:"):
                errors.append(f"{label} 标记为 magnet 但 url 不是 magnet:")
            elif link_type in {"share", "direct", "torrent"} and not url.startswith(("http://", "https://")):
                errors.append(f"{label} 标记为 {link_type} 但 url 不是 http(s)")

    tools_file = SITE_DIR / "tools.json"
    tool_count = 0
    if not tools_file.exists():
        errors.append("缺少 data/site/tools.json")
    else:
        tools_doc = read_json(tools_file)
        if isinstance(tools_doc, dict):
            tools = tools_doc.get("tools") or []
            tool_count = len(tools)
            seen_tools: set[str] = set()
            catalog_slugs = {
                (p.get("slug") or "")
                for p in (read_json(SITE_DIR / "windows-catalog.json") or {}).get("products", [])
                if isinstance(p, dict)
            } | {p.get("slug") for p in products}
            for tool in tools:
                if not isinstance(tool, dict):
                    errors.append("tools.json 中存在非对象条目")
                    continue
                slug = str(tool.get("slug") or "")
                label = f"工具 {slug or '?'}"
                if not slug:
                    errors.append("tools.json 存在缺少 slug 的工具")
                elif slug in seen_tools:
                    errors.append(f"工具 slug 重复：{slug}")
                seen_tools.add(slug)
                if slug in catalog_slugs:
                    errors.append(f"{label} 与系统镜像产品 slug 冲突")
                if tool.get("family") not in {"activation", "office"}:
                    errors.append(f"{label} 的 family 非法：{tool.get('family')}")
                for field in ("name", "mark", "vendor", "tagline", "description", "version", "status"):
                    if not tool.get(field):
                        errors.append(f"{label} 缺少字段 {field}")
                if tool.get("status") not in {"active", "low-frequency", "discontinued", "source-gone"}:
                    errors.append(f"{label} 的 status 非法：{tool.get('status')}")
                # 源站在 GitHub 上整体 404 时由 fetch_tools.py 标为 source-gone：失效链接已下架，
                # 不再要求保留下载链接与 release 入口，只保留历史版本信息
                source_gone = tool.get("status") == "source-gone"
                accent = str(tool.get("accent") or "")
                if not re.match(r"^#[0-9a-fA-F]{6}$", accent):
                    errors.append(f"{label} 的 accent 需为 #RRGGBB：{accent}")
                status_label = tool.get("status_label") or {}
                if not status_label.get("cn") or not status_label.get("en"):
                    errors.append(f"{label} 缺少中英文 status_label")
                steps = tool.get("steps") or {}
                if not isinstance(steps.get("cn"), list) or not steps.get("cn"):
                    errors.append(f"{label} 缺少中文使用步骤")
                if not isinstance(steps.get("en"), list) or not steps.get("en"):
                    errors.append(f"{label} 缺少英文使用步骤")
                for field in ("homepage", "repo_url", "release_url", "download_page"):
                    value = tool.get(field)
                    if value and not str(value).startswith("https://"):
                        errors.append(f"{label} 的 {field} 需为 https 地址：{value}")
                tool_links = tool.get("links") or []
                if tool.get("auto_update") and not tool_links and not source_gone:
                    errors.append(f"{label} 标记为自动更新但没有任何下载链接")
                if tool.get("auto_update"):
                    if not source_gone and (
                        not tool.get("release_url")
                        or not str(tool.get("release_url")).startswith("https://github.com/")
                    ):
                        errors.append(f"{label} 自动更新条目缺少 GitHub release_url")
                    if not tool.get("released_at") and not tool.get("published_at"):
                        errors.append(f"{label} 自动更新条目缺少发布时间")
                    if tool.get("update_kind") == "office-tool-plus" and not source_gone:
                        archs = {link.get("arch") for link in tool_links}
                        if not {"x64", "arm64"} <= archs:
                            errors.append(f"{label} 的 Office Tool Plus 链接缺少 x64 / arm64")
                        for link in tool_links:
                            if not isinstance(link, dict):
                                continue
                            if link.get("runtime") not in {"with-runtime", "no-runtime"}:
                                errors.append(
                                    f"{label} 的链接 {link.get('id') or '?'} 缺少 runtime"
                                )
                            if link.get("format") not in {"zip", "7z"}:
                                errors.append(
                                    f"{label} 的链接 {link.get('id') or '?'} 缺少 format"
                                )
                seen_tool_links: set[str] = set()
                for link in tool_links:
                    if not isinstance(link, dict):
                        errors.append(f"{label} 存在非对象下载链接")
                        continue
                    link_id = str(link.get("id") or "")
                    link_label = f"{label} 的链接 {link_id or '?'}"
                    if not link_id:
                        errors.append(f"{label} 存在缺少 id 的下载链接")
                    elif link_id in seen_tool_links:
                        errors.append(f"{link_label} id 重复")
                    seen_tool_links.add(link_id)
                    if not str(link.get("filename") or "").strip():
                        errors.append(f"{link_label} 缺少 filename")
                    if not str(link.get("url") or "").startswith("https://"):
                        errors.append(f"{link_label} 的 url 不是 https 地址")
                    if not str(link.get("name") or "").strip():
                        errors.append(f"{link_label} 缺少来源名称 name")
                    size = link.get("size_bytes")
                    if size is not None and (not isinstance(size, int) or size < 0):
                        errors.append(f"{link_label} 的 size_bytes 必须是非负整数")
                    runtime = link.get("runtime")
                    if runtime is not None and runtime not in {"with-runtime", "no-runtime"}:
                        errors.append(f"{link_label} 的 runtime 非法：{runtime}")
                    archive_format = link.get("format")
                    if archive_format is not None and archive_format not in {"zip", "7z"}:
                        errors.append(f"{link_label} 的 format 非法：{archive_format}")
                    homepage = link.get("homepage")
                    if homepage and not str(homepage).startswith("https://"):
                        errors.append(f"{link_label} 的 homepage 需为 https 地址")
        elif tools_doc is not None:
            errors.append("tools.json 顶层必须是对象")

    for product in products:
        own = [r for r in releases if r.get("product_slug") == product.get("slug") and r.get("id") in link_release_ids]
        if not own:
            warnings.append(f"产品 {product.get('slug')} 暂无登记下载链接")
        elif not any(r.get("latest") for r in own):
            warnings.append(f"产品 {product.get('slug')} 没有标记 latest 的可下载版本")

    print(
        f"产品 {len(products)} · 版本 {len(releases)} · 链接 {len(links)} · "
        f"下载源 {len(providers)} · 工具 {tool_count}"
    )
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
