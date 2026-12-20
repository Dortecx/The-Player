# QHD HLS compatibility

Add a single 1440p HLS compatibility rendition for clients that cannot sustain the existing 4K H.264 stream.
Preserve the selected-track, OCR, LAN and cache safety contracts.

## Specs

- S1: “Y si lo hacemos en intermedio? EN vez de 4K o 1080p, usamos Quad HD? Que es 1440p, no?”
- S2: “Bien, usemos eso”

## Tasks

- [x] T1 — S1-S2 — Add explicit QHD/1440p compatibility selection and route it through one selected HLS rendition, cache identity, GPU encode and track delivery. Route: implementation. Commit: pending.
- [ ] T2 — S1-S2 — Verify QHD topology, cache separation, browser selection contract and portable RTX playback. Route: tests + manual validation. Commit: pending.

## Log

- L1 — “Y si lo hacemos en intermedio? EN vez de 4K o 1080p, usamos Quad HD? Que es 1440p, no?”
- L2 — “Bien, usemos eso”
