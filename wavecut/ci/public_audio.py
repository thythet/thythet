"""Build the separate FFmpeg program and collect its complete source."""
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "src-tauri"))
from intel_audio import SOURCES, fetch
from restore import source

RB = "1d95888bec3ae0a17c0c4af791810d5a63f6bc35"
WIN = sys.platform == "linux"  # cross-build for Windows x64
CROSS = "x86_64-w64-mingw32-" if WIN else ""
EXE = "ffmpeg.exe" if WIN else "ffmpeg"
ARCH = "Windows-x64" if WIN else "macOS-" + platform.machine()


def rubberband(src, prefix, env, archive):
    if (root/"rubberband").is_dir() and (root/"rubberband.tar").is_file():
        shutil.copytree(root/"rubberband",src)
        shutil.copy2(root/"rubberband.tar",archive)
        run=lambda *args: subprocess.run(args,cwd=src,check=True)
    else:
        src.mkdir()
        run = source(src, "breakfastquay/rubberband", RB)
        run("git", "archive", "--prefix=rubberband/", "-o", archive, RB)
    shutil.copytree(src / "rubberband", prefix / "include/rubberband")
    subprocess.run([CROSS + ("g++" if WIN else "clang++"), "-O2", "-std=c++17",
                    "-c", "single/RubberBandSingle.cpp", "-o", "rb.o"], cwd=src, env=env, check=True)
    run(CROSS + "ar", "rcs", prefix / "lib/librubberband.a", "rb.o")
    libs = "-lstdc++ -lwinpthread" if WIN else "-lc++ -framework Accelerate"
    (prefix / "lib/pkgconfig/rubberband.pc").write_text(
        f"Name: rubberband\nDescription: Rubber Band\nVersion: 4.0.0\n"
        f"Cflags: -I{prefix}/include\nLibs: -L{prefix}/lib -lrubberband {libs}\n")


