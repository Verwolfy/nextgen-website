#!/usr/bin/env python3
"""Render 50 private FENEK SDS working dossiers as branded A4 HTML/PDF.

Uses the exact logo from supports/assets/Logo1.jpg and the FT's navy/green
identity. Never publish generated files to public/ or dist/. These are NOT
released or validated SDS and must not be used as worker safety guidance.
"""
from __future__ import annotations
import argparse
import base64
import html
import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
INPUT=ROOT/"supports/fds/dossiers-travail"
CATALOGUE=ROOT/"src/data/catalogue-projets.json"
HSE_MATRIX=ROOT/"supports/fds/matrice-hse-50.json"
STANDARD_NOTES=ROOT/"supports/fds/mentions-standards-reutilisables.json"
LOGO=ROOT/"supports/assets/Logo1.jpg"
FORBIDDEN=[ROOT/"public",ROOT/"dist",ROOT/"src"]
BANNER="BROUILLON FDS · NON VALIDÉ · NE PAS UTILISER COMME DOCUMENT DE SÉCURITÉ"

CSS=r"""
@page {
 size:A4 portrait;
 margin:18mm 14mm 16mm;
 @bottom-left {content:"NEXTGEN BUILDING SOLUTIONS · DOSSIER HSE INTERNE";font:7pt sans-serif;color:#627689}
 @bottom-right {content:"Page " counter(page) " / " counter(pages);font:7pt sans-serif;color:#627689}
}
*{box-sizing:border-box}
html,body{margin:0;font-family:"DejaVu Sans",Arial,sans-serif;font-size:9pt;line-height:1.45;color:#15324f}
.masthead{display:grid;grid-template-columns:30mm 1fr 19mm;align-items:center;gap:8mm;border-bottom:3px solid #0d335a;padding-bottom:5mm;margin-bottom:5mm}
.brand-logo{display:block;max-height:18mm;max-width:30mm;object-fit:contain}
.brand-name{font-weight:900;font-size:15pt;letter-spacing:.3px;color:#0d335a}
.slant{border-left:7px solid #07965b;border-right:7px solid #0d335a;height:15mm;transform:skew(-16deg)}
.titlebar{background:#0d335a;color:#fff;border-left:5px solid #07965b;padding:9px 13px;font-size:15pt;font-weight:800}
.product{border:1px solid #dbe6e9;background:#f3f7f8;padding:12px 14px;margin:8px 0 11px;border-radius:4px}
.product h1{font-size:16pt;color:#0d335a;line-height:1.2;margin:0 0 3px}
.identity{color:#55728a;font-size:8pt}
.identity strong{color:#0d335a}
.restricted{background:#fff4eb;border:1px solid #e0bca4;color:#8c4c18;padding:9px 12px;font-weight:800;font-size:8.8pt;margin:10px 0}
h2{font-size:10pt;color:#fff;background:#0d335a;border-left:4px solid #07965b;padding:7px 9px;margin:11px 0 6px;break-after:avoid}
p{margin:5px 0 8px;white-space:pre-wrap;overflow-wrap:anywhere}
section{break-inside:avoid-page}
.standard-note{margin:7px 0 9px;padding:10px 12px;border-left:3px solid #0d335a;background:#f3f6f9;font-size:8.1pt}
.standard-note strong{color:#0d335a}
.standard-note p{margin:5px 0}
.standard-note .scope{color:#496274;font-size:7.5pt}
.investigation{margin:8px 0;padding:10px 12px;border-left:3px solid #07965b;background:#eff6f3;font-size:8.2pt}
.investigation strong{color:#075944}
.investigation p{margin:3px 0}
.muted{color:#587080}
.source{background:#edf4f1;border-left:3px solid #07965b;padding:8px 10px;margin-top:12px;font-size:8pt}
ul{margin:4px 0 10px;padding-left:20px}
li{margin:5px 0}
.checkbox{color:#0d335a}
.summary{font-size:8pt;color:#405970}
.no-qr{border-top:1px solid #d3dfe3;padding-top:9px;color:#647789;font-size:8pt}
"""
def parse_dossier(path:Path):
    title=""
    sections=[]
    head=[]
    for raw in path.read_text(encoding="utf-8").splitlines():
        line=raw.strip()
        if line.startswith("# "):title=line[2:]
        elif line.startswith("## "):
            parts=line[3:]
            sections.append([parts,[]])
        elif sections:sections[-1][1].append(line)
        else:head.append(line)
    return title,head,sections

def para(lines:list[str])->str:
    chunks=[]
    for line in lines:
        if not line:continue
        if line.startswith("- "):
            chunks.append('<p class="summary">'+html.escape(line[2:])+'</p>')
        elif line.startswith("> "):
            chunks.append('<p class="restricted">'+html.escape(line[2:])+'</p>')
        else:
            clean=line.replace("**","").replace("`","")
            chunks.append("<p>"+html.escape(clean)+"</p>")
    return "\n".join(chunks)

