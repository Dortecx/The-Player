# The Player

[English](README.md)

The Player es un reproductor de video en el navegador para una playlist local. Recuerda el progreso del navegador y, opcionalmente, puede alojar una sala temporal en una LAN confiable.

## Descarga e inicio

**Portátil de Windows v1.5.9** — [descargá el ZIP](https://github.com/Dortecx/The-Player/releases/download/v1.5.9/The-Player-1.5.9-windows.zip), descomprimilo y abrí `The-Player-1.5.9-windows`.

```mermaid
flowchart TD
    A{¿Vas a mirar solo acá?}
    A -->|Sí| B[Ejecutá start.cmd]
    B --> C[Abrí el reproductor local]
    A -->|No, Wi-Fi/LAN confiable| D[Ejecutá LAN.cmd]
    D --> E[Abrí la biblioteca del host]
    E --> F[Copiá la URL de sala protegida]
```

- **`start.cmd`** es solo local. Abre archivos directos; elegí **Usar pistas internas locales** solo cuando necesites audio o subtítulos internos.
- **`LAN.cmd`** es el modo compartido para una Wi-Fi/LAN confiable. Abre la biblioteca del host; compartí la URL de sala de la app, nunca un enlace público.
- Mantené abierta la consola del launcher y usá `Ctrl+C` para apagar normalmente. El ZIP incluye Node, FFmpeg, FFprobe, SeConv y Tesseract con datos en español.

## Reproducción, de un vistazo

```mermaid
flowchart TD
    A[Abrí un video] --> B{¿Necesitás pistas internas?}
    B -->|No| C[Mirá la reproducción cruda directa]
    B -->|Sí| D[Elegí audio y subtítulo opcional]
    D --> E{¿Subtítulo de imagen PGS o DVD?}
    E -->|Sí| F[Generá subtítulo OCR a texto]
    E -->|No| G[Usá subtítulo de texto compatible]
    F --> H[Prepará un VOD compatible completo]
    G --> H
    H --> I[Reproducí, reanudá y prepará el siguiente]
```

- Los subtítulos de imagen PGS y DVD se pueden generar como subtítulos OCR a texto revisables. **No se queman en el video**.
- La reproducción comienza solo al estar disponible un VOD completo y validado. Las versiones compatibles terminadas quedan en `hls-cache`; detené The Player y eliminá solo esa carpeta marcada para recuperar medios derivados.
- La reproducción con pistas elegidas ofrece una versión compatible QHD (1440p) cuando 4K no es práctico.
- La reproducción LAN usa inicios programados y recuperación gradual para clientes atrasados, evitando saltos compartidos innecesarios y manteniendo la autoridad del host.

Para elecciones de pistas, OCR, códecs, QHD, seguridad de caché, recuperación y preparación del siguiente, consultá los [detalles de reproducción con pistas elegidas](docs/selected-track-playback.es.md). Para seguridad de sala, controles LAN y comprobaciones con dos navegadores, consultá los [detalles de reproducción compartida por LAN](docs/lan-shared-playback.es.md).

## Ejecutar desde el código fuente o crear el ZIP portátil

Para un checkout de código fuente, instalá Node.js 18+ y npm:

```bash
git clone https://github.com/Dortecx/The-Player.git
cd The-Player
npm run web
```

El servidor desde código fuente es solo local de forma predeterminada. Para compartir, iniciá con `SHARE_LAN=1`.

Para crear el ZIP portátil de Windows:

```powershell
npm run build:portable:win
```

El build requiere Windows PowerShell 5.1, `node.exe` de Windows 18+, `curl.exe` y acceso a Internet. El build fija y verifica los assets de FFmpeg, SeConv y Tesseract antes de empaquetarlos. Las personas usuarias no instalan nada extra.

Repositorio: <https://github.com/Dortecx/The-Player> · Release: <https://github.com/Dortecx/The-Player/releases/tag/v1.5.9>

## Licencia

Licencia MIT. Ver [LICENSE](LICENSE).
