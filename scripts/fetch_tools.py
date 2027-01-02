#!/usr/bin/env python3
"""同步激活工具与 Office Tool Plus 的最新版本下载信息。

只读取 GitHub Releases API（每轮 4 个公开仓库），把最新版本、发布时间、发布页
与下载资产写入 data/site/tools.json。手动维护的描述、使用步骤与停更工具信息
保持不变。

/ releases/latest 只认「正式且非预发布」的最新 Release，拿不到时回退到列表接口
自己挑；仓库整体 404（被删除、改名或账号封禁）时把条目标为 source-gone 并下架
失效链接，仓库恢复后自动补回。单个仓库的偶发失败只打警告、保留上次数据，不让
整次刷新失败。

用法：python scripts/fetch_tools.py
可选环境变量：GITHUB_TOKEN（提高 API 速率限制）
"""

from __future__ import annotations

import copy
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS_FILE = ROOT / "data" / "site" / "tools.json"
API_ROOT = "https://api.github.com"
TIMEOUT_SECONDS = 30

# Office Tool Plus 官方下载页给出的镜像站列表（site 参数 → 展示名）。
OTP_SITES = [
    {"code": "github", "cn": "GitHub Releases", "en": "GitHub Releases"},
    {"code": "cloudflare", "cn": "Cloudflare", "en": "Cloudflare"},
    {"code": "yuntu", "cn": "云图小镇", "en": "Yuntu Mirror"},
    {"code": "sourceforge", "cn": "SourceForge", "en": "SourceForge"},
    {"code": "sdu", "cn": "山东大学镜像站", "en": "SDU Mirror"},
    {"code": "sjtu", "cn": "上海交通大学镜像站", "en": "SJTU Mirror"},
    {"code": "nju", "cn": "南京大学镜像站", "en": "NJU Mirror"},
    {"code": "lzu", "cn": "兰州大学镜像站", "en": "LZU Mirror"},
    {"code": "nyist", "cn": "南阳理工学院镜像站", "en": "NYIST Mirror"},
    {"code": "jcut", "cn": "荆楚理工学院镜像站", "en": "JCUT Mirror"},
    {"code": "ha", "cn": "河南省教育科研网", "en": "HERNET"},
]

REPO_SLUG = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")

# 仓库整体消失时写进 tools.json 的状态；仓库恢复后同步成功会自动改回 active。
SOURCE_GONE_STATUS = "source-gone"
SOURCE_GONE_LABEL = {"cn": "源站已下线", "en": "Source offline"}
ACTIVE_LABEL = {"cn": "持续更新", "en": "Actively maintained"}


class GitHubHttpError(RuntimeError):
    """GitHub API 返回了非 2xx 状态码。"""

    def __init__(self, status: int, path: str, body: str) -> None:
        super().__init__(f"GitHub API {status} for {path}: {body}")
        self.status = status


class SourceGone(RuntimeError):
    """仓库在 GitHub 上整体 404：被作者删除、改名，或账号被封禁。"""


def iso_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def github_get(path: str) -> dict | list:
    url = f"{API_ROOT}{path}"
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "ISOLib-tools-refresh",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:300]
        raise GitHubHttpError(exc.code, path, body) from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"GitHub API request failed for {path}: {exc.reason}") from exc


def normalize_version(tag: str) -> str:
    return tag.strip().lstrip("vV")


def pretty_tag(tag: str, version: str) -> str:
    return tag.strip() or f"v{version}"


def published_date(value: str | None) -> str | None:
    if not value:
        return None
    return value[:10]


def slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", value).strip("-").lower()
    return cleaned or "asset"


def repo_exists(repo: str) -> bool:
    try:
        github_get(f"/repos/{repo}")
        return True
    except GitHubHttpError as exc:
        if exc.status == 404:
            return False
        raise


