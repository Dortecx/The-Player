'use strict';

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mkv', '.webm', '.m4v', '.mov']);
const DB_NAME = 'local-video-player';
const DB_VERSION = 3;
const STORE_NAME = 'progress';
const SESSION_STORE_NAME = 'sessions';
const RECENT_ACTIVE_STORE_NAME = 'recentActive';
const SAVE_INTERVAL_MS = 5000;
const WATCHED_THRESHOLD = 0.9;
const HLS_RECOVERY_MAX_ATTEMPTS = 2;
const HLS_RECOVERY_DELAY_MS = 750;
const SHARED_PLAYBACK_STALL_MS = 12_000;
const SSE_LIVENESS_TIMEOUT_MS = 45_000;

const COPY = {
  en: {
    appTitle: 'The Player',
    phaseLabel: 'Phase 1',
    heroDescription: 'Select a folder or several video files, then play them as an ordered local playlist.',
    chooseVideos: 'Choose videos',
    selectFolder: 'Folder',
    selectFiles: 'File',
    clearPlaylistButton: 'Clear',
    supportedHint: 'Supported extensions: .mp4, .webm, .m4v, .mov, and .mkv where your browser can play it.',
    statusNoVideos: 'No videos selected.',
    statusNoSupported: 'No supported video files found in the selection.',
    statusLocalOnly: 'Shared room unavailable; using local playback.',
    statusUploading: ({ completed, total, name }) => `Uploading ${completed}/${total}: ${name}`,
    uploadPreparing: ({ completed, total, name, totalBytes }) => `Preparing ${completed}/${total}: ${name} (${formatBytes(totalBytes)})`,
    uploadUploading: ({ completed, total, name, transferred, totalBytes, percent }) => `Uploading ${completed}/${total}: ${name} — ${percent}% (${formatBytes(transferred)} / ${formatBytes(totalBytes)})`,
    uploadReady: ({ completed, total, name, totalBytes }) => `Ready ${completed}/${total}: ${name} (${formatBytes(totalBytes)} copied to the temporary shared room)`,
    uploadError: ({ completed, total, name, message }) => `Upload error ${completed}/${total}: ${name}${message ? ` — ${message}` : ''}`,
    statusSharedConnected: 'Connected to the shared room.',
    copyRoomUrl: 'Copy room link',
    roomUrlCopied: 'Room link copied.',
    roomUrlCopyFailed: 'Could not copy the room link.',
    hostLibraryOnly: 'Only the host using the tokenized localhost link can modify the library.',
    sharedRequestFailed: 'Shared room request failed; using local playback.',
    sharedUploadFailed: ({ name, message }) => `Could not upload ${name}.${message ? ` ${message}` : ''}`,
    statusLoaded: ({ count, rejected }) => `Loaded ${count} ${count === 1 ? 'video' : 'videos'}${rejected ? `; ignored ${rejected} unsupported ${rejected === 1 ? 'file' : 'files'}` : ''}.`,
    statusRestored: ({ name, time }) => `Restored ${name} at ${time}.`,
    statusSelected: ({ name }) => `Selected ${name}.`,
    selectionPending: 'Selecting…',
    statusMarkedWatched: ({ name }) => `Marked ${name} as watched.`,
    statusSingleFileNavigation: 'Only 1 file is loaded; you cannot move forward or backward.',
    statusSingleFileWatched: ({ name }) => `Marked ${name} as watched. There is no next file.`,
    statusPlaylistFinished: 'Playlist finished.',
    playerHeading: 'Player',
    nothingPlaying: 'Nothing playing',
    previousButton: 'Previous',
    skipNextButton: 'Skip next',
    markWatchedButton: 'Mark watched & next',
    playlistHeading: 'Playlist',
    playlistSearchLabel: 'Search playlist',
    playlistSearchEmpty: 'No playlist items match the search.',
    playlistCount: ({ count }) => `${count} ${count === 1 ? 'video' : 'videos'}`,
    savedAt: ({ time }) => `saved ${time}`,
    watchedLabel: 'watched',
    autoplayBlocked: 'Playback needs a tap to continue.',
    remoteAudioPrompt: 'Tap anywhere to enable audio',
    playbackFeedbackPlay: 'Playing',
    playbackFeedbackPause: 'Paused',
    progressSaveFailed: 'Progress could not be saved in this browser session.',
    defaultPlaybackError: 'The browser could not play this file.',
    playbackAborted: 'Playback was aborted.',
    playbackReadError: 'A network or local file read error interrupted playback.',
    playbackCorrupt: 'The video appears to be corrupt or unsupported by this browser.',
    playbackUnsupported: 'This file type or codec is not supported by this browser.',
    trackControlsHeading: 'Embedded tracks',
    audioTrackLabel: 'Audio',
    audioTrackOriginal: 'Default embedded audio',
    subtitleTrackLabel: 'Subtitles',
    subtitleTrackOff: 'Off',
    subtitleOcrText: 'OCR to text',
    renditionLabel: 'Compatibility video',
    renditionSource: 'Original resolution',
    renditionQhd: 'QHD 1440p (2560×1440)',
    hlsOcrFailed: 'The OCR subtitles could not be prepared. Choose a different subtitle track.',
    trackSelectionHostHelp: 'Choose tracks, then apply them for everyone. Applying reloads playback and resumes approximately.',
    trackSelectionLocalHelp: 'This local managed session stays on this computer and cannot be shared.',
    trackSelectionGuestHelp: 'The host chose the shared embedded tracks.',
    localEmbeddedTracksAction: 'Use local embedded tracks',
    localEmbeddedTracksHelp: 'Uploads these local files only to create a loopback-only managed session for embedded tracks.',
    trackSelectionReadyHost: 'Choose tracks, then select Apply tracks and reload to start compatible playback.',
    trackSelectionReadyGuest: 'Waiting for the host to apply the shared embedded tracks.',
    trackSummaryTitle: 'Selected tracks',
    trackSummaryChange: 'Change',
    applyTrackSelection: 'Apply tracks and reload',
    hlsLoading: 'Preparing the complete selected compatible stream…',
    hlsPreparing: 'Converting the complete compatible stream. Playback will be ready when conversion finishes.',
    conversionProgressTitle: 'Preparing complete stream',
    conversionProgressIndeterminate: 'Conversion progress is not available yet.',
    conversionProgressComplete: ({ percent }) => `${percent}% complete`,
    conversionProgressElapsed: ({ time }) => `Elapsed ${time}`,
    conversionProgressEta: ({ time }) => `ETA ${time}`,
    conversionProgressEtaUnavailable: 'ETA unavailable',
    hlsReady: 'The complete compatible stream is ready.',
    hlsReadySubtitlePending: 'The complete compatible stream is ready.',
    hlsReadySubtitleDelayed: 'The complete compatible stream is ready.',
    hlsFailed: ({ reason }) => `Compatible stream failed (${reason}). You can use the original video instead.`,
    hlsTimeout: 'Compatible stream startup timed out. You can use the original video instead.',
    useOriginalVideo: 'Use original video',
    hlsUnavailable: 'Selected embedded tracks could not be played here; continuing with the original video.',
    hlsPlaybackFailed: ({ stage }) => `Compatible HLS playback failed at the ${stage} stage.`,
    oneAheadPreparing: 'Preparing next',
    oneAheadPreparingProgress: ({ percent }) => `Preparing next · ${percent}%`,
    oneAheadPreparingNotice: ({ name }) => `${name} is still preparing. The current video will continue playing.`,
    oneAheadReady: 'Next ready',
    oneAheadUnavailable: 'Next unavailable',
    oneAheadSelectionRequired: 'Choose embedded tracks to prepare next',
    oneAheadChoiceRequired: 'Choose matching embedded tracks to prepare next',
    thisFile: 'this file'
  },
  es: {
    appTitle: 'El Reproductor',
    phaseLabel: 'Fase 1',
    heroDescription: 'Elegí una carpeta o varios videos, y reproducilos como una playlist local ordenada.',
    chooseVideos: 'Elegir videos',
    selectFolder: 'Carpeta',
    selectFiles: 'Archivo',
    clearPlaylistButton: 'Vaciar',
    supportedHint: 'Extensiones admitidas: .mp4, .webm, .m4v, .mov y .mkv cuando el navegador pueda reproducirlo.',
    statusNoVideos: 'No hay videos seleccionados.',
    statusNoSupported: 'No se encontraron videos compatibles en la selección.',
    statusLocalOnly: 'La sala compartida no está disponible; se usa reproducción local.',
    statusUploading: ({ completed, total, name }) => `Subiendo ${completed}/${total}: ${name}`,
    uploadPreparing: ({ completed, total, name, totalBytes }) => `Preparando ${completed}/${total}: ${name} (${formatBytes(totalBytes)})`,
    uploadUploading: ({ completed, total, name, transferred, totalBytes, percent }) => `Subiendo ${completed}/${total}: ${name} — ${percent}% (${formatBytes(transferred)} / ${formatBytes(totalBytes)})`,
    uploadReady: ({ completed, total, name, totalBytes }) => `Listo ${completed}/${total}: ${name} (${formatBytes(totalBytes)} copiados a la sala temporal compartida)`,
    uploadError: ({ completed, total, name, message }) => `Error al subir ${completed}/${total}: ${name}${message ? ` — ${message}` : ''}`,
    statusSharedConnected: 'Conectado a la sala compartida.',
    copyRoomUrl: 'Copiar enlace de la sala',
    roomUrlCopied: 'Enlace de la sala copiado.',
    roomUrlCopyFailed: 'No se pudo copiar el enlace de la sala.',
    hostLibraryOnly: 'Solo el host que usa el enlace localhost con token puede modificar la biblioteca.',
    sharedRequestFailed: 'Falló la solicitud a la sala compartida; se usa reproducción local.',
    sharedUploadFailed: ({ name, message }) => `No se pudo subir ${name}.${message ? ` ${message}` : ''}`,
    statusLoaded: ({ count, rejected }) => `Se cargaron ${count} ${count === 1 ? 'video' : 'videos'}${rejected ? `; se ignoraron ${rejected} ${rejected === 1 ? 'archivo no compatible' : 'archivos no compatibles'}` : ''}.`,
    statusRestored: ({ name, time }) => `Se restauró ${name} en ${time}.`,
    statusSelected: ({ name }) => `Seleccionado: ${name}.`,
    selectionPending: 'Seleccionando…',
    statusMarkedWatched: ({ name }) => `Marcado como visto: ${name}.`,
    statusSingleFileNavigation: 'Solo hay 1 archivo; no se puede adelantar ni retroceder.',
    statusSingleFileWatched: ({ name }) => `Marcado como visto: ${name}. No hay otro archivo para continuar.`,
    statusPlaylistFinished: 'Playlist terminada.',
    playerHeading: 'Reproductor',
    nothingPlaying: 'Nada en reproducción',
    previousButton: 'Anterior',
    skipNextButton: 'Saltar al siguiente',
    markWatchedButton: 'Marcar visto y seguir',
    playlistHeading: 'Playlist',
    playlistSearchLabel: 'Buscar playlist',
    playlistSearchEmpty: 'No hay elementos que coincidan con la búsqueda.',
    playlistCount: ({ count }) => `${count} ${count === 1 ? 'video' : 'videos'}`,
    savedAt: ({ time }) => `guardado ${time}`,
    watchedLabel: 'visto',
    autoplayBlocked: 'La reproducción necesita un toque para continuar.',
    remoteAudioPrompt: 'Tocá en cualquier parte para activar el audio',
    playbackFeedbackPlay: 'Reproduciendo',
    playbackFeedbackPause: 'En pausa',
    progressSaveFailed: 'No se pudo guardar el progreso en esta sesión del navegador.',
    defaultPlaybackError: 'El navegador no pudo reproducir este archivo.',
    playbackAborted: 'La reproducción fue cancelada.',
    playbackReadError: 'Un error de red o lectura local interrumpió la reproducción.',
    playbackCorrupt: 'El video parece estar dañado o no es compatible con este navegador.',
    playbackUnsupported: 'Este tipo de archivo o codec no es compatible con este navegador.',
    trackControlsHeading: 'Pistas internas',
    audioTrackLabel: 'Audio',
    audioTrackOriginal: 'Audio interno predeterminado',
    subtitleTrackLabel: 'Subtítulos',
    subtitleTrackOff: 'Desactivados',
    subtitleOcrText: 'OCR a texto',
    renditionLabel: 'Video compatible',
    renditionSource: 'Resolución original',
    renditionQhd: 'QHD 1440p (2560×1440)',
    hlsOcrFailed: 'No se pudieron preparar los subtítulos OCR. Elegí otra pista de subtítulos.',
    trackSelectionHostHelp: 'Elegí las pistas y aplicalas para todas las personas. Al aplicar se recarga y se reanuda aproximadamente.',
    trackSelectionLocalHelp: 'Esta sesión local administrada queda en esta computadora y no se puede compartir.',
    trackSelectionGuestHelp: 'El host eligió las pistas internas compartidas.',
    localEmbeddedTracksAction: 'Usar pistas internas locales',
    localEmbeddedTracksHelp: 'Sube estos archivos locales solo para crear una sesión administrada solo por loopback para las pistas internas.',
    trackSelectionReadyHost: 'Elegí las pistas y seleccioná Aplicar pistas y recargar para iniciar una reproducción compatible.',
    trackSelectionReadyGuest: 'Esperando que el host aplique las pistas internas compartidas.',
    trackSummaryTitle: 'Pistas seleccionadas',
    trackSummaryChange: 'Cambiar',
    applyTrackSelection: 'Aplicar pistas y recargar',
    hlsLoading: 'Preparando la transmisión compatible completa elegida…',
    hlsPreparing: 'Convirtiendo la transmisión compatible completa. La reproducción estará lista al terminar la conversión.',
    conversionProgressTitle: 'Preparando la transmisión completa',
    conversionProgressIndeterminate: 'El progreso de conversión aún no está disponible.',
    conversionProgressComplete: ({ percent }) => `${percent}% completado`,
    conversionProgressElapsed: ({ time }) => `Transcurrido ${time}`,
    conversionProgressEta: ({ time }) => `Restante ${time}`,
    conversionProgressEtaUnavailable: 'Tiempo restante no disponible',
    hlsReady: 'La transmisión compatible completa está lista.',
    hlsReadySubtitlePending: 'La transmisión compatible completa está lista.',
    hlsReadySubtitleDelayed: 'La transmisión compatible completa está lista.',
    hlsFailed: ({ reason }) => `La transmisión compatible falló (${reason}). Podés usar el video original.`,
    hlsTimeout: 'Se agotó el tiempo de inicio de la transmisión compatible. Podés usar el video original.',
    useOriginalVideo: 'Usar video original',
    hlsUnavailable: 'Las pistas internas elegidas no se pudieron reproducir aquí; se continúa con el video original.',
    hlsPlaybackFailed: ({ stage }) => `La reproducción HLS compatible falló en la etapa ${stage}.`,
    oneAheadPreparing: 'Preparando siguiente',
    oneAheadPreparingProgress: ({ percent }) => `Preparando siguiente · ${percent}%`,
    oneAheadPreparingNotice: ({ name }) => `${name} todavía se está preparando. El video actual continuará reproduciéndose.`,
    oneAheadReady: 'Siguiente listo',
    oneAheadUnavailable: 'Siguiente no disponible',
    oneAheadSelectionRequired: 'Elegí las pistas internas para preparar el siguiente',
    oneAheadChoiceRequired: 'Elegí las pistas internas coincidentes para preparar el siguiente',
    thisFile: 'este archivo'
  }
};

function detectLocale() {
  const languages = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];
  return languages.some((language) => /^es(?:-|$)/i.test(language || '')) ? 'es' : 'en';
}

const locale = detectLocale();
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const state = {
  items: [],
  activeIndex: -1,
  currentObjectUrl: null,
  selectionId: null,
  persistence: { generation: 0, contentId: null, sourceGeneration: null, armed: false, allowZeroWrite: false },
  pendingProgressWrites: new Map(),
  dbPromise: null,
  lastSaveAt: 0,
  clearTransitionTimer: null,
  uploadProgressTimer: null,
  uploadProgressCrossfadeTimer: null,
  uploadProgressCrossfadeFrame: null,
  uploadProgress: {
    hasReadyMedia: false,
    isCrossfading: false,
    isFooterPrimed: false,
    finishPending: false,
    isLeaving: false,
    completedBytes: 0,
    totalBytes: 0
  },
  playlistSearchQuery: '',
  wakeLockSentinel: null,
  wakeLockRequestPending: false,
  wakeLockRequestGeneration: 0,
  videoControlsTimer: null,
  videoControlsTouchFocusPending: false,
  videoSeekInteractionActive: false,
  copyToastTimer: null,
  volumeIndicatorTimer: null,
  volumeIndicatorHandoffTimer: null,
  volumeIndicatorConcealTimer: null,
  playbackTogglePending: false,
  fullscreenTransitionInFlight: false,
  appFullscreenFallback: false,
  gestureFeedbackTimer: null,
  seekFeedbackDirection: 0,
  seekFeedbackAmount: 0,
  mobileGesture: null,
  mobileLastTap: null,
  mobileSuppressClick: false,
  userMuted: false,
  userVolume: 1,
  shared: {
    token: new URLSearchParams(window.location.search).get('token') || '',
    active: false,
    role: null,
    initializing: /^[A-Za-z0-9_-]+$/.test(new URLSearchParams(window.location.search).get('token') || ''),
    eventSource: null,
    lastSequence: -1,
    libraryRefreshPromise: null,
    roomRecoveryTimer: null,
    sseLivenessTimer: null,
    lastSseActivityAt: 0,
    playbackWatchdogTimer: null,
    playbackWatchdogPosition: null,
    playbackWatchdogAt: 0,
    roomUrl: null,
    session: null,
    localUploadResume: null,
    libraryMutationPending: false,
    clearPending: false,
    pendingPlaylistSelection: null,
    trackDraft: null,
    applyingRemote: false,
    roomApplyId: 0,
    roomCommandId: 0,
    desiredPlaying: false,
    roomState: null,
    playbackIntent: null,
    playbackCommandInFlight: false,
    playbackRetryTimer: null,
    scheduledStartTimer: null,
    scheduledStartSequence: null,
    clockOffsetMs: null,
    clockRoundTripMs: Infinity,
    lastDriftCheckAt: 0,
    driftPlaybackRate: 1,
    awaitingAudioActivation: false,
    resume: {
      contentId: null,
      position: 0,
      pending: false
    },
    hls: {
      client: null,
      sourceKey: null,
      mediaId: null,
      selectionKey: null,
      preparationKey: null,
      fallbackKey: null,
      playbackFailureStage: null,
      suppressNextVideoAbort: false,
      cleared: false,
      oneAheadKey: null,
      seenOneAheadMediaIds: new Set(),
      subtitleOverlayCleanup: null,
      loadId: 0,
      recoveryAttempts: 0,
      recoveryTimer: null,
      forceReload: false
    }
  }
};

const elements = {
  folderInput: document.querySelector('#folderInput'),
  fileInput: document.querySelector('#fileInput'),
  folderSelectControl: document.querySelector('#folderSelectControl'),
  fileSelectControl: document.querySelector('#fileSelectControl'),
  status: document.querySelector('#status'),
  uploadProgress: document.querySelector('#uploadProgress'),
  uploadProgressLabel: document.querySelector('#uploadProgressLabel'),
  uploadProgressFill: document.querySelector('#uploadProgressFill'),
  uploadProgressFooter: document.querySelector('#uploadProgressFooter'),
  uploadProgressFooterLabel: document.querySelector('#uploadProgressFooterLabel'),
  uploadProgressFooterFill: document.querySelector('#uploadProgressFooterFill'),
  roomShare: document.querySelector('#roomShare'),
  copyRoomUrlButton: document.querySelector('#copyRoomUrlButton'),
  copyToast: document.querySelector('#copyToast'),
  playlistPanel: document.querySelector('#playlistPanel'),
  playlist: document.querySelector('#playlist'),
  playlistSearchWrap: document.querySelector('#playlistSearchWrap'),
  playlistSearch: document.querySelector('#playlistSearch'),
  playlistEmptyState: document.querySelector('#playlistEmptyState'),
  playlistCount: document.querySelector('#playlistCount'),
  nowPlaying: document.querySelector('#nowPlaying'),
  videoFrame: document.querySelector('#videoFrame'),
  volumeIndicator: document.querySelector('#volumeIndicator'),
  volumeIndicatorValue: document.querySelector('#volumeIndicator .volume-indicator-value'),
  volumeIndicatorPlate: document.querySelector('#volumeIndicator .volume-indicator-plate'),
  volumeIndicatorBlocks: document.querySelector('#volumeIndicator .volume-indicator-blocks'),
  video: document.querySelector('#videoPlayer'),
  videoControls: document.querySelector('.video-controls'),
  videoPlayPauseButton: document.querySelector('#videoPlayPauseButton'),
  videoTimeDisplay: document.querySelector('#videoTimeDisplay'),
  videoSeekRange: document.querySelector('#videoSeekRange'),
  videoMuteButton: document.querySelector('#videoMuteButton'),
  videoVolumeRange: document.querySelector('#videoVolumeRange'),
  videoFullscreenButton: document.querySelector('#videoFullscreenButton'),
  gestureFeedback: document.querySelector('#gestureFeedback'),
  gestureFeedbackText: document.querySelector('#gestureFeedback .gesture-feedback-text'),
  gestureFeedbackLive: document.querySelector('#gestureFeedback .gesture-feedback-live'),
  remoteAudioPrompt: document.querySelector('#remoteAudioPrompt'),
  renditionSelect: null,
  trackControls: document.querySelector('#trackControls'),
  audioTrackSelect: document.querySelector('#audioTrackSelect'),
  subtitleTrackSelect: document.querySelector('#subtitleTrackSelect'),
  applyTrackSelectionButton: document.querySelector('#applyTrackSelectionButton'),
  trackSelectionHelp: document.querySelector('#trackSelectionHelp'),
  trackSelectionSummary: document.querySelector('#trackSelectionSummary'),
  trackSelectionSummaryDetail: document.querySelector('#trackSelectionSummaryDetail'),
  trackPlaybackStatus: document.querySelector('#trackPlaybackStatus'),
  useOriginalVideoButton: document.querySelector('#useOriginalVideoButton'),
  conversionProgress: null,
  subtitleOverlay: null,
  error: document.querySelector('#errorMessage'),
  layout: document.querySelector('.layout'),
  playerPanel: document.querySelector('.player-panel'),
  prevButton: document.querySelector('#prevButton'),
  nextButton: document.querySelector('#nextButton'),
  markWatchedButton: document.querySelector('#markWatchedButton'),
  clearPlaylistButton: document.querySelector('#clearPlaylistButton')
};

const particleCanvas = document.querySelector('#particleCanvas');

function particleCanvasNeedsRefresh(canvas, width, height, pixelRatio, viewportWidth, viewportHeight) {
  const rect = canvas.getBoundingClientRect();
  return Math.abs(width - viewportWidth) > 1 || Math.abs(height - viewportHeight) > 1
    || Math.abs(rect.width - viewportWidth) > 1 || Math.abs(rect.height - viewportHeight) > 1
    || canvas.width !== Math.floor(viewportWidth * pixelRatio)
    || canvas.height !== Math.floor(viewportHeight * pixelRatio);
}

function particleDistributionNeedsReset(particles, width, height) {
  if (!particles.length || width < 1 || height < 1) return true;
  const bandWidth = Math.min(180, width * 0.18);
  const bandHeight = Math.min(180, height * 0.18);
  const corners = [
    particles.filter((particle) => particle.x <= bandWidth && particle.y <= bandHeight).length,
    particles.filter((particle) => particle.x >= width - bandWidth && particle.y <= bandHeight).length,
    particles.filter((particle) => particle.x <= bandWidth && particle.y >= height - bandHeight).length,
    particles.filter((particle) => particle.x >= width - bandWidth && particle.y >= height - bandHeight).length
  ];
  return Math.max(...corners) >= Math.max(24, Math.ceil(particles.length * 0.15));
}

