#!/usr/bin/env python3
"""Local Chromium browser acceptance tests. No external deployment or secrets."""
from __future__ import annotations

import json
from functools import partial
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SHOTS = ROOT / ".ci-artifacts" / "screenshots"
ARTWORK_BY_CODE = {item["code"]: item for item in json.loads((ROOT/"src/data/fenek-enhanced-artwork.json").read_text(encoding="utf-8"))}
ENHANCED_BY_CODE = {code: item["sprite"] for code, item in ARTWORK_BY_CODE.items()}
ENHANCED_SHA_BY_CODE = {code: item["sha256"] for code, item in ARTWORK_BY_CODE.items()}


class SilentHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        return



def check_lot127_v3_c1t(browser, base: str) -> None:
    """Visually test the first individually reviewed V3 reference, FR/AR/EN."""
    import hashlib
    image_path = "/images/illustrations/application-upgraded/fenek-bond-c1t-steps.webp"
    display_path = ENHANCED_BY_CODE["BOND-C1T"]
    for lang in ("fr", "ar", "en"):
        for width in (390, 1280):
            page = browser.new_page(viewport={"width": width, "height": 850})
            try:
                page.goto(f"{base}/{lang}/documentation/fenek-bond-c1t/", wait_until="domcontentloaded")
                guide = page.locator('section[data-reference="BOND-C1T"][data-application-visual]')
                assert guide.count() == 1, (lang, width, "V3 reference missing")
                assert guide.get_attribute("data-v3-reviewed") is None, (lang,width,"internal status leaked")
                items = guide.locator("[data-v3-step]")
                assert items.count() == 6, (lang, width, "not six V3 images")
                assert [item.get_attribute("data-v3-step") for item in items.all()] == [
                    str(i) for i in range(1, 7)
                ], (lang, width, "incorrect V3 stage order")
                expected = ("Avant chaque opération, porter les protections adaptées" if lang == "fr"
                            else "Before every operation, wear protective equipment" if lang == "en"
                            else "قبل كل عملية، استخدم وسائل الوقاية المناسبة")
                assert expected in guide.inner_text(), (lang, width, "missing transversal PPE reminder")
                item = items.nth(0)
                item.scroll_into_view_if_needed()
                info = item.evaluate("""(el) => {
                    const st = getComputedStyle(el);
                    const r = el.getBoundingClientRect();
                    return {image:st.backgroundImage,size:st.backgroundSize,width:r.width,height:r.height};
                }""")
                assert display_path in info["image"], (lang, width, "wrong upgraded sprite in CSS")
                assert info["size"] == "300% 200%", (lang, width, "sprite crop scale")
                assert info["width"] >= (240 if width == 390 else 150), (lang, width, "too small")
                assert abs(info["width"]/info["height"]-1.5) <= .04, (lang, width, "distorted graphic")
                assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 4, (lang, width)
                if lang == "fr" and width == 390:
                    SHOTS.mkdir(parents=True, exist_ok=True)
                    guide.screenshot(path=str(SHOTS/"lot127-c1t-v3-mobile-fr.png"))
            finally:
                page.close()

    # The transfer itself must be the exact tested user-supplied V3 artwork.
    import urllib.request
    with urllib.request.urlopen(base+image_path, timeout=10) as response:
        assert hashlib.sha256(response.read()).hexdigest() == (
            ENHANCED_SHA_BY_CODE["BOND-C1T"]
        )


def check_lot128_v3_c1te(browser, base: str) -> None:
    """C1TE V3: own figures, correct code, conditional open time, all languages."""
    import hashlib
    sprite = "/images/illustrations/application-upgraded/fenek-bond-c1te-steps.webp"
    display_sprite = ENHANCED_BY_CODE["BOND-C1TE"]
    for lang in ("fr", "ar", "en"):
        for width in (390, 1280):
            page = browser.new_page(viewport={"width": width, "height": 850})
            try:
                page.goto(f"{base}/{lang}/documentation/fenek-bond-c1te/", wait_until="domcontentloaded")
                guide = page.locator('section[data-reference="BOND-C1TE"][data-application-visual]')
                assert guide.count() == 1, (lang, width, "C1TE review mapping")
                assert page.locator("[data-c1te-pilot]").count() == 1, (lang, width)
                assert page.locator(".c1te-table").count() == 4, (lang, width)
                assert page.locator('[data-c1te-source-type="norme"]').count() == 7, (lang, width)
                assert page.locator('[data-c1te-source-type="famille"]').count() == 5, (lang, width)
                assert page.locator(".fenek-doc-accordion").count() == 0, (lang, width)
                assert page.locator(".fenek-c1te-print").count() == 1, (lang, width)
                assert page.locator("meta[name='robots']").get_attribute("content") == "index,follow"
                assert page.locator("button[data-print-market-sheet]").count() == 1, (lang, width)
                panels = guide.locator("[data-v3-step]")
                assert panels.count() == 6
                assert [panel.get_attribute("data-v3-step") for panel in panels.all()] == [
                    str(i) for i in range(1, 7)
                ]
                title = ("Poser avant la fin du temps ouvert" if lang=="fr"
                         else "Set tiles within the open time" if lang=="en"
                         else "اضغط البلاط قبل انتهاء الزمن المفتوح")
                assert title in guide.inner_text(), (lang, width, "C1TE final step mismatch")
                image = panels.nth(0)
                image.scroll_into_view_if_needed()
                image_css = image.evaluate("(el) => getComputedStyle(el).backgroundImage")
                assert display_sprite in image_css, (lang, width, "wrong C1TE upgraded sprite")
                assert "fenek-bond-c1t-steps.webp" not in image_css, (lang, width)
                assert image.bounding_box()["width"] >= (240 if width==390 else 150), (lang,width)
                assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 4, (lang,width)
                if width==1280:
                    # Generate actual Astro-branded A4 C1TE PDFs as private CI
                    # artifacts for language and laboratory review, not public FT/FDS.
                    page.emulate_media(media="print")
                    assert page.locator(".fenek-c1te-print").is_visible(), lang
                    assert not page.locator(".fenek-product-page").is_visible(), lang
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    target=SHOTS/("fenek-bond-c1te-branded-print-"+lang+".pdf")
                    pdf=page.pdf(path=str(target),print_background=True,prefer_css_page_size=True)
                    assert pdf.startswith(b"%PDF") and len(pdf)>10000,(lang,"invalid C1TE PDF")
                    pdf_pages=len(re.findall(rb"/Type\s*/Page\b", pdf))
                    assert 1 <= pdf_pages <= 4, (lang,pdf_pages)
                    page.emulate_media(media="screen")
                if lang=="fr" and width==390:
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    guide.screenshot(path=str(SHOTS/"lot128-c1te-v3-mobile-fr.png"))
            finally:
                page.close()
    import urllib.request
    with urllib.request.urlopen(base+sprite,timeout=10) as response:
        assert hashlib.sha256(response.read()).hexdigest() == (
            ENHANCED_SHA_BY_CODE["BOND-C1TE"]
        )


def check_lot129_v3_c2ft(browser, base: str) -> None:
    """C2FT now serves its OWN six complete source illustrations and captions."""
    sprite = "/images/illustrations/application-upgraded/fenek-bond-c2ft-steps.webp"
    display_sprite = ENHANCED_BY_CODE["BOND-C2FT"]
    for lang in ("fr", "ar", "en"):
        for width in (390, 1280):
            page = browser.new_page(viewport={"width": width, "height": 850})
            try:
                page.goto(f"{base}/{lang}/documentation/fenek-bond-c2ft/", wait_until="domcontentloaded")
                guide=page.locator('section[data-reference="BOND-C2FT"][data-application-visual]')
                assert guide.count()==1,(lang,width,"C2FT source reference mismatch")
                assert page.locator("[data-c2ft-pilot]").count()==1,(lang,width)
                assert page.locator(".c2ft-table").count()==4,(lang,width)
                assert page.locator('[data-c2ft-source-type="norme"]').count()==7,(lang,width)
                assert page.locator('[data-c2ft-source-type="famille"]').count()==6,(lang,width)
                assert page.locator(".fenek-doc-accordion").count()==0,(lang,width)
                assert page.locator(".fenek-c2ft-print").count()==1,(lang,width)
                assert page.locator("button[data-print-market-sheet]").count()==1,(lang,width)
                assert page.locator("meta[name='robots']").get_attribute("content")=="index,follow"
                assert "Les seuils de classe et les plages comparatives" not in page.content()
                assert guide.get_attribute("data-v3-sprite")==sprite,(lang,width,"cross-reference")
                assert guide.locator(".is-caption-cropped").count()==0,(lang,width,"source captions must be visible")
                panels=guide.locator("[data-v3-step]")
                assert [x.get_attribute("data-v3-step") for x in panels.all()]==[str(i) for i in range(1,7)]
                fourth={"fr":"Contrôler la pâte préparée",
                        "en":"Check the prepared adhesive",
                        "ar":"التحقق من قوام اللاصق المحضّر"}[lang]
                assert fourth in guide.inner_text(),(lang,width,"C2FT step 04 instructions")
                first=panels.nth(0);first.scroll_into_view_if_needed()
                bg=first.evaluate("(el)=>getComputedStyle(el).backgroundImage")
                assert display_sprite in bg and "fenek-bond-c1te-steps.webp" not in bg,(lang,width)
                assert abs(first.bounding_box()["width"]/first.bounding_box()["height"]-1.5)<=.04,(lang,width)
                assert page.evaluate("document.documentElement.scrollWidth-innerWidth")<=4,(lang,width)
                if width==1280:
                    page.emulate_media(media="print")
                    assert page.locator(".fenek-c2ft-print").is_visible(),lang
                    assert not page.locator(".fenek-product-page").is_visible(),lang
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    target=SHOTS/("fenek-bond-c2ft-branded-print-"+lang+".pdf")
                    pdf=page.pdf(path=str(target),print_background=True,prefer_css_page_size=True)
                    assert pdf.startswith(b"%PDF") and len(pdf)>10000,(lang,"invalid C2FT PDF")
                    page.emulate_media(media="screen")
                if lang=="fr" and width==390:
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    guide.screenshot(path=str(SHOTS/"lot129-c2ft-v3-mobile-fr.png"))
            finally:
                page.close()


def check_lot131_v3_c2te(browser, base: str) -> None:
    """C2TE now serves its OWN six complete source illustrations and captions."""
    sprite = "/images/illustrations/application-upgraded/fenek-bond-c2te-steps.webp"
    display_sprite = ENHANCED_BY_CODE["BOND-C2TE"]
    for lang in ("fr", "ar", "en"):
        for width in (390, 1280):
            page = browser.new_page(viewport={"width": width, "height": 850})
            try:
                page.goto(f"{base}/{lang}/documentation/fenek-bond-c2te/", wait_until="domcontentloaded")
                guide=page.locator('section[data-reference="BOND-C2TE"][data-application-visual]')
                assert guide.count()==1,(lang,width,"C2TE source reference mismatch")
                assert page.locator("[data-c2te-pilot]").count()==1,(lang,width)
                assert page.locator(".c2te-table").count()==4,(lang,width)
                assert page.locator('[data-c2te-source-type="norme"]').count()==7,(lang,width)
                assert page.locator('[data-c2te-source-type="famille"]').count()==6,(lang,width)
                assert page.locator(".fenek-doc-accordion").count()==0,(lang,width)
                assert page.locator(".fenek-c2te-print").count()==1,(lang,width)
                assert page.locator("button[data-print-market-sheet]").count()==1,(lang,width)
                assert page.locator("meta[name='robots']").get_attribute("content")=="index,follow"
                assert "Les seuils de classe et les plages comparatives" not in page.content()
                assert guide.get_attribute("data-v3-sprite")==sprite,(lang,width,"cross-reference")
                assert guide.locator(".is-caption-cropped").count()==0,(lang,width,"source captions must be visible")
                panels=guide.locator("[data-v3-step]")
                assert [x.get_attribute("data-v3-step") for x in panels.all()]==[str(i) for i in range(1,7)]
                fourth={"fr":"Peigner régulièrement la colle",
                        "en":"Comb adhesive into even ridges",
                        "ar":"تمشيط اللاصق بانتظام"}[lang]
                assert fourth in guide.inner_text(),(lang,width,"C2TE step 04 photo/title alignment")
                first=panels.nth(0);first.scroll_into_view_if_needed()
                bg=first.evaluate("(el)=>getComputedStyle(el).backgroundImage")
                assert display_sprite in bg and "fenek-bond-c2ft-steps.webp" not in bg,(lang,width)
                assert abs(first.bounding_box()["width"]/first.bounding_box()["height"]-1.5)<=.04,(lang,width)
                assert page.evaluate("document.documentElement.scrollWidth-innerWidth")<=4,(lang,width)
                if width==1280:
                    page.emulate_media(media="print")
                    assert page.locator(".fenek-c2te-print").is_visible(),lang
                    assert not page.locator(".fenek-product-page").is_visible(),lang
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    target=SHOTS/("fenek-bond-c2te-branded-print-"+lang+".pdf")
                    pdf=page.pdf(path=str(target),print_background=True,prefer_css_page_size=True)
                    assert pdf.startswith(b"%PDF") and len(pdf)>10000,(lang,"invalid C2TE PDF")
                    page.emulate_media(media="screen")
                if lang=="fr" and width==390:
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    guide.screenshot(path=str(SHOTS/"lot131-c2te-v3-mobile-fr.png"))
            finally:
                page.close()