def fetch_release(repo: str) -> dict:
    if not REPO_SLUG.match(repo):
        raise RuntimeError(f"无效的 GitHub 仓库名：{repo}")
    try:
        latest = github_get(f"/repos/{repo}/releases/latest")
        if isinstance(latest, dict):
            return latest
    except GitHubHttpError as exc:
        if exc.status != 404:
            raise

    # /releases/latest 只返回「正式且非预发布」的最新 Release：仓库只发预发布版时这里会 404，
    # 所以回退到列表接口自己挑。列表接口同样 404 且仓库本身也是 404，说明仓库已经没了。
    try:
        releases = github_get(f"/repos/{repo}/releases?per_page=30")
    except GitHubHttpError as exc:
        if exc.status == 404:
            if repo_exists(repo):
                # 仓库在但 Releases 接口 404：属于异常，按偶发失败处理，不动旧数据
                raise RuntimeError(f"{repo} 的 Releases 接口返回 404，仓库本身仍可访问") from exc
            raise SourceGone(f"仓库 {repo} 在 GitHub 上已不存在（404）") from exc
        raise
    if not isinstance(releases, list):
        raise RuntimeError(f"{repo} 的 Releases 列表返回格式异常")

    published = [item for item in releases if isinstance(item, dict) and not item.get("draft")]
    stable = [item for item in published if not item.get("prerelease")]
    candidates = stable or published
    if not candidates:
        raise RuntimeError(f"仓库 {repo} 没有任何已发布的 Release")
    return candidates[0]


def mark_source_gone(tool: dict, now: str) -> None:
    """仓库整体消失：下架全部失效链接与官方入口，只保留最后已知的版本信息备查。"""
    if tool.get("status") != SOURCE_GONE_STATUS:
        tool["status"] = SOURCE_GONE_STATUS
        tool["status_label"] = dict(SOURCE_GONE_LABEL)
        tool["source_gone_since"] = now[:10]
    tool["links"] = []
    tool["homepage"] = ""
    tool["repo_url"] = None
    tool["release_url"] = None


def restore_source(tool: dict, repo: str) -> None:
    """之前标成 source-gone 的条目同步成功，恢复成正常维护状态。"""
    if tool.get("status") != SOURCE_GONE_STATUS:
        return
    repo_url = f"https://github.com/{repo}"
    tool["status"] = "active"
    tool["status_label"] = dict(ACTIVE_LABEL)
    tool["repo_url"] = tool.get("repo_url") or repo_url
    tool["homepage"] = tool.get("homepage") or repo_url
    tool.pop("source_gone_since", None)


def update_mas(tool: dict, release: dict, repo_url: str) -> None:
    version = normalize_version(release["tag_name"])
    tool["version"] = version
    tool["tag"] = pretty_tag(release.get("tag_name", ""), version)
    tool["release_url"] = release.get("html_url")
    tool["published_at"] = published_date(release.get("published_at"))
    tool["links"] = [
        {
            "id": "mas-master-zip",
            "name": "GitHub 仓库压缩包",
            "name_en": "GitHub repository archive",
            "filename": "Microsoft-Activation-Scripts-master.zip",
            "kind": "github",
            "homepage": repo_url,
            "url": "https://github.com/massgravel/Microsoft-Activation-Scripts/archive/refs/heads/master.zip",
            "note": "官方仓库 master 分支，始终为最新版",
            "note_en": "Official master branch archive, always the latest",
        },
        {
            "id": "mas-aio-cmd",
            "name": "MAS 官方脚本",
            "name_en": "MAS official script",
            "filename": "MAS_AIO.cmd",
            "kind": "official",
            "homepage": "https://massgrave.dev/",
            "url": "https://dev.azure.com/massgrave/Microsoft-Activation-Scripts/_apis/git/repositories/Microsoft-Activation-Scripts/items?path=/MAS/All-In-One-Version-KL/MAS_AIO.cmd&download=true",
            "note": "官方 README 给出的单文件直链，始终为最新脚本",
            "note_en": "Direct script link from the official README, always latest",
        },
    ]


def update_heu(tool: dict, release: dict, repo_url: str) -> None:
    version = normalize_version(release["tag_name"])
    assets = [
        asset
        for asset in release.get("assets") or []
        if str(asset.get("name", "")).lower().endswith((".iso", ".rar", ".zip", ".7z"))
        and asset.get("browser_download_url")
    ]
    if not assets:
        raise RuntimeError(
            f"{tool['repo']} 最新 release {release.get('tag_name')} 没有可用的压缩包资产"
        )
    assets.sort(key=lambda item: (0 if item["name"].lower().endswith(".iso") else 1, item["name"].lower()))
    tool["version"] = version
    tool["tag"] = pretty_tag(release.get("tag_name", ""), version)
    tool["release_url"] = release.get("html_url")
    tool["published_at"] = published_date(release.get("published_at"))
    tool["links"] = [
        {
            "id": f"heu-{slugify(asset['name'])}",
            "name": "GitHub Releases",
            "name_en": "GitHub Releases",
            "filename": asset["name"],
            "size_bytes": int(asset.get("size") or 0),
            "kind": "github",
            "homepage": repo_url,
            "url": asset["browser_download_url"],
        }
        for asset in assets
    ]