function initDesktopPlaylistHeightSync() {
  if (!elements.layout || !elements.playerPanel) return;

  const desktopQuery = window.matchMedia('(min-width: 861px)');
  let animationFrameId = null;

  function syncHeight() {
    animationFrameId = null;
    if (!desktopQuery.matches) {
      elements.layout.style.removeProperty('--player-panel-height');
      return;
    }

    const height = elements.playerPanel.getBoundingClientRect().height;
    if (height > 0) {
      elements.layout.style.setProperty('--player-panel-height', `${height}px`);
    }
  }

  function scheduleSync() {
    if (animationFrameId !== null) return;
    animationFrameId = window.requestAnimationFrame(syncHeight);
  }

  if ('ResizeObserver' in window) {
    const resizeObserver = new ResizeObserver(scheduleSync);
    resizeObserver.observe(elements.playerPanel);
    resizeObserver.observe(elements.layout);
  }
  window.addEventListener('resize', scheduleSync);
  if (typeof desktopQuery.addEventListener === 'function') {
    desktopQuery.addEventListener('change', scheduleSync);
  } else {
    desktopQuery.addListener(scheduleSync);
  }
  scheduleSync();
}

function initParticleBackground() {
  if (!particleCanvas) return;

  const context = particleCanvas.getContext('2d');
  if (!context) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, active: false };
  let particles = [];
  let animationFrameId = null;
  let width = 0;
  let height = 0;
  let lastFrameTime = 0;
  let lastCanvasHealthCheckAt = 0;

  function getParticleCount() {
    const area = window.innerWidth * window.innerHeight;
    return Math.max(170, Math.min(360, Math.round(area / 4600)));
  }

  function createParticle(x, y) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 7;
    const dormant = Math.random() < 0.38;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: dormant ? 0.45 + Math.random() * 0.85 : 0.55 + Math.random() * 1.25,
      alpha: dormant ? 0.02 + Math.random() * 0.04 : 0.24 + Math.random() * 0.48,
      dormant
    };
  }

  function createParticles() {
    const particleCount = getParticleCount();
    const minimumDistance = Math.sqrt((width * height) / particleCount) * 0.42;
    const particles = [];
    while (particles.length < particleCount) {
      let x = Math.random() * width;
      let y = Math.random() * height;
      for (let attempt = 0; attempt < 16; attempt += 1) {
        if (particles.every((particle) => Math.hypot(particle.x - x, particle.y - y) >= minimumDistance)) break;
        x = Math.random() * width;
        y = Math.random() * height;
      }
      particles.push(createParticle(x, y));
    }
    return particles;
  }

  function resizeCanvas() {
    const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    particleCanvas.width = Math.floor(width * devicePixelRatio);
    particleCanvas.height = Math.floor(height * devicePixelRatio);
    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    particles = createParticles();
    drawFrame(0);
  }

  function getPointerInfluence(particle) {
    if (!pointer.active || reducedMotionQuery.matches) {
      return { x: particle.x, y: particle.y, amount: 0 };
    }

    const maxDistance = 215;
    const dx = particle.x - pointer.x;
    const dy = particle.y - pointer.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= 0 || distance >= maxDistance) {
      return { x: particle.x, y: particle.y, amount: 0 };
    }

    const amount = 1 - distance / maxDistance;
    const offset = amount * 8;
    return {
      x: particle.x + (dx / distance) * offset,
      y: particle.y + (dy / distance) * offset,
      amount
    };
  }

  function updateParticles(deltaSeconds) {
    particles.forEach((particle) => {
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;

      if (particle.x < -10 || particle.x > width + 10 || particle.y < -10 || particle.y > height + 10) {
        particle.x = Math.random() * width;
        particle.y = Math.random() * height;
      }
    });
  }

  function drawFrame(timestamp) {
    const deltaSeconds = lastFrameTime ? Math.min((timestamp - lastFrameTime) / 1000, 0.05) : 0;
    lastFrameTime = timestamp;

    if (!reducedMotionQuery.matches) {
      updateParticles(deltaSeconds);
    }

    context.clearRect(0, 0, width, height);
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);

    const drawPoints = particles.map((particle) => ({
      particle,
      ...getPointerInfluence(particle)
    }));
    const visiblePoints = drawPoints.filter(({ particle, amount }) => !particle.dormant || amount > 0.08);

    context.lineWidth = 0.42;
    const passivePoints = visiblePoints.filter(({ particle }) => !particle.dormant);
    passivePoints.forEach((point, index) => {
      const nearest = passivePoints
        .map((candidate, candidateIndex) => ({
          candidate,
          candidateIndex,
          distance: candidateIndex === index ? Number.POSITIVE_INFINITY : Math.hypot(point.x - candidate.x, point.y - candidate.y)
        }))
        .filter(({ distance }) => distance < 220)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 2);

      nearest.forEach(({ candidate, distance }) => {
        const proximity = 1 - distance / 220;
        context.strokeStyle = `rgba(255, 255, 255, ${0.018 + proximity * 0.047})`;
        context.beginPath();
        context.moveTo(point.x, point.y);
        context.lineTo(candidate.x, candidate.y);
        context.stroke();
      });
    });

    context.lineWidth = 0.62;
    for (let i = 0; i < visiblePoints.length; i += 1) {
      for (let j = i + 1; j < visiblePoints.length; j += 1) {
        const a = visiblePoints[i];
        const b = visiblePoints[j];
        const activity = Math.max(a.amount, b.amount);
        if (activity <= 0.04) continue;

        const maxDistance = 118 + activity * 108;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance >= maxDistance) continue;

        const proximity = 1 - distance / maxDistance;
        const dormantLift = (a.particle.dormant || b.particle.dormant) ? activity * 0.07 : 0;
        const alpha = 0.02 + proximity * 0.075 + activity * 0.18 + dormantLift;
        context.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.34, alpha)})`;
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }

    if (pointer.active && !reducedMotionQuery.matches) {
      const cursorLinkDistance = 260;
      visiblePoints.forEach(({ x, y, amount }) => {
        if (amount <= 0.05) return;
        const distance = Math.hypot(x - pointer.x, y - pointer.y);
        if (distance >= cursorLinkDistance) return;

        const proximity = 1 - distance / cursorLinkDistance;
        context.strokeStyle = `rgba(255, 255, 255, ${0.07 + proximity * 0.24})`;
        context.beginPath();
        context.moveTo(pointer.x, pointer.y);
        context.lineTo(x, y);
        context.stroke();
      });
    }

    visiblePoints.forEach(({ particle, x, y, amount }) => {
      const alpha = particle.dormant
        ? Math.min(0.86, amount * 0.88)
        : Math.min(0.98, particle.alpha + amount * 0.32);
      if (alpha <= 0.01) return;
      context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      context.beginPath();
      context.arc(x, y, particle.radius, 0, Math.PI * 2);
      context.fill();
    });
  }

  function shouldAnimate() {
    return !reducedMotionQuery.matches && !document.hidden && !isVideoFullscreen();
  }

  function stopAnimation() {
    if (animationFrameId !== null) {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    lastFrameTime = 0;
  }

  function animate(timestamp) {
    if (!shouldAnimate()) {
      stopAnimation();
      return;
    }
    if (timestamp - lastCanvasHealthCheckAt >= 1_500) {
      lastCanvasHealthCheckAt = timestamp;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      if (particleCanvasNeedsRefresh(particleCanvas, width, height, pixelRatio, window.innerWidth, window.innerHeight)
        || particleDistributionNeedsReset(particles, width, height)) {
        refreshParticleEnvironment();
        return;
      }
    }
    drawFrame(timestamp);
    animationFrameId = window.requestAnimationFrame(animate);
  }

  function startAnimation() {
    stopAnimation();
    if (reducedMotionQuery.matches) {
      drawFrame(0);
      return;
    }
    if (shouldAnimate()) animationFrameId = window.requestAnimationFrame(animate);
  }

  let particleResizeTimer = null;
  function refreshParticleEnvironment() {
    pointer.active = false;
    resizeCanvas();
    startAnimation();
  }
  function scheduleParticleRefresh() {
    window.clearTimeout(particleResizeTimer);
    particleResizeTimer = window.setTimeout(() => {
      refreshParticleEnvironment();
      // Chrome can report the old viewport/DPR during a resize drag or a display
      // handoff. Re-read it once layout has settled to avoid edge-clustered nodes.
      window.setTimeout(refreshParticleEnvironment, 280);
    }, 160);
  }

  window.addEventListener('resize', scheduleParticleRefresh);
  window.visualViewport?.addEventListener('resize', scheduleParticleRefresh);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleParticleRefresh).observe(particleCanvas);
  document.addEventListener('visibilitychange', refreshParticleEnvironment);
  document.addEventListener('particleanimationchange', refreshParticleEnvironment);
  window.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  });
  window.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', startAnimation);
  } else if (typeof reducedMotionQuery.addListener === 'function') {
    reducedMotionQuery.addListener(startAnimation);
  }

  resizeCanvas();
  startAnimation();
}

function t(key, params = {}) {
  const value = COPY[locale][key] || COPY.en[key] || key;
  return typeof value === 'function' ? value(params) : value;
}

function applyStaticCopy() {
  document.documentElement.lang = locale;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
    node.setAttribute('aria-label', t(node.dataset.i18nAriaLabel));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.setAttribute('placeholder', t(node.dataset.i18nPlaceholder));
  });
}

function getRelativePath(file) {
  return file.webkitRelativePath || file.name;
}

function getExtension(fileName) {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : '';
}

function isVideoFile(file) {
  return VIDEO_EXTENSIONS.has(getExtension(file.name));
}

function createItemId(file) {
  return `${getRelativePath(file)}::${file.size}::${file.lastModified}`;
}

function createSelectionId(items) {
  return items.map((item) => item.id).join('\n');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function getVideoErrorMessage(mediaError) {
  if (!mediaError) return t('defaultPlaybackError');
  const messages = {
    1: t('playbackAborted'),
    2: t('playbackReadError'),
    3: t('playbackCorrupt'),
    4: t('playbackUnsupported')
  };
  return messages[mediaError.code] || t('defaultPlaybackError');
}

function openDatabase() {
  if (state.dbPromise) return state.dbPromise;

  state.dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(SESSION_STORE_NAME)) {
        db.createObjectStore(SESSION_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(RECENT_ACTIVE_STORE_NAME)) {
        db.createObjectStore(RECENT_ACTIVE_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return state.dbPromise;
}

async function readProgress(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function writeProgress(record) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const request = transaction.objectStore(STORE_NAME).put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function queueProgressWrite(record) {
  const contentId = record?.id;
  if (typeof contentId !== 'string' || !contentId) return writeProgress(record);
  const previous = state.pendingProgressWrites.get(contentId) || Promise.resolve();
  const next = previous.catch(() => {}).then(() => writeProgress(record));
  const tracked = next.finally(() => {
    if (state.pendingProgressWrites.get(contentId) === tracked) state.pendingProgressWrites.delete(contentId);
  });
  state.pendingProgressWrites.set(contentId, tracked);
  return tracked;
}

async function awaitPendingProgressWrite(contentId) {
  while (typeof contentId === 'string' && contentId) {
    const pending = state.pendingProgressWrites.get(contentId);
    if (!pending) return;
    await pending;
    if (state.pendingProgressWrites.get(contentId) === pending) return;
  }
}

async function readSession(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SESSION_STORE_NAME, 'readonly');
    const request = transaction.objectStore(SESSION_STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function writeSession(record) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SESSION_STORE_NAME, 'readwrite');
    const request = transaction.objectStore(SESSION_STORE_NAME).put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function readRecentActive(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(RECENT_ACTIVE_STORE_NAME, 'readonly');
    const request = transaction.objectStore(RECENT_ACTIVE_STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function writeRecentActive(record) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(RECENT_ACTIVE_STORE_NAME, 'readwrite');
    const request = transaction.objectStore(RECENT_ACTIVE_STORE_NAME).put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function readRecentActiveRecords(items) {
  const records = await Promise.all(items.map((item) => readRecentActive(item.id)));
  return records.filter(Boolean);
}

function getTimestamp(record) {
  const timestamp = Date.parse(record?.updatedAt || '');
  return Number.isFinite(timestamp) ? timestamp : null;
}

function hasMeaningfulProgress(progress) {
  return Boolean(progress?.watched) || Number(progress?.currentTime || 0) > 0;
}

function addRestoreCandidate(candidates, candidate) {
  const updatedAt = getTimestamp(candidate.record);
  if (updatedAt === null || !candidate.itemId) return;
  candidates.push({
    itemId: candidate.itemId,
    updatedAt,
    priority: candidate.priority
  });
}

function getLatestRestoreItemId(items, { exactSession = null, recentActiveRecords = [] } = {}) {
  const selectedItemIds = new Set(items.map((item) => item.id));
  const candidates = [];

  if (selectedItemIds.has(exactSession?.activeItemId)) {
    addRestoreCandidate(candidates, {
      itemId: exactSession.activeItemId,
      record: exactSession,
      priority: 2
    });
  }

  recentActiveRecords.forEach((recentActive) => {
    if (!selectedItemIds.has(recentActive?.id)) return;
    addRestoreCandidate(candidates, {
      itemId: recentActive.id,
      record: recentActive,
      priority: 1
    });
  });

  items.forEach((item) => {
    if (!hasMeaningfulProgress(item.progress)) return;
    addRestoreCandidate(candidates, {
      itemId: item.id,
      record: item.progress,
      priority: 0
    });
  });

  return candidates
    .sort((a, b) => (b.updatedAt - a.updatedAt) || (b.priority - a.priority))[0]?.itemId || null;
}

async function rememberActiveItem(item, source) {
  if (!item || !source) return;
  const updatedAt = new Date().toISOString();
  try {
    const writes = [writeRecentActive({
      id: item.id,
      relativePath: item.relativePath,
      source,
      updatedAt
    })];
    if (state.selectionId) {
      writes.push(writeSession({
        id: state.selectionId,
        activeItemId: item.id,
        source,
        updatedAt
      }));
    }
    await Promise.all(writes);
  } catch (error) {
    console.warn('Could not save active video', error);
  }
}

function updateStatus(message) {
  elements.status.textContent = message;
}

function clearUploadProgressCrossfade() {
  if (state.uploadProgressCrossfadeTimer) {
    window.clearTimeout(state.uploadProgressCrossfadeTimer);
    state.uploadProgressCrossfadeTimer = null;
  }
  if (state.uploadProgressCrossfadeFrame !== null) {
    window.cancelAnimationFrame(state.uploadProgressCrossfadeFrame);
    state.uploadProgressCrossfadeFrame = null;
  }
  state.uploadProgress.isCrossfading = false;
  state.uploadProgress.isFooterPrimed = false;
  elements.playlistPanel.classList.remove('is-upload-progress-footer-primed', 'is-upload-progress-crossfading');
}

function setUploadProgressFragments(progress, phase) {
  if (!progress) return;
  progress.classList.remove('is-pixel-entering', 'is-pixel-leaving');
  let fragments = progress.querySelector('.upload-progress-fragments');
  if (!fragments) {
    fragments = document.createElement('span');
    fragments.className = 'upload-progress-fragments';
    fragments.setAttribute('aria-hidden', 'true');
    progress.append(fragments);
  }
  fragments.replaceChildren(...Array.from({ length: 22 }, () => {
    const fragment = document.createElement('span');
    fragment.className = 'upload-progress-fragment';
    fragment.style.setProperty('--fragment-x', `${8 + Math.random() * 84}%`);
    fragment.style.setProperty('--fragment-y', `${12 + Math.random() * 70}%`);
    fragment.style.setProperty('--fragment-size', `${0.14 + Math.random() * 0.32}rem`);
    fragment.style.setProperty('--fragment-delay', `${Math.round(Math.random() * 650)}ms`);
    fragment.style.setProperty('--fragment-drift-x', `${-1.25 + Math.random() * 2.5}rem`);
    fragment.style.setProperty('--fragment-drift-y', `${-0.9 + Math.random() * 1.8}rem`);
    return fragment;
  }));
  void progress.offsetWidth;
  progress.classList.add(phase === 'leaving' ? 'is-pixel-leaving' : 'is-pixel-entering');
}

function clearUploadProgressFragments(progress) {
  if (!progress) return;
  progress.classList.remove('is-pixel-entering', 'is-pixel-leaving');
  progress.querySelector('.upload-progress-fragments')?.replaceChildren();
}

function beginUploadProgress(files) {
  if (state.uploadProgressTimer) {
    window.clearTimeout(state.uploadProgressTimer);
    state.uploadProgressTimer = null;
  }
  clearUploadProgressCrossfade();
  clearUploadProgressFragments(elements.uploadProgress);
  clearUploadProgressFragments(elements.uploadProgressFooter);
  state.uploadProgress.hasReadyMedia = state.items.length > 0;
  state.uploadProgress.finishPending = false;
  state.uploadProgress.isLeaving = false;
  state.uploadProgress.completedBytes = 0;
  state.uploadProgress.totalBytes = files.reduce((total, file) => total + file.size, 0);
  elements.uploadProgress.hidden = true;
  elements.uploadProgressFooter.hidden = true;
  elements.playlistPanel.classList.remove('has-upload-progress-entering', 'has-upload-progress-footer', 'has-upload-progress-footer-entering', 'is-upload-progress-footer-visible', 'is-upload-progress-leaving');
}

function crossfadeUploadProgressToFooter() {
  clearUploadProgressFragments(elements.uploadProgress);
  clearUploadProgressFragments(elements.uploadProgressFooter);
  elements.playlistPanel.classList.remove('has-upload-progress-entering', 'has-upload-progress-footer-entering', 'is-upload-progress-footer-visible');
  elements.playlistPanel.classList.add('has-upload-progress-footer', 'is-upload-progress-footer-primed');
  state.uploadProgress.isFooterPrimed = true;
  state.uploadProgress.isCrossfading = true;
  elements.uploadProgressFooter.hidden = false;

  // Keep the explicitly primed footer at opacity zero through two complete baseline frames.
  state.uploadProgressCrossfadeFrame = window.requestAnimationFrame(() => {
    state.uploadProgressCrossfadeFrame = window.requestAnimationFrame(() => {
      state.uploadProgressCrossfadeFrame = null;
      if (!state.uploadProgress.isCrossfading || !state.uploadProgress.isFooterPrimed) return;
      state.uploadProgress.isFooterPrimed = false;
      elements.playlistPanel.classList.replace('is-upload-progress-footer-primed', 'is-upload-progress-crossfading');
      state.uploadProgressCrossfadeTimer = window.setTimeout(() => {
        elements.uploadProgress.hidden = true;
        clearUploadProgressCrossfade();
        elements.playlistPanel.classList.add('is-upload-progress-footer-visible');
        if (state.uploadProgress.finishPending) {
          state.uploadProgress.finishPending = false;
          finishUploadProgress();
        }
      }, 3000);
    });
  });
}

function updateUploadProgress(phase, details) {
  if (!elements.uploadProgress) return;
  const message = t(`upload${phase}`, details);
  const normalizedPhase = phase.toLowerCase();
  const transferred = Number.isFinite(details.transferred) ? details.transferred : 0;
  const totalBytes = state.uploadProgress.totalBytes;
  const completedBytes = state.uploadProgress.completedBytes;
  const overallTransferred = Math.min(totalBytes, completedBytes + transferred);
  const percent = totalBytes ? (overallTransferred / totalBytes) * 100 : 0;
  const movesToFooter = normalizedPhase === 'ready' && details.completed < details.total && !state.uploadProgress.hasReadyMedia;
  if (movesToFooter) state.uploadProgress.hasReadyMedia = true;

  for (const representation of [
    [elements.uploadProgress, elements.uploadProgressLabel, elements.uploadProgressFill],
    [elements.uploadProgressFooter, elements.uploadProgressFooterLabel, elements.uploadProgressFooterFill]
  ]) {
    const [progress, label, fill] = representation;
    progress.dataset.phase = normalizedPhase;
    label.textContent = message;
    fill.style.width = `${percent}%`;
  }

  const isNewProgress = elements.uploadProgress.hidden && elements.uploadProgressFooter.hidden;
  elements.playlistPanel.classList.add('has-upload-progress');
  if (movesToFooter) crossfadeUploadProgressToFooter();
  else if (state.uploadProgress.hasReadyMedia) {
    if (!state.uploadProgress.isCrossfading && !state.uploadProgress.isFooterPrimed) {
      elements.uploadProgress.hidden = true;
      elements.playlistPanel.classList.add('is-upload-progress-footer-visible');
    }
    elements.uploadProgressFooter.hidden = false;
    elements.playlistPanel.classList.add('has-upload-progress-footer');
    if (isNewProgress) {
      elements.playlistPanel.classList.add('has-upload-progress-footer-entering');
      setUploadProgressFragments(elements.uploadProgressFooter, 'entering');
    }
  } else {
    elements.uploadProgress.hidden = false;
    if (isNewProgress) {
      elements.playlistPanel.classList.add('has-upload-progress-entering');
      setUploadProgressFragments(elements.uploadProgress, 'entering');
    }
  }
}

function finishUploadProgress() {
  if (!elements.uploadProgress || (elements.uploadProgress.hidden && elements.uploadProgressFooter.hidden) || state.uploadProgress.isLeaving) return;
  if (state.uploadProgress.isCrossfading) {
    state.uploadProgress.finishPending = true;
    return;
  }
  clearUploadProgressCrossfade();
  elements.uploadProgress.hidden = true;
  state.uploadProgress.isLeaving = true;
  elements.playlistPanel.classList.remove('has-upload-progress-footer-entering');
  elements.playlistPanel.classList.add('is-upload-progress-leaving');
  setUploadProgressFragments(elements.uploadProgressFooter, 'leaving');
  state.uploadProgressTimer = window.setTimeout(() => {
    elements.uploadProgressFooter.hidden = true;
    clearUploadProgressFragments(elements.uploadProgressFooter);
    elements.playlistPanel.classList.remove('has-upload-progress', 'has-upload-progress-footer', 'has-upload-progress-footer-entering', 'is-upload-progress-footer-visible', 'is-upload-progress-leaving');
    state.uploadProgress.isLeaving = false;
    state.uploadProgressTimer = null;
  }, 2500);
}

function hideUploadProgress() {
  if (!elements.uploadProgress) return;
  if (state.uploadProgressTimer) {
    window.clearTimeout(state.uploadProgressTimer);
    state.uploadProgressTimer = null;
  }
  clearUploadProgressCrossfade();
  clearUploadProgressFragments(elements.uploadProgress);
  clearUploadProgressFragments(elements.uploadProgressFooter);
  elements.uploadProgress.hidden = true;
  elements.uploadProgressFooter.hidden = true;
  state.uploadProgress.finishPending = false;
  state.uploadProgress.isLeaving = false;
  elements.playlistPanel.classList.remove('has-upload-progress', 'has-upload-progress-footer', 'has-upload-progress-footer-entering', 'is-upload-progress-footer-visible', 'is-upload-progress-leaving');
}

function showError(message) {
  elements.error.textContent = message;
  elements.error.hidden = false;
}

function clearError() {
  elements.error.textContent = '';
  elements.error.hidden = true;
}

function updateControls() {
  const hasItems = state.items.length > 0;
  const hasActiveItem = state.activeIndex >= 0 && state.activeIndex < state.items.length;
  const libraryMutationPending = state.shared.active && state.shared.libraryMutationPending;
  const sharedGuest = (isSharedMode() || state.shared.initializing) && state.shared.role !== 'host';
  const singleItem = state.items.length === 1;
  elements.prevButton.disabled = libraryMutationPending || !hasActiveItem || (!singleItem && !state.shared.active && state.activeIndex <= 0);
  elements.nextButton.disabled = libraryMutationPending || !hasActiveItem || (!singleItem && !state.shared.active && state.activeIndex >= state.items.length - 1);
  elements.markWatchedButton.disabled = libraryMutationPending || !hasActiveItem;
  elements.clearPlaylistButton.hidden = !hasItems;
  elements.clearPlaylistButton.disabled = libraryMutationPending || !hasItems;
  elements.folderInput.disabled = libraryMutationPending || sharedGuest;
  elements.fileInput.disabled = libraryMutationPending || sharedGuest;
  for (const control of [elements.folderSelectControl, elements.fileSelectControl]) {
    control?.classList.toggle('is-library-restricted', sharedGuest);
    control?.setAttribute('aria-disabled', String(sharedGuest));
  }
  elements.clearPlaylistButton.classList.toggle('is-library-restricted', sharedGuest);
  elements.clearPlaylistButton.setAttribute('aria-disabled', String(sharedGuest));
  elements.playlistSearchWrap.hidden = !hasItems;
  elements.playlistSearch.disabled = !hasItems;
  elements.playlistPanel.classList.toggle('is-empty', !hasItems);
  elements.playlistPanel.classList.toggle('has-items', hasItems);
  elements.playlistCount.textContent = t('playlistCount', { count: state.items.length });
  updateVideoControls();
}

function stagePlaylistClearTransition() {
  if (state.clearTransitionTimer) {
    window.clearTimeout(state.clearTransitionTimer);
    state.clearTransitionTimer = null;
  }

  elements.playlistPanel.classList.remove('is-clearing');
  void elements.playlistPanel.offsetWidth;
  elements.playlistPanel.classList.add('is-clearing');
  state.clearTransitionTimer = window.setTimeout(() => {
    elements.playlistPanel.classList.remove('is-clearing');
    state.clearTransitionTimer = null;
  }, 280);
}

function normalizePlaylistSearchValue(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase(locale);
}

function itemMatchesPlaylistSearch(item) {
  const query = normalizePlaylistSearchValue(state.playlistSearchQuery.trim());
  if (!query) return true;
  return normalizePlaylistSearchValue(item.relativePath).includes(query);
}

function oneAheadStatusFor(item) {
  const plan = state.shared.roomState?.oneAhead;
  if (!plan || plan.mediaId !== item?.mediaId) return null;
  if (plan.status === 'ready' && state.shared.hls.seenOneAheadMediaIds.has(item.mediaId)) return null;
  if (plan.status === 'preparing') {
    const percent = Number.isSafeInteger(plan.progress?.percent) && plan.progress.percent >= 0 && plan.progress.percent <= 100
      ? plan.progress.percent
      : null;
    return percent === null ? t('oneAheadPreparing') : t('oneAheadPreparingProgress', { percent });
  }
  if (plan.status === 'ready') return t('oneAheadReady');
  if (plan.status === 'unavailable') return t('oneAheadUnavailable');
  if (plan.status === 'selection-required') return t('oneAheadSelectionRequired');
  if (plan.status === 'choice-required') return t('oneAheadChoiceRequired');
  return null;
}

function rememberSharedItemSelection(item) {
  if (item?.mediaId) state.shared.hls.seenOneAheadMediaIds.add(item.mediaId);
}

function setPendingPlaylistSelection(mediaId) {
  if (state.shared.pendingPlaylistSelection === mediaId) return;
  state.shared.pendingPlaylistSelection = mediaId;
  renderPlaylist();
}

function clearPendingPlaylistSelection(mediaId = null) {
  if (mediaId && state.shared.pendingPlaylistSelection !== mediaId) return;
  if (state.shared.pendingPlaylistSelection === null) return;
  state.shared.pendingPlaylistSelection = null;
  renderPlaylist();
}

function renderPlaylist() {
  elements.playlist.innerHTML = '';

  const visibleItems = state.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => itemMatchesPlaylistSearch(item));

  visibleItems.forEach(({ item, index }) => {
    const listItem = document.createElement('li');
    listItem.className = 'playlist-item';
    if (index === state.activeIndex) listItem.classList.add('active');
    if (item.progress?.watched) listItem.classList.add('watched');

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'playlist-card-button';
    button.addEventListener('click', () => playIndex(index, { source: 'playlist-click' }));

    const number = document.createElement('span');
    number.className = 'index';
    number.textContent = String(index + 1).padStart(2, '0');

    const content = document.createElement('span');
    content.className = 'playlist-item-content';

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = item.relativePath;

    if (item.progress?.watched) {
      const watched = document.createElement('span');
      watched.className = 'watched-label';
      watched.textContent = t('watchedLabel');
      title.append(' ', watched);
    }

    const meta = document.createElement('span');
    meta.className = 'meta';
    const savedTime = item.progress?.currentTime ? ` · ${t('savedAt', { time: formatTime(item.progress.currentTime) })}` : '';
    meta.textContent = `${formatBytes(item.file?.size ?? item.size ?? 0)}${savedTime}`;

    const pendingSelection = state.shared.pendingPlaylistSelection === item.mediaId;
    const oneAheadStatus = oneAheadStatusFor(item);
    if (pendingSelection || oneAheadStatus) {
      const status = document.createElement('span');
      status.className = pendingSelection ? 'selection-pending-status' : 'one-ahead-status';
      status.textContent = pendingSelection ? t('selectionPending') : oneAheadStatus;
      if (pendingSelection) {
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
      }
      content.append(title, meta, status);
    } else content.append(title, meta);
    button.append(number, content);
    listItem.append(button);
    elements.playlist.append(listItem);
  });

  elements.playlistEmptyState.hidden = state.items.length === 0 || visibleItems.length > 0;
  updateControls();
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  }
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function getVideoDuration() {
  // Selected-track HLS is attached only after a completed VOD validates, so its
  // media metadata is the full seekable timeline.
  return Number.isFinite(elements.video.duration) ? elements.video.duration : 0;
}

function getDocumentFullscreenElement() {
  return document.fullscreenElement
    || document.webkitFullscreenElement
    || document.mozFullScreenElement
    || document.msFullscreenElement
    || null;
}

function isRealVideoFullscreen() {
  return getDocumentFullscreenElement() === elements.videoFrame;
}

function isNativeVideoFullscreen() {
  return elements.video?.webkitDisplayingFullscreen === true;
}

function isVideoFullscreen() {
  return isRealVideoFullscreen() || isNativeVideoFullscreen() || state.appFullscreenFallback;
}

function showVideoControls({ temporary = false } = {}) {
  if (!elements.videoFrame) return;
  elements.videoFrame.classList.add('controls-visible');
  if (state.videoControlsTimer) {
    window.clearTimeout(state.videoControlsTimer);
    state.videoControlsTimer = null;
  }
  if (temporary && !state.videoSeekInteractionActive) {
    state.videoControlsTimer = window.setTimeout(() => {
      hideVideoControls({ ignoreFocus: true });
    }, 3000);
  }
}

function hideVideoControls({ ignoreFocus = false } = {}) {
  if (!elements.videoFrame || state.videoSeekInteractionActive || elements.video.paused || elements.video.ended) return;
  if (!ignoreFocus && elements.videoFrame.contains(document.activeElement)) return;
  elements.videoFrame.classList.remove('controls-visible');
}

function updateVideoProgress() {
  const duration = getVideoDuration();
  const currentTime = Number.isFinite(elements.video.currentTime) ? elements.video.currentTime : 0;
  const seekMax = duration > 0 ? duration : 100;
  const seekValue = duration > 0 ? clamp(currentTime, 0, duration) : 0;

  const seekProgress = duration > 0 ? (seekValue / duration) * 100 : 0;

  elements.videoSeekRange.max = String(seekMax);
  elements.videoSeekRange.value = String(seekValue);
  elements.videoSeekRange.style.setProperty('--seek-progress', `${seekProgress}%`);
  elements.videoSeekRange.setAttribute('aria-valuetext', formatTime(seekValue));
  elements.videoTimeDisplay.textContent = duration > 0
    ? `${formatTime(currentTime)} / ${formatTime(duration)}`
    : formatTime(currentTime);
}

function updateVideoControls() {
  const hasVideo = Boolean(elements.video.src);
  elements.videoFrame?.classList.toggle('has-video', hasVideo);
  elements.videoFrame?.classList.toggle('is-playing', hasVideo && !elements.video.paused && !elements.video.ended);
  const duration = getVideoDuration();
  const paused = elements.video.paused || elements.video.ended;
  const muted = elements.video.muted || elements.video.volume === 0;

  elements.videoPlayPauseButton.disabled = !hasVideo;
  elements.videoPlayPauseButton.setAttribute('aria-label', paused ? 'Play' : 'Pause');
  elements.videoPlayPauseButton.setAttribute('aria-pressed', String(hasVideo && !paused));
  elements.videoPlayPauseButton.setAttribute('aria-busy', String(state.playbackTogglePending));
  elements.videoPlayPauseButton.classList.toggle('is-playing', hasVideo && !paused);
  elements.videoPlayPauseButton.classList.toggle('is-pending', state.playbackTogglePending);

  elements.videoSeekRange.disabled = !hasVideo || duration <= 0;
  updateVideoProgress();

  elements.videoMuteButton.disabled = !hasVideo;
  elements.videoMuteButton.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  elements.videoMuteButton.classList.toggle('is-muted', muted);

  const volumeValue = elements.video.muted ? 0 : elements.video.volume;
  elements.videoVolumeRange.disabled = !hasVideo;
  elements.videoVolumeRange.value = String(volumeValue);
  elements.videoVolumeRange.style.setProperty('--volume-progress', `${volumeValue * 100}%`);

  elements.videoFullscreenButton.disabled = !hasVideo || !elements.videoFrame;
  syncFullscreenControl();

  if (!hasVideo || elements.video.paused || elements.video.ended) {
    showVideoControls();
  }
}

function beginSeekInteraction(event) {
  state.videoSeekInteractionActive = true;
  showVideoControls();
  if (typeof event.pointerId === 'number' && typeof elements.videoSeekRange.setPointerCapture === 'function') {
    try {
      elements.videoSeekRange.setPointerCapture(event.pointerId);
    } catch {
      // Some browsers do not allow capture on native range controls.
    }
  }
}

function focusPlayerAfterPointerSeek(event) {
  if (event?.type !== 'pointerup') return;
  elements.videoFrame?.focus({ preventScroll: true });
}

function endSeekInteraction(event) {
  state.videoSeekInteractionActive = false;
  if (typeof event?.pointerId === 'number' && typeof elements.videoSeekRange.releasePointerCapture === 'function') {
    try {
      if (elements.videoSeekRange.hasPointerCapture?.(event.pointerId)) elements.videoSeekRange.releasePointerCapture(event.pointerId);
    } catch {
      // The browser may have already released pointer capture.
    }
  }
  focusPlayerAfterPointerSeek(event);
  showVideoControls({ temporary: true });
}

function handleSeekInput(event) {
  if (!elements.video.src) return;
  const nextTime = Number.parseFloat(event.target.value);
  if (!Number.isFinite(nextTime)) return;
  const position = clamp(nextTime, 0, getVideoDuration() || nextTime);
  // A zero produced by a detached/pre-metadata source is never a checkpoint;
  // this marker is set only by the user-operated seek control.
  if (position === 0) state.persistence.allowZeroWrite = true;
  if (isSharedMode()) {
    void sendRoomCommand({ type: 'seek', position });
    return;
  }
  elements.video.currentTime = position;
  updateVideoControls();
}

// These modules tessellate the full numeric field; the surrounding modules retain the irregular silhouette.
const VOLUME_BLOCK_BLUEPRINTS = [
  { x: -2.6, y: -1.78, width: 1.6, height: 1.2 },
  { x: -0.75, y: -1.78, width: 2.1, height: 1.2 },
  { x: 1.85, y: -1.78, width: 3.1, height: 1.2 },
  { x: -2.425, y: -0.43, width: 1.95, height: 1.5 },
  { x: -0.35, y: -0.43, width: 2.2, height: 1.5 },
  { x: 2.075, y: -0.43, width: 2.65, height: 1.5 },
  { x: -2.7, y: 1.35, width: 1.4, height: 2.06 },
  { x: -0.9, y: 1.35, width: 2.2, height: 2.06 },
  { x: 1.05, y: 1.35, width: 1.7, height: 2.06 },
  { x: 2.65, y: 1.35, width: 1.5, height: 2.06 },
  { x: 0, y: -2.58, width: 7, height: 0.6 },
  { x: 0, y: 2.58, width: 7, height: 0.6 },
  { x: -3.58, y: 0, width: 0.6, height: 4.96 },
  { x: 3.58, y: 0, width: 0.6, height: 4.96 },
  { x: -2.35, y: -3.4, width: 2.3, height: 1.2 },
  { x: 0, y: -3.38, width: 2.4, height: 1.2 },
  { x: 2.6, y: -3.31, width: 1.8, height: 1.2 },
  { x: -2.8, y: 3.28, width: 1.4, height: 1.4 },
  { x: -0.7, y: 3.23, width: 2.8, height: 1.3 },
  { x: 2.35, y: 3.38, width: 2, height: 1.6 },
  { x: -4.43, y: -1.45, width: 1.5, height: 1.9 },
  { x: -4.23, y: 0.65, width: 1.1, height: 2.3 },
  { x: -4.58, y: 2, width: 1.8, height: 0.8 },
  { x: 4.43, y: -1.5, width: 1.5, height: 1.8 },
  { x: 4.28, y: 0.45, width: 1.2, height: 2.1 },
  { x: 4.53, y: 2.1, width: 1.7, height: 0.6 }
];

function createVolumeIndicatorPlate() {
  if (!elements.volumeIndicatorPlate) return;

  const bounds = VOLUME_BLOCK_BLUEPRINTS.reduce((result, { x, y, width, height }) => ({
    left: Math.min(result.left, x - width / 2),
    right: Math.max(result.right, x + width / 2),
    top: Math.min(result.top, y - height / 2),
    bottom: Math.max(result.bottom, y + height / 2)
  }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
  const scale = 100;
  const width = (bounds.right - bounds.left) * scale;
  const height = (bounds.bottom - bounds.top) * scale;
  const xEdges = [...new Set(VOLUME_BLOCK_BLUEPRINTS.flatMap(({ x, width: blockWidth }) => [x - blockWidth / 2, x + blockWidth / 2]))].sort((a, b) => a - b);
  const yEdges = [...new Set(VOLUME_BLOCK_BLUEPRINTS.flatMap(({ y, height: blockHeight }) => [y - blockHeight / 2, y + blockHeight / 2]))].sort((a, b) => a - b);
  const filled = new Set();
  const cellKey = (column, row) => `${column}:${row}`;
  const isFilled = (column, row) => filled.has(cellKey(column, row));

  for (let row = 0; row < yEdges.length - 1; row += 1) {
    for (let column = 0; column < xEdges.length - 1; column += 1) {
      const centerX = (xEdges[column] + xEdges[column + 1]) / 2;
      const centerY = (yEdges[row] + yEdges[row + 1]) / 2;
      if (VOLUME_BLOCK_BLUEPRINTS.some(({ x, y, width: blockWidth, height: blockHeight }) => (
        centerX >= x - blockWidth / 2 && centerX <= x + blockWidth / 2
        && centerY >= y - blockHeight / 2 && centerY <= y + blockHeight / 2
      ))) {
        filled.add(cellKey(column, row));
      }
    }
  }

  const edges = [];
  const pointKey = (x, y) => `${x}:${y}`;
  const addEdge = (fromX, fromY, toX, toY) => edges.push({
    fromX,
    fromY,
    toX,
    toY,
    used: false
  });
  for (let row = 0; row < yEdges.length - 1; row += 1) {
    for (let column = 0; column < xEdges.length - 1; column += 1) {
      if (!isFilled(column, row)) continue;
      const left = xEdges[column];
      const right = xEdges[column + 1];
      const top = yEdges[row];
      const bottom = yEdges[row + 1];
      if (!isFilled(column, row - 1)) addEdge(left, top, right, top);
      if (!isFilled(column + 1, row)) addEdge(right, top, right, bottom);
      if (!isFilled(column, row + 1)) addEdge(right, bottom, left, bottom);
      if (!isFilled(column - 1, row)) addEdge(left, bottom, left, top);
    }
  }

  const edgesByStart = new Map();
  edges.forEach((edge) => {
    const key = pointKey(edge.fromX, edge.fromY);
    const list = edgesByStart.get(key) || [];
    list.push(edge);
    edgesByStart.set(key, list);
  });
  const toSvgPoint = (x, y) => `${(x - bounds.left) * scale} ${(y - bounds.top) * scale}`;
  const paths = [];
  edges.forEach((firstEdge) => {
    if (firstEdge.used) return;
    const commands = [`M${toSvgPoint(firstEdge.fromX, firstEdge.fromY)}`];
    let edge = firstEdge;
    while (edge && !edge.used) {
      edge.used = true;
      commands.push(`L${toSvgPoint(edge.toX, edge.toY)}`);
      edge = (edgesByStart.get(pointKey(edge.toX, edge.toY)) || []).find((candidate) => !candidate.used);
    }
    paths.push(`${commands.join('')}Z`);
  });

  // Trace the union's exposed edges into one path, then tint its source modules without adding seams or a second silhouette.
  const platePath = paths.join('');
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const plate = elements.volumeIndicatorPlate;
  let defs = plate.querySelector('defs');
  if (!defs) {
    defs = document.createElementNS(svgNamespace, 'defs');
    plate.prepend(defs);
  }
  let clipPath = defs.querySelector('#volume-indicator-plate-clip');
  if (!clipPath) {
    clipPath = document.createElementNS(svgNamespace, 'clipPath');
    clipPath.id = 'volume-indicator-plate-clip';
    defs.append(clipPath);
  }
  let clipOutline = clipPath.querySelector('path');
  if (!clipOutline) {
    clipOutline = document.createElementNS(svgNamespace, 'path');
    clipPath.append(clipOutline);
  }
  let texture = plate.querySelector('.volume-indicator-plate-texture');
  if (!texture) {
    texture = document.createElementNS(svgNamespace, 'g');
    texture.classList.add('volume-indicator-plate-texture');
    texture.setAttribute('clip-path', 'url(#volume-indicator-plate-clip)');
    plate.append(texture);
  }

  plate.setAttribute('viewBox', `0 0 ${width} ${height}`);
  plate.style.setProperty('--plate-width', `${(bounds.right - bounds.left).toFixed(2)}rem`);
  plate.style.setProperty('--plate-height', `${(bounds.bottom - bounds.top).toFixed(2)}rem`);
  plate.querySelector(':scope > path').setAttribute('d', platePath);
  clipOutline.setAttribute('d', platePath);
  texture.replaceChildren(...VOLUME_BLOCK_BLUEPRINTS.map(({ x, y, width: blockWidth, height: blockHeight }, index) => {
    const patch = document.createElementNS(svgNamespace, 'rect');
    patch.setAttribute('x', `${(x - blockWidth / 2 - bounds.left) * scale}`);
    patch.setAttribute('y', `${(y - blockHeight / 2 - bounds.top) * scale}`);
    patch.setAttribute('width', `${blockWidth * scale}`);
    patch.setAttribute('height', `${blockHeight * scale}`);
    patch.setAttribute('fill', index % 3 === 0 ? '#67676b' : index % 3 === 1 ? '#252529' : '#b0b0b4');
    patch.setAttribute('fill-opacity', index % 3 === 2 ? '0.055' : '0.045');
    return patch;
  }));
}

function createVolumeIndicatorBlocks() {
  if (!elements.volumeIndicatorBlocks || elements.volumeIndicatorBlocks.childElementCount > 0) return;

  createVolumeIndicatorPlate();
  VOLUME_BLOCK_BLUEPRINTS.forEach(({ x, y, width, height, core }, index) => {
    const scatterX = (((index * 37) % 53) - 26) / 10;
    const scatterY = (((index * 29) % 47) - 23) / 10;
    const startScale = 0.22 + ((index * 17) % 43) / 100;
    const delay = (index * 47) % 173;
    const duration = 520 + (index * 83) % 311;
    const block = document.createElement('span');
    block.className = `volume-indicator-block${core ? ' volume-indicator-core' : ''}`;
    block.style.left = '50%';
    block.style.top = '50%';
    block.style.width = `${width}rem`;
    block.style.height = `${height}rem`;
    block.style.setProperty('--final-x', `${x}rem`);
    block.style.setProperty('--final-y', `${y}rem`);
    block.style.setProperty('--scatter-x', `${scatterX}rem`);
    block.style.setProperty('--scatter-y', `${scatterY}rem`);
    block.style.setProperty('--start-scale', startScale);
    block.style.setProperty('--block-delay', `${delay}ms`);
    block.style.setProperty('--block-duration', `${duration}ms`);
    elements.volumeIndicatorBlocks.append(block);
  });
}

const VOLUME_BLOCK_ASSEMBLY_MS = 1020;
// The slowest module settles at 982ms; begin the brief seam-covering handoff only once its motion is nearly complete.
const VOLUME_PLATE_HANDOFF_MS = 840;
const VOLUME_INDICATOR_PHASES = [
  'phase-blocks-in',
  'phase-blocks-assembling',
  'phase-plate-handoff',
  'phase-value-visible',
  'phase-value-hidden',
  'phase-blocks-collapsing',
  'phase-blocks-dispersing'
];

function setVolumeIndicatorPhase(phase) {
  elements.volumeIndicator.classList.remove(...VOLUME_INDICATOR_PHASES);
  if (phase) elements.volumeIndicator.classList.add(phase);
}

function clearVolumeIndicatorTimers() {
  if (state.volumeIndicatorTimer) window.clearTimeout(state.volumeIndicatorTimer);
  if (state.volumeIndicatorHandoffTimer) window.clearTimeout(state.volumeIndicatorHandoffTimer);
  if (state.volumeIndicatorConcealTimer) window.clearTimeout(state.volumeIndicatorConcealTimer);
  state.volumeIndicatorTimer = null;
  state.volumeIndicatorHandoffTimer = null;
  state.volumeIndicatorConcealTimer = null;
}

function hideVolumeIndicator() {
  if (!elements.volumeIndicator) return;
  clearVolumeIndicatorTimers();
  setVolumeIndicatorPhase();
  elements.volumeIndicator.hidden = true;
}

function beginVolumeIndicatorExit() {
  state.volumeIndicatorTimer = null;
  setVolumeIndicatorPhase('phase-value-hidden');
  state.volumeIndicatorConcealTimer = window.setTimeout(() => {
    setVolumeIndicatorPhase('phase-blocks-collapsing');
    state.volumeIndicatorTimer = window.setTimeout(() => {
      setVolumeIndicatorPhase('phase-blocks-dispersing');
      state.volumeIndicatorConcealTimer = window.setTimeout(hideVolumeIndicator, 330);
    }, 230);
  }, 260);
}

function scheduleVolumeIndicatorExit() {
  if (state.volumeIndicatorTimer) window.clearTimeout(state.volumeIndicatorTimer);
  if (state.volumeIndicatorConcealTimer) window.clearTimeout(state.volumeIndicatorConcealTimer);
  state.volumeIndicatorConcealTimer = null;
  state.volumeIndicatorTimer = window.setTimeout(beginVolumeIndicatorExit, 1150);
}

function showVolumeIndicator() {
  if (!elements.volumeIndicator || !isVideoFullscreen()) return;
  createVolumeIndicatorBlocks();

  const volume = elements.video.muted ? 0 : Math.round(elements.video.volume * 100);
  elements.volumeIndicator.value = String(volume);
  elements.volumeIndicatorValue.textContent = String(volume);

  if (!elements.volumeIndicator.hidden) {
    if (elements.volumeIndicator.classList.contains('phase-value-visible')) {
      scheduleVolumeIndicatorExit();
    }
    // Keep the first active swipe's entrance animation running instead of restarting it
    // on every pointer move; the value above has already been updated in place.
    if (elements.volumeIndicator.classList.contains('phase-blocks-in')
      || elements.volumeIndicator.classList.contains('phase-blocks-assembling')
      || elements.volumeIndicator.classList.contains('phase-plate-handoff')
      || elements.volumeIndicator.classList.contains('phase-value-visible')) return;
  }

  hideVolumeIndicator();
  elements.volumeIndicator.hidden = false;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setVolumeIndicatorPhase('phase-value-visible');
    scheduleVolumeIndicatorExit();
    return;
  }

  void elements.volumeIndicator.offsetWidth;
  window.requestAnimationFrame(() => {
    if (elements.volumeIndicator.hidden) return;
    setVolumeIndicatorPhase('phase-blocks-in');
    window.requestAnimationFrame(() => {
      if (elements.volumeIndicator.hidden) return;
      setVolumeIndicatorPhase('phase-blocks-assembling');
      state.volumeIndicatorHandoffTimer = window.setTimeout(() => {
        setVolumeIndicatorPhase('phase-plate-handoff');
        state.volumeIndicatorHandoffTimer = null;
      }, VOLUME_PLATE_HANDOFF_MS);
      state.volumeIndicatorTimer = window.setTimeout(() => {
        setVolumeIndicatorPhase('phase-value-visible');
        scheduleVolumeIndicatorExit();
      }, VOLUME_BLOCK_ASSEMBLY_MS);
    });
  });
}

function handleVolumeInput(event) {
  const nextVolume = Number.parseFloat(event.target.value);
  if (!Number.isFinite(nextVolume)) return;
  state.userMuted = false;
  state.userVolume = clamp(nextVolume, 0, 1);
  elements.video.volume = state.userVolume;
  elements.video.muted = false;
  updateVideoControls();
  showVolumeIndicator();
}

function toggleMute() {
  if (!elements.video.src) return;
  if (state.userMuted || state.userVolume === 0) {
    state.userMuted = false;
    if (state.userVolume === 0) state.userVolume = 0.5;
  } else {
    state.userMuted = true;
  }
  elements.video.volume = state.userVolume;
  elements.video.muted = state.userMuted;
  updateVideoControls();
  showVolumeIndicator();
}

function findItemIndexById(items, itemId) {
  return itemId ? items.findIndex((item) => item.id === itemId) : -1;
}

function getInitialIndex(items, restoreItemId = null) {
  const restoreIndex = findItemIndexById(items, restoreItemId);
  if (restoreIndex >= 0) return restoreIndex;

  const firstUnwatched = items.findIndex((item) => !item.progress?.watched);
  return firstUnwatched >= 0 ? firstUnwatched : 0;
}

function resetPlaylistSearch() {
  state.playlistSearchQuery = '';
  elements.playlistSearch.value = '';
}

function isSharedMode() {
  return state.shared.active;
}

function isManagedLocalSession() {
  return isSharedMode() && state.shared.session?.shareable === false;
}

function isSharedHost() {
  return isSharedMode() && state.shared.role === 'host';
}

function isSharedLibraryRestricted() {
  return (isSharedMode() || state.shared.initializing) && !isSharedHost();
}

function showHostLibraryOnlyToast() {
  showCopyToast(t('hostLibraryOnly'));
}

function roomUrl(path) {
  const url = new URL(path, window.location.origin);
  url.searchParams.set('token', state.shared.token);
  return `${url.pathname}${url.search}`;
}

function updateSharedClockOffset(roomState, startedAt, receivedAt) {
  if (!Number.isFinite(roomState?.serverTime)) return;
  const roundTripMs = Math.max(0, receivedAt - startedAt);
  const offsetMs = roomState.serverTime - (startedAt + roundTripMs / 2);
  if (state.shared.clockOffsetMs === null || roundTripMs <= state.shared.clockRoundTripMs) {
    state.shared.clockOffsetMs = offsetMs;
    state.shared.clockRoundTripMs = roundTripMs;
  }
}

function roomPlaybackPosition(roomState, clockOffsetMs = 0, now = Date.now()) {
  if (!roomState || !Number.isFinite(roomState.position) || !roomState.playing) return roomState?.position || 0;
  const startAt = Number(roomState.startAt);
  if (!Number.isFinite(startAt)) return roomState.position;
  return Math.max(0, roomState.position + Math.max(0, (now + clockOffsetMs - startAt) / 1000));
}

function shouldPreserveLocalPlaybackPosition(roomState, previousRoomState, sourceChanged) {
  return !sourceChanged && Boolean(previousRoomState)
    && previousRoomState.mediaId === roomState.mediaId
    && previousRoomState.playing !== roomState.playing;
}

function sharedDriftCorrection(driftSeconds, currentRate = 1) {
  if (currentRate > 1 && driftSeconds > 0.08) return { kind: 'rate', rate: 1.03 };
  if (driftSeconds >= 0.16) return { kind: 'rate', rate: 1.03 };
  return { kind: 'none', rate: 1 };
}

function sharedPlaybackDiagnostic(kind, sequence, detail = '') {
  const safeSequence = Number.isSafeInteger(sequence) ? sequence : -1;
  console.debug(`[shared-playback] sequence=${safeSequence} ${kind}${detail ? ` ${detail}` : ''}`);
}

function cancelScheduledSharedStart() {
  if (state.shared.scheduledStartTimer) window.clearTimeout(state.shared.scheduledStartTimer);
  state.shared.scheduledStartTimer = null;
  state.shared.scheduledStartSequence = null;
}

function sharedStartIsScheduled(roomState = state.shared.roomState, now = Date.now()) {
  return Boolean(roomState?.playing && Number.isFinite(roomState.startAt)
    && now + (state.shared.clockOffsetMs || 0) < roomState.startAt);
}

function scheduleSharedRemoteStart(roomState, isCurrentApplication) {
  cancelScheduledSharedStart();
  if (!roomState?.playing || !Number.isFinite(roomState.startAt)) return void playSharedRemoteMedia(isCurrentApplication);
  const sequence = roomState.sequence;
  const delay = Math.max(0, roomState.startAt - (Date.now() + (state.shared.clockOffsetMs || 0)));
  const start = () => {
    state.shared.scheduledStartTimer = null;
    if (!isCurrentApplication() || state.shared.roomState?.sequence !== sequence || !state.shared.desiredPlaying) return;
    sharedPlaybackDiagnostic('scheduled-start', sequence, 'play');
    void playSharedRemoteMedia(isCurrentApplication);
  };
  state.shared.scheduledStartSequence = sequence;
  sharedPlaybackDiagnostic('scheduled-start', sequence, delay > 0 ? 'waiting' : 'due');
  if (delay > 0) state.shared.scheduledStartTimer = window.setTimeout(start, delay);
  else start();
}

function prepareScheduledSharedSeek(roomState, previousRoomState, sourceChanged, syncPosition) {
  const scheduledSeek = !sourceChanged && previousRoomState?.playing && roomState?.playing
    && previousRoomState.position !== roomState.position && sharedStartIsScheduled(roomState);
  if (!scheduledSeek) return false;
  cancelScheduledSharedStart();
  setSharedDriftPlaybackRate(1);
  try { elements.video.pause(); } catch { /* The scheduled start remains authoritative. */ }
  syncPosition();
  return true;
}

function setSharedDriftPlaybackRate(rate) {
  state.shared.driftPlaybackRate = rate;
  enforcePlaybackRate();
}

function reconcileSharedPlaybackDrift() {
  const roomState = state.shared.roomState;
  if (!isSharedMode() || !roomState?.playing || !state.shared.desiredPlaying
    || elements.video.readyState < HTMLMediaElement.HAVE_METADATA) return;
  const now = Date.now();
  if (now - state.shared.lastDriftCheckAt < 1_000) return;
  state.shared.lastDriftCheckAt = now;
  const expected = roomPlaybackPosition(roomState, state.shared.clockOffsetMs || 0, now);
  if (sharedStartIsScheduled(roomState, now)) return;
  const correction = sharedDriftCorrection(expected - elements.video.currentTime, state.shared.driftPlaybackRate);
  setSharedDriftPlaybackRate(correction.rate);
  sharedPlaybackDiagnostic('drift', roomState.sequence, correction.rate === 1 ? 'steady' : `rate=${correction.rate}`);
}

async function sharedRequest(path, options = {}) {
  const { timeoutMs = 12_000, signal: externalSignal, ...requestOptions } = options;
  const startedAt = Date.now();
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = window.setTimeout(abort, timeoutMs);
  if (externalSignal) {
    if (externalSignal.aborted) abort();
    else externalSignal.addEventListener('abort', abort, { once: true });
  }
  try {
    const response = await fetch(roomUrl(path), {
      ...requestOptions,
      signal: controller.signal,
      headers: { 'X-Room-Token': state.shared.token, ...(requestOptions.headers || {}) }
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const error = new Error(body.error || `Request failed (${response.status})`);
      error.status = response.status;
      throw error;
    }
    const result = await response.json();
    updateSharedClockOffset(result?.state, startedAt, Date.now());
    return result;
  } catch (error) {
    if (controller.signal.aborted && !externalSignal?.aborted) throw new Error('Shared room request timed out');
    throw error;
  } finally {
    window.clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', abort);
  }
}

function isExpectedClearCancellation(error) {
  // A clear is already authoritative and optimistic. The obsolete HLS request
  // may finish with 503 while its conversion is being cancelled; do not turn
  // that expected race into a user-visible request failure.
  return state.shared.clearPending && error?.status === 503;
}

function currentRoomShareUrl() {
  return state.shared.roomUrl;
}

function updateRoomShare() {
  elements.roomShare.hidden = !isSharedMode() || isManagedLocalSession();
}

function showCopyToast(message) {
  if (!elements.copyToast) return;
  if (state.copyToastTimer) window.clearTimeout(state.copyToastTimer);
  elements.copyToast.textContent = message;
  elements.copyToast.hidden = false;
  state.copyToastTimer = window.setTimeout(() => {
    elements.copyToast.hidden = true;
    state.copyToastTimer = null;
  }, 2600);
}

async function copyRoomUrl() {
  if (!isSharedMode()) return;
  const url = currentRoomShareUrl();
  if (!url) {
    showError(t('roomUrlCopyFailed'));
    return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const copyTarget = document.createElement('textarea');
      copyTarget.value = url;
      copyTarget.setAttribute('aria-hidden', 'true');
      copyTarget.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
      document.body.append(copyTarget);
      copyTarget.select();
      const copied = document.execCommand('copy');
      copyTarget.remove();
      if (!copied) throw new Error('Copy unavailable');
    }
    showCopyToast(t('roomUrlCopied'));
  } catch {
    showError(t('roomUrlCopyFailed'));
  }
}

function leaveSharedMode(message) {
  if (state.shared.eventSource) state.shared.eventSource.close();
  state.shared.eventSource = null;
  state.shared.active = false;
  state.shared.role = null;
  state.shared.initializing = false;
  state.shared.clearPending = false;
  state.shared.pendingPlaylistSelection = null;
  state.shared.lastSequence = -1;
  state.shared.roomState = null;
  state.shared.roomApplyId += 1;
  state.shared.desiredPlaying = false;
  state.shared.playbackIntent = null;
  state.shared.playbackCommandInFlight = false;
  state.shared.clockOffsetMs = null;
  state.shared.clockRoundTripMs = Infinity;
  state.shared.lastDriftCheckAt = 0;
  state.shared.driftPlaybackRate = 1;
  state.shared.resume = { contentId: null, position: 0, pending: false };
  destroyHlsClient();
  state.shared.hls.selectionKey = null;
  state.shared.hls.fallbackKey = null;
  state.shared.hls.seenOneAheadMediaIds.clear();
  setRemoteAudioPrompt(false);
  if (state.shared.playbackRetryTimer) window.clearTimeout(state.shared.playbackRetryTimer);
  state.shared.playbackRetryTimer = null;
  cancelScheduledSharedStart();
  state.shared.libraryRefreshPromise = null;
  state.shared.roomUrl = null;
  state.shared.session = null;
  state.shared.localUploadResume = null;
  if (state.shared.roomRecoveryTimer) window.clearTimeout(state.shared.roomRecoveryTimer);
  state.shared.roomRecoveryTimer = null;
  if (state.shared.sseLivenessTimer) window.clearTimeout(state.shared.sseLivenessTimer);
  state.shared.sseLivenessTimer = null;
  if (state.shared.playbackWatchdogTimer) window.clearInterval(state.shared.playbackWatchdogTimer);
  state.shared.playbackWatchdogTimer = null;
  if (state.shared.hls.recoveryTimer) window.clearTimeout(state.shared.hls.recoveryTimer);
  state.shared.hls.recoveryTimer = null;
  state.shared.hls.recoveryAttempts = 0;
  void reconcileWakeLock();
  updateRoomShare();
  if (message) updateStatus(message);
  updateControls();
}

function armSharedProgressRestore(contentId, position) {
  if (typeof contentId !== 'string' || !Number.isFinite(position) || position <= 0) return;
  state.shared.resume = { contentId, position, pending: true };
}

function isSharedProgressRestorePending(item) {
  return Boolean(isSharedMode() && state.shared.resume.pending && item?.contentId === state.shared.resume.contentId);
}

function sharedProgressRestorePosition(item, position) {
  return isSharedProgressRestorePending(item)
    ? Math.max(position, state.shared.resume.position)
    : position;
}

function completeSharedProgressRestore(item) {
  if (isSharedProgressRestorePending(item)) state.shared.resume.pending = false;
}

function sharedNavigationResume(item) {
  const position = Number(item?.progress?.currentTime);
  return item?.contentId && Number.isFinite(position) && position > 0
    ? { contentId: item.contentId, position }
    : null;
}

async function hydrateSharedNavigationResume(item) {
  if (!item?.contentId) return sharedNavigationResume(item);
  try {
    // Shared library snapshots do not include browser-local progress. Wait for
    // an in-flight write for this immutable content before reading so the first
    // click carries its just-saved checkpoint rather than a stale IDB record.
    await awaitPendingProgressWrite(item.contentId);
    const persisted = await readProgress(item.contentId);
    const persistedResume = sharedNavigationResume({ ...item, progress: persisted });
    const inMemoryResume = sharedNavigationResume(item);
    const persistedUpdatedAt = Date.parse(persisted?.updatedAt || '');
    const inMemoryUpdatedAt = Date.parse(item.progress?.updatedAt || '');
    const usePersisted = persistedResume && (!inMemoryResume
      || (Number.isFinite(persistedUpdatedAt) && (!Number.isFinite(inMemoryUpdatedAt) || persistedUpdatedAt >= inMemoryUpdatedAt)));
    if (usePersisted) {
      item.progress = persisted;
      return persistedResume;
    }
  } catch (error) {
    console.warn('Could not read shared navigation progress', error);
  }
  return sharedNavigationResume(item);
}

function setSharedItems(media) {
  // Room/SSE updates recreate these items. Preserve progress already read for
  // the same immutable content identity rather than resetting it on append.
  const progressByContentId = new Map(state.items.map((item) => [item.contentId, item.progress]));
  state.items = media.map((item) => ({
    id: item.contentId,
    contentId: item.contentId,
    mediaId: item.id,
    relativePath: item.name,
    size: item.size,
    duration: item.duration,
    tracks: item.tracks,
    progress: progressByContentId.get(item.contentId) || null
  }));
  state.selectionId = null;
  renderPlaylist();
}

function sharedMediaUrl(mediaId) {
  return roomUrl(`/media/${encodeURIComponent(mediaId)}`);
}

function sharedHlsUrl(mediaId) {
  return roomUrl(`/hls/${encodeURIComponent(mediaId)}/master.m3u8`);
}

function sharedHlsSubtitleUrl(mediaId) {
  return roomUrl(`/hls/${encodeURIComponent(mediaId)}/subtitles.vtt`);
}

function selectionSubtitleMode(selection, item = null) {
  if (selection?.subtitleTrackIndex === null) return 'off';
  if (selection?.subtitleMode) return selection.subtitleMode;
  const track = item?.tracks?.subtitles?.find((candidate) => candidate.index === selection?.subtitleTrackIndex);
  return ['hdmv_pgs_subtitle', 'dvd_subtitle'].includes(track?.codec) ? 'ocr-text' : 'text';
}

function trackSelectionKey(mediaId, selection, item = null) {
  return `${mediaId || ''}:${selection?.audioTrackIndex ?? ''}:${selection?.subtitleTrackIndex ?? ''}:${selectionSubtitleMode(selection, item)}:${selection?.rendition === 'qhd-1440p' ? 'qhd-1440p' : 'source'}`;
}


function selectedSharedTracks(item, selection) {
  if (!item || item.tracks?.status !== 'available' || !Number.isSafeInteger(selection?.audioTrackIndex)) return null;
  const audio = item.tracks.audio?.find((track) => track.index === selection.audioTrackIndex);
  const subtitle = selection.subtitleTrackIndex === null
    ? null
    : item.tracks.subtitles?.find((track) => track.index === selection.subtitleTrackIndex);
  const mode = selectionSubtitleMode(selection, item);
  const imageSubtitle = ['hdmv_pgs_subtitle', 'dvd_subtitle', 'dvb_subtitle', 'xsub'].includes(subtitle?.codec);
  const ocrSubtitle = ['hdmv_pgs_subtitle', 'dvd_subtitle'].includes(subtitle?.codec);
  return audio && (selection.subtitleTrackIndex === null || (subtitle && (imageSubtitle ? (mode === 'ocr-text' && ocrSubtitle) : mode === 'text'))) ? { audio, subtitle } : null;
}

function trackLabel(track, ordinal, subtitleMode = null) {
  const details = [track.language, track.title].filter(Boolean).join(' — ');
  const label = details || `${track.kind === 'audio' ? t('audioTrackLabel') : t('subtitleTrackLabel')} ${ordinal + 1}`;
  if (track.kind !== 'subtitle' || !['hdmv_pgs_subtitle', 'dvd_subtitle'].includes(track.codec)) return label;
  return `${label} — ${t('subtitleOcrText')}`;
}

function setTrackPlaybackStatus(message = '', tone = '', { recovery = false } = {}) {
  elements.trackPlaybackStatus.textContent = message;
  elements.trackPlaybackStatus.hidden = !message;
  elements.trackPlaybackStatus.classList.toggle('is-fallback', tone === 'fallback');
  elements.useOriginalVideoButton.hidden = !recovery;
  elements.useOriginalVideoButton.textContent = t('useOriginalVideo');
}

function ensureConversionProgressOverlay() {
  if (elements.conversionProgress || !elements.videoFrame) return elements.conversionProgress;
  const overlay = document.createElement('section');
  overlay.className = 'conversion-progress-overlay';
  overlay.hidden = true;
  overlay.setAttribute('aria-live', 'polite');
  const title = document.createElement('strong');
  const detail = document.createElement('span');
  detail.className = 'conversion-progress-detail';
  const metrics = document.createElement('span');
  metrics.className = 'conversion-progress-metrics';
  const track = document.createElement('span');
  track.className = 'conversion-progress-track';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', t('conversionProgressTitle'));
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  const fill = document.createElement('span');
  fill.className = 'conversion-progress-fill';
  track.append(fill);
  overlay.append(title, detail, metrics, track);
  elements.videoFrame.insertBefore(overlay, elements.videoControls);
  elements.conversionProgress = { overlay, title, detail, metrics, track, fill };
  return elements.conversionProgress;
}

function safeConversionProgress(progress) {
  if (!progress || typeof progress !== 'object') return {};
  const readSeconds = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
  const percent = Number.isSafeInteger(progress.percent) && progress.percent >= 0 && progress.percent <= 100 ? progress.percent : null;
  return { percent, elapsedSeconds: readSeconds(progress.elapsedSeconds), etaSeconds: readSeconds(progress.etaSeconds) };
}

function renderConversionProgress(lifecycle, matchesSelection) {
  const progressOverlay = ensureConversionProgressOverlay();
  if (!progressOverlay) return;
  const visible = matchesSelection && lifecycle?.status === 'preparing';
  progressOverlay.overlay.hidden = !visible;
  if (!visible) return;
  const progress = safeConversionProgress(lifecycle.progress);
  const determinate = progress.percent !== null;
  progressOverlay.title.textContent = t('conversionProgressTitle');
  progressOverlay.detail.textContent = determinate ? t('conversionProgressComplete', { percent: progress.percent }) : t('conversionProgressIndeterminate');
  const metrics = [];
  if (progress.elapsedSeconds !== null) metrics.push(t('conversionProgressElapsed', { time: formatTime(progress.elapsedSeconds) }));
  metrics.push(progress.etaSeconds !== null ? t('conversionProgressEta', { time: formatTime(progress.etaSeconds) }) : t('conversionProgressEtaUnavailable'));
  progressOverlay.metrics.textContent = metrics.join(' · ');
  progressOverlay.fill.style.width = determinate ? `${progress.percent}%` : '28%';
  progressOverlay.overlay.classList.toggle('is-indeterminate', !determinate);
  if (determinate) {
    progressOverlay.track.setAttribute('aria-valuenow', String(progress.percent));
    progressOverlay.track.setAttribute('aria-valuetext', `${progress.percent}%`);
  } else {
    progressOverlay.track.removeAttribute('aria-valuenow');
    progressOverlay.track.removeAttribute('aria-valuetext');
  }
}

function defaultEmbeddedAudioTrackIndex(item) {
  const audio = item?.tracks?.audio;
  if (!Array.isArray(audio)) return null;
  const available = audio.filter((track) => Number.isSafeInteger(track?.index));
  if (available.length === 1) return available[0].index;
  return available.find((track) => track.disposition?.includes('default'))?.index ?? null;
}

function rememberTrackDraft() {
  const item = state.items[state.activeIndex];
  if (!isSharedHost() || !item?.mediaId) return;
  state.shared.trackDraft = {
    mediaId: item.mediaId,
    audioValue: elements.audioTrackSelect.value,
    subtitleValue: elements.subtitleTrackSelect.value,
    renditionValue: elements.renditionSelect?.value || 'source'
  };
}

function ensureRenditionSelect() {
  if (elements.renditionSelect) return elements.renditionSelect;
  const label = document.createElement('label');
  label.className = 'track-selection-rendition';
  label.textContent = t('renditionLabel');
  const select = document.createElement('select');
  select.id = 'renditionSelect';
  select.append(new Option(t('renditionSource'), 'source'), new Option(t('renditionQhd'), 'qhd-1440p'));
  select.addEventListener('change', rememberTrackDraft);
  label.append(select);
  elements.trackControls.prepend(label);
  elements.renditionSelect = select;
  return select;
}

function renderTrackControls(roomState) {
  const item = state.items[state.activeIndex];
  const tracks = item?.tracks;
  const hasTracks = isSharedMode() && tracks?.status === 'available' && Array.isArray(tracks.audio) && tracks.audio.length > 0;
  const hasTrackChoice = hasTracks;
  const renditionSelect = ensureRenditionSelect();
  elements.trackControls.hidden = !hasTrackChoice;
  elements.trackControls.classList.remove('is-collapsed');
  elements.trackSelectionSummary.hidden = true;
  if (!hasTrackChoice) {
    renderConversionProgress(null, false);
    setTrackPlaybackStatus();
    return;
  }
  const selection = roomState?.trackSelection || { audioTrackIndex: null, subtitleTrackIndex: null };
  const host = isSharedHost();
  const buildOptions = (select, entries, emptyLabel, selectedValue, disableEmpty = false, optionValue = (track) => String(track.index)) => {
    const emptyOption = emptyLabel ? new Option(emptyLabel, '') : null;
    if (emptyOption) emptyOption.disabled = disableEmpty;
    select.replaceChildren(...(emptyOption ? [emptyOption] : []), ...entries.map((track, index) => {
      const option = new Option(trackLabel(track, index), optionValue(track));
      return option;
    }));
    select.value = selectedValue;
    if (select.value !== selectedValue) select.selectedIndex = 0;
    select.disabled = !host;
  };
  // Keep host edits until Apply. SSE can arrive for progress or another item
  // while the authoritative selection is intentionally still null.
  const draft = selection.audioTrackIndex === null && state.shared.trackDraft?.mediaId === item?.mediaId
    ? state.shared.trackDraft
    : null;
  if (selection.audioTrackIndex !== null) state.shared.trackDraft = null;
  renditionSelect.value = draft?.renditionValue ?? (selection.rendition === 'qhd-1440p' ? 'qhd-1440p' : 'source');
  renditionSelect.disabled = !host;
  buildOptions(elements.audioTrackSelect, tracks.audio, t('audioTrackOriginal'), draft?.audioValue ?? (selection.audioTrackIndex === null ? '' : String(selection.audioTrackIndex)), selection.audioTrackIndex !== null);
  const subtitleOptions = (tracks.subtitles || []).flatMap((track) => ['hdmv_pgs_subtitle', 'dvd_subtitle'].includes(track.codec)
    ? [{ track, mode: 'ocr-text' }]
    : ['dvb_subtitle', 'xsub'].includes(track.codec) ? [] : [{ track, mode: 'text' }]);
  buildOptions(elements.subtitleTrackSelect, subtitleOptions, t('subtitleTrackOff'), draft?.subtitleValue ?? (selection.subtitleTrackIndex === null ? '' : `${selectionSubtitleMode(selection, item)}:${selection.subtitleTrackIndex}`), false,
    (entry) => `${entry.mode}:${entry.track.index}`);
  for (const [index, entry] of subtitleOptions.entries()) elements.subtitleTrackSelect.options[index + 1].textContent = trackLabel(entry.track, index, entry.mode);
  elements.trackSelectionHelp.textContent = t(host ? (isManagedLocalSession() ? 'trackSelectionLocalHelp' : 'trackSelectionHostHelp') : 'trackSelectionGuestHelp');
  elements.applyTrackSelectionButton.hidden = !host;
  elements.applyTrackSelectionButton.disabled = !host;
  elements.applyTrackSelectionButton.textContent = t('applyTrackSelection');
  if (selection.audioTrackIndex === null) {
    renderConversionProgress(null, false);
    setTrackPlaybackStatus(t(host ? 'trackSelectionReadyHost' : 'trackSelectionReadyGuest'));
    return;
  }
  const lifecycle = roomState?.hls;
  const matchesSelection = lifecycle?.mediaId === item?.mediaId
    && lifecycle?.audioTrackIndex === selection.audioTrackIndex
    && lifecycle?.subtitleTrackIndex === selection.subtitleTrackIndex
    && lifecycle?.subtitleSelectionMode === selectionSubtitleMode(selection, item)
    && (lifecycle?.rendition || 'source') === (selection?.rendition === 'qhd-1440p' ? 'qhd-1440p' : 'source')
    && typeof lifecycle?.selectionId === 'string';
  renderConversionProgress(lifecycle, matchesSelection);
  const canCollapse = matchesSelection && ['preparing', 'ready'].includes(lifecycle?.status);
  const collapseKey = canCollapse ? `${item.mediaId}:${lifecycle.selectionId}` : null;
  if (collapseKey && state.shared.trackControlsCollapseKey !== collapseKey) {
    state.shared.trackControlsCollapseKey = collapseKey;
    state.shared.trackControlsExpanded = false;
  }
  const collapsed = canCollapse && !state.shared.trackControlsExpanded;
  elements.trackControls.classList.toggle('is-collapsed', collapsed);
  elements.trackSelectionSummary.hidden = !collapsed;
  elements.trackSelectionSummary.setAttribute('aria-expanded', String(!collapsed));
  elements.trackSelectionSummaryDetail.textContent = `Audio: ${elements.audioTrackSelect.selectedOptions[0]?.textContent || ''} · ${t('subtitleTrackLabel')}: ${elements.subtitleTrackSelect.selectedOptions[0]?.textContent || ''} · ${t('renditionLabel')}: ${renditionSelect.selectedOptions[0]?.textContent || ''}`;
  if (!matchesSelection) return;
  if (lifecycle.status === 'preparing') setTrackPlaybackStatus(t('hlsPreparing'));
  else if (lifecycle.status === 'ready') {
    setTrackPlaybackStatus(t(lifecycle.subtitleStatus === 'pending'
      ? 'hlsReadySubtitlePending'
      : lifecycle.subtitleStatus === 'delayed' ? 'hlsReadySubtitleDelayed' : 'hlsReady'));
  }
  else if (lifecycle.status === 'timeout') {
    const mode = selectionSubtitleMode(selection, item);
    if (mode === 'ocr-text') setTrackPlaybackStatus(t('hlsOcrFailed'), 'fallback');
    else setTrackPlaybackStatus(t('hlsTimeout'), 'fallback', { recovery: true });
  }
  else if (lifecycle.status === 'failed') {
    const mode = selectionSubtitleMode(selection, item);
    setTrackPlaybackStatus(mode === 'ocr-text' ? t('hlsOcrFailed') : t('hlsFailed', { reason: lifecycle.reason || 'failed' }), 'fallback', { recovery: mode !== 'ocr-text' });
  }
}

function ensureSubtitleOverlay() {
  if (elements.subtitleOverlay || !elements.videoFrame) return elements.subtitleOverlay;
  const overlay = document.createElement('div');
  overlay.className = 'generated-subtitle-overlay';
  overlay.hidden = true;
  overlay.setAttribute('aria-live', 'off');
  overlay.setAttribute('aria-hidden', 'true');
  elements.videoFrame.insertBefore(overlay, elements.videoControls);
  elements.subtitleOverlay = overlay;
  return overlay;
}

function clearGeneratedSubtitleOverlay() {
  const overlay = ensureSubtitleOverlay();
  if (!overlay) return;
  overlay.replaceChildren();
  overlay.hidden = true;
}

const GENERATED_SETTING_FREE_CUE_ID = '__reproductor_generated_setting_free__';

function isSettingFreeSubtitleCue(cue) {
  // Browser cue properties cannot reveal every authored WebVTT setting because
  // some authored values equal the DOM defaults. The server marks only
  // setting-free generated cue headers, so all authored cues stay native.
  return typeof cue?.id === 'string' && cue.id.startsWith(GENERATED_SETTING_FREE_CUE_ID);
}

function safeSubtitleDiagnosticField(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9 _.-]{1,80}$/.test(value) ? value : 'unknown';
}

function reportSubtitleTrackDiagnostic(event, client, textTrack, count) {
  // This is deliberately a bounded metadata-only browser diagnostic: never
  // include media URLs, tokens, paths, cue text, or hls.js event payloads.
  console.info('HLS subtitle track diagnostic', {
    event,
    count: Math.min(32, Math.max(0, Number.isSafeInteger(count) ? count : 0)),
    selectedIndex: Number.isSafeInteger(client?.subtitleTrack) ? client.subtitleTrack : -1,
    subtitleDisplay: client?.subtitleDisplay === true,
    id: safeSubtitleDiagnosticField(textTrack?.id),
    label: safeSubtitleDiagnosticField(textTrack?.label),
    kind: safeSubtitleDiagnosticField(textTrack?.kind),
    mode: safeSubtitleDiagnosticField(textTrack?.mode),
    cueCount: Math.min(1024, Array.from(textTrack?.cues || []).length),
    activeCueCount: Math.min(1024, Array.from(textTrack?.activeCues || []).length)
  });
}

function bindGeneratedSubtitleOverlay(subtitleTrackIndex, client = null) {
  state.shared.hls.subtitleOverlayCleanup?.();
  // Generated cue placement is encoded in WebVTT server-side. hls.js must own
  // its selected TextTrack uninterrupted, so never use the custom overlay or
  // write TextTrack.mode for this path.
  clearGeneratedSubtitleOverlay();
  const listeners = [];
  const textTracks = elements.video.textTracks;
  const bind = (target, type, listener) => {
    if (typeof target?.addEventListener !== 'function') return;
    target.addEventListener(type, listener);
    listeners.push(() => target.removeEventListener(type, listener));
  };
  const refresh = () => {
    const enabled = Number.isSafeInteger(subtitleTrackIndex);
    if (client) {
      client.subtitleTrack = enabled ? 0 : -1;
      client.subtitleDisplay = enabled;
      return;
    }
    // Native-HLS fallback has no hls.js display switch. Match the selected
    // rendition semantics directly while leaving authored cue settings intact.
    for (const textTrack of Array.from(textTracks || [])) {
      if (!['subtitles', 'captions'].includes(textTrack.kind)) continue;
      try { textTrack.mode = enabled ? 'showing' : 'disabled'; } catch {}
    }
  };
  bind(textTracks, 'addtrack', (event) => {
    const textTrack = event?.track;
    if (!textTrack || !['subtitles', 'captions'].includes(textTrack.kind)) return;
    refresh();
    reportSubtitleTrackDiagnostic('addtrack', client, textTrack, Array.from(textTracks || []).length);
  });
  bind(elements.video, 'loadedmetadata', refresh);
  refresh();
  state.shared.hls.subtitleOverlayCleanup = () => {
    for (const remove of listeners) remove();
    state.shared.hls.subtitleOverlayCleanup = null;
    clearGeneratedSubtitleOverlay();
  };
  return refresh;
}

function destroyHlsClient() {
  // Invalidate callbacks from a detached client before its destroy event can race a new load.
  state.shared.hls.loadId += 1;
  state.shared.hls.subtitleOverlayCleanup?.();
  if (state.shared.hls.client) state.shared.hls.client.destroy();
  state.shared.hls.client = null;
  state.shared.hls.sourceKey = null;
  state.shared.hls.mediaId = null;
  state.shared.hls.preparationKey = null;
}

function clearVideoTextTracks() {
  for (const textTrack of Array.from(elements.video.textTracks || [])) {
    try { textTrack.mode = 'disabled'; } catch {}
    for (const cue of Array.from(textTrack.cues || [])) {
      try { textTrack.removeCue(cue); } catch {}
    }
  }
}

function clearSharedPlaybackForLibraryClear() {
  // Clearing is terminal, not a source switch: detach before the request waits
  // for server-side FFmpeg cancellation. Leave fullscreen too: without media,
  // mobile clients need their browser dock available without an extra gesture.
  void exitFullscreenMode();
  state.shared.roomApplyId += 1;
  state.shared.applyingRemote = false;
  state.shared.desiredPlaying = false;
  state.shared.playbackIntent = null;
  state.shared.playbackCommandInFlight = false;
  state.shared.driftPlaybackRate = 1;
  state.shared.pendingPlaylistSelection = null;
  state.shared.currentTrackSelection = null;
  state.shared.hls.playbackFailureStage = null;
  state.shared.hls.fallbackKey = null;
  state.shared.hls.selectionKey = null;
  state.shared.hls.suppressNextVideoAbort = false;
  state.shared.hls.cleared = true;
  destroyHlsClient();
  elements.video.onloadedmetadata = null;
  clearVideoTextTracks();
  try { elements.video.pause(); } catch {}
  elements.video.removeAttribute('src');
  elements.video.load();
  renderConversionProgress(null, false);
  setTrackPlaybackStatus();
}

function isCurrentSharedHlsLoad(sourceKey, loadId) {
  return state.shared.hls.sourceKey === sourceKey && state.shared.hls.loadId === loadId;
}

function hlsPlaybackStage(data) {
  const details = typeof data?.details === 'string' ? data.details : '';
  if (data?.frag?.sn === 'initSegment' || /initSegment/i.test(details)) return 'init';
  if (/manifest/i.test(details)) return 'manifest';
  if (data?.type === window.Hls?.ErrorTypes?.MEDIA_ERROR || /buffer|decode/i.test(details)) return 'MSE decode';
  return 'fragment';
}

const SAFE_HLS_ERROR_TYPES = Object.freeze({
  networkError: 'network',
  mediaError: 'media',
  keySystemError: 'key',
  otherError: 'other'
});
const SAFE_HLS_ERROR_DETAILS = Object.freeze({
  bufferAppendingError: 'buffer-appending',
  bufferAppendError: 'buffer-appending',
  bufferAddCodecError: 'codec-incompatible',
  bufferIncompatibleCodecsError: 'codec-incompatible'
});
const SAFE_HLS_SOURCE_BUFFER_NAMES = new Set(['audio', 'video', 'audiovideo']);

function hlsErrorDiagnostic(data) {
  const sourceBufferName = typeof data?.sourceBufferName === 'string' && SAFE_HLS_SOURCE_BUFFER_NAMES.has(data.sourceBufferName)
    ? data.sourceBufferName
    : undefined;
  return {
    type: SAFE_HLS_ERROR_TYPES[data?.type] || 'other',
    detail: SAFE_HLS_ERROR_DETAILS[data?.details] || 'other',
    ...(sourceBufferName ? { sourceBuffer: sourceBufferName } : {})
  };
}

function hlsFailureCategory(stage, diagnostic) {
  if (stage === 'init' && diagnostic.detail === 'buffer-appending') return 'init-append-sequencing';
  if (stage === 'fragment' || diagnostic.detail === 'codec-incompatible') return 'fragment-config-transition';
  return 'other';
}

function reportHlsDiagnostic(stage, diagnostic) {
  // Keep browser diagnostics useful without exposing a request URL, room token,
  // filesystem path, command line, stack, or an untrusted HLS error string.
  console.warn('HLS playback diagnostic', {
    stage,
    ...diagnostic,
    category: hlsFailureCategory(stage, diagnostic)
  });
}

function canUseNativeHls() {
  return Boolean(elements.video.canPlayType('application/vnd.apple.mpegurl') || elements.video.canPlayType('application/x-mpegURL'));
}

function hasPendingOutgoingNavigation(sourceKey) {
  const roomState = state.shared.roomState;
  const pending = roomState?.pendingNavigation;
  // The attached HLS client belongs to the still-authoritative foreground.
  // Its fatal callbacks are obsolete while a prepared target is pending; the
  // server lifecycle remains authoritative for genuine current failures.
  return Boolean(pending?.mediaId && roomState?.mediaId === state.shared.hls.mediaId
    && sourceKey === state.shared.hls.sourceKey);
}

function recoverableHlsFailure(attempts) {
  return Number.isSafeInteger(attempts) && attempts >= 0 && attempts < HLS_RECOVERY_MAX_ATTEMPTS;
}

function retrySharedHls(item, selection, lifecycle, sourceKey, loadId, stage) {
  if (!isSharedMode() || !isCurrentSharedHlsLoad(sourceKey, loadId) || hasPendingOutgoingNavigation(sourceKey)
    || !recoverableHlsFailure(state.shared.hls.recoveryAttempts)) return false;
  state.shared.hls.recoveryAttempts += 1;
  const attempt = state.shared.hls.recoveryAttempts;
  reportHlsDiagnostic(stage, { type: 'recovery', detail: 'retry' });
  if (state.shared.hls.recoveryTimer) window.clearTimeout(state.shared.hls.recoveryTimer);
  state.shared.hls.recoveryTimer = window.setTimeout(() => {
    state.shared.hls.recoveryTimer = null;
    if (!isSharedMode() || state.shared.hls.sourceKey !== sourceKey || hasPendingOutgoingNavigation(sourceKey)) return;
    state.shared.hls.forceReload = true;
    loadSharedHls(item, selection, lifecycle);
  }, HLS_RECOVERY_DELAY_MS * attempt);
  return true;
}

function fallBackToSharedMedia(item, sourceKey, playbackFailureStage = null, loadId = state.shared.hls.loadId) {
  if (!isSharedMode() || !isCurrentSharedHlsLoad(sourceKey, loadId) || hasPendingOutgoingNavigation(sourceKey)) return;
  const fallbackPosition = currentSharedPosition();
  state.shared.hls.playbackFailureStage = playbackFailureStage;
  state.shared.hls.fallbackKey = sourceKey;
  state.shared.hls.suppressNextVideoAbort = true;
  destroyHlsClient();
  elements.video.onloadedmetadata = null;
  elements.video.src = sharedMediaUrl(item.mediaId);
  const isCurrentFallback = () => isSharedMode()
    && state.shared.hls.fallbackKey === sourceKey;
  elements.video.addEventListener('loadedmetadata', () => {
    if (!isCurrentFallback()) return;
    const duration = Number.isFinite(elements.video.duration) ? elements.video.duration : 0;
    elements.video.currentTime = duration > 0
      ? clamp(fallbackPosition, 0, duration)
      : fallbackPosition;
    updateVideoControls();
    if (state.shared.desiredPlaying) void playSharedRemoteMedia(isCurrentFallback);
    else {
      setRemoteAudioPrompt(false);
      elements.video.pause();
    }
  }, { once: true });
  elements.video.load();
  if (playbackFailureStage) {
    const message = t('hlsPlaybackFailed', { stage: playbackFailureStage });
    showError(message);
    setTrackPlaybackStatus(message, 'fallback');
  } else setTrackPlaybackStatus(t('hlsUnavailable'), 'fallback');
}

function scheduleSharedHlsFallback(item, sourceKey, loadId) {
  // Browser manifest/metadata readiness is distinct from server readiness.
  // This has no clock: authoritative SSE decides when CMAF may be loaded.
  return () => {
    if (!isCurrentSharedHlsLoad(sourceKey, loadId)) return;
    clearError();
    setTrackPlaybackStatus(t('hlsReady'));
    const beginPlayback = () => {
      if (isSharedMode() && isCurrentSharedHlsLoad(sourceKey, loadId) && state.shared.desiredPlaying) {
        void playSharedRemoteMedia(() => isCurrentSharedHlsLoad(sourceKey, loadId));
      }
    };
    if (elements.video.readyState >= HTMLMediaElement.HAVE_METADATA) beginPlayback();
    else elements.video.addEventListener('loadedmetadata', beginPlayback, { once: true });
  };
}

function hlsLifecycleMatches(item, selection, lifecycle) {
  return lifecycle?.mediaId === item?.mediaId
    && lifecycle?.audioTrackIndex === selection?.audioTrackIndex
    && lifecycle?.subtitleTrackIndex === selection?.subtitleTrackIndex
    && lifecycle?.subtitleSelectionMode === selectionSubtitleMode(selection, item)
    && (lifecycle?.rendition || 'source') === (selection?.rendition === 'qhd-1440p' ? 'qhd-1440p' : 'source')
    && typeof lifecycle?.selectionId === 'string';
}

function hlsGenerationKey(item, selection, lifecycle) {
  return `hls:${trackSelectionKey(item?.mediaId, selection)}:${lifecycle?.selectionId || ''}`;
}

function hlsSourceMatches(item, selection, lifecycle) {
  return state.shared.hls.sourceKey === hlsGenerationKey(item, selection, lifecycle);
}

function parseAggregateWebVttCues(vtt) {
  if (typeof vtt !== 'string' || !vtt.startsWith('WEBVTT')) return [];
  const timestamp = (value) => {
    const match = /^(?:(\d{2,}):)?(\d{2}):(\d{2}\.\d{3})$/.exec(value.trim());
    if (!match) return null;
    return (Number(match[1] || 0) * 3600) + (Number(match[2]) * 60) + Number(match[3]);
  };
  const cues = [];
  for (const block of vtt.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/);
    const timingIndex = lines.findIndex((line, index) => index < 2 && line.includes('-->'));
    if (timingIndex < 0) continue;
    const [start, endWithSettings] = lines[timingIndex].split('-->');
    const startTime = timestamp(start || '');
    const endTime = timestamp((endWithSettings || '').trim().split(/\s+/, 1)[0]);
    const text = lines.slice(timingIndex + 1).join('\n');
    if (Number.isFinite(startTime) && Number.isFinite(endTime) && endTime > startTime && text) cues.push({ startTime, endTime, text });
  }
  return cues;
}

function appendWebVttCueText(container, text) {
  // WebVTT permits a small markup vocabulary. Build the supported emphasis
  // node directly; every other token remains text rather than executable DOM.
  const parents = [container];
  for (const token of String(text).split(/(<\/?i>)/gi)) {
    const parent = parents[parents.length - 1];
    if (/^<i>$/i.test(token)) {
      const italic = document.createElement('i');
      parent.append(italic);
      parents.push(italic);
    } else if (/^<\/i>$/i.test(token) && parents.length > 1) {
      parents.pop();
    } else {
      parent.append(document.createTextNode(token));
    }
  }
}

function bindAggregateSubtitleOverlay(url, subtitleTrackIndex, client = null) {
  state.shared.hls.subtitleOverlayCleanup?.();
  clearGeneratedSubtitleOverlay();
  if (client) {
    // The aggregate document is the sole presentation path. Keep hls.js from
    // rendering its incomplete fragment TextTrack beside the overlay.
    client.subtitleTrack = -1;
    client.subtitleDisplay = false;
  }
  if (!Number.isSafeInteger(subtitleTrackIndex)) return;
  let disposed = false;
  let cues = [];
  const listeners = [];
  const textTracks = elements.video.textTracks;
  const disableNativeTextTrack = (textTrack) => {
    if (!textTrack || !['subtitles', 'captions'].includes(textTrack.kind)) return;
    try { textTrack.mode = 'disabled'; } catch {}
  };
  for (const textTrack of Array.from(textTracks || [])) disableNativeTextTrack(textTrack);
  const bind = (target, type, listener) => {
    if (typeof target?.addEventListener !== 'function') return;
    target.addEventListener(type, listener);
    listeners.push(() => target.removeEventListener(type, listener));
  };
  bind(textTracks, 'addtrack', (event) => disableNativeTextTrack(event?.track));
  const bindVideo = (type, listener) => {
    elements.video.addEventListener(type, listener);
    listeners.push(() => elements.video.removeEventListener(type, listener));
  };
  const render = () => {
    const overlay = ensureSubtitleOverlay();
    if (!overlay || disposed) return;
    const now = elements.video.currentTime;
    const active = Number.isFinite(now) ? cues.filter((cue) => cue.startTime <= now && now < cue.endTime) : [];
    overlay.replaceChildren(...active.map((cue) => {
      const line = document.createElement('span');
      appendWebVttCueText(line, cue.text);
      return line;
    }));
    overlay.hidden = active.length === 0;
  };
  bindVideo('timeupdate', render);
  bindVideo('seeking', render);
  bindVideo('seeked', render);
  bindVideo('loadedmetadata', render);
  state.shared.hls.subtitleOverlayCleanup = () => {
    disposed = true;
    for (const remove of listeners) remove();
    state.shared.hls.subtitleOverlayCleanup = null;
    clearGeneratedSubtitleOverlay();
  };
  // This complete, protected representation is independent from hls.js
  // progressive WebVTT fragment events, which can stop after the first batch.
  void window.fetch(url).then((response) => response.ok ? response.text() : Promise.reject(new Error('Subtitle aggregate unavailable')))
    .then((body) => {
      if (disposed) return;
      cues = parseAggregateWebVttCues(body);
      render();
    })
    .catch(() => { if (!disposed) clearGeneratedSubtitleOverlay(); });
}

function activateSelectedHlsSubtitle(client, subtitleTrackIndex, refreshTextTracks = () => {}) {
  const apply = () => {
    if (!client) return;
    const enabled = Number.isSafeInteger(subtitleTrackIndex);
    // The server delivers exactly one selected subtitle rendition. Keep it
    // native so hls.js owns its WebVTT lifecycle and the browser renders cues.
    client.subtitleTrack = enabled ? 0 : -1;
    client.subtitleDisplay = enabled;
    refreshTextTracks();
  };
  apply();
  return apply;
}

function loadSharedHls(item, selection, lifecycle) {
  const forceReload = state.shared.hls.forceReload;
  state.shared.hls.forceReload = false;
  state.shared.hls.cleared = false;
  // A generation identity prevents a same-track replacement from retaining a
  // detached old MSE client merely because its stream indexes match.
  const sourceKey = hlsGenerationKey(item, selection, lifecycle);
  // Lifecycle state is replayed over SSE. Never replace a client while its CMAF
  // init is appending merely because the identical ready state arrives again.
  if (!forceReload && state.shared.hls.sourceKey === sourceKey && state.shared.hls.client) return;
  if (state.shared.hls.fallbackKey === sourceKey) {
    destroyHlsClient();
    elements.video.src = sharedMediaUrl(item.mediaId);
    elements.video.load();
    setTrackPlaybackStatus(t('hlsUnavailable'));
    return;
  }
  destroyHlsClient();
  const loadId = state.shared.hls.loadId += 1;
  state.shared.hls.fallbackKey = null;
  state.shared.hls.playbackFailureStage = null;
  state.shared.hls.suppressNextVideoAbort = false;
  if (!forceReload) state.shared.hls.recoveryAttempts = 0;
  state.shared.hls.sourceKey = sourceKey;
  state.shared.hls.mediaId = item.mediaId;
  clearError();
  setTrackPlaybackStatus(t('hlsLoading'));
  const source = sharedHlsUrl(item.mediaId);
  const unavailable = (stage = 'fragment') => {
    if (retrySharedHls(item, selection, lifecycle, sourceKey, loadId, stage)) return;
    const mode = selectionSubtitleMode(selection, item);
    if (mode === 'ocr-text') {
      setTrackPlaybackStatus(t('hlsOcrFailed'), 'fallback');
      return;
    }
    fallBackToSharedMedia(item, sourceKey, stage, loadId);
  };
  const markReady = scheduleSharedHlsFallback(item, sourceKey, loadId);
  if (window.Hls?.isSupported?.()) {
    // Chromium accepts this CMAF init directly, but hls.js worker demuxing can fail its
    // init append sequencing for the same artifact. Keep this selected muxed flow on
    // the main thread so MediaSource receives the proven append sequence.
    const client = new window.Hls({ enableWorker: false, renderTextTracksNatively: true, subtitleDisplay: false, manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 2 });
    state.shared.hls.client = client;
    const subtitleMode = selectionSubtitleMode(selection, item);
    if (['text', 'ocr-text'].includes(subtitleMode)) bindAggregateSubtitleOverlay(sharedHlsSubtitleUrl(item.mediaId), selection.subtitleTrackIndex, client);
    const configureSubtitles = () => {
      client.subtitleTrack = -1;
      client.subtitleDisplay = false;
    };
    client.on(window.Hls.Events.MANIFEST_PARSED, () => {
      configureSubtitles();
      markReady();
    });
    client.on(window.Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
      configureSubtitles();
      reportSubtitleTrackDiagnostic('rendition-update', client, null, Array.from(elements.video.textTracks || []).length);
    });
    client.on(window.Hls.Events.ERROR, (_, data) => {
      if (!isCurrentSharedHlsLoad(sourceKey, loadId) || !data.fatal || hasPendingOutgoingNavigation(sourceKey)) return;
      const stage = hlsPlaybackStage(data);
      reportHlsDiagnostic(stage, hlsErrorDiagnostic(data));
      unavailable(stage);
    });
    client.loadSource(source);
    client.attachMedia(elements.video);
    return;
  }
  if (canUseNativeHls()) {
    elements.video.addEventListener('loadedmetadata', markReady, { once: true });
    elements.video.addEventListener('error', () => unavailable('fragment'), { once: true });
    elements.video.src = source;
    elements.video.load();
    if (['text', 'ocr-text'].includes(selectionSubtitleMode(selection, item))) bindAggregateSubtitleOverlay(sharedHlsSubtitleUrl(item.mediaId), selection.subtitleTrackIndex);
    return;
  }
  unavailable();
}

function loadSharedMedia(item, selection, lifecycle) {
  state.shared.hls.cleared = false;
  state.shared.hls.selectionKey = `hls:${trackSelectionKey(item.mediaId, selection)}`;
  state.shared.currentTrackSelection = selection;
  const canDeliverHls = Boolean(selectedSharedTracks(item, selection));
  if (canDeliverHls) {
    if (hlsLifecycleMatches(item, selection, lifecycle) && lifecycle?.status === 'ready') {
      loadSharedHls(item, selection, lifecycle);
      return;
    }
    destroyHlsClient();
    state.shared.hls.suppressNextVideoAbort = true;
    elements.video.removeAttribute('src');
    elements.video.load();
    if (!hlsLifecycleMatches(item, selection, lifecycle) || lifecycle?.status === 'idle' || lifecycle?.status === 'preparing') {
      clearError();
      setTrackPlaybackStatus(t(lifecycle?.status === 'preparing' ? 'hlsPreparing' : 'hlsLoading'));
      // Server room state exclusively admits foreground conversion; clients
      // only observe lifecycle and attach after this exact generation is ready.
    }
    return;
  }
  const hasTrackChoice = item?.tracks?.status === 'available'
    && ((item.tracks.audio?.length || 0) > 1 || (item.tracks.subtitles?.length || 0) > 0);
  destroyHlsClient();
  state.shared.hls.fallbackKey = null;
  state.shared.hls.suppressNextVideoAbort = false;
  if (hasTrackChoice && selection?.audioTrackIndex === null) {
    state.shared.hls.suppressNextVideoAbort = true;
    elements.video.removeAttribute('src');
    elements.video.load();
    clearError();
    setTrackPlaybackStatus(t(isSharedHost() ? 'trackSelectionReadyHost' : 'trackSelectionReadyGuest'));
    updateVideoControls();
    return;
  }
  elements.video.src = sharedMediaUrl(item.mediaId);
  elements.video.load();
  setTrackPlaybackStatus();
}

async function refreshSharedLibrary() {
  if (state.shared.libraryRefreshPromise) return state.shared.libraryRefreshPromise;
  const refresh = sharedRequest('/api/library').then(({ media }) => {
    if (isSharedMode()) setSharedItems(media);
    return media;
  });
  state.shared.libraryRefreshPromise = refresh;
  try {
    return await refresh;
  } finally {
    if (state.shared.libraryRefreshPromise === refresh) state.shared.libraryRefreshPromise = null;
  }
}

function scheduleSharedRoomRecovery() {
  if (!isSharedMode() || state.shared.roomRecoveryTimer) return;
  state.shared.roomRecoveryTimer = window.setTimeout(() => {
    state.shared.roomRecoveryTimer = null;
    void recoverSharedRoomState();
  }, 1000);
}

function noteSharedSseActivity() {
  state.shared.lastSseActivityAt = Date.now();
  if (state.shared.sseLivenessTimer) window.clearTimeout(state.shared.sseLivenessTimer);
  state.shared.sseLivenessTimer = window.setTimeout(() => {
    state.shared.sseLivenessTimer = null;
    if (!isSharedMode() || Date.now() - state.shared.lastSseActivityAt < SSE_LIVENESS_TIMEOUT_MS) return;
    // EventSource can remain nominally open across a transport change. Refresh
    // the authoritative snapshot and replace that stale subscription.
    void recoverSharedRoomState({ allowCurrentSequence: true });
    openSharedEvents();
  }, SSE_LIVENESS_TIMEOUT_MS);
}

function openSharedEvents() {
  if (!isSharedMode()) return;
  if (state.shared.eventSource) state.shared.eventSource.close();
  const eventSource = new EventSource(roomUrl('/api/events'));
  const receive = (callback) => (event) => {
    noteSharedSseActivity();
    try { callback(JSON.parse(event.data)); } catch (error) { console.warn('Invalid shared room event', error); }
  };
  eventSource.addEventListener('snapshot', receive((snapshot) => {
    if (Array.isArray(snapshot.media) && isSharedMode()) setSharedItems(snapshot.media);
    void applyRoomState(snapshot.state, { allowCurrentSequence: true });
  }));
  eventSource.addEventListener('library', receive(({ media }) => {
    if (Array.isArray(media) && isSharedMode()) setSharedItems(media);
  }));
  eventSource.addEventListener('state', receive((roomState) => { void applyRoomState(roomState); }));
  eventSource.addEventListener('heartbeat', receive(() => {}));
  eventSource.onerror = () => updateStatus(t('sharedRequestFailed'));
  state.shared.eventSource = eventSource;
  noteSharedSseActivity();
}

function checkSharedPlaybackWatchdog() {
  const video = elements.video;
  const sourceKey = state.shared.hls.sourceKey;
  if (!isSharedMode() || !state.shared.desiredPlaying || sharedStartIsScheduled() || !sourceKey || !state.shared.hls.client
    || video.seeking || video.ended || !Number.isFinite(video.currentTime)) {
    state.shared.playbackWatchdogPosition = null;
    state.shared.playbackWatchdogAt = Date.now();
    return;
  }
  const now = Date.now();
  if (state.shared.playbackWatchdogPosition === null || Math.abs(video.currentTime - state.shared.playbackWatchdogPosition) > 0.05) {
    state.shared.playbackWatchdogPosition = video.currentTime;
    state.shared.playbackWatchdogAt = now;
    return;
  }
  if (now - state.shared.playbackWatchdogAt < SHARED_PLAYBACK_STALL_MS) return;
  state.shared.playbackWatchdogAt = now;
  const item = state.items[state.activeIndex];
  sharedPlaybackDiagnostic('buffer', state.shared.roomState?.sequence, 'stalled');
  const roomState = state.shared.roomState;
  if (item && roomState && hlsLifecycleMatches(item, roomState.trackSelection, roomState.hls)
    && !retrySharedHls(item, roomState.trackSelection, roomState.hls, sourceKey, state.shared.hls.loadId, 'fragment')) {
    fallBackToSharedMedia(item, sourceKey, 'fragment');
  }
}

function startSharedPlaybackWatchdog() {
  if (state.shared.playbackWatchdogTimer) return;
  state.shared.playbackWatchdogAt = Date.now();
  state.shared.playbackWatchdogTimer = window.setInterval(checkSharedPlaybackWatchdog, 1000);
}

function foregroundRoomStateChanged(previousRoomState, roomState) {
  if (!previousRoomState) return true;
  return previousRoomState.mediaId !== roomState.mediaId
    || previousRoomState.position !== roomState.position
    || previousRoomState.playing !== roomState.playing
    || previousRoomState.startAt !== roomState.startAt
    || JSON.stringify(previousRoomState.trackSelection || {}) !== JSON.stringify(roomState.trackSelection || {})
    || JSON.stringify(previousRoomState.hls || {}) !== JSON.stringify(roomState.hls || {});
}

function foregroundSourceIdentity(roomState) {
  const selection = roomState?.trackSelection || {};
  const lifecycle = roomState?.hls || {};
  return [
    roomState?.mediaId || '',
    selection.audioTrackIndex ?? '',
    selection.subtitleTrackIndex ?? '',
    selection.rendition === 'qhd-1440p' ? 'qhd-1440p' : 'source',
    lifecycle.mediaId || '',
    lifecycle.selectionId || ''
  ].join(':');
}

async function applyRoomState(roomState, { allowCurrentSequence = false } = {}) {
  if (!isSharedMode() || !roomState || !Number.isFinite(roomState.sequence)
    || roomState.sequence < state.shared.lastSequence
    || (!allowCurrentSequence && roomState.sequence === state.shared.lastSequence)
    || (state.shared.clearPending && roomState.mediaId !== null)) return;
  let index = state.items.findIndex((item) => item.mediaId === roomState.mediaId);
  if (roomState.mediaId && index < 0) {
    try {
      await refreshSharedLibrary();
    } catch (error) {
      if (state.shared.clearPending) return;
      showError(error.message || t('sharedRequestFailed'));
      if (/token|required|401/i.test(error.message || '')) leaveSharedMode(t('sharedRequestFailed'));
      else scheduleSharedRoomRecovery();
      return;
    }
    if (!isSharedMode() || roomState.sequence < state.shared.lastSequence) return;
    index = state.items.findIndex((item) => item.mediaId === roomState.mediaId);
    if (index < 0) {
      scheduleSharedRoomRecovery();
      return;
    }
  }
  const previousRoomState = state.shared.roomState;
  const activeMediaId = state.items[state.activeIndex]?.mediaId || null;
  if (state.shared.pendingPlaylistSelection && (roomState.mediaId === state.shared.pendingPlaylistSelection
    || (roomState.mediaId && roomState.mediaId !== activeMediaId))) {
    clearPendingPlaylistSelection(state.shared.pendingPlaylistSelection);
  }
  const oneAheadChanged = JSON.stringify(previousRoomState?.oneAhead || null) !== JSON.stringify(roomState.oneAhead || null);
  const foregroundStateChanged = foregroundRoomStateChanged(previousRoomState, roomState);
  const foregroundIdentity = foregroundSourceIdentity(roomState);
  state.shared.lastSequence = roomState.sequence;
  state.shared.roomState = roomState;
  void reconcileWakeLock();
  const hasPlaybackIntent = state.shared.playbackIntent !== null;
  const playing = hasPlaybackIntent ? state.shared.playbackIntent : Boolean(roomState.playing);
  state.shared.desiredPlaying = playing;
  const applyId = state.shared.roomApplyId + 1;
  state.shared.roomApplyId = applyId;
  state.shared.applyingRemote = true;
  const isCurrentApplication = () => isSharedMode()
    && state.shared.roomApplyId === applyId
    && state.shared.lastSequence === roomState.sequence;
  try {
    if (!isCurrentApplication()) return;
    // Speculative lifecycle SSE updates are playlist-only. In particular, do
    // not reattach the foreground source or resync its older room position
    // while the media element is advancing locally.
    if (!foregroundStateChanged) {
      renderTrackControls(roomState);
      if (oneAheadChanged) renderPlaylist();
      return;
    }
    const selectionKey = index >= 0 ? `hls:${trackSelectionKey(state.items[index].mediaId, roomState.trackSelection)}` : null;
    const persistenceSourceGeneration = index >= 0
      ? hlsGenerationKey(state.items[index], roomState.trackSelection, roomState.hls)
      : null;
    const isCurrentForegroundSource = () => isSharedMode()
      && state.activeIndex === index
      && foregroundSourceIdentity(state.shared.roomState) === foregroundIdentity
      && state.persistence.sourceGeneration === persistenceSourceGeneration;
    let sourceChanged = false;
    if (index >= 0 && (state.activeIndex !== index || state.shared.hls.selectionKey !== selectionKey
      || state.persistence.sourceGeneration !== persistenceSourceGeneration)) {
      sourceChanged = true;
      cancelScheduledSharedStart();
      revokeCurrentObjectUrl();
      state.activeIndex = index;
      const item = state.items[index];
      rememberSharedItemSelection(item);
      const persistenceSourceGeneration = hlsGenerationKey(item, roomState.trackSelection, roomState.hls);
      const persistenceGeneration = beginProgressPersistence(item, persistenceSourceGeneration);
      loadSharedMedia(item, roomState.trackSelection, roomState.hls);
      // Preparing has no attached media; matching metadata later arms this
      // generation before any pause/timeupdate can write its progress.
      state.shared.persistenceGeneration = persistenceGeneration;
      elements.nowPlaying.textContent = item.relativePath;
      renderPlaylist();
    }
    if (index >= 0) {
      const item = state.items[index];
      const selectionKey = `hls:${trackSelectionKey(item.mediaId, roomState.trackSelection)}`;
      if (!sourceChanged && state.shared.hls.selectionKey === selectionKey
        && selectedSharedTracks(item, roomState.trackSelection)
        && hlsLifecycleMatches(item, roomState.trackSelection, roomState.hls)
        && roomState.hls.status === 'ready'
        && !hlsSourceMatches(item, roomState.trackSelection, roomState.hls)
        && state.shared.hls.fallbackKey !== hlsGenerationKey(item, roomState.trackSelection, roomState.hls)) {
        loadSharedHls(item, roomState.trackSelection, roomState.hls);
      }
      const position = roomPlaybackPosition(roomState, state.shared.clockOffsetMs || 0);
      state.shared.currentTrackSelection = roomState.trackSelection;
      const persistenceGeneration = state.shared.persistenceGeneration;
      const persistenceSourceGeneration = hlsGenerationKey(item, roomState.trackSelection, roomState.hls);
      const syncPosition = () => {
        if (!isCurrentForegroundSource() || !armProgressPersistence(item, persistenceGeneration, persistenceSourceGeneration)
          || (hasPlaybackIntent && !isSharedProgressRestorePending(item))) return;
        try {
          // HLS can emit low progressive timeupdates before metadata exposes the
          // full/cached VOD timeline. Keep the content-bound saved position until
          // this matching source has received its metadata restoration attempt.
          const restorePosition = sharedProgressRestorePosition(item, position);
          if (Number.isFinite(elements.video.duration) && elements.video.duration > 0) {
            elements.video.currentTime = clamp(restorePosition, 0, elements.video.duration);
          } else {
            elements.video.currentTime = restorePosition;
          }
          completeSharedProgressRestore(item);
          updateVideoControls();
        } catch {
          if (isCurrentForegroundSource()) showError(t('defaultPlaybackError'));
        }
      };
      const preserveLocalPosition = shouldPreserveLocalPlaybackPosition(roomState, previousRoomState, sourceChanged);
      const scheduledSeek = !preserveLocalPosition
        && prepareScheduledSharedSeek(roomState, previousRoomState, sourceChanged, syncPosition);
      if (preserveLocalPosition) {
        // Same-source play/pause controls only playback; each viewer retains its local frame.
      } else if (scheduledSeek) {
        // The helper paused and applied this explicit seek once; its timer owns resumption.
      } else if (!sourceChanged && elements.video.readyState >= HTMLMediaElement.HAVE_METADATA) syncPosition();
      else if (state.shared.hls.fallbackKey !== hlsGenerationKey(item, roomState.trackSelection, roomState.hls)) elements.video.onloadedmetadata = syncPosition;
      if (playing) {
        scheduleSharedRemoteStart(roomState, isCurrentApplication);
      } else if (isCurrentApplication()) {
        cancelScheduledSharedStart();
        setSharedDriftPlaybackRate(1);
        setRemoteAudioPrompt(false);
        try {
          elements.video.pause();
        } catch (error) {
          if (!isAbortError(error) && isCurrentApplication()) showError(t('defaultPlaybackError'));
        }
      }
    } else if (!roomState.mediaId) {
      clearSharedPlaybackForLibraryClear();
      state.activeIndex = -1;
      elements.nowPlaying.textContent = t('nothingPlaying');
      renderPlaylist();
    }
    renderTrackControls(roomState);
    if (oneAheadChanged) renderPlaylist();
  } catch {
    if (!state.shared.clearPending && isCurrentApplication()) showError(t('defaultPlaybackError'));
  } finally {
    if (state.shared.roomApplyId === applyId) state.shared.applyingRemote = false;
  }
}

async function recoverSharedRoomState({ allowCurrentSequence = false } = {}) {
  try {
    const { state: roomState } = await sharedRequest('/api/room');
    await applyRoomState(roomState, { allowCurrentSequence });
  } catch (error) {
    if (/token|required|401/i.test(error.message || '')) leaveSharedMode(t('sharedRequestFailed'));
    else scheduleSharedRoomRecovery();
  }
}

async function sendRoomCommand(command) {
  if (!isSharedMode()) return null;
  // A later command response must not reapply an older navigation transaction.
  // SSE remains authoritative when it wins the race with this response.
  const commandId = state.shared.roomCommandId + 1;
  state.shared.roomCommandId = commandId;
  if (['select', 'previous', 'next', 'selectTracks'].includes(command.type) && command.position === undefined) {
    const item = state.items[state.activeIndex];
    // Before conversion/HLS metadata, currentTime is the element default zero.
    // Carry the pending content-bound checkpoint instead of overwriting it.
    command = { ...command, position: sharedProgressRestorePosition(item, currentSharedPosition()) };
  }
  if (command.type === 'select') {
    const destination = state.items.find((item) => item.mediaId === command.mediaId);
    const resume = await hydrateSharedNavigationResume(destination);
    // Hydration is asynchronous. A newer click wins while IndexedDB is being
    // read, so an older command must never reach the authoritative server.
    if (commandId !== state.shared.roomCommandId) return null;
    if (resume) {
      // Send the destination checkpoint on the authoritative navigation path
      // and retain it locally until this source's metadata seek completes.
      command = { ...command, resume };
      armSharedProgressRestore(resume.contentId, resume.position);
    }
  }
  // An intentional seek supersedes a pending restart resume; later saves then
  // reflect the user's chosen position rather than the old checkpoint.
  if (command.type === 'seek') completeSharedProgressRestore(state.items[state.activeIndex]);
  try {
    const result = await sharedRequest('/api/room/commands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command)
    });
    if (command.type === 'select' && commandId === state.shared.roomCommandId) clearPendingPlaylistSelection(command.mediaId);
    if (commandId === state.shared.roomCommandId) void applyRoomState(result.state);
    return result.state;
  } catch (error) {
    if (command.type === 'select' && commandId === state.shared.roomCommandId) clearPendingPlaylistSelection(command.mediaId);
    showError(error.message || t('sharedRequestFailed'));
    if (/token|required|401/i.test(error.message || '')) leaveSharedMode(t('sharedRequestFailed'));
    else void recoverSharedRoomState();
    return null;
  }
}

function uploadSharedFile(file, completed, total) {
  return new Promise((resolve, reject) => {
    updateUploadProgress('Preparing', { completed, total, name: file.name, totalBytes: file.size });
    const request = new XMLHttpRequest();
    request.open('POST', roomUrl('/api/upload'));
    request.setRequestHeader('X-Room-Token', state.shared.token);
    request.setRequestHeader('Content-Type', 'application/octet-stream');
    request.setRequestHeader('X-Media-Filename', file.name);
    request.upload.onprogress = (event) => {
      const totalBytes = event.lengthComputable ? event.total : file.size;
      const transferred = Math.min(event.loaded, totalBytes);
      updateUploadProgress('Uploading', {
        completed,
        total,
        name: file.name,
        transferred,
        totalBytes,
        percent: totalBytes ? Math.round(transferred / totalBytes * 100) : 0
      });
    };
    // `onload` handles every HTTP status. `onerror` means the browser received
    // no HTTP response at all (for example a dropped localhost connection).
    request.onerror = () => reject(new Error('Upload connection failed'));
    request.onabort = () => reject(new Error('Upload cancelled'));
    request.onload = () => {
      if (request.status < 200 || request.status >= 300) {
        let body = {};
        try { body = JSON.parse(request.responseText); } catch {}
        reject(new Error(body.error || `Upload failed (${request.status})`));
        return;
      }
      try {
        resolve(JSON.parse(request.responseText).media);
      } catch { reject(new Error('Invalid upload response')); }
    };
    request.send(file);
  });
}

async function handleSharedFiles(fileList) {
  if (isSharedLibraryRestricted()) {
    showHostLibraryOnlyToast();
    elements.folderInput.value = '';
    elements.fileInput.value = '';
    return;
  }
  clearError();
  const allFiles = Array.from(fileList || []);
  const files = allFiles.filter(isVideoFile).sort((a, b) => collator.compare(getRelativePath(a), getRelativePath(b)));
  if (!files.length) {
    updateStatus(allFiles.length ? t('statusNoSupported') : t('statusNoVideos'));
    return;
  }
  state.shared.libraryMutationPending = true;
  void reconcileWakeLock();
  beginUploadProgress(files);
  updateControls();
  try {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      try {
        const uploadedMedia = await uploadSharedFile(file, index + 1, files.length);
        // Progress is keyed by the server-calculated SHA-256, never filename or
        // a transient room ID. Supplying it through append lets a restarted
        // room restore only identical bytes; HLS still applies it on metadata.
        const savedProgress = await readProgress(uploadedMedia.contentId).catch(() => null);
        const savedResume = Number.isFinite(savedProgress?.currentTime) && savedProgress.currentTime > 0
          ? { contentId: uploadedMedia.contentId, position: savedProgress.currentTime }
          : undefined;
        const localResume = isManagedLocalSession() && state.shared.localUploadResume?.file === file
          ? state.shared.localUploadResume.position
          : 0;
        const resume = localResume > 0 ? { contentId: uploadedMedia.contentId, position: localResume } : savedResume;
        const { media, state: roomState } = await sharedRequest('/api/library/append', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mediaIds: [uploadedMedia.id], ...(resume ? { resume } : {}) })
        });
        state.uploadProgress.completedBytes += file.size;
        updateUploadProgress('Ready', { completed: index + 1, total: files.length, name: file.name, totalBytes: file.size, transferred: file.size });
        setSharedItems(media);
        const sharedItem = state.items.find((item) => item.contentId === uploadedMedia.contentId);
        if (sharedItem && savedProgress) {
          sharedItem.progress = savedProgress;
          // Ignore startup timeupdates until matching HLS/raw metadata has applied
          // this content-bound resume position.
          armSharedProgressRestore(uploadedMedia.contentId, savedProgress.currentTime);
        }
        if (sharedItem && localResume > 0) {
          sharedItem.progress = { currentTime: localResume, updatedAt: new Date().toISOString() };
          armSharedProgressRestore(uploadedMedia.contentId, localResume);
          state.shared.localUploadResume = null;
        }
        await applyRoomState(roomState, { allowCurrentSequence: true });
        updateStatus(t('statusLoaded', { count: media.length, rejected: allFiles.length - files.length }));
      } catch (error) {
        updateUploadProgress('Error', { completed: index + 1, total: files.length, name: file.name, message: error.message || '' });
        showError(t('sharedUploadFailed', { name: file.name, message: error.message || '' }));
        if (/token|required|401/i.test(error.message || '')) leaveSharedMode(t('sharedRequestFailed'));
        return;
      }
    }
    finishUploadProgress();
  } catch (error) {
    showError(error.message || t('sharedRequestFailed'));
    if (/token|required|401/i.test(error.message || '')) leaveSharedMode(t('sharedRequestFailed'));
    else void recoverSharedRoomState();
  } finally {
    state.shared.libraryMutationPending = false;
    void reconcileWakeLock();
    updateControls();
  }
}

async function initialiseSharedRoom() {
  if (!/^[A-Za-z0-9_-]+$/.test(state.shared.token)) {
    updateStatus(t('statusLocalOnly'));
    return;
  }
  try {
    const { role, roomUrl: canonicalRoomUrl, session } = await sharedRequest('/api/session');
    if ((role !== 'host' && role !== 'guest') || typeof canonicalRoomUrl !== 'string' || !/^http:\/\//.test(canonicalRoomUrl)
      || !session || typeof session !== 'object' || typeof session.shareable !== 'boolean') {
      throw new Error('Invalid shared room metadata');
    }
    state.shared.role = role;
    state.shared.roomUrl = canonicalRoomUrl;
    state.shared.session = session;
    state.shared.initializing = false;
    state.shared.active = true;
    renderLocalEmbeddedTracksAction();
    const [{ media }, { state: roomState }] = await Promise.all([
      sharedRequest('/api/library'),
      sharedRequest('/api/room')
    ]);
    setSharedItems(media);
    await applyRoomState(roomState);
    openSharedEvents();
    startSharedPlaybackWatchdog();
    updateRoomShare();
    updateStatus(t('statusSharedConnected'));
  } catch (error) {
    leaveSharedMode(t('sharedRequestFailed'));
  }
}

function ensureLocalEmbeddedTracksAction() {
  if (elements.localEmbeddedTracksAction || !elements.trackControls) return elements.localEmbeddedTracksAction;
  const section = document.createElement('section');
  section.className = 'track-controls';
  section.hidden = true;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'track-selection-apply';
  const help = document.createElement('p');
  help.className = 'track-playback-status';
  help.hidden = false;
  section.append(button, help);
  elements.trackControls.before(section);
  elements.localEmbeddedTracksAction = { section, button, help };
  button.addEventListener('click', () => { void activateLocalEmbeddedTracks(); });
  return elements.localEmbeddedTracksAction;
}

function renderLocalEmbeddedTracksAction() {
  const action = ensureLocalEmbeddedTracksAction();
  if (!action) return;
  const visible = !isSharedMode() && state.items.some((item) => item.file instanceof File);
  action.section.hidden = !visible;
  if (!visible) return;
  action.button.textContent = t('localEmbeddedTracksAction');
  action.help.textContent = t('localEmbeddedTracksHelp');
}

async function activateLocalEmbeddedTracks() {
  if (isSharedMode()) return;
  const localFiles = state.items.map((item) => item.file).filter((file) => file instanceof File);
  if (!localFiles.length) return;
  const activeItem = state.items[state.activeIndex];
  const activePosition = Number.isFinite(elements.video.currentTime) ? elements.video.currentTime : 0;
  try {
    const response = await fetch('/api/local-session', { method: 'POST' });
    const activation = await response.json().catch(() => null);
    if (!response.ok || !activation || !/^[A-Za-z0-9_-]+$/.test(activation.token)
      || activation.session?.mode !== 'managed-local' || activation.session?.shareable !== false) throw new Error(t('sharedRequestFailed'));
    state.shared.token = activation.token;
    state.shared.initializing = true;
    state.shared.localUploadResume = activeItem?.file instanceof File && activePosition > 0
      ? { file: activeItem.file, position: activePosition }
      : null;
    await initialiseSharedRoom();
    if (!isManagedLocalSession()) return;
    await handleSharedFiles(localFiles);
  } catch (error) {
    showError(error.message || t('sharedRequestFailed'));
  }
}

async function handleFiles(fileList) {
  if (isSharedLibraryRestricted()) return handleSharedFiles(fileList);
  if (isSharedMode()) return handleSharedFiles(fileList);
  hideUploadProgress();
  clearError();
  resetPlaylistSearch();
  await saveActiveProgress();
  revokeCurrentObjectUrl();

  const allFiles = Array.from(fileList || []);
  const videoFiles = allFiles.filter(isVideoFile);
  const rejected = allFiles.length - videoFiles.length;

  const items = videoFiles
    .map((file) => ({
      id: createItemId(file),
      file,
      relativePath: getRelativePath(file),
      progress: null
    }))
    .sort((a, b) => collator.compare(a.relativePath, b.relativePath));

  await Promise.all(items.map(async (item) => {
    try {
      item.progress = await readProgress(item.id);
    } catch (error) {
      console.warn('Could not read progress', error);
    }
  }));

  const selectionId = createSelectionId(items);
  let exactSession = null;
  let recentActiveRecords = [];
  if (selectionId) {
    try {
      exactSession = await readSession(selectionId);
    } catch (error) {
      console.warn('Could not read selected-set active video', error);
    }
    try {
      recentActiveRecords = await readRecentActiveRecords(items);
    } catch (error) {
      console.warn('Could not read recent active videos', error);
    }
  }

  state.items = items;
  state.activeIndex = -1;
  state.selectionId = selectionId;
  elements.video.removeAttribute('src');
  elements.video.load();
  elements.nowPlaying.textContent = t('nothingPlaying');

  renderPlaylist();
  renderLocalEmbeddedTracksAction();
  if (items.length === 0) {
    updateStatus(rejected > 0 ? t('statusNoSupported') : t('statusNoVideos'));
    return;
  }

  updateStatus(t('statusLoaded', { count: items.length, rejected }));
  const restoreItemId = getLatestRestoreItemId(items, { exactSession, recentActiveRecords });
  await playIndex(getInitialIndex(items, restoreItemId), {
    autoplay: false,
    saveCurrent: false
  });
}

function beginProgressPersistence(item, sourceGeneration = null) {
  state.persistence = {
    generation: state.persistence.generation + 1,
    contentId: item?.contentId || null,
    sourceGeneration,
    armed: false,
    allowZeroWrite: false
  };
  return state.persistence.generation;
}

function armProgressPersistence(item, generation, sourceGeneration = null) {
  if (state.persistence.generation !== generation || state.persistence.contentId !== item?.contentId
    || state.persistence.sourceGeneration !== sourceGeneration) return false;
  state.persistence.armed = true;
  return true;
}

function canPersistActiveProgress(item, generation = state.persistence.generation, sourceGeneration = state.persistence.sourceGeneration) {
  return Boolean(item && state.persistence.armed && state.persistence.generation === generation
    && state.persistence.contentId === item.contentId && state.persistence.sourceGeneration === sourceGeneration);
}

function revokeCurrentObjectUrl() {
  if (state.currentObjectUrl) {
    URL.revokeObjectURL(state.currentObjectUrl);
    state.currentObjectUrl = null;
  }
}

async function playIndex(index, options = {}) {
  const { autoplay = true, saveCurrent = true, source = null } = options;
  if (index < 0 || index >= state.items.length) return;
  if (isSharedMode()) {
    const item = state.items[index];
    const oneAhead = state.shared.roomState?.oneAhead;
    if (oneAhead?.mediaId === item.mediaId && oneAhead.status === 'preparing') {
      updateStatus(t('oneAheadPreparingNotice', { name: item.relativePath }));
      return;
    }
    setPendingPlaylistSelection(item.mediaId);
    await sendRoomCommand({ type: 'select', mediaId: item.mediaId });
    return;
  }

  clearError();
  if (saveCurrent) await saveActiveProgress();
  revokeCurrentObjectUrl();

  state.activeIndex = index;
  const item = state.items[index];
  const persistenceGeneration = beginProgressPersistence(item);
  await rememberActiveItem(item, source);
  state.currentObjectUrl = URL.createObjectURL(item.file);
  elements.video.onloadedmetadata = () => {
    if (!armProgressPersistence(item, persistenceGeneration)) return;
    const savedTime = item.progress?.currentTime || 0;
    const duration = Number.isFinite(elements.video.duration) ? elements.video.duration : 0;
    if (savedTime > 5 && (!duration || savedTime < duration - 5)) {
      elements.video.currentTime = savedTime;
      updateStatus(t('statusRestored', { name: item.relativePath, time: formatTime(savedTime) }));
    }
  };
  elements.video.volume = state.userVolume;
  elements.video.muted = state.userMuted;
  elements.video.src = state.currentObjectUrl;
  elements.video.load();
  elements.nowPlaying.textContent = item.relativePath;
  updateStatus(t('statusSelected', { name: item.relativePath }));
  renderPlaylist();

  if (autoplay) {
    try {
      await elements.video.play();
      clearError();
    } catch (error) {
      reportPlayFailure(error);
    }
  }
}

function shouldMarkProgressWatched({ currentTime, duration, isProgressiveHls, allowThresholdWatched = true }) {
  // A progressive playlist duration is only the currently generated window, not
  // the movie's full duration. Completion remains explicit; threshold completion
  // needs a stable source timeline.
  return allowThresholdWatched
    && !isProgressiveHls
    && Number.isFinite(duration)
    && duration > 0
    && Number.isFinite(currentTime)
    && currentTime / duration >= WATCHED_THRESHOLD;
}

async function saveActiveProgress({ watched = false, allowThresholdWatched = true } = {}) {
  const item = state.items[state.activeIndex];
  if (!item || !elements.video.src) return;
  // A media event is allowed to persist only after metadata armed the exact
  // source/content generation. Old pause/timeupdate callbacks can otherwise
  // arrive after activeIndex points at the destination and corrupt its record.
  const persistenceGeneration = state.persistence.generation;
  const persistenceSourceGeneration = state.persistence.sourceGeneration;
  if (!canPersistActiveProgress(item, persistenceGeneration, persistenceSourceGeneration)) return;
  if (isSharedProgressRestorePending(item)) return;

  const duration = Number.isFinite(elements.video.duration) ? elements.video.duration : 0;
  const currentTime = Number.isFinite(elements.video.currentTime) ? elements.video.currentTime : 0;
  // Do not let a detached source's default 0:00 erase a positive checkpoint.
  // A user seek-to-zero is explicitly marked above; a first play has no
  // positive checkpoint and remains valid.
  if (currentTime === 0 && item.progress?.currentTime > 0 && !state.persistence.allowZeroWrite) return;
  const thresholdWatched = shouldMarkProgressWatched({
    currentTime,
    duration,
    isProgressiveHls: false,
    allowThresholdWatched
  });
  const record = {
    id: item.id,
    relativePath: item.relativePath,
    size: item.file?.size ?? item.size ?? 0,
    lastModified: item.file?.lastModified ?? 0,
    currentTime,
    duration,
    watched: watched || thresholdWatched || Boolean(item.progress?.watched),
    updatedAt: new Date().toISOString()
  };

  try {
    await queueProgressWrite(record);
    if (!canPersistActiveProgress(item, persistenceGeneration, persistenceSourceGeneration)) return;
    state.persistence.allowZeroWrite = false;
    item.progress = record;
    renderPlaylist();
  } catch (error) {
    console.warn('Could not save progress', error);
    showError(t('progressSaveFailed'));
  }
}

async function playRelative(offset, options = {}) {
  if (state.items.length === 1) {
    showCopyToast(t('statusSingleFileNavigation'));
    return;
  }
  if (isSharedMode()) {
    await sendRoomCommand({ type: offset < 0 ? 'previous' : 'next' });
    return;
  }
  const nextIndex = state.activeIndex + offset;
  if (nextIndex >= 0 && nextIndex < state.items.length) {
    await playIndex(nextIndex, options);
  }
}

async function skipToNext() {
  if (state.items.length === 1) {
    showCopyToast(t('statusSingleFileNavigation'));
    return;
  }
  if (isSharedMode()) {
    await sendRoomCommand({ type: 'next' });
    return;
  }
  await saveActiveProgress({ allowThresholdWatched: false });
  await playRelative(1, { saveCurrent: false, source: 'skip-next' });
}

async function markCurrentWatchedAndNext() {
  const item = state.items[state.activeIndex];
  if (!item) return;
  await saveActiveProgress({ watched: true });
  if (state.items.length === 1) {
    showCopyToast(t('statusSingleFileWatched', { name: item.relativePath }));
    return;
  }
  updateStatus(t('statusMarkedWatched', { name: item.relativePath }));
  if (state.activeIndex < state.items.length - 1) {
    await playIndex(state.activeIndex + 1, { saveCurrent: false, source: 'mark-watched-next' });
  } else {
    updateStatus(t('statusPlaylistFinished'));
  }
}

async function handleEnded() {
  await reconcileWakeLock();
  if (isSharedMode()) {
    await sendRoomCommand({ type: 'next' });
    return;
  }
  await saveActiveProgress({ watched: true });
  if (state.activeIndex < state.items.length - 1) {
    await playIndex(state.activeIndex + 1, { saveCurrent: false, source: 'ended-auto-next' });
  } else {
    updateStatus(t('statusPlaylistFinished'));
  }
}

function supportsWakeLock() {
  return 'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function';
}

function hasWakeLockActivity() {
  const hls = state.shared.roomState?.hls;
  const oneAhead = state.shared.roomState?.oneAhead;
  const playing = Boolean(elements.video.src) && !elements.video.paused && !elements.video.ended;
  const fullscreen = state.appFullscreenFallback
    || (elements.videoFrame && (document.fullscreenElement === elements.videoFrame
      || document.webkitFullscreenElement === elements.videoFrame
      || document.mozFullScreenElement === elements.videoFrame
      || document.msFullscreenElement === elements.videoFrame))
    || elements.video?.webkitDisplayingFullscreen === true;
  return !state.shared.clearPending && (state.shared.libraryMutationPending
    || hls?.status === 'preparing'
    || oneAhead?.status === 'preparing'
    || playing
    || fullscreen);
}

function shouldHoldWakeLock() {
  return document.visibilityState === 'visible' && hasWakeLockActivity();
}

async function reconcileWakeLock() {
  if (!supportsWakeLock()) return;
  if (!shouldHoldWakeLock()) {
    await releaseWakeLock();
    return;
  }
  if (state.wakeLockSentinel || state.wakeLockRequestPending) return;

  const generation = ++state.wakeLockRequestGeneration;
  state.wakeLockRequestPending = true;
  let sentinel = null;
  try {
    sentinel = await navigator.wakeLock.request('screen');
  } catch {
    // Screen Wake Lock is best-effort: permission and browser support can change.
  } finally {
    state.wakeLockRequestPending = false;
  }
  if (!sentinel) return;
  if (generation !== state.wakeLockRequestGeneration || !shouldHoldWakeLock()) {
    try { await sentinel.release(); } catch {}
    void reconcileWakeLock();
    return;
  }

  state.wakeLockSentinel = sentinel;
  sentinel.addEventListener?.('release', () => {
    if (state.wakeLockSentinel !== sentinel) return;
    state.wakeLockSentinel = null;
    void reconcileWakeLock();
  }, { once: true });
}

async function releaseWakeLock() {
  state.wakeLockRequestGeneration += 1;
  const sentinel = state.wakeLockSentinel;
  state.wakeLockSentinel = null;
  if (!sentinel) return;
  try { await sentinel.release(); } catch {}
}

function handleVisibilityChange() {
  void reconcileWakeLock();
}


function isEditableShortcutTarget(target) {
  if (!(target instanceof Element)) return false;
  const tagName = target.tagName.toLowerCase();
  return target.isContentEditable
    || ['input', 'textarea', 'select', 'button'].includes(tagName)
    || target.closest('[contenteditable="true"], [contenteditable=""]') !== null
    || target.closest('label, button') !== null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function currentSharedPosition() {
  const position = elements.video.currentTime;
  return Number.isFinite(position) && position >= 0 ? position : 0;
}

function isAbortError(error) {
  return error?.name === 'AbortError';
}

function reportPlayFailure(error) {
  if (isAbortError(error)) return;
  if (error?.name === 'NotAllowedError') {
    showError(t('autoplayBlocked'));
    return;
  }
  showError(t('defaultPlaybackError'));
}

function setRemoteAudioPrompt(active) {
  state.shared.awaitingAudioActivation = active;
  elements.remoteAudioPrompt.hidden = !active;
}

function restoreSharedAudio() {
  if (!state.userMuted) elements.video.muted = false;
}

async function playSharedRemoteMedia(isCurrentApplication) {
  restoreSharedAudio();
  try {
    await elements.video.play();
    if (!isCurrentApplication()) return;
    setRemoteAudioPrompt(false);
    clearError();
  } catch (error) {
    if (!isCurrentApplication()) return;
    if (error?.name !== 'NotAllowedError') {
      reportPlayFailure(error);
      return;
    }
    try {
      elements.video.muted = true;
      await elements.video.play();
      if (!isCurrentApplication()) return;
      setRemoteAudioPrompt(true);
      clearError();
    } catch (mutedError) {
      if (isCurrentApplication()) reportPlayFailure(mutedError);
    }
  }
}

function activateRemoteAudio() {
  if (!state.shared.awaitingAudioActivation) return;
  state.userMuted = false;
  elements.video.muted = false;
  setRemoteAudioPrompt(false);
  if (state.shared.desiredPlaying) {
    void elements.video.play().then(clearError).catch((error) => {
      if (error?.name === 'NotAllowedError') setRemoteAudioPrompt(true);
      else reportPlayFailure(error);
    });
  }
}

function applySharedPlaybackIntent(playing) {
  // Invalidate every asynchronous room application before applying a newer local gesture.
  state.shared.roomApplyId += 1;
  state.shared.desiredPlaying = playing;
  try {
    if (playing) {
      setRemoteAudioPrompt(false);
      restoreSharedAudio();
      // Start while this user gesture is still active; the server command follows separately.
      Promise.resolve(elements.video.play()).then(clearError).catch(reportPlayFailure).finally(updateVideoControls);
    } else {
      setRemoteAudioPrompt(false);
      elements.video.pause();
      updateVideoControls();
    }
  } catch (error) {
    reportPlayFailure(error);
    updateVideoControls();
  }
}

function scheduleSharedPlaybackRetry() {
  if (!isSharedMode() || state.shared.playbackIntent === null || state.shared.playbackRetryTimer) return;
  state.shared.playbackRetryTimer = window.setTimeout(() => {
    state.shared.playbackRetryTimer = null;
    void recoverSharedRoomState({ allowCurrentSequence: true }).finally(flushSharedPlaybackIntent);
  }, 1_000);
}

function flushSharedPlaybackIntent() {
  if (!isSharedMode() || state.shared.playbackCommandInFlight || state.shared.playbackIntent === null) return;

  const intent = state.shared.playbackIntent;
  state.shared.playbackCommandInFlight = true;
  state.playbackTogglePending = true;
  updateVideoControls();
  void sendRoomCommand({ type: intent ? 'play' : 'pause', position: currentSharedPosition() }).then(async (roomState) => {
    if (!roomState || state.shared.playbackIntent !== intent) return;
    state.shared.playbackIntent = null;
    // Re-read after clearing the local intent so an acknowledgement cannot mask a newer SSE state.
    await recoverSharedRoomState({ allowCurrentSequence: true });
  }).catch((error) => {
    showError(error.message || t('sharedRequestFailed'));
  }).finally(() => {
    state.shared.playbackCommandInFlight = false;
    state.playbackTogglePending = false;
    updateVideoControls();
    if (state.shared.playbackIntent !== null) scheduleSharedPlaybackRetry();
    else flushSharedPlaybackIntent();
  });
}

function togglePlayback() {
  if (!elements.video.src) return;

  if (isSharedMode()) {
    const currentIntent = state.shared.playbackIntent ?? (!elements.video.paused && !elements.video.ended);
    state.shared.playbackIntent = !currentIntent;
    applySharedPlaybackIntent(state.shared.playbackIntent);
    flushSharedPlaybackIntent();
    return;
  }
  if (!elements.video.paused && !elements.video.ended) {
    elements.video.pause();
    return;
  }

  state.playbackTogglePending = true;
  updateVideoControls();
  void (async () => {
    try {
      await elements.video.play();
      clearError();
    } catch (error) {
      reportPlayFailure(error);
    } finally {
      state.playbackTogglePending = false;
      updateVideoControls();
    }
  })();
}

function seekBy(seconds) {
  if (!elements.video.src) return;
  const currentTime = Number.isFinite(elements.video.currentTime) ? elements.video.currentTime : 0;
  const duration = Number.isFinite(elements.video.duration) ? elements.video.duration : Number.POSITIVE_INFINITY;
  const position = clamp(currentTime + seconds, 0, duration);
  if (isSharedMode()) {
    void sendRoomCommand({ type: 'seek', position });
    return;
  }
  elements.video.currentTime = position;
}

function resetSeekFeedback() {
  state.seekFeedbackDirection = 0;
  state.seekFeedbackAmount = 0;
}

function showGestureFeedback(message, side, { icon, liveText = message } = {}) {
  if (!elements.gestureFeedback) return;
  if (side !== 'left' && side !== 'right') resetSeekFeedback();
  elements.gestureFeedbackText.textContent = message;
  elements.gestureFeedbackLive.textContent = liveText;
  elements.gestureFeedback.dataset.side = side;
  if (icon) elements.gestureFeedback.dataset.icon = icon;
  else delete elements.gestureFeedback.dataset.icon;
  elements.gestureFeedback.hidden = false;
  if (state.gestureFeedbackTimer) window.clearTimeout(state.gestureFeedbackTimer);
  state.gestureFeedbackTimer = window.setTimeout(() => {
    elements.gestureFeedback.hidden = true;
    delete elements.gestureFeedback.dataset.side;
    delete elements.gestureFeedback.dataset.icon;
    resetSeekFeedback();
    state.gestureFeedbackTimer = null;
  }, 900);
}

function showSeekFeedback(seconds) {
  const direction = Math.sign(seconds);
  if (!direction) return;

  // Seek feedback is local presentation, so every visible client accumulates
  // repeated same-direction gestures without altering the shared seek command.
  if (state.seekFeedbackDirection !== direction) {
    state.seekFeedbackDirection = direction;
    state.seekFeedbackAmount = 0;
  }
  state.seekFeedbackAmount += seconds;

  const amount = state.seekFeedbackAmount;
  showGestureFeedback(`${amount > 0 ? '+' : ''}${amount}`, amount > 0 ? 'right' : 'left');
}

function showPlaybackFeedback() {
  const isPlaying = !elements.video.paused && !elements.video.ended;
  showGestureFeedback('', 'center', {
    icon: isPlaying ? 'pause' : 'play',
    liveText: t(isPlaying ? 'playbackFeedbackPause' : 'playbackFeedbackPlay')
  });
}

function changeVolumeBy(delta) {
  if (!elements.video.src) return;
  state.userMuted = false;
  state.userVolume = clamp(state.userVolume + delta, 0, 1);
  elements.video.volume = state.userVolume;
  elements.video.muted = false;
  updateVideoControls();
  showVolumeIndicator();
}

function syncFullscreenControl() {
  const fullscreen = isVideoFullscreen();
  elements.videoFullscreenButton.setAttribute('aria-pressed', String(fullscreen));
  elements.videoFullscreenButton.setAttribute('aria-label', fullscreen ? 'Exit fullscreen' : 'Fullscreen');
  elements.videoFullscreenButton.setAttribute('aria-busy', String(state.fullscreenTransitionInFlight));
  elements.videoFullscreenButton.classList.toggle('is-fullscreen', fullscreen);
  elements.videoFullscreenButton.classList.toggle('is-pending', state.fullscreenTransitionInFlight);
}

function setAppFullscreen(active, { real = false, fallback = false } = {}) {
  if (!elements.videoFrame) return;
  state.appFullscreenFallback = active && fallback;
  elements.videoFrame.classList.toggle('is-app-fullscreen', active);
  elements.videoFrame.classList.toggle('is-real-fullscreen', active && real);
  document.documentElement.classList.toggle('is-app-fullscreen', active);
  document.body.classList.toggle('is-app-fullscreen', active);
  syncFullscreenControl();
  if (!active) {
    hideVolumeIndicator();
    resetMobileGesture();
  }
  document.dispatchEvent(new Event('particleanimationchange'));
  showVideoControls({ temporary: true });
}

function getFullscreenRequestMethod() {
  const frame = elements.videoFrame;
  return frame?.requestFullscreen
    || frame?.webkitRequestFullscreen
    || frame?.mozRequestFullScreen
    || frame?.msRequestFullscreen
    || null;
}

async function exitDocumentFullscreen() {
  const exit = document.exitFullscreen
    || document.webkitExitFullscreen
    || document.mozCancelFullScreen
    || document.msExitFullscreen;
  if (!exit || !getDocumentFullscreenElement()) return;
  try {
    await exit.call(document);
  } catch {
    // CSS immersive mode remains available if the browser refuses to exit its element mode.
  }
}

async function toggleFullscreen() {
  if (!elements.video.src || !elements.videoFrame || state.fullscreenTransitionInFlight) return;
  // A mouse click leaves the fullscreen button focused. Release that focus
  // before the transition so the next Space key reaches the global playback
  // shortcut instead of re-activating the button.
  elements.videoFullscreenButton.blur();
  state.fullscreenTransitionInFlight = true;
  syncFullscreenControl();
  try {
    if (isVideoFullscreen()) {
      if (getDocumentFullscreenElement()) await exitDocumentFullscreen();
      if (isNativeVideoFullscreen()) await elements.video.webkitExitFullscreen?.();
      setAppFullscreen(false);
      return;
    }

    state.shared.trackControlsExpanded = false;
    renderTrackControls(state.shared.roomState);
    const request = getFullscreenRequestMethod();
    if (request) {
      try {
        await request.call(elements.videoFrame);
        if (isRealVideoFullscreen()) {
          setAppFullscreen(true, { real: true });
          return;
        }
      } catch {
        // The request was rejected; use the app fallback below.
      }
      await exitDocumentFullscreen();
    }

    // Element fullscreen is unavailable, rejected, or completed without the requested frame.
    setAppFullscreen(true, { fallback: true });
  } finally {
    state.fullscreenTransitionInFlight = false;
    syncFullscreenControl();
  }
}

async function exitFullscreenMode() {
  if (state.fullscreenTransitionInFlight) return;
  state.fullscreenTransitionInFlight = true;
  syncFullscreenControl();
  try {
    if (getDocumentFullscreenElement()) await exitDocumentFullscreen();
    if (isNativeVideoFullscreen()) await elements.video.webkitExitFullscreen?.();
    setAppFullscreen(false);
  } finally {
    state.fullscreenTransitionInFlight = false;
    syncFullscreenControl();
  }
}

function handleFullscreenChange() {
  if (isRealVideoFullscreen()) {
    setAppFullscreen(true, { real: true });
    return;
  }

  if (getDocumentFullscreenElement()) {
    void exitDocumentFullscreen();
    setAppFullscreen(true, { fallback: true });
    return;
  }

  setAppFullscreen(false);
}

function handleFullscreenError() {
  void exitDocumentFullscreen();
  setAppFullscreen(true, { fallback: true });
}

async function restoreAppFullscreenFromNativeVideo() {
  if (!isNativeVideoFullscreen() || isRealVideoFullscreen()) return;
  try {
    await elements.video.webkitExitFullscreen?.();
  } catch {
    // A video-only WebKit top layer cannot host the custom controls or feedback.
  }
  if (!isRealVideoFullscreen()) setAppFullscreen(true, { fallback: true });
}

function handleNativeVideoFullscreenBegin() {
  // Preserve valid element fullscreen; only replace WebKit's video-only top layer.
  if (isRealVideoFullscreen()) {
    setAppFullscreen(true, { real: true });
    return;
  }
  void restoreAppFullscreenFromNativeVideo();
}

function handleNativeVideoFullscreenEnd() {
  if (isRealVideoFullscreen()) {
    setAppFullscreen(true, { real: true });
  } else if (!state.appFullscreenFallback) {
    setAppFullscreen(false);
  }
}

function handleKeyboardShortcuts(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.code === 'Escape' && isVideoFullscreen()) {
    event.preventDefault();
    void exitFullscreenMode();
    return;
  }
  if (isEditableShortcutTarget(event.target)) return;

  const repeatLockedCodes = new Set(['Space', 'KeyA', 'KeyD', 'KeyW', 'KeyF']);
  const shortcutActions = {
    Space: () => togglePlayback(),
    ArrowLeft: () => seekBy(-5),
    ArrowRight: () => seekBy(5),
    KeyA: () => playRelative(-1, { source: 'previous' }),
    KeyD: () => skipToNext(),
    KeyW: () => markCurrentWatchedAndNext(),
    KeyF: () => toggleFullscreen(),
    ArrowUp: () => changeVolumeBy(0.05),
    ArrowDown: () => changeVolumeBy(-0.05)
  };
  const action = shortcutActions[event.code];
  if (!action) return;

  event.preventDefault();
  if (event.repeat && repeatLockedCodes.has(event.code)) return;
  runAsyncAction(action);
}

async function clearPlaylist() {
  if (isSharedMode() || state.shared.initializing) {
    if (isSharedLibraryRestricted()) {
      showHostLibraryOnlyToast();
      return;
    }
    state.shared.libraryMutationPending = true;
    state.shared.clearPending = true;
    void reconcileWakeLock();
    clearSharedPlaybackForLibraryClear();
    state.items = [];
    state.activeIndex = -1;
    state.selectionId = null;
    resetPlaylistSearch();
    elements.nowPlaying.textContent = t('nothingPlaying');
    clearError();
    renderPlaylist();
    updateControls();
    try {
      const { media, state: roomState } = await sharedRequest('/api/library/clear', { method: 'POST' });
      state.shared.clearPending = false;
      setSharedItems(media);
      await applyRoomState(roomState, { allowCurrentSequence: true });
      clearError();
      stagePlaylistClearTransition();
      updateStatus(t('statusNoVideos'));
    } catch (error) {
      const expectedCancellation = isExpectedClearCancellation(error);
      state.shared.clearPending = false;
      if (expectedCancellation) {
        clearError();
        stagePlaylistClearTransition();
        updateStatus(t('statusNoVideos'));
      } else {
        showError(error.message || t('sharedRequestFailed'));
        if (/token|required|401/i.test(error.message || '')) leaveSharedMode(t('sharedRequestFailed'));
        else void recoverSharedRoomState();
      }
    } finally {
      state.shared.libraryMutationPending = false;
      updateControls();
    }
    return;
  }
  await saveActiveProgress();
  await releaseWakeLock();
  clearSharedPlaybackForLibraryClear();
  revokeCurrentObjectUrl();
  state.items = [];
  state.activeIndex = -1;
  state.selectionId = null;
  state.lastSaveAt = 0;
  resetPlaylistSearch();
  elements.folderInput.value = '';
  elements.fileInput.value = '';
  elements.video.removeAttribute('src');
  elements.video.load();
  elements.nowPlaying.textContent = t('nothingPlaying');
  clearError();
  stagePlaylistClearTransition();
  renderPlaylist();
  updateStatus(t('statusNoVideos'));
}

function reportAsyncError(error) {
  showError(error?.message || t('sharedRequestFailed'));
}

function runAsyncAction(action) {
  void Promise.resolve().then(action).catch(reportAsyncError);
}

function preventGuestLibraryPicker(event) {
  if (!isSharedLibraryRestricted()) return;
  event.preventDefault();
  event.stopPropagation();
  showHostLibraryOnlyToast();
}

function settleTransportTouchState(event) {
  if (event.pointerType !== 'touch') return;
  event.currentTarget.classList.add('is-touch-settled');
  event.currentTarget.blur();
}

function restoreTransportHoverState(event) {
  if (event.pointerType !== 'mouse') return;
  event.currentTarget.classList.remove('is-touch-settled');
}

function useOriginalSharedMedia() {
  const item = state.items[state.activeIndex];
  const sourceKey = state.shared.hls.sourceKey
    || hlsGenerationKey(item, state.shared.roomState?.trackSelection, state.shared.roomState?.hls);
  if (item && sourceKey) fallBackToSharedMedia(item, sourceKey);
}

async function selectSharedTracks() {
  if (!isSharedHost()) return;
  const item = state.items[state.activeIndex];
  // The visible empty option represents the source's sole/default audio. It is
  // not itself a stream index, so resolve it only at Apply against current SSE
  // metadata rather than sending NaN after a subtitle-only selection.
  const audioTrackIndex = elements.audioTrackSelect.value === ''
    ? defaultEmbeddedAudioTrackIndex(item)
    : Number.parseInt(elements.audioTrackSelect.value, 10);
  const rawSubtitleValue = elements.subtitleTrackSelect.value;
  const [subtitleMode, subtitleIndex] = rawSubtitleValue === '' ? ['off', null] : rawSubtitleValue.includes(':') ? rawSubtitleValue.split(':', 2) : ['text', rawSubtitleValue];
  const subtitleTrackIndex = subtitleIndex === null ? null : Number.parseInt(subtitleIndex, 10);
  const rendition = elements.renditionSelect?.value || 'source';
  if (!Number.isSafeInteger(audioTrackIndex) || !['off', 'text', 'ocr-text'].includes(subtitleMode) || !['source', 'qhd-1440p'].includes(rendition) || (subtitleTrackIndex !== null && !Number.isSafeInteger(subtitleTrackIndex))) return;
  clearError();
  setTrackPlaybackStatus(t('hlsLoading'));
  await sendRoomCommand({ type: 'selectTracks', audioTrackIndex, subtitleTrackIndex, subtitleMode, ...(rendition === 'qhd-1440p' ? { rendition } : {}) });
}

elements.folderSelectControl.addEventListener('click', preventGuestLibraryPicker);
elements.fileSelectControl.addEventListener('click', preventGuestLibraryPicker);
elements.folderInput.addEventListener('change', (event) => runAsyncAction(() => handleFiles(event.target.files)));
elements.fileInput.addEventListener('change', (event) => runAsyncAction(() => handleFiles(event.target.files)));
for (const button of [elements.prevButton, elements.nextButton, elements.markWatchedButton]) {
  button.addEventListener('pointerup', settleTransportTouchState);
  button.addEventListener('pointerenter', restoreTransportHoverState);
}
elements.prevButton.addEventListener('click', () => runAsyncAction(() => playRelative(-1, { source: 'previous' })));
elements.nextButton.addEventListener('click', () => runAsyncAction(skipToNext));
elements.markWatchedButton.addEventListener('click', () => runAsyncAction(markCurrentWatchedAndNext));
elements.clearPlaylistButton.addEventListener('click', () => runAsyncAction(clearPlaylist));
elements.copyRoomUrlButton.addEventListener('click', () => { void copyRoomUrl(); });
elements.audioTrackSelect.addEventListener('change', rememberTrackDraft);
elements.subtitleTrackSelect.addEventListener('change', rememberTrackDraft);
elements.applyTrackSelectionButton.addEventListener('click', () => runAsyncAction(selectSharedTracks));
elements.trackSelectionSummary.addEventListener('click', () => {
  state.shared.trackControlsExpanded = !state.shared.trackControlsExpanded;
  renderTrackControls(state.shared.roomState);
});
elements.useOriginalVideoButton.addEventListener('click', useOriginalSharedMedia);
elements.videoPlayPauseButton.addEventListener('click', togglePlayback);
elements.videoSeekRange.addEventListener('pointerdown', beginSeekInteraction);
elements.videoSeekRange.addEventListener('pointerup', endSeekInteraction);
elements.videoSeekRange.addEventListener('pointercancel', endSeekInteraction);
elements.videoSeekRange.addEventListener('change', endSeekInteraction);
elements.videoSeekRange.addEventListener('input', handleSeekInput);
elements.videoMuteButton.addEventListener('click', toggleMute);
elements.videoVolumeRange.addEventListener('input', handleVolumeInput);
elements.videoFullscreenButton.addEventListener('click', () => { void toggleFullscreen(); });
document.addEventListener('fullscreenchange', handleFullscreenChange);
document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
document.addEventListener('mozfullscreenchange', handleFullscreenChange);
document.addEventListener('MSFullscreenChange', handleFullscreenChange);
document.addEventListener('fullscreenerror', handleFullscreenError);
document.addEventListener('webkitfullscreenerror', handleFullscreenError);
document.addEventListener('mozfullscreenerror', handleFullscreenError);
document.addEventListener('MSFullscreenError', handleFullscreenError);
elements.video.addEventListener('webkitbeginfullscreen', handleNativeVideoFullscreenBegin);
elements.video.addEventListener('webkitendfullscreen', handleNativeVideoFullscreenEnd);
elements.video.disableRemotePlayback = true;
elements.video.controlsList?.add('nodownload', 'noremoteplayback');
elements.remoteAudioPrompt.addEventListener('click', activateRemoteAudio);
function isMobileGestureSurface(target) {
  return target === elements.videoFrame
    || target === elements.video
    || target?.closest?.('.video-controls') === elements.videoControls;
}

function isInteractiveVideoControl(target) {
  const control = target?.closest?.('button, input, [tabindex]');
  return Boolean(control && control !== elements.videoFrame);
}

function releaseMobileGesturePointer(pointerId, surface = elements.videoFrame) {
  if (typeof pointerId !== 'number' || typeof surface?.releasePointerCapture !== 'function') return;
  try {
    if (surface.hasPointerCapture?.(pointerId)) surface.releasePointerCapture(pointerId);
  } catch {
    // The browser may have already released pointer capture.
  }
}

function resetMobileGesture() {
  const gesture = state.mobileGesture;
  state.mobileGesture = null;
  releaseMobileGesturePointer(gesture?.pointerId, gesture?.surface);
}

function handleMobileGesturePointerDown(event) {
  if (event.pointerType !== 'touch' || state.shared.awaitingAudioActivation) return false;
  if (state.mobileGesture) {
    resetMobileGesture();
    return false;
  }
  if (!isMobileGestureSurface(event.target) || isInteractiveVideoControl(event.target)) return false;
  const rect = elements.videoFrame.getBoundingClientRect();
  if (!rect.width || !rect.height) return false;
  state.mobileGesture = {
    pointerId: event.pointerId,
    surface: event.currentTarget || elements.videoFrame,
    startedAt: event.timeStamp,
    startX: event.clientX,
    startY: event.clientY,
    startVolume: elements.video.muted ? 0 : elements.video.volume,
    fullscreen: isVideoFullscreen(),
    rightThird: event.clientX >= rect.left + (rect.width * 2 / 3),
    moved: false,
    horizontalGesture: false,
    volumeGesture: false
  };
  if (typeof state.mobileGesture.surface?.setPointerCapture === 'function') {
    try {
      state.mobileGesture.surface.setPointerCapture(event.pointerId);
    } catch {
      // Some browsers do not allow capture for this touch sequence.
    }
  }
  return true;
}

function handleMobileGesturePointerMove(event) {
  const gesture = state.mobileGesture;
  if (!gesture || event.pointerId !== gesture.pointerId || !gesture.fullscreen || !gesture.rightThird) return;
  const deltaX = event.clientX - gesture.startX;
  const deltaY = event.clientY - gesture.startY;
  if (!gesture.moved) {
    // Wait through initial diagonal jitter before committing this drag to a direction.
    if (Math.hypot(deltaX, deltaY) < 28) return;
    gesture.moved = true;
    if (Math.abs(deltaY) <= Math.abs(deltaX) * 1.25) {
      gesture.horizontalGesture = true;
      return;
    }
    gesture.volumeGesture = true;
  }
  if (!gesture.volumeGesture) return;

  event.preventDefault();
  const height = elements.videoFrame.getBoundingClientRect().height;
  if (!height || !elements.video.src) return;
  state.userMuted = false;
  state.userVolume = clamp(gesture.startVolume - (deltaY / height), 0, 1);
  elements.video.volume = state.userVolume;
  elements.video.muted = false;
  updateVideoControls();
  showVolumeIndicator();
}

function handleMobileGesturePointerUp(event) {
  const gesture = state.mobileGesture;
  if (!gesture || event.pointerId !== gesture.pointerId) return;
  resetMobileGesture();
  if (gesture.volumeGesture || gesture.horizontalGesture || gesture.moved || event.timeStamp - gesture.startedAt > 300) {
    state.mobileSuppressClick = true;
    return;
  }
  const movement = Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY);
  if (movement > 12) {
    state.mobileSuppressClick = true;
    return;
  }

  if (gesture.fullscreen) showVideoControls({ temporary: true });
  const previousTap = state.mobileLastTap;
  const isDoubleTap = previousTap
    && event.timeStamp - previousTap.time <= 300
    && Math.hypot(event.clientX - previousTap.x, event.clientY - previousTap.y) <= 30;
  state.mobileLastTap = isDoubleTap ? null : { time: event.timeStamp, x: event.clientX, y: event.clientY };
  if (!isDoubleTap) return;
  state.mobileSuppressClick = true;

  if (!gesture.fullscreen) {
    void toggleFullscreen();
    return;
  }

  const width = elements.videoFrame.getBoundingClientRect().width;
  const horizontalPosition = (event.clientX - elements.videoFrame.getBoundingClientRect().left) / width;
  if (horizontalPosition < 1 / 3) {
    seekBy(-10);
    showSeekFeedback(-10);
  } else if (horizontalPosition > 2 / 3) {
    seekBy(10);
    showSeekFeedback(10);
  } else {
    showPlaybackFeedback();
    togglePlayback();
  }
}

elements.videoFrame.addEventListener('contextmenu', (event) => event.preventDefault());
elements.videoFrame.addEventListener('pointermove', (event) => {
  const fullscreenGesture = state.mobileGesture?.pointerId === event.pointerId && state.mobileGesture.fullscreen;
  if (!fullscreenGesture) showVideoControls({ temporary: true });
});
elements.videoFrame.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
  state.videoControlsTouchFocusPending = Boolean(event.target.closest?.('button, input, [tabindex]'));
  const gestureStarted = handleMobileGesturePointerDown(event);
  if (!gestureStarted || !isVideoFullscreen()) showVideoControls({ temporary: true });
  window.setTimeout(() => {
    state.videoControlsTouchFocusPending = false;
  }, 0);
});
elements.videoFrame.addEventListener('pointermove', handleMobileGesturePointerMove);
elements.videoFrame.addEventListener('pointerup', handleMobileGesturePointerUp);
elements.videoFrame.addEventListener('pointercancel', resetMobileGesture);
elements.videoFrame.addEventListener('touchstart', () => {
  if (!state.mobileGesture?.fullscreen) showVideoControls({ temporary: true });
}, { passive: true });
elements.videoFrame.addEventListener('click', () => {
  if (state.mobileSuppressClick) {
    state.mobileSuppressClick = false;
    return;
  }
  showVideoControls({ temporary: true });
});
elements.videoFrame.addEventListener('pointerleave', hideVideoControls);
elements.videoFrame.addEventListener('focusin', () => {
  showVideoControls({ temporary: state.videoControlsTouchFocusPending });
  state.videoControlsTouchFocusPending = false;
});
elements.videoFrame.addEventListener('focusout', () => showVideoControls({ temporary: true }));
elements.playlistSearch.addEventListener('input', (event) => {
  state.playlistSearchQuery = event.target.value;
  renderPlaylist();
});
window.addEventListener('keydown', handleKeyboardShortcuts);
document.addEventListener('visibilitychange', handleVisibilityChange);
elements.video.addEventListener('play', () => {
  updateVideoControls();
  showVideoControls({ temporary: true });
  void reconcileWakeLock();
});
elements.video.addEventListener('pause', () => {
  updateVideoControls();
  void saveActiveProgress();
  void reconcileWakeLock();
});
elements.video.addEventListener('ended', () => {
  void reconcileWakeLock();
  void handleEnded().catch((error) => showError(error.message || t('sharedRequestFailed')));
});
elements.video.addEventListener('error', () => {
  if (state.shared.hls.cleared && state.items.length === 0) return;
  const waitingForTrackApply = isSharedMode()
    && state.shared.currentTrackSelection?.audioTrackIndex === null
    && !elements.video.src;
  if (waitingForTrackApply || (state.shared.hls.sourceKey && state.shared.hls.fallbackKey !== state.shared.hls.sourceKey)) return;
  if (state.shared.hls.suppressNextVideoAbort && elements.video.error?.code === MediaError.MEDIA_ERR_ABORTED) {
    state.shared.hls.suppressNextVideoAbort = false;
    return;
  }
  const playbackFailureStage = state.shared.hls.playbackFailureStage;
  if (isSharedMode() && playbackFailureStage && state.shared.hls.fallbackKey) {
    const message = t('hlsPlaybackFailed', { stage: playbackFailureStage });
    showError(message);
    setTrackPlaybackStatus(message, 'fallback');
    return;
  }
  const message = getVideoErrorMessage(elements.video.error);
  showError(message);
});
function enforcePlaybackRate() {
  const rate = isSharedMode() ? state.shared.driftPlaybackRate : 1;
  if (elements.video.playbackRate !== rate) elements.video.playbackRate = rate;
  if (elements.video.defaultPlaybackRate !== 1) elements.video.defaultPlaybackRate = 1;
}

enforcePlaybackRate();
elements.video.addEventListener('loadedmetadata', () => {
  enforcePlaybackRate();
  updateVideoControls();
});
elements.video.addEventListener('durationchange', updateVideoControls);
elements.video.addEventListener('ratechange', enforcePlaybackRate);
elements.video.addEventListener('volumechange', updateVideoControls);
elements.video.addEventListener('timeupdate', () => {
  state.shared.playbackWatchdogPosition = elements.video.currentTime;
  state.shared.playbackWatchdogAt = Date.now();
  updateVideoProgress();
  reconcileSharedPlaybackDrift();
  const now = Date.now();
  if (now - state.lastSaveAt >= SAVE_INTERVAL_MS) {
    state.lastSaveAt = now;
    saveActiveProgress();
  }
});
window.addEventListener('pagehide', () => {
  void releaseWakeLock();
});
window.addEventListener('beforeunload', () => {
  saveActiveProgress();
  void releaseWakeLock();
  revokeCurrentObjectUrl();
});

applyStaticCopy();
createVolumeIndicatorBlocks();
updateControls();
initDesktopPlaylistHeightSync();
initParticleBackground();
void initialiseSharedRoom();
