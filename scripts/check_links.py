#!/usr/bin/env python3
"""ISOLib 链接巡检脚本

用途：
    定期探测 data/links.json 中每条下载链接是否仍然可用，把结果写回
    status / last_checked_at 字段。脚本只标记状态，不自动替换链接。

用法：
    python scripts/check_links.py                # 全量巡检（跳过最近 7 天内检查过的）
    python scripts/check_links.py --force        # 忽略时间间隔，全部重查
    python scripts/check_links.py --only 123,quark
    python scripts/check_links.py --dry-run      # 只打印结果，不写文件
    python scripts/check_links.py --max-age 30   # 只查 30 天以上没检查的

依赖：requests（pip install requests）
"""

from __future__ import annotations

import argparse
import json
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
DATA_DIR = ROOT / "data"
LINKS_FILE = DATA_DIR / "links.json"
PROVIDERS_FILE = DATA_DIR / "providers.json"

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36 ISOLib-LinkChecker/1.0"
)

TIMEOUT = 18
MAX_WORKERS = 8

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

SKIP_TYPES = {"ed2k", "magnet", "torrent"}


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


def check_url(url: str, kind: str) -> tuple[str, str]:
    """返回 (status, message)。status 为 active / dead / unchecked。"""
    try:
        resp = requests.get(
            url,
            headers={"User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9"},
            timeout=TIMEOUT,
            allow_redirects=True,
        )
    except requests.RequestException as exc:
        return "unchecked", f"请求失败：{type(exc).__name__}"

    code = resp.status_code

    if code in (404, 410):
        return "dead", f"HTTP {code}"

    if code >= 500 or code == 429:
        # 对方服务异常或限流，不改变现有状态
        return "unchecked", f"HTTP {code}（服务端异常，跳过）"

    if code >= 400:
        return "unchecked", f"HTTP {code}"

    text = resp.text[:40000] if resp.text else ""

    for pattern in DEAD_PATTERNS:
        if pattern in text:
            return "dead", f"命中失效提示「{pattern}」"

    if kind == "pansite":
        soft = next((p for p in SOFT_PATTERNS if p in text), None)
        if soft and len(text) < 8000:
            return "unchecked", f"疑似需要验证（{soft}）"

    return "active", f"HTTP {code}"


def main() -> int:
    parser = argparse.ArgumentParser(description="ISOLib 链接巡检")
    parser.add_argument("--only", default="", help="只检查指定 provider，逗号分隔")
    parser.add_argument("--max-age", type=int, default=7, help="跳过 N 天内已检查过的链接")
    parser.add_argument("--force", action="store_true", help="忽略时间间隔，全部重查")
    parser.add_argument("--dry-run", action="store_true", help="只输出结果，不写文件")
    args = parser.parse_args()

    if not LINKS_FILE.exists():
        print(f"找不到 {LINKS_FILE}")
        return 1

    links = json.loads(LINKS_FILE.read_text(encoding="utf-8"))
    providers = {
        p["id"]: p for p in json.loads(PROVIDERS_FILE.read_text(encoding="utf-8"))
    }
    only = {s.strip() for s in args.only.split(",") if s.strip()}

    tasks = []
    skipped = 0
    for link in links:
        if only and link["provider"] not in only:
            continue
        if link["link_type"] in SKIP_TYPES:
            continue
        if not args.force:
            age = age_days(link.get("last_checked_at"))
            if age is not None and age < args.max_age:
                skipped += 1
                continue
        tasks.append(link)

    print(f"待检查 {len(tasks)} 条，跳过 {skipped} 条（{args.max_age} 天内已检查）")

    started = time.time()
    results: dict[str, tuple[str, str]] = {}

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {}
        for link in tasks:
            provider = providers.get(link["provider"], {})
            kind = provider.get("kind", "pansite")
            futures[pool.submit(check_url, link["url"], kind)] = link

        for future in as_completed(futures):
            link = futures[future]
            try:
                status, message = future.result()
            except Exception as exc:  # 单个失败不影响整体
                status, message = "unchecked", f"异常：{type(exc).__name__}"
            results[link["id"]] = (status, message)
            old = link.get("status")
            flag = "≠" if status != old else "="
            print(f"  [{status:9s}] {link['id']:38s} {old:9s} {flag} {message}")

    changed = 0
    for link in links:
        if link["id"] not in results:
            continue
        status, message = results[link["id"]]
        if status == "unchecked":
            # 探测结果不确定（网络抖动 / 服务端异常 / 需要登录），
            # 保持原状态且不刷新时间戳，下一轮会重新尝试
            print(f"  ↳ 保留原状态：{link['id']}（{message}）")
            continue
        if link.get("status") != status:
            changed += 1
        link["status"] = status
        link["last_checked_at"] = now_iso()

    duration = time.time() - started
    print(f"\n完成：{len(results)} 条 · 状态变更 {changed} 条 · 耗时 {duration:.1f}s")

    if args.dry_run:
        print("dry-run：未写入文件")
        return 0

    LINKS_FILE.write_text(
        json.dumps(links, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"已写入 {LINKS_FILE.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
