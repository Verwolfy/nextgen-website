"""Lot 110/111: About navigation, safe video and video-first layout."""
from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]
class AboutV1Video(unittest.TestCase):
    def test_about_first_in_desktop_and_mobile_navigation(self):
        layout=(ROOT/"src/layouts/Layout.astro").read_text(encoding="utf-8")
        self.assertIn("const navSections = ['a-propos','catalogue','ressources','contact','distributeurs','calculateur']",layout)
        self.assertGreaterEqual(layout.count("navSections.map"),2)
        self.assertIn("fr:'Calculateur Chantier'",layout)
        for name in ("À propos","من نحن","About"):
            self.assertIn(name,(ROOT/"src/data/site.ts").read_text(encoding="utf-8"))
    def test_video_3_languages_and_missing_binary_fallback(self):
        story=(ROOT/"src/components/AboutStory.astro").read_text(encoding="utf-8")
        page=(ROOT/"src/pages/[lang]/[section].astro").read_text(encoding="utf-8")
        video=(ROOT/"src/components/AboutVideo.astro").read_text(encoding="utf-8")
        for token in ('const mp4=\'/videos/nextgen-about-v4.mp4\'' ,
                      'const webm=\'/videos/nextgen-about-v4.webm\'',
                      'const poster=\'/videos/nextgen-about-v4-poster.webp\'',
                      "fr:","ar:","en:","data-about-video",'preload="none"',
                      "muted playsinline loop disablepictureinpicture","IntersectionObserver",
                      "reduce.matches","connection?.saveData","video.pause()","video.play()"):
            self.assertIn(token,video,token)
        self.assertIn("aboutVideoReady=section==='a-propos' && existsSync",page)
        self.assertIn("public/videos/nextgen-about-v4.mp4",page)
        self.assertIn("<AboutVideo lang={lang} />",page)
        self.assertIn('src="/images/Nexo-Geno.webp"',page)
        self.assertNotIn("<AboutVideo",story)
        self.assertNotIn("<script",story)
        self.assertIn("privateShell?",(ROOT/"src/layouts/Layout.astro").read_text(encoding="utf-8"))
        self.assertIn("Disallow: /fr/admin/",(ROOT/"public/robots.txt").read_text(encoding="utf-8"))
if __name__=="__main__": unittest.main()