def render(product:dict, logo_data:str, dossier:Path, hse:dict, standard_notes:dict)->str:
    _,head,sections=parse_dossier(dossier)
    parts=[]
    for heading,lines in sections:
        if heading=="Liste de levée des réserves":
            li="".join('<li>'+html.escape(x.removeprefix("- [ ] ").strip())+"</li>"
                       for x in lines if x.startswith("- [ ] "))
            parts.append("<section><h2>"+html.escape(heading)+"</h2><ul>"+li+"</ul></section>")
        else:
            match=re.match(r"^(\d+)\.",heading)
            number=int(match.group(1)) if match else -1
            key={3:"verification_rubrique_3",8:"verification_rubrique_8",9:"verification_rubrique_9"}.get(number)
            audit=("<div class='investigation'><strong>Points FENEK à instruire (non qualifiés) :</strong><p>"
                   +html.escape(hse[key])+"</p></div>") if key else ""
            standard=standard_notes.get(str(number))
            note=(
                "<div class='standard-note'><strong>Socle rédactionnel commun — "
                +html.escape(standard["title"])+"</strong><p>"
                +html.escape(standard["text"])+"</p>"
                "<p class='scope'>Information générale / question de conformité : "
                "ne remplace pas l'évaluation des risques de la formule FENEK.</p></div>"
            ) if standard else ""
            parts.append("<section><h2>"+html.escape(heading)+"</h2>"+para(lines)+audit+note+"</section>")
    desc=html.escape(product["contenu"]["fr"]["accroche"])
    packs=html.escape(", ".join(p["format"] for p in product["conditionnements"]))
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>{html.escape(product['nom'])} – Dossier FDS interne</title><style>{CSS}</style></head>
<body><header class="masthead"><img class="brand-logo" src="data:image/jpeg;base64,{logo_data}" alt="Logo officiel NextGen"/>
<div class="brand-name">NEXTGEN BUILDING<br/>SOLUTIONS</div><div class="slant" aria-hidden="true"></div></header>
<div class="titlebar">FICHE DE DONNÉES DE SÉCURITÉ</div>
<div class="product"><h1>{html.escape(product['nom'])}</h1><div>{desc}</div>
<p class="identity"><strong>Référence : </strong>{html.escape(product['code'])} &nbsp; <strong>Gamme : </strong>{html.escape(product['gamme'].upper())}</p>
<p class="identity"><strong>Conditionnement(s) catalogue : </strong>{packs}</p></div>
<div class="restricted">{BANNER}<br/>Document préparatoire à 16 rubriques, non utilisable sur chantier.</div>
{''.join(parts)}
<div class="no-qr">NextGen Building Solutions · HSE / qualité · sans numéro de révision officiel · sans QR de validation</div>
</body></html>"""

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--output",type=Path,default=ROOT/"supports/fds/dossiers-rendus-prives")
    ap.add_argument("--pdf",action="store_true",help="Export PDF with WeasyPrint, as well as HTML.")
    args=ap.parse_args()
    out=args.output.resolve()
    if any(out==f or f in out.parents for f in FORBIDDEN):
        raise SystemExit("REFUS: fichiers FDS non validés interdits sous public/, dist/ et src/")
    if not LOGO.is_file():raise SystemExit("Official logo missing")
    data=json.loads(CATALOGUE.read_text(encoding="utf-8"))
    assert len(data)==50 and len({p["code"] for p in data})==50
    matrix=json.loads(HSE_MATRIX.read_text(encoding="utf-8"))
    hse={p["code"]:p for p in matrix["products"]}
    assert len(hse)==50 and set(hse)=={p["code"] for p in data}
    assert all(not p["classification_confirmee"] and not p["formulation_confirmee"]
               for p in hse.values()),"Working files must not claim verified formulations"
    standard_payload=json.loads(STANDARD_NOTES.read_text(encoding="utf-8"))
    notes=standard_payload["rubriques"]
    assert set(notes)=={str(i) for i in range(1,17)}
    assert all(entry["status"] in {"documentable","reserve","precaution_generale"}
               for entry in notes.values())
    logo=base64.b64encode(LOGO.read_bytes()).decode("ascii")
    if args.pdf:
        from weasyprint import HTML
    out.mkdir(parents=True,exist_ok=True)
    for product in data:
        source=INPUT/(product["code"].lower()+".md")
        if not source.is_file():raise SystemExit(f"Dossier missing: {source}")
        markup=render(product,logo,source,hse[product["code"]],notes)
        dest=out/(product["code"].lower()+".html")
        dest.write_text(markup,encoding="utf-8")
        if args.pdf:
            pdf=out/(product["code"].lower()+".pdf")
            HTML(string=markup,base_url=ROOT.as_uri()+"/").write_pdf(pdf)
            if not pdf.read_bytes().startswith(b"%PDF-"):
                raise SystemExit("Invalid PDF "+str(pdf))
    print(f"50 working SDS dossiers generated in {out}"+(" (HTML + PDF)" if args.pdf else " (HTML)"))

if __name__=="__main__":
    main()
