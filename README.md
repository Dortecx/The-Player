# The Player

[Español](README.es.md)

The Player is a browser video player for a local playlist. It remembers browser progress and can optionally host a temporary room on a trusted LAN.

## Download and start

**Windows portable v1.5.9** — [download the ZIP](https://github.com/Dortecx/The-Player/releases/download/v1.5.9/The-Player-1.5.9-windows.zip), unzip it, then open `The-Player-1.5.9-windows`.

```mermaid
flowchart TD
    A{Watching only here?}
    A -->|Yes| B[Run start.cmd]
    B --> C[Open the local player]
    A -->|No, trusted Wi-Fi/LAN| D[Run LAN.cmd]
    D --> E[Open the Host library]
    E --> F[Copy the protected room URL]
```

- **`start.cmd`** is local-only. It opens files directly; use **Use local embedded tracks** only when you need embedded audio or subtitles.
- **`LAN.cmd`** is shared mode for one trusted Wi-Fi/LAN. It opens the host library; share the in-app room URL, never a public link.
- Keep the launcher console open and use `Ctrl+C` for normal shutdown. The ZIP includes Node, FFmpeg, FFprobe, SeConv, and Tesseract with Spanish data.

## Playback at a glance

```mermaid
flowchart TD
    A[Open a video] --> B{Need embedded tracks?}
    B -->|No| C[Watch direct raw playback]
    B -->|Yes| D[Choose audio and optional subtitle]
    D --> E{Image subtitle: PGS or DVD?}
    E -->|Yes| F[Generate OCR-to-text subtitle]
    E -->|No| G[Use compatible text subtitle]
    F --> H[Prepare one complete compatible VOD]
    G --> H
    H --> I[Play, resume, and prepare the next item]
```

- PGS and DVD image subtitles can be generated as reviewable OCR-to-text subtitles. They are **not burned into the video**.
- Playback starts only after a complete, validated VOD is available. Completed compatible renditions are kept in the marked `hls-cache`; stop The Player and delete only that folder to reclaim derived media.
- Selected-track playback offers a QHD (1440p) compatibility rendition when 4K is not practical.
- LAN playback uses scheduled starts and gentle catch-up for behind clients, avoiding unnecessary shared hard seeks while keeping host authority.

For track choices, OCR, codecs, QHD, cache safety, recovery, and next-item preparation, see [selected-track playback details](docs/selected-track-playback.md). For room security, LAN controls, and two-browser checks, see [LAN shared playback details](docs/lan-shared-playback.md).

## Run from source or build the portable ZIP

For a source checkout, install Node.js 18+ and npm:

```bash
git clone https://github.com/Dortecx/The-Player.git
cd The-Player
npm run web
```

The source server is local-only by default. To share, start it with `SHARE_LAN=1`.

To build the Windows portable ZIP on Windows:

```powershell
npm run build:portable:win
```

Building requires Windows PowerShell 5.1, Windows `node.exe` 18+, `curl.exe`, and Internet access. The build pins and verifies its FFmpeg, SeConv, and Tesseract assets before packaging. End users install nothing extra.

Repository: <https://github.com/Dortecx/The-Player> · Release: <https://github.com/Dortecx/The-Player/releases/tag/v1.5.9>

## License

MIT License. See [LICENSE](LICENSE).
