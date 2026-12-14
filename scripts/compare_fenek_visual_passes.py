#!/usr/bin/env python3
"""Apply a deterministic no-measurable-improvement stop across 3 QA passes."""
from __future__ import annotations
import json,sys
from pathlib import Path
if len(sys.argv)!=4:raise SystemExit("Pass 1, Pass 2, Pass 3 JSON paths required")
runs=[json.loads(Path(p).read_text(encoding="utf8")) for p in sys.argv[1:]]
signatures=[]
for r in runs:
    assert r["counts"]["products"]==50 and r["counts"]["panels"]==300
    signatures.append((r["counts"]["warnings"],json.dumps(r["warnings"],sort_keys=True)))
if not(signatures[0]==signatures[1]==signatures[2]):
    raise RuntimeError("Pixel scores changed between validation passes; inspect drift before release")
print("STOP CONDITION: two consecutive validation passes yielded no additional measurable gain.")
print("Automated pixel warnings:",signatures[2][0],"(review manually; zero isn't a guarantee of accurate gestures).")
