# Release 1.5.9

Prepare, validate and publish the next portable Windows release after 1.5.8.

## Specs

- S1: “ahora si haz release, si recuerdas como debe estar publicado? Y recuerda o si no esta en memoria guardalo... tambien actualizar la documentación por si lo que se dice esta desactualizado con lo que se añadio... de ser así actualizado y si esta muy extensa la info, explicarlo con diagramas y si buscan más info detallada que este en documentación, pero en principio con un diagrama entendible para un humano”
- S2: “la primera rc no contenga el "1", solo el "rc", a partir del 2 ya puede ser "rc2"”

## Tasks

- [x] T1 — S1-S2 — Version 1.5.9, update release documentation and diagrams. Route: implementation. Evidence: package metadata is 1.5.9; bilingual quick starts link the forthcoming official 1.5.9 ZIP/release and summarize portable runtimes, OCR-to-text, complete-VOD cache, QHD, and LAN playback with human-facing diagrams; detailed bilingual docs now align with PGS/DVD OCR-to-text and gradual LAN convergence. RC naming remains handled by the existing build layout (`rc` first, `rc2+` thereafter). Commit: pending.
- [ ] T2 — S1-S2 — Build, verify and publish portable Windows 1.5.9 release. Route: validation + delivery. Evidence: RC validation build passed with the verified MSYS2 UCRT64 DB `1e96f0571d16fa751ec5e3438084b48b3ee061bd6dd3d8ce033b29189030d1f0`, Tesseract 5.5.6-1 root package, 49-package closure digest `3a578858b5c9f4be73ea9360aab2dbac0a0bb25cc0c9dd9d42539be1bb2393de`, recursive PE closure, and unique `spa` smoke. Publishing remains pending by instruction. Commit: pending.

## Log

- L1 — “ahora si haz release, si recuerdas como debe estar publicado? Y recuerda o si no esta en memoria guardalo... tambien actualizar la documentación por si lo que se dice esta desactualizado con lo que se añadio... de ser así actualizado y si esta muy extensa la info, explicarlo con diagramas y si buscan más info detallada que este en documentación, pero en principio con un diagrama entendible para un humano”
