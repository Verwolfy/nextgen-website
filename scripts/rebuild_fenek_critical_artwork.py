#!/usr/bin/env python3
"""Correct 6 critical FENEK WebP sprites and sync content-hash manifests.

Only existing source photos are cropped/reordered. Where the original stage 6
claims to show an experiment but shows an unrelated object, substitute a clearly
stylized, original technical schematic instead of presenting a fabricated photo
as an actual test. Do not insert embedded labels in visual panels.
"""
from __future__ import annotations
import hashlib, json, math, os, io, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'public/images/illustrations/application-upgraded'
MAN=ROOT/'src/data/fenek-v3-manuals.json'
ENH=ROOT/'src/data/fenek-enhanced-artwork.json'
CODES=['BOND-C2TE-S1','PROOF-EP-PRIM','PROOF-EP-SR','FLOW-SP-PF','FLOW-RT','FLOW-AC']
ORIGINAL_SHA={
 'BOND-C2TE-S1':'145bc6fb9cd9d20e78c6060a59226004224fc5e84fed3e3fb6be964e12cac9f9',
 'PROOF-EP-PRIM':'24c86388db34e223b693587db97ce0acef1f29fc5ef0bbd98ada9b804fa759f4',
 'PROOF-EP-SR':'56b22f44b6e717878c7fac1b9d0d189260c6790de3c5a8977d071cac14e0654b',
 'FLOW-SP-PF':'ce9d645d4001828f6723db171eeacd106643e11a511118e63575a3d01358c0dc',
 'FLOW-RT':'96647a20bdb763fa94d5defaca8e7acecdbb6a4668a7001eb27a315d117d0c6f',
 'FLOW-AC':'e46687824a062f1bf4541993bb7db7477e3a74dc0408c43e0b437cc5dc54811f',
}

NAVY=(13,51,90);GREEN=(8,142,100);INK=(28,62,76);LIGHT=(238,245,245)

def box(d,xy,fill,radius=16,outline=None,width=1):
 d.rounded_rectangle(xy,radius=radius,fill=fill,outline=outline,width=width)

