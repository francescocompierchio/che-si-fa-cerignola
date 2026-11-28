"""Controllo locale dei file Git tracciati; non stampa mai il valore delle credenziali."""
import re
import subprocess
import sys
from pathlib import Path

PATTERNS = {
    "chiave privata": re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----"),
    "token GitHub": re.compile(rb"(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})"),
    "token Apify": re.compile(rb"apify_api_[A-Za-z0-9]{20,}"),
    "chiave OpenAI": re.compile(rb"sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}"),
    "chiave AWS": re.compile(rb"(?:AKIA|ASIA)[A-Z0-9]{16}"),
    "token Slack": re.compile(rb"xox[baprs]-[A-Za-z0-9-]{20,}"),
}
SENSITIVE_NAMES = re.compile(r"(?:^|/)(?:\.env(?:\.(?!example$|sample$|template$)[^/]+)?|[^/]+\.(?:pem|p12|pfx|jks|keystore|key)|[^/]*(?:service-account|service_account|credentials)[^/]*\.json)$", re.I)

def scan(data):
    return [kind for kind, pattern in PATTERNS.items() if pattern.search(data)]

def main():
    # Test sintetico senza inserire un valore simile a una credenziale nei sorgenti.
    assert "token Apify" in scan(b"apify_" + b"api_" + b"A" * 24)
    assert "chiave privata" in scan(b"-----BEGIN " + b"PRIVATE KEY-----")
    paths = subprocess.check_output(["git", "ls-files", "-z"]).split(b"\0")
    count = 0
    findings = []
    for raw in paths:
        if not raw:
            continue
        name = raw.decode("utf-8", errors="surrogateescape")
        path = Path(name)
        if path.is_symlink() or not path.is_file():
            continue
        if SENSITIVE_NAMES.search(name):
            findings.append((name, "nome file potenzialmente riservato"))
        data = path.read_bytes()
        if b"\0" in data[:8192]:
            continue  # Non analizza eseguibili, immagini o archivi binari.
        count += 1
        for kind in scan(data):
            findings.append((name, kind))
    for name, kind in findings:
        print(f"Possibile credenziale: {name!r} ({kind})", file=sys.stderr)
    print(f"Controllati {count} file testuali tracciati; {len(findings)} possibili problemi.")
    return int(bool(findings))

if __name__ == "__main__":
    sys.exit(main())
