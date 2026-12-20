# LAN shared playback details

This guide supports the [English README](../README.md) and [Spanish README](../README.es.md). Use shared playback only on a trusted local network; it is not an Internet-sharing service.

## Host and client roles

Start shared mode explicitly:

- Portable Windows package: run `LAN.cmd`.
- Windows Command Prompt source checkout: `set "SHARE_LAN=1" && npm run web`.
- Windows PowerShell source checkout: `$env:SHARE_LAN = '1'; npm run web`.
- Linux/WSL source checkout: `SHARE_LAN=1 npm run web`.

The host and clients must be on the same Wi-Fi/LAN, without guest-network client isolation. Allow the Node server through Windows Firewall on **Private** networks when prompted. The launchers prefer port `3000` but fall back to the first available port through `3999`; if a rule is needed, permit the actual port shown in the launcher notice and generated room URL.

With the portable Windows package, `LAN.cmd` waits for the tokenized Host library URL and opens it in the host browser automatically. Keep its console open while the room is in use and use `Ctrl+C` to request normal shutdown. Windows can terminate Node before cleanup when the window is closed with **X**, so Node signal handlers cannot guarantee immediate cleanup in that case. On the next `LAN.cmd` or `start.cmd` launch, the launcher safely removes only its marked `runtime-media` directory before starting the server; `logs`, system temporary files, and unrelated portable files are preserved. After the browser opens, use the in-app **Copy room link** control to copy the canonical protected LAN room URL for guests; the launcher does not print it.

```mermaid
flowchart TD
    Host[Host: tokenized loopback session] --> HostLibrary[Browser opens Host library URL]
    HostLibrary --> LibraryActions[Upload, replace, or clear the library]
    HostLibrary --> CopyLink[Copy room link]
    CopyLink --> LanUrl[Canonical LAN room URL]
    LanUrl --> Guests[Guests: tokenized LAN sessions]
    Guests --> Playback[Select, play, pause, seek, and navigate]
```

| URL or control | Use |
| --- | --- |
| **Host library URL** (`127.0.0.1` with `?token=...`) | The portable launcher opens it only on the host to add media or clear the library. |
| **Copy room link** | Use it in the host app to copy the canonical LAN room URL unchanged for guests. It includes the bearer token. |

The server selects a usable physical Ethernet/Wi-Fi IPv4 address in preference to virtual, WSL, Docker, Hyper-V, Hamachi, LogMeIn, or other VPN-like adapters. If only virtual adapters are available, it uses their addresses; if no usable LAN address is available, it falls back safely to the tokenized loopback URL. The in-page clipboard control uses server-provided session metadata; it does not rebuild a share link from the browser address.

### Unexpected virtual-adapter room URL

If **Copy room link** copies an unexpected LAN URL—for example, one from a virtual, VPN, Hamachi, or LogMeIn adapter—do this only when that adapter is not needed:

1. Stop the current launcher/server by closing its `LAN.cmd` console.
2. In Windows **Settings** > **Network & Internet** > **Advanced network settings**, temporarily disconnect or disable the unwanted virtual adapter.
3. Restart `LAN.cmd`, then use **Copy room link** again.
4. Restore or reconnect the adapter afterward if you need it.

Do not remove adapters or change firewall rules unnecessarily. Do not post room URLs or their tokens publicly.

### Advanced note: private Tailscale access

The Player does not automatically create a Tailscale room URL; LAN mode intentionally prefers a physical Wi-Fi/Ethernet address. If the host and guests already use Tailscale, the host can manually replace only the physical address in a copied room URL with the host's Tailscale `100.x.x.x` address, preserving the port and complete `?token=...` value. Guests need Tailscale installed, connected, and authorized to reach the host machine; they do not need The Player or Node.js. This is private overlay-network access, not public Internet sharing. Use a separate Tailscale account for each guest and share only the host machine when possible. Treat the room URL as a bearer secret and do not post it publicly.

