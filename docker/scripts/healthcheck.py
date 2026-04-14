from __future__ import annotations

import sys
import time
from urllib.request import Request, urlopen

TARGETS = [
    ("AI", "http://127.0.0.1:9000/health"),
    ("BE", "http://127.0.0.1:8000/health"),
]


def check(url: str, timeout: float = 5.0) -> tuple[bool, str]:
    try:
        req = Request(url, headers={"User-Agent": "local-healthcheck"})
        with urlopen(req, timeout=timeout) as resp:
            code = getattr(resp, "status", None) or resp.getcode()
            body = resp.read(400).decode("utf-8", errors="ignore")
            return 200 <= code < 300, f"HTTP {code}: {body[:200]}"
    except Exception as e:
        return False, repr(e)


def main() -> int:
    failures = []
    for name, url in TARGETS:
        ok, msg = check(url)
        print(f"[{name}] {url} -> {'OK' if ok else 'FAIL'}")
        print(f"    {msg}")
        if not ok:
            failures.append(name)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