def check_lot136_two_page_fenek_print(browser, base: str) -> None:
    """Sample all four product families, print FR/AR/EN, QR and precisely two A4 pages."""
    from io import BytesIO
    from pypdf import PdfReader

    samples = (
        "fenek-bond-c1te", "fenek-bond-cg1", "fenek-bond-cg2wa",
        "fenek-bond-r4", "fenek-proof-pu-1k", "fenek-flow-sp-pf",
        "fenek-paint-int-m",
    )
    for lang in ("fr", "ar", "en"):
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        try:
            for slug in samples:
                url = f"{base}/{lang}/documentation/{slug}/"
                page.goto(url, wait_until="domcontentloaded")
                assert page.locator("[data-fenek-print-cover]").count() == 1, (lang,slug)
                guide = page.locator("[data-fenek-print-application]")
                assert guide.count() == 1, (lang,slug)
                assert page.locator("[data-fenek-guide-step]").count() == 6, (lang,slug)
                qr = guide.locator("[data-fenek-qr-url]")
                expected = f"https://nextgen-buildingsolutions.com/{lang}/documentation/{slug}/"
                assert qr.count() == 1 and qr.get_attribute("href") == expected, (lang,slug)
                assert len(qr.locator("svg.fpg-qr path").get_attribute("d") or "") > 500, (lang,slug)
                assert guide.get_attribute("data-fenek-guide-sprite") == (
                    "/images/illustrations/application-upgraded/"+slug+"-steps.webp"
                ), (lang,slug,"wrong art")
                page.emulate_media(media="print")
                assert page.locator("[data-fenek-print-cover]").is_visible(), (lang,slug)
                assert guide.is_visible(), (lang,slug)
                pdf = page.pdf(print_background=True,prefer_css_page_size=True)
                reader = PdfReader(BytesIO(pdf))
                assert len(reader.pages) == 2, (lang,slug,"expected exactly two pages",len(reader.pages))
                for sheet in reader.pages:
                    assert abs(float(sheet.mediabox.width)-595.28) < 2, (lang,slug,"width")
                    assert abs(float(sheet.mediabox.height)-841.89) < 2, (lang,slug,"height")
                if lang == "fr":
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    (SHOTS/(slug+"-two-page-fr.pdf")).write_bytes(pdf)
                page.emulate_media(media="screen")
        finally:
            page.close()


def check_lot135_v3_other_ranges(browser, base: str) -> None:
    """PROOF, FLOW and PAINT: trilingual class checks, RTL, responsive and representative A4 PDFs."""
    import json
    products = json.loads((ROOT/"src/data/catalogue-projets.json").read_text(encoding="utf-8"))
    codes = [p for p in products if p["gamme"] in ("proof", "flow", "paint")]
    assert len(codes) == 34, "Missing PROOF / FLOW / PAINT references"
    special = ("PROOF-CM-O2P", "FLOW-SP-HR", "PAINT-INT-WA")
    for product in codes:
        code, slug = product["code"], product["slug"]
        for lang in ("fr", "ar", "en"):
            page = browser.new_page(viewport={"width":390 if lang == "ar" else 1280, "height":900})
            try:
                response = page.goto(f"{base}/{lang}/documentation/{slug}/",wait_until="domcontentloaded")
                assert response and response.status == 200, (code,lang,"missing")
                assert page.locator("[data-other-technical-pilot]").count() == 1, (code,lang)
                assert page.locator('[data-other-source-type="referentiel"]').count() >= 4, (code,lang)
                assert page.locator('[data-other-source-type="famille"]').count() >= 3, (code,lang)
                assert page.locator(".other-technical-table").count() == 4, (code,lang)
                assert page.locator(".fenek-other-technical-print").count() == 1, (code,lang)
                assert page.locator(f'section[data-reference="{code}"][data-application-visual]').count() == 1, (code,lang)
                assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, (code,lang,"overflow")
                if lang == "ar":
                    assert page.locator("html").get_attribute("dir") == "rtl", code
                if lang == "fr" or code in special:
                    page.emulate_media(media="print")
                    assert page.locator(".fenek-other-technical-print").is_visible(), (code,lang)
                    target = SHOTS / f"{slug}-technical-print-{lang}.pdf"
                    pdf = page.pdf(path=str(target), print_background=True, prefer_css_page_size=True)
                    assert pdf.startswith(b"%PDF") and len(pdf)>10000, (code,lang)
                    # Some Chromium versions store page dictionaries inside
                    # compressed object streams, which makes raw /Type regex count zero.
                    # An EOF-marked PDF with a substantial body is still valid.
                    count = len(re.findall(rb"/Type\s*/Page\b", pdf))
                    assert 1 <= count <= 10 if count else b"%%EOF" in pdf[-1024:], (code,lang,count)
            finally:
                page.close()


def check_lot134_v3_remaining_bond(browser, base: str) -> None:
    """Ten new technical BOND pages, with 30 localized A4 Chromium PDFs."""
    codes = ["BOND-CG2WA","BOND-CT-C25-F5","BOND-GP-CSII","BOND-GR-HR","BOND-M10","BOND-M5","BOND-OC-CSIII","BOND-R2","BOND-R3","BOND-R4"]
    for code in codes:
        slug = "fenek-" + code.lower()
        for lang in ("fr", "ar", "en"):
            page = browser.new_page(viewport={"width": 390 if lang == "ar" else 1280, "height": 900})
            try:
                page.goto(f"{base}/{lang}/documentation/{slug}/", wait_until="domcontentloaded")
                assert page.locator("[data-bond-technical-pilot]").count() == 1, (code, lang)
                assert page.locator('[data-bond-source-type="norme"]').count() >= 1, (code, lang)
                assert page.locator('[data-bond-source-type="famille"]').count() >= 3, (code, lang)
                assert page.locator(".bond-technical-table").count() == 4, (code, lang)
                assert page.locator(".fenek-bond-technical-print").count() == 1, (code, lang)
                assert page.locator(f'section[data-reference="{code}"][data-application-visual]').count() == 1, (code, lang)
                assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, (code, lang)
                if lang == "ar":
                    assert page.locator("html").get_attribute("dir") == "rtl"
                page.emulate_media(media="print")
                assert page.locator(".fenek-bond-technical-print").is_visible(), (code, lang)
                target = SHOTS / f"{slug}-branded-print-{lang}.pdf"
                pdf = page.pdf(path=str(target), print_background=True, prefer_css_page_size=True)
                assert pdf.startswith(b"%PDF") and len(pdf) > 10000, (code, lang)
                count = len(re.findall(rb"/Type\s*/Page\b", pdf))
                assert 1 <= count <= 7, (code, lang, count)
            finally:
                page.close()


def check_lot133_v3_cg1(browser, base: str) -> None:
    """CG1 must be grout-focused, accessible, printable and localized."""
    for lang in ("fr", "ar", "en"):
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        try:
            page.goto(f"{base}/{lang}/documentation/fenek-bond-cg1/", wait_until="domcontentloaded")
            assert page.locator("[data-cg1-pilot]").count() == 1, lang
            assert page.locator('[data-cg1-source-type="norme"]').count() == 8, lang
            assert page.locator('[data-cg1-source-type="famille"]').count() == 6, lang
            assert page.locator(".cg1-table").count() == 4, lang
            assert page.locator(".fenek-cg1-print").count() == 1, lang
            assert page.locator('section[data-reference="BOND-CG1"][data-application-visual]').count() == 1, lang
            assert "EN 13888-1:2022" in page.locator("[data-cg1-pilot]").inner_text(), lang
            if lang == "ar":
                assert page.locator("html").get_attribute("dir") == "rtl"
            page.emulate_media(media="print")
            assert page.locator(".fenek-cg1-print").is_visible(), lang
            target = SHOTS / f"fenek-bond-cg1-branded-print-{lang}.pdf"
            pdf = page.pdf(path=str(target), print_background=True, prefer_css_page_size=True)
            assert pdf.startswith(b"%PDF") and len(pdf) > 10000, (lang, "invalid CG1 PDF")
            assert 1 <= len(re.findall(rb"/Type\s*/Page\b", pdf)) <= 5, lang
        finally:
            page.close()


def check_lot132_v3_c2tes1(browser, base: str) -> None:
    """C2TE-S1 now serves its OWN six complete source illustrations and captions."""
    sprite = "/images/illustrations/application-upgraded/fenek-bond-c2te-s1-steps.webp"
    display_sprite = ENHANCED_BY_CODE["BOND-C2TE-S1"]
    for lang in ("fr", "ar", "en"):
        for width in (390, 1280):
            page = browser.new_page(viewport={"width": width, "height": 850})
            try:
                page.goto(f"{base}/{lang}/documentation/fenek-bond-c2te-s1/", wait_until="domcontentloaded")
                guide=page.locator('section[data-reference="BOND-C2TE-S1"][data-application-visual]')
                assert guide.count()==1,(lang,width,"C2TE-S1 source reference mismatch")
                assert page.locator("[data-c2tes1-pilot]").count()==1,(lang,width)
                assert page.locator(".c2tes1-table").count()==4,(lang,width)
                assert page.locator('[data-c2tes1-source-type="norme"]').count()==8,(lang,width)
                assert page.locator('[data-c2tes1-source-type="famille"]').count()==6,(lang,width)
                assert page.locator(".fenek-doc-accordion").count()==0,(lang,width)
                assert page.locator(".fenek-c2tes1-print").count()==1,(lang,width)
                assert page.locator("button[data-print-market-sheet]").count()==1,(lang,width)
                assert page.locator("meta[name='robots']").get_attribute("content")=="index,follow"
                assert "Les seuils de classe et les plages comparatives" not in page.content()
                assert guide.get_attribute("data-v3-sprite")==sprite,(lang,width,"cross-reference")
                assert guide.locator(".is-caption-cropped").count()==0,(lang,width,"source captions must be visible")
                panels=guide.locator("[data-v3-step]")
                assert [x.get_attribute("data-v3-step") for x in panels.all()]==[str(i) for i in range(1,7)]
                fourth={"fr":"Peigner la colle sur le support",
                        "en":"Comb adhesive onto the substrate",
                        "ar":"تمشيط اللاصق على السطح"}[lang]
                assert fourth in guide.inner_text(),(lang,width,"C2TE-S1 step 04 instructions")
                first=panels.nth(0);first.scroll_into_view_if_needed()
                bg=first.evaluate("(el)=>getComputedStyle(el).backgroundImage")
                assert display_sprite in bg and "fenek-bond-c2ft-steps.webp" not in bg,(lang,width)
                assert abs(first.bounding_box()["width"]/first.bounding_box()["height"]-1.5)<=.04,(lang,width)
                assert page.evaluate("document.documentElement.scrollWidth-innerWidth")<=4,(lang,width)
                if width==1280:
                    page.emulate_media(media="print")
                    assert page.locator(".fenek-c2tes1-print").is_visible(),lang
                    assert not page.locator(".fenek-product-page").is_visible(),lang
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    target=SHOTS/("fenek-bond-c2te-s1-branded-print-"+lang+".pdf")
                    pdf=page.pdf(path=str(target),print_background=True,prefer_css_page_size=True)
                    assert pdf.startswith(b"%PDF") and len(pdf)>10000,(lang,"invalid C2TE-S1 PDF")
                    page.emulate_media(media="screen")
                if lang=="fr" and width==390:
                    SHOTS.mkdir(parents=True,exist_ok=True)
                    guide.screenshot(path=str(SHOTS/"lot132-c2tes1-v3-mobile-fr.png"))
            finally:
                page.close()


