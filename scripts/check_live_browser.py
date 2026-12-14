#!/usr/bin/env python3
"""Lot 120: public, read-only NextGen search journey against deployed Cloudflare.

Requires Playwright Python and Chromium, installed only in GitHub Actions.
No Supabase client, Cloudflare token, real form submissions, or persistence.
"""
from __future__ import annotations

import argparse
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

LANGS = ("fr", "ar", "en")
EXPECTED_LABELS = {"fr": "Rechercher", "ar": "بحث", "en": "Search"}

def verify_live_calculator(browser, base: str, lang: str, width: int) -> None:
    """Read-only estimate: no quote handoff, no uploads, no real requests to sellers."""
    page = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
    methods = []
    page_errors = []
    try:
        page.on("request", lambda request: methods.append((request.method, request.url)))
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        response = page.goto(f"{base}/{lang}/calculateur/", wait_until="domcontentloaded", timeout=30000)
        assert response is not None and response.status == 200, (lang, width, "calculator HTTP")
        assert page.locator("html").get_attribute("lang") == lang
        assert page.locator("html").get_attribute("dir") == ("rtl" if lang == "ar" else "ltr")
        product = page.locator("#fenek-calc-product")
        product.wait_for(state="attached", timeout=20000)
        page.wait_for_function(
            "() => document.querySelector('#fenek-calc-product')?.options.length > 0",
            timeout=20000,
        )
        product.select_option("fenek-bond-c1t")
        note = page.locator("#fenek-calc-product-note")
        assert note.inner_text().strip(), (lang, "missing product description")
        assert page.locator("#fenek-calc-photo").is_visible()
        page.locator("#fenek-calc-measure").select_option("direct")
        area = page.locator("#fenek-calc-fields [data-field='area']")
        area.fill("40")
        result = page.locator("#fenek-calc-result")
        result.wait_for(state="visible", timeout=10000)
        assert page.locator("#fenek-calc-metrics .fenek-calc-metric").count() == 3
        assert page.locator("#fenek-calc-packages li").count() >= 1
        # The same dimensions must yield a different amount for each trowel/bonding method.
        # The trowel selector is deliberately under advanced parameters in the UI.
        page.locator("#fenek-calc-expert").click()
        picker = page.locator("#fenek-calc-application")
        assert picker.is_visible(), (lang, width, "trowel selector should be visible in advanced mode")
        rate_input = page.locator("#fenek-calc-fields [data-field='rate']")
        observed = []
        for method, expected_rate in (
            ("reference", "3"), ("u6", "3.5"), ("u9", "4.5"), ("double", "7")
        ):
            picker.select_option(method)
            assert rate_input.input_value() == expected_rate, (lang, width, method, "rate")
            theoretical_text = page.locator("#fenek-calc-metrics .fenek-calc-metric").first.locator("strong").inner_text()
            observed.append(theoretical_text)
            assert page.locator("#fenek-calc-result-source").inner_text(), (lang, width, "method source")
        assert len(set(observed)) == 4, (lang, width, "all methods produced the same theoretical quantity", observed)
        rate_input.fill("4.2")  # Explicit manual consumption remains editable.
        assert rate_input.input_value() == "4.2"
        picker.select_option("reference")
        assert rate_input.input_value() == "3"
        page.locator("#fenek-calc-project-add").click()
        assert page.locator("#fenek-calc-project-items .fenek-calc-project-line").count() == 1
        page.locator("#fenek-calc-measure").select_option("zones")
        zone = page.locator("#fenek-calc-zones .fenek-calc-zone-row").first
        zone.locator("[data-zone='length']").fill("6")
        zone.locator("[data-zone='width']").fill("5")
        zone.locator("[data-zone='openings']").fill("2")
        result.wait_for(state="visible", timeout=10000)
        # Chantier Pro keeps the optional reverse calculation collapsed by default.
        page.locator("#fenek-calc-inverse summary").click()
        assert page.locator("#fenek-calc-inverse").get_attribute("open") is not None
        page.locator("#fenek-calc-inverse-count").fill("5")
        inverse = page.locator("#fenek-calc-inverse-result")
        assert "m²" in inverse.inner_text(), (lang, "reverse estimate unavailable")
        assert page.locator("#fenek-calc-project-items .fenek-calc-project-line").count() == 1
        assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, (lang, width, "horizontal overflow")
        assert not page_errors, (lang, width, "javascript errors", page_errors[:3])
        # Cloudflare's own browser-insights beacon sends POST /cdn-cgi/rum;
        # do not treat it as a customer order, but reject EVERY other write.
        unexpected = [(method, urlsplit(url).hostname, urlsplit(url).path)
                      for method, url in methods
                      if method not in ("GET", "HEAD")
                      and not (method == "POST"
                               and urlsplit(url).hostname == urlsplit(base).netloc
                               and urlsplit(url).path == "/cdn-cgi/rum")]
        assert not unexpected, (lang, "unexpected business write (method, host, path only)", unexpected[:8])
        assert not any("supabase.co" in url for _method, url in methods), (lang, "unexpected database call")
        print(f"PASS live calculator: {lang} {width}px, C1T / zones / inverse / project / no writes")
    finally:
        page.close()




