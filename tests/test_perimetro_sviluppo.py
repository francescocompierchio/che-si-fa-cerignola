import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("scope", Path(__file__).resolve().parents[1] / "scripts" / "perimetro_sviluppo.py")
scope = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scope)

def raw(path, status="M", old="100644", new="100644"):
    return f":{old} {new} abcdef1 abcdef2 {status}\0{path}\0".encode()

class SviluppoScope(unittest.TestCase):
    def test_views_period_one_time_only(self):
        diff=scope.VIEWS_PERIOD_RAW
        branch=scope.VIEWS_PERIOD_BRANCH
        self.assertEqual(len(scope.validate_raw(diff,branch)),16)
        self.assertIn("views-periods.rules.json",scope.validate_raw(diff,branch))
        for value, name in [(diff,branch+"-altro"),(diff+raw("ui.css"),branch),
                            (diff.replace(b"100644",b"100755",1),branch),
                            (diff[:-1],branch),(diff[:32]+b"ff"+diff[34:],branch)]:
            with self.assertRaises(ValueError):
                scope.validate_raw(value,name)

    def test_liste_verificate(self):
        diff = scope.LISTE_VERIFICATE_RAW
        branch = scope.LISTE_VERIFICATE_BRANCH
        self.assertEqual(scope.validate_raw(diff, branch), {
            "agenda-editoriale.js", "agenda-ui.js", "agenda.css", "event-tools.js",
            "genera_pagine_eventi.js", "index.html", "scripts/genera-archivio-pubblico.cjs",
            "tests/browser-smoke.cjs", "tests/seo-integrity.cjs"})
        for value, name in [(diff, branch + "-altro"), (diff + raw("ui.css"), branch),
                            (diff.replace(b"100644", b"100755", 1), branch),
                            (diff[diff.index(b"agenda-editoriale.js\0") + len(b"agenda-editoriale.js\0"):], branch),
                            (diff[:18] + b"ff" + diff[20:], branch)]:
            with self.assertRaises(ValueError):
                scope.validate_raw(value, name)

    def test_rettifiche_ny_una_tantum(self):
        diff = scope.RETTIFICHE_NY_RAW
        branch = scope.RETTIFICHE_NY_BRANCH
        self.assertEqual(scope.validate_raw(diff, branch), {
            "agenda-editoriale.js", "genera_pagine_eventi.js", "tests/seo-integrity.cjs"})
        for value, name in [(diff, branch + "-altro"), (diff + raw("ui.css"), branch),
                            (diff.replace(b"100644", b"100755", 1), branch),
                            (diff[diff.index(b"agenda-editoriale.js\0") + len(b"agenda-editoriale.js\0"):], branch),
                            (diff.replace(b"796fe404", b"deadbeef", 1), branch),
                            (diff.replace(b"ae545c1e", b"deadbeef", 1), branch)]:
            with self.assertRaises(ValueError):
                scope.validate_raw(value, name)

    def test_qualita_dic23_una_tantum(self):
        diff = scope.QUALITA_DIC23_RAW
        branch = scope.QUALITA_DIC23_BRANCH
        self.assertEqual(scope.validate_raw(diff, branch), {
            "agenda-editoriale.js", "genera_pagine_eventi.js", "event-tools.js", "tests/seo-integrity.cjs",
            "calendari/index.html", "cerignola/index.html", "hub-capodanno/index.html",
            "hub-serate/index.html", "oggi/index.html", "capodanno-2026-27/index.html"})
        for value, name in [(diff, branch + "-altro"), (diff + raw("ui.css"), branch),
                            (diff.replace(b"100644", b"100755", 1), branch),
                            (diff[diff.index(b"agenda-editoriale.js\0") + len(b"agenda-editoriale.js\0"):], branch),
                            (diff.replace(b"ae545c1e", b"deadbeef", 1), branch),
                            (diff.replace(b"fb50e3e8", b"deadbeef", 1), branch)]:
            with self.assertRaises(ValueError):
                scope.validate_raw(value, name)

    def test_chat_activity_esatta(self):
        diff, branch = scope.CHAT_ACTIVITY_RAW, scope.CHAT_ACTIVITY_BRANCH
        self.assertEqual(scope.validate_raw(diff, branch), {
            "community-database.rules.json", "community-privacy.html", "community-unread.js",
            "community.js", "docs/community-database.rules.before-public-activity.json",
            "index.html", "scripts/community_moderator.py", "tests/community-security.cjs"})
        for value, name in [(diff, branch+"-altro"), (diff+raw("ui.css"), branch),
                            (diff.replace(b"100644", b"100755", 1), branch),
                            (diff[:18]+b"ff"+diff[20:], branch)]:
            with self.assertRaises(ValueError):
                scope.validate_raw(value, name)
        with self.assertRaises(ValueError):
            scope.validate_raw(raw("community-unread.js"))
        before = (Path(__file__).resolve().parents[1] / "index.html").read_text()
        after = before.replace('src="community.js?v=19"', 'src="community-unread.js?v=1"></script><script src="community.js?v=20"')
        if 'src="community.js?v=19"' in before:
            scope.validate_index(before, after, chat_activity=True)
            with self.assertRaises(ValueError):
                scope.validate_index(before, after)
            with self.assertRaises(ValueError):
                scope.validate_index(before, after.replace("community-unread.js?v=1", "community-unread.js?v=2"), chat_activity=True)

    def test_creator_held_esatta(self):
        diff, branch = scope.CREATOR_HELD_RAW, scope.CREATOR_HELD_BRANCH
        self.assertEqual(scope.validate_raw(diff, branch), {
            "community-database.rules.json", "community-privacy.html", "community.css", "community.js",
            "docs/community-database.rules.before-creator-held.json", "index.html",
            "scripts/community_moderator.py", "tests/community-security.cjs"})
        for value, name in [(diff, branch+"-altro"), (diff+raw("ui.css"), branch),
                            (diff.replace(b"100644", b"100755", 1), branch),
                            (diff[:18]+b"ff"+diff[20:], branch)]:
            with self.assertRaises(ValueError):
                scope.validate_raw(value, name)
        before = (Path(__file__).resolve().parents[1] / "index.html").read_text()
        if 'src="community.js?v=20"' in before:
            after = before.replace("community.js?v=20","community.js?v=21")
            scope.validate_index(before, after, creator_held=True)
            with self.assertRaises(ValueError):
                scope.validate_index(before, after)
            with self.assertRaises(ValueError):
                scope.validate_index(before, after.replace("community.js?v=21","community.js?v=22"), creator_held=True)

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

    def test_sport_release_exact_only(self):
        candidate = scope.SPORT_RELEASE_RAW
        branch = scope.SPORT_RELEASE_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {".github/workflows/test-frontend.yml","eventi/sport.html","genera_pagine_eventi.js","index.html","sport-calendario.json","tests/browser-smoke.cjs","tests/seo-integrity.cjs"})
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"d18f332f", b"deadbeef", 1), branch),
                             (candidate + raw("ui.css"), branch),
                             (candidate.replace(b":100644 100644", b":100644 100755", 1), branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_creator_reviewed_exact_only(self):
        candidate = scope.CREATOR_REVIEWED_RAW
        branch = scope.CREATOR_REVIEWED_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {"scripts/community_moderator.py"})
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"92706ca5", b"deadbeef", 1), branch),
                             (candidate + raw("ui.css"), branch),
                             (candidate.replace(b":100644 100644", b":100644 100755", 1), branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_vigilia_data_exact_only(self):
        candidate = scope.VIGILIA_DATA_RAW
        branch = scope.VIGILIA_DATA_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {
            "agenda-editoriale.js", "agenda-ui.js", "che-si-fa-cerignola/index.html",
            "genera_pagine_eventi.js", "index.html", "tests/browser-smoke.cjs", "tests/seo-integrity.cjs",
        })
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"d3ecf5da", b"deadbeef", 1), branch),
                             (candidate + raw("ui.css"), branch),
                             (candidate.replace(b":100644 100644", b":100644 100755", 1), branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_views_exact_only(self):
        candidate = scope.VIEWS_EXACT_RAW
        branch = scope.VIEWS_EXACT_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {
            ".github/workflows/test-frontend.yml", "index.html", "metrics.js",
            "public-views.js", "sw.js", "tests/browser-smoke.cjs", "tests/visualizzazioni.cjs",
        })
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"21ef68e4", b"deadbeef", 1), branch),
                             (candidate + raw("ui.css"), branch),
                             (candidate.replace(b":100644 100644", b":100644 100755", 1), branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_views_minima_exact_only(self):
        candidate = b':100644 100644 b7666dfd4b246a5f159560a19f8ccac386c77852 634d2d11d79fefc9ee217211522a2b9238c3eb43 M\x00.github/workflows/test-frontend.yml\x00:100644 100644 559142b02032ab8db6a927c08838b281d22dd3fb 27989128dfb05957d133a364dedd40968fbe76af M\x00genera_pagine_eventi.js\x00:100644 100644 665fbd7e9a9a6e8c8b4a573a732d28b708b634a9 7f53da9009e8e906fb298b182eed1da61c5db2d9 M\x00index.html\x00:100644 100644 6ee8ae482ca163323c3c015e56290ceca584da1c b190c12033b67e8df76fa3796023cc12b68871f1 M\x00metrics.js\x00:100644 100644 21ef68e40831fd90f903d5d81bdbd5c5ddf7d4a4 ccc520d88d6604b95d643543743b75a368a230eb M\x00public-views.js\x00:100644 100644 9292f0a0afad6397e7f6b39cb9cd0e1754f62efb 23e03dbd755e5f9888492827f438ed242fc1752d M\x00sw.js\x00:100644 100644 6134f1c8a936637be3944d488e8170ab67b4bfdd 6c8487eec5b8213b88111f8e2ae8f352a5e3737c M\x00tests/browser-smoke.cjs\x00:100644 100644 83dd4d216791a2caa428d7c9c2bb47af4e7b8b52 8ebdc360d7feb4444b9b73fe5b3307b11c90282e M\x00tests/visualizzazioni.cjs\x00'
        branch = scope.VIEWS_MINIMA_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {'tests/browser-smoke.cjs', 'public-views.js', 'tests/visualizzazioni.cjs', 'genera_pagine_eventi.js', 'index.html', 'metrics.js', '.github/workflows/test-frontend.yml', 'sw.js'})
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"ccc520d8", b"deadbeef", 1), branch),
                             (candidate + raw("ui.css"), branch),
                             (candidate.replace(b":100644 100644", b":100644 100755", 1), branch)):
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

    def test_seo_release_one_time_only(self):
        candidate = (
            b":000000 100644 0000000000000000000000000000000000000000 "
            b"151368748c0acf65167bc9d3c01c6077fd98c80f A\0favicon.ico\0"
            b":100644 100644 81340e02abe380049a6ab4795bad8bdea33324e2 "
            b"547fc07d1a3f0eeb5b4aceb420787f5057875a83 M\0genera_pagine_eventi.js\0"
            b":100644 100644 ec4c19e95d0b88d6cbc0a17200552048557a48b2 "
            b"7d2ad566cb97a5b27cb70e4b7342bf8a5596550d M\0tests/seo-integrity.cjs\0"
        )
        branch = "sviluppo/seo-tecnico-cerignola-20261211"
        self.assertEqual(scope.validate_raw(candidate, branch), {
            "favicon.ico", "genera_pagine_eventi.js", "tests/seo-integrity.cjs",
        })
        variants = {
            "ramo diverso": (candidate, "sviluppo/altro"),
            "base diversa": (candidate.replace(b"81340e02", b"deadbeef", 1), branch),
            "contenuto diverso": (candidate.replace(b"547fc07d", b"deadbeef", 1), branch),
            "modalità diversa": (candidate.replace(b":000000 100644", b":000000 120000", 1), branch),
            "file in più": (candidate + raw("index.html"), branch),
            "file in meno": (candidate[candidate.index(b"favicon.ico\0") + len(b"favicon.ico\0"):], branch),
        }
        for label, (altered, ref) in variants.items():
            with self.subTest(label=label), self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_audience_release_exact_only(self):
        candidate = scope.AUDIENCE_RELEASE_RAW
        branch = scope.AUDIENCE_RELEASE_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {".github/workflows/test-frontend.yml", "metrics.js", "privacy.html", "tests/browser-smoke.cjs"})
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"c18a077bc2c0a5cfbb9a376344c51aa51390546c", b"ffffffffffffffffffffffffffffffffffffffff", 1), branch),
                             (candidate + raw("index.html"), branch),
                             (candidate.replace(b":100644 100644", b":100644 100755", 1), branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_compact_consent_exact_only(self):
        candidate = scope.COMPACT_CONSENT_RAW
        branch = scope.COMPACT_CONSENT_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {"metrics.js", "tests/browser-smoke.cjs"})
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"08a15f0268b5782e6d742e3d2eca597a9861ab34", b"ffffffffffffffffffffffffffffffffffffffff", 1), branch),
                             (candidate + raw("index.html"), branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_gallery_release_exact_only(self):
        candidate = scope.GALLERY_RELEASE_RAW
        branch = scope.GALLERY_RELEASE_BRANCH
        self.assertEqual(scope.validate_raw(candidate, branch), {
            "scripts/operazioni-eventi.cjs", "tests/operazioni-eventi.cjs",
            "tests/operazioni-eventi-rules.cjs",
        })
        for altered, ref in ((candidate, "sviluppo/altro"),
                             (candidate.replace(b"a8435f4ec4b2f3227d3f374b0e4466935c82fc23", b"ffffffffffffffffffffffffffffffffffffffff", 1), branch),
                             (candidate + raw("index.html"), branch),
                             (candidate.replace(b":100644 100644", b":100644 100755", 1), branch),
                             (candidate[candidate.index(b"scripts/operazioni-eventi.cjs\0")+len(b"scripts/operazioni-eventi.cjs\0"):], branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(altered, ref)

    def test_static_gallery_scope(self):
        diff, branch = scope.STATIC_GALLERY_RAW, scope.STATIC_GALLERY_BRANCH
        self.assertEqual(scope.validate_raw(diff, branch), {
            "genera_pagine_eventi.js", "scripts/genera-archivio-pubblico.cjs", "tests/seo-integrity.cjs"
        })
        for data, ref in ((diff, "sviluppo/altro"),
                          (diff.replace(b"7f8e01f1f68dff3b96a51a5d439136655b4163ba", b"0"*40), branch),
                          (diff.replace(b"100644", b"100755", 1), branch),
                          (diff + raw("index.html"), branch),
                          (diff.split(b"\0", 2)[-1], branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(data, ref)

    def test_agenda_ui_scope(self):
        diff, branch = scope.AGENDA_UI_RAW, scope.AGENDA_UI_BRANCH
        self.assertEqual(scope.validate_raw(diff, branch), {
            "404.html",
            "admin.html",
            "agenda-editoriale.js",
            "agenda-ui.js",
            "agenda-verifiche.js",
            "agenda.css",
            "genera_pagine_eventi.js",
            "index.html",
            "tests/browser-smoke.cjs",
            "tests/seo-integrity.cjs",
        })
        for data, ref in ((diff, "sviluppo/altro"),
                          (diff.replace(b"74b94d1e0c7a5054dec5616693da8d2440b9df5c", b"0"*40), branch),
                          (diff.replace(b"100644", b"100755", 1), branch),
                          (diff + raw("ui.css"), branch),
                          (diff.split(b"\0", 2)[-1], branch)):
            with self.assertRaises(ValueError):
                scope.validate_raw(data, ref)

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
