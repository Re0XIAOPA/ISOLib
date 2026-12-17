#!/usr/bin/env python3
"""ISOLib 链接巡检脚本

用途：
    定期探测 data/catalog/**/versions/*.json 与 data/site/manual-links.json 中每条下载链接，
    把结果写回对应条目的 status / last_checked_at 字段。脚本只标记状态，不自动替换链接。

    - direct / torrent：只用 HEAD 或 Range GET 读取前 1KB，不下载完整镜像；
    - share：流式读取分享页前 64KB，命中失效提示才判 dead；
    - ed2k / magnet：校验协议格式、文件大小与 BT infohash；P2P 做种情况无法通过 HTTP 探测，
      因此只做结构校验，不访问 next.itellyou.cn 或任何第三方站点。

用法：
    python scripts/check_links.py                # 全量巡检（跳过最近 7 天内检查过的）
    python scripts/check_links.py --force        # 忽略时间间隔，全部重查
    python scripts/check_links.py --only 123,itellyou
    python scripts/check_links.py --dry-run      # 只打印结果，不写文件
    python scripts/check_links.py --max-age 30   # 只查 30 天以上没检查的

依赖：requests（pip install requests）
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

try:
    import requests
except ImportError:  # pragma: no cover
    sys.exit("缺少依赖：先执行 pip install requests")

ROOT = Path(__file__).resolve().parent.parent
CATALOG_DIR = ROOT / "data" / "catalog"
PROVIDERS_FILE = ROOT / "data" / "site" / "providers.json"
MANUAL_LINKS_FILE = ROOT / "data" / "site" / "manual-links.json"
P2P_TYPES = {"ed2k", "magnet"}

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36 ISOLib-LinkChecker/1.0"
)

TIMEOUT = 18
MAX_WORKERS = 4

# 网盘分享页失效时常见的提示语，命中即判定为 dead
DEAD_PATTERNS = [
    "链接不存在",
    "分享已取消",
    "分享的文件已经被取消",
    "文件已删除",
    "文件已被删除",
    "该分享已失效",
    "分享链接已失效",
    "你来晚了",
    "页面不存在",
    "访问的页面不存在",
    "链接已失效",
    "资源已下架",
    "分享已被取消",
]

# 需要登录/验证时不能判定失效
SOFT_PATTERNS = ["登录", "验证码", "安全验证", "请先登录"]

HEX32 = re.compile(r"^[0-9a-fA-F]{32}$")
HEX40 = re.compile(r"^[0-9a-fA-F]{40}$")
BASE32_32 = re.compile(r"^[a-zA-Z2-7]{32}$")
MAGNET_BTIH = re.compile(r"(?:^|[?&])xt=urn:btih:([^&#]+)", re.IGNORECASE)


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def age_days(value: str | None) -> float | None:
    dt = parse_iso(value)
    if not dt:
        return None
    return (datetime.now(timezone.utc) - dt).total_seconds() / 86400


def check_ed2k(url: str) -> tuple[str, str]:
    """校验 ed2k://|file|name|size|md4|/ 结构。P2P 可用性无法通过 HTTP 探测。"""
    if not url.lower().startswith("ed2k://|file|"):
        return "dead", "ED2K 格式无效（缺少 ed2k://|file| 前缀）"
    parts = url[len("ed2k://"):].split("|")
    # ['', 'file', name, size, hash, '/', ...]
    if len(parts) < 6 or parts[1].lower() != "file":
        return "dead", "ED2K 格式无效（缺少 file/name/size/hash 段）"
    name, size_text, digest = parts[2].strip(), parts[3].strip(), parts[4].strip()
    if not name:
        return "dead", "ED2K 格式无效（文件名为空）"
    if not size_text.isdigit() or int(size_text) <= 0:
        return "dead", "ED2K 格式无效（文件大小非法）"
    if not HEX32.match(digest):
        return "dead", "ED2K 格式无效（MD4 哈希应为 32 位十六进制）"
    return "active", "ED2K 格式有效（P2P 做种情况无法通过 HTTP 巡检）"


def check_magnet(url: str) -> tuple[str, str]:
    """校验 magnet:?xt=urn:btih:<40 hex 或 32 base32> 结构。"""
    if not url.lower().startswith("magnet:?"):
        return "dead", "BT 磁力链接格式无效（缺少 magnet:? 前缀）"
    match = MAGNET_BTIH.search(url)
    if not match:
        return "dead", "BT 磁力链接格式无效（缺少 xt=urn:btih）"
    info_hash = match.group(1).strip()
    if not (HEX40.match(info_hash) or BASE32_32.match(info_hash)):
        return "dead", "BT 磁力链接格式无效（infohash 应为 40 位 hex 或 32 位 base32）"
    return "active", "BT 磁力链接格式有效（P2P 做种情况无法通过 HTTP 巡检）"


