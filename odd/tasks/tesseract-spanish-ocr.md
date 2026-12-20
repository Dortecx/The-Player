# Tesseract Spanish OCR

Replace the packaged nOCR runner with portable Tesseract and its Spanish language model while preserving explicit OCR selection, safe atomic cache behavior, and QHD/GPU HLS delivery.

## Specs

- S1: “Vale, hazlo”
- S2: “eso hará que la caché en existencia no funcione cierto? Tendría que regenerar?”
- S3: “las opciones de quemar en vídeo borralas pues no las usaremos, así que, que aparezca en las opciones no tiene sentido”
- S4: “solamente si el inició es así que lo permita, para no crear un error futuro por esa condición que le estamos colocando”
- S5: “Con lo de generar los subs, no lo pongas como experimental pues ya no son pruebas”

## Tasks

- [ ] T1 — S1-S2 — Pin a portable Tesseract distribution, transitive DLLs, `spa.traineddata`, licenses and hashes compatible with Windows portable packaging. Route: research + packaging. Commit: pending.
- [x] T2 — S1-S2 — Replace nOCR execution with Tesseract Spanish OCR and revise OCR cache identity so legacy OCR output is never reused while non-OCR HLS remains reusable. Route: implementation + tests. Commit: pending.
- [ ] T3 — S1-S2 — Build and validate the portable package, OCR quality and HLS/GPU behavior using the Top Gun source. Route: packaging + manual validation. Commit: pending.
- [x] T4 — S3 — Remove subtitle burn-in selection and reject the retired mode server-side while preserving text/OCR subtitle selection. Route: implementation + tests. Commit: pending.
- [x] T5 — S4 — Normalize only orphan closing quotes adjacent to terminal ?/! in OCR cues; preserve balanced quoted dialogue and numeric punctuation. Route: implementation + tests. Commit: pending.
- [ ] T6 — S5 — Present OCR subtitle generation as a supported option rather than experimental. Route: copy + tests. Commit: pending.

## Log

- L1 — “Vale, hazlo y duda... eso hará que la caché en existencia no funcione cierto? Tendría que regenerar?”
- L2 — “Vale y una cosilla más, las opciones de quemar en vídeo borralas pues no las usaremos, así que, que aparezca en las opciones no tiene sentido”
- L3 — “Bien pero puede que halla dialogos que tengan una frase entre comillas y después un signo de pregunta pero, solamente si el inició es así que lo permita, para no crear un error futuro por esa condición que le estamos colocando, estaría bien, no?”
- L4 — “Bien, hazlo”
- L5 — “Burn-in ya esta retirado\nCon lo de generar los subs, no lo pongas como experimental pues ya no son pruebas”
