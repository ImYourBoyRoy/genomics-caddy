# ./scripts/sync_dna_to_server.py
"""
Retired. Use `scripts/build.py` instead.

  python scripts/build.py --target linux      # Linux x86_64
  python scripts/build.py --target windows    # Windows x86_64 (cross-compiled)
  python scripts/build.py --target mac        # macOS Universal

This script carried its own copy of the source-packaging filter. That copy did
not exclude every private file (for example raw DNA archives without a keyword
in their name, `.env`, or local notes), so it is disabled rather than kept as a
second place to maintain privacy rules. `scripts/remote_build/sync.py` is the
single packaging path: it builds the file list from git, applies a
case-insensitive private-path guard, and re-checks the finished archive.
"""

from __future__ import annotations

import sys


def main() -> int:
    print(
        "scripts/sync_dna_to_server.py is retired. Use `python scripts/build.py --target <mac|linux|windows>`.",
        file=sys.stderr,
    )
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