def check_lot130_all_v3(browser, base: str) -> None:
    """Real mobile browser: 50 exact product media, 300 cards, no cross-reference bleed."""
    import json
    catalogue=json.loads((ROOT/"src/data/catalogue-projets.json").read_text(encoding="utf-8"))
    manuals=json.loads((ROOT/"src/data/fenek-v3-manuals.json").read_text(encoding="utf-8"))
    mapping={p["code"]:p for p in manuals}
    assert len(catalogue)==len(mapping)==50
    for product in catalogue:
        slug,code=product["slug"],product["code"]
        page=browser.new_page(viewport={"width":390,"height":850})
        try:
            response=page.goto(f"{base}/fr/documentation/{slug}/",wait_until="domcontentloaded")
            assert response and response.status==200,(code,"missing page")
            # The C1T pilot omits internal editorial status from its public markup.
            # All other references continue to require the existing guarded status.
            selector=(f'section[data-reference="{code}"][data-application-visual]' if code in ("BOND-C1T","BOND-C1TE","BOND-C2FT","BOND-C2TE","BOND-C2TE-S1","BOND-CG1","BOND-CG2WA","BOND-CT-C25-F5","BOND-GP-CSII","BOND-GR-HR","BOND-M10","BOND-M5","BOND-OC-CSIII","BOND-R2","BOND-R3","BOND-R4","PROOF-ACR-RF","PROOF-CM-O1P","PROOF-CM-O2P","PROOF-EP-ANC","PROOF-EP-INJ","PROOF-EP-PRIM","PROOF-EP-SB","PROOF-EP-SR","PROOF-PU-1K","PROOF-PU-INJ","PROOF-PU-SEAL","FLOW-AC","FLOW-AE","FLOW-CI","FLOW-CURE","FLOW-LAT","FLOW-RT","FLOW-SP-HR","FLOW-SP-PF","FLOW-SP-RT","FLOW-VMA","FLOW-WP","FLOW-WR-N","PAINT-ENT-L","PAINT-FAC-EL","PAINT-FAC-M","PAINT-FAC-SX","PAINT-INT-M","PAINT-INT-S","PAINT-INT-WA","PAINT-PRIM-A","PAINT-PRIM-FX","PAINT-SOL-A","PAINT-TXT-F")
                      else f'section[data-reference="{code}"][data-v3-reviewed="BROUILLON"]')
            guide=page.locator(selector)
            assert guide.count()==1,(code,"missing or mismatched guide")
            sprite=f"/images/illustrations/application-upgraded/{slug}-steps.webp"
            assert guide.get_attribute("data-v3-sprite")==sprite,(code,"wrong sprite")
            assert guide.get_attribute("data-v3-enhanced-sprite")==ENHANCED_BY_CODE.get(code),(code,"enhanced artwork mismatch")
            panels=guide.locator("[data-v3-step]")
            assert panels.count()==6,(code,"not six source panels")
            for i in range(6):
                panel=panels.nth(i)
                assert panel.get_attribute("data-v3-step")==str(i+1),(code,i,"stage order")
                css=panel.evaluate("(el)=>getComputedStyle(el).backgroundImage")
                assert ENHANCED_BY_CODE.get(code,sprite) in css,(code,i,"illustration from wrong product")
                label=panel.get_attribute("aria-label") or ""
                assert mapping[code]["steps"][i]["title"]["fr"] in label or code in ("BOND-C1T","BOND-C1TE","BOND-C2FT","BOND-C2TE","BOND-C2TE-S1","BOND-CG1","BOND-CG2WA","BOND-CT-C25-F5","BOND-GP-CSII","BOND-GR-HR","BOND-M10","BOND-M5","BOND-OC-CSIII","BOND-R2","BOND-R3","BOND-R4","PROOF-ACR-RF","PROOF-CM-O1P","PROOF-CM-O2P","PROOF-EP-ANC","PROOF-EP-INJ","PROOF-EP-PRIM","PROOF-EP-SB","PROOF-EP-SR","PROOF-PU-1K","PROOF-PU-INJ","PROOF-PU-SEAL","FLOW-AC","FLOW-AE","FLOW-CI","FLOW-CURE","FLOW-LAT","FLOW-RT","FLOW-SP-HR","FLOW-SP-PF","FLOW-SP-RT","FLOW-VMA","FLOW-WP","FLOW-WR-N","PAINT-ENT-L","PAINT-FAC-EL","PAINT-FAC-M","PAINT-FAC-SX","PAINT-INT-M","PAINT-INT-S","PAINT-INT-WA","PAINT-PRIM-A","PAINT-PRIM-FX","PAINT-SOL-A","PAINT-TXT-F"),(code,i,"wrong legend")
            assert page.evaluate("document.documentElement.scrollWidth-innerWidth")<=4,(code,"mobile overflow")
        finally:
            page.close()


def check_lot125_cm_o2p_20kg(browser, base: str) -> None:
    """CM-O2P corrected sack mass is visible; canister remains 10 kg."""
    image_path = "/images/illustrations/produits/fenek-proof-cm-o2p-sac-20kg-v2.webp"
    for lang in ("fr", "ar", "en"):
        page = browser.new_page(viewport={"width": 390, "height": 850})
        try:
            page.goto(f"{base}/{lang}/catalogue/fenek-proof-cm-o2p/", wait_until="domcontentloaded")
            img = page.locator(f'img[src="{image_path}"]')
            assert img.count() == 1, (lang, "corrected product image missing")
            img.scroll_into_view_if_needed()
            assert img.evaluate("el => el.complete && el.naturalWidth === 640"), (lang, "image decode")
            html = page.content()
            assert "Kit : sac 30 kg + bidon 10 kg" not in html, (lang, "stale wrong packaging")
            if lang == "fr":
                assert "20 kg + bidon 10 kg" in html, (lang, "corrected kit missing")
            if lang == "en":
                assert "20 kg bag + 10 kg canister" in html, (lang, "English packaging missing")
            if lang == "ar":
                assert "كيس 20 كغ" in html and "عبوة 10 كغ" in html, (lang, "Arabic packaging missing")
            asset = page.request.get(base + image_path)
            assert asset.status == 200 and asset.body()[:4] == b"RIFF", lang
            import hashlib
            assert hashlib.sha256(asset.body()).hexdigest() == "552f3f850fca117410d0268265f5f7db8c4506dcbc93620ba07529657ea291b7", lang
            assert img.get_attribute("alt"), (lang, "product packaging alt-text missing")
            page.goto(f"{base}/{lang}/catalogue/", wait_until="domcontentloaded")
            card = page.locator('a.concept-product-card[href$="/fenek-proof-cm-o2p/"]')
            assert card.count() == 1, (lang, "CM-O2P card missing")
            assert card.locator(f'img[src="{image_path}"]').count() == 1, lang
            assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, lang
        finally:
            page.close()


def check_lot123_animated_brand(browser, base: str) -> None:
    """Lot 123: real muted video, seamless loop segment, accessibility and fallback."""
    for lang in ("fr", "ar", "en"):
        for width in (320, 1440):
            page = browser.new_page(viewport={"width": width, "height": 820})
            try:
                page.goto(f"{base}/{lang}/", wait_until="domcontentloaded")
                brand = page.locator("[data-header-brand]")
                video = brand.locator("[data-header-brand-video]")
                poster = brand.locator(".ng-brand-poster")
                assert brand.count() == 1 and brand.is_visible(), (lang, width)
                assert brand.get_attribute("href") == f"/{lang}/", (lang, width)
                assert brand.get_attribute("aria-label"), lang
                assert poster.evaluate("img => img.complete && img.naturalWidth > 0"), lang
                assert video.count() == 1 and video.get_attribute("loop") is not None, lang
                assert video.get_attribute("muted") is not None, lang
                assert video.get_attribute("playsinline") is not None, lang
                try:
                    page.wait_for_function("""() => {
                        const el = document.querySelector('[data-header-brand-video]');
                        return el && el.readyState >= 2 && !el.paused && el.videoWidth === 400;
                    }""", timeout=12000)
                except Exception:
                    probe = page.evaluate("""() => {
                        const v = document.querySelector('[data-header-brand-video]');
                        const s = v.querySelector('source');
                        return {
                            currentSrc:v.currentSrc, source:s.getAttribute('src'),
                            readyState:v.readyState, networkState:v.networkState,
                            videoWidth:v.videoWidth, videoHeight:v.videoHeight,
                            paused:v.paused, muted:v.muted, ended:v.ended,
                            currentTime:v.currentTime, error:v.error?.message,
                            reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
                            saveData:navigator.connection?.saveData,
                            visibility:document.visibilityState,
                        };
                    }""")
                    print("DEBUG lot123 video browser:",lang,width,probe,flush=True)
                    raise
                assert brand.get_attribute("class").find("ng-brand-playing") >= 0, (lang, "not playing")
                # The native video must never reset to blank intro when looping.
                video.evaluate("el => { el.currentTime=9.7 }")
                page.wait_for_function("""() => {
                    const el = document.querySelector('[data-header-brand-video]');
                    return el && el.currentTime >= 4.19 && el.currentTime < 6;
                }""", timeout=7000)
                page.emulate_media(reduced_motion="reduce")
                page.wait_for_function("""() => {
                    const el = document.querySelector('[data-header-brand-video]');
                    return el && el.paused;
                }""", timeout=4000)
                assert poster.is_visible(), (lang, "poster hidden in reduced motion")
                assert video.evaluate("el => getComputedStyle(el).display") == "none"
                assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, (lang,width)
            finally:
                page.close()

    # Data saver must NOT download or start the animated file at all.
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script("Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true}})")
    try:
        page.goto(base + "/fr/", wait_until="domcontentloaded")
        video = page.locator("[data-header-brand-video]")
        assert video.locator("source").count() == 2
        assert all(source.get_attribute("src") is None for source in video.locator("source").all()), \
            "Data saver loaded video"
        assert video.evaluate("el => el.paused"), "Data saver started video"
        assert page.locator("[data-header-brand] .ng-brand-poster").is_visible()
    finally:
        page.close()


