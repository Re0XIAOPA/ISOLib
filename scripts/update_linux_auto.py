#!/usr/bin/env python3
"""Linux 最新版本自动发现（保守模式，防误抓、防误写）

工作方式：
1. 只读取各发行版官方发布索引和官方校验和文件（小文件，不做大文件下载）；
2. 只有当「官方校验和里能找到新版本 ISO 的 SHA256」且「官方源 + 至少一个镜像源
   HEAD 探测可用」时，才复用同产品旧版本模板生成新版本 JSON；
3. 自动生成的文件登记在 data/site/linux-auto.json；后续官方索引里连续两轮
   找不到该自动版本时删除它（手动维护的版本文件永远不会被改或删）；
4. 镜像探测使用 HEAD / Range 小字节，单线程、每次间隔 0.25 秒，避免高频刷站。

用法：
  python scripts/update_linux_auto.py --dry-run   # 只检查不写
  python scripts/update_linux_auto.py             # 写入新版本并清理失效自动项
"""

from __future__ import annotations

import argparse
import copy
import datetime as dt
import json
import re
import time
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "data" / "catalog" / "linux"
MANIFEST_PATH = ROOT / "data" / "site" / "linux-auto.json"
UA = "ISOLib-LinuxAuto/1.0 (+https://isolib.toolstd.cn)"
TIMEOUT = 12
PROBE_DELAY = 0.25
PREFERRED_PROVIDERS = ["official", "tuna", "ustc", "aliyun", "huawei", "bfsu"]

# 只对校验和路径、版本号规律稳定的发行版启用自动写入；其余发行版不会被乱改。
ADAPTERS: dict[str, dict[str, Any]] = {
    "ubuntu": {
        "index": "https://releases.ubuntu.com/",
        "version_re": r'href="(\d{2}\.\d{2}(?:\.\d+)?)/"',
        "checksum": ["https://releases.ubuntu.com/{v}/SHA256SUMS"],
    },
    "kali-linux": {
        "index": "https://cdimage.kali.org/",
        "version_re": r'href="(\d{4}\.\d+)/"',
        "checksum": ["https://cdimage.kali.org/kali-{v}/SHA256SUMS"],
    },
    "rocky-linux": {
        "index": "https://dl.rockylinux.org/pub/rocky/",
        "version_re": r'href="(\d+\.\d+)/"',
        "checksum": [
            "https://dl.rockylinux.org/pub/rocky/{v}/isos/x86_64/CHECKSUM",
            "https://dl.rockylinux.org/pub/rocky/{v}/isos/aarch64/CHECKSUM",
        ],
    },
    "almalinux": {
        "index": "https://repo.almalinux.org/almalinux/",
        "version_re": r'href="(\d+\.\d+)/"',
        "checksum": [
            "https://repo.almalinux.org/almalinux/{v}/isos/x86_64/CHECKSUM",
            "https://repo.almalinux.org/almalinux/{v}/isos/aarch64/CHECKSUM",
        ],
    },
}


def http_get(url: str) -> str | None:
    try:
        time.sleep(PROBE_DELAY)
        resp = requests.get(
            url,
            headers={"User-Agent": UA},
            timeout=TIMEOUT,
            allow_redirects=True,
            stream=True,
        )
        code = resp.status_code
        if code != 200:
            resp.close()
            return None
        data = bytearray()
        for chunk in resp.iter_content(chunk_size=16384):
            data.extend(chunk)
            if len(data) >= 512 * 1024:  # 索引/校验和文件最多读 512KB，绝不下载大文件
                break
        resp.close()
        return data.decode("utf-8", errors="ignore")
    except requests.RequestException:
        return None


def probe_head(url: str) -> bool:
    """只探测链接是否存在，不下载内容。HEAD 被拒时用 Range 读前 1 字节。"""
    try:
        time.sleep(PROBE_DELAY)
        with requests.head(
            url,
            headers={"User-Agent": UA},
            timeout=TIMEOUT,
            allow_redirects=True,
        ) as resp:
            if resp.status_code in (200, 206):
                return True
            if resp.status_code not in (403, 405, 501):
                return False
    except requests.RequestException:
        return False
    try:
        time.sleep(PROBE_DELAY)
        with requests.get(
            url,
            headers={"User-Agent": UA, "Range": "bytes=0-0"},
            timeout=TIMEOUT,
            allow_redirects=True,
            stream=True,
        ) as resp:
            return resp.status_code in (200, 206)
    except requests.RequestException:
        return False


