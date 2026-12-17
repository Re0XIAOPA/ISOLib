#!/usr/bin/env python3
"""抓取微软官方 Windows / Windows Server ISO 官方信息（安全模式）。

⚠️ 重要风控说明
--------------------------------------------------------------------
微软的 Windows 10 / 11 直链接口（software-download-connector / Sentinel）按出口 IP
限流。同一个 IP 短时间批量申请多个语言 / 架构的 24h 签名直链，会被微软临时封禁，
接口返回 "ErrorSettings.SentinelReject"（Sentinel marked this request as rejected.）。
封禁通常持续数小时到 24–48 小时，期间浏览器和 Fido 等工具也无法取链。

因此本脚本默认是「安全模式」：
  * 默认只抓 Windows Server 评估中心静态链接（不调用 Windows 10/11 直链接口，无封禁风险）；
  * 语言只保留中文简体 zh-CN 和英文 en-US（如需抓 Server 全部 8 种语言可显式传 --langs all）；
  * Windows 10/11 签名直链默认彻底禁用，必须显式加 --allow-signed-links 才允许申请；
  * 签名直链仅允许 zh-CN / en-US，必须同时指定 --editions，单次默认最多 1 条（硬上限 2 条）；
  * 一旦收到 SentinelReject：立即停止所有后续请求，不重试、不换参数重试，
    并在状态文件中写入本地冷却期（首次 6h，连续再触发按 12h → 24h 递增并封顶 24h，附 ±5% 抖动），
    冷却期内脚本直接拒绝调用；成功一次后连续触发计数清零；
  * 永久不要在 GitHub Actions 单个 runner 上批量抓语言（中文 + 英文仍有约 11 次签名调用）。

覆盖范围（全部为微软官方来源）：
  * Windows 11：x64 + Arm64，中文简体 + 英文，另加中国家庭版 / 专业中文版
  * Windows 10：22H2，中文简体 + 英文（同一 SKU 返回 x64 / x86），另加中国家庭版
  * Windows Server：2025 / 2022 / 2019 / 2016 评估中心 ISO，默认中文简体 + 英文（静态直链）

用法：
    python scripts/fetch_windows_official.py                 # 默认只抓 Server 静态链接（zh-CN + en-US，安全）
    python scripts/fetch_windows_official.py --only server --langs all  # 如需 Server 全部 8 种语言
    # 仅紧急需要单条 Win10/11 直链时（请确保当前网络未处于封禁期）：
    python scripts/fetch_windows_official.py --only windows11 --editions 3813 --langs zh-CN --allow-signed-links
    python scripts/fetch_windows_official.py --dry-run       # 不写文件，只打印摘要

依赖：requests（pip install requests）
"""

from __future__ import annotations

import argparse
import html as html_lib
import json
import random
import re
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

try:
    import requests
except ImportError:  # pragma: no cover
    sys.exit("缺少依赖：先执行 pip install requests")

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT = ROOT / "data" / "site" / "windows-official.json"
DEFAULT_HASHES_OUTPUT = ROOT / "data" / "site" / "windows-hashes.json"

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
)

ORG_ID = "y6jn8c31"
PROFILE_ID = "606624d44113"
INSTANCE_ID = "560dc9f3-1aa5-4a2f-b63c-9e18f8d0e175"
API_BASE = "https://www.microsoft.com/software-download-connector/api/"

WIN11_PAGE_X64 = "https://www.microsoft.com/en-us/software-download/windows11"
WIN11_PAGE_ARM64 = "https://www.microsoft.com/en-us/software-download/windows11arm64"
WIN10_PAGE = "https://www.microsoft.com/en-us/software-download/windows10"
WIN10_PAGE_ISO = "https://www.microsoft.com/en-us/software-download/windows10ISO"

# ---------------------------------------------------------------------------
# 语言表
# ---------------------------------------------------------------------------

# canon 名称 -> (BCP 47, 中文名, 微软官方英文名)
LANGUAGES: dict[str, tuple[str, str, str]] = {
    "arabic": ("ar-SA", "阿拉伯语", "Arabic"),
    "brazilian portuguese": ("pt-BR", "巴西葡萄牙语", "Brazilian Portuguese"),
    "bulgarian": ("bg-BG", "保加利亚语", "Bulgarian"),
    "chinese simplified": ("zh-CN", "简体中文", "Chinese (Simplified)"),
    "chinese traditional": ("zh-TW", "繁体中文", "Chinese (Traditional)"),
    "croatian": ("hr-HR", "克罗地亚语", "Croatian"),
    "czech": ("cs-CZ", "捷克语", "Czech"),
    "danish": ("da-DK", "丹麦语", "Danish"),
    "dutch": ("nl-NL", "荷兰语", "Dutch"),
    "english": ("en-US", "英语（美国）", "English (United States)"),
    "english international": ("en-GB", "英语（国际）", "English International"),
    "estonian": ("et-EE", "爱沙尼亚语", "Estonian"),
    "finnish": ("fi-FI", "芬兰语", "Finnish"),
    "french": ("fr-FR", "法语", "French"),
    "french canadian": ("fr-CA", "加拿大法语", "French Canadian"),
    "german": ("de-DE", "德语", "German"),
    "greek": ("el-GR", "希腊语", "Greek"),
    "hebrew": ("he-IL", "希伯来语", "Hebrew"),
    "hungarian": ("hu-HU", "匈牙利语", "Hungarian"),
    "italian": ("it-IT", "意大利语", "Italian"),
    "japanese": ("ja-JP", "日语", "Japanese"),
    "korean": ("ko-KR", "朝鲜语", "Korean"),
    "latvian": ("lv-LV", "拉脱维亚语", "Latvian"),
    "lithuanian": ("lt-LT", "立陶宛语", "Lithuanian"),
    "norwegian": ("nb-NO", "挪威语", "Norwegian"),
    "polish": ("pl-PL", "波兰语", "Polish"),
    "portuguese": ("pt-PT", "葡萄牙语", "Portuguese"),
    "romanian": ("ro-RO", "罗马尼亚语", "Romanian"),
    "russian": ("ru-RU", "俄语", "Russian"),
    "serbian latin": ("sr-Latn-RS", "塞尔维亚语（拉丁语）", "Serbian Latin"),
    "slovak": ("sk-SK", "斯洛伐克语", "Slovak"),
    "slovenian": ("sl-SI", "斯洛文尼亚语", "Slovenian"),
    "spanish": ("es-ES", "西班牙语", "Spanish"),
    "spanish mexico": ("es-MX", "西班牙语（墨西哥）", "Spanish (Mexico)"),
    "swedish": ("sv-SE", "瑞典语", "Swedish"),
    "thai": ("th-TH", "泰语", "Thai"),
    "turkish": ("tr-TR", "土耳其语", "Turkish"),
    "ukrainian": ("uk-UA", "乌克兰语", "Ukrainian"),
}

