# Shared playback smoothness

Improve remote start and shared seek without regressing LAN HLS, one-ahead, OCR, subtitle delivery or host authority.
Use an incremental protocol rather than a full client-ack barrier initially.

## Specs

- S1: “si el host es el que le da a play, en la tablet (y, supongo en los demás dispositivos) se olle cortado, la imagen se traba y pasan unos segs hasta que valla fluido/bien; pero si le doy play en la tablet va fluido”
- S2: “el atrasar/adelantar sigue estando trabado hasta recuperarse y que fluya bien en todos los demás”
- S3: “cuando clicke en la barra de progreso para regresar a un tiempo en especifico, que le quite el focus pues de momento tengo que hacer click en otro espacio para que pueda volver a usar los atajos de teclado”
- S4: “Implementación progresiva (recomendada)”
- S5: “si le doy en play/pause en el host, los demás en sala tratan de recuperar el mismo instante en que el host pauso con lo cual hacen un salto a ese tiempo, estaría bien que no sea así, se quede en donde cada usuario de la sala quedó, y si es muy atras, haga un aumento de velocidad de reproducción (no agresivo para que pueda leer los subs) y cuando llegue el mismo que el host regrese a la velocidad normal”
- S6: “los gestos tactiles en pantalla completa no funcionaron en la tablet... si me detecta que toco pantalla pues aparece el dock de reproducción, asi que es algo que esta haciendo que no reciba las acciones que hago”

## Tasks

- [x] T1 — S1-S2,S4 — Add server-issued 400–600 ms scheduled remote play (`startAt`), hysteretic rate-only drift correction without incidental hard seeks, and safe per-sequence diagnostics. Route: implementation. Commit: pending.
- [x] T2 — S2,S4 — Encode HLS with two-second independently decodable boundaries, preserving QHD/GPU/subtitle/OCR contracts and cache identity. Route: implementation + verification. Commit: pending.
- [x] T3 — S3 — Restore keyboard shortcuts after pointer seek without breaking native keyboard-slider accessibility. Route: implementation + verification. Commit: pending.
- [x] T4 — S1-S4 — Verify host→tablet playback, seek recovery and focus behavior on LAN hardware. Route: manual validation. Commit: RC14 manual PASS.
- [x] T5 — S5 — Preserve each client’s local time across remote pause/play; converge only when behind through subtitle-safe gradual rate and never a pause-triggered seek. Route: implementation + verification. Commit: pending.
- [x] T6 — S6 — Restore fullscreen touch gestures without suppressing native playback dock interaction. Route: investigation + implementation + verification. Commit: pending.

## Log

- L1 — “Durante la reproducción ya no está a bajos fps, y el audio suena bien!\n\nPero si el host es el que le da a play, en la tablet (y, supongo en los demás dispositivos) se olle cortado, la imagen se traba y pasan unos segs hasta que valla fluido/bien; pero si le doy play en la tablet va fluido, el atrasar/adelantar sigue estando trabado hasta recuperarse y que fluya bien en todos los demás; en el host no se traba mucho al atrasar/adelantar, solo es un pequeño lapso de tiempo en el que se congela y continua reproducciendo”
- L2 — “Cierto, tambien que cuando clicke en la barra de progreso para regresar a un tiempo en especifico, que le quite el focus pues de momento tengo que hacer click en otro espacio para que pueda volver a usar los atajos de teclado”
- L3 — User selected “Implementación progresiva (recomendada)” over a complete seek-barrier protocol.
- L4 — Exploration confirmed the current reproduction path: HLS segments are 6 s; drift correction runs every second and does a hard seek at 500 ms or more. The first progressive change is server-issued `startAt` plus hysteretic rate-only correction; a seek remains for explicit user seeks, source changes and recovery.
- L10 — “Hacer play pause ya no se ve tan agresivo pero si le doy en play/pause en el host, los demás en sala tratan de recuperar el mismo instante en que el host pauso con lo cual hacen un salto a ese tiempo, estaría bien que no sea así, se quede en donde cada usuario de la sala quedó, y si es muy atras, haga un aumento de velocidad de reproducción (no agresivo para que pueda leer los subs) y cuando llegue el mismo que el host regrese a la velocidad normal; todo lo demás correcto\n\nY se presento otro problema, los gestos tactiles en pantalla completa no funcionaron en la tablet... así que checa eso, si me detecta que toco pantalla pues aparece el dock de reproducción, asi que es algo que esta haciendo que no reciba las acciones que hago”
- L13 — “Listo, ambos estan correctos” — RC14 manual PASS for pause/play convergence and fullscreen gestures on the tablet.
- L11 — T5 completed: same-source remote play/pause now preserves each client’s current frame and never installs a metadata seek for that transition. Explicit seeks (playing or paused), source changes, initial restoration, and navigation retain their existing seek paths. Drift correction only accelerates behind clients to 1.03 and uses a near-target hysteresis before returning to 1; ahead clients remain at 1. Focused RED/GREEN behavior tests and the full suite pass.
- L5 — T1 completed: the server owns a 500 ms `startAt` for play, explicit seeks while playing, and playing source changes; clients wait by sequence, cancel stale timers on pause/source transitions, exempt the scheduled window from the watchdog, and use hysteretic playback-rate-only drift correction. Focused tests pass; HLS segmentation remains unchanged for T2.
- L6 — T1 follow-up: a scheduled explicit seek received while already playing now cancels any stale start, resets playback rate, pauses before applying the single seek, and leaves the sequence-guarded timer as the sole coordinated resume path. Focused behavioral coverage verifies the pre-playing video case.
- L7 — Full-suite follow-up: preserved the content-bound resume contract unchanged for normal/source-change paths: room position is applied immediately only with existing metadata, otherwise exactly through `onloadedmetadata`; a scheduled same-source seek is the sole explicit one-seek exception. Full suite passes.
- L8 — T2 completed: transcoded fMP4 HLS VOD now forces a 2 s keyframe cadence (IDR on NVENC), disables scene-cut cadence drift where supported, and advertises independent segments. Cache topology moved to `selected-muxed-cmaf-independent-2s-v3`, so 6 s entries are rejected. Focused argv/topology/cache-isolation coverage and the full server suite pass; the BtbN runtime fixture remains conditionally skipped when its local portable runtime is absent.
- L9 — T3 completed: pointer-up from the seek range focuses the programmatically focusable player container with `preventScroll`, restoring global shortcuts without a body click. Keyboard-originated range changes keep slider focus and native arrow handling; global shortcuts still ignore editable targets and modifier chords. Focused behavior coverage and the full server suite pass.
- L12 — T6 completed: `#videoFrame` remains programmatically focusable for post-pointer-seek shortcut restoration, but no longer classifies itself as an interactive control for touch gesture admission. Buttons, ranges, their focusable descendants, and native/custom playback docks remain excluded. Focused gesture coverage and the full server suite pass.