def update_cmwtat(tool: dict, release: dict, repo_url: str) -> None:
    version = normalize_version(release["tag_name"])
    assets = [
        asset
        for asset in release.get("assets") or []
        if str(asset.get("name", "")).lower().endswith((".exe", ".zip"))
        and asset.get("browser_download_url")
    ]
    if not assets:
        raise RuntimeError(
            f"{tool['repo']} 最新 release {release.get('tag_name')} 没有可用的 exe / zip 资产"
        )
    assets.sort(
        key=lambda item: (
            0 if item["name"].lower().endswith(".exe") else 1,
            item["name"].lower(),
        )
    )
    tool["version"] = version
    tool["tag"] = pretty_tag(release.get("tag_name", ""), version)
    tool["release_url"] = release.get("html_url")
    tool["published_at"] = published_date(release.get("published_at"))
    tool["links"] = [
        {
            "id": f"cmwtat-{slugify(asset['name'])}",
            "name": "GitHub Releases",
            "name_en": "GitHub Releases",
            "filename": asset["name"],
            "size_bytes": int(asset.get("size") or 0),
            "kind": "github",
            "homepage": repo_url,
            "url": asset["browser_download_url"],
        }
        for asset in assets
    ]


def asset_variant(name: str) -> str:
    lower = name.lower()
    runtime = "with-runtime" if "with_runtime" in lower else "no-runtime"
    ext = lower.rsplit(".", 1)[-1] if "." in lower else "file"
    return f"{runtime}-{ext}"


def asset_arch(name: str) -> str:
    lower = name.lower()
    if "_arm64" in lower or "arm64_" in lower or "-arm64" in lower:
        return "arm64"
    return "x64"


def update_office_tool_plus(tool: dict, release: dict, repo_url: str) -> None:
    version = normalize_version(release["tag_name"])
    tool["version"] = version
    tool["tag"] = pretty_tag(release.get("tag_name", ""), version)
    tool["release_url"] = release.get("html_url")
    tool["published_at"] = published_date(release.get("published_at"))

    download_page = (tool.get("download_page") or "https://www.officetool.plus/").rstrip("/") + "/"
    links: list[dict] = []

    # 1) GitHub Releases 当前版本的具体资产（自动随版本更新）
    assets = [
        asset
        for asset in release.get("assets") or []
        if asset.get("browser_download_url")
        and re.search(r"\.(zip|7z)$", str(asset.get("name", "")), re.I)
    ]
    for arch in ("x64", "arm64"):
        arch_assets = [asset for asset in assets if asset_arch(str(asset["name"])) == arch]
        arch_assets.sort(
            key=lambda item: (
                1 if "with_runtime" in str(item["name"]).lower() else 0,
                0 if str(item["name"]).lower().endswith(".zip") else 1,
                str(item["name"]).lower(),
            )
        )
        for asset in arch_assets:
            name = str(asset["name"])
            with_runtime = "with_runtime" in name.lower()
            runtime = "with-runtime" if with_runtime else "no-runtime"
            archive_format = "7z" if name.lower().endswith(".7z") else "zip"
            links.append(
                {
                    "id": f"otp-gh-{arch}-{asset_variant(name)}",
                    "name": "GitHub Releases · 含 Runtime" if with_runtime else "GitHub Releases · 免 Runtime",
                    "name_en": "GitHub Releases · with Runtime" if with_runtime else "GitHub Releases · without Runtime",
                    "filename": name,
                    "size_bytes": int(asset.get("size") or 0),
                    "arch": arch,
                    "runtime": runtime,
                    "format": archive_format,
                    "kind": "github",
                    "homepage": release.get("html_url") or repo_url,
                    "url": asset["browser_download_url"],
                }
            )

    if not any(link["kind"] == "github" for link in links):
        raise RuntimeError(
            f"{tool['repo']} 最新 release {release.get('tag_name')} 没有可用的 zip / 7z 资产"
        )

    # 2) 官方下载页提供的多站点重定向（type=runtime 始终指向最新 Runtime 版本）
    for arch in ("x64", "arm64"):
        for site in OTP_SITES:
            links.append(
                {
                    "id": f"otp-{arch}-{site['code']}",
                    "name": site["cn"],
                    "name_en": site["en"],
                    "filename": f"Office_Tool_with_runtime_{arch}.zip",
                    "arch": arch,
                    "runtime": "with-runtime",
                    "format": "zip",
                    "kind": "mirror",
                    "homepage": download_page,
                    "url": f"{download_page}redirect/download.php?site={site['code']}&type=runtime&arch={arch}",
                }
            )

    tool["links"] = links


