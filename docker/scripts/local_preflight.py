from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BE = ROOT / "be"
AI = ROOT / "ai_server"


def read_env(path: Path) -> dict[str, str]:
    data: dict[str, str] = {}
    if not path.exists():
        return data
    for raw in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        data[k.strip()] = v.strip()
    return data


def check_file(path: Path, label: str, problems: list[str]) -> None:
    if not path.exists():
        problems.append(f"missing: {label} -> {path}")


def main() -> int:
    problems: list[str] = []

    check_file(BE / "app" / "main.py", "backend main", problems)
    check_file(BE / "app" / "services" / "ai_client.py", "backend ai_client", problems)
    check_file(AI / "app" / "main.py", "ai main", problems)
    check_file(AI / "app" / "api" / "inference.py", "ai inference api", problems)

    be_env = read_env(BE / ".env")
    ai_env = read_env(AI / ".env")

    be_secret = be_env.get("AI_SERVER_SHARED_SECRET")
    ai_secret = ai_env.get("AI_SERVER_SHARED_SECRET")
    if not be_secret:
        problems.append("backend .env missing AI_SERVER_SHARED_SECRET")
    if not ai_secret:
        problems.append("ai_server .env missing AI_SERVER_SHARED_SECRET")
    if be_secret and ai_secret and be_secret != ai_secret:
        problems.append("shared secret mismatch between backend and ai_server")

    ai_base = be_env.get("AI_SERVER_BASE_URL", "")
    if not ai_base:
        problems.append("backend .env missing AI_SERVER_BASE_URL")
    elif "127.0.0.1:9000" not in ai_base and "localhost:9000" not in ai_base:
        problems.append(f"unexpected AI_SERVER_BASE_URL for local mode: {ai_base}")

    print("=== local preflight ===")
    print(f"project root: {ROOT}")
    print(f"backend env : {BE / '.env'}")
    print(f"ai env      : {AI / '.env'}")
    print(f"shared secret match: {be_secret == ai_secret if be_secret and ai_secret else False}")
    print(f"backend AI URL     : {ai_base or '(missing)'}")

    if problems:
        print("\nProblems found:")
        for p in problems:
            print(f"- {p}")
        return 1

    print("\nPreflight OK.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
