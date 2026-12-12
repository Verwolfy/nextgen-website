#!/usr/bin/env python3
"""Cloudflare Pages release candidate checks. Offline. Never publishes or reads secrets."""
from __future__ import annotations
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/"dist"
ROUTES={"version":1,"include":["/api/lead","/api/site-distrib/*"],"exclude":[]}


def check_release(root:Path=ROOT)->dict:
    dist=root/"dist"
    assert dist.is_dir(), "Run npm run build before release checks"
    node=(root/".node-version").read_text(encoding="utf-8").strip()
    assert node=="22.23.4", "Cloudflare Node version changed; update release checks and CI deliberately"
    source=json.loads((root/"public/_routes.json").read_text(encoding="utf-8"))
    built=json.loads((dist/"_routes.json").read_text(encoding="utf-8"))
    assert source==ROUTES and built==ROUTES, "Unexpected Cloudflare Function routing"
    assert (root/"functions/api/lead.js").is_file(), "Cloudflare Pages Function missing"
    for lang in ("fr","ar","en"):
        assert (dist/lang/"index.html").is_file(), "Localized build missing: "+lang
    assert json.loads((dist/"data/products.json").read_text(encoding="utf-8"))==[], (
        "No unapproved products may be published"
    )
    robots=(dist/"robots.txt").read_text(encoding="utf-8")
    assert "Allow: /" in robots and all(x.strip()!="Disallow: /" for x in robots.splitlines())
    assert (dist/"sitemap.xml").is_file(), "Missing public sitemap"
    headers=(dist/"_headers").read_text(encoding="utf-8")
    assert "/*" in headers.splitlines() and "  X-Content-Type-Options: nosniff" in headers
    for lang in ("fr","ar","en"):
        for area in ("admin","espace-distributeur","espace-pro"):
            assert f"/{lang}/{area}/*" in headers
    assert "Cache-Control: private, no-store" in headers
    from html.parser import HTMLParser
    class FormParser(HTMLParser):
        def __init__(self):
            super().__init__()
            self.form_ids=[]
            self.form_actions=[]
            self.private_workspace_hidden=False
        def handle_starttag(self,tag,attrs):
            attributes=dict(attrs)
            if tag=="form":
                self.form_ids.append(attributes.get("id"))
                self.form_actions.append(attributes.get("action"))
            if attributes.get("id")=="distrib-private-workspace":
                self.private_workspace_hidden="hidden" in attributes
    checked=0
    private_forms=0
    calculator_forms=0
    allowed_private_paths={f"{lang}/espace-distributeur/index.html" for lang in ("fr","ar","en")}
    allowed_calculator_paths={f"{lang}/calculateur/index.html" for lang in ("fr","ar","en")}
    for html in dist.rglob("*.html"):
        parser=FormParser()
        parser.feed(html.read_text(encoding="utf-8"))
        relative=html.relative_to(dist).as_posix()
        if relative in allowed_private_paths:
            # Four known draft/profile forms only inside a hidden authenticated
            # distributor workspace, never exposed for unauthenticated submission.
            assert parser.form_ids==[
                "distrib-draft-form", "distrib-shop-profile-form",
                "distrib-shop-location-form", "distrib-custom-form"
            ], "Unexpected distributor form: "+relative
            assert parser.private_workspace_hidden, (
                "Private distributor form is not gated behind workspace login: "+relative)
            private_forms+=len(parser.form_ids)
        elif relative in allowed_calculator_paths:
            assert parser.form_ids==["fenek-calc-form"], "Unexpected calculator form: "+relative
            assert parser.form_actions==[None], "Calculator must not submit visitor data"
            calculator_forms+=1
        else:
            assert not parser.form_ids, "Unexpected public HTML form: "+relative
        checked+=1
    assert checked>=42, "Not enough verified localized HTML pages"
    api=(root/"functions/api/lead.js").read_text(encoding="utf-8")
    assert "env?.NEXTGEN_LEADS_ENABLED !== 'true'" in api, "API fail-closed guard missing"
    return {"ready_for_pages_build":True,"deploy_performed":False,
            "catalogue_public":False,"forms_active":False,
            "private_draft_forms_checked":private_forms,
            "static_pages_checked":checked,"functions_routes":ROUTES["include"]}


def main()->None:
    print(json.dumps(check_release(),ensure_ascii=False,sort_keys=True))

if __name__=="__main__":
    main()