def version_key(text: str) -> tuple[int, ...]:
    return tuple(int(x) for x in re.findall(r"\d+", text))


def parse_checksums(text: str) -> dict[str, str]:
    result: dict[str, str] = {}
    for line in text.splitlines():
        m = re.match(r"^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$", line)
        if m:
            result[Path(m.group(2)).name] = m.group(1).lower()
            continue
        m = re.match(r"^SHA256\s*\((.+?)\)\s*=\s*([0-9a-fA-F]{64})", line)
        if m:
            result[Path(m.group(1)).name] = m.group(2).lower()
    return result


def discover_versions(product: str) -> list[str] | None:
    adapter = ADAPTERS[product]
    html = http_get(adapter["index"])
    if not html:
        return None
    versions = sorted({m.group(1) for m in re.finditer(adapter["version_re"], html)}, key=version_key)
    return versions or None


def fetch_checksums(product: str, version: str) -> dict[str, str]:
    adapter = ADAPTERS[product]
    merged: dict[str, str] = {}
    for pattern in adapter["checksum"]:
        text = http_get(pattern.format(v=version))
        if text:
            merged.update(parse_checksums(text))
    return merged


def local_version_files(product: str) -> list[Path]:
    folder = CATALOG / product / "versions"
    return sorted(folder.glob("*.json")) if folder.exists() else []


def pick_template(product: str) -> tuple[Path, dict[str, Any]] | None:
    best: tuple[tuple[int, ...], Path, dict[str, Any]] | None = None
    for path in local_version_files(product):
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        key = version_key(str(doc.get("version") or path.stem))
        if best is None or key > best[0]:
            best = (key, path, doc)
    return (best[1], best[2]) if best else None


def replace_version(text: str, old: str, new: str) -> str:
    if not old or old not in text:
        return text
    return text.replace(old, new)


def build_version_doc(
    product: str,
    template: dict[str, Any],
    old_version: str,
    new_version: str,
    checksums: dict[str, str],
) -> dict[str, Any] | None:
    variants_out: list[dict[str, Any]] = []
    now_iso = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    for variant in template.get("variants") or []:
        new_filename = replace_version(str(variant.get("filename") or ""), old_version, new_version)
        if not new_filename or new_filename == variant.get("filename"):
            continue
        sha = checksums.get(new_filename)
        if not sha:
            continue

        links_out: list[dict[str, Any]] = []
        hit_mirror = False
        for link in variant.get("links") or []:
            provider = link.get("provider")
            if provider not in PREFERRED_PROVIDERS:
                continue
            url = replace_version(str(link.get("url") or ""), old_version, new_version)
            if url == link.get("url"):
                continue
            if not probe_head(url):
                continue
            item = copy.deepcopy(link)
            item["id"] = replace_version(str(item.get("id") or ""), old_version, new_version)
            item["url"] = url
            item["status"] = "active"
            item["last_checked_at"] = now_iso
            links_out.append(item)
            if provider != "official":
                hit_mirror = True

        has_official = any(x.get("provider") == "official" for x in links_out)
        if not has_official or not hit_mirror:
            continue

        new_variant = copy.deepcopy(variant)
        new_variant["id"] = replace_version(str(variant.get("id") or ""), old_version, new_version)
        new_variant["filename"] = new_filename
        new_variant["sha256"] = sha
        new_variant["official_url"] = replace_version(str(variant.get("official_url") or ""), old_version, new_version)
        new_variant["links"] = links_out
        # 新版本体积未知时用 0（validate_data 允许 0 表示尚未登记），不编造数值
        new_variant["size_bytes"] = 0
        if variant.get("sha512"):
            new_variant.pop("sha512", None)
        variants_out.append(new_variant)

    if not variants_out:
        return None

    doc = copy.deepcopy(template)
    doc["file"] = new_version
    doc["version"] = new_version
    doc["build"] = new_version
    doc["release_date"] = dt.date.today().isoformat()
    doc["eol"] = None
    doc["support_status"] = "supported"
    if "auto_generated" in template:
        pass
    doc["auto_generated"] = True
    doc["auto_checked_at"] = now_iso
    doc["variants"] = variants_out
    return doc


