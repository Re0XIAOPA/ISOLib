#!/usr/bin/env python3
"""Linux 最新版本自动发现（全发行版适配，保守模式，防误抓、防误写）

覆盖 data/catalog/linux 下全部 13 个产品：Ubuntu、Kali、Rocky、AlmaLinux、
Debian、Deepin、openEuler、Linux Mint、Alpine、Fedora Workstation、
Arch Linux、CentOS Stream、openSUSE Leap。

安全规则：
1. 只读取官方发布索引 / 官方校验和（小文件），绝不下载完整 ISO；
2. 只有「官方校验和可确认」且「官方源 + 至少一个镜像源可用（HEAD 探测）」才新增；
3. 镜像探测采用 HEAD / Range 小字节、单线程、间隔 0.25 秒，避免高频刷站；
4. 新版本优先复用本地同产品模板；目标 JSON 已存在时绝不覆盖（手动数据优先）；
5. 自动生成的文件登记在 data/site/linux-auto.json；官方索引连续两轮找不到该版本时才删除；
   滚动发行版（Arch / CentOS Stream）的滚动条目原地更新并登记 in_place，不会被误删；
6. 单个产品失败不影响其他产品，任何无法确认的版本一律跳过不写。
"""

from __future__ import annotations

import argparse
import copy
import datetime as dt
import json
import os
import re
import time
from pathlib import Path
from typing import Any, Callable

import requests

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "data" / "catalog" / "linux"
MANIFEST_PATH = ROOT / "data" / "site" / "linux-auto.json"
UA = "ISOLib-LinuxAuto/2.0 (+https://isolib.toolstd.cn)"
TIMEOUT = 12
PROBE_DELAY = 0.25
PREFERRED_PROVIDERS = ["official", "tuna", "ustc", "aliyun", "huawei", "bfsu"]
DEBIAN_CODENAMES = {"10": "Buster", "11": "Bullseye", "12": "Bookworm", "13": "Trixie", "14": "Forky", "15": "Duke"}


# ---------------------------------------------------------------------------
# 基础工具
# ---------------------------------------------------------------------------


def _get_retry(url: str, attempts: int = 3):
    """偶发 5xx / 超时 / 连接重置时重试，避免一次网络抖动就把整轮巡检判失败。"""
    for i in range(attempts):
        try:
            r = requests.get(url, headers={"User-Agent": UA}, timeout=TIMEOUT, allow_redirects=True, stream=True)
            if r.status_code < 500 or i == attempts - 1:
                return r
            r.close()
        except requests.RequestException:
            if i == attempts - 1:
                raise
        time.sleep(1.5 * (i + 1))
    return requests.get(url, headers={"User-Agent": UA}, timeout=TIMEOUT, allow_redirects=True, stream=True)


def http_get(url: str) -> str | None:
    try:
        time.sleep(PROBE_DELAY)
        resp = _get_retry(url)
        code = resp.status_code
        if code != 200:
            resp.close()
            return None
        data = bytearray()
        for chunk in resp.iter_content(chunk_size=16384):
            data.extend(chunk)
            if len(data) >= 1024 * 1024:  # 索引/校验和最多读 1MB
                break
        resp.close()
        return data.decode("utf-8", errors="ignore")
    except requests.RequestException:
        return None


def probe_head(url: str) -> bool:
    try:
        time.sleep(PROBE_DELAY)
        with requests.head(url, headers={"User-Agent": UA}, timeout=TIMEOUT, allow_redirects=True) as resp:
            if resp.status_code in (200, 206):
                return True
            if resp.status_code not in (403, 405, 501):
                return False
    except requests.RequestException:
        return False
    try:
        time.sleep(PROBE_DELAY)
        with requests.get(
            url, headers={"User-Agent": UA, "Range": "bytes=0-0"}, timeout=TIMEOUT, allow_redirects=True, stream=True
        ) as resp:
            return resp.status_code in (200, 206)
    except requests.RequestException:
        return False


def vkey(text: str) -> tuple[int, ...]:
    return tuple(int(x) for x in re.findall(r"\d+", text))


def key_gt(a: tuple[int, ...], b: tuple[int, ...]) -> bool:
    n = max(len(a), len(b))
    pa = a + (0,) * (n - len(a))
    pb = b + (0,) * (n - len(b))
    return pa > pb


def key_eq(a: tuple[int, ...], b: tuple[int, ...]) -> bool:
    n = max(len(a), len(b))
    return a + (0,) * (n - len(a)) == b + (0,) * (n - len(b))


def max_key(keys: list[tuple[int, ...]]) -> tuple[int, ...]:
    best: tuple[int, ...] = ()
    for key in keys:
        if not best or key_gt(key, best):
            best = key
    return best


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