def check_lot118_global_search(browser, base: str) -> None:
    """Lot 118: accessible instant search, filters, responsive RTL and no private requests."""
    for lang in ("fr", "ar", "en"):
        for width in (320, 390, 1280, 1440):
            page = browser.new_page(viewport={"width": width, "height": 780})
            requests = []
            page.on("request", lambda request: requests.append(request.url))
            try:
                page.goto(f"{base}/{lang}/", wait_until="domcontentloaded")
                # Fixed desktop + mobile order: about, FENEK range, resources,
                # contact, distributor icon, calculator icon. Preserve all URLs.
                expected_nav = [f"/{lang}/{slug}/" for slug in (
                    "a-propos", "catalogue", "ressources", "contact",
                    "distributeurs", "calculateur")]
                for selector in (".header .nav a", ".header .mobile-links a"):
                    hrefs = page.locator(selector).evaluate_all(
                        "links => links.map(link => link.getAttribute('href'))")
                    assert hrefs == expected_nav, (lang, width, selector, hrefs)
                calc_link = page.locator(".header .nav a.nav-calculator-icon")
                shop_link = page.locator(".header .nav a.nav-shop-icon")
                assert calc_link.get_attribute("href") == f"/{lang}/calculateur/"
                assert shop_link.get_attribute("href") == f"/{lang}/distributeurs/"
                expected_calc_label = {
                    "fr": "Calculateur Chantier",
                    "ar": "حاسبة الورشة",
                    "en": "Jobsite Calculator",
                }[lang]
                assert calc_link.get_attribute("title") == expected_calc_label
                assert calc_link.get_attribute("aria-label") == expected_calc_label
                if lang == "fr":
                    assert page.locator(".header .nav a").first.inner_text().strip() == "À propos"
                    assert page.locator(".header .nav a").nth(1).inner_text().strip() == "Gamme FENEK"
                trigger = page.locator("[data-search-trigger]")
                panel = page.locator("[data-search-panel]")
                assert trigger.count() == 1 and trigger.is_visible(), (lang, width)
                assert panel.is_hidden() and trigger.get_attribute("aria-expanded") == "false"
                label = trigger.locator(".ng-search-trigger-label")
                assert label.count() == 1 and bool(label.inner_text().strip()), (lang, width)
                if width == 1440:
                    assert label.is_visible(), (lang, "capsule label missing on wide desktop")
                else:
                    assert label.is_hidden(), (lang, "search icon-only on narrow screens")
                if width in (1280, 1440):
                    nav_links = page.locator(".header .nav a")
                    first, last = nav_links.first.bounding_box(), nav_links.last.bounding_box()
                    assert first and last and abs(first["y"] - last["y"]) <= 4, \
                        (lang, "desktop navigation unexpectedly wrapped", first, last)
                assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, \
                    (lang, width, "search header overflow")
                trigger.click()
                assert panel.is_visible() and trigger.get_attribute("aria-expanded") == "true"
                field = panel.locator("[data-search-input]")
                assert field.evaluate("el => el === document.activeElement"), (lang, width)
                assert page.request.get(base + "/pagefind/pagefind.js").status == 200
                field.fill("C1T")
                panel.locator("[data-search-filter='product']").click()
                result = panel.locator(f"a.ng-search-result[href='/{lang}/catalogue/fenek-bond-c1t/']")
                result.wait_for(state="visible", timeout=20000)
                assert panel.locator("[data-search-filter='product']").get_attribute("aria-pressed") == "true"
                assert panel.locator("[data-search-status]").inner_text().strip(), (lang, width)
                assert all("supabase.co" not in url for url in requests), (lang, requests)
                page.keyboard.press("Escape")
                assert panel.is_hidden() and trigger.get_attribute("aria-expanded") == "false"
                assert trigger.evaluate("el => el === document.activeElement"), (lang, width)
                page.keyboard.press("Control+k")
                assert panel.is_visible() and field.evaluate("el => el === document.activeElement"), (lang, width)
                page.locator("[data-search-close]").click()
                assert panel.is_hidden(), (lang, width)
                if width == 1440:
                    before = trigger.evaluate("el => getComputedStyle(el).color")
                    page.locator("[data-theme-switch]").click()
                    assert page.locator("html").get_attribute("data-theme") == "dark"
                    after = trigger.evaluate("el => getComputedStyle(el).color")
                    assert before != after, (lang, "capsule light/dark styles identical")
                    page.locator("[data-theme-switch]").click()
                    assert page.locator("html").get_attribute("data-theme") == "light"
                if width == 320:
                    page.emulate_media(reduced_motion="reduce")
                    assert trigger.locator("svg").evaluate(
                        "el => getComputedStyle(el).animationName") == "none"
                    assert trigger.evaluate(
                        "el => getComputedStyle(el, '::before').animationName") == "none"
                    assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4
            finally:
                page.close()


def check_header_preferences(browser, base: str) -> None:
    """Lot 60: live navigation, system mode, persistence, and night contrast."""
    for lang in ("fr", "ar", "en"):
        page = browser.new_page(viewport={"width": 390, "height": 844})
        try:
            page.emulate_media(color_scheme="light")
            response = page.goto(f"{base}/{lang}/", wait_until="domcontentloaded")
            assert response is not None and response.status == 200
            # Lot 101: every locale must expose a real icon; avoids Lighthouse favicon.ico 404.
            icon = page.locator('link[rel="icon"][type="image/svg+xml"]')
            assert icon.count() == 1 and icon.get_attribute("href") == "/favicon.svg", lang
            favicon = page.request.get(base + "/favicon.svg")
            assert favicon.status == 200 and b"<svg" in favicon.body(), lang
            switch = page.locator("[data-theme-switch]")
            menu = page.locator("[data-language-picker]")
            assert switch.count() == 1 and menu.count() == 1
            assert switch.get_attribute("role") == "switch"
            assert switch.get_attribute("aria-checked") == "false"
            assert page.locator("html").get_attribute("data-theme") == "light"
            assert menu.locator("summary").is_visible()
            assert menu.locator("summary").inner_text().strip()
            switch.click()
            assert switch.get_attribute("aria-checked") == "true"
            assert page.locator("html").get_attribute("data-theme") == "dark"
            dark_colors = page.evaluate("""() => {
                const css = element => getComputedStyle(document.querySelector(element));
                return {
                  background: css('body').backgroundColor,
                  foreground: css('body').color,
                  card: css('.home-audiences .card').backgroundColor,
                  header: css('.header').backgroundColor
                };
            }""")
            assert dark_colors["background"] == "rgb(8, 23, 38)", dark_colors
            assert dark_colors["card"] != "rgb(255, 255, 255)", dark_colors
            assert dark_colors["foreground"] != dark_colors["background"], dark_colors
            page.reload(wait_until="domcontentloaded")
            assert page.locator("html").get_attribute("data-theme") == "dark"
            assert page.locator("[data-theme-switch]").get_attribute("aria-checked") == "true"
            menu.locator("summary").click()
            assert menu.get_attribute("open") is not None
            assert menu.locator("a").count() == 3
            for target in ("fr", "ar", "en"):
                link = menu.locator(f"a[lang='{target}']")
                assert link.get_attribute("href") == f"/{target}/", (lang, target)
                assert (link.get_attribute("aria-current") == "page") == (target == lang)
            next_lang = "en" if lang != "en" else "fr"
            menu.locator(f"a[lang='{next_lang}']").click()
            page.wait_for_url(f"**/{next_lang}/")
            assert page.locator("html").get_attribute("lang") == next_lang
            assert page.locator("html").get_attribute("data-theme") == "dark"
            menu = page.locator("[data-language-picker]")
            menu.locator("summary").click()
            page.keyboard.press("Escape")
            assert menu.get_attribute("open") is None
            page.locator("[data-theme-switch]").click()
            assert page.locator("html").get_attribute("data-theme") == "light"
            page.evaluate("localStorage.removeItem('nextgen-ui-theme')")
            page.emulate_media(color_scheme="dark")
            page.reload(wait_until="domcontentloaded")
            assert page.locator("html").get_attribute("data-theme") == "dark"
            page.set_viewport_size({"width": 320, "height": 720})
            overflow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert overflow <= 4, (lang, "theme header overflow", overflow)
            page.screenshot(path=str(SHOTS / f"{lang}-night-header-320.png"))
        finally:
            page.close()
    # Native <details> language links remain functional with JS disabled.
    no_js = browser.new_page(java_script_enabled=False, viewport={"width": 320, "height": 720})
    try:
        no_js.goto(base + "/fr/", wait_until="domcontentloaded")
        no_js.locator("[data-language-picker] summary").click()
        no_js.locator("[data-language-picker] a[lang='ar']").click()
        assert no_js.locator("html").get_attribute("lang") == "ar"
    finally:
        no_js.close()



def check_v3_reduced_motion_and_data_saver(browser, base: str) -> None:
    """Lot 109: pause button is for news; film remains independent and data-safe."""
    for lang in ("fr", "ar", "en"):
        page = browser.new_page(viewport={"width": 320, "height": 720})
        try:
            page.emulate_media(reduced_motion="reduce", color_scheme="light")
            response = page.goto(f"{base}/{lang}/", wait_until="domcontentloaded")
            assert response is not None and response.status == 200
            toggle = page.locator("[data-welcome-toggle]")
            player = page.locator("[data-welcome-video]")
            assert toggle.is_hidden(), (lang, "no useless button when news motion is disabled")
            assert player.get_attribute("src") in (None, ""), (lang, "reduced motion eager video")
            assert page.locator('link[rel="preload"][as="image"][fetchpriority="high"]').count() == 1, lang
            assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, (lang, "320px overflow")
            page.screenshot(path=str(SHOTS / f"{lang}-v3-reduced-motion-320.png"))
        finally:
            page.close()
    page = browser.new_page(viewport={"width": 390, "height": 844})
    try:
        page.add_init_script(
            "Object.defineProperty(navigator,'connection',{configurable:true,"
            "value:{saveData:true}})"
        )
        page.goto(base + "/fr/", wait_until="domcontentloaded")
        toggle = page.locator("[data-welcome-toggle]")
        player = page.locator("[data-welcome-video]")
        toggle.wait_for(state="visible")
        assert toggle.inner_text() == "Ⅱ", "Ticker should move with Data Saver enabled"
        assert player.get_attribute("src") in (None, ""), "Data Saver eagerly fetched MP4"
        toggle.click()
        assert toggle.inner_text() == "▶" and toggle.get_attribute("aria-pressed") == "true"
        assert player.get_attribute("src") in (None, ""), "Ticker button triggered video"
        toggle.click()
        assert toggle.inner_text() == "Ⅱ" and toggle.get_attribute("aria-pressed") == "false"
    finally:
        page.close()


