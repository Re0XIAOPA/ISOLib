#!/usr/bin/env python3
"""把本站 URL 主动推给搜索引擎（IndexNow + 百度主动推送）。

用法：
  python scripts/seo_submit.py                # 推最近 3 天有更新的 URL
  python scripts/seo_submit.py --days 7
  python scripts/seo_submit.py --full         # 强制推全站（首次/大改版后跑一次）
  python scripts/seo_submit.py --dry-run      # 只打印准备推送的 URL

IndexNow（https://www.indexnow.org）：一次提交，Bing / Yandex / Seznam / Naver 等共享，
只需仓库根 deploy 目录下的密钥文件（/public/<key>.txt）。
百度主动推送需要 BAIDU_TOKEN（在百度搜索资源平台「普通收录 → 推送接口」里取）；
没有配置就跳过并给出提示，不影响作业通过。
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import time
import xml.etree.ElementTree as ET
from typing import Iterable

import requests

DEFAULT_SITEMAP = "https://isolib.toolstd.cn/sitemap.xml"
INDEXNOW_KEY = "3f7c1d9a24b85e60c7a1b4d2f9e83c5a"
INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow"
BAIDU_ENDPOINT = "http://data.zz.baidu.com/urls"
UA = "ISOLib-SEO-Submit/1.0 (+https://isolib.toolstd.cn)"
TIMEOUT = 20

INDEXNOW_BATCH = 10000
BAIDU_BATCH = 1000


def log(message: str) -> None:
    print(message, flush=True)


def warn(message: str) -> None:
    if os.environ.get("GITHUB_ACTIONS"):
        print(f"::warning::{message}", flush=True)
    log(f"[WARN] {message}")


def fetch(url: str, attempts: int = 3) -> str | None:
    for i in range(attempts):
        try:
            resp = requests.get(url, headers={"User-Agent": UA}, timeout=TIMEOUT)
            if resp.status_code == 200:
                return resp.text
            if resp.status_code < 500 or i == attempts - 1:
                return None
        except requests.RequestException:
            if i == attempts - 1:
                return None
        time.sleep(1.5 * (i + 1))
    return None


def parse_sitemap(xml_text: str) -> list[tuple[str, str | None]]:
    """返回 (url, lastmod) 列表；支持 sitemapindex 递归。"""
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return []
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    tag = root.tag.split("}")[-1]
    rows: list[tuple[str, str | None]] = []
    if tag == "sitemapindex":
        for node in root.findall("sm:sitemap", ns):
            loc = node.findtext("sm:loc", default="", namespaces=ns).strip()
            if not loc:
                continue
            child = fetch(loc)
            if child:
                rows.extend(parse_sitemap(child))
        return rows
    for node in root.findall("sm:url", ns):
        loc = node.findtext("sm:loc", default="", namespaces=ns).strip()
        if not loc:
            continue
        rows.append((loc, node.findtext("sm:lastmod", default=None, namespaces=ns)))
    return rows


def parse_stamp(value: str | None) -> dt.datetime | None:
    if not value:
        return None
    text = value.strip().replace("Z", "+00:00")
    try:
        stamp = dt.datetime.fromisoformat(text)
    except ValueError:
        return None
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=dt.timezone.utc)
    return stamp


def chunked(items: list[str], size: int) -> Iterable[list[str]]:
    for start in range(0, len(items), size):
        yield items[start : start + size]


def submit_indexnow(host: str, urls: list[str], key_location: str) -> tuple[int, int, int]:
    """返回 (成功条数, 失败条数, 跳过条数)。

    IndexNow 的拒绝不算作业失败：403 通常只是密钥文件刚上线、校验还没跑完，
    429 是提交太频繁，都只告警跳过，下一轮会自动补上。
    """
    ok = fail = skip = 0
    for batch in chunked(urls, INDEXNOW_BATCH):
        payload = {
            "host": host,
            "key": INDEXNOW_KEY,
            "keyLocation": key_location,
            "urlList": batch,
        }
        for attempt in range(3):
            try:
                resp = requests.post(
                    INDEXNOW_ENDPOINT,
                    json=payload,
                    headers={"User-Agent": UA, "Content-Type": "application/json; charset=utf-8"},
                    timeout=TIMEOUT,
                )
                if resp.status_code in (200, 202):
                    ok += len(batch)
                    log(f"[OK] IndexNow {len(batch)} 条（HTTP {resp.status_code}）")
                    break
                if resp.status_code == 429:
                    wait = int(resp.headers.get("Retry-After") or 0) or 5 * (attempt + 1)
                    if attempt < 2:
                        time.sleep(min(wait, 60))
                        continue
                    skip += len(batch)
                    warn(f"IndexNow 限流（HTTP 429），本轮 {len(batch)} 条跳过，下一轮再推")
                    break
                if resp.status_code in (400, 403, 422):
                    skip += len(batch)
                    warn(f"IndexNow 未受理（HTTP {resp.status_code}）：{resp.text[:200]}")
                    break
                if attempt == 2:
                    fail += len(batch)
                    warn(f"IndexNow 失败（HTTP {resp.status_code}）：{resp.text[:200]}")
                else:
                    time.sleep(1.5 * (attempt + 1))
            except requests.RequestException as exc:
                if attempt == 2:
                    fail += len(batch)
                    warn(f"IndexNow 请求异常：{exc}")
                else:
                    time.sleep(1.5 * (attempt + 1))
    return ok, fail, skip


def submit_baidu(site: str, token: str, urls: list[str]) -> tuple[int, int]:
    ok = fail = 0
    for batch in chunked(urls, BAIDU_BATCH):
        try:
            resp = requests.post(
                BAIDU_ENDPOINT,
                params={"site": site, "token": token},
                data="\n".join(batch).encode("utf-8"),
                headers={"User-Agent": UA, "Content-Type": "text/plain"},
                timeout=TIMEOUT,
            )
            body = resp.text[:300]
            try:
                data = json.loads(resp.text)
            except json.JSONDecodeError:
                data = {}
            if isinstance(data, dict) and data.get("success"):
                ok += len(batch)
                log(f"[OK] 百度 {len(batch)} 条，今日剩余配额 {data.get('remain')}")
            else:
                fail += len(batch)
                warn(f"百度推送未成功：{body}")
        except requests.RequestException as exc:
            fail += len(batch)
            warn(f"百度请求异常：{exc}")
    return ok, fail


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sitemap", default=DEFAULT_SITEMAP)
    parser.add_argument("--days", type=int, default=3, help="只推最近 N 天有 lastmod 更新的 URL")
    parser.add_argument("--full", action="store_true", help="推全站 URL")
    parser.add_argument("--limit", type=int, default=0, help="IndexNow 最多推多少条（0 为不限）")
    parser.add_argument("--baidu-limit", type=int, default=200, help="百度单次最多推多少条（默认 200，配额有限）")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--skip-indexnow", action="store_true")
    parser.add_argument("--skip-baidu", action="store_true")
    args = parser.parse_args()

    xml_text = fetch(args.sitemap)
    if not xml_text:
        warn(f"sitemap 读取失败：{args.sitemap}")
        return 1
    rows = parse_sitemap(xml_text)
    if not rows:
        warn("sitemap 里没有解析到 URL")
        return 1
    log(f"[INFO] sitemap 共 {len(rows)} 条 URL")

    host = args.sitemap.split("//", 1)[-1].split("/", 1)[0]
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=args.days)
    if args.full:
        selected = [url for url, _ in rows]
    else:
        selected = [url for url, stamp in rows if (parse_stamp(stamp) or dt.datetime(1970, 1, 1, tzinfo=dt.timezone.utc)) >= cutoff]
        if not selected:
            log(f"[INFO] 最近 {args.days} 天没有 lastmod 更新的 URL，本次不推送（要全量请用 --full）")
            return 0
    if args.limit:
        selected = selected[: args.limit]
    log(f"[INFO] 待推送 {len(selected)} 条（窗口 {args.days} 天）")

    if args.dry_run:
        for url in selected[:20]:
            log(f"  {url}")
        if len(selected) > 20:
            log(f"  ... 其余 {len(selected) - 20} 条")
        return 0

    indexnow_ok = indexnow_fail = indexnow_skip = 0
    if args.skip_indexnow:
        log("[SKIP] IndexNow")
    else:
        key_location = f"https://{host}/{INDEXNOW_KEY}.txt"
        indexnow_ok, indexnow_fail, indexnow_skip = submit_indexnow(host, selected, key_location)

    baidu_ok = baidu_fail = 0
    token = os.environ.get("BAIDU_TOKEN", "").strip()
    if args.skip_baidu:
        log("[SKIP] 百度推送")
    elif not token:
        warn("未配置 BAIDU_TOKEN，跳过百度主动推送（在百度搜索资源平台取得 token 后加进仓库 Secrets 即可）")
    else:
        site = os.environ.get("BAIDU_SITE", host).strip() or host
        baidu_urls = selected[: args.baidu_limit] if args.baidu_limit else selected
        log(f"[INFO] 百度推送 {len(baidu_urls)} 条（配额有限，按 --baidu-limit 截断）")
        baidu_ok, baidu_fail = submit_baidu(site, token, baidu_urls)

    total_ok = indexnow_ok + baidu_ok
    total_fail = indexnow_fail + baidu_fail
    total_skip = indexnow_skip
    log(f"[SUMMARY] 成功 {total_ok} 条，跳过 {total_skip} 条，失败 {total_fail} 条")
    # 推送被拒/限流属于外部状态（密钥校验未完成、配额），下一轮定时任务会补，
    # 不把整次作业标成失败，避免无意义的红叉。
    return 0


if __name__ == "__main__":
    sys.exit(main())
