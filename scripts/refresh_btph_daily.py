#!/usr/bin/env python3
"""Collect up to 15 verified APS BTPH articles and refresh five visible headlines.

GitHub Actions executes this server-side; visitor browsers never contact APS.
Freshness, genuine article pages, publication dates and fixed quotas are checked
before touching the versioned editorial register. New non-French copy explicitly
labels the unchanged original French title rather than inventing a translation.
"""
from __future__ import annotations

import argparse
from datetime import date, datetime, timedelta, timezone
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

import requests

ROOT = Path(__file__).resolve().parents[1]
TICKER = ROOT / "src/data/nextgen-ticker.ts"
CATEGORY_URL = "https://www.aps.dz/fr/economie/habitat-et-infrastructure"
CATEGORY_URLS = (
    CATEGORY_URL,
    "https://www.aps.dz/fr/algerie/developpement",
)
ARTICLE_PREFIXES = tuple(url + "/" for url in CATEGORY_URLS)
ARTICLES = re.compile(
    r"(?:https://www\.aps\.dz)?(/fr/(?:economie/habitat-et-infrastructure|algerie/developpement)/[a-z0-9]{6,16}-[a-z0-9%-]+)",
    re.I,
)
BT_PH_RECORD = re.compile(
    r"  \{\s*\n\s*id:'[^']+',category:'btph',.*?\n  \},",
    re.S,
)
MONTHS = {
    "janvier": 1, "février": 2, "fevrier": 2, "mars": 3, "avril": 4,
    "mai": 5, "juin": 6, "juillet": 7, "août": 8, "aout": 8,
    "septembre": 9, "octobre": 10, "novembre": 11, "décembre": 12, "decembre": 12,
}
FR_DATE = re.compile(
    r"\b(\d{1,2})\s+(" + "|".join(MONTHS) + r")\s+(20\d{2})\b",
    re.I,
)
MAX_AGE_DAYS = 16
EXPIRES_AFTER_DAYS = 21
MIN_VERIFIED = 5  # Safety threshold for the five visible headlines.
TARGET_VERIFIED = 15  # Try to verify and audit fifteen genuine APS articles.
MAX_FETCH = 36  # Two official categories, bounded to avoid excessive scraping.


class APSArticle(HTMLParser):
    """Read the visible article heading and publication date, never scripts."""
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.skip = 0
        self.article_depth = 0
        self.h1_depth = 0
        self.heading: list[str] = []
        self.article_text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("script", "style", "noscript"):
            self.skip += 1
            return
        if self.skip:
            return
        if self.article_depth:
            self.article_depth += 1
        elif tag == "article":
            self.article_depth = 1
        if self.h1_depth:
            self.h1_depth += 1
        elif tag == "h1" and self.article_depth:
            self.h1_depth = 1

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "noscript"):
            self.skip = max(self.skip - 1, 0)
            return
        if self.skip:
            return
        if self.h1_depth:
            self.h1_depth -= 1
        if self.article_depth:
            self.article_depth -= 1

    def handle_data(self, data: str) -> None:
        if self.skip or not self.article_depth:
            return
        if self.h1_depth:
            self.heading.append(data)
        self.article_text.append(data)


def clean(text: str) -> str:
    return " ".join(unescape(text).split())


def parse_aps_article(html: str, url: str, today: date) -> dict[str, str]:
    prefix = next((p for p in ARTICLE_PREFIXES if url.startswith(p)), None)
    if prefix is None or not re.fullmatch(
        r"[a-z0-9]{6,16}-[a-z0-9%-]+", url[len(prefix):], re.I
    ):
        raise ValueError("Unexpected APS article URL")
    parser = APSArticle()
    parser.feed(html)
    title = clean(" ".join(parser.heading))
    body = clean(" ".join(parser.article_text))
    if not 24 <= len(title) <= 190 or "<" in title or ">" in title or "http" in title.lower():
        raise ValueError("No safe headline found on APS article")
    match = FR_DATE.search(body)
    if not match:
        raise ValueError("No publication date in the APS article")
    published = date(int(match.group(3)), MONTHS[match.group(2).lower()], int(match.group(1)))
    if not date(2025, 1, 1) <= published <= today:
        raise ValueError("Future or invalid APS article date")
    if (today - published).days > MAX_AGE_DAYS:
        raise ValueError("APS article is not recent")
    # Limit display to a short, attributed source headline.
    words = title.split()
    if len(words) > 22:
        title = " ".join(words[:22]) + "…"
    key = url[len(prefix):].split("-", 1)[0].lower()
    return {
        "id": "aps-" + key,
        "sourceUrl": url,
        "published": published.isoformat(),
        "expires": (published + timedelta(days=EXPIRES_AFTER_DAYS)).isoformat(),
        "title": title,
    }


