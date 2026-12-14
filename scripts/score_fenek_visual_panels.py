#!/usr/bin/env python3
"""Reproducible *pixel-level* QA across all 300 FENEK frames.

The checks cannot establish whether gestures, PPE or product data are chemically
correct. They do catch composition/size regressions, blank/cartoon-like tiles,
quality asymmetry, odd exposure and cross-manifest mismatch, with raw metrics.
"""
from __future__ import annotations
import argparse,hashlib,json,statistics
from pathlib import Path
from PIL import Image,ImageStat,ImageFilter

ROOT=Path(__file__).resolve().parents[1]
IM=ROOT/"public/images/illustrations/application-upgraded"
MAN=ROOT/"src/data/fenek-v3-manuals.json"
ENH=ROOT/"src/data/fenek-enhanced-artwork.json"

def metrics(tile):
    tiny=tile.resize((100,66))
    data=list(tiny.getdata())
    colors=len(set(data))
    stat=ImageStat.Stat(tiny)
    luma=tiny.convert("L")
    lum=ImageStat.Stat(luma)
    e=luma.filter(ImageFilter.FIND_EDGES)
    # This score measures structure/texture, NOT semantic correctness.
    edg=sum(x for x in e.getdata())/(100*66)
    return {"unique_colors":colors,"luminance":round(lum.mean[0],2),
            "contrast":round(lum.stddev[0],2),
            "edge":round(edg,2),"rgb_mean":[round(v,2) for v in stat.mean]}

def run():
    a=argparse.ArgumentParser();a.add_argument("--out",required=True);args=a.parse_args()
    manuals=json.loads(MAN.read_text(encoding="utf-8"))
    enhanced=json.loads(ENH.read_text(encoding="utf-8"))
    assert len(manuals)==len(enhanced)==50
    bycode={x["code"]:x for x in enhanced}
    warnings=[];out=[];total=0
    files=list(IM.glob("fenek-*-steps.webp"))
    if len(files)!=50:raise RuntimeError(f"Exact 50 sprites expected, found {len(files)}")
    for p in manuals:
        code=p["code"]
        fp=ROOT/"public"/p["sprite"].lstrip("/")
        raw=fp.read_bytes();digest=hashlib.sha256(raw).hexdigest()
        if p["sha256"]!=digest or bycode[code]["sha256"]!=digest:raise RuntimeError(f"Hash drift {code}")
        if len(raw)>=250000:raise RuntimeError(f"Too-large WebP {code}: {len(raw)}")
        with Image.open(fp) as im:
            if im.size!=(1620,720):raise RuntimeError(f"Wrong sprite dimensions for {code}")
            if len(p["steps"])!=6:raise RuntimeError(f"Wrong step count for {code}")
            image=im.convert("RGB")
            parts=[image.crop(((i%3)*540,(i//3)*360,((i%3)+1)*540,((i//3)+1)*360)) for i in range(6)]
            measures=[metrics(t) for t in parts]
        median=statistics.median(x["luminance"] for x in measures)
        for i,m in enumerate(measures):
            total+=1
            if m["unique_colors"]<1700:
                warnings.append({"code":code,"step":i+1,"type":"photographic_texture_low","value":m["unique_colors"]})
            if abs(m["luminance"]-median)>65:
                warnings.append({"code":code,"step":i+1,"type":"exposure_outlier","value":m["luminance"]})
            if m["contrast"]<13:
                warnings.append({"code":code,"step":i+1,"type":"low_contrast","value":m["contrast"]})
        out.append({"code":code,"size":len(raw),"sha256":digest,"panels":measures})
    result={"scope":"50 six-panel sprites; 300 pixel samples",
            "qa_disclaimer":"Pixel metrics cannot verify hand grip, correct trowel geometry, EPI, mix ratios, or labels; qualitative visual inspection remains necessary.",
            "counts":{"products":len(out),"panels":total,"warnings":len(warnings)},
            "warnings":warnings,"products":out}
    dest=ROOT/args.out;dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    print("QA",str(dest),len(out),"products",total,"panels",len(warnings),"pixel warnings")

if __name__=="__main__":run()