UPDATERS = {
    "mas": update_mas,
    "heu": update_heu,
    "cmwtat": update_cmwtat,
    "office-tool-plus": update_office_tool_plus,
}


def lint_links(tool: dict) -> list[str]:
    problems: list[str] = []
    seen: set[str] = set()
    for link in tool.get("links") or []:
        link_id = link.get("id")
        url = link.get("url", "")
        if not link_id:
            problems.append(f"{tool['slug']}: 链接缺少 id")
            continue
        if link_id in seen:
            problems.append(f"{tool['slug']}: 链接 id 重复 {link_id}")
        seen.add(link_id)
        if not str(url).startswith("https://"):
            problems.append(f"{tool['slug']}: 链接 {link_id} 不是 https 地址")
        if not link.get("filename"):
            problems.append(f"{tool['slug']}: 链接 {link_id} 缺少 filename")
        runtime = link.get("runtime")
        if runtime is not None and runtime not in {"with-runtime", "no-runtime"}:
            problems.append(f"{tool['slug']}: 链接 {link_id} 的 runtime 非法：{runtime}")
        archive_format = link.get("format")
        if archive_format is not None and archive_format not in {"zip", "7z"}:
            problems.append(f"{tool['slug']}: 链接 {link_id} 的 format 非法：{archive_format}")
    return problems


def main() -> int:
    if not TOOLS_FILE.exists():
        print(f"找不到 {TOOLS_FILE}", file=sys.stderr)
        return 1
    payload = json.loads(TOOLS_FILE.read_text(encoding="utf-8"))
    tools = payload.get("tools") or []
    now = iso_now()
    errors: list[str] = []
    warnings: list[str] = []
    refreshed = 0
    gone = 0

    for index, tool in enumerate(tools):
        if not tool.get("auto_update"):
            continue
        slug = str(tool.get("slug"))
        repo = str(tool.get("repo") or "")
        updater = UPDATERS.get(str(tool.get("update_kind") or ""))
        if not repo or updater is None:
            errors.append(f"{slug}: auto_update 配置不完整")
            continue
        repo_url = f"https://github.com/{repo}"
        try:
            release = fetch_release(repo)
            # 在副本上改，全部成功才写回，避免半途失败留下改了一半的条目
            candidate = copy.deepcopy(tool)
            restore_source(candidate, repo)
            updater(candidate, release, repo_url)
            candidate["fetched_at"] = now
            tools[index] = candidate
            refreshed += 1
            print(
                f"[ok] {slug}: {candidate.get('version')} "
                f"({candidate.get('published_at')}) · {len(candidate.get('links') or [])} links"
            )
        except SourceGone as exc:
            # 仓库本身消失不是脚本出错：下架失效链接并标记源站下线，等仓库恢复后自动补回
            mark_source_gone(tool, now)
            gone += 1
            print(f"[gone] {slug}: {exc}，已下架失效链接并标记为「源站已下线」")
        except Exception as exc:  # noqa: BLE001 - 单个仓库偶发失败时保留旧数据，不算整次失败
            warnings.append(f"{slug}: {exc}（保留上次数据）")
            print(f"[warn] {slug}: {exc}（保留上次数据）", file=sys.stderr)

    for tool in tools:
        errors.extend(lint_links(tool))
    if refreshed == 0 and gone == 0 and not errors:
        warnings.append("本轮没有任何工具刷新成功，已保留上次数据")

    if errors:
        for message in errors:
            print(f"error: {message}", file=sys.stderr)
        return 1

    if refreshed or gone:
        payload["updated_at"] = now
        TOOLS_FILE.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    for message in warnings:
        print(f"::warning::{message}")
    action = "写入" if (refreshed or gone) else "未改动"
    print(
        f"[DONE] 刷新 {refreshed} 个工具，源站下线 {gone} 个，警告 {len(warnings)} 条，"
        f"{action} {TOOLS_FILE.relative_to(ROOT)}（{now}）"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())