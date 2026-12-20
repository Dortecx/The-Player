# PGS burn-in subtitle delivery

Support selected Blu-ray PGS subtitle tracks by compositing their image cues into the HLS video rendition.
Keep text subtitles selectable as separate WebVTT tracks; burned PGS is a distinct, explicitly communicated delivery mode.

## Specs

- S1: “Vale, haz eso, pero antes cierra todo proceso que abriste”
- S2: “Vale, haz eso”
- S3: “Para películas Blu-ray, recomendaría quemarlos como primera versión: es fiel y robusto.”
- S4: “Lo estoy probando en la otra PC... esta usando solo la CPU y la Ram (lo tiene a 15.6 Gb de 15.9), no se supone que usaría la GPU?”
- S5: “Vale, vamos con la 2”
- S6: “No, la opción integrada.”

## Tasks

- [x] T1 — S1-S3 — Add a server-side selected-PGS burn-in route that preserves source resolution, maintains HLS access controls/cache safety, and retains text subtitle delivery unchanged. Route: delegated implementation. Commit: pending.
- [x] T2 — S1-S3 — Make the browser distinguish text subtitles from PGS burn-in and communicate its irreversible, per-rendition behavior without presenting unsupported tracks as ordinary selectable text. Route: delegated implementation. Commit: pending.
- [-] T3 — S1-S3 — Dropped by user decision: do not pursue real PGS burn-in validation because its CPU-heavy host path is not acceptable without a proven pure-GPU compositor. Existing fixture verification remains recorded. Commit: none.
- [x] T4 — S4 — Preserve GPU H.264 encoding for PGS burn-in by using software decode only for the incompatible overlay branch, while retaining deterministic encoder fallback. Route: delegated implementation. Evidence: focused combined PGS/HEVC tests passed (2/2); full suite passed (129 pass, 20 skipped); independent verification PASS on fixture contracts. Real GPU/PGS validation remains pending. Commit: pending. Risk: item 5 (hardware/driver behavior) and item 6 (conversion performance/output regression).
- [x] T5 — S4 — Add a capability-gated CUDA compositor route for PGS that uses CUDA upload/overlay and retains the tested software route when unavailable or rejected. Route: implementation. Evidence: portable RTX capability report exposes `cuda`, `overlay_cuda`, and `hwupload_cuda`; focused and full fixture tests passed (129 pass, 20 skipped); RC3 ZIP integrity passed. Commit: pending. Risk: item 5 (hardware/driver behavior) and item 6 (conversion performance/output regression).
- [-] T6 — S4 — Dropped by user decision: do not pursue CUDA PGS burn-in validation. The proven runtime rejects the required PGS/P010 GPU composition, and CPU-heavy burn-in is not acceptable for the host. Commit: none.
- [x] T9 — S4 — Retry CUDA PGS composition with one explicitly initialized shared device context and generic `hwupload` filters, retaining the existing fallback. Route: implementation. Evidence: focused and full fixture tests passed (129 pass, 20 skipped); RC6 ZIP integrity passed. Commit: pending. Risk: item 5 and item 6.
- [ ] T10 — S4 — Build an isolated experimental portable candidate on official Jellyfin-FFmpeg for its PGS-capable OpenCL/Vulkan filters; pin the archive and license evidence, preserve the existing runtime as fallback, and validate only on the RTX PC. Route: implementation + manual validation. Blocked: the official Windows 7.1.4-3 archive hash verified, but its actual filter inventory exposes `overlay_opencl` without a PGS/graphics-subtitle adapter (`graphicsub2video`/`overlay_graphicsubs`); no replacement is justified without a real PGS hardware graph. Commit: pending. Risk: item 5 and item 6.
- [x] T11 — S5-S6 — Implement opt-in integrated PGS/DVD image-subtitle OCR to a reviewable external WebVTT rendition. The server extracts selected global PGS streams to SUP and DVD streams to a VobSub `.idx`/`.sub` pair, runs local SeConv with in-process nOCR/Latin, validates and atomically persists SRT by contentId+stream+profile, deduplicates concurrent jobs, and maps the cached SRT into HLS WebVTT without video overlay. The UI exposes an explicit experimental OCR choice only for image tracks. Portable packaging pins SeConv/Latin URLs, SHA-256 values, and license/source notices. Tesseract is deliberately not implemented. Focused contract tests passed; real-image OCR validation remains manual. Commit: pending. Risk: item 5 (new portable runtime dependency) and item 6 (OCR correctness).
- [x] T7 — S4 — Log a sanitized CUDA-compositor fallback before retrying software overlay + NVENC, so real hardware validation distinguishes fallback from successful CUDA composition. Route: implementation. Evidence: focused and full fixture tests passed (129 pass, 20 skipped); RC4 ZIP integrity passed. Commit: pending. Risk: item 6.
- [x] T8 — S4 — Correct the CUDA graph after RC4's actual P010/PGS-alpha format rejection: upload compatible software frames for video and PGS before `overlay_cuda`, retaining software-overlay + NVENC fallback. Route: implementation. Evidence: focused and full fixture tests passed (129 pass, 20 skipped); RC5 ZIP integrity passed. Commit: pending. Risk: item 5 and item 6.

## Log

- L1 — “Vale, haz eso, pero antes cierra todo proceso que abriste”
- L2 — “Vale, haz eso”
- L3 — “Lo estoy probando en la otra PC... esta usando solo la CPU y la Ram (lo tiene a 15.6 Gb de 15.9), no se supone que usaría la GPU?”
- L4 — “En momentos sube de 0 a 4/7% pero vuelve a bajar y todo el procesamiento se lo lleva la CPU y Ram...”
- L5 — Remote RC2 FFmpeg capability evidence confirms `cuda`, `overlay_cuda`, and `hwupload_cuda`; T5 is authorized under S4 to evaluate a capability-gated GPU compositor.
- L6 — “Vale, vamos con la 2”
- L7 — “No, la opción integrada.”
- L8 — T11 uses the integrated SeConv nOCR engine only; Tesseract is not packaged or invoked. OCR cache publication is validated and atomic, while source/stream/profile identity prevents cross-track reuse.
- L9 — OCR selection is deliberately limited to PGS and DVD subtitle codecs; PGS uses SUP extraction and DVD uses FFmpeg's VobSub `.idx`/`.sub` muxer. DVB and XSub remain burn-in-only because their extraction is not part of the verified SeConv contract.
- L10 — OCR HLS cache records bind the nOCR profile revision; OCR failures emit only bounded, sanitized server diagnostics.
- L11 — RTX manual evidence for HEVC 10-bit OCR + NVENC passed 120 frames at 85 fps / 3.46x using `-hwaccel d3d11va -hwaccel_output_format d3d11`, `hwdownload,format=p010le,format=nv12`, and NV12 `h264_nvenc`; `scale_d3d11` is excluded because it failed texture creation. The implementation must retain fallbacks and require a full decode→download→NVENC probe before this backend is admitted.
- L12 — “Pendientes historicos... el PGS quemado real... quitemoslo, como no se puede hacer puramente con gpu, no lo aplicaremos pues compromete el rendimiento del pc del usuario host y puede tirarle pantalla azul, Tailscale no lo he probado, sigue en pendiente, Móvil/Tablet, lo pruebo cuando acabe de convertir este, lo de revisión nativa es rdd no? Si es así, descartarlo tambien, es algo mió no para correjir...”