The room token is a bearer secret: anyone with the complete URL can view uploaded media and control the room until the host stops the server. Do not post it publicly. A LAN-IP room URL opened on the host is intentionally a guest session.

Only a tokenized request whose actual TCP peer is loopback (`127/8`, `::1`, or IPv4-mapped loopback) can upload, replace, or clear the library. The server does not trust `Host`, `Origin`, or forwarded headers for this decision. Guests can use shared playback controls, but Folder, File, and Clear remain host-only.

## Upload lifecycle and limits

The default maximum is **100 GiB per file** (`107374182400` bytes). Before starting the server, set `MAX_UPLOAD_BYTES` to a positive whole-number byte count to change it; decimal values and `GB`/`GiB` suffixes are invalid.

```bash
MAX_UPLOAD_BYTES=107374182400 SHARE_LAN=1 npm run web
```

The example sets a 100 GiB cap on Linux/WSL. In PowerShell, set `$env:MAX_UPLOAD_BYTES = '107374182400'` before the shared-mode command. Startup output reports the effective byte value and GiB equivalent. A changed variable does not affect a running listener: stop it and start the intended server again.

The server validates the cap before accepting an upload and streams accepted uploads to temporary files. Rejected, oversized, partial, and aborted uploads are cleaned up. Each file is assigned a random session media ID while its SHA-256 content identity is calculated during streaming.

```mermaid
flowchart TD
    Select[Host selects media] --> Validate[Server validates file size and metadata]
    Validate -->|Accepted| Stream[Stream to temporary storage and calculate SHA-256]
    Validate -->|Rejected| Cleanup[Reject and clean up temporary data]
    Stream --> Ready[Mark file ready with a session media ID]
    Ready --> Append[Append to the authoritative room playlist]
    Append --> Available[Clients can select the file]
```

In the host Playlist panel, selected files progress through preparing, percentage, transferred/total bytes, ready, and error. Ready files append immediately to the authoritative room playlist, so clients can select them while later files still copy. A later upload never replaces existing room media or playback state. Clear is the distinct global action that removes the complete room library and resets shared playback.

When the room begins empty, the first upload is centered in the usable panel area. It enters over 2.5 seconds through randomized small square/block fragments; when its first item is ready, matching centered and fixed-footer representations crossfade for a synchronized 3 seconds using the same continuous batch value. Later uploads enter the centered footer directly with the same 2.5-second randomized small-pixel entrance while only the playlist scrolls. Real XHR byte progress advances continuously over the selected batch, including each file ordinal, without resetting between sequential files. After the last upload, a 2.5-second randomized small-pixel/block exit completes before reserved list space is released. These transitions are disabled when reduced motion is preferred.

Uploaded files are temporary and are removed on ordinary server shutdown. Closing a browser tab does not remove them. An X-close can prevent that shutdown path, but the next portable launcher start removes the stale marked `runtime-media` directory; it does not perform a broad temporary-file cleanup.

### Persistent completed compatible-stream cache

The portable launchers create a separately marked `hls-cache` folder beside themselves. Only a completed CMAF VOD whose media playlists have `#EXT-X-ENDLIST`, whose manifests contain no external/traversal/temporary reference, whose every referenced artifact is present, and whose fMP4 init validates as H.264/AAC is promoted there atomically. The cache key is a SHA-256 digest of the uploaded source content identity, selected audio/subtitle indexes, and versioned routing/encoder/topology identities; it contains no source path or room token. Protected manifests receive the current room token only while being served.

The cache has **no automatic eviction by default**. It can therefore consume substantial disk space, particularly for large sources. Library Clear and ordinary shutdown detach active media but intentionally preserve completed cache entries. To clear derived media and recover space, stop The Player and manually delete only the marked `hls-cache` folder beside `start.cmd`/`LAN.cmd`; never delete an unmarked folder. An internal programmatic positive-byte quota may enable LRU eviction; an entry larger than that quota remains session-only and never causes unrelated entries to be evicted.

