#!/usr/bin/env python3
"""Simple port killer.

Usage:
  python port_killer.py            # kills default ports: 5173 5174 5175 8787
  python port_killer.py 3000 8080  # kills given ports
  python port_killer.py -i         # interactive mode
"""

from __future__ import annotations

import os
import platform
import re
import subprocess
import sys

DEFAULT_PORTS = [5173, 5174, 5175, 8787]


def run(cmd: list[str]) -> str:
    p = subprocess.run(cmd, capture_output=True, text=True, shell=False)
    return (p.stdout or "") + ("\n" + p.stderr if p.stderr else "")


def windows_pids_for_port(port: int) -> set[int]:
    out = run(["netstat", "-ano", "-p", "tcp"])
    pids: set[int] = set()
    for line in out.splitlines():
        parts = re.split(r"\s+", line.strip())
        if len(parts) < 5 or parts[0].upper() != "TCP":
            continue
        if parts[3].upper() != "LISTENING":
            continue
        local = parts[1]
        m = re.search(r":(\d+)$", local)
        if not m or int(m.group(1)) != port:
            continue
        pid_str = parts[4]
        if pid_str.isdigit():
            pids.add(int(pid_str))
    return pids


def linux_pids_for_port(port: int) -> set[int]:
    out = run(["ss", "-lntp"])
    pids: set[int] = set()
    for line in out.splitlines():
        if not re.search(rf":{port}\b", line):
            continue
        for pid in re.findall(r"pid=(\d+)", line):
            pids.add(int(pid))
    return pids


def pids_for_port(port: int) -> set[int]:
    if platform.system().lower() == "windows":
        return windows_pids_for_port(port)
    return linux_pids_for_port(port)


def kill_pid(pid: int) -> tuple[bool, str]:
    if pid <= 0:
        return False, "invalid pid"
    if platform.system().lower() == "windows" and pid == 4:
        return False, "skipped system pid"
    try:
        if platform.system().lower() == "windows":
            p = subprocess.run(["taskkill", "/PID", str(pid), "/F", "/T"], capture_output=True, text=True)
            ok = p.returncode == 0
            msg = (p.stdout or p.stderr or "").strip()
            return ok, msg or ("killed" if ok else "failed")
        os.kill(pid, 9)
        return True, "killed"
    except ProcessLookupError:
        return False, "process not found"
    except PermissionError as e:
        return False, f"permission denied: {e}"
    except Exception as e:
        return False, str(e)


def kill_port(port: int) -> None:
    pids = sorted(pids_for_port(port))
    if not pids:
        print(f"No listening process found on port {port}.")
        return
    print(f"Port {port} -> PIDs: {pids}")
    for pid in pids:
        ok, msg = kill_pid(pid)
        print(f"[{'OK' if ok else 'FAIL'}] pid={pid} {msg}")


def main() -> int:
    args = [a.strip() for a in sys.argv[1:] if a.strip()]
    if not args:
        for port in DEFAULT_PORTS:
            kill_port(port)
        return 0
    if args == ["-i"]:
        print("Port killer. Enter port number, press Enter. Type q to quit.")
        while True:
            try:
                raw = input("Port: ").strip()
            except (EOFError, KeyboardInterrupt):
                print()
                return 0
            if not raw:
                continue
            if raw.lower() in {"q", "quit", "exit"}:
                return 0
            if not raw.isdigit():
                print("Enter a valid port number or q.")
                continue
            port = int(raw)
            if port < 1 or port > 65535:
                print("Port must be 1-65535.")
                continue
            kill_port(port)
        return 0

    for raw in args:
        if not raw.isdigit():
            print(f"Invalid port: {raw}")
            continue
        port = int(raw)
        if port < 1 or port > 65535:
            print(f"Port must be 1-65535: {raw}")
            continue
        kill_port(port)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
