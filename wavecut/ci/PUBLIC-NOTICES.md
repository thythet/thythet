# Wavecut 1.3.0 Preview 8 for Tahoe84

This preview uses an unsigned Windows build or an ad hoc signed, unnotarized macOS build. Back up your original recordings.

The desktop editor invokes FFmpeg as a separate command-line program. Its version, build flags and license are in FFmpeg-build.txt. FFmpeg includes Rubber Band 4.0.0, libogg, libvorbis, LAME and Opus. The helper is provided under GPL version 3 or later, without warranty. See GPL-3.0.txt. The corresponding source archive for each platform includes the exact upstream archives, Rubber Band source, configuration and build scripts. The helper archive name and hashes are listed in runtime.json.

Download source, notices, checksums and the installers together at
https://github.com/thythet/thythet/releases/tag/wavecut-v1.3.0-preview8

Voice cleanup uses Xiph RNNoise. See RNNoise.txt and https://github.com/xiph/rnnoise. Windows includes the native library from pyrnnoise 0.4.6 (pyrnnoise.txt). Mac builds use the revision and model checked by src-tauri/restore.py. Icons are from Lucide (Lucide.txt). WebView2 is the Windows webview. See the Microsoft license and notice. dependencies.json identifies locked Rust components. The accompanying notices archive contains per-package records and license texts for desktop and browser dependencies, including development dependencies. The third-party terms apply to the respective components.

The source tree for this build is under wavecut/ in the release tag. Public desktop packaging uses the public-audio feature. Historical internal packaging instructions and the legacy Windows inventory are retained in the source for reference only.
