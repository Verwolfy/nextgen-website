#!/usr/bin/env python3
"""Repair proven visual breaks in five FENEK six-panel photographic sprites.

Preserves their 3x2 / 1620x720 layout and re-synchronizes the two SHA-256
manifests. Never fabricates FENEK test results or changes product specifications.
One external, public-domain laboratory photograph is documented in
docs/illustrations/AUDIT_VISUEL_50_PLANCHES_20261214.md.
"""
from __future__ import annotations

import hashlib
import io
import json
import re
import subprocess
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public/images/illustrations/application-upgraded"
MANIFESTS = [
    ROOT / "src/data/fenek-v3-manuals.json",
    ROOT / "src/data/fenek-enhanced-artwork.json",
]
REPLACEMENTS = {
    "FLOW-RT": ROOT / "scripts/assets/fenek-flow-rt-lab-photo.webp",
    "FLOW-AC": ROOT / "scripts/assets/fenek-flow-ac-lab-photo.webp",
}
PUBLIC_DOMAIN_COMPRESSION_PHOTO = (
    "https://upload.wikimedia.org/wikipedia/commons/2/29/"
    "Concrete_Compression_Testing.jpg"
)
SOURCE_COMMIT = "a58ddf3302cc0f03fed374cd9dbe2eedb25a17c6"  # original, unaltered 50-photo state
CODES = {
    "FLOW-RT": "fenek-flow-rt",
    "FLOW-AC": "fenek-flow-ac",
    "FLOW-SP-PF": "fenek-flow-sp-pf",
    "BOND-R4": "fenek-bond-r4",
    "BOND-C2TE-S1": "fenek-bond-c2te-s1",
}

def frame(image: Image.Image) -> Image.Image:
    if image.size == (540, 360):
        return image.convert("RGB")
    return ImageOps.fit(
        image.convert("RGB"), (540, 360),
        method=Image.Resampling.LANCZOS, centering=(0.5, 0.49)
    )

def compression_photo() -> Image.Image:
    request = urllib.request.Request(
        PUBLIC_DOMAIN_COMPRESSION_PHOTO,
        headers={"User-Agent": "NextGenFenekVisualQA/1.0 (https://nextgen-buildingsolutions.com)"},
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        raw = response.read()
    with Image.open(io.BytesIO(raw)) as photograph:
        # Documentary image of an actual compression machine and specimen.
        # It is not a FENEK performance measurement.
        picture = frame(ImageOps.exif_transpose(photograph))
    return ImageEnhance.Color(picture).enhance(0.95)

def remove_stage_numbers(tile: Image.Image, stage: int) -> Image.Image:
    # The numbered disc occupies the top-left 82px of the SOURCE photographs.
    # Crop it away; do not inpaint an artificial blurry/green halo.
    # Horizontal scale is ~18%; the six images remain photographic.
    return tile.crop((84, 0, 540, 360)).resize((540, 360), Image.Resampling.LANCZOS)

def remove_horizontal_divider(tile: Image.Image, stage: int) -> Image.Image:
    # Original C2TE-S1 art contains a 20-25px navy line across y=355..385
    # of the 720px sprite, spanning ALL THREE columns, not a natural grout line.
    if stage <= 3:
        region = tile.crop((0, 7, 540, 348))
    else:
        region = tile.crop((0, 27, 540, 360))
    return region.resize((540, 360), Image.Resampling.LANCZOS)

def photo_texture_gate(image: Image.Image, code: str) -> None:
    # Synthetic diagrams have coarse flat color blocks; a photographed test
    # must have richer fine color texture and naturally varying surroundings.
    sample = np.asarray(image.resize((120, 80)).convert("RGB"))
    colors = np.unique(sample.reshape(-1, 3), axis=0).shape[0]
    if colors < 2200:
        raise RuntimeError(f"{code}: replacement still looks like a flat diagram ({colors} colors)")

def rebuild(code: str, slug: str, compression: Image.Image | None) -> str:
    path = ART / f"{slug}-steps.webp"
    if not path.exists():
        raise FileNotFoundError(path)
    original_bytes = subprocess.check_output(
        ["git", "show", f"{SOURCE_COMMIT}:{path.relative_to(ROOT).as_posix()}"],
        cwd=ROOT,
    )
    with Image.open(io.BytesIO(original_bytes)) as original:
        if original.size != (1620, 720):
            raise RuntimeError(f"{code}: sprite must be 1620x720, got {original.size}")
        tiles = [
            original.convert("RGB").crop(((i % 3) * 540, (i // 3) * 360,
                                          (i % 3 + 1) * 540, (i // 3 + 1) * 360))
            for i in range(6)
        ]
    if code in REPLACEMENTS:
        with Image.open(REPLACEMENTS[code]) as replacement:
            tiles[5] = frame(replacement)
        photo_texture_gate(tiles[5], code)
    elif code == "FLOW-SP-PF":
        if compression is None:
            raise RuntimeError("Missing the authentic public-domain compression test photo")
        tiles[5] = compression
        photo_texture_gate(tiles[5], code)
    elif code == "BOND-R4":
        tiles = [remove_stage_numbers(tile, i + 1) for i, tile in enumerate(tiles)]
    elif code == "BOND-C2TE-S1":
        tiles = [remove_horizontal_divider(tile, i + 1) for i, tile in enumerate(tiles)]
    else:
        raise RuntimeError(f"Unexpected reference {code}")
    sprite = Image.new("RGB", (1620, 720))
    for i, tile in enumerate(tiles):
        sprite.paste(tile, ((i % 3) * 540, (i // 3) * 360))
    sprite.save(path, "WEBP", quality=80, method=6)
    return hashlib.sha256(path.read_bytes()).hexdigest()

def patch_hashes(changes: dict[str, str]) -> None:
    for manifest_path in MANIFESTS:
        original = manifest_path.read_text(encoding="utf-8")
        text = original
        for code, newhash in changes.items():
            pattern = r'("code"\s*:\s*"' + re.escape(code) + r'"[\s\S]*?"sha256"\s*:\s*")([a-f0-9]{64})(")'
            replacement, count = re.subn(pattern, lambda m: m.group(1) + newhash + m.group(3), text, count=1)
            if count != 1:
                raise RuntimeError(f"Missing/duplicate hash for {code} in {manifest_path.name}")
            text = replacement
        # JSON parse and verify the exact current five references, plus total 50.
        rows = json.loads(text)
        if len(rows) != 50:
            raise RuntimeError(f"{manifest_path.name}: expected 50 references")
        for code, newhash in changes.items():
            row = next((r for r in rows if r["code"] == code), None)
            if row is None or row["sha256"] != newhash:
                raise RuntimeError(f"Bad hash for {code}")
        if text != original:
            manifest_path.write_text(text, encoding="utf-8")

def main() -> None:
    compression = compression_photo()
    changes = {code: rebuild(code, slug, compression) for code, slug in CODES.items()}
    patch_hashes(changes)
    for code, newhash in changes.items():
        print(f"UPDATED {code} -> {newhash}")
    print("Five corrected sprites, identical 3x2 dimensions, two synchronized hash manifests.")

if __name__ == "__main__":
    main()