def verify_all_fenek_calculator_defaults(browser, base: str, lang: str) -> None:
    """Production DOM audit of all 50 defaults, with no business-side writes.

    Source data are the current catalogue in this repository. This complements
    the 43 mathematical full-pack simulations with a true browser rendering
    check for all modes, units and manufacturer-source display.
    """
    import json
    from pathlib import Path
    catalogue = json.loads((Path(__file__).resolve().parents[1] /
                            "src/data/catalogue-projets.json").read_text(encoding="utf8"))
    assert len(catalogue) == 50
    blocked = {"FLOW-CI", "PROOF-EP-ANC", "PROOF-EP-INJ",
               "PROOF-EP-SB", "PROOF-EP-SR", "PROOF-PU-INJ"}
    geometry = "PROOF-PU-SEAL"
    p = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    errors = []
    requests = []
    try:
        p.on("pageerror", lambda error: errors.append(str(error)))
        p.on("request", lambda req: requests.append((req.method, req.url)))
        res = p.goto(f"{base}/{lang}/calculateur/", wait_until="domcontentloaded", timeout=30000)
        assert res is not None and res.status == 200, (lang, "calculator unavailable")
        selector = p.locator("#fenek-calc-product")
        p.wait_for_function("() => document.querySelector('#fenek-calc-product')?.options.length === 50",
                            timeout=20000)
        seen = set()
        for item in catalogue:
            code = item["code"]
            selector.select_option(item["slug"])
            assert selector.input_value() == item["slug"], (lang, code, "selection mismatch")
            seen.add(code)
            source = p.locator("#fenek-calc-source")
            field = p.locator("#fenek-calc-fields")
            if code in blocked:
                assert p.locator("#fenek-calc-form").evaluate("(e)=>e.hidden"), (lang, code, "unsafe estimate enabled")
                assert source.evaluate("(e)=>e.hidden"), (lang, code, "spurious manufacturer source")
                continue
            assert not p.locator("#fenek-calc-form").evaluate("(e)=>e.hidden"), (lang, code, "missing editable form")
            if code == geometry:
                assert field.locator('[data-field="length"]').count() == 1, (lang, code, "joint length")
                assert field.locator('[data-field="gap"]').count() == 1, (lang, code, "joint width")
                assert field.locator('[data-field="depth"]').count() == 1, (lang, code, "joint depth")
                assert source.evaluate("(e)=>e.hidden"), (lang, code, "geometry needs no consumption source")
            else:
                assert not source.evaluate("(e)=>e.hidden"), (lang, code, "manufacturer comparable not shown")
                href = p.locator("#fenek-calc-source-link").get_attribute("href")
                assert href and href.startswith("https://"), (lang, code, "missing manufacturer link")
                selector_input = "density" if code.startswith("BOND-CG") else (
                    "dose" if code.startswith("FLOW-") and code not in ("FLOW-CURE", "FLOW-LAT") else "rate"
                )
                value = field.locator(f'[data-field="{selector_input}"]')
                assert value.count() == 1, (lang, code, "consumption field mismatch", selector_input)
                assert float(value.input_value()) > 0, (lang, code, "unfilled standard value")
        assert len(seen) == 50, (lang, "missing reference", 50-len(seen))
        assert not errors, (lang, "JavaScript errors", errors[:5])
        assert not any("supabase.co" in url for _,url in requests), (lang, "unexpected database query")
        print(f"PASS live 50-reference calculator matrix: {lang}, 43 documented comparables / 6 blocked / 1 geometric joint")
    finally:
        p.close()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--origin", default="https://nextgen-buildingsolutions.com")
    args = ap.parse_args()
    base = args.origin.rstrip("/")
    parsed = urlsplit(base)
    assert parsed.scheme == "https" and parsed.netloc and not parsed.path, "Invalid HTTPS origin"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--no-sandbox"])
        try:
            for lang in LANGS:
                for width in (390, 1440):
                    page = browser.new_page(
                        viewport={"width": width, "height": 850},
                        reduced_motion="reduce",
                    )
                    requests = []
                    page.on("request", lambda req: requests.append(req.url))
                    try:
                        response = page.goto(
                            f"{base}/{lang}/", wait_until="domcontentloaded", timeout=30000
                        )
                        assert response is not None and response.status == 200, (lang, width)
                        assert page.locator("html").get_attribute("lang") == lang
                        trigger = page.locator("[data-search-trigger]")
                        panel = page.locator("[data-search-panel]")
                        label = trigger.locator(".ng-search-trigger-label")
                        assert trigger.is_visible() and panel.is_hidden(), (lang, width)
                        assert EXPECTED_LABELS[lang] == label.inner_text().strip(), (lang, width)
                        assert label.is_visible() == (width == 1440), (lang, width)
                        assert page.evaluate("document.documentElement.scrollWidth-innerWidth") <= 4, (lang, width)
                        trigger.click()
                        assert panel.is_visible() and trigger.get_attribute("aria-expanded") == "true"
                        field = panel.locator("[data-search-input]")
                        assert field.evaluate("el => el === document.activeElement")
                        field.fill("C1T")
                        panel.locator("[data-search-filter='product']").click()
                        result = panel.locator(
                            f"a.ng-search-result[href='/{lang}/catalogue/fenek-bond-c1t/']"
                        )
                        result.wait_for(state="visible", timeout=30000)
                        assert result.inner_text().strip(), (lang, width)
                        assert any("/pagefind/" in url for url in requests), (lang, "Pagefind not loaded")
                        assert not any("supabase.co" in url for url in requests), (lang, "unexpected DB request")
                        page.keyboard.press("Escape")
                        assert panel.is_hidden() and trigger.get_attribute("aria-expanded") == "false"
                        if width == 1440:
                            positions = [x.bounding_box() for x in page.locator(".header .nav a").all()]
                            assert positions and all(x for x in positions)
                            assert max(x["y"] for x in positions) - min(x["y"] for x in positions) <= 4, \
                                (lang, "desktop menu wrapped")
                        print(f"PASS live Chromium: {lang} {width}px, search C1T / Pagefind / keyboard")
                    finally:
                        page.close()
                    verify_live_calculator(browser, base, lang, width)
                verify_all_fenek_calculator_defaults(browser, base, lang)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
