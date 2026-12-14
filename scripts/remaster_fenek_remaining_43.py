#!/usr/bin/env python3
"""Remaster 43 noncritical FENEK visual guides after action/caption corrections.

This is restrained photo framing, not artificial regeneration:
- original photographed scenes remain in original order;
- remove narrow raster edge distortions and sharpen gestures;
- do NOT add invented labels, packaging, dosage, safety values or illustrations.
Seven already-replaced critical reference sprites are protected from writes.
"""
from __future__ import annotations
import hashlib,json
from pathlib import Path
from PIL import Image,ImageEnhance,ImageFilter
ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'public/images/illustrations/application-upgraded'
MAN=ROOT/'src/data/fenek-v3-manuals.json'
ENH=ROOT/'src/data/fenek-enhanced-artwork.json'
REG=ROOT/'docs/illustrations/METADONNEES_RECADRAGE_43_20261214.json'
REVIEW=ROOT/'src/data/fenek-v3-reviewed.ts'
PYTESTS=[ROOT/'tests/test_lot127_v3_c1t_review.py',ROOT/'tests/test_lot128_v3_c1te_review.py']
CRITICAL={'BOND-C2FT','BOND-C2TE-S1','PROOF-EP-PRIM','PROOF-EP-SR',
          'FLOW-SP-PF','FLOW-RT','FLOW-AC'}
PILOT={'BOND-C1T','BOND-C1TE'}
def update_sha_in_text(path:Path,before:str,after:str):
    text=path.read_text(encoding='utf8')
    if text.count(before)!=1:
        raise RuntimeError('Expected one old digest in '+str(path))
    path.write_text(text.replace(before,after),encoding='utf8')
def main():
    if REG.exists():
        print('Already remastered:',REG)
        return
    manuals=json.loads(MAN.read_text(encoding='utf8'))
    enhanced=json.loads(ENH.read_text(encoding='utf8'))
    en={x['code']:x for x in enhanced}
    remaining=[x for x in manuals if x['code'] not in CRITICAL]
    assert len(manuals)==50 and len(remaining)==43
    report=[]
    for item in remaining:
        code=item['code'];path=ART/(item['slug']+'-steps.webp')
        original=path.read_bytes()
        old=hashlib.sha256(original).hexdigest()
        assert old==item['sha256']==en[code]['sha256'],code
        sprite=Image.open(path).convert('RGB')
        assert sprite.size==(1620,720),(code,sprite.size)
        board=Image.new('RGB',(1620,720))
        for i in range(6):
            x,y=(i%3)*540,(i//3)*360
            panel=sprite.crop((x,y,x+540,y+360))
            # Crop only a thin perimeter. All original tools and product steps
            # remain visible, while edge artefacts and frame interruptions go.
            panel=panel.crop((12,8,528,352)).resize((540,360),Image.Resampling.LANCZOS)
            panel=ImageEnhance.Contrast(panel).enhance(1.023)
            panel=ImageEnhance.Color(panel).enhance(1.015)
            panel=panel.filter(ImageFilter.UnsharpMask(radius=1.0,percent=92,threshold=4))
            board.paste(panel,(x,y))
        for quality in (87,83,79,75,71):
            board.save(path,'WEBP',quality=quality,method=6)
            if path.stat().st_size<245000:
                break
        out=path.read_bytes()
        assert out[:4]==b'RIFF' and out[8:12]==b'WEBP'
        assert 30000<len(out)<250000,(code,len(out))
        new=hashlib.sha256(out).hexdigest()
        assert new!=old,code
        item['sha256']=new;en[code]['sha256']=new
        if code in PILOT:
            update_sha_in_text(REVIEW,old,new)
            update_sha_in_text(PYTESTS[0 if code=='BOND-C1T' else 1],old,new)
        report.append({'reference':code,'before':old,'after':new,
                       'scene_count':6,'size':[1620,720],'visual_correction':'recadrage leger, contraste, nettete sans ajout de contenu'})
        print(code,len(out),new)
    MAN.write_text(json.dumps(manuals,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    ENH.write_text(json.dumps(enhanced,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    REG.write_text(json.dumps({'version':'2026-12-14','status':'BROUILLON',
       'description':'43 WebP de travail recadres; scenes semantiques conservees, titres corriges dans fenek-remaining-editorial.json',
       'images':report},ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print('Completed 43 reference sprite remasters, 258 frame crops; content-addressed source manifests synchronized.')
if __name__=='__main__':main()
