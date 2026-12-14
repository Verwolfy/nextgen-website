#!/usr/bin/env python3
"""One-time C2FT visual-quality repair: replace blurred sidebars by true 3:2 framing.

Uses the six already-reviewed reference photographs in the existing WebP.
No generated lettering, invented dosage, image stretching or new technique.
Updates all content-addressed registrations. Never touches archived source hashes.
"""
import hashlib,json,re
from pathlib import Path
from PIL import Image,ImageOps,ImageEnhance
ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/"public/images/illustrations/application-upgraded/fenek-bond-c2ft-steps.webp"
MAN=ROOT/"src/data/fenek-v3-manuals.json"
ENH=ROOT/"src/data/fenek-enhanced-artwork.json"
REV=ROOT/"src/data/fenek-v3-reviewed.ts"
TEST=ROOT/"tests/c2ft_pilot.test.mjs"
BEFORE="4c2bb8e1ce1bce422f0c7946de98e53e85191769618234a1d78965bd788eb0a5"

def main():
    raw=ART.read_bytes()
    old=hashlib.sha256(raw).hexdigest()
    if old!=BEFORE:
        a=json.loads(MAN.read_text())
        b=json.loads(ENH.read_text())
        if old==next(x for x in a if x["code"]=="BOND-C2FT")["sha256"]==next(x for x in b if x["code"]=="BOND-C2FT")["sha256"]:
            print("C2FT already remastered or another checked revision is current:",old)
            return
        raise RuntimeError("Unexpected sprite bytes; refuse to overwrite")
    im=Image.open(ART).convert("RGB")
    assert im.size==(1620,720)
    corrected=Image.new("RGB",im.size)
    for i in range(6):
        x,y=(i%3)*540,(i//3)*360
        panel=im.crop((x,y,x+540,y+360))
        # Previous render centered a 360 px photograph on blurred lateral margins.
        # Remove those margins and crop vertically to an authentic 3:2 photo window.
        photo=panel.crop((90,0,450,360))
        photo=ImageOps.fit(photo,(540,360),method=Image.Resampling.LANCZOS,
                           centering=(.5,.58 if i in (0,2,4,5) else .50))
        corrected.paste(photo,(x,y))
    corrected.save(ART,"WEBP",quality=89,method=6)
    binary=ART.read_bytes()
    assert 50000<len(binary)<250000,(len(binary))
    new=hashlib.sha256(binary).hexdigest()
    for path in (MAN,ENH):
        payload=json.loads(path.read_text())
        row=next(x for x in payload if x["code"]=="BOND-C2FT")
        assert row["sha256"]==BEFORE
        row["sha256"]=new
        path.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n")
    for path in (REV,TEST):
        source=path.read_text()
        assert source.count(BEFORE)==1,(path,source.count(BEFORE))
        path.write_text(source.replace(BEFORE,new))
    print("C2FT: corrected 6 photograph frames, SHA",new,"bytes",len(binary))

if __name__=="__main__": main()
