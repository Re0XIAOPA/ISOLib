#!/usr/bin/env python3
"""剔除已失效的下载链接（由链接巡检写回的 status 决定）。

规则：
- 同一变体还有可用链接时，只删掉判定为 dead 的那几条来源；
- 变体里所有链接都是 dead 时，整个变体下线（页面不再生成，sitemap 随之减少）；
- unchecked（服务端拒绝、限流、需登录）不动，那不是失效。

镜像站会定期淘汰旧版本与旧快照文件，这类 dead 无法靠重试恢复，只能清理。
用法：
    python scripts/prune_dead_links.py --dry-run
    python scripts/prune_dead_links.py
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "data" / "catalog"


def main() -> int:
    parser = argparse.ArgumentParser(description="剔除失效链接")
    parser.add_argument("--dry-run", action="store_true", help="只打印，不写文件")
    args = parser.parse_args()

    files = sorted(CATALOG.glob("*/*/versions/*.json"))
    removed_links = 0
    removed_variants: list[str] = []
    touched = 0

    for path in files:
        payload = json.loads(path.read_text(encoding="utf-8"))
        variants = payload.get("variants") or []
        changed = False
        kept_variants = []

        for variant in variants:
            links = variant.get("links") or []
            dead = [link for link in links if link.get("status") == "dead"]
            if not dead:
                kept_variants.append(variant)
                continue
            alive = [link for link in links if link.get("status") != "dead"]
            if alive:
                variant["links"] = alive
                removed_links += len(dead)
                print(f"[PRUNE] {path.relative_to(ROOT)} :: {variant.get('id')} 删除失效来源 {len(dead)} 条")
            else:
                removed_variants.append(str(variant.get("id")))
                print(f"[DROP]  {path.relative_to(ROOT)} :: {variant.get('id')} 全部来源失效，整条下线")
            changed = True
            if alive:
                kept_variants.append(variant)

        if not changed:
            continue
        touched += 1
        if kept_variants:
            payload["variants"] = kept_variants
            if not args.dry_run:
                path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"[SUMMARY] 清理 {touched} 个文件：删除失效来源 {removed_links} 条，下线变体 {len(removed_variants)} 个")
    if args.dry_run:
        print("[SUMMARY] dry-run，未写文件")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
