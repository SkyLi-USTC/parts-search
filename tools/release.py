"""Create a Windows release from the built-in package allowlist and add the project license."""
from pathlib import Path
import hashlib
import re
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
version = (root / "VERSION").read_text(encoding="utf-8").strip()
if not re.fullmatch(r"\d+\.\d+\.\d+", version):
    raise SystemExit("Invalid VERSION")
out = root / "dist"
out.mkdir(exist_ok=True)
archive = out / f"parts-search-v{version}.zip"
subprocess.run(
    [sys.executable, "-X", "utf8", str(root / "scripts/package.py"), str(archive)],
    check=True,
    cwd=root,
)
with zipfile.ZipFile(archive, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(root / "LICENSE", "parts-search/LICENSE")
with zipfile.ZipFile(archive) as z:
    if z.testzip() is not None:
        raise SystemExit("Archive integrity error")
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".zip.sha256").write_bytes(f"{digest}  {archive.name}\n".encode("ascii"))
print(f"{archive.name}  SHA-256 {digest}")
