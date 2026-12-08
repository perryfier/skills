#!/usr/bin/env python3
"""Run Kiro's interactive device login with profile-specific XDG state."""
import os
import subprocess
import sys
from pathlib import Path


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: kiro-device-login.py <instanceId> [kiro-cli-path]", file=sys.stderr)
        return 2

    instance_id = sys.argv[1]
    if not instance_id or any(char not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-" for char in instance_id) or instance_id in {".", ".."}:
        print("instanceId must contain only letters, numbers, dots, underscores, and hyphens", file=sys.stderr)
        return 2
    t3_home = Path(os.environ.get("T3CODE_HOME", "~/.t3")).expanduser()
    kiro_bin = sys.argv[2] if len(sys.argv) > 2 else os.environ.get("KIRO_CLI_PATH", "kiro-cli")

    if instance_id == "kiro":
        xdg_home = Path(os.environ.get("XDG_DATA_HOME", "~/.local/share")).expanduser()
    else:
        default_xdg = t3_home / "userdata" / "providers" / "kiro" / instance_id / "xdg-data"
        xdg_home = Path(os.environ.get("KIRO_XDG_DATA_HOME", str(default_xdg))).expanduser()

    xdg_home.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env["XDG_DATA_HOME"] = str(xdg_home)
    return subprocess.run([kiro_bin, "login", "--license", "free", "--use-device-flow"], env=env, check=False).returncode


if __name__ == "__main__":
    raise SystemExit(main())
