"""Resume a fixed official Ollama Windows archive with bounded parallel ranges."""
import concurrent.futures
import hashlib
import json
import pathlib
import shutil
import time
import urllib.request

VERSION = "v0.40.0"
SIZE = 1468064949
WORKERS = 16
ROOT = pathlib.Path(__file__).resolve().parents[2] / ".local" / "ai"
URL = f"https://github.com/ollama/ollama/releases/download/{VERSION}"
ARCHIVE = ROOT / f"ollama-{VERSION}.zip"
PARTS = ROOT / f"ollama-{VERSION}.parts"


def download_part(index):
    start = SIZE * index // WORKERS
    end = SIZE * (index + 1) // WORKERS - 1
    path = PARTS / f"{index:02}.part"
    for attempt in range(30):
        present = path.stat().st_size if path.exists() else 0
        if present == end - start + 1:
            return path
        if present > end - start + 1:
            raise RuntimeError("Invalid range file size")
        request = urllib.request.Request(
            URL + "/ollama-windows-amd64.zip",
            headers={"Range": f"bytes={start + present}-{end}", "User-Agent": "PEMS-AI-Setup"},
        )
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                expected_range = f"bytes {start + present}-{end}/{SIZE}"
                if response.status != 206 or response.headers.get("Content-Range") != expected_range:
                    raise RuntimeError("Server did not honor requested byte range")
                with path.open("ab") as target:
                    while data := response.read(64 * 1024):
                        target.write(data)
            if path.stat().st_size == end - start + 1:
                return path
        except Exception as error:
            print(f"range {index}: retry {attempt + 1} ({type(error).__name__})", flush=True)
            time.sleep(min(attempt + 1, 10))
    raise RuntimeError(f"Range {index} failed after retries")


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    PARTS.mkdir(exist_ok=True)
    if ARCHIVE.exists() and not any(PARTS.iterdir()) and ARCHIVE.stat().st_size < SIZE:
        with ARCHIVE.open("rb") as source:
            for index in range(WORKERS):
                length = SIZE * (index + 1) // WORKERS - SIZE * index // WORKERS
                data = source.read(length)
                if not data:
                    break
                (PARTS / f"{index:02}.part").write_bytes(data)
    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as executor:
        pending = [executor.submit(download_part, index) for index in range(WORKERS)]
        while any(not task.done() for task in pending):
            current = sum(path.stat().st_size for path in PARTS.glob("*.part"))
            status = {"downloadedBytes": current, "totalBytes": SIZE, "percent": round(current * 100 / SIZE, 2)}
            (ROOT / "runtime-download.json").write_text(json.dumps(status), encoding="utf-8")
            print(json.dumps(status), flush=True)
            time.sleep(30)
        paths = [task.result() for task in pending]
    temporary = ROOT / f"ollama-{VERSION}.complete.zip"
    with temporary.open("wb") as target:
        for path in paths:
            with path.open("rb") as source:
                shutil.copyfileobj(source, target)
    with urllib.request.urlopen(URL + "/sha256sum.txt", timeout=60) as response:
        checksums = response.read().decode()
    expected = next(line.split()[0] for line in checksums.splitlines() if line.split()[-1].lstrip("*").removeprefix("./") == "ollama-windows-amd64.zip")
    with temporary.open("rb") as source:
        actual = hashlib.file_digest(source, "sha256").hexdigest()
    if actual != expected:
        raise RuntimeError("Official Ollama archive SHA256 mismatch")
    temporary.replace(ARCHIVE)
    (ROOT / "runtime-download.json").write_text(
        json.dumps({"downloadedBytes": SIZE, "totalBytes": SIZE, "percent": 100, "verified": True, "sha256": actual}),
        encoding="utf-8",
    )
    print(f"Verified SHA256: {actual}", flush=True)


if __name__ == "__main__":
    main()