def build(dest):
    dest.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="wavecut-") as tmp:
        work = Path(tmp)
        prefix = work/"libs"
        (prefix/"lib/pkgconfig").mkdir(parents=True)
        host = ["--host=x86_64-w64-mingw32"] if WIN else []
        env = dict(os.environ, PKG_CONFIG_LIBDIR=str(prefix/"lib/pkgconfig"), PKG_CONFIG_PATH="",
                   CPPFLAGS="-I"+str(prefix/"include"), LDFLAGS="-L"+str(prefix/"lib"),
                   CFLAGS="-O2 -Wno-error=implicit-function-declaration -Wno-error=int-conversion")
        if WIN:
            env.update(CC=CROSS+"gcc", CXX=CROSS+"g++", AR=CROSS+"ar", RANLIB=CROSS+"ranlib")
        rb_archive = work/"rubberband.tar"
        rubberband(work/"rb", prefix, env, rb_archive)
        def run(*args):
            with (work/"build.log").open("w") as log:
                status = subprocess.run(args, cwd=src, env=env, stdout=log, stderr=subprocess.STDOUT)
            if status.returncode:
                print((work/"build.log").read_text(errors="replace")[-4000:])
                for where in ("ffbuild/config.log","config.log"):
                    cfg = src/where
                    if cfg.exists():
                        print(cfg.read_text(errors="replace")[-2500:])
                status.check_returncode()
        jobs = "-j"+str(min(8, os.cpu_count() or 2))
        for name, spec in SOURCES.items():
            path = work/name
            if (root/name).is_file():
                shutil.copy2(root/name,path)
                assert hashlib.new("sha256" if len(spec[0])==64 else "sha512",path.read_bytes()).hexdigest()==spec[0]
            else:
                fetch(path,*spec)
            src = work/name.split(".tar")[0]
            with tarfile.open(path) as tar:
                tar.extractall(work, filter="data")
            if not name.startswith("ffmpeg"):
                flags = []
                if name.startswith("lame"):
                    flags = ["--disable-frontend","--disable-decoder","--disable-nasm"]
                if name.startswith("libvorbis"):
                    flags = ["--disable-oggtest", "--with-ogg="+str(prefix)]
                if name.startswith("opus"):
                    flags = ["--disable-extra-programs","--disable-doc"]
                cfg = src/"configure"
                data = cfg.read_bytes()
                if b"-force_cpusubtype_ALL" in data:
                    cfg.write_bytes(data.replace(b"-Wl,-force_cpusubtype_ALL",b"").replace(b"-force_cpusubtype_ALL",b""))
                run("./configure","--prefix="+str(prefix),"--disable-shared","--enable-static",*host,*flags)
                run("make",jobs)
                run("make","install")
                continue
            codecs = (src/"libavcodec/allcodecs.c").read_text().split("/* audio codecs */")[1].split("/* subtitles */")[0]
            decoders = re.findall(r"\bff_(\w+)_decoder;", codecs)
            assert {"pcm_f32le","flac","aac","opus","vorbis","wmav2"} <= set(decoders)
            cross = ["--enable-cross-compile","--target-os=mingw32","--arch=x86_64",
                     "--cross-prefix="+CROSS,"--pkg-config=pkg-config","--extra-ldflags=-static"] if WIN else []
            run("./configure",*cross,"--disable-autodetect","--disable-network","--disable-x86asm",
                "--disable-debug","--disable-doc","--disable-ffprobe","--disable-ffplay",
                "--disable-shared","--enable-static","--disable-everything","--enable-ffmpeg",
                "--extra-cflags=-I"+str(prefix/"include"),"--extra-ldflags=-L"+str(prefix/"lib"),
                "--pkg-config-flags=--static","--enable-libvorbis","--enable-libopus","--enable-libmp3lame",
                "--enable-gpl","--enable-version3","--enable-librubberband",
                "--enable-protocol=file,pipe","--enable-decoder="+",".join(decoders),
                "--enable-encoder=pcm_s16le,pcm_s24le,pcm_s16be,pcm_f32le,aac,wmav2,libvorbis,libopus,flac,libmp3lame",
                "--enable-muxer=wav,mp3,flac,ogg,opus,ipod,mov,mp4,matroska,webm,asf,aiff,adts,pcm_f32le,ffmetadata",
                "--enable-demuxer=wav,mp3,flac,ogg,mov,matroska,asf,aac,aiff,pcm_f32le",
                "--enable-parser=aac,aac_latm,ac3,flac,mpegaudio,opus,vorbis,alac,dca",
                "--enable-bsf=aac_adtstoasc,extract_extradata",
                "--enable-filter=rubberband,aresample,acompressor,alimiter,afftdn,atrim,aecho,equalizer,volume,asoftclip,asetrate,highpass,apad,anull,aformat")
            run("make",jobs,EXE)
        tool = src/EXE
        if WIN:
            deps = subprocess.check_output([CROSS+"objdump","-p",tool],text=True)
            print(re.findall(r"DLL Name: (.*)",deps))
            assert not re.search(r"DLL Name: lib(gcc|stdc|winpthread)",deps,re.I)
        else:
            run("lipo",tool,"-verify_arch",platform.machine())
            libs = subprocess.check_output(["otool","-L",tool],text=True).splitlines()[1:]
            if not libs or any(not x.strip().startswith(("/usr/lib/","/System/Library/")) for x in libs):
                raise ValueError(libs)
        shutil.copy2(tool,dest/EXE)
        digest = hashlib.sha256(tool.read_bytes()).hexdigest()
        (dest/"sha256.txt").write_text(digest)
        with ZipFile(dest/("Wavecut-FFmpeg-"+ARCH+"-sources.zip"),"w",ZIP_DEFLATED) as z:
            for name in SOURCES:
                z.write(work/name,name)
            z.write(rb_archive,rb_archive.name)
            z.write(__file__,"ci/public_audio.py")
            for f in ("intel_audio.py","restore.py"):
                z.write(root/"src-tauri"/f,"src-tauri/"+f)
            for f in ("config.h","ffbuild/config.mak","COPYING.GPLv3","LICENSE.md"):
                z.write(src/f,"build/"+Path(f).name)
            z.writestr("BUILD.txt",f"Wavecut audio helper for {ARCH}, SHA-256 {digest}\n"
                "Run python3 ci/public_audio.py from the extracted root with Python 3.12+, pkg-config and make.\n"
                "Use macOS 15 with Xcode tools on the target Mac architecture, or Ubuntu 24.04 with g++-mingw-w64-x86-64-posix for Windows.\n"
                "The script fetches the pinned archives. To use the supplied sources, put the archives in the project root and extract rubberband.tar there.\n"
                "FFmpeg and its linked libraries form a separate GPL v3 or later command-line program. See the supplied source archives for component notices.\n")
        print("PASS",ARCH,digest,flush=True)


if __name__=="__main__":
    build(root/"audio-out")