## Shared playback behavior and limits

```mermaid
flowchart TD
    Control[Host or guest control] --> Command[Send room command to server]
    Command --> State[Server updates authoritative room state]
    State --> Events[Server broadcasts state and library events]
    Events --> Clients[Scheduled start; behind clients catch up gently]
    Clients --> Local[Volume, mute, fullscreen, wake lock, progress, watched state, and visual preferences remain local]
```

Selection, play/pause, seek, Previous, and Skip next synchronize through authoritative room state. Remote play uses a scheduled start; a client behind the host catches up gently without an incidental hard seek, while a client ahead stays at normal speed. Volume, mute, fullscreen, wake lock, ordinary progress updates, watched state, and visual preferences stay client-local. A client selecting a destination may submit that destination's content-bound browser checkpoint as a resume candidate; the server uses it only when the room has no positive checkpoint for that same content.

For media whose upload inspection reports alternatives, **Embedded tracks** is shown below the player. Only the localhost host can change audio or the optional inspected subtitle, including supported image-subtitle OCR-to-text; guests see the authoritative choice in disabled, read-only controls. The host must use **Apply tracks and reload** before HLS starts. Until then, the protected raw source remains playable. Applying a later choice intentionally reloads the shared source and restores the room position as closely as metadata permits; it is not seamless switching.

The browser loads the vendored `hls.js` 1.5.18 client first, with native HLS as a fallback where available; no remote CDN is contacted. The portable ZIP includes `public/vendor/hls.js/hls.min.js` and its Apache-2.0 license. Each applied choice creates one muxed CMAF/fMP4 HLS VOD targeted directly at Chrome MSE. Compatible H.264 8-bit progressive `yuv420p` video and AAC-LC mono/stereo audio are copied for faster preparation; if only one stream is incompatible, only that stream is converted, otherwise both are converted to H.264/AAC. GPU capability detection runs only for routes that convert video. Text subtitles and supported PGS/DVD image-subtitle OCR-to-text are converted independently to optional WebVTT and never force A/V conversion. During selected-track playback, the client presents subtitles through one complete protected aggregate WebVTT overlay; it does not rely on native or hls.js segmented TextTrack rendering. On a cache miss, the room remains visibly preparing while FFmpeg converts the whole VOD; no protected master is served and clients neither attach HLS nor save partial progress. FFmpeg must succeed and the full graph must validate with `#EXT-X-ENDLIST` before the selection becomes ready, then it is atomically promoted to the persistent cache when possible (otherwise the validated session rendition is used). A later same-content, same-picks cache hit is ready immediately without FFmpeg, exposes the full VOD duration, and restores a browser-saved position only for the same source SHA-256 after HLS metadata. There are no alternate-audio HLS groups and no hls.js audio-track switching. Selectable text subtitle codecs are ASS/SSA, SRT/SubRip, WebVTT, MOV text, text, and TTML. PGS/DVD image subtitles offer OCR-to-text as a reviewable external subtitle rendition, never a video burn-in; other image/bitmap subtitles are unavailable. The VOD job receives a duration-aware limit (10× inspected duration plus 15 minutes, at least 30 minutes and at most 12 hours); an overrun becomes terminal `failed` / `job-timeout`. If conversion fails or is cancelled, partial HLS is never served; the explicit original-video recovery action restores the protected raw route and its metadata without paths or tokens.

Every client browser must support both the raw media container and its codecs when fallback is used; an `.mkv`, `.mov`, or `.mp4` can still fail when its codecs are unsupported.

If audible autoplay is blocked for a remote client, that client remains muted to preserve synchronization. A subtle full-surface prompt lets the viewer tap to enable audio locally without affecting shared playback or system audio.

## Mobile fullscreen gestures