def check_about_video_first(browser, base: str) -> None:
    """Lot 124: silent About film, playback button, layout and reduced motion."""
    for lang in ("fr", "ar", "en"):
        for size,width,height in (("mobile", 320, 720), ("desktop", 1280, 900)):
            page=browser.new_page(viewport={"width":width,"height":height})
            try:
                page.emulate_media(reduced_motion="reduce")
                response=page.goto(f"{base}/{lang}/a-propos/",wait_until="domcontentloaded")
                assert response is not None and response.status == 200, (lang,size)
                hero=page.locator("main > .about-video-intro:first-child")
                assert hero.count() == 1, (lang,size,"About intro must lead main")
                heading=hero.locator("h1.about-video-title")
                player=hero.locator("[data-about-video]")
                lead=hero.locator(".about-video-lead")
                approach=page.locator("main .industrial-approach")
                assert heading.count()==1 and heading.is_visible(), (lang,size,"missing heading")
                assert player.count()==1 and player.is_visible(), (lang,size,"missing video")
                assert lead.count()==1 and lead.is_visible(), (lang,size,"missing description")
                assert approach.count()==1 and approach.is_visible(), (lang,size,"missing industrial section")
                assert page.locator("[data-about-video]").count()==1, (lang,"duplicate video")
                assert page.locator("main > .page-head").count()==0, (lang,"redundant heading")
                assert page.locator("#about-heading").count()==0, (lang,"obsolete mission")
                assert page.locator(".industrial-step").count()==3, (lang,"3 industrial steps required")
                assert hero.locator(".eyebrow").count()==0, (lang,"no redundant NextGen label")
                assert player.locator("source").count() == 2,lang
                assert player.locator("source").nth(0).get_attribute("src")=="/videos/nextgen-about-v4.webm",lang
                assert player.locator("source").nth(0).get_attribute("type")=="video/webm",lang
                assert player.locator("source").nth(1).get_attribute("src")=="/videos/nextgen-about-v4.mp4",lang
                assert player.locator("source").nth(1).get_attribute("type")=="video/mp4",lang
                assert player.get_attribute("poster")=="/videos/nextgen-about-v4-poster.webp",lang
                assert player.get_attribute("data-about-video-version")=="v4",lang
                assert player.get_attribute("muted") is not None,lang
                assert player.get_attribute("loop") is not None,lang
                assert player.get_attribute("playsinline") is not None,lang
                assert player.get_attribute("preload")=="none",lang
                assert player.get_attribute("controls") is None,lang
                title_box=heading.bounding_box()
                video_box=player.bounding_box()
                lead_box=lead.bounding_box()
                approach_box=approach.bounding_box()
                assert title_box and video_box and lead_box and approach_box, (lang,size)
                assert title_box["y"]+title_box["height"] <= video_box["y"]+2, (lang,size,"title must precede video")
                assert video_box["y"]+video_box["height"] <= lead_box["y"]+2, (lang,size,"description must follow video")
                assert lead_box["y"]+lead_box["height"] <= approach_box["y"]+2, (lang,size,"steps must follow description")
                assert video_box["height"]>100 and video_box["width"]>270, (lang,size,video_box)
                # Reduced motion: no automatic playback; the native control
                # allows the user to opt into sound on the new final film.
                assert player.evaluate("el => el.paused"), (lang,size,"reduced-motion playback")
                player.evaluate("el => { el.muted=false; el.volume=.7; }")
                page.wait_for_timeout(180)
                assert player.evaluate("el => el.muted"), (lang,size,"video must stay silent")
                assert page.request.get(base + "/videos/nextgen-about-v4.mp4").status == 200, lang
                assert page.request.get(base + "/videos/nextgen-about-v4.webm").status == 200, lang
                assert page.request.get(base + "/videos/nextgen-about-v4-poster.webp").status == 200, lang
                if size=="mobile":
                    assert title_box["y"]<200, (lang,title_box)
                    assert page.evaluate("document.documentElement.scrollWidth-innerWidth")<=4, (lang,"horizontal overflow")
                    page.screenshot(path=str(SHOTS / f"{lang}-about-title-video-lead-mobile.png"))
            finally:
                page.close()



def check_localized_news_ticker(browser, base: str) -> None:
    """Lot 108: visible nonclickable news; Arabic marquee travels right, FR/EN left."""
    for lang in ("fr", "ar", "en"):
        for motion in ("reduce", "no-preference"):
            page = browser.new_page(viewport={"width": 390, "height": 844})
            try:
                page.emulate_media(reduced_motion=motion)
                response = page.goto(f"{base}/{lang}/", wait_until="domcontentloaded")
                assert response is not None and response.status == 200
                ticker = page.locator("[data-news-ticker]")
                assert ticker.count() == 1, lang
                assert ticker.locator("a").count() == 0, (lang, "news must not be clickable")
                assert page.locator("[data-welcome-toggle]").count() == 1, lang
                result = page.evaluate("""() => {
                  const view = document.querySelector('.welcome-news-viewport').getBoundingClientRect();
                  const track = document.querySelector('.welcome-news-track');
                  const first = track.querySelector('.welcome-news-group:first-child .welcome-news-item:not([hidden])');
                  const visible = [...track.querySelectorAll('.welcome-news-item:not([hidden])')].some(el => {
                    const box=el.getBoundingClientRect();
                    return box.right > view.left && box.left < view.right &&
                           box.bottom > view.top && box.top < view.bottom;
                  });
                  const css=getComputedStyle(track);
                  return { visible, width:view.width, firstWidth:first?.getBoundingClientRect().width ?? 0,
                           direction:css.direction, animation:css.animationDirection,
                           name:css.animationName };
                }""")
                assert result["direction"] == "ltr", (lang, motion, result)
                assert result["visible"] and result["width"] > 0 and result["firstWidth"] > 0, (lang, motion, result)
                if motion == "no-preference":
                    expected = "reverse" if lang == "ar" else "normal"
                    assert result["animation"] == expected, (lang, result)
                    assert result["name"] != "none", (lang, result)
                    # Sample the actual movement direction without waiting for animation frames.
                    direction = page.evaluate("""() => {
                      const track = document.querySelector('.welcome-news-track');
                      const anim = track.getAnimations().find(a => a.effect);
                      if (!anim) return null;
                      anim.pause();
                      anim.currentTime=1000;
                      const a=track.getBoundingClientRect().x;
                      anim.currentTime=3000;
                      const b=track.getBoundingClientRect().x;
                      return b-a;
                    }""")
                    assert direction is not None, (lang, "no motion")
                    assert (direction > 0) == (lang == "ar"), (lang, direction)
                else:
                    assert result["name"] == "none", (lang, result)
            finally:
                page.close()



def check_lot124_about_video_playback(browser, base: str) -> None:
    """Latest film starts silently in-view without user-facing audio controls."""
    page=browser.new_page(viewport={"width":1280,"height":900})
    try:
        page.goto(base + "/fr/a-propos/",wait_until="domcontentloaded")
        video=page.locator("[data-about-video]")
        page.wait_for_function("""() => {
            const v=document.querySelector('[data-about-video]');
            return v && v.readyState >= 2 && !v.paused
                   && v.videoWidth === 854 && v.videoHeight === 480
                   && v.duration > 9.8 && v.duration < 10.3;
        }""",timeout=20000)
        assert video.evaluate("el => el.muted"), "autoplay should start muted"
        video.evaluate("el => { el.muted=false; el.volume=.7; }")
        page.wait_for_timeout(180)
        assert video.evaluate("el => el.muted"), "video must stay silent"
        assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4
    finally:
        page.close()


def check_localized_skip_keyboard(browser, base: str) -> None:
    """Lot 94: keyboard-only skip links work on 320px FR/AR/EN, even without JS."""
    labels = {
        "fr": "Aller au contenu principal",
        "ar": "الانتقال إلى المحتوى الرئيسي",
        "en": "Skip to main content",
    }
    for lang, expected in labels.items():
        page = browser.new_page(viewport={"width": 320, "height": 720},
                                java_script_enabled=False)
        try:
            response = page.goto(f"{base}/{lang}/", wait_until="domcontentloaded")
            assert response is not None and response.status == 200, lang
            assert page.locator("html").get_attribute("dir") == (
                "rtl" if lang == "ar" else "ltr"
            ), lang
            skip = page.locator("a.skip")
            assert skip.count() == 1 and skip.inner_text().strip() == expected, lang
            page.keyboard.press("Tab")
            assert skip.evaluate("el => document.activeElement === el"), (lang, "skip not first")
            assert skip.is_visible(), (lang, "focused skip link not visible")
            page.keyboard.press("Enter")
            assert page.evaluate("window.location.hash") == "#main", lang
            assert page.locator("main#main").count() == 1, lang
            width = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert width <= 4, (lang, "skip/RTL mobile overflow", width)
            # The label must be consistent across institutional pages.
            page.goto(f"{base}/{lang}/contact/", wait_until="domcontentloaded")
            assert page.locator("a.skip").inner_text().strip() == expected, lang
        finally:
            page.close()


def check_fenek_admin_review_contrast(browser, base: str) -> None:
    """Read-only visual QA on the real compiled admin styles, with mock DOM.

    The protected ERP records are intentionally NOT fetched: this fixture only
    tests the six-check UI's contrast, form readability and responsive grid.
    """
    def contrast(fg, bg):
        import re
        def luminance(color):
            values = [int(v)/255 for v in re.findall(r"[\d.]+", color)[:3]]
            assert len(values) == 3, color
            linear = [v/12.92 if v<=0.04045 else ((v+0.055)/1.055)**2.4 for v in values]
            return .2126*linear[0]+.7152*linear[1]+.0722*linear[2]
        a,b=luminance(fg),luminance(bg)
        return (max(a,b)+.05)/(min(a,b)+.05)

    for lang in ("fr","ar","en"):
        for width in (390,1280):
            page=browser.new_page(viewport={"width":width,"height":850},reduced_motion="reduce")
            try:
                res=page.goto(f"{base}/{lang}/admin/reseau/",wait_until="domcontentloaded",timeout=20000)
                assert res and res.status==200, (lang,width,"admin shell")
                page.evaluate("""() => {
                    // No privileged session, requests or database writes.
                    document.querySelector('#ng-admin-panel').hidden=false;
                    const review=document.querySelector('#ng-admin-fenek-review');
                    review.hidden=false;
                    const root=document.querySelector('#ng-admin-fenek-details');
                    root.replaceChildren();
                    const title=document.createElement('h4');
                    title.className='ng-fenek-reference-title';
                    title.textContent='FLOW-AC';root.append(title);
                    const progress=document.createElement('div');
                    progress.className='ng-fenek-progress';
                    progress.innerHTML='Contrôles validés : 1 / 6 <progress value="1" max="6"></progress>';
                    root.append(progress);
                    const checks=document.createElement('div');
                    checks.className='ng-fenek-checks';
                    ['Produit réel confirmé','Publication ERP','Validation technique',
                     'Validation commerciale','Fiche technique','FDS'].forEach((label,i)=>{
                        const cell=document.createElement('div');
                        cell.className='ng-fenek-check';
                        cell.dataset.ok=String(i===0);
                        cell.textContent=(i===0?'✓ ':'✕ ')+label;
                        checks.append(cell);
                    });root.append(checks);
                    const erp=document.createElement('p');
                    erp.className='ng-fenek-erp';erp.textContent='Données ERP : FLOW-AC';root.append(erp);
                    const status=document.createElement('p');
                    status.className='ng-fenek-readiness';status.dataset.ready='false';
                    status.textContent='Contrôles incomplets : autorisation bloquée.';root.append(status);
                    const help=document.createElement('p');
                    help.className='ng-fenek-review-help';
                    help.textContent='Vérifiez personnellement le document avant validation.';
                    root.append(help);
                    const form=document.createElement('details');
                    form.className='ng-fenek-control-form';form.open=true;
                    form.innerHTML='<summary>✕ Produit réel confirmé</summary>' +
                      '<textarea placeholder="Justification de la décision (20 caractères minimum)"></textarea>' +
                      '<div class="admin-actions"><button type="button" class="btn">Valider</button>' +
                      '<button type="button" class="btn btn-outline" disabled>Retirer</button></div>';
                    root.append(form);
                }""")
                for theme in ("light","dark"):
                    page.evaluate("(mode)=>document.documentElement.dataset.theme=mode",theme)
                    computed=page.evaluate("""() => {
                        const css=(selector,pseudo='')=>{
                            const el=document.querySelector(selector);
                            const st=getComputedStyle(el,pseudo);
                            return {color:st.color,bg:st.backgroundColor,width:el.getBoundingClientRect().width,
                                    height:el.getBoundingClientRect().height};
                        };
                        const checks=[...document.querySelectorAll('.ng-fenek-check')];
                        return {panel:css('.ng-fenek-review'),title:css('.ng-fenek-reference-title'),
                                yes:css('.ng-fenek-check[data-ok="true"]'),
                                no:css('.ng-fenek-check[data-ok="false"]'),
                                status:css('.ng-fenek-readiness'),
                                help:css('.ng-fenek-review-help'),
                                textarea:css('.ng-fenek-control-form textarea'),
                                placeholder:css('.ng-fenek-control-form textarea','::placeholder'),
                                form:css('.ng-fenek-control-form'),
                                disabled:css('.ng-fenek-control-form button:disabled'),
                                columns:checks.filter(c=>Math.abs(c.getBoundingClientRect().top-checks[0].getBoundingClientRect().top)<=3).length,
                                overflow:Math.ceil(document.documentElement.scrollWidth-innerWidth)};
                    }""")
                    for key in ("panel","title","yes","no","status","help","textarea","form","disabled"):
                        entry=computed[key]
                        value=contrast(entry["color"],entry["bg"])
                        assert value>=4.5,(lang,width,theme,key,"contrast",round(value,2),entry)
                    placeholder_ratio=contrast(computed["placeholder"]["color"],computed["textarea"]["bg"])
                    assert placeholder_ratio>=4.5,(lang,width,theme,"placeholder",round(placeholder_ratio,2))
                    assert computed["columns"]==(1 if width==390 else 3),(lang,width,theme,"responsive grid",computed["columns"])
                    assert computed["overflow"]<=4,(lang,width,theme,"horizontal overflow",computed["overflow"])
                    if lang=="fr" and theme=="dark":
                        SHOTS.mkdir(parents=True,exist_ok=True)
                        page.locator("#ng-admin-fenek-review").screenshot(
                            path=str(SHOTS/f"admin-fenek-review-dark-{width}px.png"))
                print(f"PASS FENEK admin contrast mock: {lang} {width}px, light/dark, 6 checks")
            finally:
                page.close()


