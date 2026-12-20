# Tesseract OCR and Spanish tessdata notice

The portable Windows package carries a local Tesseract OCR runtime only; it does not download an OCR engine or language model while the app runs.

- Tesseract OCR, MSYS2 UCRT64 package `mingw-w64-ucrt-x86_64-tesseract-ocr-5.5.6-1-any.pkg.tar.zst`:
  - `https://repo.msys2.org/mingw/ucrt64/mingw-w64-ucrt-x86_64-tesseract-ocr-5.5.6-1-any.pkg.tar.zst`
  - SHA-256: `7033fa2a3a62c08d3e2a74257e78a84b28cb9ad58af8b4d06c9cccac0cb5647c`
  - The package-provided licenses are copied to `third_party/tesseract/licenses-*` in the portable ZIP.
- MSYS2 UCRT64 repository database (the closed package manifest used by the build):
  - `https://repo.msys2.org/mingw/ucrt64/ucrt64.db`
  - SHA-256: `1e96f0571d16fa751ec5e3438084b48b3ee061bd6dd3d8ce033b29189030d1f0`
  - The build verifies this DB before parsing `%DEPENDS%`, `%PROVIDES%`, `%FILENAME%`, and `%SHA256SUM%`; it accepts exactly the resulting 49-package UCRT64 closure with digest `3a578858b5c9f4be73ea9360aab2dbac0a0bb25cc0c9dd9d42539be1bb2393de` and verifies every downloaded package against the DB-provided SHA-256. The package manifest records an order-independent SHA-256 of sorted `NAME<TAB>FILENAME<TAB>SHA256` records, as well as the resolved package list; recursively reachable PE imports are recorded in `third_party/tesseract/tesseract-runtime-manifest.json`.
- Spanish fast language model, `tessdata_fast` `spa` 4.1.0:
  - `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/spa.traineddata`
  - SHA-256: `6f2e04d02774a18f01bed44b1111f2cd7f3ba7ac9dc4373cd3f898a40ea6b464`

Tesseract is Apache-2.0 licensed. `spa.traineddata` is distributed by the Tesseract project under Apache-2.0. The packaged license file is the controlling copy for the engine distribution.