def sanitize_id(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return cleaned or "item"


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def version_files(product: str) -> list[Path]:
    folder = CATALOG / product / "versions"
    return sorted(folder.glob("*.json")) if folder.exists() else []


def resolve_new_filename(old_name: str, old_token: str, new_token: str, checksums: dict[str, str]) -> str | None:
    """先做版本号直替换；遇到带构建日期的文件名（Rocky 等）再用数字通配匹配。"""
    cand = old_name.replace(old_token, new_token)
    if cand in checksums:
        return cand
    pattern = re.escape(cand)
    pattern = re.sub(r"\d+", r"\\d+", pattern)
    for name in checksums:
        if new_token in name and re.fullmatch(pattern, name):
            return name
    return None


def build_template_doc(
    product: str,
    template: dict[str, Any],
    old_token: str,
    new_token: str,
    meta: dict[str, Any],
    checksums: dict[str, str],
    *,
    url_extra_replace: list[tuple[str, str]] | None = None,
    require_official: bool = True,
) -> dict[str, Any] | None:
    """复用旧版本变体生成新版本 JSON。"""
    variants_out: list[dict[str, Any]] = []
    stamp = now_iso()
    for index, variant in enumerate(template.get("variants") or []):
        old_filename = str(variant.get("filename") or "")
        new_filename = resolve_new_filename(old_filename, old_token, new_token, checksums)
        if not new_filename:
            continue
        sha = checksums.get(new_filename)
        if not sha:
            continue

        new_id = sanitize_id(f"{product}-{new_token}-{variant.get('edition', index)}-{variant.get('arch', '')}")
        links_out: list[dict[str, Any]] = []
        hit_mirror = False
        for link in variant.get("links") or []:
            provider = link.get("provider")
            if provider not in PREFERRED_PROVIDERS:
                continue
            url = str(link.get("url") or "")
            new_url = url.replace(old_filename, new_filename)
            if new_url == url:
                new_url = url.replace(old_token, new_token)
            for old, new in url_extra_replace or []:
                new_url = new_url.replace(old, new)
            if new_url == url or new_filename not in new_url:
                continue
            if not probe_head(new_url):
                continue
            item = copy.deepcopy(link)
            item["id"] = f"{new_id}-{provider}"
            item["url"] = new_url
            item["status"] = "active"
            item["last_checked_at"] = stamp
            links_out.append(item)
            if provider != "official":
                hit_mirror = True

        has_official = any(x.get("provider") == "official" for x in links_out)
        if not has_official and require_official:
            continue
        if not hit_mirror:
            continue

        new_variant = copy.deepcopy(variant)
        new_variant["id"] = new_id
        new_variant["filename"] = new_filename
        new_variant["sha256"] = sha
        new_variant.pop("sha512", None)
        new_variant["size_bytes"] = 0
        new_variant.pop("sha1", None)
        off_url = str(variant.get("official_url") or "")
        off_url = off_url.replace(old_filename, new_filename).replace(old_token, new_token)
        for old, new in url_extra_replace or []:
            off_url = off_url.replace(old, new)
        new_variant["official_url"] = off_url
        new_variant["links"] = links_out
        variants_out.append(new_variant)

    if not variants_out:
        return None

    doc = copy.deepcopy(template)
    doc["file"] = meta["file"]
    doc["version"] = meta["version"]
    doc["build"] = meta["build"]
    doc["release_date"] = meta.get("release_date") or dt.date.today().isoformat()
    doc["eol"] = None
    doc["support_status"] = "supported"
    doc["auto_generated"] = True
    doc["auto_checked_at"] = stamp
    doc["variants"] = variants_out
    return doc


# ---------------------------------------------------------------------------
# 模板型适配器（索引 + 官方校验和 + 模板替换）
# ---------------------------------------------------------------------------


def debian_present(raw: str) -> dict[str, str]:
    parts = raw.split(".")
    major = parts[0]
    minor = parts[1] if len(parts) > 1 else "0"
    codename = DEBIAN_CODENAMES.get(major)
    version = f"{major}.{minor} ({codename})" if codename else f"{major}.{minor}"
    return {"file": f"{major}.{minor}", "version": version, "build": raw}


def openeuler_checksums(version: str) -> dict[str, str]:
    merged: dict[str, str] = {}
    for arch in ("x86_64", "aarch64"):
        base = f"https://repo.openeuler.org/openEuler-{version}/ISO/{arch}/"
        html = http_get(base)
        if not html:
            continue
        isos = sorted(set(re.findall(r'href="(openEuler-[^"]+\.iso)"', html)))
        # 只核对模板会用到的安装镜像类型，减少请求
        wanted = [x for x in isos if "dvd" in x or "netinst" in x][:8]
        for iso in wanted:
            txt = http_get(base + iso + ".sha256sum")
            if txt:
                merged.update(parse_checksums(txt))
    return merged


TEMPLATE_ADAPTERS: dict[str, dict[str, Any]] = {
    "ubuntu": {
        "index": "https://releases.ubuntu.com/",
        "version_re": r'href="(\d{2}\.\d{2}(?:\.\d+)?)/"',
        "checksum": ["https://releases.ubuntu.com/{v}/SHA256SUMS"],
    },
    "kali-linux": {
        "index": "https://cdimage.kali.org/",
        "version_re": r'href="kali-(\d{4}\.\d+)/"',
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
    "debian": {
        "index": "https://cdimage.debian.org/debian-cd/",
        "version_re": r'href="(\d+\.\d+\.\d+)/"',
        "checksum": [
            "https://cdimage.debian.org/debian-cd/{v}/amd64/iso-cd/SHA256SUMS",
            "https://cdimage.debian.org/debian-cd/{v}/amd64/iso-dvd/SHA256SUMS",
        ],
        "token_re": r"debian-(\d+(?:\.\d+)+)-amd64-netinst\.iso",
        "present": debian_present,
    },
    "deepin": {
        "index": "https://cdimage.deepin.com/releases/",
        "version_re": r'href="(\d+\.\d+\.\d+)/"',
        "checksum": ["https://cdimage.deepin.com/releases/{v}/amd64/SHA256SUMS"],
    },
    "linux-mint": {
        "index": "https://mirrors.edge.kernel.org/linuxmint/stable/",
        "version_re": r'href="(\d+(?:\.\d+)*)/"',
        "checksum": ["https://mirrors.edge.kernel.org/linuxmint/stable/{v}/sha256sum.txt"],
    },
    "openeuler": {
        "index": "https://repo.openeuler.org/",
        "version_re": r'href="openEuler-(\d{2}\.\d{2})/"',
        "checksum": [],
        "custom_checksums": openeuler_checksums,
    },
}

MIRROR_PREFIXES: dict[str, str] = {
    "tuna": "https://mirrors.tuna.tsinghua.edu.cn/opensuse/",
    "ustc": "https://mirrors.ustc.edu.cn/opensuse/",
    "bfsu": "https://mirrors.bfsu.edu.cn/opensuse/",
    "aliyun": "https://mirrors.aliyun.com/opensuse/",
}


def template_key(product: str, doc: dict[str, Any], path: Path) -> tuple[int, ...]:
    adapter = TEMPLATE_ADAPTERS.get(product) or {}
    token_re = adapter.get("token_re")
    if token_re:
        for variant in doc.get("variants") or []:
            m = re.search(token_re, str(variant.get("filename") or ""))
            if m:
                return vkey(m.group(1))
    if product == "opensuse-leap":
        ver = str(doc.get("version") or path.stem)
        m = re.match(r"(\d+)\.(\d+)", ver)
        if m:
            major, minor = int(m.group(1)), int(m.group(2))
            return (1, major, minor) if major < 40 else (0, major, minor)
    return vkey(str(doc.get("build") or doc.get("version") or path.stem))


def pick_template(product: str) -> tuple[Path, dict[str, Any]] | None:
    best: tuple[tuple[int, ...], Path, dict[str, Any]] | None = None
    for path in version_files(product):
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        key = template_key(product, doc, path)
        if best is None or key_gt(key, best[0]):
            best = (key, path, doc)
    return (best[1], best[2]) if best else None


def old_token_for(product: str, template: dict[str, Any]) -> str:
    adapter = TEMPLATE_ADAPTERS.get(product) or {}
    token_re = adapter.get("token_re")
    if token_re:
        for variant in template.get("variants") or []:
            m = re.search(token_re, str(variant.get("filename") or ""))
            if m:
                return m.group(1)
    return str(template.get("build") or template.get("version") or "")


def handle_template_product(
    product: str,
    template_path: Path,
    template: dict[str, Any],
    dry_run: bool,
    managed: dict[str, Any],
) -> tuple[list[str] | None, list[dict[str, Any]], int]:
    adapter = TEMPLATE_ADAPTERS[product]
    html = http_get(adapter["index"])
    if not html:
        print(f"[WARN] {product} 官方索引读取失败，本轮不改动")
        return None, [], 2
    versions = sorted({m.group(1) for m in re.finditer(adapter["version_re"], html)}, key=vkey)
    if not versions:
        print(f"[WARN] {product} 官方索引未解析到版本，本轮不改动")
        return None, [], 2

    local_key = template_key(product, template, template_path)
    old_token = old_token_for(product, template)
    new_versions = [v for v in versions if key_gt(vkey(v), local_key)]
    print(f"[INFO] {product}: 官方最新 {versions[-1]}，本地最新 {template.get('build') or template.get('version')}，待新增 {new_versions or '无'}")

    planned: list[dict[str, Any]] = []
    for raw in new_versions[-2:]:  # 单次最多处理 2 个新版本
        checksum_fn: Callable[[str], dict[str, str]] | None = adapter.get("custom_checksums")
        if checksum_fn:
            checksums = checksum_fn(raw)
        else:
            checksums = {}
            for pattern in adapter["checksum"]:
                text = http_get(pattern.format(v=raw))
                if text:
                    checksums.update(parse_checksums(text))
        if not checksums:
            print(f"  [SKIP] {product} {raw}: 未取得官方 SHA256，按规则不添加")
            continue
        present = adapter.get("present") or (lambda v: {"file": v, "version": v, "build": v})
        meta = present(raw)
        meta["token"] = raw
        doc = build_template_doc(product, template, old_token, raw, meta, checksums)
        if not doc:
            print(f"  [SKIP] {product} {raw}: 未确认到「官方源 + 镜像源」可用链接，不添加")
            continue
        target = CATALOG / product / "versions" / f"{meta['file']}.json"
        if target.exists():
            print(f"  [SKIP] {product} {raw}: {target.name} 已存在（手动数据优先，不覆盖）")
            continue
        rel = target.relative_to(ROOT).as_posix()
        print(f"  [NEW] {product} {raw}: {len(doc['variants'])} 个镜像变体 → {rel}")
        planned.append(
            {
                "path": target,
                "doc": doc,
                "manifest": {"product": product, "version": raw, "created_at": now_iso()},
                "in_place": False,
                "rel": rel,
            }
        )
    return versions, planned, 0


# ---------------------------------------------------------------------------
# Alpine Linux（latest-releases.yaml 自带官方 SHA256 / 体积）
# ---------------------------------------------------------------------------


def parse_alpine_yaml(text: str) -> list[dict[str, str]]:
    blocks: list[dict[str, str]] = []
    cur: dict[str, str] | None = None
    for line in text.splitlines():
        if line.strip() == "-":
            if cur is not None:
                blocks.append(cur)
            cur = {}
            continue
        if cur is not None:
            m = re.match(r"^\s+([A-Za-z0-9_]+):\s*(.*)$", line)
            if m:
                cur[m.group(1)] = m.group(2).strip().strip('"')
    if cur is not None:
        blocks.append(cur)
    return blocks


def handle_alpine(template_path: Path, template: dict[str, Any]) -> tuple[list[str] | None, list[dict[str, Any]], int]:
    records: list[dict[str, str]] = []
    for arch in ("x86_64", "aarch64"):
        txt = http_get(f"https://dl-cdn.alpinelinux.org/alpine/latest-stable/releases/{arch}/latest-releases.yaml")
        if not txt:
            print(f"[WARN] alpine-linux {arch} 官方索引读取失败，本轮不改动")
            return None, [], 2
        records.extend(parse_alpine_yaml(txt))

    candidates = [
        r for r in records
        if re.fullmatch(r"\d+\.\d+\.\d+", r.get("version", "")) and r.get("iso", "").endswith(".iso")
    ]
    if not candidates:
        print("[WARN] alpine-linux 未解析到官方 ISO 记录，本轮不改动")
        return None, [], 2

    latest_patch = max((r["version"] for r in candidates), key=vkey)
    major_minor = ".".join(latest_patch.split(".")[:2])
    branches = sorted({".".join(r["version"].split(".")[:2]) for r in candidates}, key=vkey)
    local_build = str(template.get("build") or template.get("version") or "")
    local_branch = ".".join(local_build.split(".")[:2])
    print(f"[INFO] alpine-linux: 官方最新 {latest_patch}，本地最新 {local_build}")

    if not key_gt(vkey(major_minor), vkey(local_branch)):
        if key_gt(vkey(latest_patch), vkey(local_build)):
            print(f"  [SKIP] alpine-linux {latest_patch}: 同分支补丁更新不覆盖已有手动版本 {local_build}")
        return branches, [], 0

    new_version = major_minor
    new_build = latest_patch
    old_branch = local_branch
    old_build = local_build
    stamp = now_iso()
    variants_out: list[dict[str, Any]] = []
    matched_files: dict[str, dict[str, str]] = {}

    for variant in template.get("variants") or []:
        arch = str(variant.get("arch") or "")
        edition = str(variant.get("edition") or "")
        flavor = "alpine-standard" if edition.lower() == "standard" else "alpine-virt" if edition.lower() == "virtual" else ""
        rec = next(
            (r for r in candidates
             if r.get("arch") == arch and r.get("flavor") == flavor and not re.search(r"rc\d", r.get("version", ""))),
            None,
        )
        if not rec:
            continue
        new_file = rec["iso"]
        new_sha = rec.get("sha256") or ""
        if len(new_sha) != 64:
            txt = http_get(
                f"https://dl-cdn.alpinelinux.org/alpine/{rec.get('branch', 'v' + new_version)}/releases/{arch}/{new_file}.sha256"
            )
            if txt:
                new_sha = (re.search(r"([0-9a-fA-F]{64})", txt) or [None, ""])[1].lower()
        if len(new_sha) != 64:
            continue

        old_file = str(variant.get("filename") or "")
        new_id = sanitize_id(f"alpine-{new_build}-{edition}-{arch}")
        links_out: list[dict[str, Any]] = []
        hit_mirror = False
        for link in variant.get("links") or []:
            provider = link.get("provider")
            if provider not in PREFERRED_PROVIDERS:
                continue
            url = str(link.get("url") or "")
            new_url = url.replace(old_file, new_file).replace(f"v{old_branch}", f"v{new_version}").replace(old_build, new_build)
            if new_file not in new_url or not probe_head(new_url):
                continue
            item = copy.deepcopy(link)
            item["id"] = f"{new_id}-{provider}"
            item["url"] = new_url
            item["status"] = "active"
            item["last_checked_at"] = stamp
            links_out.append(item)
            if provider != "official":
                hit_mirror = True
        if not any(x.get("provider") == "official" for x in links_out) or not hit_mirror:
            continue

        nv = copy.deepcopy(variant)
        nv["id"] = new_id
        nv["filename"] = new_file
        nv["sha256"] = new_sha
        nv["sha512"] = rec.get("sha512") if len(rec.get("sha512", "")) == 128 else None
        nv.pop("sha512", None) if nv.get("sha512") is None else None
        nv["size_bytes"] = int(rec["size"]) if str(rec.get("size", "")).isdigit() else 0
        nv["official_url"] = f"https://dl-cdn.alpinelinux.org/alpine/{rec.get('branch', 'v' + new_version)}/releases/{arch}/"
        nv["links"] = links_out
        variants_out.append(nv)
        matched_files[arch] = rec

    if not variants_out:
        print(f"  [SKIP] alpine-linux {new_build}: 未确认到「官方源 + 镜像源」可用链接，不添加")
        return branches, [], 0

    doc = copy.deepcopy(template)
    doc["file"] = new_build
    doc["version"] = new_version
    doc["build"] = new_build
    doc["release_date"] = dt.date.today().isoformat()
    doc["eol"] = None
    doc["support_status"] = "supported"
    doc["auto_generated"] = True
    doc["auto_checked_at"] = stamp
    doc["variants"] = variants_out
    target = CATALOG / "alpine-linux" / "versions" / f"{new_build}.json"
    if target.exists():
        print(f"  [SKIP] alpine-linux {new_build}: {target.name} 已存在（手动数据优先，不覆盖）")
        return branches, [], 0
    rel = target.relative_to(ROOT).as_posix()
    print(f"  [NEW] alpine-linux {new_build}: {len(doc['variants'])} 个镜像变体 → {rel}")
    return branches, [{"path": target, "doc": doc, "manifest": {"product": "alpine-linux", "version": new_version, "created_at": stamp}, "in_place": False, "rel": rel}], 0


# ---------------------------------------------------------------------------
# Fedora Workstation（官方 releases.json 提供直链 + SHA256 + 体积）
# ---------------------------------------------------------------------------


def handle_fedora(template_path: Path, template: dict[str, Any]) -> tuple[list[str] | None, list[dict[str, Any]], int]:
    txt = http_get("https://fedoraproject.org/releases.json")
    if not txt:
        print("[WARN] fedora-workstation 官方 releases.json 读取失败，本轮不改动")
        return None, [], 2
    try:
        data = json.loads(txt)
    except json.JSONDecodeError:
        print("[WARN] fedora-workstation releases.json 解析失败，本轮不改动")
        return None, [], 2

    stable = sorted({int(x["version"]) for x in data if str(x.get("version", "")).isdigit()}, key=int)
    local = int(template.get("build") or template.get("version") or 0)
    new_versions = [v for v in stable if v > local]
    print(f"[INFO] fedora-workstation: 官方最新 {stable[-1] if stable else '未知'}，本地最新 {local}，待新增 {new_versions or '无'}")
    planned: list[dict[str, Any]] = []
    stamp = now_iso()

    for ver in new_versions[-2:]:
        recs = [
            x for x in data
            if x.get("version") == str(ver) and x.get("variant") == "Workstation" and x.get("arch") in ("x86_64", "aarch64")
            and str(x.get("link", "")).endswith(".iso")
        ]
        variants_out: list[dict[str, Any]] = []
        for variant in template.get("variants") or []:
            arch = str(variant.get("arch") or "")
            rec = next((x for x in recs if x.get("arch") == arch), None)
            if not rec or len(str(rec.get("sha256", ""))) != 64:
                continue
            official_url = str(rec["link"])
            new_file = Path(official_url).name
            new_id = sanitize_id(f"fedora-{ver}-workstation-{arch}")
            links_out: list[dict[str, Any]] = []
            hit_mirror = False
            for link in variant.get("links") or []:
                provider = link.get("provider")
                if provider not in PREFERRED_PROVIDERS:
                    continue
                tpl_url = str(link.get("url") or "")
                if "/releases/" not in tpl_url or "/releases/" not in official_url:
                    continue
                prefix = tpl_url.split("/releases/")[0] + "/releases/"
                new_url = prefix + official_url.split("/releases/", 1)[1]
                if provider != "official" and not probe_head(new_url):
                    continue
                item = copy.deepcopy(link)
                item["id"] = f"{new_id}-{provider}"
                item["url"] = new_url
                item["status"] = "active"
                item["last_checked_at"] = stamp
                links_out.append(item)
                if provider != "official":
                    hit_mirror = True
            if not any(x.get("provider") == "official" for x in links_out) or not hit_mirror:
                continue
            nv = copy.deepcopy(variant)
            nv["id"] = new_id
            nv["filename"] = new_file
            nv["sha256"] = str(rec["sha256"]).lower()
            nv.pop("sha512", None)
            nv["size_bytes"] = int(rec["size"]) if str(rec.get("size", "")).isdigit() else 0
            nv["official_url"] = "https://fedoraproject.org/workstation/download/"
            nv["links"] = links_out
            variants_out.append(nv)

        if not variants_out:
            print(f"  [SKIP] fedora-workstation {ver}: 未确认到「官方源 + 镜像源」可用链接，不添加")
            continue
        doc = copy.deepcopy(template)
        doc["file"] = str(ver)
        doc["version"] = str(ver)
        doc["build"] = str(ver)
        doc["release_date"] = dt.date.today().isoformat()
        doc["eol"] = None
        doc["support_status"] = "supported"
        doc["auto_generated"] = True
        doc["auto_checked_at"] = stamp
        doc["variants"] = variants_out
        target = CATALOG / "fedora-workstation" / "versions" / f"{ver}.json"
        if target.exists():
            print(f"  [SKIP] fedora-workstation {ver}: {target.name} 已存在（手动数据优先，不覆盖）")
            continue
        rel = target.relative_to(ROOT).as_posix()
        print(f"  [NEW] fedora-workstation {ver}: {len(doc['variants'])} 个镜像变体 → {rel}")
        planned.append({"path": target, "doc": doc, "manifest": {"product": "fedora-workstation", "version": str(ver), "created_at": stamp}, "in_place": False, "rel": rel})
    return [str(v) for v in stable], planned, 0


# ---------------------------------------------------------------------------
# Arch Linux（官方 releng releases JSON，rolling 条目原地更新）
# ---------------------------------------------------------------------------


def handle_arch(template_path: Path, template: dict[str, Any]) -> tuple[list[str] | None, list[dict[str, Any]], int]:
    txt = http_get("https://archlinux.org/releng/releases/json/")
    if not txt:
        print("[WARN] arch-linux 官方 releases JSON 读取失败，本轮不改动")
        return None, [], 2
    try:
        releases = [r for r in json.loads(txt).get("releases", []) if r.get("available") and r.get("iso_url")]
    except (json.JSONDecodeError, AttributeError):
        print("[WARN] arch-linux 官方 releases JSON 解析失败，本轮不改动")
        return None, [], 2
    if not releases:
        print("[WARN] arch-linux 官方 releases JSON 无可用条目，本轮不改动")
        return ["Rolling"], [], 0

    latest = max(releases, key=lambda r: vkey(str(r.get("version", ""))))
    new_token = str(latest["version"])
    variant = (template.get("variants") or [{}])[0]
    old_file = str(variant.get("filename") or "")
    m = re.search(r"archlinux-([\d.]+)-x86_64\.iso", old_file)
    old_token = m.group(1) if m else str(template.get("build") or "")
    if m and not key_gt(vkey(new_token), vkey(old_token)):
        print(f"[INFO] arch-linux: 官方最新 {new_token}，本地已是最新 {old_token}")
        return ["Rolling"], [], 0
    if not template.get("auto_generated"):
        print("  [SKIP] arch-linux: 现有 rolling.json 为手动维护条目，不自动覆盖；如需自动维护请标记 auto_generated: true")
        return ["Rolling"], [], 0

    new_file = Path(str(latest["iso_url"])).name
    new_id = sanitize_id(f"arch-linux-{new_token}-x86_64")
    links_out: list[dict[str, Any]] = []
    hit_mirror = False
    for link in variant.get("links") or []:
        provider = link.get("provider")
        if provider not in PREFERRED_PROVIDERS:
            continue
        url = str(link.get("url") or "")
        new_url = url.replace(old_file, new_file).replace(old_token, new_token)
        if new_file not in new_url:
            continue
        # 官方 URL 来自官方 releases JSON，视为可信；镜像站必须 HEAD 探测
        if provider != "official" and not probe_head(new_url):
            continue
        item = copy.deepcopy(link)
        item["id"] = f"{new_id}-{provider}"
        item["url"] = new_url
        item["status"] = "active"
        item["last_checked_at"] = now_iso()
        links_out.append(item)
        if provider != "official":
            hit_mirror = True
    if not hit_mirror:
        print(f"  [SKIP] arch-linux {new_token}: 没有探测到可用镜像站，暂不更新")
        return ["Rolling"], [], 0
    if not any(x.get("provider") == "official" for x in links_out):
        item = copy.deepcopy(variant.get("links", [{}])[0])
        item.update(
            {
                "id": f"{new_id}-official",
                "provider": "official",
                "url": "https://archlinux.org/iso/" + new_file.replace("archlinux-", "").replace("-x86_64.iso", "") + "/" + new_file,
                "link_type": "direct",
                "status": "active",
                "last_checked_at": now_iso(),
            }
        )
        links_out.insert(0, item)

    doc = copy.deepcopy(template)
    nv = copy.deepcopy(variant)
    nv["id"] = new_id
    nv["filename"] = new_file
    nv["sha256"] = str(latest.get("sha256_sum") or "").lower()
    nv.pop("sha512", None)
    size = latest.get("torrent", {}).get("file_length")
    nv["size_bytes"] = int(size) if size else 0
    nv["official_url"] = "https://archlinux.org/download/"
    nv["links"] = links_out
    doc["file"] = "rolling"
    doc["version"] = "Rolling"
    doc["build"] = new_token
    doc["release_date"] = str(latest.get("release_date") or dt.date.today().isoformat())
    doc["support_status"] = "supported"
    doc["auto_generated"] = True
    doc["auto_checked_at"] = now_iso()
    doc["variants"] = [nv]
    rel = template_path.relative_to(ROOT).as_posix()
    print(f"  [UPDATE] arch-linux Rolling → {new_token}（原地更新滚动条目 {rel}）")
    return ["Rolling"], [{"path": template_path, "doc": doc, "manifest": {"product": "arch-linux", "version": "Rolling", "in_place": True, "created_at": now_iso()}, "in_place": True, "rel": rel}], 0


# ---------------------------------------------------------------------------
# CentOS Stream（滚动快照，官方源被部分网络拦截时回退阿里云镜像索引）
# ---------------------------------------------------------------------------


def handle_centos(template_path: Path, template: dict[str, Any]) -> tuple[list[str] | None, list[dict[str, Any]], int]:
    discovered: tuple[int, str, str, str, dict[str, str]] | None = None
    candidates: list[str] = []
    # 优先官方，官方被 CDN 拦截时使用镜像索引（校验和文件仍由同一镜像提供）
    for root in ("https://mirror.stream.centos.org/", "https://mirrors.aliyun.com/centos-stream/"):
        root_html = http_get(root)
        if not root_html:
            continue
        majors = sorted({int(x) for x in re.findall(r'href="?(\d+)-stream/?', root_html)})
        if not majors:
            majors = sorted({int(x) for x in re.findall(r'href="?(\d+)-stream', root_html)})
        for major in reversed(majors):
            base = root.rstrip("/") + f"/{major}-stream/BaseOS/x86_64/iso/"
            html = http_get(base)
            if not html:
                continue
            snaps = sorted(set(re.findall(rf"CentOS-Stream-{major}-(\d{{8}}\.\d+)-x86_64-dvd1\.iso", html)))
            if not snaps:
                continue
            snapshot = snaps[-1]
            checksums: dict[str, str] = {}
            for name in (f"CentOS-Stream-{major}-{snapshot}-x86_64-dvd1.iso", f"CentOS-Stream-{major}-{snapshot}-x86_64-boot.iso"):
                txt = http_get(base + name + ".SHA256SUM")
                if txt:
                    line = re.search(r"SHA256\s*\((.+?)\)\s*=\s*([0-9a-fA-F]{64})", txt)
                    if line:
                        checksums[Path(line.group(1)).name] = line.group(2).lower()
            if checksums:
                discovered = (major, snapshot, base, root, checksums)
                break
        if discovered:
            break

    if not discovered:
        print("[WARN] centos 官方/镜像索引均未读取到快照，本轮不改动")
        return None, [], 2

    major, snapshot, base, root, checksums = discovered
    new_build = f"{major}-{snapshot}"
    old_build = str(template.get("build") or "")
    print(f"[INFO] centos: 最新快照 {new_build}，本地最新 {old_build}")
    if key_gt(vkey(new_build), vkey(old_build)) is False:
        return [new_build], [], 0
    if not template.get("auto_generated"):
        print("  [SKIP] centos: 现有滚动快照文件为手动维护条目，不自动覆盖；如需自动维护请标记 auto_generated: true")
        return [new_build], [], 0

    variants_out: list[dict[str, Any]] = []
    stamp = now_iso()
    for variant in template.get("variants") or []:
        old_file = str(variant.get("filename") or "")
        new_file = old_file.replace(old_build, new_build)
        if new_file not in checksums:
            continue
        new_id = sanitize_id(f"centos-stream-{major}-{snapshot}-{variant.get('edition', '')}-x86_64")
        links_out: list[dict[str, Any]] = []
        hit_mirror = False
        # 模板里的镜像链接
        for link in variant.get("links") or []:
            provider = link.get("provider")
            if provider not in PREFERRED_PROVIDERS:
                continue
            new_url = str(link.get("url") or "").replace(old_file, new_file)
            if new_file not in new_url or not probe_head(new_url):
                continue
            item = copy.deepcopy(link)
            item["id"] = f"{new_id}-{provider}"
            item["url"] = new_url
            item["status"] = "active"
            item["last_checked_at"] = stamp
            links_out.append(item)
            hit_mirror = True
        # 主动补充探测过的阿里云镜像
        if not any(x.get("provider") == "aliyun" for x in links_out) and "aliyun" in root:
            aliyun_url = base + new_file
            if probe_head(aliyun_url):
                links_out.append(
                    {
                        "id": f"{new_id}-aliyun",
                        "provider": "aliyun",
                        "url": aliyun_url,
                        "access_code": None,
                        "link_type": "direct",
                        "status": "active",
                        "speed": "fast",
                        "requires_signin": False,
                        "note": None,
                        "last_checked_at": stamp,
                    }
                )
                hit_mirror = True
        # 官方直链（探测可用才加入）
        official_url = f"https://mirror.stream.centos.org/{major}-stream/BaseOS/x86_64/iso/{new_file}"
        if probe_head(official_url):
            links_out.insert(
                0,
                {
                    "id": f"{new_id}-official",
                    "provider": "official",
                    "url": official_url,
                    "access_code": None,
                    "link_type": "direct",
                    "status": "active",
                    "speed": "slow",
                    "requires_signin": False,
                    "note": None,
                    "last_checked_at": stamp,
                },
            )
        if not links_out or not hit_mirror:
            continue
        nv = copy.deepcopy(variant)
        nv["id"] = new_id
        nv["filename"] = new_file
        nv["sha256"] = checksums[new_file]
        nv.pop("sha512", None)
        nv["size_bytes"] = 0
        nv["official_url"] = f"https://mirror.stream.centos.org/{major}-stream/BaseOS/x86_64/iso/"
        nv["links"] = links_out
        variants_out.append(nv)

    if not variants_out:
        print(f"  [SKIP] centos {new_build}: 未确认到可用镜像链接，不更新")
        return [new_build], [], 0

    doc = copy.deepcopy(template)
    doc["file"] = template.get("file") or template_path.stem
    doc["version"] = f"Stream {major}"
    doc["build"] = new_build
    doc["release_date"] = dt.date.today().isoformat()
    doc["support_status"] = "supported"
    doc["auto_generated"] = True
    doc["auto_checked_at"] = stamp
    doc["variants"] = variants_out
    rel = template_path.relative_to(ROOT).as_posix()
    print(f"  [UPDATE] centos Stream {major} → {new_build}（原地更新 {rel}）")
    return [new_build], [{"path": template_path, "doc": doc, "manifest": {"product": "centos", "version": f"Stream {major}", "in_place": True, "created_at": stamp}, "in_place": True, "rel": rel}], 0


# ---------------------------------------------------------------------------
# openSUSE Leap（目录清单 + 官方 .sha256）
# ---------------------------------------------------------------------------


def opensuse_key(version: str) -> tuple[int, ...]:
    m = re.match(r"(\d+)\.(\d+)", version)
    if not m:
        return vkey(version)
    major, minor = int(m.group(1)), int(m.group(2))
    return (1, major, minor) if major < 40 else (0, major, minor)


def handle_opensuse(template_path: Path, template: dict[str, Any]) -> tuple[list[str] | None, list[dict[str, Any]], int]:
    root_html = http_get("https://download.opensuse.org/distribution/leap/")
    if not root_html:
        print("[WARN] opensuse-leap 官方目录读取失败，本轮不改动")
        return None, [], 2
    versions = sorted({m.group(1) for m in re.finditer(r'href="\./(\d+\.\d+)/"', root_html)}, key=opensuse_key)
    if not versions:
        print("[WARN] opensuse-leap 未解析到版本目录，本轮不改动")
        return None, [], 2
    local_ver = str(template.get("build") or template.get("version") or "")
    local_key = opensuse_key(local_ver)
    newer = [v for v in versions if opensuse_key(v) > local_key]
    print(f"[INFO] opensuse-leap: 官方最新 {versions[-1]}，本地最新 {local_ver}，候选 {newer or '无'}")
    if not newer:
        return versions, [], 0

    stamp = now_iso()
    planned: list[dict[str, Any]] = []

    for ver in reversed(newer[-3:]):
        # 优先 iso/（15.x 及更早），其次 offline/（16.x 新布局）
        layout = None
        base = ""
        iso_names: list[str] = []
        for folder in ("iso", "offline"):
            url = f"https://download.opensuse.org/distribution/leap/{ver}/{folder}/"
            html = http_get(url)
            if not html:
                continue
            names = sorted(set(re.findall(r'href="\./([^"]+\.iso)"', html)))
            names = [n for n in names if "x86_64" in n]
            if names:
                layout, base, iso_names = folder, url, names
                break
        if not layout:
            print(f"  [SKIP] opensuse-leap {ver}: 未找到 x86_64 ISO 目录")
            continue

        chosen: dict[str, str] = {}
        if layout == "iso":
            dvd = next((n for n in iso_names if "DVD" in n and "Build" in n), None) or next((n for n in iso_names if "DVD" in n), None)
            net = next((n for n in iso_names if "NET" in n and "Build" in n), None) or next((n for n in iso_names if "NET" in n), None)
            if dvd:
                chosen["Offline"] = dvd
            if net:
                chosen["Online"] = net
        else:
            off = next((n for n in iso_names if "offline" in n.lower() and "Build" in n), None) or next((n for n in iso_names if "offline" in n.lower()), None)
            on = next((n for n in iso_names if "online" in n.lower() and "Build" in n), None) or next((n for n in iso_names if "online" in n.lower()), None)
            if off:
                chosen["Offline"] = off
            if on:
                chosen["Online"] = on

        variants_out: list[dict[str, Any]] = []
        for variant in template.get("variants") or []:
            edition = str(variant.get("edition") or "")
            filename = chosen.get(edition)
            if not filename:
                continue
            sha_txt = http_get(base + filename + ".sha256")
            if not sha_txt:
                continue
            m = re.search(r"([0-9a-fA-F]{64})", sha_txt)
            if not m:
                continue
            sha = m.group(1).lower()
            official_direct = base + filename
            new_id = sanitize_id(f"opensuse-leap-{ver}-{edition}-x86_64")
            links_out: list[dict[str, Any]] = [
                {
                    "id": f"{new_id}-official",
                    "provider": "official",
                    "url": official_direct,
                    "access_code": None,
                    "link_type": "direct",
                    "status": "active",
                    "speed": "slow",
                    "requires_signin": False,
                    "note": None,
                    "last_checked_at": stamp,
                }
            ]
            hit_mirror = False
            path_after_host = official_direct.removeprefix("https://download.opensuse.org/")
            for provider, prefix in MIRROR_PREFIXES.items():
                if provider not in PREFERRED_PROVIDERS:
                    continue
                mirror_url = prefix + path_after_host
                if not probe_head(mirror_url):
                    continue
                links_out.append(
                    {
                        "id": f"{new_id}-{provider}",
                        "provider": provider,
                        "url": mirror_url,
                        "access_code": None,
                        "link_type": "direct",
                        "status": "active",
                        "speed": "fast",
                        "requires_signin": False,
                        "note": None,
                        "last_checked_at": stamp,
                    }
                )
                hit_mirror = True
            if not hit_mirror:
                continue
            nv = copy.deepcopy(variant)
            nv["id"] = new_id
            nv["filename"] = filename
            nv["sha256"] = sha
            nv.pop("sha512", None)
            nv["size_bytes"] = 0
            nv["official_url"] = base
            nv["links"] = links_out
            variants_out.append(nv)

        if not variants_out:
            print(f"  [SKIP] opensuse-leap {ver}: 官方校验和或镜像探测未通过")
            continue
        doc = copy.deepcopy(template)
        doc["file"] = ver
        doc["version"] = ver
        doc["build"] = ver
        doc["release_date"] = dt.date.today().isoformat()
        doc["eol"] = None
        doc["support_status"] = "supported"
        doc["auto_generated"] = True
        doc["auto_checked_at"] = stamp
        doc["variants"] = variants_out
        target = CATALOG / "opensuse-leap" / "versions" / f"{ver}.json"
        if target.exists():
            print(f"  [SKIP] opensuse-leap {ver}: {target.name} 已存在（不覆盖）")
            continue
        rel = target.relative_to(ROOT).as_posix()
        print(f"  [NEW] opensuse-leap {ver}: {len(doc['variants'])} 个镜像变体 → {rel}")
        planned.append({"path": target, "doc": doc, "manifest": {"product": "opensuse-leap", "version": ver, "created_at": stamp}, "in_place": False, "rel": rel})
        break  # 单次只新增最新的一个可用版本，控制请求量
    return versions, planned, 0


# ---------------------------------------------------------------------------
# 清单与主流程
# ---------------------------------------------------------------------------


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

    all_products = sorted(
        set(TEMPLATE_ADAPTERS)
        | {"alpine-linux", "arch-linux", "centos", "fedora-workstation", "opensuse-leap"}
    )
    products = [args.product] if args.product else all_products
    changed = False
    errors = 0
    soft = 0
    checked = 0

    for product in products:
        if product not in all_products:
            print(f"[SKIP] {product} 不是支持的 Linux 产品 slug")
            continue
        template_info = pick_template(product)
        if not template_info:
            print(f"[SKIP] {product} 没有可复用的本地版本模板")
            continue
        template_path, template = template_info

        if product in TEMPLATE_ADAPTERS:
            present_versions, planned, err = handle_template_product(product, template_path, template, args.dry_run, managed)
        elif product == "alpine-linux":
            present_versions, planned, err = handle_alpine(template_path, template)
        elif product == "fedora-workstation":
            present_versions, planned, err = handle_fedora(template_path, template)
        elif product == "arch-linux":
            present_versions, planned, err = handle_arch(template_path, template)
        elif product == "centos":
            present_versions, planned, err = handle_centos(template_path, template)
        elif product == "opensuse-leap":
            present_versions, planned, err = handle_opensuse(template_path, template)
        else:
            present_versions, planned, err = None, [], 2
        checked += 1
        if err == 2:
            soft += 1
        elif err:
            errors += 1

        for item in planned:
            target: Path = item["path"]
            rel: str = item["rel"]
            if not args.dry_run:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(json.dumps(item["doc"], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
                managed[rel] = item["manifest"]
                missing.pop(rel, None)
                changed = True

        if present_versions is None:
            continue
        present_keys = [vkey(v) for v in present_versions]

        # 清理自动条目：官方索引连续两轮找不到才删除；in_place 滚动条目和手动文件永不触碰
        for rel in list(managed.keys()):
            entry = managed[rel]
            if entry.get("product") != product or entry.get("in_place"):
                continue
            managed_key = vkey(str(entry.get("version") or ""))
            if any(key_eq(managed_key, k) for k in present_keys):
                missing.pop(rel, None)
                continue
            count = int(missing.get(rel, 0)) + 1
            if count < 2:
                missing[rel] = count
                print(f"  [WATCH] {product} {entry.get('version')}: 官方索引未出现（第 {count}/2 次），暂保留")
                continue
            target = ROOT / rel
            print(f"  [REMOVE] {product} {entry.get('version')}: 连续两轮官方缺失，移除自动条目 {rel}")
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
        print("Linux 自动数据已更新" if changed else "Linux 自动数据无变化")
    else:
        print("--dry-run：未写入任何文件")
    if errors:
        print(f"[FAIL] {errors} 个发行版出现硬错误（校验和或写入异常）")
        return 1
    if soft:
        # 软失败：单个发行版官方索引临时读不到，跳过等下轮，不算作业失败
        msg = f"{soft} 个发行版官方索引本轮读取失败，已跳过，下轮自动重试"
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::warning::{msg}")
        print(f"[WARN] {msg}")
        if checked and soft >= checked:
            print("[FAIL] 全部适配发行版都没读到官方索引，疑似网络或上游整体异常")
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())