"""Complete the locked archive inventory with notices from crate workspaces."""
import collections
import io
import json
import re
import tarfile
import tomllib
import urllib.request
from zipfile import ZipFile, ZIP_DEFLATED
from collect_notices import CARGO, ROOT, NOTICE, digest

catalog = ROOT/"notice-review/Wavecut-1.3.0-notices.zip"
with ZipFile(catalog) as z:
    crates=json.loads(z.read("catalog.json"))["components"]
print("Locked licenses",collections.Counter(r["declared"] for r in crates))
extra={}
missing=[]
visited={}
for row in crates:
    if row["notices"] or row["type"]!="cargo":
        continue
    base = row["name"]+"-"+row["version"]
    path=next(p for p in (CARGO/"registry/cache").glob("*/"+base+".crate") if digest(p.read_bytes())==row["sha256"])
    with tarfile.open(path) as tf:
        pkg=tomllib.loads(tf.extractfile(base+"/Cargo.toml").read().decode())["package"]
        try:
            revision=json.load(tf.extractfile(base+"/.cargo_vcs_info.json"))["git"]["sha1"]
        except KeyError:
            revision=""
    repo=pkg.get("repository","").removesuffix("/").removesuffix(".git")
    print(base,row["declared"],repo,revision,pkg.get("authors",[]))
    extra[base+"/AUTHORS.txt"]=("\n".join(pkg.get("authors",[]))+"\n"+repo+"\n"+revision+"\n"+str(row["declared"])+"\n").encode()
    if not re.fullmatch("https://github.com/[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+",repo) or not re.fullmatch("[0-9a-f]{40}",revision):
        missing.append(base)
        continue
    if (repo,revision) not in visited:
        url=repo.replace("github.com","codeload.github.com")+"/tar.gz/"+revision
        notices={}
        try:
            with urllib.request.urlopen(url,timeout=35) as response,tarfile.open(fileobj=response,mode="r|gz") as stream:
                for f in stream:
                    parts=f.name.split("/")
                    if f.isfile() and len(parts)==2 and f.size<2000000 and NOTICE.match(parts[-1]):
                        notices[parts[-1]]=stream.extractfile(f).read()
        except OSError as e:
            print("Could not fetch",repo,str(e))
        visited[repo,revision]=notices
    files=visited[repo,revision]
    if not files:missing.append(base)
    for n,data in files.items():extra[base+"/"+n]=data
print("Manual review",missing)
with ZipFile(ROOT/"notice-review/Wavecut-Workspace-Notices.zip","w",ZIP_DEFLATED) as z:
    for n,data in sorted(extra.items()):z.writestr(n,data)
    z.write(ROOT/"ci/PUBLIC-NOTICES.md","PUBLIC-NOTICES.md")
    for f in (ROOT/"licenses").glob("*.txt"):
        if f.name not in {"Components.txt","FFmpeg-build.txt","imageio-ffmpeg.txt"}:z.write(f,"licenses/"+f.name)
