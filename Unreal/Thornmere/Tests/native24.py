from pathlib import Path
import ast,json,zipfile
root=Path(__file__).resolve().parents[1]
native=root/"Art"/"Native"
project=json.loads((root/"Thornmere.uproject").read_text())
assert {"ProceduralMeshComponent","PythonScriptPlugin","EditorScriptingUtilities"} <= {p["Name"] for p in project["Plugins"] if p["Enabled"]}
assert "/Script/Thornmere.ThornmereNativeMode" in (root/"Config"/"DefaultEngine.ini").read_text()
assert '"ProceduralMeshComponent"' in (root/"Source"/"Thornmere"/"Thornmere.Build.cs").read_text()
assert "ThornmereNativeMode" in (root/"Build-and-Play.cmd").read_text()
for p in (root/"Editor").glob("*.py"): ast.parse(p.read_text(),filename=str(p))
seen=set(); skeletons=set(); clips=0; skinned=0; static=0; images=0
pack=native/"ThornmereNativeAssets.zip"
with zipfile.ZipFile(pack) as z:
    assert z.testzip() is None
    for folder in ("Humans","Fauna","Buildings","Forest"):
        data=json.loads((native/folder/"manifest.json").read_text())
        for a in data if isinstance(data,list) else data["assets"]:
            dest=a["destination"]+"/"+a["asset_name"]
            assert dest not in seen,dest
            seen.add(dest)
            member=folder+"/"+a["source"]
            assert member in z.namelist(),member
            buf=z.read(member)
            if a["kind"]=="skeletal_mesh":
                skeletons.add(a.get("skeleton",dest+"_Skeleton")); skinned+=1
            if a["kind"]=="animation":
                assert a["skeleton"] in skeletons,a
                clips+=1
            if a["kind"]=="static_mesh": static+=1
            if a["kind"]=="texture": images+=1
            if a["source"].endswith(".fbx"):
                assert buf.startswith(b"Kaydara FBX Binary"),member
            else:
                assert buf.startswith(b"\x89PNG\r\n\x1a\n"),member
            for lod in a.get("lods",[]): assert folder+"/"+lod in z.namelist()
    assert not any("bunny" in f.lower() for f in z.namelist())
assert clips==55 and skinned==17 and static==12 and images==18, (clips,skinned,static,images)
print(f"PASS: {skinned} skeletal meshes, {clips} authored clips, {static} static meshes + tree LODs, {images} textures; archive CRC, asset paths, skeleton order and launch configuration verified.")
