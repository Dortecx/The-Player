# Tailscale playback recovery

Make shared-room guests recover automatically from transient transport and browser playback failures without requiring a page reload.
Scope is limited to shared playback state, SSE liveness, HLS recovery, and focused automated coverage.

## Specs

- S1: “Vale, entonces aplicalo”
- S2: “No puedo hacer la prueba porque ya paso,lo que se hizo en ese momento fue que ese invitado recargaba la página y esperaba hasta que le apareciera la reproducción, esa info sirve de algo?”

## Tasks

- [x] T1 — S1-S2 — Add bounded client-side recovery for playback stalls and transient HLS failures, preserving compatible HLS rather than permanently degrading to an incompatible original source. Route: inline. Commit: pending.
- [x] T2 — S1-S2 — Add SSE liveness/recovery for stale guest room state and focused coverage of the recovery contracts. Route: inline. Commit: pending.
- [x] T3 — S1-S2 — Run focused/full verification and independently verify the high-risk recovery path. Route: verifier. Commit: pending. Evidence: three focused recovery tests and the full suite passed (123 pass, 20 skipped); independent static review found bounded recovery and no sensitive heartbeat payload.
- [ ] T4 — S1-S2 — Validate HLS, stall, audio activation, and SSE recovery between two real Tailscale peers under degraded connectivity. Route: manual integration validation. Commit: n/a. Evidence: pending; no real Tailscale incident is currently reproducible.

## Log

- L1 — “No puedo hacer la prueba porque ya paso,lo que se hizo en ese momento fue que ese invitado recargaba la página y esperaba hasta que le apareciera la reproducción, esa info sirve de algo?”
- L2 — “Vale, entonces aplicalo”
