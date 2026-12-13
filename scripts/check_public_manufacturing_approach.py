#!/usr/bin/env python3
"""Verify approved industrial story on public NextGen site. Read-only GET only.

This checks the deployed FR/AR/EN DOM structure and the local visual's exact
SHA256 bytes. It does not claim to prove Cloudflare's commit SHA or visual
pixel-perfection.
"""
from __future__ import annotations
import hashlib
import html
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
import sys
if __package__ in (None, ''):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.check_live_video_deployment import inspect_url

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://nextgen-buildingsolutions.com"
PAGES = {
    "fr": ("Notre démarche industrielle", "Concevoir pour le terrain",
           "Produire avec méthode", "Distribuer et accompagner"),
    "ar": ("منهجيتنا الصناعية", "تصميم حلول للميدان",
           "تصنيع بمنهجية واضحة", "التوزيع والمرافقة"),
    "en": ("Our manufacturing approach", "Design for the jobsite",
           "Manufacture with purpose", "Distribute and support"),
}
ASSETS = ("industrial-nextgen-scenes.avif",)
SECTION_MARKERS = (
    "industrial-scene__slice--1", "industrial-scene__slice--2",
    "industrial-scene__slice--3", "industrial-step__number",
    "industrial-cta__button"
)
REPORT = ROOT / ".ci-artifacts/lot80-public-demarche.json"

def audit_page(lang: str) -> dict:
    url = f"{ORIGIN}/{lang}/a-propos/?verification=industrial-v3"
    meta, body = inspect_url(url)
    text = html.unescape(body.decode("utf-8", errors="replace")) if meta["status"] == 200 else ""
    markers = {s: s in text for s in PAGES[lang]}
    composition = {s: s in text for s in SECTION_MARKERS}
    indexable = 'name="robots" content="index,follow"' in text
    passed = (meta["status"] == 200 and not meta.get("oversized")
              and all(markers.values()) and all(composition.values()) and indexable)
    return {"lang": lang, "url": url, "http": meta["status"],
            "result": "new_content_visible" if passed else "content_not_confirmed",
            "markers": markers, "composition": composition, "indexable": indexable}

def audit_asset(asset: str) -> dict:
    url = f"{ORIGIN}/images/illustrations/approche/{asset}?verification=industrial-v3"
    meta, body = inspect_url(url)
    expected = (ROOT / "public/images/illustrations/approche" / asset).read_bytes()
    match = (meta["status"] == 200 and not meta.get("oversized")
             and hashlib.sha256(body).digest() == hashlib.sha256(expected).digest())
    return {"asset": asset, "http": meta["status"], "sha256_matches_source": match}

def audit_once() -> dict:
    pages = [audit_page(lang) for lang in ("fr", "ar", "en")]
    # Never request media if a page is not yet displaying the new structure.
    assets = [audit_asset(s) for s in ASSETS] if all(
        p["result"] == "new_content_visible" for p in pages) else []
    return {"checked_utc": datetime.now(timezone.utc).isoformat(),
            "origin": ORIGIN, "pages": pages, "assets": assets,
            "new_industrial_section_verified": len(assets) == len(ASSETS)
              and all(a["sha256_matches_source"] for a in assets),
            "release_commit_exactly_verified": False,
            "read_only": True, "deployment_performed": False}

def write_report(result: dict) -> None:
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as stream:
            stream.write("\n## Démarche industrielle — contrôle public en lecture seule\n\n")
            stream.write("| Langue | HTTP | Nouvelle composition | indexable |\n|---|---|---|---|\n")
            for p in result["pages"]:
                stream.write(f"| {p['lang']} | {p['http']} | {p['result']} | {p['indexable']} |\n")
            stream.write(f"\nPanorama AVIF vérifié : {len(result['assets'])}/{len(ASSETS)}\n\n")
            stream.write("**Section conforme : " + str(result["new_industrial_section_verified"])
                         + "**. Diagnostic sans modification distante ni preuve de SHA Cloudflare.\n")

def main() -> int:
    last = {}
    for attempt in range(4):
        last = audit_once()
        last["attempt"] = attempt + 1
        if last["new_industrial_section_verified"]:
            break
        if attempt < 3:
            time.sleep(30)
    last["expected_github_main_sha"] = os.environ.get("GITHUB_SHA", "unavailable")
    write_report(last)
    return 0 if last["new_industrial_section_verified"] else 1

if __name__ == "__main__":
    raise SystemExit(main())
