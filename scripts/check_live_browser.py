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
        finally:
            browser.close()


if __name__ == "__main__":
    main()
