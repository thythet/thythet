# Wavecut 1.3.0 Preview 8

[Open the editor](https://thythet.com/tahoe84/wavecut/) · [Tahoe84](https://thythet.com/tahoe84/) · [Desktop releases](https://github.com/thythet/thythet/releases) · [Dependency notices](ci/PUBLIC-NOTICES.md)

Open Wavecut from the teal waveform icon on a Pro or administrator desktop. The browser editor is also available directly. Allow the microphone only when you want to record. Minimize keeps the session running. A red dot on the launcher indicates capture. Close ends the session. Save your project before closing, refreshing or signing out.

Single track and Multitrack support recording, live waveform and effect previews. Vocal Studio keeps seven mic profiles independent of its 20 vocal mix presets. The profiles shape tone and do not recreate the hardware. Keep an unprocessed copy of important recordings.

## Source and hosting

The original editor source is [Preview 8](https://github.com/nimolweb/Audioeditor/tree/35c4959ef5a6b15bec2d9d52f0df92d86c52045f). The website is based on [this published build](https://github.com/nimolweb/Audioeditor/tree/52ba4d42486c4fdfd4cd8e69a0dc05dc86cc0146). This repository contains an independent copy. The source is in [wavecut/](./) and the hosted static files are in [tahoe84/wavecut/](../tahoe84/wavecut/). The root Pages configuration excludes the development folder. The nested historical workflows are reference material. Use the two Wavecut workflows in the repository root.

From the repository root, run `python3 -m http.server 8754 --bind 127.0.0.1` and open [the local editor](http://127.0.0.1:8754/tahoe84/wavecut/). No build is needed. Use the original web build scripts to change the browser modules. Preserve the compressed FFmpeg loader, the embedded session and recording status in browser.js, the source links and the teal icon. Bump the Wavecut worker revision after changing a cached asset.

## Public desktop builds

Use **Actions → Build and test Wavecut desktop installers → Run workflow**. Each build verifies the source archives, tests real codec round trips and a synthetic two-hour recording, then launches the installed app on hosted Windows and Mac runners. The workflow only creates test artifacts. Publishing is separate.

The public build uses `ci/public_audio.py`, `ci/public_runtime.py` and the `public-audio` Cargo feature. It calls a separate source-built FFmpeg executable for codecs and time stretching on all three targets. The source archive for each executable includes its build instructions. Keep the matching helper source archives, both notices archives and SHA-256 file alongside all four downloads. Windows x64 builds are unsigned. The macOS 15+ builds are ad hoc signed and unnotarized.

---

## Legacy Windows 1.2.2 reference

Wavecut is an independent single-track audio editor inspired by the workflow at https://editor.audio/. The interface, editing code and desktop integration are built for this project. Wavecut works locally and has no account or advertising.

## Start

- To upgrade from an earlier release, save your session and close Wavecut first. Double-click **Wavecut-Setup-x64.msi** for the new per-user version. It uses the same Start menu and desktop shortcuts. Use Windows Settings → Apps to remove it.
- To use the portable edition, extract the whole ZIP and run **Wavecut.exe**. Keep the app folder, DLLs, ffmpeg.exe and licenses with it.
- Windows 10 or 11 x64, .NET Framework 4.8 and the Microsoft Edge WebView2 Runtime are required. If WebView2 is missing, Microsoft provides it at https://developer.microsoft.com/microsoft-edge/webview2/. RNNoise uses the Microsoft Visual C++ x64 runtime (VCRUNTIME140.dll).
- This local build is unsigned. Windows may display an unknown publisher warning.

## Choose your layout

Choose **View → Modern theme** for the original mint interface or **View → Classic theme** for the blue waveform and raised controls. Both use solid 2 px borders on buttons, menus, dialogs and panels. Switching keeps your audio, selection and edit history. Wavecut remembers the last layout you chose.

## Check for updates

Choose **Help → Check for Updates** in either theme. You can also find this button in **Help → About Wavecut**. Wavecut checks only when you ask.

The installed edition looks for **wavecut-update.json** beside the original installer. The portable edition looks one folder above **Wavecut.exe**. This build uses local releases by default. A new version will appear when a newer release is placed there. No public update server is configured.

If you move the files, expand **Update source** and click **Browse** to choose the release file in the project's **dist** folder. You can also enter a trusted HTTPS address for the file and click **Check now**. Wavecut remembers the source after a successful check. **Use default location** restores the original location when you check it again.

When an update is available, click **Save installer** or **Save portable ZIP** and choose a destination. Wavecut checks the package against the SHA-256 in the release file. Only trust sources you know, since the same source supplies both the file and its checksum. After verification, save your session, close Wavecut, then run the saved installer or extract the new ZIP to a fresh folder. Wavecut never installs updates automatically.

## Clean a voice recording

1. Open a speech recording. Clear the selection with **Esc** for the entire file or drag over a passage.
2. In the default **Classic** theme, click **Clean voice** to apply RNNoise at full strength immediately. The progress window includes a Cancel button. Processing runs offline.
3. To audition first, click the sliders beside **Clean voice** or choose **Effects → Noise reduction (voice)**. Preview plays up to ten seconds. Lower **Strength** if the voice sounds thin or quiet consonants disappear. Click **Apply** to process the entire selection or recording.
4. Press **Ctrl+Z** to undo. Export under a new name to keep your original file.

RNNoise is designed for speech. It may reduce other wanted sounds and cannot reliably separate overlapping speakers. **Effects → Manual noise reduction** still offers the original reduction, noise floor and low-cut controls.

The **Classic** theme places the meters, selection times, red frequency graph and color spectrogram above the blue waveform. Time runs from left to right in the spectrogram. Higher frequencies appear near the top and brighter colors indicate more energy. **View → Modern theme** restores the original mint layout. The choice is remembered. The panel icon next to **Open** shows or hides Effects and History in either theme.

## Try an edit

1. Choose **Try a sample** for a short computer-spoken practice clip. You can also drop a file into the editor, use **Open** or press **R** to record. Allow microphone access when Windows requests it. Use **Stop** or **R** to finish.
2. Drag on the waveform to select audio. Click to place the cursor or double-click to select the whole file. Drag either edge of a selection to adjust it. Type seconds or minutes and seconds into Start, End and Length for precise changes.
3. Press **Space** to play or stop, **P** to pause or resume, and **L** to loop. Turn the mouse wheel to zoom. Shift+wheel scrolls horizontally. Drag the small overview below the waveform to move through a long file.
4. Use **Ctrl+X** to cut, **Ctrl+C** to copy and **Ctrl+V** to paste. **Ctrl+T** keeps the selected audio. Delete removes it. Undo with **Ctrl+Z** and redo with **Ctrl+Y**. Click **History** to jump between edits.
5. Choose an effect from **Effects**. Effects process the selection, or the whole recording when nothing is selected. Preview renders up to the first 10 seconds of the target, plus any effect tail. Apply processes the full target. Delay and reverb can extend the audio. Edit → Mix paste overlays the clipboard at the cursor or selection start.
6. Use **Tools → Metadata** for tags. Choose **Export** or **Ctrl+S** to save a new audio file. You can export the selection alone. WAV supports 16-bit or 24-bit PCM. MP3, FLAC, M4A (AAC), OGG (Vorbis) and Opus are available too. Choose Mono for a single output channel. Tags and encoding delay depend on the format.

## Sessions and storage

**Ctrl+Shift+S** saves a self-contained .wavecut session with the current audio, tags, selection and cursor. Reopen it with **Ctrl+O**. Up to 80 undo steps and the clipboard last for this session only. Recordings are inserted at the cursor or replace a selection. Save or export before leaving the editor. A crash can lose unsaved work.

Wavecut uses 48 kHz stereo 32-bit floating-point working audio, including for mono or higher-rate source files. It needs about 23 MB of free space per minute of decoded audio, plus space for processed selections, undo history and exports. Temporary files live under %LOCALAPPDATA%\Wavecut\Scratch and are removed on normal exit. WebView2 stores its profile separately under %LOCALAPPDATA%\Wavecut\WebView. Portable mode uses these same working directories.

Opening a file does not modify it. Keep original recordings by exporting under a different name. File → Append and Insert combine recordings on the same timeline. There is no multitrack mixer. Tools → Tempo tools measures tap tempo and includes a click metronome.

**Open from URL** makes a network request only when you enter a direct HTTP or HTTPS media link and choose Open. It downloads up to 1 GB. Use trusted files and links that you have permission to edit. The editor does not upload local recordings. No network is needed for local editing.

## Components

Third-party notices and license texts are in the licenses folder. Wavecut uses Xiph RNNoise, the Microsoft WebView2 SDK, Lucide icons and a separate FFmpeg command-line executable. The practice recording uses a local Windows text-to-speech voice.