def check_p2p(url: str, link_type: str) -> tuple[str, str] | None:
    if link_type == "ed2k" or url.lower().startswith("ed2k://"):
        return check_ed2k(url)
    if link_type == "magnet" or url.lower().startswith("magnet:?"):
        return check_magnet(url)
    return None


def check_url(
    url: str, kind: str, link_type: str = "direct", provider_id: str = ""
) -> tuple[str, str]:
    """返回 (status, message)。status 为 active / dead / unchecked。

    安全检查：
    - direct（ISO / 镜像直链）只发 HEAD，必要时用 Range GET 读取前 1KB，
      绝不做全量 GET，避免把几 GB 镜像下载下来、也避免被镜像站当成盗刷。
    - share（网盘分享页）用 stream 读取前 64KB 文本，命中失效提示才判 dead。
    - ed2k / magnet 只做协议结构校验，不发任何网络请求。
    - iTellYou（provider=itellyou 或链接域名含 itellyou.cn）绝不自动访问：
      其站规禁止脚本抓取，手动登记的原版索引入口只做 URL 格式检查。
    """
    p2p = check_p2p(url, link_type)
    if p2p is not None:
        return p2p
    if provider_id == "itellyou" or "itellyou.cn" in url.lower():
        if not url.lower().startswith(("http://", "https://")):
            return "dead", "iTellYou 索引入口必须是 http(s) 页面地址"
        return "active", "手动登记的 iTellYou 入口（脚本不访问第三方站点）"

    headers = {"User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9"}
    # 轻微节流：避免并发请求过于密集被镜像站判定为盗刷
    time.sleep(0.25)

    def classify(code: int, text: str = "") -> tuple[str, str]:
        if code in (404, 410):
            return "dead", f"HTTP {code}"
        if code in (401, 403, 405, 408, 425, 429) or code >= 500:
            return "unchecked", f"HTTP {code}（服务端拒绝或限流，跳过）"
        if code >= 400:
            return "unchecked", f"HTTP {code}"
        for pattern in DEAD_PATTERNS:
            if pattern in text:
                return "dead", f"命中失效提示「{pattern}」"
        if kind == "pansite":
            soft = next((p for p in SOFT_PATTERNS if p in text), None)
            if soft and len(text) < 8000:
                return "unchecked", f"疑似需要验证（{soft}）"
        return "active", f"HTTP {code}"

    if link_type not in {"share"}:
        try:
            with requests.head(url, headers=headers, timeout=TIMEOUT, allow_redirects=True) as resp:
                code = resp.status_code
            if code not in (403, 405):
                return classify(code)
        except requests.RequestException:
            pass
        # HEAD 被部分镜像站拒绝时，仅用 Range GET 取前 1KB 再确认，不下载完整文件
        try:
            with requests.get(
                url,
                headers={**headers, "Range": "bytes=0-1023"},
                timeout=TIMEOUT,
                allow_redirects=True,
                stream=True,
            ) as resp:
                return classify(resp.status_code)
        except requests.RequestException as exc:
            return "unchecked", f"请求失败：{type(exc).__name__}"

    try:
        with requests.get(
            url,
            headers=headers,
            timeout=TIMEOUT,
            allow_redirects=True,
            stream=True,
        ) as resp:
            code = resp.status_code
            if code in (404, 410) or code in (401, 403, 429) or code >= 500:
                return classify(code)
            chunks = []
            total = 0
            for chunk in resp.iter_content(chunk_size=8192):
                chunks.append(chunk)
                total += len(chunk)
                if total >= 65536:
                    break
            encoding = resp.encoding or "utf-8"
            text = b"".join(chunks).decode(encoding, errors="ignore")[:40000]
            return classify(code, text)
    except requests.RequestException as exc:
        return "unchecked", f"请求失败：{type(exc).__name__}"


def iter_version_files() -> list[Path]:
    if not CATALOG_DIR.exists():
        return []
    return sorted(CATALOG_DIR.glob("*/*/versions/*.json"))


