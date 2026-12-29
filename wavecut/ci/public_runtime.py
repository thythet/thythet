"""Prepare and exercise a locally built public runtime before compiling Wavecut."""
import hashlib
import json
from pathlib import Path
import platform
import shutil
import subprocess
import sys
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
app = root / "src-tauri"
sys.path.insert(0, str(app))
import restore

win = sys.platform == "win32"
target = "windows-x86_64" if win else "macos-" + {"arm64": "aarch64"}.get(platform.machine(),platform.machine())
name = "ffmpeg.exe" if win else "ffmpeg"
audio = root / "audio-out"
dest = app / "target/release/runtime"
dest.mkdir(parents=True, exist_ok=True)
tool = dest/name
shutil.copy2(audio/name, tool)
tool.chmod(0o755)
digest = hashlib.sha256(tool.read_bytes()).hexdigest()
assert digest == (audio/"sha256.txt").read_text().strip()
archive, = audio.glob("*-sources.zip")
with ZipFile(archive) as z:
    assert z.testzip() is None and digest in z.read("BUILD.txt").decode()
pins = {name:[archive.name,hashlib.sha256(archive.read_bytes()).hexdigest(),name,digest]}
if win:
    restore.restore("release", only="rnnoise.dll")
    pins["rnnoise.dll"] = json.loads((app/"runtime.json").read_text())[target]["rnnoise.dll"]
else:
    restore.mac_libraries(link_stretcher=False)
(dest/"runtime.json").write_text(json.dumps({target:pins},indent=2))
version = subprocess.check_output([tool,"-version"],text=True)
assert "--enable-nonfree" not in version and "--enable-gpl" in version and "--enable-version3" in version
assert "--disable-network" in version and "--enable-librubberband" in version
print(version)
filters = subprocess.check_output([tool,"-hide_banner","-filters"],text=True)
for f in ("acompressor","afftdn","alimiter","asoftclip","rubberband","equalizer","aecho"):
    assert f in filters
for fmt in ("wav","mp3","flac","ogg","opus","ipod","adts","aiff","asf","webm","mov","matroska","mp4"):
    codec = {"mp3":"libmp3lame","ogg":"libvorbis","opus":"libopus","webm":"libopus",
             "wav":"pcm_s24le","aiff":"pcm_s16be","flac":"flac","asf":"wmav2","matroska":"flac"}.get(fmt,"aac")
    check = audio/"silence"
    subprocess.run([tool,"-v","error","-y","-f","f32le","-ar","48000","-ac","2","-i","pipe:0",
                    "-c:a",codec,"-f",fmt,check],input=bytes(48000*8),check=True)
    buf = subprocess.check_output([tool,"-v","error","-i",check,"-f","f32le","pipe:1"])
    assert len(buf)>350000, fmt
buf = subprocess.check_output([tool,"-v","error","-i",root/"app/Practice.flac","-af","rubberband=pitch=1.1",
                               "-t","2","-f","f32le","pipe:1"])
assert len(buf)>80000 and any(buf)
print("PASS external runtime, pitch processing and 13 audio containers",target,digest,flush=True)
licenses = root/"licenses"
for obsolete in ("FFmpeg-build.txt","imageio-ffmpeg.txt","Components.txt"):
    (licenses/obsolete).unlink(missing_ok=True)
shutil.copy2(root/"notice-review/Wavecut-1.3.0-notices.zip",licenses)
(licenses/"FFmpeg-build.txt").write_text(version+"\n"+subprocess.check_output([tool,"-L"],text=True,stderr=subprocess.STDOUT))
