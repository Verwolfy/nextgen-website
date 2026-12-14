#!/usr/bin/env python3
"""Replace indistinguishable mixing photo with a product-neutral paste check.

For C1T and C1TE only, use a vetted close-up gesture from the corrected C2FT
step 4. No product packaging or dosage is shown in this step. Updates hashes.
"""
import hashlib,json
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
DIR=ROOT/'public/images/illustrations/application-upgraded'
MAN=ROOT/'src/data/fenek-v3-manuals.json'
ENH=ROOT/'src/data/fenek-enhanced-artwork.json'
REG=ROOT/'docs/illustrations/METADONNEES_RECADRAGE_43_20261214.json'
REVIEW=ROOT/'src/data/fenek-v3-reviewed.ts'
PAIRS={
 'BOND-C1T':ROOT/'tests/test_lot127_v3_c1t_review.py',
 'BOND-C1TE':ROOT/'tests/test_lot128_v3_c1te_review.py'
}
def update_file(path,before,after):
    s=path.read_text(encoding='utf8')
    assert s.count(before)==1,(path,s.count(before))
    path.write_text(s.replace(before,after),encoding='utf8')
def main():
    manuals=json.loads(MAN.read_text(encoding='utf8'))
    enhanced=json.loads(ENH.read_text(encoding='utf8'))
    registry=json.loads(REG.read_text(encoding='utf8'))
    refs={x['code']:x for x in manuals}
    enh={x['code']:x for x in enhanced}
    sample=Image.open(DIR/'fenek-bond-c2ft-steps.webp').convert('RGB')
    assert sample.size==(1620,720)
    detail=sample.crop((0,360,540,720))
    for code,test in PAIRS.items():
        source=refs[code]
        path=DIR/(source['slug']+'-steps.webp')
        old=hashlib.sha256(path.read_bytes()).hexdigest()
        assert old==source['sha256']==enh[code]['sha256']
        item=next(x for x in registry['images'] if x['reference']==code)
        if item.get('follow_up')=='pate-controle-photo':
            print('Already upgraded',code)
            continue
        assert item['after']==old
        board=Image.open(path).convert('RGB')
        assert board.size==(1620,720)
        board.paste(detail,(0,360))
        for quality in (87,83,79,75,71):
            board.save(path,'WEBP',quality=quality,method=6)
            if path.stat().st_size<245000:
                break
        out=path.read_bytes()
        assert 30000<len(out)<250000,(code,len(out))
        new=hashlib.sha256(out).hexdigest()
        source['sha256']=new
        enh[code]['sha256']=new
        item['after']=new
        item['follow_up']='pate-controle-photo'
        update_file(REVIEW,old,new)
        update_file(test,old,new)
        print(code,new)
    MAN.write_text(json.dumps(manuals,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    ENH.write_text(json.dumps(enhanced,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    REG.write_text(json.dumps(registry,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
if __name__=='__main__':main()
