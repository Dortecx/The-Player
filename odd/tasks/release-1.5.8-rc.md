# Portable v1.5.8 release candidate

Build a Windows portable release candidate containing the unverified shared-playback recovery work, without publishing a GitHub Release.
The candidate exists solely for the required real Tailscale validation.

## Specs

- S1: “Hazlo”
- S2: “Si aún no se ha subido a GitHub podrían existir rc, rc2, etc. Así evitamos crear más carpetas y cuando ya pase a subirse a GitHub, y sea portable-win oficial las que estaban en rc se borren o que se conserve la más reciente y las demás se borren”
- S3: “Versión explícita”
- S4: “Conservar el último”
- S5: “Ya lo cerre, cuando sea el rc1, no coloques el 1, pues es redundante, la numeración empezaría cuando sea 2 en adelante!”

## Tasks

- [x] T1 — S1 — Bump portable candidate metadata to v1.5.8 and build the Windows ZIP under `portable-win-rc/`. Route: inline. Evidence: `portable-win-rc/The-Player-1.5.8-windows.zip` was built after validating the updated official FFmpeg asset digest. Commit: pending.
- [x] T2 — S1 — Verify ZIP integrity, contents, and isolated Windows launcher smoke; retain it as an RC pending real Tailscale validation. Route: verifier. Evidence: ZIP integrity/CRC passed; required launchers and runtime entries are present; isolated `runtime/node.exe app/server.js` returned HTTP 200; independent verifier confirmed the package, pin consistency, and focused checks (2/2 pass). Commit: pending.
- [x] T3 — S2-S4 — Support explicitly numbered RC artifacts in one `portable-win-rc/` directory, and after a successful official portable build retain only the most recent matching RC. Route: delegated implementation. Evidence: implemented and independently verified through static contracts; first real RC build produced `rc1`, later superseded by T4 naming correction. Commit: pending. Risk: item 5 (artifact lifecycle and distribution cleanup).
- [x] T4 — S5 — Name the first candidate without an `rc1` suffix, reserve suffixes for `rc2` and above, and consolidate obsolete candidate artifacts after the closed manual test. Route: delegated implementation. Evidence: the RC layout maps range 1 to `The-Player-<version>-windows.zip` in `portable-win-rc/`, maps ranges 2+ to `rc<N>`, retains overwrite rejection, and official cleanup validates ownership before retaining only the greatest matching range. Focused contracts, PowerShell parser, and full suite passed; the canonical PGS candidate was then built as `portable-win-rc/The-Player-1.5.8-windows.zip` (SHA-256 `b2ca67014a69d3161900451c3732aee33185104e269029e437ab0af863ee71d0`), ZIP integrity passed, and superseded v1.5.8 RC files/extractions were removed after the user closed them. Commit: pending. Risk: item 5 (artifact lifecycle and distribution cleanup).

## Log

- L1 — “Hazlo”
- L2 — “Si aún no se ha subido a GitHub podrían existir rc, rc2, etc. Así evitamos crear más carpetas y cuando ya pase a subirse a GitHub, y sea portable-win oficial las que estaban en rc se borren o que se conserve la más reciente y las demás se borren”
- L3 — “Versión explícita”
- L4 — “Conservar el último”
- L5 — “Ya lo cerre, cuando sea el rc1, no coloques el 1, pues es redundante, la numeración empezaría cuando sea 2 en adelante!”
