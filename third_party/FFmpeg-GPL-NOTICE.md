# FFmpeg Windows runtime notice

The Windows portable build downloads the pinned BtbN FFmpeg-Builds `ffmpeg-N-130238-gbd505dec27-win64-gpl.zip` asset at build time and verifies its SHA-256 before packaging it. This is the 64-bit GPL build; it includes the GPL `libx264` encoder used to produce browser-compatible H.264 HLS video, and supplies the packaged `ffmpeg.exe` and `ffprobe.exe` binaries.

- Asset: <https://github.com/BtbN/FFmpeg-Builds/releases/download/autobuild-2026-12-18-12-47/ffmpeg-N-130238-gbd505dec27-win64-gpl.zip>
- Required SHA-256 (current user-approved build-script pin): `053c0fc56bb5184ec3b19a689de628e89557b006759fe9ccf449f5e885ca7bc8`

This notice describes the immutable archive the current build script is approved to fetch. A rebuild verifies the pin and fails closed on any mismatch.
- FFmpeg source: <https://github.com/FFmpeg/FFmpeg>
- BtbN build scripts and source correspondence: <https://github.com/BtbN/FFmpeg-Builds>
- x264 source: <https://code.videolan.org/videolan/x264>

The portable build also copies the license/notices found in that verified archive to `third_party/ffmpeg/` in the release ZIP. Those files govern the distributed binaries; this notice does not replace them.