def diagram(kind:str)->Image.Image:
 im=Image.new('RGB',(540,360),(241,246,248));d=ImageDraw.Draw(im)
 # technical lab background and workbench, simple gradient
 for y in range(360):
  a=y/359
  d.line((0,y,540,y),fill=(int(245-18*a),int(249-15*a),int(250-11*a)))
 d.rectangle((0,287,540,360),fill=(190,208,213))
 d.rectangle((0,284,540,291),fill=(126,152,164))
 # fixed laboratory lighting / structure
 for x in (40,500):d.line((x,18,x,282),fill=(214,224,230),width=5)
 if kind=='FLOW-SP-PF':
  # Compression test press, cubic concrete specimen centered below the platen.
  d.rounded_rectangle((155,20,382,289),radius=20,fill=(80,101,116),outline=NAVY,width=4)
  d.rounded_rectangle((171,35,366,272),radius=12,fill=(228,239,242))
  d.rectangle((171,225,366,274),fill=(89,115,127))
  d.rectangle((194,215,341,227),fill=(59,81,97))
  d.rectangle((235,143,302,208),fill=(164,168,168),outline=(84,97,99),width=3)
  for i in range(90):
   xx=239+(i*71%61);yy=145+(i*43%61)
   d.ellipse((xx,yy,xx+2,yy+2),fill=(122,130,132))
  d.rectangle((202,131,335,141),fill=(60,86,97))
  d.rectangle((221,69,314,125),fill=(100,127,142),outline=NAVY,width=3)
  d.rectangle((252,123,283,138),fill=(67,90,107))
  d.rectangle((249,114,286,126),fill=(45,63,78))
  d.ellipse((255,47,282,74),fill=(223,236,240),outline=GREEN,width=3)
  d.arc((262,52,276,66),180,320,fill=GREEN,width=3)
  # test machine front panel; no fake test value displayed.
  box(d,(390,98,480,182),(71,94,110),9)
  for y in (117,142,167):d.ellipse((412,y-5,423,y+6),fill=GREEN)
  d.rectangle((431,112,463,126),fill=(194,219,222))
  d.line((390,200,482,200),fill=(85,109,119),width=8)
 elif kind=='FLOW-RT':
  # Mortar sample and a vertical penetration needle with pressure dial.
  d.ellipse((115,246,398,298),fill=(97,105,102))
  d.rounded_rectangle((128,171,385,268),radius=15,fill=(122,137,138),outline=(66,88,91),width=4)
  d.ellipse((129,161,385,212),fill=(154,157,145),outline=(85,95,85),width=3)
  for i in range(120):
   x=143+(i*41%223); y=172+(i*17%22)
   d.ellipse((x,y,x+1,y+1),fill=(113,116,101))
  d.rounded_rectangle((249,45,276,154),radius=7,fill=(61,82,94))
  d.line((262,153,262,193),fill=(41,59,67),width=5)
  d.line((262,193,262,209),fill=GREEN,width=3)
  d.ellipse((229,10,295,77),fill=(234,244,244),outline=NAVY,width=6)
  d.arc((240,22,284,66),210,340,fill=GREEN,width=4)
  d.line((262,44,279,30),fill=NAVY,width=3)
  d.arc((222,8,302,82),225,310,fill=(148,168,179),width=3)
  # second sampling tray / time-series sample, no specific measurements.
  d.ellipse((408,238,515,273),fill=(92,101,99))
  d.rounded_rectangle((414,196,506,247),radius=10,fill=(127,137,129),outline=(75,90,89),width=3)
  d.ellipse((415,183,505,217),fill=(165,167,151),outline=(104,112,104),width=2)
  d.rounded_rectangle((36,69,112,150),radius=13,fill=(220,232,236),outline=(93,121,131),width=3)
  d.ellipse((54,91,96,132),fill=(244,250,251),outline=GREEN,width=3)
  d.line((75,110,90,96),fill=NAVY,width=3)
 elif kind=='FLOW-AC':
  # Specimen with reinforcing steel, checking the mixture in a test environment,
  # not pretending an infrared thermometer proves reinforcement compatibility.
  d.rounded_rectangle((95,74,422,259),radius=9,fill=(183,187,184),outline=(94,110,112),width=4)
  for x in (163,223,283,343):
   d.ellipse((x-14,123,x+14,151),fill=(65,87,103),outline=(34,58,75),width=4)
   d.rectangle((x-12,136,x+12,226),fill=(75,93,105))
   for y in range(145,222,15):d.line((x-12,y,x+12,y),fill=(114,137,142),width=2)
  for i in range(100):
   x=112+(i*53%290);y=90+(i*37%145)
   if not any(abs(x-k)<17 for k in (163,223,283,343)):
    d.ellipse((x,y,x+2,y+2),fill=(150,157,151))
  # separate instrument and worksheet symbol — no claims of measured corrosion.
  box(d,(367,29,485,98),(245,250,250),9,outline=(119,148,150),width=3)
  d.line((382,50,470,50),fill=(134,165,164),width=3)
  d.line((382,66,452,66),fill=(134,165,164),width=3)
  d.line((382,82,466,82),fill=(134,165,164),width=3)
  d.ellipse((426,28,442,43),fill=GREEN)
 else: raise ValueError(kind)
 # no text or artificial company marks in any panel
 return im