def extract_urls(html: str) -> list[str]:
    found: list[str] = []
    for m in ARTICLES.finditer(html):
        url = "https://www.aps.dz" + m.group(1)
        if url not in found:
            found.append(url)
    return found


def fetch_verified_articles(today: date, get=requests.get) -> list[dict[str, str]]:
    head = {"User-Agent": "NextGenEditorialCheck/1.0 (+github.com/Verwolfy/nextgen-website)"}
    # Retrieve two APS category listings: the first typically offers 12 stories;
    # the second supplies additional public-works/water/development reporting.
    urls: list[str] = []
    for category in CATEGORY_URLS:
        try:
            response = get(category, timeout=20, headers=head)
            response.raise_for_status()
            if response.url.rstrip("/") != category:
                raise ValueError("Unexpected APS category redirect")
            for url in extract_urls(response.text):
                if url not in urls:
                    urls.append(url)
        except (requests.RequestException, ValueError) as exc:
            print(f"::warning::APS category unavailable: {category}: {type(exc).__name__}")
    if not urls:
        raise ValueError("APS categories have no verifiable article links")
    verified: list[dict[str, str]] = []
    seen_ids: set[str] = set()
    for url in urls[:MAX_FETCH]:
        try:
            page = get(url, timeout=20, headers=head)
            page.raise_for_status()
            if page.url != url:
                raise ValueError("Unexpected APS article redirect")
            item = parse_aps_article(page.text, url, today)
            if item["id"] in seen_ids:
                continue
            verified.append(item)
            seen_ids.add(item["id"])
            if len(verified) >= TARGET_VERIFIED:
                break
        except (requests.RequestException, ValueError) as exc:
            print(f"::warning::APS article skipped: {url}: {type(exc).__name__}")
    return sorted(verified, key=lambda x: (x["published"], x["id"]), reverse=True)


def parse_current_records(content: str) -> list[dict[str, str]]:
    matches = list(BT_PH_RECORD.finditer(content))
    if len(matches) != 5:
        raise ValueError("Exactly five current BTPH records required")
    rows = []
    for m in matches:
        match = re.search(
            r"id:'([^']+)',category:'btph',published:'(\d{4}-\d{2}-\d{2})',"
            r"expires:'(\d{4}-\d{2}-\d{2})',source:'APS',\s*sourceUrl:'([^']+)'",
            m.group(0),
        )
        if not match:
            raise ValueError("Malformed existing BTPH record")
        rows.append({
            "id": match.group(1), "published": match.group(2),
            "expires": match.group(3), "sourceUrl": match.group(4),
            "raw": m.group(0),
        })
    return rows


def format_record(item: dict[str, str]) -> str:
    fr = item["title"]
    # Do not pretend the source's French title has been translated by APS.
    ar = "عنوان وكالة الأنباء الجزائرية بالفرنسية: " + fr
    en = "APS headline in French: " + fr
    text = ",".join(
        f"{lang}:{json.dumps(value, ensure_ascii=False)}"
        for lang, value in (("fr", fr), ("ar", ar), ("en", en))
    )
    return (
        "  {\n"
        f"    id:'{item['id']}',category:'btph',published:'{item['published']}',"
        f"expires:'{item['expires']}',source:'APS',\n"
        f"    sourceUrl:'{item['sourceUrl']}',\n"
        f"    text:{{{text}}},\n"
        "  },"
    )


