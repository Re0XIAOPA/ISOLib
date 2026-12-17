#!/usr/bin/env python3
"""刷新微软官方 Office Deployment Tool（ODT）直链元数据。

只访问微软官方下载详情页（download/details.aspx?id=49117），解析页面内置的
window.__DLCDetails__ 数据，拿到官方 CDN 直链、版本号、文件大小，并计算
SHA-256 写入 data/site/office-official.json。每次只下载约 3 MB 的 ODT 安装器，
不抓取 Office 镜像、不调用需要签名的接口，避免触发 CDN 风控。

用法：python scripts/fetch_office_official.py
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import socket
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

import requests

# 部分网络环境下微软域名会先返回 IPv6 地址但 IPv6 不通，强制使用 IPv4 更稳。
_orig_getaddrinfo = socket.getaddrinfo


def _ipv4_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):  # type: ignore[no-untyped-def]
    return _orig_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)


socket.getaddrinfo = _ipv4_getaddrinfo

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "site" / "office-official.json"
SOURCE = "https://www.microsoft.com/en-us/download/details.aspx?id=49117"
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
FILENAME_RE = re.compile(r"^officedeploymenttool_\d+-\d+\.exe$")


def fetch_html(session: requests.Session) -> str:
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            response = session.get(SOURCE, timeout=30)
            response.raise_for_status()
            return response.text
        except requests.RequestException as exc:
            last_error = exc
            if attempt < 2:
                time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"无法获取 ODT 下载页：{last_error}")


def parse_download_details(html: str) -> dict:
    marker = "window.__DLCDetails__="
    start = html.find(marker)
    if start < 0:
        raise RuntimeError("页面中未找到 window.__DLCDetails__ 数据")
    payload, _ = json.JSONDecoder().raw_decode(html[start + len(marker) :])
    files = payload.get("dlcDetailsView", {}).get("downloadFile", [])
    for item in files:
        if FILENAME_RE.match(item.get("name", "")):
            return item
    raise RuntimeError("未在微软下载页中找到 officedeploymenttool_*.exe 条目")


def validate_url(url: str, filename: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.netloc.lower() != "download.microsoft.com":
        raise RuntimeError(f"ODT 直链不是 download.microsoft.com：{url}")
    if not parsed.path.lower().endswith("/" + filename.lower()):
        raise RuntimeError(f"ODT 直链文件名不匹配：{url}")


def download_and_hash(session: requests.Session, url: str, expected_size: int) -> tuple[str, int]:
    digest = hashlib.sha256()
    total = 0
    with session.get(url, timeout=60, stream=True) as response:
        response.raise_for_status()
        for chunk in response.iter_content(chunk_size=1024 * 128):
            if not chunk:
                continue
            total += len(chunk)
            if total > 80 * 1024 * 1024:
                raise RuntimeError("ODT 文件异常偏大，终止下载")
            digest.update(chunk)
    if expected_size > 0 and total != expected_size:
        raise RuntimeError(f"ODT 文件大小与下载页不一致：实际 {total}，页面 {expected_size}")
    return digest.hexdigest(), total


def write_atomic(payload: dict) -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix="office-official-", suffix=".json", dir=str(OUT.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        os.replace(tmp_name, OUT)
    finally:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)


def main() -> int:
    session = requests.Session()
    session.headers.update(
        {
            "User-Agent": UA,
            "Accept-Language": "en-US,en;q=0.9",
        }
    )

    html = fetch_html(session)
    item = parse_download_details(html)
    filename = item["name"]
    url = item["url"]
    validate_url(url, filename)

    expected_size = int(item.get("size") or 0)
    sha256, actual_size = download_and_hash(session, url, expected_size)
    if actual_size < 1_000_000:
        raise RuntimeError(f"ODT 文件大小异常：{actual_size}")

    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    payload = {
        "source": SOURCE,
        "fetched_at": now,
        "odt": {
            "name": "Office Deployment Tool",
            "version": item.get("version") or "",
            "filename": filename,
            "url": url,
            "size_bytes": actual_size,
            "sha256": sha256,
            "date_published": item.get("datePublished") or "",
        },
    }
    write_atomic(payload)
    print(f"ODT {payload['odt']['version']} · {filename} · {actual_size} bytes · sha256={sha256[:16]}…")
    print(f"写入 {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001 - 失败时明确退出且保留旧数据
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)