def load_manifest() -> dict[str, Any]:
    if MANIFEST_PATH.exists():
        try:
            data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                data.setdefault("managed", {})
                data.setdefault("missing", {})
                return data
        except json.JSONDecodeError:
            pass
    return {"source": "linux-official", "managed": {}, "missing": {}}


def save_manifest(data: dict[str, Any]) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="只检查并打印结果，不写文件")
    parser.add_argument("--product", default="", help="只检查指定产品 slug")
    args = parser.parse_args()

    manifest = load_manifest()
    managed: dict[str, Any] = manifest.setdefault("managed", {})
    missing: dict[str, int] = manifest.setdefault("missing", {})
    before_state = json.dumps({"managed": managed, "missing": missing}, sort_keys=True, ensure_ascii=False)
    products = [args.product] if args.product else sorted(ADAPTERS)
    changed = False
    errors = 0

    for product in products:
        if product not in ADAPTERS:
            print(f"[SKIP] {product} 尚未配置官方索引适配器，保守跳过（不会乱写数据）")
            continue

        versions = discover_versions(product)
        if not versions:
            errors += 1
            print(f"[WARN] {product} 官方索引读取失败，本轮不改动")
            continue

        template_info = pick_template(product)
        if not template_info:
            print(f"[SKIP] {product} 没有可复用的本地版本模板")
            continue
        template_path, template = template_info
        old_version = str(template.get("version") or template_path.stem)
        local_keys = [version_key(p.stem) for p in local_version_files(product)]
        latest_local_key = max(local_keys) if local_keys else (0,)
        new_versions = [v for v in versions if version_key(v) > latest_local_key]

        print(f"[INFO] {product}: 官方最新 {versions[-1]}，本地最新 {template_path.stem}，待新增 {new_versions or '无'}")

        for new_version in new_versions[-2:]:  # 单次最多处理 2 个新版本，控制探测请求量
            checksums = fetch_checksums(product, new_version)
            if not checksums:
                print(f"  [SKIP] {product} {new_version}: 未取得官方 SHA256，按规则不添加")
                continue
            doc = build_version_doc(product, template, old_version, new_version, checksums)
            if not doc:
                print(f"  [SKIP] {product} {new_version}: 未确认到「官方源 + 镜像源」可用链接，不添加")
                continue
            target = CATALOG / product / "versions" / f"{new_version}.json"
            if target.exists():
                print(f"  [SKIP] {product} {new_version}: 同名文件已存在（手动数据优先，不覆盖）")
                continue
            rel = target.relative_to(ROOT).as_posix()
            print(f"  [NEW] {product} {new_version}: {len(doc['variants'])} 个镜像变体，写入 {rel}")
            if not args.dry_run:
                target.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
                managed[rel] = {"product": product, "version": new_version, "created_at": dt.datetime.now(dt.timezone.utc).isoformat()}
                missing.pop(rel, None)
                changed = True

        # 清理：自动生成的版本如果在官方索引里连续 2 轮消失，才删除；手动文件不在 managed 中，绝不触碰
        for rel in list(managed.keys()):
            if managed[rel].get("product") != product:
                continue
            managed_version = str(managed[rel].get("version") or "")
            if managed_version in versions:
                missing.pop(rel, None)
                continue
            count = int(missing.get(rel, 0)) + 1
            if count < 2:
                missing[rel] = count
                print(f"  [WATCH] {product} {managed_version}: 官方索引未出现（第 {count}/2 次），暂保留")
                continue
            target = ROOT / rel
            print(f"  [REMOVE] {product} {managed_version}: 连续两轮官方索引缺失，移除自动条目 {rel}")
            if not args.dry_run:
                if target.exists():
                    target.unlink()
                managed.pop(rel, None)
                missing.pop(rel, None)
                changed = True

    if not args.dry_run:
        after_state = json.dumps({"managed": managed, "missing": missing}, sort_keys=True, ensure_ascii=False)
        if changed or after_state != before_state:
            manifest["updated_at"] = dt.datetime.now(dt.timezone.utc).isoformat()
            save_manifest(manifest)
        if changed:
            print("Linux 自动数据已更新")
        else:
            print("Linux 自动数据无变化")
    else:
        print("--dry-run：未写入任何文件")
    return 0 if errors == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())