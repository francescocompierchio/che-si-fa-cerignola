"""Perimetro verificabile per lo sviluppo interattivo autorizzato dal titolare.

Eseguire la versione presente su origin/main, non quella del candidato.
Controllo di percorso e integrità minima: non sostituisce la revisione del diff.
"""
import hashlib
import json
import os
import re
import subprocess
from html.parser import HTMLParser
from urllib.parse import urlsplit

ALLOWED = frozenset(["index.html","ui.css","ui.js","community.css","app-extras.js","side-panels.js","event-tools.js","event-page.js","pull-refresh.js","csf-icon-v2.svg","csf-icon-maskable-v2.svg","tests/browser-smoke.cjs"])

# PR #182: verifica modalità, stato, percorsi e SHA dei blob prima/dopo.
# git diff --raw --full-index --abbrev=40 -z --no-renames origin/main HEAD | sha256sum
MIGRATION_BRANCH = "sviluppo/migrazione-dominio-20261203"
MIGRATION_DIFF = "ed1251f5317880b8edeb64db6db8e49210eb6cf9559901c19d4c1de98cfc7d54"
MIGRATION_SCRIPT_VERSIONS = {
    "metrics.js?v=35": "metrics.js?v=34",
    "community-auth-flow.js?v=2": "community-auth-flow.js?v=1",
}

def validate_raw(raw, branch=""):
    """Solo file esplicitamente ammessi, normali (non link/submodule/eseguibili)."""
    migration = branch == MIGRATION_BRANCH and hashlib.sha256(raw).hexdigest() == MIGRATION_DIFF
    # PR #187: eccezione una tantum, limitata al singolo workflow e ai blob esatti.
    counters = branch == "sviluppo/collaudo-soglia-online-20261203" and raw == (
        b":100644 100644 1acf146d0c54198025a1f08028d1c23029b304e3 "
        b"0855ef85853d59b53ddfabec31cafdb916b81682 M\0"
        b".github/workflows/verifica-contatori-live.yml\0"
    )
    fields = raw.split(b"\0")
    if fields[-1] != b"":
        raise ValueError("Diff Git non terminato")
    changed = set()
    fields = fields[:-1]
    if len(fields) % 2:
        raise ValueError("Formato diff Git inatteso")
    for pos in range(0, len(fields), 2):
        meta = fields[pos].decode("ascii").split()
        path = fields[pos + 1].decode("utf-8")
        if len(meta) != 5 or not meta[0].startswith(":"):
            raise ValueError("Metadati Git inattesi")
        old, new, _, _, status = meta
        if ((path not in ALLOWED and not migration and not counters) or new != "100644" or
                (status, old) not in {("M", ":100644"), ("A", ":000000")} or
                path in changed):
            raise ValueError("Modifica fuori perimetro: " + repr(path))
        changed.add(path)
    if not changed:
        raise ValueError("Nessuna modifica di prodotto")
    return changed

class Scripts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.external = []
        self.protected = []
    def handle_starttag(self, tag, attrs):
        if tag != "script":
            return
        src = dict(attrs).get("src")
        if not src:
            return
        u = urlsplit(src)
        if u.scheme or u.netloc:
            self.external.append(src)
        elif u.path.lstrip("./") in {"metrics.js", "public-views.js", "quick-report.js",
              "community-config.js", "community-auth-flow.js", "community-auth-callback.js", "community.js"}:
            self.protected.append(src)

def protected_values(html):
    marker = re.search(r"(?m)^\s*const eventiEditoriali\s*=\s*", html)
    if not marker:
        raise ValueError("Archivio editoriale non trovato")
    archive, _ = json.JSONDecoder().raw_decode(html[marker.end():])
    if not isinstance(archive, list):
        raise ValueError("Archivio editoriale non valido")
    config = re.search(r"(?ms)^    const firebaseConfig = \{.*?^    \};", html)
    if not config:
        raise ValueError("Configurazione Firebase non trovata")
    parser = Scripts()
    parser.feed(html)
    return archive, config.group(0), parser.external, parser.protected

def validate_index(before, after, migration=False):
    expected = protected_values(before)
    archive, config, external, scripts = protected_values(after)
    if migration:
        scripts = [MIGRATION_SCRIPT_VERSIONS.get(src, src) for src in scripts]
    if expected != (archive, config, external, scripts):
        raise ValueError("Archivio editoriale, configurazione Firebase o script protetti modificati")

def git(*args):
    return subprocess.check_output(["git", *args])

def main():
    subprocess.run(["git", "merge-base", "--is-ancestor", "origin/main", "HEAD"], check=True)
    raw = git("diff", "--raw", "--full-index", "--abbrev=40", "-z",
              "--no-renames", "origin/main", "HEAD")
    branch = os.environ.get("BRANCH", "")
    changed = validate_raw(raw, branch)
    migration = branch == MIGRATION_BRANCH and hashlib.sha256(raw).hexdigest() == MIGRATION_DIFF
    if "index.html" in changed:
        validate_index(git("show", "origin/main:index.html").decode("utf-8"),
                       git("show", "HEAD:index.html").decode("utf-8"), migration=migration)
    print("Perimetro sviluppo valido:", ", ".join(sorted(changed)))

if __name__ == "__main__":
    try:
        main()
    except (ValueError, UnicodeError, subprocess.CalledProcessError) as exc:
        # Non stampare contenuti dei file o configurazioni.
        raise SystemExit("Perimetro sviluppo non valido: " + str(exc))
