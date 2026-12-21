import os, re
from pathlib import Path

R = Path(__file__).resolve().parent.parent
T = R / "scripts" / "update_linux_auto.py"
s = T.read_text(encoding="utf-8")


def rep(old, new, cnt=-1):
    global s
    assert old in s, f"anchor missing: {old[:70]!r}"
    s = s.replace(old, new, cnt)


rep("import json\nimport re\n", "import json\nimport os\nimport re\n")

rep(
    "def http_get(url: str) -> str | None:",
    '''def _get_retry(url: str, attempts: int = 3):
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


def http_get(url: str) -> str | None:''',
)

rep(
    'resp = requests.get(url, headers={"User-Agent": UA}, timeout=TIMEOUT, allow_redirects=True, stream=True)\n        code = resp.status_code',
    "resp = _get_retry(url)\n        code = resp.status_code",
)

n_soft = len(re.findall(r"return None, \[\], 1\n", s)) + s.count("present_versions, planned, err = None, [], 1")
assert n_soft >= 11, n_soft
s = s.replace("return None, [], 1\n", "return None, [], 2\n")
s = s.replace("present_versions, planned, err = None, [], 1", "present_versions, planned, err = None, [], 2")

rep("    changed = False\n    errors = 0\n", "    changed = False\n    errors = 0\n    soft = 0\n    checked = 0\n")
rep(
    "        errors += err\n",
    "        checked += 1\n        if err == 2:\n            soft += 1\n        elif err:\n            errors += 1\n",
)
rep(
    "    return 0 if errors == 0 else 1\n",
    '''    if errors:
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
''',
)

T.write_text(s, encoding="utf-8")
print(f"[patch] ok update_linux_auto.py（软失败 {n_soft} 处）")

if os.environ.get("IN_CI"):
    for p in (Path(__file__), R / ".github" / "workflows" / "fix-linux-refresh.yml"):
        if p.exists():
            p.unlink()
            print(f"[patch] removed {p.relative_to(R)}")