SERVER_LANGS: dict[str, tuple[str, str, str]] = {
    "en-us": ("en-US", "英语（美国）", "English (United States)"),
    "zh-cn": ("zh-CN", "简体中文", "Chinese (Simplified)"),
    "fr-fr": ("fr-FR", "法语", "French"),
    "de-de": ("de-DE", "德语", "German"),
    "it-it": ("it-IT", "意大利语", "Italian"),
    "ja-jp": ("ja-JP", "日语", "Japanese"),
    "ru-ru": ("ru-RU", "俄语", "Russian"),
    "es-es": ("es-ES", "西班牙语", "Spanish"),
}


def norm_text(value: str) -> str:
    value = html_lib.unescape(value or "")
    value = value.replace("\u00a0", " ").replace("（", "(").replace("）", ")")
    value = re.sub(r"\s+", " ", value)
    return value.strip().lower()


def canon_language(value: str) -> str:
    """把 API 的 LocalizedLanguage / Language 归一为语言表 key。"""
    s = norm_text(value)
    aliases = {
        "english (united states)": "english",
        "english (uk)": "english international",
        "english (united kingdom)": "english international",
        "chinese (simplified)": "chinese simplified",
        "chinese (traditional)": "chinese traditional",
        "spanish (spain)": "spanish",
        "spanish (mexico)": "spanish mexico",
    }
    return aliases.get(s, s)


def language_meta(value: str) -> tuple[str, str, str] | None:
    key = canon_language(value)
    if key in LANGUAGES:
        return LANGUAGES[key]
    # 允许直接传 BCP47 / 语言代码
    lower = norm_text(value)
    for code, zh, en in LANGUAGES.values():
        if lower in (code.lower(), code.split("-")[0].lower()):
            return code, zh, en
    return None


def language_matches(query: list[str] | None, lang_code: str) -> bool:
    if not query:
        return True
    wanted = {x.lower() for x in query}
    return lang_code.lower() in wanted or lang_code.split("-")[0].lower() in wanted


# ---------------------------------------------------------------------------
# 官方 SHA256 表解析
# ---------------------------------------------------------------------------


class _TableParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.table_depth = 0
        self.rows: list[list[str]] = []
        self.row: list[str] | None = None
        self.cell: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        if tag == "table":
            self.table_depth += 1
        elif self.table_depth and tag == "tr":
            self.row = []
        elif self.table_depth and tag in ("td", "th") and self.row is not None:
            self.cell = []

    def handle_data(self, data: str) -> None:
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append(re.sub(r"\s+", " ", "".join(self.cell)).strip())
            self.cell = None
        elif tag == "tr" and self.row is not None:
            if self.row:
                self.rows.append(self.row)
            self.row = None
        elif tag == "table":
            self.table_depth = max(0, self.table_depth - 1)


def extract_hash_rows(html_text: str) -> list[tuple[str, str]]:
    parser = _TableParser()
    parser.feed(html_text)
    out: list[tuple[str, str]] = []
    for cells in parser.rows:
        for idx, cell in enumerate(cells):
            if re.fullmatch(r"[0-9a-fA-F]{64}", cell.strip()):
                label = " ".join(cells[:idx]).strip()
                if label:
                    out.append((label, cell.strip().upper()))
                break
    return out


def fetch_text(session: requests.Session, url: str, timeout: int = 30) -> str:
    resp = session.get(url, timeout=timeout, headers={"Referer": url})
    resp.raise_for_status()
    return resp.text


def load_official_hashes() -> dict[str, Any]:
    """从微软官方下载页抓取全部 SHA256 表。"""
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"})

    def parse_arch_table(html_text: str) -> dict[str, dict[str, str]]:
        result: dict[str, dict[str, str]] = {"x64": {}, "x86": {}}
        for label, digest in extract_hash_rows(html_text):
            m = re.search(r"(64-bit|32-bit)\s*$", label, re.I)
            if not m:
                continue
            arch = "x64" if m.group(1).lower().startswith("64") else "x86"
            base = canon_language(label[: m.start()].strip())
            result[arch][base] = digest
        return result

    s_cn = requests.Session()
    s_cn.headers.update({"User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9"})

    def fetch_hash_page(session: requests.Session, url: str) -> str:
        """页面被官方下架（404/410）返回空文本，让对应条目自动移除；网络错误仍抛出以保留旧数据。"""
        try:
            return fetch_text(session, url)
        except requests.HTTPError as exc:
            status = exc.response.status_code if exc.response is not None else None
            if status in (404, 410):
                print(f"[hash] 官方页面已下架（HTTP {status}）：{url}")
                return ""
            raise

    win11_x64 = parse_arch_table(fetch_hash_page(s, WIN11_PAGE_X64))["x64"]
    win11_arm64 = parse_arch_table(fetch_hash_page(s, WIN11_PAGE_ARM64))["x64"]

    # 中国特供版（家庭版仅限中国 / 专业中文版）的哈希只出现在中文页
    x64_cn_rows = extract_hash_rows(fetch_hash_page(s_cn, "https://www.microsoft.com/zh-cn/software-download/windows11"))
    arm64_cn_rows = extract_hash_rows(fetch_hash_page(s_cn, "https://www.microsoft.com/zh-cn/software-download/windows11arm64"))

    def pick_cn(rows: list[tuple[str, str]], keyword: str) -> str | None:
        for label, digest in rows:
            lab = label.replace("（", "(").replace("）", ")")
            if keyword in lab:
                return digest
        return None

    win11_china = {
        "x64": {
            "home": pick_cn(x64_cn_rows, "家庭版"),
            "pro": pick_cn(x64_cn_rows, "专业中文版"),
        },
        "arm64": {
            "home": pick_cn(arm64_cn_rows, "家庭版"),
            "pro": pick_cn(arm64_cn_rows, "专业中文版"),
        },
    }

    win10 = parse_arch_table(fetch_hash_page(s, WIN10_PAGE_ISO))

    counts = {
        "win11_x64": len(win11_x64),
        "win11_arm64": len(win11_arm64),
        "win10_x64": len(win10["x64"]),
        "win10_x86": len(win10["x86"]),
        "win11_china_x64_home": bool(win11_china["x64"]["home"]),
        "win11_china_x64_pro": bool(win11_china["x64"]["pro"]),
        "win11_china_arm64_home": bool(win11_china["arm64"]["home"]),
        "win11_china_arm64_pro": bool(win11_china["arm64"]["pro"]),
    }
    print(f"[hash] 官方 SHA256 表：{counts}")
    total_rows = counts["win11_x64"] + counts["win11_arm64"] + counts["win10_x64"] + counts["win10_x86"]
    if total_rows == 0:
        raise RuntimeError("所有官方哈希页都未解析到数据，页面结构可能变化；保留旧数据不覆盖")
    missing_groups = [k for k in ("win11_x64", "win11_arm64", "win10_x64", "win10_x86") if counts[k] == 0]
    if missing_groups:
        print(f"[hash] 以下分组官方页面无下载/哈希内容，将自动移除对应自动条目：{missing_groups}")

    return {
        "win11": {"x64": win11_x64, "arm64": win11_arm64, "china": win11_china},
        "win10": win10,
        "_sources": {
            "win11_x64": WIN11_PAGE_X64,
            "win11_arm64": WIN11_PAGE_ARM64,
            "win11_china_x64": "https://www.microsoft.com/zh-cn/software-download/windows11",
            "win11_china_arm64": "https://www.microsoft.com/zh-cn/software-download/windows11arm64",
            "win10": WIN10_PAGE_ISO,
        },
    }


