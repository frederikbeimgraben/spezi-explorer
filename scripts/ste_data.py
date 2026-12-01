"""Write the word lists of the STE check of the kit as a TypeScript module (spec 000118).

Usage: python3 scripts/ste_data.py <checkout of the kit> <commit of the kit>
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

TARGET = Path(__file__).resolve().parent.parent / "frontend/src/app/spezi/ste-data.ts"
NAMES = ("abbreviations.txt", "not-ing.txt", "participles.txt", "verbs.txt")


def main(kit: Path, commit: str) -> None:
    """Write the module from the lists of a checkout of the kit."""
    folder = kit / "src/spezi/data/ste"
    notice = (folder / "NOTICE").read_text(encoding="utf-8").rstrip("\n").splitlines()
    lists = {name: (folder / name).read_text(encoding="utf-8") for name in NAMES}
    lines = (
        "/**",
        f" * The word lists of the STE check of the kit at commit {commit}.",
        " * Written by scripts/ste_data.py. Do not edit.",
        " *",
        *(f" * {line}".rstrip() for line in notice),
        " */",
        "",
        "export const STE_LISTS: Readonly<Record<string, string>> = {",
        *(f"  {json.dumps(name)}: {json.dumps(text)}," for name, text in lists.items()),
        "};",
        "",
    )
    TARGET.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2])
