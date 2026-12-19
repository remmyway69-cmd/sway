"""Build an offline binary art distribution after Blender generation."""
from pathlib import Path
import zipfile, hashlib
root=Path(__file__).resolve().parents[1]/"Art"/"Native"
output=root/"ThornmereNativeAssets.zip"
suffixes={".fbx",".png",".blend"}
files=sorted(p for p in root.rglob("*") if p.is_file() and p.suffix.lower() in suffixes)
if len(files)<95:
    raise RuntimeError(f"Only {len(files)} exported files; generate all four packs first.")
with zipfile.ZipFile(output,"w",zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for f in files:
        z.write(f,f.relative_to(root))
with zipfile.ZipFile(output) as z:
    bad=z.testzip()
    if bad: raise RuntimeError(bad)
print(output,output.stat().st_size,"bytes",len(files),"files",hashlib.sha256(output.read_bytes()).hexdigest())
