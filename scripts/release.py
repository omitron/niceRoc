"""Package the reviewed files without a Git history, local plans or dependencies."""

import hashlib
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
manifest = root / "scripts/release-files.txt"
files = manifest.read_text(encoding="utf-8").splitlines()
package = json.loads((root / "package.json").read_text(encoding="utf-8"))
version = package["version"]
if not re.fullmatch(r"\d+\.\d+\.\d+(?:-beta\.\d+)?", version):
    raise ValueError("Unexpected release version")
if files != sorted(set(files)):
    raise ValueError("Keep the release manifest sorted and unique")
for required in ("index.html", "LICENSE", "README.md", "package.json", "package-lock.json",
                 "scripts/build.mjs", "scripts/release.py", "scripts/release-files.txt"):
    if required not in files:
        raise ValueError(f"Missing release file {required}")

name = f"niceRoc-{version}"
out = root / "dist"
out.mkdir(exist_ok=True)
target = out / (name + ".zip")
temporary = target.with_suffix(".zip.tmp")
with ZipFile(temporary, "w") as archive:
    for filename in files:
        path = root / filename
        if (not filename or path.resolve() != path or root not in path.parents
                or not path.is_file() or path.suffix.lower() in
                {".xml", ".ini", ".zip", ".niceroc", ".bak", ".trc"}):
            raise ValueError(f"Invalid release path {filename}")
        # Fixed timestamp, permissions and uncompressed bytes for reproducible ZIPs.
        entry = ZipInfo(f"{name}/{filename}")
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, path.read_bytes())

with ZipFile(temporary) as archive:
    for filename in files:
        if archive.read(f"{name}/{filename}") != (root / filename).read_bytes():
            raise ValueError(f"Archive verification failed for {filename}")
temporary.replace(target)
digest = hashlib.sha256(target.read_bytes()).hexdigest()
target.with_suffix(".zip.sha256").write_text(f"{digest}  {target.name}\n", encoding="ascii")
print(f"Verified {len(files)} files in dist/{target.name}\nSHA-256 {digest}")
