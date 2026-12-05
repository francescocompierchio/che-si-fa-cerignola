import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("scope", Path(__file__).resolve().parents[1] / "scripts" / "perimetro_sviluppo.py")
scope = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scope)

def raw(path, status="M", old="100644", new="100644"):
    return f":{old} {new} abcdef1 abcdef2 {status}\0{path}\0".encode()

class SviluppoScope(unittest.TestCase):
    def test_allowed(self):
        self.assertEqual(scope.validate_raw(raw("index.html") + raw("ui.css", "A", "000000")), {"index.html", "ui.css"})
    def test_protected(self):
        for name in (".github/workflows/verifica-agente.yml", "scripts/perimetro_sviluppo.py",
                     "community.js", "community-config.js", "community-database.rules.json", "metrics.js",
                     "sw.js", "admin.html", "eventi.json", "tests/event-stats-rules.cjs", "docs/agente-manutenzione.md",
                     "fonti_cerignola.json", ".gitignore", "ui/evil.js", "index.html\nadmin.html"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                scope.validate_raw(raw(name))
    def test_moderation_one_time_only(self):
        candidate = scope.MODERATION_RAW
        branch = scope.MODERATION_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {"admin.html", "docs/moderazione-eventi.fragment.json", "docs/proposta-gestione-evidenza.md", "event-moderation.js", "index.html", "tests/event-moderation-rules.cjs", "tests/event-moderation.cjs", "tests/event-stats-rules.cjs"})
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"77dc179f3e2f43cfb148a2b08ae3ea8064ee6553", b"ffffffffffffffffffffffffffffffffffffffff", 1), branch),
                             (candidate + raw("ui.css"), branch),
                             (candidate[candidate.index(b"admin.html\0")+len(b"admin.html\0"):], branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_modes_deletion_rename_and_empty(self):
        for candidate in (raw("index.html", "D", "100644", "000000"), raw("ui.js", "A", "000000", "120000"),
                          raw("index.html", "M", "100644", "100755"), raw("index.html", "R100"),
                          b"", raw("index.html")[:-1], raw("index.html") + raw("index.html")):
            with self.assertRaises(ValueError):
                scope.validate_raw(candidate)
    def test_moderation_seo_one_time_only(self):
        candidate = scope.MODERATION_SEO_RAW
        branch = scope.MODERATION_SEO_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {
            "event-moderation.js", "genera_feed_territoriali.js", "genera_pagine_eventi.js",
            "sw.js", "tests/browser-smoke.cjs", "tests/event-moderation.cjs",
        })
        for altered, ref in ((candidate, scope.MODERATION_BRANCH),
                             (candidate.replace(b"f05a0059", b"deadbeef", 1), branch),
                             (candidate + raw("admin.html"), branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)
    def test_current_index_supported(self):
        html = (Path(__file__).resolve().parents[1] / "index.html").read_text(encoding="utf-8")
        scope.validate_index(html, html)
        self.assertTrue(scope.protected_values(html)[0])

    def test_preserve_sensitive_index_blocks(self):
        html = '''<script src="https://example.test/a.js"></script>
<script src="metrics.js?v=1"></script>
    const eventiEditoriali = [{"titolo": "Evento A"}];
    const firebaseConfig = {
      projectId: "demo"
    };
<h1>Prima</h1>'''
        scope.validate_index(html, html.replace("Prima", "Dopo"))
        for candidate in (html.replace("Evento A", "Evento B"), html.replace('"demo"', '"altro"'),
                          html.replace("metrics.js?v=1", "metrics.js?v=2"),
                          html + '<script src="//example.test/new.js"></script>',
                          html.replace("const firebaseConfig", "const other")):
            with self.assertRaises(ValueError):
                scope.validate_index(html, candidate)

if __name__ == "__main__":
    unittest.main()
