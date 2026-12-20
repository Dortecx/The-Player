# Reproducible SeConv/nOCR portable inputs

The Windows portable build downloads these pinned inputs with `curl.exe --fail --location`, verifies SHA-256 before extraction/copy, and fails closed on a mismatch.

| Component | URL | SHA-256 |
| --- | --- | --- |
| SeConv Windows x64 (Subtitle Edit v5.5.0-rc8) | https://github.com/SubtitleEdit/subtitleedit/releases/download/v5.5.0-rc8/SeConv-Windows-x64.zip | `4bb8f956757f7633514b5821986dcdbac3039eaef524204bc2fde6ef27e2fc3f` |
| Latin nOCR database (Subtitle Edit v5.5.0-rc8) | https://raw.githubusercontent.com/SubtitleEdit/subtitleedit/v5.5.0-rc8/Ocr/Latin.nocr | `709d25d4af6234dfbcd0e87dae7d1d605b55b69a6677dc3facfe8f01e247dcd6` |

The archive must contain `seconv.exe`, `LICENSE`, `libHarfBuzzSharp.dll`, and `libSkiaSharp.dll`; the build copies these files beside `Latin.nocr` in `runtime/`. SeConv runs locally with its in-process nOCR engine:

```text
seconv input.sup-or-sub subrip --ocr-engine:nocr --ocr-db:Latin.nocr --output-folder:<dir> --output-filename:<file> --overwrite --json
```

No Tesseract component is packaged or used.
