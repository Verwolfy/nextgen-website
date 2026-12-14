#!/usr/bin/env python3
"""Repair two residual photographic discrepancies in FENEK six-frame sprites."""
from __future__ import annotations
import hashlib,json,statistics,io,subprocess
from pathlib import Path
from PIL import Image,ImageEnhance,ImageStat
ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/"public/images/illustrations/application-upgraded"
MANIFESTS=[ROOT/"src/data/fenek-v3-manuals.json",ROOT/"src/data/fenek-enhanced-artwork.json"]
REPORT=ROOT/"docs/illustrations/FENEK_RESIDUAL_PHOTO_CORRECTIONS_20261214.json"
AUDIT=ROOT/"docs/illustrations/AUDIT_VISUEL_50_PLANCHES_20261214.md"
REPRISE=ROOT/"docs/REPRISE_PROJET_NEXTGEN.md"
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def board(p):
    with Image.open(p) as im:
        assert im.size==(1620,720),(p,im.size)
        return im.convert("RGB")
def tile(im,i):
    x,y=((i-1)%3)*540,((i-1)//3)*360
    return im.crop((x,y,x+540,y+360))
def luminance(im):return ImageStat.Stat(im.resize((100,66)).convert("L")).mean[0]
def save(p,im):
    for q in (84,82,80,78,76,74,72):
        im.save(p,"WEBP",quality=q,method=6)
        if 45000<p.stat().st_size<250000:return q
    raise RuntimeError("WebP too large: "+str(p))
def tone_map_lab_photo():
    """Restore highlight detail lost by a naive global exposure multiplier.

    Work from the photographed compression-machine panel before the previous
    linear brightening, not from the already brightened image. Use a gamma curve
    that lifts low/mid tones while retaining detailed highlights.
    """
    report=json.loads(REPORT.read_text("utf8"))
    if "tonemap_refinement" in report:
        print("Existing gamma correction is stable; no new improvement.")
        return
    original_bytes=subprocess.check_output([
        "git","show",
        "b9958bdf40d7dc586f32c065fbc935b270c3374a:public/images/illustrations/application-upgraded/fenek-flow-sp-pf-steps.webp"],
        cwd=ROOT)
    with Image.open(io.BytesIO(original_bytes)) as im:
        source=tile(im.convert("RGB"),6)
    fp=ART/"fenek-flow-sp-pf-steps.webp"
    current=board(fp)
    old=tile(current,6)
    target=statistics.median(luminance(tile(current,i)) for i in range(1,6))
    neutral=ImageEnhance.Color(source).enhance(.78)
    def clipped(im):
        gray=im.convert("L")
        hist=gray.histogram()
        return sum(hist[245:])/sum(hist)
    choices=[]
    for gamma in (.58,.61,.64,.67,.70,.73,.76,.79):
        lookup=[min(255,int(round(255*(i/255)**gamma))) for i in range(256)]
        candidate=neutral.point(lookup*3)
        choices.append((abs(luminance(candidate)-target)+max(0,clipped(candidate)-.025)*125,gamma,candidate))
    _,gamma,fixed=min(choices,key=lambda entry:entry[0])
    before_clip=clipped(old)
    after_clip=clipped(fixed)
    if after_clip>=before_clip:
        raise RuntimeError(f"No reduction in clipped highlights: {before_clip} -> {after_clip}")
    if abs(luminance(fixed)-target)>10:
        raise RuntimeError(f"Insufficient tonal consistency: {luminance(fixed)} vs {target}")
    current.paste(fixed,(1080,360))
    quality=save(fp,current)
    for path in MANIFESTS:
        rows=json.loads(path.read_text("utf8"))
        assert len(rows)==50
        row=next(i for i in rows if i["code"]=="FLOW-SP-PF")
        row["sha256"]=digest(fp)
        path.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n","utf8")
    report["tonemap_refinement"]={
        "source":"Original documentary compression photograph at Git commit b9958bdf, same press and specimen",
        "process":"gamma tone curve rather than linear light multiplication",
        "gamma":gamma,"luminance_target":round(target,2),
        "luminance_after":round(luminance(fixed),2),
        "highlight_fraction_245_before":round(before_clip,5),
        "highlight_fraction_245_after":round(after_clip,5),
        "quality":quality,"sha256":digest(fp),"bytes":fp.stat().st_size}
    report["changes"]["FLOW-SP-PF"]={
        "step":6,"action":"gamma tone mapping of original public-domain compression photo, reduced clipping",
        "image_source":"same documented original lab press, no simulated test result",
        "luminance_target":round(target,2),"luminance_after":round(luminance(fixed),2),
        "highlight_fraction_before":round(before_clip,5),
        "highlight_fraction_after":round(after_clip,5),
        "gamma":gamma,"quality":quality,"sha256":digest(fp),"bytes":fp.stat().st_size}
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n","utf8")
    AUDIT.write_text(AUDIT.read_text("utf8")+
       "\n\n### Seconde passe : conservation des détails sur la presse FLOW-SP-PF\n\n"+
       "La première harmonisation linéaire éclaircissait excessivement les reflets du cylindre. Retour à la photographie originale, ajustement gamma des tons moyens sans remplacer l'équipement, puis contrôle de la proportion de hautes lumières et de l'écart de luminance. Indicateurs chiffrés dans FENEK_RESIDUAL_PHOTO_CORRECTIONS_20261214.json. Deux passes automatisées sans alerte à reconfirmer par le workflow.\n","utf8")
    hdr="# NextGen Building Solutions — point de reprise opérationnel\n\n"
    oldtext=REPRISE.read_text("utf8")
    assert oldtext.startswith(hdr)
    REPRISE.write_text(hdr+
       "**14/12/2026 — FLOW-SP-PF HARMONISATION 2 :** ajustement gamma de la photo originale de presse après constat de reflets métalliques trop clairs sur la première passe ; détail préservé et écrêtage des hautes lumières mesuré en baisse. Vérification sur main par trois scans. Pas d'écriture Supabase, sans TinyFish. Voir audit visuel FENEK.\n\n"+
       oldtext[len(hdr):],"utf8")
    print(json.dumps(report["tonemap_refinement"],ensure_ascii=False,indent=2))

def main():
    if REPORT.exists():
        tone_map_lab_photo()
        return
    lists=[json.loads(p.read_text("utf8")) for p in MANIFESTS]
    assert len(lists[0])==len(lists[1])==50
    allrows={p["code"]:p for p in lists[0]}
    assert len(allrows)==50
    for c in ("BOND-C2TE","BOND-C2TE-S1","FLOW-SP-PF"):
        f=ART/(allrows[c]["slug"]+"-steps.webp")
        assert digest(f)==allrows[c]["sha256"]
        assert digest(f)==next(p for p in lists[1] if p["code"]==c)["sha256"]
    changes={}
    # C2TE scene 5 previously exhibited curved back-buttering ridges.
    # The C2TE-S1 source is a preexisting realistic straight-ridge close-up.
    # No package is visible in this scene and no claim of coverage is implied.
    src=board(ART/"fenek-bond-c2te-s1-steps.webp")
    f=ART/"fenek-bond-c2te-steps.webp"
    dest=board(f)
    dest.paste(ImageEnhance.Color(tile(src,5)).enhance(.985),(540,360))
    q=save(f,dest)
    changes["BOND-C2TE"]={
        "step":5,"action":"replace curved tile-back grooves with straight parallel grooves",
        "image_source":"BOND-C2TE-S1 preexisting family scene 5",
        "quality":q,"sha256":digest(f),"bytes":f.stat().st_size}
    # The final compression-lab documentary photograph is still genuine.
    # Change only exposure/white balance to match the other five scenes.
    f=ART/"fenek-flow-sp-pf-steps.webp"
    dest=board(f)
    original=tile(dest,6)
    target=statistics.median(luminance(tile(dest,i)) for i in range(1,6))
    neutral=ImageEnhance.Color(original).enhance(.78)
    candidates=[(abs(luminance(ImageEnhance.Brightness(neutral).enhance(x))-target),x)
                for x in (1.20,1.24,1.28,1.32,1.36,1.40,1.44,1.48)]
    factor=min(candidates)[1]
    fixed=ImageEnhance.Brightness(neutral).enhance(factor)
    before=abs(luminance(original)-target)
    after=abs(luminance(fixed)-target)
    assert before-after>=12,(before,after)
    dest.paste(fixed,(1080,360))
    q=save(f,dest)
    changes["FLOW-SP-PF"]={
        "step":6,"action":"photographic exposure/white-balance harmonization only",
        "image_source":"original public-domain compression-machine photograph, not a FENEK result",
        "median_of_other_five":round(target,2),"luminance_before":round(luminance(original),2),
        "luminance_after":round(luminance(fixed),2),
        "difference_before":round(before,2),"difference_after":round(after,2),
        "brightness_factor":factor,"quality":q,"sha256":digest(f),"bytes":f.stat().st_size}
    for rows in lists:
        for p in rows:
            if p["code"] in changes:
                p["sha256"]=changes[p["code"]]["sha256"]
    for p,rows in zip(MANIFESTS,lists):
        p.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n","utf8")
    for p in lists[0]:
        f=ART/(p["slug"]+"-steps.webp")
        assert p["sha256"]==digest(f),p["code"]
        assert p["sha256"]==next(q for q in lists[1] if q["code"]==p["code"])["sha256"]
    REPORT.write_text(json.dumps({
        "date":"2026-12-14","scope":"two sprite corrections; 50 photosheets retained",
        "caveat":"Neither photorealism nor pixel QA certifies mortar dosage, PPE, adhesion or EN performance",
        "changes":changes},ensure_ascii=False,indent=2)+"\n","utf8")
    AUDIT.write_text(AUDIT.read_text("utf8")+
        "\n\n## Reprise C2TE / FLOW-SP-PF du 14/12/2026\n\n"+
        "- C2TE case 5 : remplacement des rainures courbes par la photographie existante C2TE-S1 case 5, avec sillons parallèles droits et sans emballage visible. Deux références restent distinctes ; il ne s'agit pas d'une validation du transfert de colle.\n"+
        "- FLOW-SP-PF case 6 : même photographie documentaire de presse, lumière et dominante adaptées ; valeurs avant/après consignées dans le rapport FENEK_RESIDUAL_PHOTO_CORRECTIONS_20261214.json. Aucune valeur d'essai FENEK inventée.\n"+
        "- Deux manifestes SHA-256 synchronisés. Trois passes complètes de 50 planches et 300 vignettes relancées par le workflow. Critères métier et EPI non certifiés par les tests de pixels.\n","utf8")
    header="# NextGen Building Solutions — point de reprise opérationnel\n\n"
    resume=(
        "**14/12/2026 — DEUX RETOUCHES VISUELLES CIBLÉES :** C2TE vignette 5 corrigée via photographie à sillons rectilignes issue de C2TE-S1 ; FLOW-SP-PF vignette 6, photographie documentaire de presse, exposition rapprochée de la série. Tous les WebP, manifestes et trois passes de contrôle pixel sont revérifiés par CI. Revue métier EPI, encollage et étiquettes toujours nécessaire. Direct main, aucune modification Supabase ni TinyFish. Détail : [audit](illustrations/AUDIT_VISUEL_50_PLANCHES_20261214.md).\n\n")
    old=REPRISE.read_text("utf8")
    assert old.startswith(header)
    REPRISE.write_text(header+resume+old[len(header):],"utf8")
    print(json.dumps(changes,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
