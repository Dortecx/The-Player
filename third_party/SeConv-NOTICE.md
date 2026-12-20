# SeConv and nOCR notice

The portable Windows package includes SeConv Windows x64 and `Latin.nocr` only for the optional, local PGS/DVD OCR subtitle mode. The application does not download OCR engines or language data at runtime, and does not include or invoke Tesseract.

- SeConv Windows x64 (Subtitle Edit v5.5.0-rc8): `https://github.com/SubtitleEdit/subtitleedit/releases/download/v5.5.0-rc8/SeConv-Windows-x64.zip`
  - SHA-256: `4bb8f956757f7633514b5821986dcdbac3039eaef524204bc2fde6ef27e2fc3f`
  - The verified archive supplies `seconv.exe`, `LICENSE`, `libHarfBuzzSharp.dll`, and `libSkiaSharp.dll`. Its bundled `LICENSE` is copied to `third_party/seconv/LICENSE` in the portable package.
- nOCR Latin database (Subtitle Edit v5.5.0-rc8): `https://raw.githubusercontent.com/SubtitleEdit/subtitleedit/v5.5.0-rc8/Ocr/Latin.nocr`
  - SHA-256: `709d25d4af6234dfbcd0e87dae7d1d605b55b69a6677dc3facfe8f01e247dcd6`

See `SeConv-SOURCE.md` for the reproducible source and verification procedure.