def load_cached_hashes(path: Path) -> dict[str, Any] | None:
    """优先复用 windows-hashes.json，避免每次签名直链刷新都重抓 4 个官方哈希页。"""
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return None
    if not isinstance(data, dict) or data.get("source") != "microsoft-official-pages":
        return None
    win11 = data.get("win11")
    win10 = data.get("win10")
    if not isinstance(win11, dict) or not isinstance(win10, dict):
        return None
    return {
        "win11": win11,
        "win10": win10,
        "_sources": data.get("sources")
        or {
            "win11_x64": WIN11_PAGE_X64,
            "win11_arm64": WIN11_PAGE_ARM64,
            "win11_china_x64": "https://www.microsoft.com/zh-cn/software-download/windows11",
            "win11_china_arm64": "https://www.microsoft.com/zh-cn/software-download/windows11arm64",
            "win10": WIN10_PAGE_ISO,
        },
    }


def write_official_hashes(hashes: dict[str, Any], output_path: Path) -> dict[str, Any]:
    """只把中文 / 英文官方 SHA256 写入站点数据；不调用任何签名直链接口。"""
    keep = ("chinese simplified", "english")
    payload = {
        "source": "microsoft-official-pages",
        "fetched_at": int(time.time()),
        "sources": hashes["_sources"],
        "win11": {
            "x64": {k: hashes["win11"]["x64"].get(k) for k in keep},
            "arm64": {k: hashes["win11"]["arm64"].get(k) for k in keep},
            "china": hashes["win11"]["china"],
        },
        "win10": {
            "x64": {k: hashes["win10"]["x64"].get(k) for k in keep},
            "x86": {k: hashes["win10"]["x86"].get(k) for k in keep},
        },
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return payload


# ---------------------------------------------------------------------------
# 微软 software-download API
# ---------------------------------------------------------------------------


class ApiRejectedError(RuntimeError):
    pass


class SentinelBlockedError(RuntimeError):
    """微软 Sentinel 风控拒绝：必须立即停止，绝不自动重试。"""


HARD_MAX_SIGNED_CALLS = 2
MAX_COOLDOWN_HOURS = 24.0
COOLDOWN_RESET_AFTER_SECONDS = 7 * 24 * 3600  # 距上次触发超过 7 天，视为新的偶发事件


def _contains_sentinel(errors: Any) -> bool:
    text = json.dumps(errors, ensure_ascii=False).lower()
    return "sentinel" in text or '"type": 8' in text or '"type": 9' in text


def load_state(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:  # noqa: BLE001
        return {}


def save_state(path: Path, state: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def format_ts_cn(ts: int | float | None) -> str:
    if not ts:
        return "无"
    tz_cn = timezone(timedelta(hours=8))
    return datetime.fromtimestamp(int(ts), tz_cn).strftime("%Y-%m-%d %H:%M:%S（北京时间）")


def mark_sentinel_blocked(state_path: Path, args: argparse.Namespace, exc: Exception) -> dict[str, Any]:
    now = int(time.time())
    state = load_state(state_path)
    last_ts = int(state.get("last_sentinel_at") or 0)
    previous_failures = int(state.get("consecutive_sentinel_failures") or 0)
    # 很久没有再触发过，视为一次新的偶发事件，不继承旧计数
    if last_ts and now - last_ts > COOLDOWN_RESET_AFTER_SECONDS:
        previous_failures = 0
    failures = previous_failures + 1
    base_hours = min(float(args.cooldown_hours), MAX_COOLDOWN_HOURS)
    # 指数退避：6h → 12h → 24h（封顶，与签名直链 24h 有效期对齐），附 ±5% 随机抖动避免固定时刻探测
    scheduled_hours = min(base_hours * (2 ** (failures - 1)), MAX_COOLDOWN_HOURS)
    actual_hours = min(scheduled_hours * random.uniform(0.95, 1.05), MAX_COOLDOWN_HOURS)
    cooldown_seconds = int(actual_hours * 3600)
    state.update(
        {
            "blocked_until": now + cooldown_seconds,
            "blocked_until_cn": format_ts_cn(now + cooldown_seconds),
            "last_sentinel_at": now,
            "last_sentinel_at_cn": format_ts_cn(now),
            "last_sentinel_message": str(exc)[:600],
            "cooldown_hours": round(actual_hours, 2),
            "consecutive_sentinel_failures": failures,
            "note": "微软 Sentinel IP 临时限制；冷却期内不要再次调用 Windows 10/11 直链接口，连续触发会自动延长冷却。",
        }
    )
    save_state(state_path, state)
    return state


def _api_session(page_url: str, edition_id: str) -> tuple[requests.Session, str, list[dict[str, Any]]]:
    """按 Fido 的流程建立一个 session 并取回该 edition 的 SKU 列表。"""
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"})
    sid = str(uuid.uuid4())
    try:
        s.get(
            "https://vlscppe.microsoft.com/tags",
            params={"org_id": ORG_ID, "session_id": sid},
            timeout=25,
            allow_redirects=False,
        )
        mdt_resp = s.get(
            "https://ov-df.microsoft.com/mdt.js",
            params={"instanceId": INSTANCE_ID, "PageId": "si", "session_id": sid},
            timeout=25,
        )
        mdt_resp.raise_for_status()
        mdt = mdt_resp.text
        w = re.search(r"[?&]w=([A-F0-9]+)", mdt)
        rticks = re.search(r'rticks\s*=\s*["\']?\+?(\d+)', mdt)
        if not w or not rticks:
            raise ApiRejectedError("ov-df 未返回 w / rticks")
        s.get(
            "https://ov-df.microsoft.com/",
            params={
                "session_id": sid,
                "CustomerId": INSTANCE_ID,
                "PageId": "si",
                "w": w.group(1),
                "mdt": str(int(time.time() * 1000)),
                "rticks": rticks.group(1),
            },
            timeout=25,
        )
        resp = s.get(
            API_BASE + "getskuinformationbyproductedition",
            params={
                "profile": PROFILE_ID,
                "productEditionId": edition_id,
                "SKU": "undefined",
                "friendlyFileName": "undefined",
                "Locale": "en-US",
                "sessionID": sid,
            },
            headers={"Referer": page_url},
            timeout=25,
        )
        resp.raise_for_status()
        data = resp.json()
    except (ApiRejectedError, SentinelBlockedError):
        raise
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"建立 API session 失败：{exc}") from exc

    errors = (data.get("ValidationContainer") or {}).get("Errors") or data.get("Errors") or []
    if errors:
        if _contains_sentinel(errors):
            raise SentinelBlockedError(f"SKU 列表被 Sentinel 拒绝：{errors}")
        raise ApiRejectedError(f"SKU 列表被拒绝：{errors}")
    skus = data.get("Skus") or []
    if not skus:
        raise ApiRejectedError("SKU 列表为空")
    return s, sid, skus


def _get_downloads(session: requests.Session, sid: str, sku_id: str, page_url: str) -> dict[str, Any]:
    resp = session.get(
        API_BASE + "GetProductDownloadLinksBySku",
        params={
            "profile": PROFILE_ID,
            "productEditionId": "undefined",
            "SKU": sku_id,
            "friendlyFileName": "undefined",
            "Locale": "en-US",
            "sessionID": sid,
        },
        headers={"Referer": page_url},
        timeout=25,
    )
    resp.raise_for_status()
    data = resp.json()
    errors = data.get("Errors") or (data.get("ValidationContainer") or {}).get("Errors") or []
    if errors:
        if _contains_sentinel(errors):
            raise SentinelBlockedError(f"下载链接被 Sentinel 拒绝：{errors}")
        err = errors[0] if isinstance(errors, list) else errors
        raise ApiRejectedError(f"下载链接被拒绝：{err}")
    if not data.get("ProductDownloadOptions"):
        raise ApiRejectedError("接口未返回 ProductDownloadOptions")
    return data


def parse_expiry(value: str | None) -> int | None:
    if not value:
        return None
    m = re.match(r"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?", value)
    if not m:
        return None
    frac = (m.group(2) or "")[:6].ljust(6, "0")
    dt = datetime.strptime(m.group(1), "%Y-%m-%dT%H:%M:%S").replace(
        microsecond=int(frac), tzinfo=timezone.utc
    )
    return int(dt.timestamp())


def filename_from_url(url: str) -> str:
    return unquote(urlparse(url).path.rsplit("/", 1)[-1])


def arch_from_option(filename: str, fallback: str) -> str:
    f = filename.lower()
    if "arm64" in f or "aarch64" in f:
        return "arm64"
    if "_x64" in f or "-x64" in f or re.search(r"(?:^|[_-])x64(?:[._-]|$)", f):
        return "x64"
    if "_x32" in f or "x32v" in f or "_x86" in f or re.search(r"(?:^|[_-])x86(?:[._-]|$)", f):
        return "x86"
    return fallback


def fetch_size_bytes(url: str) -> int | None:
    """对微软 CDN 签名直链发一次轻量 HEAD 取文件大小，不下载正文。失败则返回 None。"""
    try:
        resp = requests.head(
            url,
            headers={"User-Agent": UA},
            allow_redirects=True,
            timeout=20,
        )
        size = resp.headers.get("Content-Length") or resp.headers.get("content-length")
        if resp.status_code < 400 and size and str(size).isdigit() and int(size) > 0:
            return int(size)
    except Exception:  # noqa: BLE001
        pass
    return None


def build_win11_release(build: str) -> str:
    major = build.split(".")[0]
    return {
        "22000": "21H2",
        "22621": "22H2",
        "22631": "23H2",
        "26100": "24H2",
        "26200": "25H2",
        "26300": "26H2",
    }.get(major, "26H2")


def build_win10_release(build: str) -> str:
    return "22H2" if build.startswith("19045") else build


def format_sku_build(sku: dict[str, Any]) -> str:
    name = sku.get("LocalizedProductDisplayName") or sku.get("ProductDisplayName") or ""
    m = re.search(r"Build\s+([0-9]+(?:\.[0-9]+)*)", name)
    if m:
        return m.group(1)
    m = re.search(r"(\d{5}\.\d{4,})", name)
    return m.group(1) if m else ""


def slug_version(version: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", version.lower())


# ---------------------------------------------------------------------------
# Windows 10 / 11 抓取
# ---------------------------------------------------------------------------


def fetch_windows_edition(
    args: argparse.Namespace,
    hashes: dict[str, Any],
    budget: dict[str, Any],
    *,
    product: str,
    product_label: str,
    edition_id: str,
    page_url: str,
    arch_hint: str,
    kind: str,
    version_hint: str | None = None,
    language_filter: list[str] | None = None,
    limit: int | None = None,
) -> tuple[list[dict[str, Any]], int]:
    print(f"[fetch] {product_label} edition={edition_id} kind={kind} arch={arch_hint} ...")
    # 先拿一次 SKU 列表，确定该 edition 的语言集合（同一个 session 可直接复用给第一个目标）
    session, sid, base_skus = _api_session(page_url, edition_id)
    session_unused = True
    print(f"  edition {edition_id} 返回 {len(base_skus)} 个 SKU")

    wanted_skus: list[tuple[dict[str, Any], tuple[str, str, str]]] = []
    failed = 0
    for sku in base_skus:
        localized = sku.get("LocalizedLanguage") or sku.get("Language") or ""
        meta = language_meta(localized)
        if not meta:
            print(f"  [skip] 未知语言：{localized!r} ({sku.get('LocalizedProductDisplayName')})")
            failed += 1
            continue
        if not language_matches(language_filter, meta[0]):
            continue
        wanted_skus.append((sku, meta))
    if limit:
        wanted_skus = wanted_skus[:limit]

    items: list[dict[str, Any]] = []
    now = int(time.time())
    total = len(wanted_skus)
    for idx, (sku, meta) in enumerate(wanted_skus, 1):
        if budget["used"] >= budget["limit"]:
            print(
                f"    [budget] 本次签名直链上限为 {budget['limit']} 条，已用完，停止申请剩余目标"
                "（不会自动继续，避免触发 Sentinel）"
            )
            break

        sku_id = str(sku.get("Id"))
        lang_code, lang_zh, lang_en = meta
        print(f"  [{idx}/{total}] {sku_id} {lang_code} {lang_en} ...", flush=True)

        if not session_unused:
            # 每个 session 只用于一次直链申请；后续目标必须重新建立 session
            session, sid, current_skus = _api_session(page_url, edition_id)
            if not any(str(x.get("Id")) == sku_id for x in current_skus):
                raise ApiRejectedError(f"SKU {sku_id} 不在 edition {edition_id} 列表中")
            session_unused = True

        # 只等待一次并请求一次：遇到 Sentinel 立即由上层熔断，绝不重试
        time.sleep(random.uniform(args.delay_min, args.delay_max))
        budget["used"] += 1
        data = _get_downloads(session, sid, sku_id, page_url)
        session_unused = False
        budget["last_success_at"] = int(time.time())

        build = format_sku_build(sku)
        expires_at = parse_expiry(data.get("DownloadExpirationDatetime"))
        for opt in data.get("ProductDownloadOptions") or []:
            url = opt.get("Uri") or ""
            if not url:
                continue
            filename = filename_from_url(url)
            arch = arch_from_option(filename, arch_hint if arch_hint != "both" else "x64")
            size_bytes = fetch_size_bytes(url)

            if product == "windows-11":
                version = version_hint or build_win11_release(build)
                if kind == "global":
                    digest = hashes["win11"][arch].get(canon_language(lang_en))
                    hash_source = hashes["_sources"][f"win11_{arch}"]
                    edition_name = "多版本 ISO（消费者版）"
                    edition_code = "Multi-Edition"
                    item_id = f"win11-{slug_version(version)}-{arch}-{lang_code.lower()}"
                elif kind in ("china-home", "china-pro"):
                    key = "home" if kind == "china-home" else "pro"
                    digest = hashes["win11"]["china"][arch].get(key)
                    hash_source = hashes["_sources"][f"win11_china_{arch}"]
                    edition_name = "家庭版（仅限中国）" if key == "home" else "专业中文版（仅限中国）"
                    edition_code = "Home China" if key == "home" else "Pro China"
                    item_id = f"win11-{slug_version(version)}-{arch}-{lang_code.lower()}-{key}-china"
                else:
                    raise ValueError(kind)
                channel = "GAC"
            else:  # windows-10
                version = version_hint or build_win10_release(build or "19045")
                if kind == "global":
                    digest = hashes["win10"][arch].get(canon_language(lang_en))
                    hash_source = hashes["_sources"]["win10"]
                    edition_name = "多版本 ISO（消费者版）"
                    edition_code = "Multi-Edition"
                    item_id = f"win10-{slug_version(version)}-{arch}-{lang_code.lower()}"
                elif kind == "china-home":
                    digest = None  # 官方 windows10ISO 哈希表没有中国家庭版
                    hash_source = None
                    edition_name = "家庭版（仅限中国）"
                    edition_code = "Home China"
                    item_id = f"win10-{slug_version(version)}-{arch}-{lang_code.lower()}-home-china"
                else:
                    raise ValueError(kind)
                channel = "GAC"

            if not digest:
                print(f"    [warn] 未匹配到官方 SHA256：{product} {arch} {lang_en} ({filename})")

            items.append(
                {
                    "id": item_id,
                    "product": product,
                    "version": version,
                    "build": build or None,
                    "channel": channel,
                    "edition": edition_name,
                    "edition_code": edition_code,
                    "language": lang_code,
                    "language_name": lang_zh,
                    "language_name_en": lang_en,
                    "arch": arch,
                    "filename": filename,
                    "size_bytes": size_bytes,
                    "url": url,
                    "sha256": digest.lower() if digest else None,
                    "sha256_source": hash_source if digest else None,
                    "signature": "24h-signed",
                    "expires_at": expires_at,
                    "fetched_at": now,
                    "fallback_url": page_url,
                }
            )
            print(f"    -> {arch} {filename} size={size_bytes} sha256={'ok' if digest else 'MISSING'} expires={data.get('DownloadExpirationDatetime')}")
    return items, failed


# ---------------------------------------------------------------------------
# Windows Server 评估中心
# ---------------------------------------------------------------------------


# 微软评估中心页面不公布 Server 评估版 ISO 的 SHA-256；以下校验码由站长按
# 「文件名 + 字节大小」逐条与第三方文件索引（rg-adguard）核对后手动登记，
# 不来自 Microsoft 官方发布，刷新时只对匹配到的同名文件生效。
SERVER_KNOWN_HASHES: dict[str, dict[str, str]] = {
    "26100.32230.260111-0550.lt_release_svc_refresh_server_eval_x64fre_zh-cn.iso": {
        "sha256": "855176cfb446a3561dc36e81110774e57fd2bb0fa6ccd8a14978662f9f47fd03",
        "source": "rg-adguard 文件索引（文件名与大小核对一致，非微软官方公布）",
    },
    "26100.32230.260111-0550.lt_release_svc_refresh_server_eval_x64fre_en-us.iso": {
        "sha256": "7b052573ba7894c9924e3e87ba732ccd354d18cb75a883efa9b900ea125bfd51",
        "source": "rg-adguard 文件索引（文件名与大小核对一致，非微软官方公布）",
    },
    "20348.1787.230607-0640.fe_release_svc_refresh_server_eval_x64fre_zh-cn.iso": {
        "sha256": "ced78fe5817f8ac3fcb2b741499ad26c66dba203a66499aec3953ebf93947cf6",
        "source": "rg-adguard 文件索引（文件名与大小核对一致，非微软官方公布）",
    },
    "server_eval_x64fre_en-us.iso": {
        "sha256": "3e4fa6d8507b554856fc9ca6079cc402df11a8b79344871669f0251535255325",
        "source": "rg-adguard 文件索引（文件名与大小核对一致，非微软官方公布）",
    },
    "17763.3650.221105-1748.rs5_release_svc_refresh_server_eval_x64fre_zh-cn.iso": {
        "sha256": "007a95d8c621b76f9f1717cf5e5f3292514042e5dff246395e2719d79d6c4e4e",
        "source": "rg-adguard 文件索引（文件名与大小核对一致，非微软官方公布）",
    },
    "17763.3650.221105-1748.rs5_release_svc_refresh_server_eval_x64fre_en-us.iso": {
        "sha256": "6dae072e7f78f4ccab74a45341de0d6e2d45c39be25f1f5920a2ab4f51d7bcbb",
        "source": "rg-adguard 文件索引（文件名与大小核对一致，非微软官方公布）",
    },
    "14393.0.161119-1705.rs1_refresh_server_eval_x64fre_zh-cn.iso": {
        "sha256": "ab9daf316de7c1ff7eaf633cd587a6edfae1259303ce8f7510b43ab330799261",
        "source": "rg-adguard 文件索引（文件名与大小核对一致，非微软官方公布）",
    },
    "windows_server_2016_datacenter_eval_en-us_14393_refresh.iso": {
        "sha256": "1ce702a578a3cb1ac3d14873980838590f06d5b7101c5daaccbac9d73f1fb50f",
        "source": "rg-adguard 文件索引（同 build、同大小核对一致，非微软官方公布）",
    },
    "14393.0.161119-1705.rs1_refresh_server_eval_x64fre_en-us.iso": {
        "sha256": "1ce702a578a3cb1ac3d14873980838590f06d5b7101c5daaccbac9d73f1fb50f",
        "source": "rg-adguard 文件索引（同 build、同大小核对一致，非微软官方公布）",
    },
}

SERVER_VERSIONS = [
    ("2025", "26100", "LTSC", "https://www.microsoft.com/en-us/evalcenter/download-windows-server-2025"),
    ("2022", "20348", "LTSC", "https://www.microsoft.com/en-us/evalcenter/download-windows-server-2022"),
    ("2019", "17763", "LTSC", "https://www.microsoft.com/en-us/evalcenter/download-windows-server-2019"),
    ("2016", "14393", "LTSC", "https://www.microsoft.com/en-us/evalcenter/download-windows-server-2016"),
]


def fetch_server_iso(args: argparse.Namespace, language_filter: list[str] | None = None, limit: int | None = None) -> tuple[list[dict[str, Any]], int]:
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"})
    items: list[dict[str, Any]] = []
    failed = 0
    now = int(time.time())

    for version, default_build, channel, page_url in SERVER_VERSIONS:
        print(f"[fetch] Windows Server {version} eval ...")
        html_text = fetch_text(s, page_url)
        anchors = re.findall(r"<a\b[^>]*>", html_text, flags=re.I)
        links: list[tuple[str, str]] = []
        seen_hrefs: set[str] = set()
        for tag in anchors:
            href_m = re.search(r'href="([^"]+)"', tag, re.I)
            aria_m = re.search(r'aria-label="([^"]*)"', tag, re.I)
            if not href_m or not aria_m:
                continue
            href = html_lib.unescape(href_m.group(1))
            aria = html_lib.unescape(aria_m.group(1))
            if "fwlink" not in href or " ISO " not in f" {aria} ":
                continue
            # 只保留 ISO 64-bit 链接，过滤 VHD 等
            if "64-bit" not in aria:
                continue
            # 2022/2019/2016 的不同语言共用同一个 LinkID，只靠 clcid/culture 区分，因此用完整 href 去重
            if href in seen_hrefs:
                continue
            seen_hrefs.add(href)
            links.append((href, aria))

        count = 0
        for href, aria in links:
            try:
                resp = s.head(href, allow_redirects=True, timeout=30)
                if resp.status_code >= 400:
                    resp = s.get(href, stream=True, allow_redirects=True, timeout=30)
                final_url = resp.url
                filename = filename_from_url(final_url)
                lang_m = re.search(r"[-_]([a-z]{2}-[a-z]{2})\.iso$", filename, re.I)
                if not lang_m:
                    lang_m = re.search(r"\(([a-z]{2}-[A-Z]{2})\)\s*$", aria)
                locale_key = lang_m.group(1).lower() if lang_m else ""
                if locale_key not in SERVER_LANGS:
                    print(f"  [skip] 无法识别语言：{aria} -> {final_url}")
                    continue
                lang_code, lang_zh, lang_en = SERVER_LANGS[locale_key]
                if not language_matches(language_filter, lang_code):
                    continue
                if limit and count >= limit:
                    break
                size = resp.headers.get("Content-Length") or resp.headers.get("content-length")
                last_modified = resp.headers.get("Last-Modified") or resp.headers.get("last-modified")
                build_m = re.search(r"(?<!\d)(\d{5}\.\d{4,6})(?!\d)", filename)
                build = build_m.group(1) if build_m else default_build
                item_id = f"winserver-{version}-x64-{lang_code.lower()}"
                known_hash = SERVER_KNOWN_HASHES.get(filename.lower())
                items.append(
                    {
                        "id": item_id,
                        "product": "windows-server",
                        "version": version,
                        "build": build,
                        "channel": channel,
                        "edition": "评估版 ISO（Standard / Datacenter）",
                        "edition_code": "Evaluation",
                        "language": lang_code,
                        "language_name": lang_zh,
                        "language_name_en": lang_en,
                        "arch": "x64",
                        "filename": filename,
                        "size_bytes": int(size) if size and str(size).isdigit() else None,
                        "url": final_url,
                        "sha256": known_hash["sha256"] if known_hash else None,
                        "sha256_source": known_hash["source"] if known_hash else None,
                        "signature": "static",
                        "expires_at": None,
                        "fetched_at": now,
                        "fallback_url": page_url,
                        "last_modified": last_modified,
                    }
                )
                count += 1
                print(f"  [{count}] {lang_code} {filename} size={size} sha256={'known' if known_hash else 'missing'}")
            except Exception as exc:  # noqa: BLE001
                failed += 1
                print(f"  [FAIL] {aria}: {exc}")
        print(f"  Server {version}: {count} 个语言 ISO")
    return items, failed


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------


def load_existing(path: Path) -> dict[str, dict[str, Any]]:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        items = data.get("items") if isinstance(data, dict) else None
        if isinstance(items, list):
            return {x["id"]: x for x in items if isinstance(x, dict) and x.get("id")}
    except Exception:  # noqa: BLE001
        pass
    return {}


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--output", default=str(DEFAULT_OUTPUT), help="输出 JSON 路径")
    p.add_argument("--only", default="server", help="server / windows11 / windows10 / all（可逗号分隔）；默认 server")
    p.add_argument("--allow-signed-links", action="store_true", help="显式允许调用 Windows 10/11 签名直链接口（高风险，默认禁用）")
    p.add_argument("--langs", default="", help="语言代码，默认 zh-CN,en-US；Server 可用 all 抓 8 种；签名直链只允许 zh-CN,en-US")
    p.add_argument("--editions", default="", help="只抓指定 edition 组，如 3813、3816、2618；签名直链模式必填")
    p.add_argument("--limit", type=int, default=0, help="每个 edition 只取前 N 个 SKU（调试用，0=全部）")
    p.add_argument("--max-signed-calls", type=int, default=1, help=f"本次最多申请几条签名直链（默认 1，硬上限 {HARD_MAX_SIGNED_CALLS}）")
    p.add_argument("--delay-min", type=float, default=8.0, help="请求直链前的最小等待秒数（默认 8 秒）")
    p.add_argument("--delay-max", type=float, default=15.0, help="请求直链前的最大等待秒数（默认 15 秒）")
    p.add_argument(
        "--cooldown-hours",
        type=float,
        default=6.0,
        help="首次触发 Sentinel 后的本地基础冷却小时数（默认 6；连续触发按 2 倍递增，封顶 24 小时）",
    )
    p.add_argument("--state-file", default="", help="冷却状态文件路径，默认 <output>.state.json")
    p.add_argument("--hashes-only", action="store_true", help="只抓取 Win10/11 官方下载页 SHA256（不调用签名接口、不检查冷却）")
    p.add_argument("--hashes-output", default=str(DEFAULT_HASHES_OUTPUT), help="SHA256 输出 JSON 路径")
    p.add_argument("--dry-run", action="store_true", help="不写输出文件")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    if args.hashes_only:
        try:
            hashes = load_official_hashes()
            if args.dry_run:
                print("--dry-run：不写入 SHA256 文件")
                return 0
            payload = write_official_hashes(hashes, Path(args.hashes_output))
            print(
                f"已写入 {args.hashes_output}：Win11 x64 {len(payload['win11']['x64'])} 种语言、"
                f"Win11 arm64 {len(payload['win11']['arm64'])} 种、"
                f"Win10 x64 {len(payload['win10']['x64'])} 种、Win10 x86 {len(payload['win10']['x86'])} 种"
            )
            return 0
        except Exception as exc:  # noqa: BLE001
            print(f"[FAIL] 官方 SHA256 抓取失败：{exc}")
            return 1
    only = {x.strip().lower() for x in args.only.split(",") if x.strip()}
    if "all" in only:
        only = {"windows11", "windows10", "server"}
    valid_only = {"windows11", "windows10", "server"}
    unknown_only = only - valid_only
    if unknown_only or not only:
        print(f"无效的 --only：{sorted(unknown_only)}；可选：server / windows11 / windows10 / all")
        return 2

    raw_langs = args.langs.strip()
    if raw_langs.lower() == "all":
        lang_filter = None
    else:
        lang_filter = [x.strip() for x in raw_langs.split(",") if x.strip()] or ["zh-CN", "en-US"]
    edition_filter = {x.strip() for x in args.editions.split(",") if x.strip()} or None
    limit = args.limit or None
    out_path = Path(args.output)
    state_path = Path(args.state_file) if args.state_file else out_path.with_suffix(".state.json")

    if args.max_signed_calls < 1 or args.max_signed_calls > HARD_MAX_SIGNED_CALLS:
        print(f"安全模式：--max-signed-calls 只允许 1~{HARD_MAX_SIGNED_CALLS}，拒绝批量抓取。")
        return 2
    if args.delay_min < 0 or args.delay_max < args.delay_min:
        print("参数错误：请保证 0 <= --delay-min <= --delay-max。")
        return 2
    if args.cooldown_hours <= 0:
        print("参数错误：--cooldown-hours 必须大于 0。")
        return 2

    signed_requested = bool(only & {"windows11", "windows10"})
    if signed_requested:
        if not args.allow_signed_links:
            print(
                "安全模式拒绝执行：Windows 10/11 签名直链默认禁用，绝不在单个 IP 上批量申请。\n"
                "  如确实只需要 1 条直链，请显式指定 edition、语言和 --allow-signed-links，例如：\n"
                "  python scripts/fetch_windows_official.py --only windows11 --editions 3813 --langs zh-CN --allow-signed-links"
            )
            return 2
        if not edition_filter:
            print(
                "安全模式要求：使用 --allow-signed-links 时必须明确指定 --editions，"
                "例如 --editions 3813，避免误抓多个版本再次触发 Sentinel。"
            )
            return 2
        if lang_filter is None or not {x.lower() for x in lang_filter} <= {"zh-cn", "en-us"}:
            print("安全模式要求：Windows 10/11 签名直链只允许 zh-CN / en-US，且不支持 --langs all。")
            return 2

    existing = load_existing(out_path)
    new_items: list[dict[str, Any]] = []
    failed_total = 0
    now = int(time.time())

    state = load_state(state_path)
    blocked_until = int(state.get("blocked_until") or 0)
    signed_status = "not_requested"
    budget: dict[str, Any] = {"used": 0, "limit": args.max_signed_calls, "last_success_at": None}

    if signed_requested and blocked_until > now:
        signed_status = "cooldown"
        print(
            "安全模式：本地冷却状态尚未解除，已直接跳过 Windows 10/11 直链接口（未发起任何请求）。\n"
            f"  上次触发时间：{state.get('last_sentinel_at_cn') or format_ts_cn(state.get('last_sentinel_at'))}\n"
            f"  冷却解除时间：{format_ts_cn(blocked_until)}\n"
            f"  状态文件：{state_path}"
        )

    if signed_requested and signed_status != "cooldown":
        signed_status = "ok"
        try:
            hashes = load_cached_hashes(Path(args.hashes_output)) or load_official_hashes()
            if "windows11" in only:
                specs = [
                    # edition_id, arch, kind
                    ("3813", "x64", "global"),
                    ("3816", "arm64", "global"),
                    ("3814", "x64", "china-home"),
                    ("3815", "x64", "china-pro"),
                    ("3810", "arm64", "china-home"),
                    ("3812", "arm64", "china-pro"),
                ]
                page_map = {"x64": WIN11_PAGE_X64, "arm64": WIN11_PAGE_ARM64}
                for edition_id, arch, kind in specs:
                    if edition_filter and edition_id not in edition_filter:
                        continue
                    if budget["used"] >= budget["limit"]:
                        print(
                            f"    [budget] 本次签名直链上限为 {budget['limit']} 条，已用完，停止申请剩余目标"
                            "（不会自动继续，避免触发 Sentinel）"
                        )
                        break
                    page = page_map[arch]
                    # 中国特供版仅中文语言，跳过其他语言筛选时直接忽略
                    if kind != "global" and lang_filter and not language_matches(lang_filter, "zh-CN"):
                        continue
                    got, failed = fetch_windows_edition(
                        args,
                        hashes,
                        budget,
                        product="windows-11",
                        product_label="Windows 11",
                        edition_id=edition_id,
                        page_url=page,
                        arch_hint=arch,
                        kind=kind,
                        version_hint="26H2",
                        language_filter=lang_filter,
                        limit=limit,
                    )
                    new_items += got
                    failed_total += failed

            if "windows10" in only:
                for edition_id, kind in (("2618", "global"), ("2378", "china-home")):
                    if edition_filter and edition_id not in edition_filter:
                        continue
                    if budget["used"] >= budget["limit"]:
                        print(
                            f"    [budget] 本次签名直链上限为 {budget['limit']} 条，已用完，停止申请剩余目标"
                            "（不会自动继续，避免触发 Sentinel）"
                        )
                        break
                    if kind != "global" and lang_filter and not language_matches(lang_filter, "zh-CN"):
                        continue
                    got, failed = fetch_windows_edition(
                        args,
                        hashes,
                        budget,
                        product="windows-10",
                        product_label="Windows 10",
                        edition_id=edition_id,
                        page_url=WIN10_PAGE,
                        arch_hint="both",
                        kind=kind,
                        version_hint="22H2",
                        language_filter=lang_filter,
                        limit=limit,
                    )
                    new_items += got
                    failed_total += failed
        except SentinelBlockedError as exc:
            failed_total += 1
            signed_status = "blocked"
            state = mark_sentinel_blocked(state_path, args, exc)
            blocked_until = int(state.get("blocked_until") or 0)
            failures = int(state.get("consecutive_sentinel_failures") or 1)
            print(
                "\n[已熔断] 收到微软 Sentinel 拒绝，脚本已立即停止所有 Windows 直链请求，未重试。\n"
                f"  拒绝信息：{exc}\n"
                f"  连续触发次数：{failures}，本次本地冷却 {state.get('cooldown_hours')} 小时，至：{format_ts_cn(blocked_until)}\n"
                f"  状态文件：{state_path}\n"
                "  注意：冷却期内不要再次运行直链抓取，也不要反复换参数尝试；冷却结束后只尝试一次，"
                "若仍被拒绝会按 12h → 24h 自动延长，封顶 24h。"
            )
        except Exception as exc:  # noqa: BLE001
            failed_total += 1
            signed_status = "error"
            print(f"[FAIL] Windows 10/11 直链抓取失败并已停止（不自动重试）：{exc}")

    full_server_refresh = False
    if "server" in only:
        try:
            got, failed = fetch_server_iso(args, language_filter=lang_filter, limit=limit)
            new_items += got
            failed_total += failed
            # 只有完整成功（未限制语言/数量、无失败项）才用新结果替换旧 Server 数据，
            # 这样微软下架的旧版本会自动移除；抓取失败时保留旧数据兜底，不会清空。
            wanted_lower = {x.lower() for x in (lang_filter or ["zh-cn", "en-us"])}
            covers_zh_en = any(x.startswith("zh") for x in wanted_lower) and any(x.startswith("en") for x in wanted_lower)
            if failed == 0 and got and not limit and (language_filter is None or covers_zh_en):
                full_server_refresh = True
        except Exception as exc:  # noqa: BLE001
            failed_total += 1
            print(f"[FAIL] Windows Server: {exc}")

    now = int(time.time())
    if signed_status == "ok" and budget["used"] > 0 and not args.dry_run:
        state = load_state(state_path)
        state.update(
            {
                "last_success_at": budget.get("last_success_at") or now,
                "last_success_at_cn": format_ts_cn(budget.get("last_success_at") or now),
                "last_signed_calls": budget["used"],
                "consecutive_sentinel_failures": 0,
            }
        )
        # 冷却已过期才允许走到这里，顺手清理过期标记
        if int(state.get("blocked_until") or 0) <= now:
            state.pop("blocked_until", None)
            state.pop("blocked_until_cn", None)
            state.pop("cooldown_hours", None)
        save_state(state_path, state)
        blocked_until = 0

    merged: dict[str, dict[str, Any]] = dict(existing)
    if full_server_refresh:
        # 自动抓取的 Server 旧条目以本轮结果为准；手动数据在 catalog / 其他文件，不受影响
        merged = {key: value for key, value in merged.items() if value.get("product") != "windows-server"}
    for item in new_items:
        merged[item["id"]] = item

    # 旧签名直链如果已经过期且这次没有刷新到，就不保留
    old_ids = {x["id"] for x in new_items}
    items_out = []
    for item_id, item in merged.items():
        if item_id in old_ids:
            items_out.append(item)
            continue
        exp = item.get("expires_at")
        if exp is not None and int(exp) <= now + 300:
            continue
        items_out.append(item)

    items_out.sort(key=lambda x: (x.get("product", ""), x.get("version", ""), x.get("language", ""), x.get("arch", ""), x.get("edition_code", "")))

    tz_cn = timezone(timedelta(hours=8))
    by_product: dict[str, int] = {}
    for item in items_out:
        by_product[item["product"]] = by_product.get(item["product"], 0) + 1
    active_block = blocked_until if blocked_until > now else 0
    payload = {
        "source": "microsoft-official",
        "updated_at": now,
        "updated_time_cn": datetime.now(tz_cn).strftime("%Y-%m-%d %H:%M:%S"),
        "counts": {
            "total": len(items_out),
            "by_product": by_product,
            "fetched_this_run": len(new_items),
            "failed_this_run": failed_total,
        },
        "signed_links": {
            "requested": signed_requested,
            "enabled": bool(args.allow_signed_links),
            "status": signed_status,
            "calls_this_run": budget["used"],
            "max_calls": args.max_signed_calls if signed_requested else 0,
            "blocked_until": active_block or None,
            "blocked_until_cn": format_ts_cn(active_block) if active_block else None,
            "policy": "single-ip bulk fetching is unsafe; SentinelReject stops immediately; local cooldown escalates 6h -> 12h -> 24h cap with jitter; signed links expire in ~24h, use official page + SHA256 as persistent entry",
        },
        "items": items_out,
    }

    print("\n=== 摘要 ===")
    if signed_requested:
        print(
            f"Windows 10/11 签名直链：状态={signed_status}，本次调用 {budget['used']} 次"
            f"（上限 {budget['limit']}）"
        )
        if active_block:
            print(f"  本地冷却至：{format_ts_cn(active_block)}（状态文件：{state_path}）")
    else:
        print("Windows 10/11 签名直链：未请求（安全模式）")
    print(f"本次抓取：{len(new_items)} 条，失败/跳过：{failed_total} 条；合并后共 {len(items_out)} 条；按产品：{by_product}")
    for product in sorted({x["product"] for x in new_items}):
        sample = [x for x in new_items if x["product"] == product]
        print(f"  {product}: {len(sample)} 条，语言 {len({x['language'] for x in sample})} 种，架构 {sorted({x['arch'] for x in sample})}")
    missing_sha = [x for x in new_items if not x.get("sha256")]
    if missing_sha:
        print(f"  无官方 SHA256：{len(missing_sha)} 条（示例：{missing_sha[0]['filename']}）")

    if args.dry_run:
        print("--dry-run：不写入文件")
    else:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"已写入 {out_path}")
    if signed_requested and signed_status in ("cooldown", "blocked", "error"):
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())