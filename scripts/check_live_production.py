#!/usr/bin/env python3
"""Lot 120: read-only Cloudflare Pages production release and content smoke test.

Checks exact Git commit via the build-time public /deployment.json marker, then
public localized pages, signature capsule, Pagefind index, and privacy guards.
No Cloudflare token, Supabase access, POST request, or state-changing action.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
from html.parser import HTMLParser
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

LANGS = ("fr", "ar", "en")
LABELS = {"fr": "Rechercher", "ar": "بحث", "en": "Search"}
EXPECTED_DIR = {"fr": "ltr", "ar": "rtl", "en": "ltr"}
CATEGORY_ROUTES = {
    "product": "catalogue/fenek-bond-c1t/",
    "sheet": "documentation/fenek-bond-c1t/",
    "application": "gammes/bond/",
}
MAX_BYTES = 4 * 1024 * 1024
BRAND_MEDIA = {
    "/videos/nextgen-header-logo-v1.mp4":
        "ae3ec46c8123065c3178f0543de93ba8d1d8a8a646dff0a22c8bd4f1e277f116",
    "/videos/nextgen-header-logo-v1.webm":
        "08162155ad64397604bbcd81befafec000b39f6c190999542a2788dd41bfb94d",
    "/images/nextgen-header-logo-poster-v1.webp":
        "a35f94aefd101087cc9a1609935790d1b64b79c938d782cb363ebe783753a60a",
}

# Lot 124 — final About video: exact public binary assets, never interim media.
ABOUT_MEDIA = {
    "/videos/nextgen-about-v4.mp4":
        "46ab654f906dbe4e679c5b96fbed7b79b5cce143e288117a923470a9d7443e71",
    "/videos/nextgen-about-v4.webm":
        "33b312897fd3443c6424c8ea4dd4a69db4d608f7b3c59b1aa6d8e19e8054d327",
    "/videos/nextgen-about-v4-poster.webp":
        "071ecc7f73af7c9b5fec5c5f55b28ac755739c78cc8edc4c7b376c85107373e5",
}


def fetch(origin: str, path: str, timeout: float) -> bytes:
    """HTTP GET only: predictable public origin and bounded body."""
    assert origin.startswith("https://") and path.startswith("/")
    request = Request(
        origin.rstrip("/") + path,
        headers={
            "User-Agent": "NextGen-LiveSmoke/1.0 (+GitHub-Actions)",
            "Accept": "*/*",
            "Cache-Control": "no-cache",
        },
        method="GET",
    )
    with urlopen(request, timeout=timeout) as response:
        if response.status != 200:
            raise AssertionError(f"{path}: unexpected HTTP {response.status}")
        final = urlsplit(response.geturl())
        if final.scheme != "https" or final.netloc != urlsplit(origin).netloc:
            raise AssertionError(f"{path}: unexpected redirect to {final.netloc}")
        result = response.read(MAX_BYTES + 1)
        if len(result) > MAX_BYTES:
            raise AssertionError(f"{path}: body larger than {MAX_BYTES} bytes")
        return result


def validate_unauthenticated_distributor_reply(
    status: int, headers, raw: bytes, endpoint: str
) -> None:
    """A private distributor API must fail closed with an uncacheable JSON error."""
    if status not in (401, 403, 503):
        raise AssertionError(f"{endpoint}: unexpected anonymous HTTP {status}")
    cache = (headers.get("Cache-Control") or "").lower().replace(" ", "")
    if "no-store" not in cache.split(",") or "private" not in cache.split(","):
        raise AssertionError(f"{endpoint}: anonymous API response not private/no-store")
    ctype = (headers.get("Content-Type") or "").lower()
    if not ctype.startswith("application/json"):
        raise AssertionError(f"{endpoint}: expected JSON, got non-JSON response")
    vary = (headers.get("Vary") or "").lower()
    if "authorization" not in vary:
        raise AssertionError(f"{endpoint}: missing Authorization cache variance")
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError) as exc:
        raise AssertionError(f"{endpoint}: invalid JSON") from exc
    if not isinstance(data, dict) or data.get("ok") is not False:
        raise AssertionError(f"{endpoint}: unexpected anonymous payload")
    if not isinstance(data.get("code"), str) or len(data["code"]) > 100:
        raise AssertionError(f"{endpoint}: missing safe error code")
    if any(key in data for key in ("orders", "distributors", "memberships", "token", "users")):
        raise AssertionError(f"{endpoint}: private data in anonymous response")


def verify_anonymous_distributor_boundaries(origin: str, timeout: float) -> None:
    """Read-only GET requests, no credentials, no order or account creation."""
    for path in ("/api/site-distrib/me", "/api/site-distrib/orders"):
        req = Request(
            origin + path,
            headers={"User-Agent": "NextGen-PrivateBoundaryReadonly/1.0", "Accept": "application/json"},
            method="GET",
        )
        try:
            with urlopen(req, timeout=timeout) as response:
                status, headers, payload = response.status, response.headers, response.read(4097)
        except HTTPError as exc:
            status, headers, payload = exc.code, exc.headers, exc.read(4097)
        if len(payload) > 4096:
            raise AssertionError(f"{path}: oversized anonymous response")
        validate_unauthenticated_distributor_reply(status, headers, payload, path)
        print(f"PASS anonymous distributor boundary: {path} HTTP {status}, private/no-store")


def validate_marker(raw: bytes, expected_sha: str) -> str:
    """Do not accept an outdated Cloudflare deployment as a successful release."""
    data = json.loads(raw.decode("utf-8"))
    if not isinstance(data, dict) or data.get("application") != "nextgen-website":
        raise AssertionError("Missing NextGen deployment identity")
    commit = data.get("commit", "")
    if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise AssertionError("Missing /deployment.json commit SHA")
    if data.get("branch") != "main":
        raise AssertionError("Production marker must belong to main")
    if commit != expected_sha.lower():
        raise AssertionError(f"Cloudflare serves {commit[:10]}, waiting for {expected_sha[:10]}")
    return commit


class PageMarkup(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.lang = ""
        self.direction = ""
        self.main_kind = []
        self.triggers = []
        self.panels = []
        self.inputs = []
        self.labels = []
        self._in_label = False
        self.form_count = 0
        self.robots = ""

    def handle_starttag(self, tag, pairs) -> None:
        attrs = dict(pairs)
        if tag == "html":
            self.lang, self.direction = attrs.get("lang", ""), attrs.get("dir", "")
        if tag == "main" and "data-pagefind-body" in attrs:
            self.main_kind.append(attrs.get("data-pagefind-filter"))
        if tag == "button" and "data-search-trigger" in attrs:
            self.triggers.append(attrs)
        if tag == "div" and "data-search-panel" in attrs:
            self.panels.append(attrs)
        if tag == "input" and "data-search-input" in attrs:
            self.inputs.append(attrs)
        if tag == "span" and "ng-search-trigger-label" in (attrs.get("class") or "").split():
            self._in_label = True
        if tag == "meta" and attrs.get("name") == "robots":
            self.robots = attrs.get("content", "")
        if tag == "form":
            self.form_count += 1

    def handle_endtag(self, tag) -> None:
        if tag == "span" and self._in_label:
            self._in_label = False

    def handle_data(self, data: str) -> None:
        if self._in_label:
            self.labels.append(data.strip())


def validate_html(raw: bytes, lang: str, kind: str = "page") -> None:
    text = raw.decode("utf-8")
    html = PageMarkup()
    html.feed(text)
    assert html.lang == lang and html.direction == EXPECTED_DIR[lang], (lang, "language/RTL")
    assert html.main_kind == [f"kind:{kind}"], (lang, kind, html.main_kind)
    assert len(html.triggers) == len(html.panels) == len(html.inputs) == 1, (lang, "search UI")
    assert html.triggers[0].get("aria-expanded") == "false", (lang, "expanded default")
    assert "hidden" in html.panels[0], (lang, "hidden initial panel")
    assert html.inputs[0].get("type") == "search", (lang, "search input")
    assert LABELS[lang] in html.labels, (lang, "localized capsule", html.labels)
    assert "ng-search-signal" in text, (lang, "signature signal")
    assert html.robots == "index,follow", (lang, "public SEO guard", html.robots)
    assert html.form_count == 0, (lang, "no lead collection")
    assert "SUPABASE_SERVICE_ROLE_KEY" not in text, (lang, "no secret exposure")


def verify_content(origin: str, timeout: float) -> None:
    """Verify publicly accessible content, never private Supabase source."""
    for lang in LANGS:
        homepage = fetch(origin, f"/{lang}/", timeout)
        validate_html(homepage, lang)
        text = homepage.decode("utf-8")
        for asset in BRAND_MEDIA:
            if asset not in text:
                raise AssertionError(f"/{lang}/: missing animated logo asset {asset}")
        if "data-header-brand" not in text or "data-header-brand-video" not in text:
            raise AssertionError(f"/{lang}/: missing accessible animated header logo")
        print(f"PASS /{lang}/ : local search, animated brand, Pagefind scope, indexable")
        for kind, suffix in CATEGORY_ROUTES.items():
            validate_html(fetch(origin, f"/{lang}/{suffix}", timeout), lang, kind)
        print(f"PASS /{lang}/ : product, application and sheet routes")

    # About video is the newest user-supplied 10s presentation.
    for lang in LANGS:
        html = fetch(origin, f"/{lang}/a-propos/", timeout)
        validate_html(html, lang)
        page = html.decode("utf-8")
        for asset in ABOUT_MEDIA:
            if asset not in page:
                raise AssertionError(f"/{lang}/a-propos/: missing final About media {asset}")
        if 'data-about-video-version="v4"' not in page:
            raise AssertionError(f"/{lang}/a-propos/: interim About video still in use")
    print("PASS About video v4 in FR/AR/EN, public indexation")

    for asset, digest in ABOUT_MEDIA.items():
        public_bytes = fetch(origin, asset, timeout)
        if hashlib.sha256(public_bytes).hexdigest() != digest:
            raise AssertionError(f"Live optimized final About media altered: {asset}")
    print("PASS final About MP4/WebM and poster WebP (exact SHA256)", flush=True)

    # Lot 126: verify the actual new mockup and the corrected bag/canister
    # figures on the deployed site (not merely the GitHub source).
    cm_image = "/images/illustrations/produits/fenek-proof-cm-o2p-sac-20kg-v2.webp"
    cm_expected = {
        "fr": "Kit : sac 20 kg + bidon 10 kg (30 kg au total)",
        "en": "Kit: 20 kg bag + 10 kg canister (30 kg total)",
        "ar": "طقم: كيس 20 كغ + عبوة 10 كغ (30 كغ إجمالاً)",
    }
    for lang in LANGS:
        for path in (
            f"/{lang}/catalogue/fenek-proof-cm-o2p/",
            f"/{lang}/documentation/fenek-proof-cm-o2p/",
        ):
            html = fetch(origin, path, timeout).decode("utf-8")
            if cm_image not in html:
                raise AssertionError(f"{path}: old CM-O2P mockup still served")
            if cm_expected[lang] not in html:
                raise AssertionError(f"{path}: outdated CM-O2P bag/canister packaging")
            if "Kit : sac 30 kg + bidon 10 kg" in html:
                raise AssertionError(f"{path}: obsolete 30 kg bag still displayed")
        listing = fetch(origin, f"/{lang}/catalogue/", timeout).decode("utf-8")
        if cm_image not in listing:
            raise AssertionError(f"/{lang}/catalogue/: obsolete CM-O2P image")
    art = fetch(origin, cm_image, timeout)
    if hashlib.sha256(art).hexdigest() != "552f3f850fca117410d0268265f5f7db8c4506dcbc93620ba07529657ea291b7":
        raise AssertionError("CM-O2P production artwork differs from the optimized approved image")
    print("PASS CM-O2P 20 kg bag + 10 kg canister, 30 kg kit, exact artwork across FR/AR/EN", flush=True)

    js = fetch(origin, "/pagefind/pagefind.js", timeout)
    assert len(js) > 100 and b"<html" not in js[:300].lower(), "Missing Pagefind runtime"
    entry = json.loads(fetch(origin, "/pagefind/pagefind-entry.json", timeout))
    languages = entry.get("languages")
    assert isinstance(languages, (dict, list)), "Missing Pagefind language manifest"
    assert set(LANGS).issubset(set(languages)), "Incomplete FR/AR/EN Pagefind index"
    print("PASS Pagefind runtime and FR/AR/EN index")

    for asset, digest in BRAND_MEDIA.items():
        public_bytes = fetch(origin, asset, timeout)
        if hashlib.sha256(public_bytes).hexdigest() != digest:
            raise AssertionError(f"Live NextGen animated-logo asset altered: {asset}")
    print("PASS optimized MP4/WebM/WebP assets (exact SHA256)", flush=True)

    products = json.loads(fetch(origin, "/data/products.json", timeout))
    assert products == [], "Unpublished product data unexpectedly accessible"
    robots = fetch(origin, "/robots.txt", timeout).decode("utf-8")
    assert "Allow: /" in robots, "Public robots.txt must allow indexation"
    for lang in LANGS:
        for private in ("admin", "espace-distributeur", "espace-pro"):
            assert f"Disallow: /{lang}/{private}/" in robots, (lang, private, "private robots guard")
    print("PASS privacy guards (no unpublished products; private routes disallowed)")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--origin", default="https://nextgen-buildingsolutions.com")
    parser.add_argument("--expected-sha", required=True)
    parser.add_argument("--attempts", type=int, default=24)
    parser.add_argument("--interval", type=float, default=20)
    parser.add_argument("--timeout", type=float, default=15)
    args = parser.parse_args()
    assert re.fullmatch(r"[0-9a-f]{40}", args.expected_sha.lower()), "Invalid expected SHA"
    assert args.attempts >= 1 and 0 <= args.interval <= 60 and 0 < args.timeout <= 30
    parsed = urlsplit(args.origin)
    assert parsed.scheme == "https" and parsed.netloc and not parsed.path.rstrip("/"), "HTTPS origin required"
    origin = args.origin.rstrip("/")

    for attempt in range(1, args.attempts + 1):
        try:
            current = validate_marker(
                fetch(origin, "/deployment.json", args.timeout),
                args.expected_sha.lower(),
            )
            print(f"PASS Cloudflare deployment: {current} ({attempt}/{args.attempts})")
            break
        except (AssertionError, HTTPError, URLError, ValueError, TimeoutError, OSError) as exc:
            print(f"Cloudflare not ready ({attempt}/{args.attempts}): {exc}", flush=True)
            if attempt == args.attempts:
                raise AssertionError("Latest main commit not yet live on Cloudflare") from exc
            time.sleep(args.interval)

    verify_content(origin, args.timeout)
    verify_anonymous_distributor_boundaries(origin, args.timeout)
    print("PASS LIVE NextGen production checks; no Cloudflare or database mutations")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (AssertionError, ValueError, HTTPError, URLError, TimeoutError, OSError) as exc:
        print(f"FAIL NextGen production smoke: {exc}", file=sys.stderr)
        sys.exit(1)
