#!/usr/bin/env python3
"""Rewrite meta.xml so every file in assets/ and testmod/ is sent to clients."""
from pathlib import Path
from xml.sax.saxutils import quoteattr

root = Path(__file__).resolve().parent
lines = [
    "<meta>",
    '\t<info author="GGPlays" type="test" version="1.0" description="liveMods test" />',
    '\t<script src="client.js" type="client" language="javascript" />',
    '\t<script src="server.js" type="server" language="javascript" />',
]
for folder in ("assets", "testmod"):
    for path in sorted((root / folder).rglob("*")):
        if path.is_file():
            src = path.relative_to(root).as_posix()
            lines.append(f'\t<file src={quoteattr(src)} type="client" />')
lines.append("</meta>")
(root / "meta.xml").write_text("\n".join(lines) + "\n")
print("\n".join(lines))
