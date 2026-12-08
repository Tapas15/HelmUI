#!/usr/bin/env python3
"""Print persistent tool memory for agents. Reads /config/agent-memory/Tool.md."""
from pathlib import Path
import sys

paths = [
    Path('/config/agent-memory/Tool.md'),
    Path('/usr/share/kde-control/Tool.md'),
    Path('/opt/kde-control/Docs/Tool.md'),
]
for p in paths:
    if p.is_file():
        sys.stdout.write(p.read_text(encoding='utf-8', errors='replace'))
        raise SystemExit(0)
print('Tool memory not found. Expected /config/agent-memory/Tool.md', file=sys.stderr)
raise SystemExit(1)