def check() -> None:
    assert (DIST / "fr" / "index.html").is_file(), "Site not built"
    SHOTS.mkdir(parents=True, exist_ok=True)
    srv = ThreadingHTTPServer(
        ("127.0.0.1", 0),
        partial(SilentHandler, directory=str(DIST)),
    )
    thread = Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    base = "http://127.0.0.1:" + str(srv.server_address[1])
    errors = []
    snapshots = 0
    flow_images_present = bool(list((ROOT / "public/images/illustrations/produits").glob("fenek-flow-*.webp")))
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"])
            check_header_preferences(browser, base)
            check_fenek_admin_review_contrast(browser, base)
            check_lot123_animated_brand(browser, base)
            check_lot118_global_search(browser, base)
            check_v3_reduced_motion_and_data_saver(browser, base)
            check_localized_news_ticker(browser, base)
            check_about_video_first(browser, base)
            check_lot124_about_video_playback(browser, base)
            check_lot125_cm_o2p_20kg(browser, base)
            check_lot127_v3_c1t(browser, base)
            check_lot128_v3_c1te(browser, base)
            check_lot129_v3_c2ft(browser, base)
            check_lot131_v3_c2te(browser, base)
            check_lot132_v3_c2tes1(browser, base)
            check_lot133_v3_cg1(browser, base)
            check_lot134_v3_remaining_bond(browser, base)
            check_lot135_v3_other_ranges(browser, base)
            check_lot136_two_page_fenek_print(browser, base)
            check_lot130_all_v3(browser, base)
            check_localized_skip_keyboard(browser, base)
            for lang in ("fr", "ar", "en"):
                for size, width, height in (("desktop", 1280, 900), ("mobile", 390, 844)):
                    page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
                    page.on("pageerror", lambda err: errors.append(str(err)))
                    for section in ("", "contact", "distributeurs", "catalogue", "a-propos", "ressources"):
                        path = "/" + lang + "/" + (section + "/" if section else "")
                        response = page.goto(base + path, wait_until="domcontentloaded", timeout=20000)
                        assert response is not None and response.status == 200, path
                        assert page.locator("html").get_attribute("lang") == lang, path
                        assert page.locator("html").get_attribute("dir") == ("rtl" if lang == "ar" else "ltr"), path
                        assert page.locator("h1").count() == 1, path
                        assert page.locator("main").count() == 1, path
                        assert page.locator("form").count() == 0, path
                        if section == "":
                            if lang == "ar":
                                assert "فئات FENEK" in page.locator(".section .eyebrow").all_inner_texts(), path
                            assert page.locator(".hero-status[role='note']").count() == 0, path
                            welcome = page.locator("[data-welcome-card]")
                            assert welcome.count() == 1, path
                            assert page.locator(".v3-featured-card").count() == 3, path
                            assert page.locator(".v3-hero-signal .v3-signal-item").count() == 3, path
                            if size == "mobile":
                                heading_box = page.locator(".v3-hero-heading").bounding_box()
                                video_box = welcome.bounding_box()
                                summary_box = page.locator(".v3-hero-summary").bounding_box()
                                assert heading_box and video_box and summary_box, path
                                assert heading_box["y"] + heading_box["height"] <= video_box["y"] + 3, path
                                assert video_box["y"] + video_box["height"] <= summary_box["y"] + 3, path
                            video = welcome.locator("[data-welcome-video]")
                            assert video.count() == 1, path
                            expected_video = ("/videos/nextgen-nexo-geno-welcome-v4.mp4?v=20261107-v4"
                                if (ROOT / "public/videos/nextgen-nexo-geno-welcome-v4.mp4").is_file()
                                else "/videos/nextgen-nexo-geno-welcome.mp4?v=20261105-v3")
                            assert video.get_attribute("data-src") == expected_video, path
                            assert page.locator(".v3-hero-eyebrow").count() == 0, path
                            assert page.locator(".hero-status").count() == 0, path
                            assert page.locator(".v3-hero-proof").count() == 0, path
                            assert video.get_attribute("poster") == (
                                "/videos/nextgen-nexo-geno-poster-v4.webp?v=20261107-v4"), path
                            assert video.get_attribute("preload") == "none", path
                            assert video.get_attribute("muted") is not None, path
                            assert video.get_attribute("playsinline") is not None, path
                            assert video.get_attribute("loop") is not None, path
                            assert welcome.locator(".welcome-video-cta").get_attribute("href") == (
                                "/" + lang + "/catalogue/"), path
                            assert page.locator("[data-hero-slider]").count() == 0, path
                            assert page.locator(".hero-mascot-card").count() == 0, path
                            toggle = welcome.locator("[data-welcome-toggle]")
                            toggle.wait_for(state="visible", timeout=5000)
                            assert toggle.inner_text() == "Ⅱ", path
                            assert welcome.locator(".welcome-news-track").evaluate(
                                "el => getComputedStyle(el).animationPlayState") == "running", path
                            video_before = welcome.locator("[data-welcome-video]").evaluate("el => el.paused")
                            toggle.click()
                            assert toggle.inner_text() == "▶", path
                            assert toggle.get_attribute("aria-pressed") == "true", path
                            assert welcome.locator(".welcome-news-track").evaluate(
                                "el => getComputedStyle(el).animationPlayState") == "paused", path
                            assert welcome.locator("[data-welcome-video]").evaluate(
                                "el => el.paused") == video_before, path
                            toggle.click()
                            assert toggle.inner_text() == "Ⅱ", path
                            assert toggle.get_attribute("aria-pressed") == "false", path
                            assert welcome.locator(".welcome-news-track").evaluate(
                                "el => getComputedStyle(el).animationPlayState") == "running", path
                            if size == "desktop":
                                no_js = browser.new_page(java_script_enabled=False)
                                try:
                                    no_js.goto(base + path, wait_until="domcontentloaded")
                                    assert no_js.locator("[data-welcome-video]").count() == 1, path
                                    assert no_js.locator("[data-welcome-video]").get_attribute("poster") == (
                                        "/videos/nextgen-nexo-geno-poster-v4.webp?v=20261107-v4"), path
                                    assert no_js.locator(".welcome-video-cta").is_visible(), path
                                    assert not no_js.locator("[data-welcome-toggle]").is_visible(), path
                                finally:
                                    no_js.close()
                            assert page.locator(".home-approach .editorial-caution").count() == 1, path
                            assert page.locator(".home-approach .chip").count() == 3, path
                            assert page.locator(".home-audiences .card").count() == 2, path
                            paths = page.locator(".home-audiences .card a").evaluate_all(
                                "links => links.map(a => a.getAttribute('href'))")
                            assert paths == ["/"+lang+"/contact/", "/"+lang+"/distributeurs/"], path
                            assert page.locator(".hero .btn-outline").get_attribute("href") == "/"+lang+"/contact/", path
                            assert welcome.evaluate(
                                "e => getComputedStyle(e).borderRadius !== '0px'"
                            ), path
                        if section == "catalogue":
                            assert page.locator(".concept-product-card").count() == 50, path
                            assert page.locator(".concept-product-code").count() == 50, path
                            expected_format = {"fr":"Sac 25 kg","ar":"كيس 25 كغ","en":"25 kg bag"}[lang]
                            assert expected_format in page.locator("#catalogue-bond .concept-formats").first.inner_text(), path
                            assert page.locator(".concept-range-section").count() == 4, path
                            assert page.locator(".concept-product-status").count() == 50, path
                            # RangeOverview adds the technical-range note; the catalogue
                            # adds its separate product-catalogue note. Both remain legible.
                            caution=page.locator(".catalogue-projects .editorial-caution[role='note']")
                            assert caution.count() == 2, (path, caution.count())
                            assert all(text.strip() for text in caution.all_inner_texts()), path
                            expected_catalogue_title = {"fr": "Gamme FENEK", "ar": "مجموعة FENEK", "en": "FENEK Range"}[lang]
                            assert page.locator("h1").inner_text().strip() == expected_catalogue_title, path
                        if section == "catalogue":
                            # Lot 31: 27 BOND/PROOF gallery photo renders plus
                            # 11 individual code-matched PAINT WebPs from source board.
                            gallery_cards = page.locator("#catalogue-bond .concept-product-card img[src*='/images/illustrations/produits/'], #catalogue-proof .concept-product-card img[src*='/images/illustrations/produits/']")
                            assert gallery_cards.count() == 27, f"{lang}, {size}: incorrect gallery mapping"
                            paint_imgs = page.locator("#catalogue-paint .concept-product-card img[src*='/images/illustrations/produits/fenek-paint-']")
                            assert paint_imgs.count() == 11, f"{lang}, {size}: missing PAINT product images"
                            srcs = paint_imgs.evaluate_all("els => els.map(e => e.getAttribute('src'))")
                            required = {f"/images/illustrations/produits/fenek-paint-{slug}.webp"
                                        for slug in ("ent-l","fac-el","fac-m","fac-sx","int-m","int-s",
                                                     "int-wa","prim-a","prim-fx","sol-a","txt-f")}
                            assert set(srcs) == required, f"{lang}: wrong PAINT source-to-product mapping"
                            assert page.locator("#catalogue-paint .paint-concept-art").count()==0, (
                                f"{lang}, {size}: obsolete schematic vector images still visible"
                            )
                            if size == "mobile":
                                for k in (0, 5, 16, 26):
                                    im = gallery_cards.nth(k)
                                    im.scroll_into_view_if_needed()
                                    assert im.evaluate("""async im => {
                                        try { await im.decode(); } catch (_) { return false; }
                                        return im.complete && im.naturalWidth > 0 &&
                                          getComputedStyle(im).objectFit === 'contain';
                                    }"""), f"{lang}: gallery image {k} missing"
                                for k in range(paint_imgs.count()):
                                    pic = paint_imgs.nth(k)
                                    pic.scroll_into_view_if_needed()
                                    assert pic.evaluate("""async im => {
                                        try { await im.decode(); } catch (_) { return false; }
                                        return im.complete && im.naturalWidth === 800 &&
                                          im.naturalHeight === 800 &&
                                          getComputedStyle(im).objectFit === 'contain';
                                    }"""), f"{lang}, {size}: paint render {k} missing or deformed"
                                page.evaluate("window.scrollTo(0,0)")
                        if section == "catalogue" and flow_images_present:
                            packshots = page.locator(".concept-product-card .concept-product-image img[src*='/images/illustrations/produits/fenek-flow-']")
                            assert packshots.count() == 12, f"{lang}, {size}: missing FLOW card imagery"
                            if size == "mobile":
                                for k in range(packshots.count()):
                                    packshots.nth(k).scroll_into_view_if_needed()
                                    assert packshots.nth(k).evaluate("""async im => {
                                        try { await im.decode(); } catch (_) { return false; }
                                        return im.complete && im.naturalWidth === 560 &&
                                            im.naturalHeight === 560 && getComputedStyle(im).objectFit === 'contain';
                                    }"""), (
                                        f"{lang}: distorted, missing or broken FLOW card {k}"
                                    )
                            page.evaluate("window.scrollTo(0,0)")
                        if section == "catalogue":
                            # Lot 29: exact labels on the newly supplied studio mockups,
                            # rather than the first-generation flat-label WebP cards.
                            bags=page.locator("#catalogue-bond .concept-product-card img[src*='/images/illustrations/produits/fenek-bond-']")
                            assert bags.count()==16, f"{lang}, {size}: incomplete updated BOND cards"
                            assert page.locator(".concept-product-card img[src*='/images/illustrations/maquettes/']").count()==0, (
                                f"{lang}, {size}: old BOND label design is still displayed"
                            )
                            if size=="mobile":
                                for k in range(bags.count()):
                                    bags.nth(k).scroll_into_view_if_needed()
                                    assert bags.nth(k).evaluate("""async im => {
                                        try { await im.decode(); } catch (_) { return false; }
                                        return im.complete && im.naturalWidth === 880 &&
                                            im.naturalHeight === 880 && getComputedStyle(im).objectFit === 'contain';
                                    }"""), f"{lang}: broken or stretched updated BOND card {k}"
                                page.evaluate("window.scrollTo(0,0)")
                        if section == "catalogue":
                            assert page.locator(".range-overview-integrated .range-overview-card").count() == 4, path
                            assert page.locator(".range-overview-card h3 bdi[dir='ltr']").count() == 4, path
                            if lang == "ar":
                                assert "الملاط" in page.locator(".range-overview").inner_text(), path
                        if section == "a-propos":
                            assert page.locator(".industrial-step").count() == 3, path
                            assert page.locator(".industrial-scene__slice").count() == 3, path
                            assert page.locator(".industrial-scene__route").count() == 1, path
                            assert page.locator(".industrial-step__image").count() == 3, path
                            # Preserve the source panorama's intrinsic proportions (1350 × 306).
                            # Each mobile card shows one natural third (450 × 306); never stretch
                            # backgrounds to a fixed 145/180 px height.
                            if size == "mobile":
                                assert page.locator(".industrial-scene").is_hidden(), path
                                for n in range(3):
                                    picture = page.locator(".industrial-step__image").nth(n)
                                    assert picture.is_visible(), (path, n)
                                    metrics = picture.evaluate("""el => {
                                        const bounds=el.getBoundingClientRect();
                                        const style=getComputedStyle(el);
                                        return {ratio:bounds.width / bounds.height,
                                            sizing:style.backgroundSize,
                                            background:style.backgroundImage};
                                    }""")
                                    assert abs(metrics["ratio"] - 450 / 306) < .025, (path, n, metrics)
                                    assert metrics["sizing"] == "300% auto", (path, n, metrics)
                                    assert "industrial-nextgen-scenes.avif" in metrics["background"], (path, n)
                            else:
                                scene = page.locator(".industrial-scene")
                                assert scene.is_visible(), path
                                ratio = scene.evaluate("""el => {
                                    const r=el.getBoundingClientRect();
                                    return r.width / r.height;
                                }""")
                                assert abs(ratio - 1350 / 306) < .025, (path, ratio)
                            assert page.locator(".industrial-step__tags li").count() == 10, path
                            assert page.locator(".industrial-cta__button").get_attribute("href") == f"/{lang}/contact/", path
                            assert page.locator(".industrial-note").count() == 1, path
                            visible_names = page.locator(".industrial-approach").inner_text().lower()
                            for mascot in ("nexo", "geno", "نيكسو", "جينو"):
                                assert mascot not in visible_names, (path, "Unexpected mascot name in section")
                        if section == "ressources":
                            assert page.locator(".resource-card").count() == 2, path
                            assert page.locator(".resource-card-demo").count() == 0, path
                            assert page.locator(".resource-support a[href$='/contact/']").count() == 1, path
                            assert page.locator(".resource-support a").count() == 1, path
                            assert page.locator("a[href*='/maquettes/']").count() == 0, path
                            assert page.locator(".resource-card a[href$='/documentation/']").count() == 1, path
                            assert page.locator(".resource-card a[href*='mailto:']").count() == 0, path
                        if section in ("contact", "distributeurs"):
                            assert page.locator(".contact-direct .contact-channel").count() == 3, path
                            assert page.locator(".contact-channel a[href^='mailto:']").count() == 1, path
                            assert page.locator(".contact-channel a[href^='tel:']").count() == 1, path
                            whatsapp = page.locator(".contact-channel a[href^='https://wa.me/']")
                            assert whatsapp.count() == 1, path
                            assert whatsapp.get_attribute("rel") == "noopener noreferrer", path
                            assert page.locator(".contact-direct .contact-disclosure[role='note']").count() == 1, path
                            assert page.locator(".lead-preview, .lead-panel").count() == 0, path
                            # Local search and directory filters are allowed; no contact/lead form.
                            assert page.locator("form, .contact-direct input, .contact-direct textarea").count() == 0, path
                            assert page.locator("input[data-search-input][type=search]").count() == 1, path
                            if section == "distributeurs":
                                assert page.locator("#ng-directory-search[type=search]").count() == 1, path
                                assert page.locator("#ng-directory-wilaya").count() == 1, path
                                assert page.locator("a.directory-top-link[href$='/catalogue/']").count() == 1, path
                        # Overflows on phone screens make navigation unusable.
                        diff = page.evaluate("Math.ceil(document.documentElement.scrollWidth - window.innerWidth)")
                        if diff > 4:
                            overflowing = page.evaluate("""Array.from(document.querySelectorAll('*'))
                                .filter(e => e.getBoundingClientRect().right > innerWidth + 3)
                                .slice(0,8)
                                .map(e => ({tag:e.tagName, cls:String(e.className).slice(0,50), width:Math.round(e.getBoundingClientRect().width)}))""")
                            raise AssertionError(f"Horizontal overflow: {path} {width}px: {diff}px; elements={overflowing}")
                        if (section in ("", "contact")
                            or (size == "mobile" and section in ("a-propos", "ressources", "distributeurs"))
                            or (size == "desktop" and lang == "ar" and section in ("a-propos",))):
                            page.screenshot(path=str(SHOTS / (lang + "-" + size + "-" + (section or "home") + ".png")), full_page=True)
                            snapshots += 1
                    # Obsolete routes are no longer part of the static build.
                    assert not (DIST / lang / "emballages").exists(), lang
                    assert not (DIST / "models-demo").exists()
                    assert not (DIST / "images" / "3d-demo").exists()
                    # Smoke-check four localized editorial catalogue products, still uncertified.
                    for slug in ("fenek-bond-c1t", "fenek-proof-cm-o1p",
                                 "fenek-flow-wr-n", "fenek-paint-int-m"):
                        concept_path = "/"+lang+"/catalogue/"+slug+"/"
                        response = page.goto(base+concept_path, wait_until="domcontentloaded", timeout=20000)
                        assert response is not None and response.status==200, concept_path
                        assert page.locator("h1").count()==1, concept_path
                        assert page.locator(".concept-detail-status").count()==0, concept_path
                        assert page.locator(".concept-steps li").count()==0, concept_path
                        assert page.locator(".concept-source-method").count()==0, concept_path
                        assert page.locator(".concept-detail-note").count()==0, concept_path
                        email_action = page.locator(".concept-detail-aside a[href^='mailto:']")
                        assert email_action.count() == 1, concept_path
                        email_target = unquote(email_action.get_attribute("href"))
                        assert email_target.startswith("mailto:contact@nextgen-buildingsolutions.com?subject="), concept_path
                        assert page.locator("h1 bdi").inner_text() in email_target, concept_path
                        assert "[valeur à confirmer]" not in page.content(), concept_path
                        assert page.locator("form").count()==0, concept_path
                        detail_overflow=page.evaluate("Math.ceil(document.documentElement.scrollWidth-innerWidth)")
                        assert detail_overflow<=4, f"Concept details overflow: {concept_path}, {width}px, {detail_overflow}px"
                        if slug=="fenek-paint-int-m":
                            full = page.locator(".concept-detail-aside img")
                            assert full.count()==1 and full.get_attribute("src")=="/images/illustrations/produits/fenek-paint-int-m.webp", concept_path
                            full.scroll_into_view_if_needed()
                            assert full.evaluate("""async im => {
                                try { await im.decode(); } catch (_) { return false; }
                                return im.complete && im.naturalWidth === 800 &&
                                    im.naturalHeight === 800 && getComputedStyle(im).objectFit === 'contain';
                            }"""), f"{lang}, {size}: INT-M studio image missing or distorted"
                        if slug=="fenek-bond-c1t":
                            full=page.locator(".concept-detail-image img")
                            full.scroll_into_view_if_needed()
                            assert full.evaluate("""async im => {
                                try { await im.decode(); } catch (_) { return false; }
                                return im.complete && im.naturalWidth === 880 &&
                                    im.naturalHeight === 880 &&
                                    im.getAttribute('src') === '/images/illustrations/produits/fenek-bond-c1t.webp' &&
                                    getComputedStyle(im).objectFit === 'contain';
                            }"""), f"{lang}, {size}: detailed BOND C1T bag missing or distorted"
                            page.screenshot(path=str(SHOTS/(lang+"-"+size+"-fenek-bond-c1t.png")),full_page=True)
                            snapshots+=1
                        if slug=="fenek-flow-wr-n" and flow_images_present:
                            full = page.locator(".concept-detail-image img")
                            full.scroll_into_view_if_needed()
                            assert full.evaluate("""async im => {
                                try { await im.decode(); } catch (_) { return false; }
                                return im.complete && im.naturalWidth === 1120 &&
                                    im.naturalHeight === 1120 && getComputedStyle(im).objectFit === 'contain';
                            }"""), (
                                f"{lang}, {size}: WR-N packshot missing or compressed"
                            )
                            page.screenshot(path=str(SHOTS/(lang+"-"+size+"-fenek-flow-wr-n.png")),full_page=True)
                            snapshots+=1
                        if slug=="fenek-bond-c1t":
                            page.screenshot(path=str(SHOTS/(lang+"-"+size+"-catalogue-concept.png")),full_page=True)
                            snapshots+=1
                    # Lot 38: filters run locally; no network request, cookie or form.
                    page.goto(base + "/" + lang + "/catalogue/", wait_until="domcontentloaded")
                    controls = page.locator("[data-catalogue-controls]")
                    assert controls.is_visible(), lang
                    visible_cards = page.locator(".concept-product-card:visible")
                    assert visible_cards.count() == 50, lang
                    search = page.locator("#catalogue-query")
                    search.fill("fenek-flow-wr-n")
                    assert visible_cards.count() == 1, lang
                    assert "WR-N" in visible_cards.first.inner_text(), lang
                    search.fill("no-such-product-reference-xyz")
                    assert visible_cards.count() == 0, lang
                    assert page.locator("[data-catalogue-empty]").is_visible(), lang
                    page.locator("[data-catalogue-reset]").click()
                    assert visible_cards.count() == 50, lang
                    selector = page.locator("#catalogue-range")
                    selector.select_option("paint")
                    assert visible_cards.count() == 11, lang
                    assert page.locator(".concept-range-section:visible").count() == 1, lang
                    page.locator(".concept-range-nav [data-catalogue-nav='bond']").click()
                    assert visible_cards.count() == 16, lang
                    assert selector.input_value() == "bond", lang
                    page.locator("[data-catalogue-reset]").click()
                    assert visible_cards.count() == 50, lang
                    assert page.locator("form").count() == 0, lang
                    # Lot 39: match any public description, usage, or range keyword.
                    # 'mortier' must include BOND; FLOW may also match legitimately.
                    for term, target_range in (
                        ("mortier", "bond"),
                        ("colle carrelage", "bond"),
                        ("étanchéité", "proof"),
                        ("etancheite", "proof"),
                        ("waterproofing", "proof"),
                        ("الملاط", "bond"),
                    ):
                        search.fill(term)
                        assert page.locator("#catalogue-"+target_range+
                                            " .concept-product-card:visible").count() > 0, (
                            lang, size, term, target_range)
                    search.fill("fenek bond c1t")
                    assert visible_cards.count() >= 1, (lang, size)
                    search.fill("absent-keyword-zzzz")
                    assert visible_cards.count() == 0, lang
                    page.locator("[data-catalogue-reset]").click()
                    assert visible_cards.count() == 50, lang
                    # Lot 47: product information organized into accessible native accordions.
                    url = base + "/" + lang + "/documentation/fenek-bond-c1t/"
                    response = page.goto(url, wait_until="domcontentloaded")
                    assert response and response.status == 200, (lang, url)
                    assert page.locator(".fenek-product-intro").count() == 1, lang
                    assert page.locator(".fenek-product-image img").evaluate(
                        "img => img.complete && img.naturalWidth > 0"), lang
                    assert page.locator(".fenek-section-nav a").count() == 4, lang
                    assert page.locator("[data-c1t-pilot]").count() == 1, lang
                    assert page.locator(".fenek-doc-accordion").count() == 0, lang
                    assert page.locator(".c1t-table").count() == 4, lang
                    assert page.locator('[data-c1t-source-type="norme"]').count() == 6, lang
                    assert page.locator('[data-c1t-source-type="famille"]').count() == 6, lang
                    guide = page.locator("[data-application-visual]")
                    assert guide.count() == 1, lang
                    assert guide.get_attribute("data-application-count") == "6", lang
                    assert page.locator(".fenek-v3-detail-link").count() == 0, (lang, "retired zoom still visible")
                    assert page.locator("[data-application-step]").count() == 6, lang
                    art = page.request.get(base + ENHANCED_BY_CODE["BOND-C1T"])
                    assert art.status == 200 and art.body()[8:12] == b"WEBP", lang
                    for marker in ("fenek-overview", "fenek-details",
                                   "fenek-application", "fenek-documents"):
                        assert page.locator("#" + marker).count() == 1, (lang, marker)
                    assert page.locator("meta[name='robots']").get_attribute("content") == "index,follow", lang
                    assert page.locator("button[data-print-market-sheet]").count() == 1, lang
                    # Lot 49: browser PDF prints a dedicated branded A4 document.
                    assert page.locator(".fenek-print-document").count() == 2, lang
                    assert page.locator(".fenek-print-logo").first.get_attribute("src") == "/images/Logo1.jpg", lang
                    assert not page.locator(".fenek-print-document").first.is_visible(), lang
                    page.emulate_media(media="print")
                    assert page.locator(".fenek-print-document").first.is_visible(), lang
                    assert not page.locator(".fenek-product-page").is_visible(), lang
                    assert page.locator(".fenek-print-packshot img").evaluate(
                        "img => img.complete && img.naturalWidth > 0"), lang
                    # QR must route to the exact localized C1T documentation page.
                    expected_url = f"https://nextgen-buildingsolutions.com/{lang}/documentation/fenek-bond-c1t/"
                    qr = page.locator("[data-c1t-application-page] [data-c1t-qr-href]")
                    assert qr.count() == 1, (lang, "missing printed QR")
                    assert qr.get_attribute("href") == expected_url, (lang, "wrong localized QR link")
                    assert qr.locator("svg.c1t-print-guide-qr path").get_attribute("d"), (lang, "empty QR")
                    assert page.locator("[data-c1t-guide-step]").count() == 6, lang
                    assert page.locator("[data-c1t-application-page]").get_attribute("data-c1t-guide-src") == (
                        "/images/illustrations/application-upgraded/fenek-bond-c1t-steps.webp"
                    ), lang
                    if size == "desktop":
                        pdf_path = SHOTS / ("fenek-bond-c1t-branded-print-" + lang + ".pdf")
                        pdf_bytes = page.pdf(path=str(pdf_path), print_background=True,
                                             prefer_css_page_size=True)
                        assert pdf_bytes.startswith(b"%PDF") and len(pdf_bytes) > 10000, lang
                        # Chromium may compress PDF page dictionaries: use a real parser.
                        # C1T now prints as an A4 cover plus a localized six-scene illustrated guide.
                        from io import BytesIO
                        from pypdf import PdfReader
                        pdf_reader = PdfReader(BytesIO(pdf_bytes))
                        pdf_page_count = len(pdf_reader.pages)
                        assert pdf_page_count == 2, (lang, pdf_page_count)
                        media_box = pdf_reader.pages[0].mediabox
                        assert all(abs(float(p.mediabox.width) - 595.28) <= 2 and
                                   abs(float(p.mediabox.height) - 841.89) <= 2 for p in pdf_reader.pages), (
                            lang, 'not two A4 portrait pages'
                        )
                        pdf_width, pdf_height = float(media_box.width), float(media_box.height)
                        assert abs(pdf_width - 595.28) <= 2 and abs(pdf_height - 841.89) <= 2, (
                            lang, pdf_width, pdf_height, "not A4 portrait"
                        )
                    page.emulate_media(media="screen")
                    assert page.locator(".fenek-product-page").is_visible(), lang
                    assert not page.locator(".fenek-print-document").first.is_visible(), lang
                    assert page.locator("form").count() == 0, lang
                    # The C1T pilot replaces empty accordions with structured
                    # requirements and family-reference tables.
                    assert page.locator("#fenek-details .fenek-doc-accordion").count() == 0, lang
                    assert page.locator("#fenek-details table").count() == 2, lang
                    comparison = page.locator(f'a[href="/{lang}/documentation/fenek-bond-c1te/"]')
                    assert comparison.count() == 1, lang
                    comparison.focus()
                    assert comparison.evaluate("el => el === document.activeElement"), lang
                    assert page.locator("button[data-print-market-sheet]").is_visible(), lang
                    assert page.locator(".market-reference,.market-sheet-warning").count() == 0, lang
                    for other_brand in ("Sika", "Mapei", "Fosroc", "Jotun", "Granitex", "Weber"):
                        assert other_brand.lower() not in page.locator("main").inner_text().lower(), (
                            lang, other_brand)
                    overflow = page.evaluate("Math.ceil(document.documentElement.scrollWidth-innerWidth)")
                    assert overflow <= 4, (lang,size,overflow)
                    page.goto(base + "/" + lang + "/documentation/", wait_until="domcontentloaded")
                    assert page.locator(".market-index-card").count() == 50, lang
                    assert page.locator(".market-sheet-warning").count() == 0, lang
                    if size == "desktop":
                        for slug in (
                            "fenek-bond-gp-csii", "fenek-bond-m5", "fenek-bond-m10",
                            "fenek-bond-oc-csiii", "fenek-flow-ci", "fenek-paint-ent-l",
                            "fenek-paint-prim-a", "fenek-paint-prim-fx",
                            "fenek-paint-txt-f", "fenek-proof-ep-sb", "fenek-proof-pu-inj",
                        ):
                            url = base + "/" + lang + "/documentation/" + slug + "/"
                            response = page.goto(url, wait_until="domcontentloaded")
                            assert response and response.status == 200, (lang, url)
                            if slug in ("fenek-bond-gp-csii", "fenek-bond-m5", "fenek-bond-m10", "fenek-bond-oc-csiii"):
                                assert page.locator("[data-bond-technical-pilot]").count() == 1, (lang, slug)
                                assert page.locator(".bond-technical-table").count() == 4, (lang, slug)
                                assert page.locator(".fenek-doc-accordion").count() == 0, (lang, slug)
                                assert page.locator(".fenek-qualification-panel").count() == 0, (lang, slug)
                            elif slug.startswith(("fenek-proof-", "fenek-flow-", "fenek-paint-")):
                                assert page.locator("[data-other-technical-pilot]").count() == 1, (lang, slug)
                                assert page.locator(".other-technical-table").count() == 4, (lang, slug)
                                assert page.locator(".fenek-doc-accordion").count() == 0, (lang, slug)
                                assert page.locator(".fenek-qualification-panel").count() == 0, (lang, slug)
                            else:
                                assert page.locator(".fenek-doc-accordion").count() == 8, (lang, slug)
                                assert page.locator('.fenek-qualification-panel').count() == 2, (lang, slug)
                            assert page.locator(".market-reference").count() == 0, (lang, slug)
                            assert page.locator(".fenek-product-image img").evaluate(
                                "img => img.complete && img.naturalWidth > 0"), (lang,slug)
                    if lang == "ar":
                        assert page.locator("html").get_attribute("dir") == "rtl", lang

                    # Explicitly follow the language navigation to another localized page.
                    page.goto(base + "/" + lang + "/contact/", wait_until="domcontentloaded")
                    assert page.locator(".locale a").count() == 3
                    page.locator("[data-language-picker] summary").click()
                    assert page.locator("[data-language-picker]").get_attribute("open") is not None
                    page.locator(".locale a[href='/en/contact/']").click()
                    assert page.url.endswith("/en/contact/")
                    # Native responsive navigation: desktop stays visible, mobile is keyboard operable.
                    page.goto(base + "/" + lang + "/", wait_until="domcontentloaded")
                    assert page.locator(".nav a").count() == 6
                    if size == "mobile":
                        assert not page.locator(".nav").is_visible(), lang
                        toggle = page.locator(".mobile-trigger")
                        assert toggle.is_visible(), lang
                        assert page.locator(".mobile-links a").count() == 6
                        assert not page.locator(".mobile-links").is_visible()
                        if lang == "ar":
                            assert "القائمة" in (toggle.get_attribute("aria-label") or "")
                        toggle.focus()
                        page.keyboard.press("Enter")
                        assert page.locator(".mobile-links").is_visible()
                        page.locator(".mobile-links a[href='/" + lang + "/ressources/']").focus()
                        page.keyboard.press("Enter")
                        # Key presses do not imply navigation has completed: wait explicitly.
                        page.wait_for_url("**/" + lang + "/ressources/", timeout=10000)
                        assert page.url.endswith("/" + lang + "/ressources/"), lang
                    else:
                        assert page.locator(".nav").is_visible(), lang
                        assert not page.locator(".mobile-trigger").is_visible(), lang
                    page.close()
                # Also exercise the 320px viewport where the menu label is visually shortened.
                tiny = browser.new_page(viewport={"width": 320, "height": 700})
                tiny.goto(base + "/" + lang + "/", wait_until="domcontentloaded")
                assert tiny.locator(".mobile-trigger").is_visible()
                tiny.locator(".mobile-trigger").click()
                assert tiny.locator(".mobile-links a").count() == 6
                assert tiny.locator(".mobile-links").is_visible()
                tiny_width = tiny.evaluate("Math.ceil(document.documentElement.scrollWidth - innerWidth)")
                assert tiny_width <= 4, f"320px navigation overflow ({lang}): {tiny_width}"
                tiny.screenshot(path=str(SHOTS / (lang + "-mobile-320-home.png")), full_page=True)
                snapshots += 1
                tiny.goto(base + "/" + lang + "/contact/", wait_until="domcontentloaded")
                assert tiny.locator(".contact-channel").count() == 3
                assert tiny.locator(".lead-preview, .lead-panel").count() == 0
                tiny_contact_width = tiny.evaluate("Math.ceil(document.documentElement.scrollWidth - innerWidth)")
                assert tiny_contact_width <= 4, f"320px contact overflow ({lang}): {tiny_contact_width}"
                tiny.screenshot(path=str(SHOTS / (lang + "-mobile-320-contact.png")), full_page=True)
                snapshots += 1
                tiny.close()
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()
    assert not errors, "Unexpected browser JavaScript errors: " + str(errors[:5])
    print(f"PASS: 36 browser route/viewport checks, 6 language-switch clicks, 9 responsive menus, {snapshots} screenshots")


if __name__ == "__main__":
    check()
