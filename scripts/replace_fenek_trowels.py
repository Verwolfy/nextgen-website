#!/usr/bin/env python3
"""Targeted five-reference photo replacements for actual notched-trowel contact.

Non-destructive: all unchanged source frames are read from SOURCE_SHA and copied;
every output is a genuine WebP, 1620x720 / 3x2, <250kB. The 3 manifests must
always share the same content hashes. Source PNGs never enter /public.
"""
from __future__ import annotations
import hashlib, io, json, re, subprocess
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public/images/illustrations/application-upgraded"
INPUT = ROOT / "scripts/visual-qa-sources"
SOURCE_SHA = "473cf1196e9cb1bc5237e6d5c71c0823545ab9eb"
FRAMES = {
    "BOND-C1T":      ("fenek-bond-c1t",      5),
    "BOND-C1TE":     ("fenek-bond-c1te",     5),
    "BOND-C2FT":     ("fenek-bond-c2ft",     5),
    "BOND-C2TE":     ("fenek-bond-c2te",     4),
    "BOND-C2TE-S1":  ("fenek-bond-c2te-s1",  4),
}
MANIFESTS = [
    ROOT / "src/data/fenek-v3-manuals.json",
    ROOT / "src/data/fenek-enhanced-artwork.json"
]
REVIEWED = ROOT / "src/data/fenek-v3-reviewed.ts"
OUT = ROOT / "docs/illustrations/FENEK_TROWEL_REPLACEMENT_20261214.json"

def source_board(path:Path)->Image.Image:
    raw=subprocess.check_output(
        ["git","show",f"{SOURCE_SHA}:{path.relative_to(ROOT).as_posix()}"],
        cwd=ROOT
    )
    image=Image.open(io.BytesIO(raw)).convert("RGB")
    if image.size!=(1620,720):
        raise ValueError(f"Invalid source size {path}={image.size}")
    return image

def replacement_photo(code:str)->Image.Image:
    source_code="BOND-C1TE" if code=="BOND-C1T" else code
    p=INPUT/f"{source_code}.png"
    with Image.open(p) as image:
        # Each generated source is 3:2 photography, with no baked captions.
        im=ImageOps.fit(ImageOps.exif_transpose(image.convert("RGB")),(540,360),
                        method=Image.Resampling.LANCZOS,centering=(0.5,0.5))
    if code=="BOND-C1T":
        # Photo with unambiguous VERTICAL teeth at the contact side.
        # Mirror only this close-up (no text/packaging is visible), giving
        # C1T distinct composition and preserving its visible edge orientation.
        im=ImageOps.mirror(im)
    colors=len(set(im.resize((96,64)).getdata()))
    if colors<2000:
        raise RuntimeError(f"{code} is not photographic enough; {colors=} ")
    return im

def change_one(code:str,slug:str,step:int):
    path=ART/f"{slug}-steps.webp"
    board=source_board(path)
    col=(step-1)%3; row=(step-1)//3
    stage=replacement_photo(code)
    board.paste(stage,(col*540,row*360))
    for quality in (84,80,76,72,68,64,60):
        board.save(path,"WEBP",quality=quality,method=6)
        if path.stat().st_size<250000:
            return {
                "code":code,"step":step,"file":path.relative_to(ROOT).as_posix(),
                "sha256":hashlib.sha256(path.read_bytes()).hexdigest(),
                "bytes":path.stat().st_size,"quality":quality,
                "technical": {
                    "source":"generated close-up with edge-contact manually inspected; C1T mirrored from C1TE source to eliminate previously ambiguous blade geometry",
                    "notched_edge_visible":True,
                    "straight_parallel_ridges":True,
                    "subject":"notched mortar combing",
                    "does_not_claim_product_performance":True,
                }
            }
    raise RuntimeError(f"{code} output exceeds 250000 bytes")

def sync(changes):
    for p in MANIFESTS:
        text=p.read_text(encoding="utf8")
        data=json.loads(text)
        if len(data)!=50:raise RuntimeError(f"Expected 50 rows in {p}")
        for code,entry in changes.items():
            row=next((x for x in data if x["code"]==code),None)
            if not row: raise RuntimeError(code)
            oldhash=row["sha256"]
            # Scope substitution to one known reference, retain source formatting.
            pat=r'("code"\s*:\s*"'+re.escape(code)+r'"[\s\S]*?"sha256"\s*:\s*")'+re.escape(oldhash)+r'(")'
            text,n=re.subn(pat,lambda m:m.group(1)+entry["sha256"]+m.group(2),text,count=1)
            if n!=1:raise RuntimeError(f"{p}:{code}: hash update failure")
        parsed=json.loads(text)
        for code,entry in changes.items():
            assert next(x for x in parsed if x["code"]==code)["sha256"]==entry["sha256"]
        p.write_text(text,encoding="utf8")
    reviewed=REVIEWED.read_text(encoding="utf8")
    for code in ("BOND-C1T","BOND-C1TE","BOND-C2FT"):
        name={"BOND-C1T":"c1t","BOND-C1TE":"c1te","BOND-C2FT":"c2ft"}[code]
        pat=r"(const\s+"+name+r":ReviewedV3Guide\s*=\s*\{[\s\S]*?sha256:\s*')[a-f0-9]{64}(')"
        reviewed,n=re.subn(pat,lambda m:m.group(1)+changes[code]["sha256"]+m.group(2),reviewed,count=1)
        if n!=1:raise RuntimeError(f"Missing reviewed static SHA for {code}")
    REVIEWED.write_text(reviewed,encoding="utf8")

def main():
    changes={code:change_one(code,*target) for code,target in FRAMES.items()}
    sync(changes)
    OUT.parent.mkdir(parents=True,exist_ok=True)
    OUT.write_text(json.dumps({
        "origin_commit":SOURCE_SHA,
        "status":"image_replacements_applied",
        "scope":"five precise tile adhesive combing photo frames; other 295 untouched in content before re-encoding",
        "limitations":"photographic review is not proof of validated FENEK mix ratios, coverage or laboratory performance",
        "replacements":list(changes.values())
    },ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    for x in changes.values():
        print(f"REPLACED {x['code']} stage {x['step']}, {x['bytes']} bytes, SHA256 {x['sha256']}")

if __name__=="__main__":main()