def rewrite_btph(content: str, verified: list[dict[str, str]], today: date) -> tuple[str, int]:
    old = parse_current_records(content)
    if len(verified) < MIN_VERIFIED:
        raise ValueError("Insufficient verified recent APS items")
    if len({x["id"] for x in verified}) != len(verified) or len(
        {x["sourceUrl"] for x in verified}
    ) != len(verified):
        raise ValueError("Duplicate APS article identifiers")
    old_by_url = {r["sourceUrl"]: r for r in old}
    records: list[str] = []
    for item in sorted(verified, key=lambda x: (x["published"], x["id"]), reverse=True)[:5]:
        previous = old_by_url.get(item["sourceUrl"])
        if (previous and previous["published"] == item["published"]
                and previous["expires"] == item["expires"]
                and previous["expires"] >= today.isoformat()):
            records.append(previous["raw"])
        else:
            records.append(format_record(item))
    occurrences = list(BT_PH_RECORD.finditer(content))
    if len(occurrences) != 5:
        raise ValueError("Unexpected BTPH slot count")
    start, end = occurrences[0].start(), occurrences[-1].end()
    if len(list(BT_PH_RECORD.finditer(content[start:end]))) != 5:
        raise ValueError("BTPH slots are not contiguous")
    updated = content[:start] + "\n".join(records) + content[end:]
    for category, n in (("btph", 5), ("economy", 2), ("innovation", 1)):
        if updated.count(f"category:'{category}'") != n:
            raise ValueError("Ticker category quota mismatch")
    return updated, sum(a != b["raw"] for a, b in zip(records, old))


def run(args: argparse.Namespace) -> int:
    today = date.fromisoformat(args.today) if args.today else datetime.now(timezone.utc).date()
    report: dict = {"checked_at_utc": today.isoformat(), "sources": list(CATEGORY_URLS),
                    "target_verified": TARGET_VERIFIED, "display_slots": 5,
                    "status": "no_update", "verified": 0, "replaced": 0}
    try:
        current = TICKER.read_text(encoding="utf-8")
        parse_current_records(current)
        if args.fixture:
            data = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
            verified = [
                parse_aps_article(record["html"], record["url"], today)
                for record in data["articles"]
            ]
        else:
            verified = fetch_verified_articles(today)
        report["verified"] = len(verified)
        report["verified_urls"] = [x["sourceUrl"] for x in verified]
        if len(verified) < MIN_VERIFIED:
            report.update(status="insufficient_sources",
                          reason="Fewer than five recent articles with a validated APS source and date")
        else:
            updated, n = rewrite_btph(current, verified, today)
            report.update(status="updated" if updated != current else "unchanged",
                          replaced=n, publication_dates=[x["published"] for x in verified[:5]],
                          selected_urls=[x["sourceUrl"] for x in verified[:5]])
            if updated != current and not args.dry_run:
                TICKER.write_text(updated, encoding="utf-8")
    except (requests.RequestException, ValueError, KeyError) as exc:
        report.update(status="source_unavailable",
                      reason=f"{type(exc).__name__}: {str(exc)[:350]}")
        print(f"::warning::No BTPH headline replaced: {report['reason']}")
    return finish(report, args.report)


def finish(report: dict, path: str | None) -> int:
    print(json.dumps(report, sort_keys=True, indent=2, ensure_ascii=False))
    if path:
        file = Path(path)
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(json.dumps(report, sort_keys=True, indent=2, ensure_ascii=False) + "\n",
                        encoding="utf-8")
    return 0  # Failure to verify a third-party page must never fabricate news.


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--report")
    p.add_argument("--today", help="UTC ISO date override for offline tests")
    p.add_argument("--fixture", help="Offline JSON: {'articles': [{'url':..., 'html':...}]}")
    p.add_argument("--dry-run", action="store_true")
    return run(p.parse_args())


if __name__ == "__main__":
    sys.exit(main())
