#!/usr/bin/env python3
"""Replace the physically impossible CM-O2P mixing scene on the current main sprite.

The generated photograph has a two-handed mixer grip, both components resting on
the ground, and the full set of PPE. The remaining five installation stages are
kept visually unchanged (allowing only WebP recompression).
"""
from __future__ import annotations
import hashlib
import json
import shutil
import statistics
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
ASSET = ROOT / "scripts/assets/fenek-proof-cm-o2p-step02-corrected.webp"
SPRITE = ROOT / "public/images/illustrations/application-upgraded/fenek-proof-cm-o2p-steps.webp"
MANIFESTS = [
    ROOT / "src/data/fenek-v3-manuals.json",
    ROOT / "src/data/fenek-enhanced-artwork.json",
]
REPORT = ROOT / "docs/illustrations/CM_O2P_MALAXAGE_CORRECTION_20261214.json"
AUDIT = ROOT / "docs/illustrations/AUDIT_VISUEL_50_PLANCHES_20261214.md"
REPRISE = ROOT / "docs/REPRISE_PROJET_NEXTGEN.md"
CODE = "PROOF-CM-O2P"
EXPECTED_MASTER = "137cef6b43074ff6e8d46cfabbde6f7eb2f5548c2b3ef1793558892f0e76ff68"


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def panel(sheet: Image.Image, number: int) -> Image.Image:
    pos = number - 1
    x, y = 540 * (pos % 3), 360 * (pos // 3)
    return sheet.crop((x, y, x + 540, y + 360))


def difference(a: Image.Image, b: Image.Image) -> float:
    diff = ImageChops.difference(a, b)
    return round(statistics.mean(ImageStat.Stat(diff).mean), 3)


def main():
    assert digest(ASSET) == EXPECTED_MASTER, "Unexpected CM-O2P photo master"
    with Image.open(ASSET) as photo:
        assert photo.size == (540, 360), "The scene must be 540 x 360"
        replacement = photo.convert("RGB")
    manifests = [json.loads(p.read_text(encoding="utf-8")) for p in MANIFESTS]
    assert all(len(rows) == 50 for rows in manifests)
    originals = [next(row for row in rows if row["code"] == CODE) for rows in manifests]
    assert originals[0]["slug"] == "fenek-proof-cm-o2p"
    assert originals[1]["sprite"] == originals[0]["sprite"]
    assert originals[1]["sha256"] == originals[0]["sha256"]
    if REPORT.exists():
        assert originals[0]["sha256"] == digest(SPRITE)
        print("CM-O2P photo replacement already applied and synchronized")
        return

    previous_sha = digest(SPRITE)
    assert previous_sha == originals[0]["sha256"], "Production master changed since audit"
    with Image.open(SPRITE) as existing:
        assert existing.size == (1620, 720), "The six-scene sprite geometry changed"
        before = existing.convert("RGB")
    after = before.copy()
    # Exact sprite coordinates of step 2: top-center 540 x 360 region.
    after.paste(replacement, (540, 0))
    original_panels = [panel(before, i) for i in range(1, 7)]
    temp = SPRITE.with_name(".cm-o2p-remaster-output.webp")
    best = None
    for quality in (88, 86, 84, 82, 80, 78, 76):
        after.save(temp, format="WEBP", quality=quality, method=6)
        if temp.stat().st_size >= 250000:
            continue
        with Image.open(temp) as saved:
            saved = saved.convert("RGB")
            deviations = {str(i): difference(original_panels[i - 1], panel(saved, i))
                          for i in (1, 3, 4, 5, 6)}
        if max(deviations.values()) <= 6.5:
            best = (quality, deviations)
            break
    assert best is not None, "Cannot keep original five scenes close enough under WebP limit"
    quality, deviations = best
    size = temp.stat().st_size
    shutil.move(str(temp), str(SPRITE))
    current_sha = digest(SPRITE)
    assert current_sha != previous_sha

    for source, rows in zip(MANIFESTS, manifests):
        for row in rows:
            if row["code"] == CODE:
                row["sha256"] = current_sha
        source.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for source in MANIFESTS:
        rows = json.loads(source.read_text(encoding="utf-8"))
        assert next(row for row in rows if row["code"] == CODE)["sha256"] == current_sha

    report = {
        "date": "2026-12-14",
        "code": CODE,
        "stage": 2,
        "source_kind": "AI-generated photorealistic illustration, not a real jobsite photo",
        "problem": "Two components poured simultaneously while the mixer had no operator grip",
        "correction": "The technician holds both mixer grips; bag and jerrycan stand beside the bucket",
        "preserved_scenes": [1, 3, 4, 5, 6],
        "preserved_scenes_mean_absolute_rgb_difference": deviations,
        "dimensions": [1620, 720],
        "stage_dimensions": [540, 360],
        "photo_master_sha256": EXPECTED_MASTER,
        "sprite_sha256_before": previous_sha,
        "sprite_sha256_after": current_sha,
        "sprite_bytes_after": size,
        "webp_quality": quality,
        "safety_limit": "PPE, dosage, mixing order and manufacturer approval cannot be certified from an AI image",
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    AUDIT.write_text(AUDIT.read_text(encoding="utf-8") +
        "\n\n## Reprise CM-O2P — malaxage bicomposant (14/12/2026)\n\n" +
        "La deuxième vignette montrait un malaxeur non tenu, de la poudre et du liquide versés simultanément. "
        "La photo générée de remplacement montre une seule tâche crédible : les deux mains tiennent les poignées du malaxeur, "
        "les emballages liquide/poudre sont posés au sol, les EPI et le casque sont visibles. "
        "Le nouveau master de 540 x 360 px a été inséré dans le sprite 1620 x 720 px. "
        "Les cinq autres scènes ont été préservées avec une différence moyenne RGB limitée aux artéfacts de recompression. "
        "Les deux manifestes SHA-256 sont synchronisés. Il s'agit d'une illustration IA, et non d'une preuve de procédure validée.\n\n" +
        "Source et statistiques : CM_O2P_MALAXAGE_CORRECTION_20261214.json.\n", encoding="utf-8")
    header = "# NextGen Building Solutions — point de reprise opérationnel\n\n"
    previous = REPRISE.read_text(encoding="utf-8")
    assert previous.startswith(header)
    note = (
        "**14/12/2026 — PHOTO CM-O2P MALAXAGE REMPLACÉE :** étape 2 remplacée dans le sprite de production : "
        "malaxeur tenu à deux mains, sac et bidon posés, casque et lunettes visibles. "
        "Cinq autres scènes visuellement préservées, deux manifestes SHA synchronisés, "
        "trois passes 50/300 prévues par la CI. "
        "Master IA de la photo conservé dans scripts/assets. "
        "Aucune valeur de dosage ou conformité fabricant inventée ; ne pas utiliser comme certification HSE. "
        "Branche main directe, Supabase inchangé, aucun TinyFish. "
        "[Rapport](illustrations/CM_O2P_MALAXAGE_CORRECTION_20261214.json).\n\n"
    )
    REPRISE.write_text(header + note + previous[len(header):], encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