def main() -> int:
    parser = argparse.ArgumentParser(description="ISOLib 链接巡检")
    parser.add_argument("--only", default="", help="只检查指定 provider，逗号分隔")
    parser.add_argument("--max-age", type=int, default=7, help="跳过 N 天内已检查过的链接")
    parser.add_argument("--force", action="store_true", help="忽略时间间隔，全部重查")
    parser.add_argument("--dry-run", action="store_true", help="只输出结果，不写文件")
    args = parser.parse_args()

    version_files = iter_version_files()
    if not version_files:
        print(f"找不到版本数据：{CATALOG_DIR}")
        return 1
    if not PROVIDERS_FILE.exists():
        print(f"找不到 {PROVIDERS_FILE}")
        return 1

    docs = [json.loads(path.read_text(encoding="utf-8")) for path in version_files]
    providers = {
        p["id"]: p for p in json.loads(PROVIDERS_FILE.read_text(encoding="utf-8"))
    }
    only = {s.strip() for s in args.only.split(",") if s.strip()}

    # 手动链接放在 data/site/manual-links.json，巡检后也写回同一个文件。
    manual_payload = None
    manual_entries: list[dict] = []
    manual_path = None
    if MANUAL_LINKS_FILE.exists():
        manual_path = MANUAL_LINKS_FILE
        manual_payload = json.loads(MANUAL_LINKS_FILE.read_text(encoding="utf-8"))
        manual_entries = (
            manual_payload if isinstance(manual_payload, list) else manual_payload.get("links") or []
        )
        manual_entries = [entry for entry in manual_entries if isinstance(entry, dict)]

    tasks: list[tuple[str, str, dict, str, str, str]] = []  # key, id, dict, kind, link_type, provider_id
    skipped = 0

    for path, doc in zip(version_files, docs):
        for variant in doc.get("variants") or []:
            for link in variant.get("links") or []:
                link["release_id"] = variant.get("id")
                link["_file"] = str(path.relative_to(ROOT))
                if only and link.get("provider") not in only:
                    continue
                if not args.force:
                    age = age_days(link.get("last_checked_at"))
                    if age is not None and age < args.max_age:
                        skipped += 1
                        continue
                provider = providers.get(link.get("provider"), {})
                kind = provider.get("kind", "pansite")
                link_type = link.get("link_type", "direct")
                key = f"catalog:{link.get('id')}"
                tasks.append(
                    (key, str(link.get("id")), link, kind, link_type, str(link.get("provider") or ""))
                )

    for index, entry in enumerate(manual_entries):
        url = str(entry.get("url") or "").strip()
        if not entry.get("product") or not entry.get("version") or not entry.get("provider") or not url:
            continue
        if only and entry.get("provider") not in only:
            continue
        if not args.force:
            age = age_days(entry.get("last_checked_at"))
            if age is not None and age < args.max_age:
                skipped += 1
                continue
        provider = providers.get(entry.get("provider"), {})
        kind = provider.get("kind", "pansite")
        link_type = entry.get("link_type", "share")
        key = f"manual:{index}"
        tasks.append(
            (key, f"manual-{index + 1}", entry, kind, link_type, str(entry.get("provider") or ""))
        )

    print(f"待检查 {len(tasks)} 条，跳过 {skipped} 条（{args.max_age} 天内已检查）")

    started = time.time()
    results: dict[str, tuple[str, str]] = {}

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {
            pool.submit(
                check_url,
                str(link.get("url") or ""),
                kind,
                link_type,
                provider_id,
            ): (key, display_id, link)
            for key, display_id, link, kind, link_type, provider_id in tasks
        }

        for future in as_completed(futures):
            key, display_id, link = futures[future]
            try:
                status, message = future.result()
            except Exception as exc:  # 单个失败不影响整体
                status, message = "unchecked", f"异常：{type(exc).__name__}"
            results[key] = (status, message)
            old = link.get("status")
            flag = "≠" if status != old else "="
            print(f"  [{status:9s}] {display_id:38s} {old or '-':9s} {flag} {message}")

    changed = 0

    def apply_result(link: dict, key: str) -> bool:
        nonlocal changed
        if key not in results:
            return False
        status, message = results[key]
        if status == "unchecked":
            # 探测结果不确定（网络抖动 / 服务端异常 / 需要登录），
            # 保持原状态且不刷新时间戳，下一轮会重新尝试
            print(f"  ↳ 保留原状态：{link.get('id') or key}（{message}）")
            return False
        touched = False
        if link.get("status") != status:
            changed += 1
            touched = True
        link["status"] = status
        link["last_checked_at"] = now_iso()
        return True

    for doc in docs:
        for variant in doc.get("variants") or []:
            for link in variant.get("links") or []:
                key = f"catalog:{link.get('id')}"
                if key not in results:
                    continue
                if apply_result(link, key):
                    link["_changed"] = True

    manual_touched = False
    for index, entry in enumerate(manual_entries):
        key = f"manual:{index}"
        if key not in results:
            continue
        if apply_result(entry, key):
            manual_touched = True

    duration = time.time() - started
    print(f"\n完成：{len(results)} 条 · 状态变更 {changed} 条 · 耗时 {duration:.1f}s")

    if args.dry_run:
        print("dry-run：未写入文件")
        return 0

    written = 0
    for path, doc in zip(version_files, docs):
        touched = False
        for variant in doc.get("variants") or []:
            for link in variant.get("links") or []:
                link.pop("release_id", None)
                link.pop("_file", None)
                if link.pop("_changed", False):
                    touched = True
        if touched:
            path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            written += 1

    if manual_touched and manual_path is not None and manual_payload is not None:
        if isinstance(manual_payload, list):
            manual_payload = manual_entries
        else:
            manual_payload["links"] = manual_entries
        manual_path.write_text(
            json.dumps(manual_payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        written += 1

    print(f"已写入 {written} 个文件（共扫描 {len(version_files)} 个版本文件 + 手动链接）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())