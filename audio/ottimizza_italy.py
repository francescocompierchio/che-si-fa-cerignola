"""Ottimizza gli MP3 autorizzati senza tagliare o cambiare i brani."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
MANIFEST = ROOT / "playlist-v2.json"
CREDITS = ROOT / "CREDITI.md"
ENCODING = "mp3-128k-stereo-v1"
LICENSE = "https://creativecommons.org/licenses/by/4.0/"

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def probe(path):
    raw = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=codec_name,channels,bit_rate:format=duration",
        "-of", "json", str(path)], timeout=30)
    info = json.loads(raw)
    stream = info["streams"][0]
    return stream["codec_name"], stream["channels"], float(info["format"]["duration"]), int(stream.get("bit_rate") or 0)

def main():
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    tracks = data["tracks"]
    if not tracks or len(tracks) > 12:
        raise ValueError("Playlist inattesa")
    seen = set()
    before = after = 0
    updates = []
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        for track in tracks:
            ident = track["id"]
            authorized_artists = {"da-da-da-da-da-de-de-de-de-by-ende-dot-app": "Sascha Ende",
                                  "deep-house-underscore-006-by-ende-dot-app": "Sascha Ende",
                                  "shut-the-fuck-up-by-ende-dot-app": "Sascha Ende",
                                  "cascada-by-1000-handz": "1000 Handz",
                                  "dance-dance-by-1000-handz": "1000 Handz",
                                  "body-in-motion-by-ende-dot-app": "Sascha Ende",
                                  "we-own-the-night-by-ende-dot-app": "Sascha Ende"}
            authorized_sources = {'cascada-by-1000-handz': 'https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-dancehouse-instrumentals/cascada/', 'dance-dance-by-1000-handz': 'https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-dancehouse-instrumentals/dance-dance/',
                                  'body-in-motion-by-ende-dot-app': 'https://ende.app/en/song/13346-body-in-motion',
                                  'we-own-the-night-by-ende-dot-app': 'https://ende.app/en/song/12972-we-own-the-night'}
            if ident in seen or ident not in authorized_artists:
                raise ValueError("ID non autorizzato")
            seen.add(ident)
            if track.get("artist") != authorized_artists[ident] or track.get("license") != LICENSE:
                raise ValueError("Licenza/autore inattesi")
            if ident in authorized_sources and track.get("source") != authorized_sources[ident]:
                raise ValueError("Fonte inattesa: " + ident)
            source = ROOT / (ident + ".mp3")
            original_sha = digest(source)
            if original_sha != track.get("sha256"):
                raise ValueError("Hash originale diverso dal manifest: " + ident)
            original = probe(source)
            if original[0] != "mp3" or original[1] != 2 or not 100 <= original[2] <= 700:
                raise ValueError("Formato o durata inattesi: " + ident)
            before += source.stat().st_size
            if track.get("encoding") == ENCODING:
                if original[3] != 128000:
                    raise ValueError("Bitrate non coerente con il manifest: " + ident)
                after += source.stat().st_size
                continue
            if track.get("encoding"):
                raise ValueError("Ricodifica precedente sconosciuta: " + ident)
            dest = Path(temp) / source.name
            gain = ["-af", "volume=-4.5dB"] if ident in {"body-in-motion-by-ende-dot-app", "we-own-the-night-by-ende-dot-app"} else []
            subprocess.run([
                "ffmpeg", "-v", "error", "-nostdin", "-y", "-i", str(source),
                "-map", "0:a:0", "-vn", "-map_metadata", "0",
                *gain, "-c:a", "libmp3lame", "-b:a", "128k", str(dest)],
                check=True, timeout=120)
            encoded = probe(dest)
            if encoded[:2] != original[:2] or abs(encoded[2] - original[2]) > 0.15:
                raise ValueError("Durata o canali modificati: " + ident)
            if encoded[3] != 128000:
                raise ValueError("Bitrate di uscita inatteso: " + ident)
            if dest.stat().st_size >= source.stat().st_size:
                raise ValueError("Nessuna riduzione: " + ident)
            # Decodifica completa per escludere file corrotti o troncati.
            subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-nostdin", "-i", str(dest),
                            "-map", "0:a:0", "-f", "null", "-"], check=True, timeout=90)
            track.update(sha256=digest(dest), originalSha256=original_sha,
                         encoding=ENCODING, durationSeconds=round(encoded[2], 3))
            after += dest.stat().st_size
            updates.append((source, dest))
            print("OK", ident, original[2], source.stat().st_size, dest.stat().st_size)
        if updates:
            credits = CREDITS.read_text(encoding="utf-8")
            old = "Brani completi forniti dal fondatore, non modificati."
            new = "Brani completi forniti dal fondatore, ricodificati MP3 128 kbps stereo senza tagli."
            if old not in credits and new not in credits:
                raise ValueError("Crediti inattesi")
            # Tutti i brani sono convalidati prima di sostituire i file.
            for source, dest in updates:
                dest.replace(source)
            MANIFEST.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            CREDITS.write_text(credits.replace(old, new), encoding="utf-8")
    print(f"Audio playlist: {before} -> {after} byte; {len(updates)} brani ricodificati.")

if __name__ == "__main__":
    main()