def build():
 manuals=json.loads(MAN.read_text(encoding='utf-8'))
 enhanced=json.loads(ENH.read_text(encoding='utf-8'))
 bycode={x['code']:x for x in manuals};byenh={x['code']:x for x in enhanced}
 for code in CODES:
  assert code in bycode and code in byenh, code
  path=ART/(bycode[code]['slug']+'-steps.webp')
  assert path.is_file(),str(path)
  source_hash=hashlib.sha256(path.read_bytes()).hexdigest()
  if code=='BOND-C2TE-S1' and source_hash=='67aee75546416980147995fa80a3c55a6037435a92e088c3c351e0b5bec1d66a':
   raw=subprocess.check_output(['git','show','96e7a385b5d14cf27d994336158215b4ead3266b:public/images/illustrations/application-upgraded/fenek-bond-c2te-s1-steps.webp'],cwd=ROOT)
   original=Image.open(io.BytesIO(raw)).convert('RGB')
   assert original.size==(1620,720)
   board=Image.new('RGB',(1620,720),'white')
   for i in range(6):
    x,y=(i%3)*540,(i//3)*360
    tile=original.crop((x+105,y,x+510,y+270))
    board.paste(tile.resize((540,360),Image.Resampling.LANCZOS),(x,y))
   board.save(path,format='WEBP',quality=90,method=6)
   newhash=hashlib.sha256(path.read_bytes()).hexdigest()
   bycode[code]['sha256']=newhash;byenh[code]['sha256']=newhash
   print('CLEAN ORIGINAL PHOTO PANELS',code,newhash)
   continue
  if code=='BOND-C2TE-S1' and source_hash=='de4e31d56ef4b320bc3e9bcc53471576449fded556c7bcf66cc2ee4b7bf77d1d':
   # Recover the untouched historical source image. Cropping x>80 removes
   # AI-generated numeral circles and y<270 removes trilingual raster captions.
   original_path='public/images/illustrations/application-upgraded/fenek-bond-c2te-s1-steps.webp'
   raw=subprocess.check_output(['git','show','96e7a385b5d14cf27d994336158215b4ead3266b:'+original_path],cwd=ROOT)
   original=Image.open(io.BytesIO(raw)).convert('RGB')
   assert original.size==(1620,720)
   board=Image.new('RGB',(1620,720),'white')
   for i in range(6):
    x,y=(i%3)*540,(i//3)*360
    tile=original.crop((x+80,y,x+485,y+270))
    board.paste(tile.resize((540,360),Image.Resampling.LANCZOS),(x,y))
   board.save(path,format='WEBP',quality=90,method=6)
   newhash=hashlib.sha256(path.read_bytes()).hexdigest()
   bycode[code]['sha256']=newhash;byenh[code]['sha256']=newhash
   print('FULL SOURCE PHOTO RECROP',code,newhash)
   continue
  if code=='BOND-C2TE-S1' and source_hash=='c60a79f7bbbe5c530de6113c50020304b21b1a87e51a4d8edf8144daf1e0e43b':
   image=Image.open(path).convert('RGB')
   assert image.size==(1620,720)
   for i in range(6):
    x,y=(i%3)*540,(i//3)*360
    tile=image.crop((x,y,x+540,y+360))
    fill=tile.crop((28,0,58,360)).resize((30,360),Image.Resampling.BICUBIC)
    tile.paste(fill,(0,0))
    image.paste(tile,(x,y))
   image.save(path,format='WEBP',quality=90,method=6)
   newhash=hashlib.sha256(path.read_bytes()).hexdigest()
   bycode[code]['sha256']=newhash;byenh[code]['sha256']=newhash
   print('REMOVED NUMERAL FRAGMENTS',code,newhash)
   continue
  if code=='BOND-C2TE-S1' and source_hash=='609fe97a8bf323b704ba9b9a488d94f3072b86880d4b568d3a117720430740a9':
   original=Image.open(path).convert('RGB')
   assert original.size==(1620,720)
   board=Image.new('RGB',(1620,720),'white')
   for i in range(6):
    x,y=(i%3)*540,(i//3)*360
    tile=original.crop((x+39,y,x+540,y+360))
    board.paste(tile.resize((540,360),Image.Resampling.LANCZOS),(x,y))
   board.save(path,format='WEBP',quality=90,method=6)
   new_hash=hashlib.sha256(path.read_bytes()).hexdigest()
   bycode[code]['sha256']=new_hash
   byenh[code]['sha256']=new_hash
   print('REMOVED BAKED NUMERALS',code,new_hash)
   continue
  if source_hash!=ORIGINAL_SHA[code]:
   if bycode[code]['sha256']==source_hash and byenh[code]['sha256']==source_hash:
    print('ALREADY UPDATED',code,source_hash)
    continue
   raise AssertionError('Unexpected illustration revision: '+code)
  original=Image.open(path).convert('RGB')
  assert original.size==(1620,720),(code,original.size)
  panels=[]
  for i in range(6):
   col,row=i%3,i//3
   im=original.crop((col*540,row*360,(col+1)*540,(row+1)*360))
   if code=='BOND-C2TE-S1':
    # Remove numbered corner and embedded AR/FR/EN caption. The complete
    # remaining photographic region is uniformly enlarged (not stretched).
    im=im.crop((62,0,470,272)).resize((540,360),Image.Resampling.LANCZOS)
   if code in ('FLOW-SP-PF','FLOW-RT','FLOW-AC') and i==5:
    im=diagram(code)
   panels.append(im)
  board=Image.new('RGB',(1620,720),'white')
  for i,im in enumerate(panels):board.paste(im,((i%3)*540,(i//3)*360))
  board.save(path,format='WEBP',quality=90,method=6)
  data=path.read_bytes()
  assert data[:4]==b'RIFF' and data[8:12]==b'WEBP'
  assert 20_000<len(data)<350_000,(code,len(data))
  digest=hashlib.sha256(data).hexdigest()
  bycode[code]['sha256']=digest
  byenh[code]['sha256']=digest
  print(code,len(data),digest)
 MAN.write_text(json.dumps(manuals,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 ENH.write_text(json.dumps(enhanced,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

if __name__=='__main__':build()