| Context or gesture | Behavior |
| --- | --- |
| Eligible surface | Interactions apply only to direct touches on the safe video-frame or control-dock background, never buttons or ranges. |
| Enter fullscreen | The fullscreen button, `F`, and a non-fullscreen double-tap first request element fullscreen for the video frame. Use the CSS immersive fallback only when element fullscreen is unavailable, rejected, or confirmed to fail. |
| Stationary tap | Reveals controls. |
| Double-tap left or right third | Seeks back or forward 10 seconds. Repeated feedback accumulates per client (`-10`, `-20` or `+10`, `+20`); changing direction resets that client's label without changing the shared seek command. |
| Double-tap center third | Toggles play/pause and shows a responsive centered icon, smaller on phones. |
| Established vertical move in right third | Activates only after sufficient movement, then continuously adjusts only that device's video volume in either direction. Diagonal noise is not classified prematurely; the gesture does not reveal controls or seek. |
| Horizontal swipe or brightness | Horizontal swipes have no playback meaning. There is no brightness gesture. |
| Fullscreen surface | Disables touch scrolling and pinch zoom so it can capture swipes reliably; buttons and ranges retain native interactions. |
| Exclusions | Gestures do not apply to the seek range, long presses, or context menus. |
| Wide screens | The dock keeps seek and playback controls on one row when space permits and uses its compact two-row layout only when necessary. |

## Manual two-browser validation

1. Start shared mode. Confirm the host browser opens the tokenized Host library URL, then upload several small supported videos.
2. Confirm the first upload has its 2.5-second centered fragment entrance, then its synchronized 3-second crossfade to the footer when the first item becomes ready. Confirm later uploads enter the footer, ready files appear immediately and remain selectable during later copies, batch progress advances continuously, and the footer exit releases space only after 2.5 seconds. Repeat with reduced motion enabled and confirm these transitions are disabled. Confirm Clear removes the whole room library and resets shared playback.
3. Use **Copy room link** in Browser A, then open the copied complete protected room URL in Browser B, another profile, device, or LAN client. Confirm the playlist loads.
4. From both browsers in turn, select media, play, pause, seek, use Previous, and use Skip next. Confirm remote play starts smoothly and a behind client catches up gradually without an incidental hard seek; explicit seeks still converge.
5. Upload an MKV with one audio track and no subtitles, then one with multiple audio tracks and an embedded supported text subtitle. The generated fMP4 fixture is artifact-level evidence only: this manual LAN check is required before claiming Chrome browser playback. Confirm **Embedded tracks** is hidden for uninspected media and for the single-audio/no-subtitle item, and shown for the multi-track item. Confirm raw playback remains usable until the host uses **Apply tracks and reload**. Apply audio and subtitle from the host: confirm both browsers reload to the same choice, the subtitle displays, audio is audible after local activation unless the viewer chose mute, position resumes approximately after HLS metadata loads, and guest controls remain disabled. Change the choice again and confirm it reloads rather than claiming a seamless switch. Select an incompatible source video or disable HLS support in a test browser and confirm the localized fallback status appears while original raw playback regains duration/seekability.
6. Use the compact header clipboard control and confirm its success toast. Paste the result in a safe test location and confirm the token is retained without being displayed in the page UI.
7. In a LAN guest session, try Folder, File, and Clear. Confirm each produces the host-only message without opening a picker or changing the library. Confirm the tokenized localhost host session can perform those actions.
8. On a phone or tablet, test portrait and landscape fullscreen, rotation, the button/`F`/double-tap fullscreen routes, left/right/center double-taps, the right-third vertical volume gesture, and no-op horizontal swipes. Confirm touch controls and keyboard controls still work, while pinch/scroll is suppressed only on the fullscreen surface.
9. Where the browser permits it, long-press and open a video-frame context menu; confirm UI hardening suppresses these affordances where supported. This does not make authorized streamed media inaccessible.
10. Press `Ctrl+C` in the `LAN.cmd` console and confirm the temporary session is no longer reachable. Separately, close the console with **X**, restart a portable launcher, and confirm it recovers only the stale `runtime-media` session without removing `logs`.
