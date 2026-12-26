"""Package the existing standalone build for Finder and direct download."""
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
page = root / "dist" / "Vesperfall.html"
licenses = sorted((root / "art").glob("*.txt"))
files = [page, root / "Start.command", root / "MAC-HELP.txt", *licenses]
if not licenses:
    raise SystemExit("Missing license files in art/.")
for source in files:
    if source.is_symlink() or not source.is_file() or not source.stat().st_size:
        raise SystemExit(f"Missing or invalid {source.relative_to(root)}. Run npm run build first.")

with TemporaryDirectory(dir=root.parent) as staging:
    html = Path(staging) / page.name
    zip_path = Path(staging) / "Vesperfall-Mac.zip"
    copyfile(page, html)
    with ZipFile(zip_path, "w") as archive:
        for source in files:
            folder = "Vesperfall/licenses/" if source in licenses else "Vesperfall/"
            entry = ZipInfo.from_file(source, folder + source.name)
            entry.create_system = 3
            entry.external_attr = (0o100755 if source.name == "Start.command" else 0o100644) << 16
            data = html.read_bytes() if source == page else source.read_bytes()
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    for output in (html, zip_path):
        output.chmod(0o644)
        output.replace(root.parent / output.name)
        print(f"Wrote {output.name}")
