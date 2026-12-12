(() => {
  'use strict';

  let HOST_ID = 'quarteto-regente-sync';
  const ROOM_ID_STORAGE_KEY = 'quarteto_persistent_room_id';
  const ROOM_PASSWORD_STORAGE_KEY = 'quarteto_persistent_room_password';
  const DEFAULT_REPO = 'swedermedeiros7/quarteto-sync';
  const WORKFLOW_FILE = 'converter-audios.yml';
  const COUNTDOWN_MS = 2000;
  const HEARTBEAT_INTERVAL_MS = 1200;
  const VOICE_STALE_TIMEOUT_MS = 7000;
  const WORKFLOW_POLL_MS = 5000;
  const AUDIO_CACHE_NAME = 'quarteto-sync-audio-v1';
  const LOCAL_OFFSETS_STORAGE_KEY = 'quarteto_local_offsets_v1';
  const AUTO_SAVE_OFFSETS_DELAY_MS = 1200;
  const WAVEFORM_WINDOW_SEC = 45;
  const WAVEFORM_PEAKS_PER_SEC = 200;
  const WAVEFORM_MAX_AUDIO_SEC = 600;
  const VOICES = ['tenor1', 'tenor2', 'baritono', 'baixo'];
  const VOICE_LABELS = {
    tenor1: '1º Tenor',
    tenor2: '2º Tenor',
    baritono: 'Barítono',
    baixo: 'Baixo',
  };
  const PLAYBACK_CHANNEL = 'playback';
  const ALL_CHANNELS = [...VOICES, PLAYBACK_CHANNEL];
  const CHANNEL_LABELS = {
    ...VOICE_LABELS,
    playback: 'Mesa de Som',
  };

  // DOM Elements
  const hostStatusEl = document.getElementById('host-status');
  const hostStatusText = hostStatusEl.querySelector('.status-text');
  const btnReconnectHost = document.getElementById('btn-reconnect-host');

  const voiceLights = Array.from(document.querySelectorAll('.voice-light'));
  const connectedCountEl = document.getElementById('connected-count');
  const roomIdDisplayEl = document.getElementById('room-id-display');
  const roomPasswordDisplayEl = document.getElementById('room-password-display');
  const btnRegenPassword = document.getElementById('btn-regen-password');
  const btnCopyCantores = document.getElementById('btn-copy-cantores');
  const btnCopyMesa = document.getElementById('btn-copy-mesa');
  const currentSongNameEl = document.getElementById('current-song-name');
  const playbackScrubber = document.getElementById('playback-scrubber');
  const scrubberTicksEl = document.getElementById('scrubber-ticks');
  const playbackCurrentTimeEl = document.getElementById('playback-current-time');
  const playbackDurationEl = document.getElementById('playback-duration');
  const playbackStatusEl = document.getElementById('playback-status');
  const syncValidationBarEl = document.getElementById('sync-validation-bar');
  const btnPlay = document.getElementById('btn-play');
  const btnPause = document.getElementById('btn-pause');
  const btnReset = document.getElementById('btn-reset');
  const btnSyncPulse = document.getElementById('btn-sync-pulse');
  const pcVolumeSlider = document.getElementById('playback-volume') || document.getElementById('pc-volume-slider');
  const pcVolumeValueEl = document.getElementById('pc-volume-value');
  const alignSection = document.getElementById('col-palco-estudio') || document.getElementById('align-section');
  const alignStatusEl = document.getElementById('align-status');
  const previewActiveVoiceLabelEl = document.getElementById('preview-active-voice-label');
  const previewCurrentTimeEl = document.getElementById('preview-current-time');
  const btnPreviewPlay = document.getElementById('btn-preview-play');
  const btnPreviewPause = document.getElementById('btn-preview-pause');
  const btnPreviewRestart = document.getElementById('btn-preview-restart');
  const alignSnippetSelect = document.getElementById('align-saved-snippet-select');
  const btnPreviewSoloVoice = document.getElementById('btn-preview-solo-voice');
  const alignMixerPlaybackWrap = document.getElementById('align-mixer-playback-wrap');
  const alignZoomButtons = Array.from(document.querySelectorAll('.align-zoom-btn'));
  const alignGuideTimeEl = document.getElementById('align-guide-time');
  const alignVolPlaybackSlider = document.getElementById('align-vol-playback');
  const alignVolPlaybackVal = document.getElementById('align-vol-playback-val');
  const alignVolVoiceSlider = document.getElementById('align-vol-voice');
  const alignVolVoiceVal = document.getElementById('align-vol-voice-val');
  const alignPanRow = document.getElementById('align-pan-row');
  const alignPanSlider = document.getElementById('align-pan-slider');
  const alignPanRangeEl = document.getElementById('align-pan-range');
  const btnSaveOffsets = document.getElementById('btn-save-offsets');
  const offsetsSavedBadgeEl = document.getElementById('offsets-saved-badge');
  const alignFeedbackEl = document.getElementById('align-feedback');
  const waveformTracksEl = document.getElementById('waveform-tracks');
  const wavePlaybackCanvas = document.getElementById('wave-playback');
  const badgeFmtPlaybackEl = document.getElementById('badge-fmt-playback');
  const voiceTrackEls = Array.from(document.querySelectorAll('.waveform-track-voice'));
  const voiceFormatBadgeEls = Array.from(document.querySelectorAll('[data-fmt-voice]'));
  const markersStatusEl = document.getElementById('markers-status');
  const markersListEl = document.getElementById('markers-list');
  const formMarker = document.getElementById('form-marker');
  const inputMarkerName = document.getElementById('input-marker-name');
  const inputMarkerTime = document.getElementById('input-marker-time');
  const btnCaptureTime = document.getElementById('btn-capture-time');
  const btnSaveMarker = document.getElementById('btn-save-marker');
  const btnRefreshSongs = document.getElementById('btn-refresh-songs');
  const btnOpenConfig = document.getElementById('btn-open-config');
  const btnCloseConfig = document.getElementById('btn-close-config');
  const configModal = document.getElementById('config-modal');
  const drawerCadastrar = document.getElementById('drawer-cadastrar');
  const inputSongSearch = document.getElementById('input-song-search');
  const songsStatusEl = document.getElementById('songs-status');
  const songsListEl = document.getElementById('songs-list');

  const editModeBanner = document.getElementById('edit-mode-banner');
  const editModeText = document.getElementById('edit-mode-text');
  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  const btnImportTxt = document.getElementById('btn-import-txt');
  const inputImportTxt = document.getElementById('input-import-txt');
  const batchImportStatusBox = document.getElementById('batch-import-status');
  const batchImportBadge = document.getElementById('batch-import-badge');
  const batchImportLink = document.getElementById('batch-import-link');
  const batchImportText = document.getElementById('batch-import-text');
  const formCadastrar = document.getElementById('form-cadastrar');
  const inputUrlPlayback = document.getElementById('input-url-playback');
  const lookupStatusEl = document.getElementById('lookup-status');
  const inputTitulo = document.getElementById('input-titulo');
  const btnSearchLyrics = document.getElementById('btn-search-lyrics');
  const inputLetra = document.getElementById('input-letra');
  const inputMegaKitFolder = document.getElementById('input-mega-kit-folder');
  const inputUrlTenor1 = document.getElementById('input-url-tenor1');
  const inputUrlTenor2 = document.getElementById('input-url-tenor2');
  const inputUrlBaritono = document.getElementById('input-url-baritono');
  const inputUrlBaixo = document.getElementById('input-url-baixo');
  const forceReconvertRow = document.getElementById('force-reconvert-row');
  const inputForceReconvert = document.getElementById('input-force-reconvert');
  const btnConvert = document.getElementById('btn-convert');
  const workflowStatusBox = document.getElementById('workflow-status-box');
  const workflowBadge = document.getElementById('workflow-badge');
  const workflowRunLink = document.getElementById('workflow-run-link');
  const workflowStatusText = document.getElementById('workflow-status-text');

  const formConfig = document.getElementById('form-config');
  const inputGithubToken = document.getElementById('input-github-token');
  const btnToggleToken = document.getElementById('btn-toggle-token');
  const inputGithubRepo = document.getElementById('input-github-repo');
  const configStatusEl = document.getElementById('config-status');

  const countdownOverlay = document.getElementById('countdown-overlay');
  const countdownNumberEl = document.getElementById('countdown-number');

  const btnOpenTeleprompter = document.getElementById('btn-open-teleprompter');
  const teleprompterOverlay = document.getElementById('teleprompter-overlay');
  const tpSongTitleEl = document.getElementById('tp-song-title');
  const tpTimeDisplayEl = document.getElementById('tp-time-display');
  const tpSyncModeBadgeEl = document.getElementById('tp-sync-mode-badge');
  const btnTpFontDec = document.getElementById('btn-tp-font-dec');
  const tpFontSizeLabelEl = document.getElementById('tp-font-size-label');
  const btnTpFontInc = document.getElementById('btn-tp-font-inc');
  const tpScrollSpeedSlider = document.getElementById('tp-scroll-speed');
  const tpSpeedLabelEl = document.getElementById('tp-speed-label');
  const btnTpEditLyrics = document.getElementById('btn-tp-edit-lyrics');
  const btnCloseTeleprompter = document.getElementById('btn-close-teleprompter');
  const teleprompterViewport = document.getElementById('teleprompter-viewport');
  const tpLyricsDisplayEl = document.getElementById('tp-lyrics-display');
  const btnTeleprompterRecenter = document.getElementById('btn-teleprompter-recenter');
  const tpEditorPanel = document.getElementById('tp-editor-panel');
  const tpLyricsTextarea = document.getElementById('tp-lyrics-textarea');
  const tpEditStatusEl = document.getElementById('tp-edit-status');
  const btnTpCancelEdit = document.getElementById('btn-tp-cancel-edit');
  const btnTpSaveLyrics = document.getElementById('btn-tp-save-lyrics');
  const btnTpScrollUp = document.getElementById('btn-tp-scroll-up');
  const btnTpScrollDown = document.getElementById('btn-tp-scroll-down');
  const btnTpPlay = document.getElementById('btn-tp-play');
  const btnTpPause = document.getElementById('btn-tp-pause');
  const btnTpReset = document.getElementById('btn-tp-reset');

  // State
  let config = {
    githubToken: '',
    githubRepo: DEFAULT_REPO,
  };

  let peer = null;
  const connections = new Map();
  const peerClockMeta = new Map();
  const authenticatedPeers = new Set();
  function generateRoomId() {
    return `quarteto-${1000 + Math.floor(Math.random() * 9000)}`;
  }

  function generateRoomPassword() {
    return String(1000 + Math.floor(Math.random() * 9000));
  }
  let roomPassword = generateRoomPassword();
  let commandSeq = 0;
  let redundantCommandTimer = null;
  let redundantSongTimer = null;
  const vozesConectadas = {
    tenor1: null,
    tenor2: null,
    baritono: null,
    baixo: null,
    playback: null,
  };
  const vozesSilenciadas = {
    tenor1: false,
    tenor2: false,
    baritono: false,
    baixo: false,
    playback: false,
  };

  let repertorio = [];
  let selectedSong = null;
  let loadToken = 0;

  let audioContext = null;
  let gainNode = null;
  let playbackBuffer = null;
  let currentSource = null;
  let currentVolume = 1;

  let isPlaying = false;
  let isScrubbing = false;
  let tempoAtualSegundos = 0;
  let scheduledStartCtxTime = 0;
  let playbackStartCtxTime = 0;
  let heartbeatInterval = null;
  let timerRafId = null;
  let countdownRafId = null;
  let lastCountdownDigit = null;

  let lastCapturedFormatted = '';
  let lastCapturedSeconds = null;
  let isSavingMarkers = false;
  let currentOffsets = { tenor1: 0, tenor2: 0, baritono: 0, baixo: 0 };
  let cloudSavedOffsets = { tenor1: 0, tenor2: 0, baritono: 0, baixo: 0 };
  let localOffsetsCache = {};
  let hasUnsavedOffsets = false;
  let offsetSaveSuccess = false;
  let offsetSaveSuccessTimer = null;
  let autoSaveOffsetsTimer = null;
  let autoSavePending = false;
  let pendingAutoSaveAfterCurrent = false;
  let lastSaveWasAuto = false;
  let lastDragHotSwapAt = 0;
  let isSavingOffsets = false;
  let alignZoom = 1;
  let alignViewStartSec = 0;
  let alignGuideTimeSec = 0;
  let alignLoadToken = 0;
  let isLoadingAlignBuffers = false;
  let playbackPeaks = null;
  const voiceBuffers = { tenor1: null, tenor2: null, baritono: null, baixo: null };
  const voicePeaks = { tenor1: null, tenor2: null, baritono: null, baixo: null };
  let activeDrag = null;
  let activeTimelineScrub = null;
  let previewVoice = null;
  let previewIsPlaying = false;
  let previewPausedAtSec = null;
  let previewSoloVoice = false;
  let selectedAlignSnippetIndex = -1;
  let previewPlaybackVolume = 1.0;
  let previewVoiceVolume = 1.0;
  let previewPlaybackGainNode = null;
  let previewVoiceGainNode = null;
  let previewPlaybackSource = null;
  let previewVoiceSource = null;
  let previewStartCtxTime = 0;
  let previewStartMasterSec = 0;
  let previewRafId = null;
  let manualPreviewRestartTimer = null;
  let editingSongId = null;
  let editingOriginalLinks = null;
  let isDeletingSong = false;
  let isBatchImporting = false;
  let songSearchQuery = '';
  let convertingSongId = null;

  let urlLookupDebounce = null;
  let lastLookedUpUrl = '';
  let workflowPollTimer = null;

  const TP_FONT_STORAGE_KEY = 'quarteto_tp_font_px';
  const TP_SPEED_STORAGE_KEY = 'quarteto_tp_scroll_speed';
  let teleprompterOpen = false;
  let teleprompterManualOverride = false;
  let teleprompterFontSize = 48;
  let teleprompterScrollSpeed = 1.0;
  let teleprompterRafId = null;
  let teleprompterEditing = false;
  let isSavingTpLyrics = false;
  let parsedTimedLyrics = null;
  let lastProgrammaticTpScrollTop = null;
  let programmaticTpScrollUntil = 0;
  let tpRecentering = false;
  let tpCurrentTimedIndex = -1;
  let lastTpSyncedTime = null;

  // =========================================================
  // UTILITÁRIOS E CONFIGURAÇÕES
  // =========================================================
  function parseRepo(repoString) {
    const cleaned = (repoString || DEFAULT_REPO)
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, '');
    const parts = cleaned.split('/');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return null;
    }
    return { owner: parts[0], name: parts[1], full: `${parts[0]}/${parts[1]}` };
  }

  function getPagesBaseUrl() {
    const parsed = parseRepo(config.githubRepo) || parseRepo(DEFAULT_REPO);
    return `https://${parsed.owner}.github.io/${parsed.name}`;
  }

  function buildAudioUrl(relativePath) {
    const cleanRel = String(relativePath || '').replace(/^\/+/, '');
    return `${getPagesBaseUrl()}/${cleanRel}`;
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function setPlaybackStatus(message, state = '') {
    playbackStatusEl.textContent = message;
    playbackStatusEl.className = 'playback-status';
    if (state) {
      playbackStatusEl.classList.add(state);
    }
  }

  function setHostStatus(state, text, showReconnect = false) {
    hostStatusEl.classList.remove('status-connecting', 'status-online', 'status-error');
    hostStatusEl.classList.add(`status-${state}`);
    hostStatusText.textContent = text;
    btnReconnectHost.hidden = !showReconnect;
  }

  function isAlignStudioOpen() {
    return Boolean(alignSection && (alignSection.tagName !== 'DETAILS' || alignSection.open));
  }

  function openConfigModal() {
    if (!configModal) return;
    configModal.hidden = false;
    if (inputGithubToken) {
      inputGithubToken.focus();
    }
  }

  function closeConfigModal() {
    if (!configModal) return;
    configModal.hidden = true;
  }

  function switchTab(tabKey) {
    if (tabKey === 'config') {
      openConfigModal();
      return;
    }
    if (tabKey === 'cadastrar') {
      closeConfigModal();
      if (drawerCadastrar) {
        drawerCadastrar.open = true;
        drawerCadastrar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }
    closeConfigModal();
  }

  async function loadConfig() {
    return new Promise((resolve) => {
      if (!chrome.storage || !chrome.storage.sync) {
        resolve(config);
        return;
      }
      chrome.storage.sync.get(
        { githubToken: '', githubRepo: DEFAULT_REPO },
        (items) => {
          config.githubToken = (items.githubToken || '').trim();
          config.githubRepo = (items.githubRepo || DEFAULT_REPO).trim() || DEFAULT_REPO;
          inputGithubToken.value = config.githubToken;
          inputGithubRepo.value = config.githubRepo;
          resolve(config);
        }
      );
    });
  }

  function saveConfig(event) {
    event.preventDefault();
    const token = inputGithubToken.value.trim();
    const parsedRepo = parseRepo(inputGithubRepo.value);

    if (!parsedRepo) {
      configStatusEl.textContent = 'Repositório inválido. Use o formato usuario/repositorio.';
      configStatusEl.classList.add('error');
      return;
    }

    config.githubToken = token;
    config.githubRepo = parsedRepo.full;
    inputGithubRepo.value = parsedRepo.full;

    chrome.storage.sync.set(
      { githubToken: config.githubToken, githubRepo: config.githubRepo },
      () => {
        configStatusEl.classList.remove('error');
        configStatusEl.textContent = 'Configurações salvas e sincronizadas!';
        fetchRepertorio();
        setTimeout(() => {
          if (configStatusEl.textContent === 'Configurações salvas e sincronizadas!') {
            configStatusEl.textContent = '';
          }
        }, 3500);
      }
    );
  }

  // =========================================================
  // PEERJS HOST, SENHA DA SALA & SEMÁFORO DE VOZES
  // =========================================================
  function renderRoomPassword() {
    if (roomIdDisplayEl) {
      roomIdDisplayEl.textContent = HOST_ID;
    }
    if (roomPasswordDisplayEl) {
      roomPasswordDisplayEl.textContent = roomPassword;
    }
  }

  async function savePersistentRoomCredentials() {
    const payload = {
      [ROOM_ID_STORAGE_KEY]: HOST_ID,
      [ROOM_PASSWORD_STORAGE_KEY]: roomPassword,
    };
    try {
      localStorage.setItem(ROOM_ID_STORAGE_KEY, HOST_ID);
      localStorage.setItem(ROOM_PASSWORD_STORAGE_KEY, roomPassword);
    } catch (_) {}
    if (chrome && chrome.storage && chrome.storage.local) {
      await new Promise((resolve) => {
        chrome.storage.local.set(payload, resolve);
      });
    }
  }

  async function loadPersistentRoomCredentials() {
    let savedId = '';
    let savedPassword = '';

    if (chrome && chrome.storage && chrome.storage.local) {
      const items = await new Promise((resolve) => {
        chrome.storage.local.get(
          {
            [ROOM_ID_STORAGE_KEY]: '',
            [ROOM_PASSWORD_STORAGE_KEY]: '',
          },
          resolve
        );
      });
      savedId = typeof items[ROOM_ID_STORAGE_KEY] === 'string' ? items[ROOM_ID_STORAGE_KEY].trim() : '';
      savedPassword = typeof items[ROOM_PASSWORD_STORAGE_KEY] === 'string'
        ? items[ROOM_PASSWORD_STORAGE_KEY].trim()
        : '';
    } else {
      try {
        savedId = (localStorage.getItem(ROOM_ID_STORAGE_KEY) || '').trim();
        savedPassword = (localStorage.getItem(ROOM_PASSWORD_STORAGE_KEY) || '').trim();
      } catch (_) {}
    }

    let created = false;
    if (!savedId) {
      savedId = generateRoomId();
      created = true;
    }
    if (!savedPassword) {
      savedPassword = generateRoomPassword();
      created = true;
    }

    HOST_ID = savedId;
    roomPassword = savedPassword;
    if (created) {
      await savePersistentRoomCredentials();
    }
  }

  async function regenerateRoomPassword() {
    const confirmed = window.confirm(
      `Gerar um novo código de sala e nova senha?\n\nOs links anteriores da sala ${HOST_ID} deixarão de funcionar e você precisará enviar os novos convites.`
    );
    if (!confirmed) return;

    let nextRoomId = generateRoomId();
    while (nextRoomId === HOST_ID) {
      nextRoomId = generateRoomId();
    }

    let nextPassword = generateRoomPassword();
    while (nextPassword === roomPassword) {
      nextPassword = generateRoomPassword();
    }

    HOST_ID = nextRoomId;
    roomPassword = nextPassword;
    authenticatedPeers.clear();
    await savePersistentRoomCredentials();
    renderRoomPassword();

    for (const conn of connections.values()) {
      if (conn && conn.open) {
        try {
          conn.send({ acao: 'AUTH_ERROR', motivo: 'Sala e senha atualizadas pelo diretor!' });
        } catch (_) {}
      }
    }

    setTimeout(() => {
      initHostPeer();
    }, 150);

    setPlaybackStatus(
      `Nova sala ${HOST_ID} • Senha ${roomPassword} salva! Envie os novos links.`,
      'ready'
    );
  }

  function rejectUnauthorizedPeer(conn, motivo = 'Senha da sala incorreta!') {
    if (!conn) return;
    authenticatedPeers.delete(conn.peer);
    if (conn.open) {
      try {
        conn.send({ acao: 'AUTH_ERROR', motivo });
      } catch (_) {}
      setTimeout(() => {
        try {
          if (conn && conn.open) {
            conn.close();
          }
        } catch (_) {}
        cleanupPeerConnection(conn);
      }, 120);
    } else {
      cleanupPeerConnection(conn);
    }
  }

  function ensurePeerAuthenticated(conn, msg) {
    if (!conn || !msg) return false;
    const incomingPass = typeof msg.senha === 'string' ? msg.senha.trim() : '';
    if (incomingPass !== roomPassword) {
      rejectUnauthorizedPeer(conn, 'Senha da sala incorreta!');
      return false;
    }
    const firstAuth = !authenticatedPeers.has(conn.peer);
    authenticatedPeers.add(conn.peer);
    if (firstAuth && conn.open) {
      conn.send(buildVoiceStatePayload());
    }
    return true;
  }

  function broadcast(payload) {
    for (const [peerId, conn] of connections.entries()) {
      if (conn && conn.open && authenticatedPeers.has(peerId)) {
        conn.send(payload);
      }
    }
  }

  function broadcastCommand(payload) {
    if (redundantCommandTimer !== null) {
      clearTimeout(redundantCommandTimer);
      redundantCommandTimer = null;
    }

    commandSeq += 1;
    const packet = {
      ...payload,
      commandSeq,
      serverTimestamp: Date.now(),
    };

    broadcast(packet);
    redundantCommandTimer = setTimeout(() => {
      redundantCommandTimer = null;
      broadcast(packet);
    }, 80);
  }

  function getVoiceOfPeer(peerId) {
    for (const voz of ALL_CHANNELS) {
      const entry = vozesConectadas[voz];
      if (entry && entry.peerId === peerId) {
        return voz;
      }
    }
    return null;
  }

  function releaseVoicesByIdentity({ peerId = null, deviceId = null, voz = null } = {}) {
    let changed = false;
    const targetVoices = voz && ALL_CHANNELS.includes(voz) ? [voz] : ALL_CHANNELS;

    for (const v of targetVoices) {
      const entry = vozesConectadas[v];
      if (!entry) continue;
      const matchPeer = Boolean(peerId && entry.peerId === peerId);
      const matchDevice = Boolean(deviceId && entry.deviceId === deviceId);
      if (matchPeer || matchDevice) {
        vozesConectadas[v] = null;
        changed = true;
      }
    }
    return changed;
  }

  function sanitizeVoiceRegistry() {
    const now = Date.now();
    let changed = false;

    // 1. Remover conexões fechadas e entradas sem conexão aberta ou com timeout (> 7s)
    for (const [pid, c] of connections.entries()) {
      if (!c || !c.open) {
        connections.delete(pid);
      }
    }

    for (const voz of ALL_CHANNELS) {
      const entry = vozesConectadas[voz];
      if (!entry) continue;

      const conn = entry.peerId ? connections.get(entry.peerId) : null;
      const expired = typeof entry.lastSeen !== 'number' || (now - entry.lastSeen > VOICE_STALE_TIMEOUT_MS);

      if (!conn || !conn.open || expired) {
        vozesConectadas[voz] = null;
        changed = true;
      }
    }

    // 2. Regra estrita 1 aparelho = no máximo 1 canal (deduplicação por peerId e deviceId)
    const activeEntries = [];
    for (const voz of ALL_CHANNELS) {
      const entry = vozesConectadas[voz];
      if (entry) {
        activeEntries.push({ voz, entry });
      }
    }
    activeEntries.sort((a, b) => (b.entry.lastSeen || 0) - (a.entry.lastSeen || 0));

    const seenPeers = new Set();
    const seenDevices = new Set();

    for (const { voz, entry } of activeEntries) {
      const dupPeer = entry.peerId && seenPeers.has(entry.peerId);
      const dupDevice = entry.deviceId && seenDevices.has(entry.deviceId);
      if (dupPeer || dupDevice) {
        vozesConectadas[voz] = null;
        changed = true;
        continue;
      }
      if (entry.peerId) seenPeers.add(entry.peerId);
      if (entry.deviceId) seenDevices.add(entry.deviceId);
    }

    return changed;
  }

  function getOccupiedPeerMap() {
    const map = {};
    for (const voz of ALL_CHANNELS) {
      map[voz] = vozesConectadas[voz] ? vozesConectadas[voz].peerId : null;
    }
    return map;
  }

  function getOccupiedDeviceMap() {
    const map = {};
    for (const voz of ALL_CHANNELS) {
      map[voz] = vozesConectadas[voz] ? vozesConectadas[voz].deviceId : null;
    }
    return map;
  }

  function isActivelyPlaying() {
    return Boolean(
      isPlaying && audioContext && playbackBuffer && audioContext.currentTime >= scheduledStartCtxTime
    );
  }

  function isCountdownPending() {
    return Boolean(
      isPlaying && audioContext && playbackBuffer && audioContext.currentTime < scheduledStartCtxTime
    );
  }

  function getPendingVoicesForCurrentSong() {
    if (!selectedSong) return [];
    const pending = [];
    for (const voz of ALL_CHANNELS) {
      const entry = vozesConectadas[voz];
      if (entry && entry.loadedMusicaId !== selectedSong.id) {
        pending.push(CHANNEL_LABELS[voz] || voz);
      }
    }
    return pending;
  }

  function renderSyncValidationBar() {
    if (!syncValidationBarEl) return;

    const hasOccupied = ALL_CHANNELS.some((voz) => Boolean(vozesConectadas[voz]));
    if (!selectedSong || !hasOccupied) {
      syncValidationBarEl.hidden = true;
      syncValidationBarEl.textContent = '';
      syncValidationBarEl.className = 'sync-validation-bar';
      return;
    }

    const pendingVoices = getPendingVoicesForCurrentSong();
    syncValidationBarEl.hidden = false;
    syncValidationBarEl.className = 'sync-validation-bar';

    if (pendingVoices.length > 0) {
      syncValidationBarEl.classList.add('is-warning');
      syncValidationBarEl.textContent = `⚠️ Aguardando ${pendingVoices.join(', ')} carregar a música atual...`;
    } else {
      syncValidationBarEl.classList.add('is-ready');
      syncValidationBarEl.textContent = vozesConectadas[PLAYBACK_CHANNEL]
        ? '✅ Cantores e Mesa de Som prontos na música atual!'
        : '✅ Todos os celulares prontos na música atual!';
    }
  }

  function renderSemaphore() {
    let occupiedCount = 0;
    for (const light of voiceLights) {
      const voz = light.dataset.voz;
      const entry = vozesConectadas[voz];
      const occupied = Boolean(entry);
      const muted = Boolean(vozesSilenciadas[voz]);
      if (occupied && VOICES.includes(voz)) {
        occupiedCount += 1;
      }

      light.classList.toggle('online', occupied);
      light.classList.toggle('muted', muted);

      const toggleBtn = light.querySelector('.voice-toggle-btn');
      const stateEl = light.querySelector('.light-state');
      const readyEl = light.querySelector('.voice-ready-badge');
      const iconEl = light.querySelector('.voice-mute-icon');
      const releaseBtn = light.querySelector('.voice-release-btn');

      const stateLabel = muted
        ? (occupied ? 'Silenciada' : 'Livre (Mudo)')
        : (occupied ? 'Ativa' : 'Livre');

      if (stateEl) {
        stateEl.textContent = stateLabel;
      }

      let readySuffix = '';
      if (readyEl) {
        if (occupied && selectedSong) {
          const isReady = entry.loadedMusicaId === selectedSong.id;
          readyEl.hidden = false;
          readyEl.className = `voice-ready-badge ${isReady ? 'is-ready' : 'is-loading'}`;
          readyEl.textContent = isReady ? '✅ Pronta' : '⏳ Baixando...';
          readyEl.title = isReady
            ? (voz === PLAYBACK_CHANNEL ? 'Playback pronto na Mesa de Som' : 'Música pronta neste celular')
            : (voz === PLAYBACK_CHANNEL ? 'Baixando playback na Mesa de Som...' : 'Baixando música neste celular...');
          readySuffix = isReady ? ' • Pronta' : ' • Baixando';
        } else {
          readyEl.hidden = true;
          readyEl.className = 'voice-ready-badge';
          readyEl.textContent = '';
        }
      }
      if (toggleBtn) {
        toggleBtn.title = `${CHANNEL_LABELS[voz] || voz} — ${stateLabel}${readySuffix} (clique p/ silenciar)`;
      }
      if (iconEl) {
        iconEl.hidden = false;
        iconEl.textContent = muted ? '🔇' : '🔊';
      }
      if (releaseBtn) {
        releaseBtn.hidden = !occupied;
      }
    }
    const mesaConnected = Boolean(vozesConectadas[PLAYBACK_CHANNEL]);
    connectedCountEl.textContent = mesaConnected
      ? `${occupiedCount}/${VOICES.length} + 🎹`
      : `${occupiedCount}/${VOICES.length}`;
    connectedCountEl.title = mesaConnected
      ? `${occupiedCount}/4 cantores + Mesa de Som conectada (${connections.size} conexões)`
      : `${connections.size} ${connections.size === 1 ? 'conexão ativa' : 'conexões ativas'}`;
    renderSyncValidationBar();
  }

  function toggleVoiceMute(voz) {
    if (!ALL_CHANNELS.includes(voz)) return;
    vozesSilenciadas[voz] = !vozesSilenciadas[voz];
    if (vozesConectadas[voz]) {
      vozesConectadas[voz].muted = vozesSilenciadas[voz];
    }
    renderSemaphore();

    const entry = vozesConectadas[voz];
    const conn = entry && entry.peerId ? connections.get(entry.peerId) : null;
    if (conn && conn.open) {
      conn.send({ acao: 'SET_MUTE', muted: vozesSilenciadas[voz] });
      if (!vozesSilenciadas[voz] && isActivelyPlaying()) {
        const currentOffset = getCurrentPlaybackPosition();
        conn.send({
          acao: 'HEARTBEAT',
          tocando: true,
          isPlaying: true,
          tempoAtual: currentOffset,
          currentOffset,
          serverTimestamp: Date.now(),
          musicaAtualId: selectedSong ? selectedSong.id : null,
          musicaAtualTitulo: selectedSong ? selectedSong.titulo : null,
        });
      }
    }
  }

  function releaseVoice(voz) {
    if (!ALL_CHANNELS.includes(voz)) return;
    const entry = vozesConectadas[voz];
    if (!entry) return;

    vozesConectadas[voz] = null;
    const conn = entry.peerId ? connections.get(entry.peerId) : null;
    if (conn && conn.open) {
      conn.send({ acao: 'VOZ_LIBERADA_PELO_DIRETOR', voz });
    }

    sanitizeVoiceRegistry();
    renderSemaphore();
    broadcast(buildVoiceStatePayload());
  }

  function buildCurrentSongData() {
    if (!selectedSong) return null;
    const audios = selectedSong.audios || {};
    return {
      id: selectedSong.id,
      titulo: selectedSong.titulo || '',
      letra: selectedSong.letra || '',
      offsets: buildOffsetsPayload(),
      audios: {
        playback: audios.playback ? buildAudioUrl(audios.playback) : '',
        tenor1: audios.tenor1 ? buildAudioUrl(audios.tenor1) : '',
        tenor2: audios.tenor2 ? buildAudioUrl(audios.tenor2) : '',
        baritono: audios.baritono ? buildAudioUrl(audios.baritono) : '',
        baixo: audios.baixo ? buildAudioUrl(audios.baixo) : '',
      },
    };
  }

  function buildSongPayloadForVoice(voz, musica, seqNum = null) {
    const audios = musica.audios || {};
    const voiceOffset = voz === PLAYBACK_CHANNEL
      ? 0
      : (typeof currentOffsets[voz] === 'number' && Number.isFinite(currentOffsets[voz])
        ? currentOffsets[voz]
        : 0);
    const payload = {
      acao: 'CARREGAR_MUSICA',
      musicaId: musica.id,
      titulo: musica.titulo,
      letra: musica.letra || '',
      audioUrl: buildAudioUrl(audios[voz]),
      voiceOffset,
      offsets: buildOffsetsPayload(),
      audios: {
        playback: audios.playback ? buildAudioUrl(audios.playback) : '',
        tenor1: audios.tenor1 ? buildAudioUrl(audios.tenor1) : '',
        tenor2: audios.tenor2 ? buildAudioUrl(audios.tenor2) : '',
        baritono: audios.baritono ? buildAudioUrl(audios.baritono) : '',
        baixo: audios.baixo ? buildAudioUrl(audios.baixo) : '',
      },
      isPlaying: isActivelyPlaying(),
      currentOffset: getCurrentPlaybackPosition(),
      serverTimestamp: Date.now(),
      muted: Boolean(vozesSilenciadas[voz]),
    };
    if (typeof seqNum === 'number') {
      payload.commandSeq = seqNum;
    }
    return payload;
  }

  function sendSongToPeer(conn, voz, musica, seqNum = null) {
    if (!conn || !conn.open || !musica || !musica.audios || !musica.audios[voz]) return;
    conn.send(buildSongPayloadForVoice(voz, musica, seqNum));
  }

  function buildVoiceStatePayload() {
    sanitizeVoiceRegistry();
    return {
      acao: 'ESTADO_VOZES',
      vozesOcupadas: getOccupiedPeerMap(),
      vozesDispositivos: getOccupiedDeviceMap(),
      isPlaying: isActivelyPlaying(),
      musicaAtualId: selectedSong ? selectedSong.id : null,
      musicaAtualTitulo: selectedSong ? selectedSong.titulo : null,
      musicaAtualDados: buildCurrentSongData(),
    };
  }

  function broadcastCurrentSongToSingers() {
    if (redundantSongTimer !== null) {
      clearTimeout(redundantSongTimer);
      redundantSongTimer = null;
    }
    if (!selectedSong) return;

    commandSeq += 1;
    const seq = commandSeq;
    const packetsToResend = [];

    for (const [peerId, conn] of connections.entries()) {
      const voz = getVoiceOfPeer(peerId);
      if (voz && conn && conn.open && authenticatedPeers.has(peerId) && selectedSong.audios && selectedSong.audios[voz]) {
        const packet = buildSongPayloadForVoice(voz, selectedSong, seq);
        conn.send(packet);
        packetsToResend.push({ conn, packet });
      }
    }

    if (packetsToResend.length > 0) {
      redundantSongTimer = setTimeout(() => {
        redundantSongTimer = null;
        for (const item of packetsToResend) {
          if (item.conn && item.conn.open) {
            item.conn.send(item.packet);
          }
        }
      }, 80);
    }
  }

  function handlePeerMessage(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    const msgDeviceId = typeof msg.deviceId === 'string' && msg.deviceId.trim()
      ? msg.deviceId.trim()
      : null;

    switch (msg.acao) {
      case 'SYNC_PING':
        if (!ensurePeerAuthenticated(conn, msg)) return;
        for (const voz of ALL_CHANNELS) {
          const entry = vozesConectadas[voz];
          if (entry && (entry.peerId === conn.peer || (msgDeviceId && entry.deviceId === msgDeviceId))) {
            entry.lastSeen = Date.now();
          }
        }
        conn.send({
          acao: 'SYNC_PONG',
          echoClientSentAt: msg.clientSentAt,
          serverTimestamp: Date.now(),
        });
        break;

      case 'PING':
        if (!ensurePeerAuthenticated(conn, msg)) return;
        for (const voz of ALL_CHANNELS) {
          const entry = vozesConectadas[voz];
          if (entry && (entry.peerId === conn.peer || (msgDeviceId && entry.deviceId === msgDeviceId))) {
            entry.lastSeen = Date.now();
          }
        }
        conn.send({
          acao: 'PONG',
          t0: msg.t0,
          serverTime: Date.now(),
        });
        break;

      case 'SELECIONAR_VOZ': {
        if (!ensurePeerAuthenticated(conn, msg)) return;
        const voz = msg.voz;
        if (!ALL_CHANNELS.includes(voz)) return;

        sanitizeVoiceRegistry();
        const existing = vozesConectadas[voz];
        const occupiedByDifferentPeer = existing &&
          existing.peerId !== conn.peer &&
          (!msgDeviceId || existing.deviceId !== msgDeviceId);

        if (occupiedByDifferentPeer) {
          conn.send({
            acao: 'VOZ_OCUPADA',
            voz,
            vozesOcupadas: getOccupiedPeerMap(),
            vozesDispositivos: getOccupiedDeviceMap(),
          });
          return;
        }

        // Remove este aparelho/peer de qualquer outra voz/canal antes de registrar no novo
        releaseVoicesByIdentity({ peerId: conn.peer, deviceId: msgDeviceId });
        vozesConectadas[voz] = {
          peerId: conn.peer,
          deviceId: msgDeviceId,
          lastSeen: Date.now(),
          muted: Boolean(vozesSilenciadas[voz]),
          loadedMusicaId: null,
        };

        sanitizeVoiceRegistry();
        renderSemaphore();
        broadcast(buildVoiceStatePayload());

        if (selectedSong) {
          sendSongToPeer(conn, voz, selectedSong);
        }
        break;
      }

      case 'SAIR_VOZ':
      case 'LIBERAR_VOZ': {
        const releasedSpecific = releaseVoicesByIdentity({
          peerId: conn.peer,
          deviceId: msgDeviceId,
          voz: msg.voz || null,
        });
        const releasedAny = releaseVoicesByIdentity({
          peerId: conn.peer,
          deviceId: msgDeviceId,
        });
        const sanitized = sanitizeVoiceRegistry();
        if (releasedSpecific || releasedAny || sanitized) {
          renderSemaphore();
          broadcast(buildVoiceStatePayload());
        }
        break;
      }

      case 'SONG_READY_ACK': {
        if (!authenticatedPeers.has(conn.peer) && !ensurePeerAuthenticated(conn, msg)) return;
        const targetVoz = msg.voz && ALL_CHANNELS.includes(msg.voz) ? msg.voz : getVoiceOfPeer(conn.peer);
        const entry = targetVoz ? vozesConectadas[targetVoz] : null;
        if (
          entry &&
          (entry.peerId === conn.peer || (msgDeviceId && entry.deviceId === msgDeviceId))
        ) {
          entry.peerId = conn.peer;
          if (msgDeviceId) entry.deviceId = msgDeviceId;
          entry.lastSeen = Date.now();
          entry.loadedMusicaId = msg.musicaId || null;
          renderSemaphore();
        }
        break;
      }

      case 'HEARTBEAT_ACK': {
        if ((!authenticatedPeers.has(conn.peer) || typeof msg.senha === 'string') && !ensurePeerAuthenticated(conn, msg)) {
          return;
        }
        if (typeof msg.clientSentAt === 'number') {
          peerClockMeta.set(conn.peer, {
            clientSentAt: msg.clientSentAt,
            serverReceivedAt: Date.now(),
          });
        }

        const ackVoz = msg.voz;
        const ackLoadedId = 'loadedMusicaId' in msg ? (msg.loadedMusicaId || null) : undefined;
        let stateChanged = false;
        let readinessChanged = false;

        if (!ackVoz || !ALL_CHANNELS.includes(ackVoz)) {
          // Aparelho está na Tela 1 (Lobby): remove de qualquer voz/canal fantasma
          if (releaseVoicesByIdentity({ peerId: conn.peer, deviceId: msgDeviceId })) {
            stateChanged = true;
          }
        } else {
          const currentEntry = vozesConectadas[ackVoz];
          if (
            currentEntry &&
            (currentEntry.peerId === conn.peer || (msgDeviceId && currentEntry.deviceId === msgDeviceId))
          ) {
            currentEntry.peerId = conn.peer;
            if (msgDeviceId) currentEntry.deviceId = msgDeviceId;
            currentEntry.lastSeen = Date.now();
            currentEntry.muted = Boolean(vozesSilenciadas[ackVoz]);
            if (ackLoadedId !== undefined && currentEntry.loadedMusicaId !== ackLoadedId) {
              currentEntry.loadedMusicaId = ackLoadedId;
              readinessChanged = true;
            }
          } else if (!currentEntry) {
            releaseVoicesByIdentity({ peerId: conn.peer, deviceId: msgDeviceId });
            vozesConectadas[ackVoz] = {
              peerId: conn.peer,
              deviceId: msgDeviceId,
              lastSeen: Date.now(),
              muted: Boolean(vozesSilenciadas[ackVoz]),
              loadedMusicaId: ackLoadedId || null,
            };
            stateChanged = true;
          }
        }

        if (sanitizeVoiceRegistry()) {
          stateChanged = true;
        }
        if (stateChanged) {
          renderSemaphore();
          broadcast(buildVoiceStatePayload());
        } else if (readinessChanged) {
          renderSemaphore();
        }
        break;
      }

      case 'SOLICITAR_MUSICA': {
        if (!ensurePeerAuthenticated(conn, msg)) return;
        const voz = getVoiceOfPeer(conn.peer);
        if (voz && selectedSong) {
          sendSongToPeer(conn, voz, selectedSong);
        }
        break;
      }

      case 'REMOTE_TRANSPORT': {
        if (!ensurePeerAuthenticated(conn, msg)) return;
        const senderChannel = getVoiceOfPeer(conn.peer);
        const mesaEntry = vozesConectadas[PLAYBACK_CHANNEL];
        const isMesaSender = senderChannel === PLAYBACK_CHANNEL
          || msg.voz === PLAYBACK_CHANNEL
          || (mesaEntry && (mesaEntry.peerId === conn.peer || (msgDeviceId && mesaEntry.deviceId === msgDeviceId)));
        if (!isMesaSender) break;

        if (mesaEntry && (mesaEntry.peerId === conn.peer || (msgDeviceId && mesaEntry.deviceId === msgDeviceId))) {
          mesaEntry.lastSeen = Date.now();
        }

        const comando = typeof msg.comando === 'string' ? msg.comando.trim().toUpperCase() : '';
        if (comando === 'PLAY') {
          if (!playbackBuffer) {
            setPlaybackStatus('🎹 Mesa de Som pediu Play, mas nenhuma música está carregada.', 'error');
          } else if (!isPlaying) {
            startSyncedPlayback(null, { skipPendingConfirm: true, triggeredBy: 'Mesa de Som' });
          }
        }
        break;
      }

      default:
        break;
    }
  }

  function cleanupPeerConnection(conn) {
    authenticatedPeers.delete(conn.peer);
    if (connections.get(conn.peer) === conn) {
      connections.delete(conn.peer);
    }
    peerClockMeta.delete(conn.peer);
    const released = releaseVoicesByIdentity({ peerId: conn.peer });
    const sanitized = sanitizeVoiceRegistry();
    renderSemaphore();
    if (released || sanitized) {
      broadcast(buildVoiceStatePayload());
    }
  }

  function initHostPeer() {
    if (typeof Peer === 'undefined') {
      setHostStatus('error', 'PeerJS ausente', false);
      return;
    }

    if (peer) {
      try {
        peer.destroy();
      } catch (_) {}
      peer = null;
    }

    connections.clear();
    peerClockMeta.clear();
    authenticatedPeers.clear();
    for (const voz of ALL_CHANNELS) {
      vozesConectadas[voz] = null;
    }
    renderSemaphore();
    setHostStatus('connecting', 'Iniciando Host...', false);

    peer = new Peer(HOST_ID);

    peer.on('open', () => {
      setHostStatus('online', 'Host Online', false);
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        connections.set(conn.peer, conn);
        renderSemaphore();
      });

      conn.on('data', (data) => handlePeerMessage(conn, data));
      conn.on('close', () => cleanupPeerConnection(conn));
      conn.on('error', () => cleanupPeerConnection(conn));
    });

    peer.on('disconnected', () => {
      setHostStatus('connecting', 'Reconectando Host...', true);
      if (peer && !peer.destroyed) {
        peer.reconnect();
      }
    });

    peer.on('error', (err) => {
      console.error('Erro no Host PeerJS:', err);
      const text = err && err.type === 'unavailable-id'
        ? 'ID em uso (feche outra aba)'
        : 'Host desconectado';
      setHostStatus('error', text, true);
    });
  }

  // =========================================================
  // ÁUDIO DO COMPUTADOR & SINCRONIZAÇÃO (ABA 1)
  // =========================================================
  function ensureAudioContext() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioCtx();
      gainNode = audioContext.createGain();
      gainNode.gain.setValueAtTime(currentVolume, audioContext.currentTime);
      gainNode.connect(audioContext.destination);
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }
  }

  function updatePcVolume(value) {
    currentVolume = Math.max(0, Math.min(1, Number(value)));
    pcVolumeValueEl.textContent = `${Math.round(currentVolume * 100)}%`;
    if (gainNode && audioContext) {
      gainNode.gain.setTargetAtTime(currentVolume, audioContext.currentTime, 0.015);
    }
  }

  function cancelTimersAndOverlay() {
    if (timerRafId !== null) {
      cancelAnimationFrame(timerRafId);
      timerRafId = null;
    }
    if (countdownRafId !== null) {
      cancelAnimationFrame(countdownRafId);
      countdownRafId = null;
    }
    lastCountdownDigit = null;
    countdownOverlay.hidden = true;
  }

  function stopContinuousHeartbeat() {
    if (heartbeatInterval !== null) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
  }

  function startContinuousHeartbeat() {
    stopContinuousHeartbeat();
    heartbeatInterval = setInterval(() => {
      if (sanitizeVoiceRegistry()) {
        renderSemaphore();
        broadcast(buildVoiceStatePayload());
      }

      if (connections.size === 0) return;

      const activelyPlaying = isActivelyPlaying();
      const countdownPending = isCountdownPending();
      const currentOffset = getCurrentPlaybackPosition();
      const now = Date.now();

      const basePayload = {
        acao: 'HEARTBEAT',
        tocando: activelyPlaying,
        isPlaying: activelyPlaying,
        inCountdown: countdownPending,
        tempoAtual: currentOffset,
        currentOffset,
        serverTimestamp: now,
        musicaAtualId: selectedSong ? selectedSong.id : null,
        musicaAtualTitulo: selectedSong ? selectedSong.titulo : null,
        musicaAtualDados: buildCurrentSongData(),
        commandSeq,
      };

      for (const [peerId, conn] of connections.entries()) {
        if (!conn || !conn.open || !authenticatedPeers.has(peerId)) continue;
        const clockMeta = peerClockMeta.get(peerId);
        if (clockMeta) {
          peerClockMeta.delete(peerId);
          conn.send({
            ...basePayload,
            echoClientSentAt: clockMeta.clientSentAt,
            echoServerReceivedAt: clockMeta.serverReceivedAt,
          });
        } else {
          conn.send(basePayload);
        }
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  async function copyTextToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand('copy');
      } catch (_) {}
      document.body.removeChild(temp);
    }
  }

  async function copyWhatsappInvite(isMesa = false) {
    const baseUrl = getPagesBaseUrl().replace(/\/+$/, '');
    const roomQuery = `sala=${encodeURIComponent(HOST_ID)}&senha=${encodeURIComponent(roomPassword)}`;
    const targetUrl = isMesa
      ? `${baseUrl}/?modo=mesa&${roomQuery}`
      : `${baseUrl}/?${roomQuery}`;

    const headerLine = isMesa
      ? '🎹 *Quarteto Sync — Sonoplastia / Mesa de Som*'
      : '🎶 *Quarteto Sync — Ensaio / Culto Ao Vivo*';

    const inviteMessage = [
      headerLine,
      `🔗 Acesse: ${targetUrl}`,
      `🏠 Sala: *${HOST_ID}*`,
      `🔑 Senha: *${roomPassword}*`,
    ].join('\n');

    await copyTextToClipboard(inviteMessage);

    const targetBtn = isMesa ? btnCopyMesa : btnCopyCantores;
    if (targetBtn) {
      const originalText = targetBtn.textContent;
      targetBtn.textContent = '✅ Copiado!';
      setTimeout(() => {
        if (targetBtn) {
          targetBtn.textContent = originalText;
        }
      }, 2200);
    }
    setPlaybackStatus(
      isMesa
        ? `Convite da Sonoplastia copiado (Sala ${HOST_ID} • Senha ${roomPassword}).`
        : `Convite dos Cantores copiado (Sala ${HOST_ID} • Senha ${roomPassword}).`,
      'ready'
    );
  }

  async function sendManualSyncPulse() {
    if (sanitizeVoiceRegistry()) {
      renderSemaphore();
    }
    broadcast(buildVoiceStatePayload());

    ensureAudioContext();
    if (audioContext && audioContext.state === 'suspended') {
      try {
        await audioContext.resume();
      } catch (_) {}
    }

    const targetTimestamp = Date.now() + COUNTDOWN_MS;
    broadcastCommand({
      acao: 'SYNC_PULSE_TEST',
      targetTimestamp,
    });

    if (audioContext) {
      const delaySec = Math.max(0, (targetTimestamp - Date.now()) / 1000);
      const baseCtxTime = audioContext.currentTime + delaySec;
      for (let i = 0; i < 4; i += 1) {
        const beepTime = baseCtxTime + (i * 0.6);
        const osc = audioContext.createOscillator();
        const beepGain = audioContext.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, beepTime);

        beepGain.gain.setValueAtTime(0.0001, beepTime);
        beepGain.gain.exponentialRampToValueAtTime(0.35, beepTime + 0.005);
        beepGain.gain.exponentialRampToValueAtTime(0.0001, beepTime + 0.06);

        osc.connect(beepGain);
        beepGain.connect(audioContext.destination);
        osc.start(beepTime);
        osc.stop(beepTime + 0.07);
        osc.onended = () => {
          try {
            osc.disconnect();
            beepGain.disconnect();
          } catch (_) {}
        };
      }
    }

    const count = connections.size;
    setPlaybackStatus(
      count > 0
        ? `🔔 Teste de Pulso (4 bips em 2s) enviado para ${count} ${count === 1 ? 'aparelho' : 'aparelhos'}!`
        : '🔔 Teste de Pulso disparado no PC (nenhum celular conectado ainda).',
      count > 0 ? 'ready' : ''
    );
  }

  function stopLocalSource() {
    if (!currentSource) return;
    const sourceToStop = currentSource;
    currentSource = null;
    sourceToStop.onended = null;
    try {
      sourceToStop.stop(0);
    } catch (_) {}
    try {
      sourceToStop.disconnect();
    } catch (_) {}
  }

  function getCurrentPlaybackPosition() {
    if (!playbackBuffer) return 0;
    if (!isPlaying || !audioContext || audioContext.currentTime < scheduledStartCtxTime) {
      return Math.min(playbackBuffer.duration, Math.max(0, tempoAtualSegundos));
    }
    return Math.min(
      playbackBuffer.duration,
      Math.max(0, audioContext.currentTime - playbackStartCtxTime)
    );
  }

  function syncScrubberUI(currentSec, durationSec, force = false) {
    const safeDuration = Math.max(0, durationSec || 0);
    const clampedPos = safeDuration > 0
      ? Math.min(safeDuration, Math.max(0, currentSec || 0))
      : 0;

    playbackCurrentTimeEl.textContent = formatTime(clampedPos);
    playbackDurationEl.textContent = formatTime(safeDuration);
    playbackScrubber.disabled = !playbackBuffer;
    playbackScrubber.max = safeDuration > 0 ? String(Number(safeDuration.toFixed(1))) : '100';

    if (!isScrubbing || force) {
      playbackScrubber.value = String(Number(clampedPos.toFixed(1)));
      const pct = safeDuration > 0 ? (clampedPos / safeDuration) * 100 : 0;
      playbackScrubber.style.setProperty('--scrubber-pct', `${pct.toFixed(2)}%`);
    }
  }

  function renderScrubberTicks() {
    scrubberTicksEl.innerHTML = '';
    if (!selectedSong || !Array.isArray(selectedSong.trechos) || !playbackBuffer || playbackBuffer.duration <= 0) {
      return;
    }

    const duration = playbackBuffer.duration;
    for (const trecho of selectedSong.trechos) {
      const tempo = Number(trecho.tempo);
      if (!Number.isFinite(tempo) || tempo < 0 || tempo > duration) continue;
      const pct = (Math.min(1, Math.max(0, tempo / duration)) * 100).toFixed(2);
      const tick = document.createElement('span');
      tick.className = 'scrubber-tick';
      tick.style.left = `${pct}%`;
      tick.title = `${trecho.nome} (${formatTime(tempo)})`;
      scrubberTicksEl.appendChild(tick);
    }
  }

  function updateTransportUI() {
    const duration = playbackBuffer ? playbackBuffer.duration : 0;
    const pos = playbackBuffer ? getCurrentPlaybackPosition() : 0;
    syncScrubberUI(pos, duration);

    btnPlay.textContent = !isPlaying && tempoAtualSegundos > 0
      ? '▶ CONTINUAR AO VIVO (2, 1)'
      : '▶ LIBERAR AO VIVO (2, 1)';
    btnPlay.title = !isPlaying && tempoAtualSegundos > 0
      ? 'Continuar ensaio ao vivo nos celulares + caixa (2, 1)'
      : 'Liberar som ao vivo para celulares + caixa (2, 1)';

    btnPlay.disabled = !playbackBuffer;
    btnPause.disabled = !playbackBuffer || !isPlaying;
    btnReset.disabled = !playbackBuffer;
    if (typeof syncTeleprompterTransportButtons === 'function') {
      syncTeleprompterTransportButtons();
    }
  }

  function stopLocalPlayback(preserveOffset = false) {
    cancelTimersAndOverlay();
    stopLocalSource();
    isPlaying = false;
    scheduledStartCtxTime = 0;
    playbackStartCtxTime = 0;
    if (!preserveOffset) {
      tempoAtualSegundos = 0;
    }
    updateTransportUI();
    if (typeof updatePreviewTimeDisplay === 'function') {
      updatePreviewTimeDisplay();
    }
    if (typeof renderAllWaveforms === 'function') {
      renderAllWaveforms();
    }
  }

  function updatePlaybackTimerLoop() {
    if (!isPlaying || !audioContext || !playbackBuffer) return;

    if (audioContext.currentTime >= scheduledStartCtxTime) {
      tempoAtualSegundos = Math.min(
        playbackBuffer.duration,
        Math.max(0, audioContext.currentTime - playbackStartCtxTime)
      );
      if (!isScrubbing && !activeTimelineScrub) {
        syncScrubberUI(tempoAtualSegundos, playbackBuffer.duration);
      }
      if (!activeTimelineScrub && typeof autoFollowWaveformWindow === 'function') {
        autoFollowWaveformWindow(tempoAtualSegundos);
      }
      if (!activeTimelineScrub && typeof updatePreviewTimeDisplay === 'function') {
        updatePreviewTimeDisplay();
      }
      if (typeof renderAllWaveforms === 'function') {
        renderAllWaveforms();
      }
    }

    timerRafId = requestAnimationFrame(updatePlaybackTimerLoop);
  }

  function renderCountdownLoop(targetTimestamp) {
    const remainingMs = targetTimestamp - Date.now();
    if (remainingMs <= 0) {
      countdownOverlay.hidden = true;
      countdownRafId = null;
      lastCountdownDigit = null;
      setPlaybackStatus('Tocando Playback sincronizado!', 'playing');
      return;
    }

    const digit = Math.max(1, Math.min(2, Math.ceil(remainingMs / 1000)));
    countdownOverlay.hidden = false;

    if (digit !== lastCountdownDigit) {
      lastCountdownDigit = digit;
      countdownNumberEl.textContent = String(digit);
      countdownNumberEl.classList.remove('countdown-pop');
      void countdownNumberEl.offsetWidth;
      countdownNumberEl.classList.add('countdown-pop');
    }

    countdownRafId = requestAnimationFrame(() => renderCountdownLoop(targetTimestamp));
  }

  async function startSyncedPlayback(customOffset = null, options = {}) {
    if (!playbackBuffer) return;

    const { skipPendingConfirm = false, triggeredBy = null } = options || {};
    const pendingVoices = getPendingVoicesForCurrentSong();
    if (
      !skipPendingConfirm &&
      pendingVoices.length > 0 &&
      !window.confirm('Nem todos os celulares terminaram de baixar a nova música. Deseja liberar mesmo assim?')
    ) {
      return;
    }

    ensureAudioContext();
    if (audioContext.state === 'suspended') {
      try {
        await audioContext.resume();
      } catch (_) {}
      if (!playbackBuffer) return;
    }

    if (typeof customOffset === 'number' && Number.isFinite(customOffset)) {
      tempoAtualSegundos = Math.min(playbackBuffer.duration, Math.max(0, customOffset));
    }
    if (tempoAtualSegundos >= playbackBuffer.duration - 0.1) {
      tempoAtualSegundos = 0;
    }

    const offsetSegundos = tempoAtualSegundos;
    stopAlignPreview(false);
    stopLocalPlayback(true);
    tempoAtualSegundos = offsetSegundos;
    autoFollowWaveformWindow(offsetSegundos);
    renderAllWaveforms();

    const leadMs = COUNTDOWN_MS;
    const targetTimestamp = Date.now() + leadMs;
    broadcastCommand({
      acao: 'START_COUNTDOWN',
      targetTimestamp,
      offsetSegundos,
      musicaId: selectedSong ? selectedSong.id : null,
    });

    const nowBeforeSchedule = Date.now();
    const delaySeconds = Math.max(0, (targetTimestamp - nowBeforeSchedule) / 1000);
    const startCtxTime = audioContext.currentTime + delaySeconds;

    const source = audioContext.createBufferSource();
    source.buffer = playbackBuffer;
    source.connect(gainNode);

    currentSource = source;
    scheduledStartCtxTime = startCtxTime;
    playbackStartCtxTime = startCtxTime - offsetSegundos;
    isPlaying = true;
    updateTransportUI();

    source.onended = () => {
      if (currentSource === source) {
        stopLocalPlayback(false);
        setPlaybackStatus('Música finalizada.', 'ready');
      }
    };

    source.start(startCtxTime, offsetSegundos);
    const triggerSuffix = triggeredBy ? ` (${triggeredBy})` : '';
    setPlaybackStatus(
      offsetSegundos > 0
        ? `Contagem regressiva a partir de ${formatTime(offsetSegundos)}${triggerSuffix}...`
        : `Contagem regressiva 2, 1${triggerSuffix}...`,
      'ready'
    );
    renderCountdownLoop(targetTimestamp);
    updatePlaybackTimerLoop();
  }

  async function jumpSyncedPlayback(targetOffsetSec) {
    if (!playbackBuffer) return;
    const wasAlreadyPlaying = isPlaying;
    ensureAudioContext();
    if (audioContext.state === 'suspended') {
      try {
        await audioContext.resume();
      } catch (_) {}
      if (!playbackBuffer) return;
    }

    const offsetSegundos = Math.min(playbackBuffer.duration, Math.max(0, Number(targetOffsetSec) || 0));
    if (offsetSegundos >= playbackBuffer.duration - 0.1) {
      stopLocalPlayback(false);
      setPlaybackStatus('Fim da música.', 'ready');
      return;
    }

    stopAlignPreview(false);
    stopLocalPlayback(true);
    tempoAtualSegundos = offsetSegundos;
    autoFollowWaveformWindow(offsetSegundos);
    renderAllWaveforms();

    const instantLeadMs = 280;
    const leadMs = wasAlreadyPlaying ? instantLeadMs : COUNTDOWN_MS;
    const targetTimestamp = Date.now() + leadMs;

    if (wasAlreadyPlaying) {
      countdownOverlay.hidden = true;
      broadcastCommand({
        acao: 'SEEK',
        tempo: offsetSegundos,
        tempoAtual: offsetSegundos,
        targetTimestamp,
        musicaId: selectedSong ? selectedSong.id : null,
      });
    } else {
      broadcastCommand({
        acao: 'JUMP_NOW',
        targetTimestamp,
        offsetSegundos,
        musicaId: selectedSong ? selectedSong.id : null,
      });
    }

    const nowBeforeSchedule = Date.now();
    const delaySeconds = Math.max(0, (targetTimestamp - nowBeforeSchedule) / 1000);
    const startCtxTime = audioContext.currentTime + delaySeconds;

    const source = audioContext.createBufferSource();
    source.buffer = playbackBuffer;
    source.connect(gainNode);

    currentSource = source;
    scheduledStartCtxTime = startCtxTime;
    playbackStartCtxTime = startCtxTime - offsetSegundos;
    isPlaying = true;
    updateTransportUI();

    source.onended = () => {
      if (currentSource === source) {
        stopLocalPlayback(false);
        setPlaybackStatus('Música finalizada.', 'ready');
      }
    };

    source.start(startCtxTime, offsetSegundos);
    if (wasAlreadyPlaying) {
      setPlaybackStatus(`⚡ Saltado instantaneamente para ${formatTime(offsetSegundos)}!`, 'playing');
    } else {
      setPlaybackStatus(`Contagem regressiva para ${formatTime(offsetSegundos)}...`, 'ready');
      renderCountdownLoop(targetTimestamp);
    }
    updatePlaybackTimerLoop();
  }

  function pauseAllPlayback() {
    const offset = getCurrentPlaybackPosition();
    tempoAtualSegundos = offset;
    stopLocalPlayback(true);
    broadcastCommand({ acao: 'PAUSE', tempoAtual: offset });
    setPlaybackStatus(`Pausado em ${formatTime(offset)}.`, '');
  }

  function resetPlaybackToStart() {
    tempoAtualSegundos = 0;
    stopLocalPlayback(false);
    broadcastCommand({ acao: 'STOP_AND_RESET', tempoAtual: 0 });
    setPlaybackStatus('Zerado no início (00:00).', 'ready');
  }

  // =========================================================
  // TRECHOS / MARCADORES NA NUVEM (GITHUB CONTENTS API)
  // =========================================================
  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary);
  }

  function base64ToUtf8(base64Str) {
    const clean = (base64Str || '').replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function parseTimeToSeconds(rawValue) {
    const text = String(rawValue || '').trim().replace(',', '.');
    if (!text) return null;

    if (text.includes(':')) {
      const parts = text.split(':').map((part) => part.trim());
      if (parts.some((p) => p === '' || Number.isNaN(Number(p)) || Number(p) < 0)) {
        return null;
      }
      if (parts.length === 2) {
        return (Number(parts[0]) * 60) + Number(parts[1]);
      }
      if (parts.length === 3) {
        return (Number(parts[0]) * 3600) + (Number(parts[1]) * 60) + Number(parts[2]);
      }
      return null;
    }

    const numeric = Number(text);
    return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
  }

  function setMarkersStatus(text, state = '') {
    markersStatusEl.textContent = text;
    markersStatusEl.className = 'muted-tag';
    if (state) {
      markersStatusEl.classList.add(state);
    }
  }

  function setMarkerFormEnabled(enabled) {
    inputMarkerName.disabled = !enabled;
    inputMarkerTime.disabled = !enabled;
    btnCaptureTime.disabled = !enabled;
    btnSaveMarker.disabled = !enabled;
  }

  function renderMarkers() {
    markersListEl.innerHTML = '';

    if (!selectedSong) {
      setMarkerFormEnabled(false);
      renderScrubberTicks();
      renderAlignSnippetSelect();
      const emptyEl = document.createElement('p');
      emptyEl.className = 'markers-empty';
      emptyEl.textContent = 'Selecione uma música para usar marcadores.';
      markersListEl.appendChild(emptyEl);
      return;
    }

    setMarkerFormEnabled(!isSavingMarkers);
    renderScrubberTicks();
    renderAlignSnippetSelect();

    const trechos = Array.isArray(selectedSong.trechos)
      ? [...selectedSong.trechos].sort((a, b) => Number(a.tempo) - Number(b.tempo))
      : [];

    if (!trechos.length) {
      const emptyEl = document.createElement('p');
      emptyEl.className = 'markers-empty';
      emptyEl.textContent = 'Nenhum trecho salvo para esta música ainda.';
      markersListEl.appendChild(emptyEl);
      return;
    }

    trechos.forEach((trecho, index) => {
      const chip = document.createElement('div');
      chip.className = 'marker-chip';

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'marker-play-btn';
      playBtn.disabled = !playbackBuffer || isSavingMarkers;
      playBtn.textContent = `🎯 ${trecho.nome} (${formatTime(trecho.tempo)})`;
      playBtn.title = `Pular direto para ${formatTime(trecho.tempo)}`;
      playBtn.addEventListener('click', () => {
        const targetSec = Number(trecho.tempo) || 0;
        alignGuideTimeSec = Number(Math.max(0, targetSec).toFixed(2));
        alignViewStartSec = clampAlignViewStart(Math.max(0, targetSec - (getAlignVisibleSec() * 0.15)));
        syncAlignPanControlsOnly();
        updateAlignUI();
        renderAllWaveforms();

        if (previewIsPlaying && previewVoice) {
          startAlignPreview(previewVoice, targetSec);
        } else {
          jumpSyncedPlayback(targetSec, 300);
        }
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'marker-delete-btn';
      delBtn.disabled = isSavingMarkers;
      delBtn.textContent = '×';
      delBtn.title = `Excluir trecho ${trecho.nome}`;
      delBtn.setAttribute('aria-label', `Excluir trecho ${trecho.nome}`);
      delBtn.addEventListener('click', () => {
        const nextTrechos = trechos.filter((_, i) => i !== index);
        saveSongTrechosToGitHub(
          selectedSong.id,
          nextTrechos,
          `chore: remove trecho ${trecho.nome}`
        );
      });

      chip.appendChild(playBtn);
      chip.appendChild(delBtn);
      markersListEl.appendChild(chip);
    });
  }

  async function mutateRepertorioInGitHub(commitMessage, mutatorFn) {
    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      throw new Error('MISSING_CONFIG');
    }

    const apiUrl = `https://api.github.com/repos/${parsedRepo.full}/contents/docs/repertorio.json`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${config.githubToken}`,
    };

    const getRes = await fetch(apiUrl, { headers, cache: 'no-store' });
    if (!getRes.ok) {
      const errText = await getRes.text();
      throw new Error(`GET ${getRes.status}: ${errText}`);
    }

    const fileData = await getRes.json();
    const decodedJson = base64ToUtf8(fileData.content);
    const remoteList = JSON.parse(decodedJson);

    if (!Array.isArray(remoteList)) {
      throw new Error('repertorio.json inválido no repositório.');
    }

    const nextList = mutatorFn([...remoteList]);
    const updatedContent = `${JSON.stringify(nextList, null, 2)}\n`;

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: commitMessage,
        content: utf8ToBase64(updatedContent),
        sha: fileData.sha,
      }),
    });

    if (!putRes.ok) {
      const errText = await putRes.text();
      throw new Error(`PUT ${putRes.status}: ${errText}`);
    }

    return { nextList, parsedRepo, headers };
  }

  async function deleteFileInGitHubIfExists(repoFull, headers, filePath, commitMessage) {
    const cleanPath = String(filePath || '').replace(/^\/+/, '');
    if (!cleanPath) return;

    const apiUrl = `https://api.github.com/repos/${repoFull}/contents/${cleanPath}`;
    const getRes = await fetch(apiUrl, { headers, cache: 'no-store' });
    if (getRes.status === 404 || !getRes.ok) {
      return;
    }

    const fileData = await getRes.json();
    if (!fileData || !fileData.sha) return;

    await fetch(apiUrl, {
      method: 'DELETE',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: commitMessage,
        sha: fileData.sha,
      }),
    });
  }

  async function saveSongTrechosToGitHub(songId, nextTrechos, commitMessage) {
    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      setMarkersStatus('Configure o Token no menu Configurações.', 'error');
      switchTab('config');
      return false;
    }

    isSavingMarkers = true;
    renderMarkers();
    setMarkersStatus('Salvando na nuvem...', '');

    try {
      let updatedIndex = -1;
      const { nextList } = await mutateRepertorioInGitHub(commitMessage, (remoteList) => {
        const targetIndex = remoteList.findIndex((item) => item.id === songId);
        if (targetIndex === -1) {
          throw new Error('Música não encontrada no repertório remoto.');
        }
        updatedIndex = targetIndex;
        const sortedTrechos = [...nextTrechos].sort((a, b) => Number(a.tempo) - Number(b.tempo));
        remoteList[targetIndex] = {
          ...remoteList[targetIndex],
          trechos: sortedTrechos,
        };
        return remoteList;
      });

      repertorio = nextList;
      if (selectedSong && selectedSong.id === songId && updatedIndex !== -1) {
        selectedSong = nextList[updatedIndex];
      }

      isSavingMarkers = false;
      renderSongsList();
      renderMarkers();
      setMarkersStatus('Salvo na nuvem!', 'ok');
      setTimeout(() => {
        if (markersStatusEl.textContent === 'Salvo na nuvem!') {
          setMarkersStatus('');
        }
      }, 3000);
      return true;
    } catch (err) {
      console.error('Erro ao salvar trechos no GitHub:', err);
      isSavingMarkers = false;
      renderMarkers();
      setMarkersStatus('Erro ao salvar no GitHub.', 'error');
      return false;
    }
  }

  function handleCaptureMarkerTime() {
    if (!playbackBuffer) {
      setMarkersStatus('Aguarde o áudio carregar.', 'error');
      return;
    }
    const pos = getCurrentPlaybackPosition();
    const formatted = formatTime(pos);
    lastCapturedFormatted = formatted;
    lastCapturedSeconds = Number(pos.toFixed(1));
    inputMarkerTime.value = formatted;
    setMarkersStatus(`Tempo capturado (${formatted}).`, '');
  }

  async function handleMarkerSubmit(event) {
    event.preventDefault();
    if (!selectedSong || isSavingMarkers) return;

    const nome = inputMarkerName.value.trim();
    const rawTime = inputMarkerTime.value.trim();

    if (!nome) {
      setMarkersStatus('Informe o nome do trecho.', 'error');
      return;
    }

    let tempo = null;
    if (lastCapturedSeconds !== null && rawTime === lastCapturedFormatted) {
      tempo = lastCapturedSeconds;
    } else {
      tempo = parseTimeToSeconds(rawTime);
    }

    if (tempo === null) {
      setMarkersStatus('Tempo inválido. Use MM:SS.', 'error');
      return;
    }

    if (playbackBuffer && tempo >= playbackBuffer.duration) {
      setMarkersStatus('Tempo maior que a duração da música.', 'error');
      return;
    }

    const existing = Array.isArray(selectedSong.trechos) ? selectedSong.trechos : [];
    const nextTrechos = [...existing, { nome, tempo: Number(tempo.toFixed(1)) }];
    const saved = await saveSongTrechosToGitHub(
      selectedSong.id,
      nextTrechos,
      `chore: adiciona trecho ${nome}`
    );

    if (saved) {
      inputMarkerName.value = '';
      inputMarkerTime.value = '';
      lastCapturedFormatted = '';
      lastCapturedSeconds = null;
    }
  }

  // =========================================================
  // CACHE DE ÁUDIO E ESTÚDIO VISUAL POR FORMA DE ONDA
  // =========================================================
  async function fetchAudioArrayBufferCached(audioUrl) {
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        const cached = await cache.match(audioUrl);
        if (cached && cached.ok) {
          return await cached.arrayBuffer();
        }
      } catch (_) {}
    }

    const response = await fetch(audioUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        await cache.put(audioUrl, response.clone());
      } catch (_) {}
    }

    return await response.arrayBuffer();
  }

  async function evictSongAudioCache(musica) {
    if (!musica || typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const relList = musica.audios
        ? Object.values(musica.audios).filter(Boolean)
        : [
            `audios/${musica.id}_playback.webm`,
            `audios/${musica.id}_tenor1.webm`,
            `audios/${musica.id}_tenor2.webm`,
            `audios/${musica.id}_baritono.webm`,
            `audios/${musica.id}_baixo.webm`,
            `audios/${musica.id}_playback.mp3`,
            `audios/${musica.id}_tenor1.mp3`,
            `audios/${musica.id}_tenor2.mp3`,
            `audios/${musica.id}_baritono.mp3`,
            `audios/${musica.id}_baixo.mp3`,
          ];
      for (const rel of relList) {
        await cache.delete(buildAudioUrl(rel));
      }
    } catch (_) {}
  }

  function getAudioFormatLabel(audioPath) {
    if (typeof audioPath !== 'string' || !audioPath.trim()) {
      return '—';
    }
    const cleanPath = audioPath.trim().split(/[?#]/)[0];
    const match = cleanPath.match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toUpperCase() : '—';
  }

  function applyFormatBadgeStyle(el, label) {
    if (!el) return;
    el.textContent = label;
    el.className = 'audio-format-badge';
    if (label === 'WEBM') {
      el.classList.add('fmt-webm');
    } else if (label === 'MP3') {
      el.classList.add('fmt-mp3');
    } else if (label !== '—') {
      el.classList.add('fmt-other');
    }
    el.title = label === '—' ? 'Sem áudio' : `Formato do arquivo: ${label}`;
  }

  function updateAudioFormatBadges(musica = selectedSong) {
    const audios = musica && musica.audios ? musica.audios : {};
    applyFormatBadgeStyle(badgeFmtPlaybackEl, getAudioFormatLabel(audios.playback));
    for (const badgeEl of voiceFormatBadgeEls) {
      const voz = badgeEl.dataset.fmtVoice;
      applyFormatBadgeStyle(badgeEl, getAudioFormatLabel(voz ? audios[voz] : ''));
    }
  }

  function normalizeOffsetsMap(raw) {
    const clean = { tenor1: 0, tenor2: 0, baritono: 0, baixo: 0 };
    if (!raw || typeof raw !== 'object') return clean;
    for (const voz of VOICES) {
      const val = Number(raw[voz]);
      if (Number.isFinite(val)) {
        const rounded = Number(Math.max(-60, Math.min(60, val)).toFixed(2));
        clean[voz] = Math.abs(rounded) < 0.005 ? 0 : rounded;
      }
    }
    return clean;
  }

  function buildOffsetsPayload(source = currentOffsets) {
    return {
      tenor1: source.tenor1 || 0,
      tenor2: source.tenor2 || 0,
      baritono: source.baritono || 0,
      baixo: source.baixo || 0,
    };
  }

  function formatOffsetInputValue(val) {
    const num = Number(val) || 0;
    const clean = Math.abs(num) < 0.005 ? 0 : num;
    return `${clean >= 0 ? '+' : ''}${clean.toFixed(2)}s`;
  }

  function parseOffsetInputValue(raw) {
    const cleaned = String(raw || '')
      .trim()
      .replace(/s$/i, '')
      .replace(/\s+/g, '')
      .replace(',', '.');
    if (!cleaned || cleaned === '+' || cleaned === '-' || cleaned === '.' || cleaned === '+.' || cleaned === '-.') {
      return null;
    }
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function areOffsetsEqual(a, b) {
    const normA = normalizeOffsetsMap(a);
    const normB = normalizeOffsetsMap(b);
    return VOICES.every((voz) => Math.abs(normA[voz] - normB[voz]) < 0.005);
  }

  function clearOffsetSaveSuccessState() {
    offsetSaveSuccess = false;
    if (offsetSaveSuccessTimer !== null) {
      clearTimeout(offsetSaveSuccessTimer);
      offsetSaveSuccessTimer = null;
    }
  }

  function cancelScheduledAutoSaveOffsets() {
    if (autoSaveOffsetsTimer !== null) {
      clearTimeout(autoSaveOffsetsTimer);
      autoSaveOffsetsTimer = null;
    }
    autoSavePending = false;
    pendingAutoSaveAfterCurrent = false;
  }

  function scheduleAutoSaveOffsetsToGitHub() {
    if (!selectedSong || !hasUnsavedOffsets) {
      cancelScheduledAutoSaveOffsets();
      return;
    }
    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      return;
    }

    const scheduledSongId = selectedSong.id;
    if (autoSaveOffsetsTimer !== null) {
      clearTimeout(autoSaveOffsetsTimer);
    }
    autoSavePending = true;
    updateAlignUI();

    autoSaveOffsetsTimer = setTimeout(() => {
      autoSaveOffsetsTimer = null;
      autoSavePending = false;
      if (!selectedSong || selectedSong.id !== scheduledSongId || !hasUnsavedOffsets) {
        updateAlignUI();
        return;
      }
      if (isSavingOffsets) {
        pendingAutoSaveAfterCurrent = true;
        updateAlignUI();
        return;
      }
      saveOffsetsToGitHub({ isAuto: true });
    }, AUTO_SAVE_OFFSETS_DELAY_MS);
  }

  async function loadLocalOffsetsCache() {
    const readFallback = () => {
      try {
        const raw = localStorage.getItem(LOCAL_OFFSETS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (_) {}
      return {};
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try {
        const stored = await new Promise((resolve) => {
          chrome.storage.local.get({ [LOCAL_OFFSETS_STORAGE_KEY]: null }, (items) => {
            resolve(items ? items[LOCAL_OFFSETS_STORAGE_KEY] : null);
          });
        });
        if (stored && typeof stored === 'object') {
          localOffsetsCache = stored;
          return localOffsetsCache;
        }
      } catch (_) {}
    }

    localOffsetsCache = readFallback();
    return localOffsetsCache;
  }

  function persistLocalOffsetsForSong(songId, offsetsObj, syncedToCloud = false) {
    if (!songId) return;
    localOffsetsCache[songId] = {
      offsets: normalizeOffsetsMap(offsetsObj),
      updatedAt: Date.now(),
      syncedToCloud: Boolean(syncedToCloud),
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try {
        chrome.storage.local.set({ [LOCAL_OFFSETS_STORAGE_KEY]: localOffsetsCache });
      } catch (_) {}
    }
    try {
      localStorage.setItem(LOCAL_OFFSETS_STORAGE_KEY, JSON.stringify(localOffsetsCache));
    } catch (_) {}
  }

  function applyLocalOffsetsCacheToRepertorio(list) {
    if (!Array.isArray(list)) return list;
    const now = Date.now();
    for (const item of list) {
      if (!item || !item.id) continue;
      const cached = localOffsetsCache[item.id];
      if (!cached || !cached.offsets) continue;
      const isRecentCloudSync = cached.syncedToCloud && (now - (cached.updatedAt || 0) < 120000);
      if (!cached.syncedToCloud || isRecentCloudSync) {
        item.offsets = normalizeOffsetsMap(cached.offsets);
      }
    }
    return list;
  }

  function formatGuideTime(seconds) {
    const safe = Math.max(0, Number(seconds) || 0);
    const mins = Math.floor(safe / 60);
    const rem = safe - (mins * 60);
    const whole = Math.floor(rem);
    const tenths = Math.floor((rem - whole) * 10);
    return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
  }

  function setAlignFeedback(text, state = '') {
    if (!alignFeedbackEl) return;
    alignFeedbackEl.textContent = text;
    alignFeedbackEl.className = 'align-feedback';
    if (state) {
      alignFeedbackEl.classList.add(state);
    }
  }

  function getAlignVisibleSec() {
    return WAVEFORM_WINDOW_SEC / Math.max(1, alignZoom);
  }

  function getAlignTotalDurationSec() {
    const pbDur = playbackBuffer && Number.isFinite(playbackBuffer.duration)
      ? playbackBuffer.duration
      : 0;
    return Math.max(WAVEFORM_WINDOW_SEC, pbDur);
  }

  function clampAlignViewStart(startSec) {
    const maxStart = Math.max(0, getAlignTotalDurationSec() - getAlignVisibleSec());
    return Math.max(0, Math.min(maxStart, Number(startSec) || 0));
  }

  function syncAlignPanControlsOnly() {
    const visibleSec = getAlignVisibleSec();
    const totalSec = getAlignTotalDurationSec();
    const maxStart = Math.max(0, totalSec - visibleSec);
    alignViewStartSec = clampAlignViewStart(alignViewStartSec);

    if (alignPanRow && alignPanSlider && alignPanRangeEl) {
      alignPanRow.hidden = maxStart <= 0.1;
      alignPanSlider.max = String(Number(maxStart.toFixed(2)));
      alignPanSlider.value = String(Number(alignViewStartSec.toFixed(2)));
      alignPanRangeEl.textContent = `${formatTime(alignViewStartSec)} – ${formatTime(alignViewStartSec + visibleSec)}`;
    }
  }

  function updateAlignUI() {
    const hasSong = Boolean(selectedSong);
    const hasNonZero = VOICES.some((voz) => Math.abs(currentOffsets[voz] || 0) >= 0.005);

    if (alignStatusEl) {
      if (!hasSong) {
        alignStatusEl.textContent = '0.00s';
        alignStatusEl.className = 'muted-tag';
      } else if (hasNonZero) {
        const summary = VOICES
          .filter((voz) => Math.abs(currentOffsets[voz] || 0) >= 0.005)
          .map((voz) => `${currentOffsets[voz] >= 0 ? '+' : ''}${currentOffsets[voz].toFixed(2)}s`)
          .slice(0, 2)
          .join(' / ');
        alignStatusEl.textContent = summary || 'Ajustado';
        alignStatusEl.className = 'muted-tag ok';
      } else {
        alignStatusEl.textContent = '0.00s';
        alignStatusEl.className = 'muted-tag';
      }
    }

    updateAudioFormatBadges();

    if (alignGuideTimeEl) {
      alignGuideTimeEl.textContent = `Guia: ${formatGuideTime(alignGuideTimeSec)}`;
    }

    syncAlignPanControlsOnly();

    for (const btn of alignZoomButtons) {
      btn.classList.toggle('active', Number(btn.dataset.zoom) === alignZoom);
    }

    const isSyncingCloud = isSavingOffsets || autoSavePending;

    if (btnSaveOffsets) {
      btnSaveOffsets.classList.remove('is-dirty', 'is-saving', 'is-saved');
      btnSaveOffsets.disabled = !hasSong || isSavingOffsets || isLoadingAlignBuffers;
      if (isSavingOffsets) {
        btnSaveOffsets.classList.add('is-saving');
        btnSaveOffsets.textContent = '⏳ Salvando no GitHub...';
      } else if (autoSavePending && hasSong) {
        btnSaveOffsets.classList.add('is-saving');
        btnSaveOffsets.textContent = '⏳ Sincronizando...';
      } else if (hasUnsavedOffsets && hasSong) {
        btnSaveOffsets.classList.add('is-dirty');
        btnSaveOffsets.textContent = '💾 Salvar Alinhamento (Alterado)*';
      } else if (offsetSaveSuccess && hasSong) {
        btnSaveOffsets.classList.add('is-saved');
        btnSaveOffsets.textContent = lastSaveWasAuto ? '✅ Salvo Automaticamente!' : '✅ Salvo com Sucesso!';
      } else {
        btnSaveOffsets.textContent = '💾 Salvar Alinhamento';
      }
    }

    if (offsetsSavedBadgeEl) {
      offsetsSavedBadgeEl.classList.remove('is-syncing', 'is-saved');
      if (hasSong && isSyncingCloud) {
        offsetsSavedBadgeEl.hidden = false;
        offsetsSavedBadgeEl.classList.add('is-syncing');
        offsetsSavedBadgeEl.textContent = '⏳ Sincronizando ajuste...';
      } else if (hasSong && offsetSaveSuccess && !hasUnsavedOffsets) {
        offsetsSavedBadgeEl.hidden = false;
        offsetsSavedBadgeEl.classList.add('is-saved');
        offsetsSavedBadgeEl.textContent = lastSaveWasAuto ? '✅ Salvo Automaticamente!' : '✅ Salvo com Sucesso!';
      } else {
        offsetsSavedBadgeEl.hidden = true;
      }
    }

    const activeStudioVoice = (previewVoice && VOICES.includes(previewVoice))
      ? previewVoice
      : (VOICES.find((v) => Boolean(voiceBuffers[v])) || 'tenor1');
    const canStudioPreview = Boolean(hasSong && playbackBuffer && voiceBuffers[activeStudioVoice]);
    const isStudioPaused = !previewIsPlaying && previewPausedAtSec !== null;
    const activeSnippet = getSelectedAlignSnippet();

    if (previewActiveVoiceLabelEl) {
      const voiceLabel = VOICE_LABELS[activeStudioVoice] || activeStudioVoice;
      previewActiveVoiceLabelEl.textContent = isStudioPaused
        ? `🎧 ${voiceLabel} • Pausado ${formatGuideTime(previewPausedAtSec)}`
        : `🎧 ${voiceLabel}`;
    }

    updatePreviewTimeDisplay();

    if (btnPreviewPlay) {
      btnPreviewPlay.disabled = !canStudioPreview || previewIsPlaying;
      btnPreviewPlay.textContent = isStudioPaused ? '🎧 Continuar Local' : '🎧 Ouvir Local';
    }
    if (btnPreviewPause) {
      btnPreviewPause.disabled = !previewIsPlaying;
    }
    if (btnPreviewRestart) {
      btnPreviewRestart.disabled = !canStudioPreview;
      btnPreviewRestart.textContent = activeSnippet ? '⏮️ Início do Trecho' : '⏮️ Início';
    }
    if (btnPreviewSoloVoice) {
      btnPreviewSoloVoice.classList.toggle('is-solo', previewSoloVoice);
      btnPreviewSoloVoice.setAttribute('aria-pressed', previewSoloVoice ? 'true' : 'false');
      btnPreviewSoloVoice.textContent = previewSoloVoice
        ? '🎧 Solo (Só Voz)'
        : '🎹 Com Playback';
    }
    if (alignMixerPlaybackWrap) {
      alignMixerPlaybackWrap.classList.toggle('is-muted-solo', previewSoloVoice);
    }

    for (const trackEl of voiceTrackEls) {
      const voz = trackEl.dataset.voz;
      const val = typeof currentOffsets[voz] === 'number' ? currentOffsets[voz] : 0;
      const manualInput = trackEl.querySelector('.voice-offset-manual');
      const stepButtons = Array.from(trackEl.querySelectorAll('.btn-offset-step'));
      const applyAllBtn = trackEl.querySelector('.btn-apply-all-offset');
      const previewBtn = trackEl.querySelector('.btn-preview-voice');
      const pauseTrackBtn = trackEl.querySelector('.btn-preview-pause-voice');
      const restartTrackBtn = trackEl.querySelector('.btn-preview-restart-voice');
      const listeningBadge = trackEl.querySelector('.voice-listening-badge');
      const canPreview = Boolean(hasSong && playbackBuffer && voiceBuffers[voz]);
      const isPlayingThis = previewVoice === voz && previewIsPlaying;
      const isPausedThis = previewVoice === voz && !previewIsPlaying && previewPausedAtSec !== null;

      trackEl.classList.toggle('is-preview-active', isPlayingThis);
      trackEl.classList.toggle('is-preview-paused', isPausedThis);
      if (listeningBadge) {
        listeningBadge.hidden = !isPlayingThis;
      }

      for (const stepBtn of stepButtons) {
        stepBtn.disabled = !hasSong;
      }
      if (manualInput) {
        manualInput.disabled = !hasSong;
        if (document.activeElement !== manualInput) {
          manualInput.value = formatOffsetInputValue(val);
        }
        manualInput.classList.toggle('is-adjusted', Math.abs(val) >= 0.005);
      }
      if (applyAllBtn) {
        applyAllBtn.disabled = !hasSong;
      }
      if (previewBtn) {
        previewBtn.disabled = !canPreview || isPlayingThis;
        previewBtn.classList.toggle('is-playing', isPlayingThis);
        previewBtn.textContent = isPlayingThis
          ? '🔊 Ouvindo Local'
          : (isPausedThis ? '🎧 Continuar Local' : '🎧 Ouvir Local');
      }
      if (pauseTrackBtn) {
        pauseTrackBtn.disabled = !isPlayingThis;
      }
      if (restartTrackBtn) {
        restartTrackBtn.disabled = !canPreview;
      }
    }
  }

  function getSnippetStartSec(trecho) {
    if (!trecho || typeof trecho !== 'object') return 0;
    const raw = typeof trecho.inicio === 'number' ? trecho.inicio : Number(trecho.tempo);
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  }

  function getSnippetEndSec(trecho) {
    if (!trecho || typeof trecho !== 'object') return null;
    const raw = Number(trecho.fim);
    const start = getSnippetStartSec(trecho);
    return Number.isFinite(raw) && raw > start ? raw : null;
  }

  function getSortedSongSnippets(musica = selectedSong) {
    if (!musica || !Array.isArray(musica.trechos)) return [];
    return [...musica.trechos].sort((a, b) => getSnippetStartSec(a) - getSnippetStartSec(b));
  }

  function getSelectedAlignSnippet() {
    if (selectedAlignSnippetIndex < 0) return null;
    const list = getSortedSongSnippets();
    return list[selectedAlignSnippetIndex] || null;
  }

  function renderAlignSnippetSelect() {
    if (!alignSnippetSelect) return;
    const list = getSortedSongSnippets();
    if (selectedAlignSnippetIndex >= list.length) {
      selectedAlignSnippetIndex = -1;
    }

    alignSnippetSelect.innerHTML = '';
    const fullOpt = document.createElement('option');
    fullOpt.value = '';
    fullOpt.textContent = 'Música completa (00:00)';
    alignSnippetSelect.appendChild(fullOpt);

    list.forEach((trecho, idx) => {
      const start = getSnippetStartSec(trecho);
      const end = getSnippetEndSec(trecho);
      const opt = document.createElement('option');
      opt.value = String(idx);
      const rangeStr = end !== null
        ? `${formatTime(start)}–${formatTime(end)}`
        : formatTime(start);
      opt.textContent = `${trecho.nome || `Trecho ${idx + 1}`} (${rangeStr})`;
      alignSnippetSelect.appendChild(opt);
    });

    alignSnippetSelect.disabled = !selectedSong;
    alignSnippetSelect.value = selectedAlignSnippetIndex >= 0 ? String(selectedAlignSnippetIndex) : '';
  }

  function applyAlignSnippetSelection(rawValue) {
    const parsedIdx = rawValue === '' || rawValue === null || rawValue === undefined
      ? -1
      : Number(rawValue);
    const list = getSortedSongSnippets();
    if (Number.isInteger(parsedIdx) && parsedIdx >= 0 && parsedIdx < list.length) {
      selectedAlignSnippetIndex = parsedIdx;
    } else {
      selectedAlignSnippetIndex = -1;
    }

    const snippet = getSelectedAlignSnippet();
    const targetStart = snippet ? getSnippetStartSec(snippet) : 0;
    alignGuideTimeSec = Number(targetStart.toFixed(2));
    previewPausedAtSec = null;
    alignViewStartSec = targetStart > 0
      ? clampAlignViewStart(Math.max(0, targetStart - (getAlignVisibleSec() * 0.12)))
      : 0;

    syncAlignPanControlsOnly();
    updateAlignUI();
    renderAllWaveforms();

    if (previewIsPlaying && previewVoice) {
      startAlignPreview(previewVoice, targetStart);
    } else if (snippet) {
      setAlignFeedback(
        `Trecho "${snippet.nome || 'Selecionado'}" posicionado em ${formatGuideTime(targetStart)}. Clique em ▶️ Ouvir em qualquer voz para testar.`,
        ''
      );
    }
  }

  function updatePreviewTimeDisplay() {
    if (!previewCurrentTimeEl) return;
    const playhead = getActivePlayheadState();
    const displaySec = playhead ? playhead.pos : alignGuideTimeSec;
    previewCurrentTimeEl.textContent = formatGuideTime(displaySec);
  }

  function getEffectivePreviewPlaybackGain() {
    return previewSoloVoice ? 0 : previewPlaybackVolume;
  }

  function togglePreviewSoloMode() {
    previewSoloVoice = !previewSoloVoice;
    if (previewPlaybackGainNode && audioContext) {
      const targetGain = getEffectivePreviewPlaybackGain();
      try {
        previewPlaybackGainNode.gain.setTargetAtTime(targetGain, audioContext.currentTime, 0.015);
      } catch (_) {
        previewPlaybackGainNode.gain.value = targetGain;
      }
    }
    updateAlignUI();
    if (previewIsPlaying && previewVoice) {
      setAlignFeedback(
        previewSoloVoice
          ? `Modo Solo ativo: ouvindo apenas ${VOICE_LABELS[previewVoice]} (sem Playback).`
          : `Modo Conjunto ativo: ouvindo Playback + ${VOICE_LABELS[previewVoice]}.`,
        ''
      );
    }
  }

  function broadcastVoiceOffsetLive(voz, offsetVal) {
    if (!selectedSong) return;
    broadcast({
      acao: 'SET_VOICE_OFFSET',
      voz,
      offset: offsetVal,
      offsetSegundos: offsetVal,
      allOffsets: buildOffsetsPayload(),
      musicaId: selectedSong.id,
    });
  }

  function hotSwapPreviewVoicePosition(targetVoz = previewVoice) {
    if (
      !previewIsPlaying ||
      !targetVoz ||
      previewVoice !== targetVoz ||
      !audioContext ||
      !playbackBuffer ||
      !voiceBuffers[targetVoz] ||
      !previewVoiceGainNode
    ) {
      return;
    }

    if (previewVoiceSource) {
      try {
        previewVoiceSource.onended = null;
        previewVoiceSource.stop();
        previewVoiceSource.disconnect();
      } catch (_) {}
      previewVoiceSource = null;
    }

    const swapCtx = Math.max(previewStartCtxTime, audioContext.currentTime + 0.015);
    const masterPosAtSwap = previewStartMasterSec + (swapCtx - previewStartCtxTime);
    const offset = currentOffsets[targetVoz] || 0;
    const voicePos = masterPosAtSwap + offset;

    if (voicePos >= voiceBuffers[targetVoz].duration) {
      return;
    }

    const vSrc = audioContext.createBufferSource();
    vSrc.buffer = voiceBuffers[targetVoz];
    vSrc.connect(previewVoiceGainNode);
    previewVoiceSource = vSrc;

    if (voicePos < 0) {
      vSrc.start(swapCtx + Math.abs(voicePos), 0);
    } else {
      vSrc.start(swapCtx, voicePos);
    }
  }

  function setVoiceOffset(voz, rawValue, options = {}) {
    if (!VOICES.includes(voz)) return;
    const numeric = Number(rawValue);
    if (!Number.isFinite(numeric)) return;

    const opts = typeof options === 'boolean'
      ? { sendLive: options, hotSwap: false, persistLocal: options, markDirty: true }
      : {
          sendLive: options.sendLive !== undefined ? options.sendLive : true,
          hotSwap: options.hotSwap !== undefined ? options.hotSwap : true,
          persistLocal: options.persistLocal !== undefined ? options.persistLocal : true,
          markDirty: options.markDirty !== undefined ? options.markDirty : true,
        };

    const rounded = Number(Math.max(-60, Math.min(60, numeric)).toFixed(2));
    const cleanVal = Math.abs(rounded) < 0.005 ? 0 : rounded;
    currentOffsets[voz] = cleanVal;

    if (selectedSong) {
      const payload = buildOffsetsPayload();
      selectedSong.offsets = payload;
      const idx = repertorio.findIndex((item) => item && item.id === selectedSong.id);
      if (idx !== -1) {
        repertorio[idx].offsets = payload;
      }
    }

    if (opts.markDirty) {
      clearOffsetSaveSuccessState();
      hasUnsavedOffsets = !areOffsetsEqual(currentOffsets, cloudSavedOffsets);
    }

    if (opts.persistLocal && selectedSong) {
      persistLocalOffsetsForSong(selectedSong.id, currentOffsets, !hasUnsavedOffsets);
    }

    updateAlignUI();
    renderAllWaveforms();

    if (opts.hotSwap && previewIsPlaying && previewVoice === voz) {
      hotSwapPreviewVoicePosition(voz);
    }

    if (opts.sendLive && selectedSong) {
      broadcastVoiceOffsetLive(voz, cleanVal);
    }

    if (opts.persistLocal && opts.markDirty && hasUnsavedOffsets) {
      scheduleAutoSaveOffsetsToGitHub();
    }
  }

  function nudgeVoiceOffset(voz, deltaSec) {
    if (!selectedSong || !VOICES.includes(voz)) return;
    const base = typeof currentOffsets[voz] === 'number' ? currentOffsets[voz] : 0;
    const nextVal = base + (Number(deltaSec) || 0);
    setVoiceOffset(voz, nextVal, {
      sendLive: true,
      hotSwap: true,
      persistLocal: true,
      markDirty: true,
    });
    const formatted = formatOffsetInputValue(currentOffsets[voz]);
    setAlignFeedback(
      `${VOICE_LABELS[voz] || voz}: deslocamento em ${formatted}${previewIsPlaying && previewVoice === voz ? ' (aplicado ao vivo na pré-escuta)' : ''}.`,
      ''
    );
  }

  function computeWaveformPeaks(buffer) {
    if (!buffer || !buffer.length || !buffer.sampleRate) {
      return new Float32Array(0);
    }

    const sampleRate = buffer.sampleRate;
    const hop = Math.max(1, Math.floor(sampleRate / WAVEFORM_PEAKS_PER_SEC));
    const maxSamples = Math.min(buffer.length, Math.floor(sampleRate * WAVEFORM_MAX_AUDIO_SEC));
    const numBins = Math.floor(maxSamples / hop);
    if (numBins < 1) return new Float32Array(0);

    const numChannels = Math.max(1, buffer.numberOfChannels || 1);
    const channels = [];
    for (let c = 0; c < numChannels; c += 1) {
      channels.push(buffer.getChannelData(c));
    }

    const peaks = new Float32Array(numBins);
    let globalMax = 0;
    for (let b = 0; b < numBins; b += 1) {
      const start = b * hop;
      let binMax = 0;
      for (let s = 0; s < hop; s += 1) {
        const idx = start + s;
        let mono = 0;
        for (let c = 0; c < numChannels; c += 1) {
          mono += channels[c][idx];
        }
        const abs = Math.abs(mono / numChannels);
        if (abs > binMax) {
          binMax = abs;
        }
      }
      peaks[b] = binMax;
      if (binMax > globalMax) {
        globalMax = binMax;
      }
    }

    if (globalMax > 1e-6) {
      for (let b = 0; b < numBins; b += 1) {
        peaks[b] /= globalMax;
      }
    }

    return peaks;
  }

  function getPreviewMasterPosition() {
    if (previewIsPlaying && audioContext && playbackBuffer) {
      const elapsed = Math.max(0, audioContext.currentTime - previewStartCtxTime);
      return previewStartMasterSec + elapsed;
    }
    if (!previewIsPlaying && previewPausedAtSec !== null) {
      return previewPausedAtSec;
    }
    return null;
  }

  function getActivePlayheadState() {
    if (activeTimelineScrub) {
      return { pos: activeTimelineScrub.targetSec, mode: 'scrub' };
    }
    if (isPlaying && playbackBuffer) {
      return { pos: getCurrentPlaybackPosition(), mode: 'live' };
    }
    if (previewIsPlaying && audioContext && playbackBuffer) {
      const pos = getPreviewMasterPosition();
      if (pos !== null) {
        return { pos, mode: 'preview' };
      }
    }
    if (!previewIsPlaying && previewPausedAtSec !== null) {
      return { pos: previewPausedAtSec, mode: 'preview-paused' };
    }
    if (!isPlaying && tempoAtualSegundos > 0 && playbackBuffer) {
      return { pos: tempoAtualSegundos, mode: 'live-paused' };
    }
    return null;
  }

  function autoFollowWaveformWindow(posSec) {
    if (!Number.isFinite(posSec)) return;
    const visibleSec = getAlignVisibleSec();
    if (posSec < alignViewStartSec) {
      const nextStart = clampAlignViewStart(posSec - (visibleSec * 0.15));
      if (Math.abs(nextStart - alignViewStartSec) > 0.001) {
        alignViewStartSec = nextStart;
        syncAlignPanControlsOnly();
      }
      return;
    }
    const followThreshold = alignViewStartSec + (visibleSec * 0.65);
    if (posSec > followThreshold) {
      const nextStart = clampAlignViewStart(posSec - (visibleSec * 0.65));
      if (Math.abs(nextStart - alignViewStartSec) > 0.001) {
        alignViewStartSec = nextStart;
        syncAlignPanControlsOnly();
      }
    }
  }

  function drawWaveformCanvas(canvas, peaks, options = {}) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = Math.floor(rect.width);
    const cssHeight = Math.floor(rect.height || canvas.height || 46);
    if (cssWidth <= 0 || cssHeight <= 0) return;

    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const targetW = Math.floor(cssWidth * dpr);
    const targetH = Math.floor(cssHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const visibleSec = getAlignVisibleSec();
    const viewStart = alignViewStartSec;
    const voiceOffset = Number(options.voiceOffset) || 0;
    const waveColor = options.color || '#22d3ee';
    const isMaster = Boolean(options.isMaster);
    const midY = cssHeight / 2;

    // Pre-roll shading when sampleTime < 0 on voice tracks
    if (!isMaster && voiceOffset < 0) {
      const zeroMasterTime = -voiceOffset;
      if (zeroMasterTime > viewStart) {
        const endRatio = Math.min(1, (zeroMasterTime - viewStart) / visibleSec);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
        ctx.fillRect(0, 0, Math.ceil(endRatio * cssWidth), cssHeight);
      }
    }

    // Highlight selected saved snippet region (inicio..fim)
    const activeSnippet = getSelectedAlignSnippet();
    if (activeSnippet) {
      const snipStart = getSnippetStartSec(activeSnippet);
      const snipEnd = getSnippetEndSec(activeSnippet);
      if (snipEnd !== null && snipEnd > viewStart && snipStart < viewStart + visibleSec) {
        const x1 = Math.max(0, ((snipStart - viewStart) / visibleSec) * cssWidth);
        const x2 = Math.min(cssWidth, ((snipEnd - viewStart) / visibleSec) * cssWidth);
        if (x2 > x1) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
          ctx.fillRect(x1, 0, x2 - x1, cssHeight);
        }
        const endRel = (snipEnd - viewStart) / visibleSec;
        if (endRel >= 0 && endRel <= 1) {
          const ex = endRel * cssWidth;
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(ex, 0);
          ctx.lineTo(ex, cssHeight);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Time gridlines
    const stepSec = alignZoom >= 4 ? 1 : (alignZoom >= 2 ? 2 : 5);
    const firstTick = Math.ceil(viewStart / stepSec) * stepSec;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';

    for (let t = firstTick; t <= viewStart + visibleSec + 0.001; t += stepSec) {
      const x = ((t - viewStart) / visibleSec) * cssWidth;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, cssHeight);
      ctx.stroke();
      if (isMaster && x < cssWidth - 24) {
        ctx.fillText(formatTime(t), x + 3, 10);
      }
    }

    // Center axis
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(cssWidth, midY);
    ctx.stroke();

    // Waveform bars
    if (peaks && peaks.length > 0) {
      const secPerPx = visibleSec / cssWidth;
      const halfAmp = Math.max(4, (cssHeight / 2) - 4);
      ctx.fillStyle = waveColor;

      for (let x = 0; x < cssWidth; x += 1) {
        const masterTime = viewStart + (x * secPerPx);
        const sampleTimeStart = masterTime + voiceOffset;
        const sampleTimeEnd = sampleTimeStart + secPerPx;
        if (sampleTimeEnd < 0) continue;

        const binStart = Math.max(0, Math.floor(sampleTimeStart * WAVEFORM_PEAKS_PER_SEC));
        const binEnd = Math.min(peaks.length - 1, Math.floor(sampleTimeEnd * WAVEFORM_PEAKS_PER_SEC));
        if (binStart >= peaks.length || binEnd < 0) continue;

        let peak = 0;
        for (let b = binStart; b <= binEnd; b += 1) {
          if (peaks[b] > peak) {
            peak = peaks[b];
          }
        }
        const barH = Math.max(1.5, peak * halfAmp);
        ctx.fillRect(x, midY - barH, 1, barH * 2);
      }
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      const label = selectedSong ? 'Aguardando decodificação do áudio...' : 'Nenhuma música selecionada';
      ctx.fillText(label, 8, midY + 4);
    }

    // Red vertical guide line
    const guideRel = (alignGuideTimeSec - viewStart) / visibleSec;
    if (guideRel >= 0 && guideRel <= 1) {
      const gx = guideRel * cssWidth;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, cssHeight);
      ctx.stroke();

      if (isMaster && activeSnippet && activeSnippet.nome) {
        ctx.fillStyle = '#fca5a5';
        ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
        const tagX = gx < cssWidth - 90 ? gx + 5 : Math.max(4, gx - 88);
        ctx.fillText(`🔖 ${activeSnippet.nome}`, tagX, cssHeight - 6);
      }
    }

    // Active playhead needle (Ao Vivo or Pré-escuta Local: high-contrast green + white)
    const activePlayhead = getActivePlayheadState();
    const previewPos = activePlayhead ? activePlayhead.pos : null;
    if (previewPos !== null) {
      const playRel = (previewPos - viewStart) / visibleSec;
      if (playRel >= 0 && playRel <= 1) {
        const px = playRel * cssWidth;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, cssHeight);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, cssHeight);
        ctx.stroke();

        if (isMaster) {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.moveTo(px - 4, 0);
          ctx.lineTo(px + 4, 0);
          ctx.lineTo(px, 6);
          ctx.closePath();
          ctx.fill();

          if (activePlayhead && activePlayhead.mode === 'scrub') {
            const label = `⏩ ${formatGuideTime(previewPos)}`;
            ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
            const textW = ctx.measureText(label).width;
            const boxW = textW + 10;
            const boxX = Math.max(2, Math.min(cssWidth - boxW - 2, px + 6));
            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.fillRect(boxX, 2, boxW, 15);
            ctx.strokeStyle = '#4ade80';
            ctx.lineWidth = 1;
            ctx.strokeRect(boxX, 2, boxW, 15);
            ctx.fillStyle = '#86efac';
            ctx.fillText(label, boxX + 5, 13);
          }
        }
      }
    }

    ctx.restore();
  }

  function renderAllWaveforms() {
    drawWaveformCanvas(wavePlaybackCanvas, playbackPeaks, {
      isMaster: true,
      color: '#38bdf8',
      voiceOffset: 0,
    });

    for (const trackEl of voiceTrackEls) {
      const voz = trackEl.dataset.voz;
      const canvas = trackEl.querySelector('.waveform-canvas-voice');
      drawWaveformCanvas(canvas, voicePeaks[voz], {
        isMaster: false,
        color: '#2dd4bf',
        voiceOffset: currentOffsets[voz] || 0,
      });
    }
  }

  function setAlignZoom(nextZoom) {
    alignZoom = Math.max(1, Math.min(4, Number(nextZoom) || 1));
    alignViewStartSec = clampAlignViewStart(alignGuideTimeSec - (getAlignVisibleSec() / 2));
    updateAlignUI();
    renderAllWaveforms();
  }

  function updatePreviewMixerGain(target, rawValue) {
    const numeric = Number(rawValue);
    const val = Number.isFinite(numeric) ? Math.max(0, Math.min(1.5, numeric)) : 1.0;
    const pctText = `${Math.round(val * 100)}%`;

    if (target === 'playback') {
      previewPlaybackVolume = val;
      if (alignVolPlaybackVal) {
        alignVolPlaybackVal.textContent = pctText;
      }
      if (previewPlaybackGainNode && audioContext) {
        const effectiveGain = getEffectivePreviewPlaybackGain();
        try {
          previewPlaybackGainNode.gain.setTargetAtTime(effectiveGain, audioContext.currentTime, 0.015);
        } catch (_) {
          previewPlaybackGainNode.gain.value = effectiveGain;
        }
      }
    } else if (target === 'voice') {
      previewVoiceVolume = val;
      if (alignVolVoiceVal) {
        alignVolVoiceVal.textContent = pctText;
      }
      if (previewVoiceGainNode && audioContext) {
        try {
          previewVoiceGainNode.gain.setTargetAtTime(val, audioContext.currentTime, 0.015);
        } catch (_) {
          previewVoiceGainNode.gain.value = val;
        }
      }
    }
  }

  function disconnectPreviewAudioNodes() {
    if (manualPreviewRestartTimer !== null) {
      clearTimeout(manualPreviewRestartTimer);
      manualPreviewRestartTimer = null;
    }
    if (previewRafId !== null) {
      cancelAnimationFrame(previewRafId);
      previewRafId = null;
    }
    if (previewPlaybackSource) {
      try {
        previewPlaybackSource.onended = null;
        previewPlaybackSource.stop();
        previewPlaybackSource.disconnect();
      } catch (_) {}
      previewPlaybackSource = null;
    }
    if (previewPlaybackGainNode) {
      try {
        previewPlaybackGainNode.disconnect();
      } catch (_) {}
      previewPlaybackGainNode = null;
    }
    if (previewVoiceSource) {
      try {
        previewVoiceSource.onended = null;
        previewVoiceSource.stop();
        previewVoiceSource.disconnect();
      } catch (_) {}
      previewVoiceSource = null;
    }
    if (previewVoiceGainNode) {
      try {
        previewVoiceGainNode.disconnect();
      } catch (_) {}
      previewVoiceGainNode = null;
    }
  }

  function stopAlignPreview(clearFeedback = false) {
    disconnectPreviewAudioNodes();
    previewIsPlaying = false;
    previewPausedAtSec = null;
    previewVoice = null;
    updateAlignUI();
    renderAllWaveforms();
    if (clearFeedback) {
      setAlignFeedback('Pré-escuta local encerrada.', '');
    }
  }

  function pauseAlignPreview() {
    if (!previewIsPlaying) return;
    const currentPos = getPreviewMasterPosition();
    disconnectPreviewAudioNodes();
    previewIsPlaying = false;
    const maxDur = playbackBuffer ? playbackBuffer.duration : (currentPos || 0);
    previewPausedAtSec = currentPos !== null
      ? Math.max(0, Math.min(maxDur, currentPos))
      : alignGuideTimeSec;
    updateAlignUI();
    renderAllWaveforms();
    setAlignFeedback(
      `Pré-escuta pausada em ${formatGuideTime(previewPausedAtSec)} (${VOICE_LABELS[previewVoice] || ''}). Clique em 🎧 Continuar Local para retomar.`,
      ''
    );
  }

  function updatePreviewLoop() {
    if (!previewIsPlaying || !previewVoice || !audioContext || !playbackBuffer) return;

    const previewPos = getPreviewMasterPosition();
    if (previewPos !== null && !activeTimelineScrub) {
      autoFollowWaveformWindow(previewPos);
    }

    if (!activeTimelineScrub) {
      updatePreviewTimeDisplay();
    }
    renderAllWaveforms();
    previewRafId = requestAnimationFrame(updatePreviewLoop);
  }

  async function startAlignPreview(voz = null, customStartSec = null) {
    if (!selectedSong) return;
    const targetVoz = (voz && VOICES.includes(voz))
      ? voz
      : (previewVoice || VOICES.find((v) => Boolean(voiceBuffers[v])) || 'tenor1');
    if (!VOICES.includes(targetVoz)) return;

    if (isPlaying) {
      setAlignFeedback('Pause o ensaio ao vivo antes de usar a pré-escuta local no PC.', 'error');
      return;
    }

    if (!playbackBuffer || !voiceBuffers[targetVoz]) {
      setAlignFeedback('Aguarde o carregamento das ondas desta voz para ouvir.', '');
      return;
    }

    const resumePos = previewIsPlaying
      ? getPreviewMasterPosition()
      : (previewPausedAtSec !== null ? previewPausedAtSec : null);

    let startMasterSec;
    if (typeof customStartSec === 'number' && Number.isFinite(customStartSec)) {
      startMasterSec = customStartSec;
    } else if (resumePos !== null && resumePos > 0) {
      startMasterSec = resumePos;
    } else {
      startMasterSec = alignGuideTimeSec;
    }
    startMasterSec = Math.max(0, Math.min(playbackBuffer.duration - 0.1, startMasterSec));

    disconnectPreviewAudioNodes();
    ensureAudioContext();
    if (audioContext.state === 'suspended') {
      try {
        await audioContext.resume();
      } catch (_) {}
    }

    if (!playbackBuffer || !voiceBuffers[targetVoz] || isPlaying) return;

    const offset = currentOffsets[targetVoz] || 0;
    const voicePos = startMasterSec + offset;

    const visibleSec = getAlignVisibleSec();
    if (startMasterSec < alignViewStartSec || startMasterSec > alignViewStartSec + visibleSec) {
      alignViewStartSec = clampAlignViewStart(startMasterSec - (visibleSec * 0.15));
    }

    const pbGain = audioContext.createGain();
    pbGain.gain.setValueAtTime(getEffectivePreviewPlaybackGain(), audioContext.currentTime);
    pbGain.connect(audioContext.destination);

    const pbSrc = audioContext.createBufferSource();
    pbSrc.buffer = playbackBuffer;
    pbSrc.connect(pbGain);

    const vGain = audioContext.createGain();
    vGain.gain.setValueAtTime(previewVoiceVolume, audioContext.currentTime);
    vGain.connect(audioContext.destination);

    const vSrc = audioContext.createBufferSource();
    vSrc.buffer = voiceBuffers[targetVoz];
    vSrc.connect(vGain);

    const startCtx = audioContext.currentTime + 0.04;
    previewVoice = targetVoz;
    previewIsPlaying = true;
    previewPausedAtSec = null;
    previewPlaybackGainNode = pbGain;
    previewVoiceGainNode = vGain;
    previewPlaybackSource = pbSrc;
    previewVoiceSource = vSrc;
    previewStartCtxTime = startCtx;
    previewStartMasterSec = startMasterSec;

    pbSrc.onended = () => {
      if (previewPlaybackSource === pbSrc) {
        stopAlignPreview();
      }
    };

    pbSrc.start(startCtx, startMasterSec);
    if (voicePos < 0) {
      vSrc.start(startCtx + Math.abs(voicePos), 0);
    } else if (voicePos < voiceBuffers[targetVoz].duration) {
      vSrc.start(startCtx, voicePos);
    }

    updateAlignUI();
    updatePreviewLoop();
    const modeLabel = previewSoloVoice ? 'Solo (Sem Playback)' : 'Playback + Voz';
    setAlignFeedback(
      `Pré-escuta [${modeLabel}]: ${VOICE_LABELS[targetVoz]} a partir de ${formatGuideTime(startMasterSec)} (offset ${offset >= 0 ? '+' : ''}${offset.toFixed(2)}s).`,
      ''
    );
  }

  function restartAlignPreviewFromStart(voz = null) {
    if (!selectedSong) return;
    const targetVoz = (voz && VOICES.includes(voz))
      ? voz
      : (previewVoice || VOICES.find((v) => Boolean(voiceBuffers[v])) || 'tenor1');
    const snippet = getSelectedAlignSnippet();
    const targetStart = snippet ? getSnippetStartSec(snippet) : 0;

    disconnectPreviewAudioNodes();
    previewVoice = targetVoz;
    previewIsPlaying = false;
    previewPausedAtSec = null;
    alignGuideTimeSec = Number(targetStart.toFixed(2));
    alignViewStartSec = targetStart > 0
      ? clampAlignViewStart(Math.max(0, targetStart - (getAlignVisibleSec() * 0.12)))
      : 0;
    syncAlignPanControlsOnly();
    updateAlignUI();
    renderAllWaveforms();

    if (playbackBuffer && voiceBuffers[targetVoz] && !isPlaying) {
      startAlignPreview(targetVoz, targetStart);
    }
  }

  function applyOffsetToAllVoices(sourceVoz) {
    if (!selectedSong || !VOICES.includes(sourceVoz)) return;
    const val = typeof currentOffsets[sourceVoz] === 'number' ? currentOffsets[sourceVoz] : 0;
    const cleanVal = Math.abs(val) < 0.005 ? 0 : Number(val.toFixed(2));

    for (const voz of VOICES) {
      currentOffsets[voz] = cleanVal;
    }

    const payload = buildOffsetsPayload();
    selectedSong.offsets = payload;
    const idx = repertorio.findIndex((item) => item && item.id === selectedSong.id);
    if (idx !== -1) {
      repertorio[idx].offsets = payload;
    }

    clearOffsetSaveSuccessState();
    hasUnsavedOffsets = !areOffsetsEqual(currentOffsets, cloudSavedOffsets);
    persistLocalOffsetsForSong(selectedSong.id, currentOffsets, !hasUnsavedOffsets);

    updateAlignUI();
    renderAllWaveforms();

    if (previewIsPlaying && previewVoice) {
      hotSwapPreviewVoicePosition(previewVoice);
    }

    for (const voz of VOICES) {
      broadcastVoiceOffsetLive(voz, cleanVal);
    }

    if (hasUnsavedOffsets) {
      scheduleAutoSaveOffsetsToGitHub();
    }

    setAlignFeedback(
      `Deslocamento ${formatOffsetInputValue(cleanVal)} replicado para todas as 4 vozes! Sincronizando automaticamente...`,
      'ok'
    );
  }

  function clearAlignStudioState() {
    cancelScheduledAutoSaveOffsets();
    stopAlignPreview();
    alignLoadToken += 1;
    isLoadingAlignBuffers = false;
    activeDrag = null;
    activeTimelineScrub = null;
    isScrubbing = false;
    if (waveformTracksEl) {
      waveformTracksEl.classList.remove('is-timeline-scrubbing');
    }
    playbackPeaks = null;
    for (const voz of VOICES) {
      voiceBuffers[voz] = null;
      voicePeaks[voz] = null;
    }
    alignGuideTimeSec = 0;
    alignViewStartSec = 0;
    selectedAlignSnippetIndex = -1;
    renderAlignSnippetSelect();
    updateAlignUI();
    renderAllWaveforms();
  }

  async function loadAlignStudioBuffers(targetSong = selectedSong) {
    if (!targetSong || !isAlignStudioOpen()) return;

    if (playbackBuffer && !playbackPeaks) {
      playbackPeaks = computeWaveformPeaks(playbackBuffer);
      renderAllWaveforms();
    }

    const missingVoices = VOICES.filter(
      (voz) => !voiceBuffers[voz] && targetSong.audios && targetSong.audios[voz]
    );
    if (missingVoices.length === 0) {
      updateAlignUI();
      renderAllWaveforms();
      return;
    }

    const token = ++alignLoadToken;
    isLoadingAlignBuffers = true;
    ensureAudioContext();
    updateAlignUI();

    try {
      for (const voz of missingVoices) {
        if (token !== alignLoadToken || !selectedSong || selectedSong.id !== targetSong.id) return;
        setAlignFeedback(`Baixando e desenhando onda de ${VOICE_LABELS[voz]}...`, '');

        const url = buildAudioUrl(targetSong.audios[voz]);
        const arrayBuf = await fetchAudioArrayBufferCached(url);
        const decoded = await audioContext.decodeAudioData(arrayBuf);

        if (token !== alignLoadToken || !selectedSong || selectedSong.id !== targetSong.id) return;

        voiceBuffers[voz] = decoded;
        voicePeaks[voz] = computeWaveformPeaks(decoded);
        updateAlignUI();
        renderAllWaveforms();
      }

      if (token === alignLoadToken && selectedSong && selectedSong.id === targetSong.id) {
        setAlignFeedback(
          'Arraste qualquer onda de voz para esquerda/direita até alinhar os picos com o Playback azul acima, ou ouça no PC.',
          'ok'
        );
      }
    } catch (err) {
      if (token === alignLoadToken) {
        console.error('Erro ao carregar ondas de alinhamento:', err);
        setAlignFeedback(`Falha ao carregar faixas de voz (${err.message}).`, 'error');
      }
    } finally {
      if (token === alignLoadToken) {
        isLoadingAlignBuffers = false;
        updateAlignUI();
        renderAllWaveforms();
      }
    }
  }

  async function saveOffsetsToGitHub({ isAuto = false } = {}) {
    if (!selectedSong || isSavingOffsets) {
      if (isSavingOffsets && isAuto) {
        pendingAutoSaveAfterCurrent = true;
      }
      return;
    }

    cancelScheduledAutoSaveOffsets();

    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      if (!isAuto) {
        setAlignFeedback('Configure o Token do GitHub em Configurações antes de salvar.', 'error');
        switchTab('config');
      }
      return;
    }

    const targetId = selectedSong.id;
    const targetTitle = selectedSong.titulo || targetId;
    const savedSnapshot = normalizeOffsetsMap(buildOffsetsPayload());
    isSavingOffsets = true;
    clearOffsetSaveSuccessState();
    updateAlignUI();
    setAlignFeedback('⏳ Sincronizando ajuste na nuvem (GitHub)...', '');

    try {
      let updatedIndex = -1;
      const { nextList } = await mutateRepertorioInGitHub(
        `chore: salva offsets de sincronia para ${targetTitle}`,
        (remoteList) => {
          const idx = remoteList.findIndex((item) => item.id === targetId);
          if (idx === -1) {
            throw new Error('Música não encontrada no repertório remoto.');
          }
          updatedIndex = idx;
          remoteList[idx] = {
            ...remoteList[idx],
            offsets: savedSnapshot,
          };
          return remoteList;
        }
      );

      applyLocalOffsetsCacheToRepertorio(nextList);
      repertorio = nextList;
      cloudSavedOffsets = savedSnapshot;

      const stillOnSameSong = Boolean(selectedSong && selectedSong.id === targetId);
      const userEditedDuringUpload = stillOnSameSong && !areOffsetsEqual(currentOffsets, savedSnapshot);

      if (stillOnSameSong && updatedIndex !== -1) {
        if (userEditedDuringUpload) {
          selectedSong = {
            ...nextList[updatedIndex],
            offsets: buildOffsetsPayload(),
          };
          repertorio[updatedIndex] = selectedSong;
          hasUnsavedOffsets = true;
          persistLocalOffsetsForSong(targetId, currentOffsets, false);
          pendingAutoSaveAfterCurrent = true;
        } else {
          selectedSong = {
            ...nextList[updatedIndex],
            offsets: savedSnapshot,
          };
          repertorio[updatedIndex] = selectedSong;
          currentOffsets = { ...savedSnapshot };
          hasUnsavedOffsets = false;
          persistLocalOffsetsForSong(targetId, savedSnapshot, true);
          lastSaveWasAuto = Boolean(isAuto);
          offsetSaveSuccess = true;
          if (offsetSaveSuccessTimer !== null) {
            clearTimeout(offsetSaveSuccessTimer);
          }
          offsetSaveSuccessTimer = setTimeout(() => {
            offsetSaveSuccessTimer = null;
            offsetSaveSuccess = false;
            updateAlignUI();
          }, 4500);
          setAlignFeedback(
            isAuto
              ? '✅ Alinhamento salvo automaticamente na nuvem e sincronizado!'
              : '✅ Alinhamento salvo com sucesso na nuvem e sincronizado!',
            'ok'
          );
        }
      } else {
        persistLocalOffsetsForSong(targetId, savedSnapshot, true);
      }

      if (stillOnSameSong) {
        for (const voz of VOICES) {
          broadcastVoiceOffsetLive(voz, currentOffsets[voz]);
        }
      }

      renderSongsList();
      renderAllWaveforms();
    } catch (err) {
      console.error('Erro ao salvar offsets no GitHub:', err);
      setAlignFeedback(`Erro ao salvar no GitHub (${err.message}). Seus ajustes continuam salvos localmente.`, 'error');
    } finally {
      isSavingOffsets = false;
      updateAlignUI();
      if (pendingAutoSaveAfterCurrent && selectedSong && hasUnsavedOffsets) {
        pendingAutoSaveAfterCurrent = false;
        scheduleAutoSaveOffsetsToGitHub();
      }
    }
  }

  async function selectSong(musica) {
    const token = ++loadToken;
    tempoAtualSegundos = 0;
    cancelScheduledAutoSaveOffsets();
    stopAlignPreview();
    stopLocalPlayback(false);
    playbackBuffer = null;
    clearAlignStudioState();
    clearOffsetSaveSuccessState();
    lastSaveWasAuto = false;

    selectedSong = musica;
    const remoteOffsets = normalizeOffsetsMap(musica.offsets);
    const cachedEntry = musica && musica.id ? localOffsetsCache[musica.id] : null;
    const hasPendingLocal = Boolean(cachedEntry && cachedEntry.offsets && !cachedEntry.syncedToCloud);
    const hasRecentSyncedLocal = Boolean(
      cachedEntry && cachedEntry.offsets && cachedEntry.syncedToCloud && (Date.now() - (cachedEntry.updatedAt || 0) < 120000)
    );

    if (hasPendingLocal) {
      cloudSavedOffsets = remoteOffsets;
      currentOffsets = normalizeOffsetsMap(cachedEntry.offsets);
      hasUnsavedOffsets = !areOffsetsEqual(currentOffsets, cloudSavedOffsets);
    } else if (hasRecentSyncedLocal) {
      cloudSavedOffsets = normalizeOffsetsMap(cachedEntry.offsets);
      currentOffsets = { ...cloudSavedOffsets };
      hasUnsavedOffsets = false;
    } else {
      cloudSavedOffsets = remoteOffsets;
      currentOffsets = { ...remoteOffsets };
      hasUnsavedOffsets = false;
    }

    if (selectedSong) {
      selectedSong.offsets = buildOffsetsPayload();
      const idx = repertorio.findIndex((item) => item && item.id === selectedSong.id);
      if (idx !== -1) {
        repertorio[idx].offsets = selectedSong.offsets;
      }
    }

    for (const voz of ALL_CHANNELS) {
      if (vozesConectadas[voz]) {
        vozesConectadas[voz].loadedMusicaId = null;
      }
    }

    updateTransportUI();
    updateAlignUI();
    renderAllWaveforms();
    renderSemaphore();
    renderMarkers();

    const hasSavedOffsets = VOICES.some((voz) => Math.abs(Number(currentOffsets[voz]) || 0) >= 0.005);
    if (hasUnsavedOffsets) {
      setAlignFeedback(
        'Alterações locais restauradas. Clique em "Salvar Alinhamento" para enviar ao GitHub.',
        ''
      );
    } else {
      setAlignFeedback(
        hasSavedOffsets
          ? 'Offsets salvos carregados. Use os botões de ajuste fino ou arraste as ondas.'
          : 'Use os botões de ajuste fino (-0.5s / -0.05s / +0.05s / +0.5s) ou arraste as ondas.',
        hasSavedOffsets ? 'ok' : ''
      );
    }

    currentSongNameEl.textContent = musica.titulo || 'Música sem título';
    teleprompterManualOverride = false;
    tpRecentering = false;
    if (teleprompterOpen) {
      renderTeleprompterLyrics();
      applyProgrammaticTpScroll(0);
    }
    renderSongsList();
    broadcast({
      acao: 'MUSICA_SELECIONADA',
      musicaId: musica.id,
      titulo: musica.titulo || null,
      letra: musica.letra || '',
      musicaAtualDados: buildCurrentSongData(),
    });
    broadcastCurrentSongToSingers();

    const playbackRel = musica.audios && musica.audios.playback;
    if (!playbackRel) {
      setPlaybackStatus('Esta música não possui faixa de playback.', 'error');
      return;
    }

    ensureAudioContext();
    setPlaybackStatus('Carregando playback no PC e enviando aos cantores...', '');

    try {
      const arrayBuffer = await fetchAudioArrayBufferCached(buildAudioUrl(playbackRel));
      const decoded = await audioContext.decodeAudioData(arrayBuffer);

      if (token !== loadToken) return;

      playbackBuffer = decoded;
      playbackPeaks = computeWaveformPeaks(decoded);
      updateTransportUI();
      updateAlignUI();
      renderAllWaveforms();
      renderMarkers();
      setPlaybackStatus('Playback pronto! Clique em Liberar Som para iniciar.', 'ready');

      if (isAlignStudioOpen()) {
        loadAlignStudioBuffers(musica);
      }
    } catch (err) {
      if (token !== loadToken) return;
      console.error('Erro ao carregar playback:', err);
      setPlaybackStatus('Erro ao baixar/decodificar o playback.', 'error');
    }
  }

  function normalizeSearchText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function renderSongsList() {
    songsListEl.innerHTML = '';

    if (!repertorio.length) {
      return;
    }

    const queryNorm = normalizeSearchText(songSearchQuery);
    const filtered = queryNorm
      ? repertorio.filter((m) => normalizeSearchText(m.titulo || '').includes(queryNorm))
      : repertorio;

    if (!filtered.length) {
      const emptyEl = document.createElement('p');
      emptyEl.className = 'songs-status';
      emptyEl.textContent = 'Nenhuma música encontrada para este filtro.';
      songsListEl.appendChild(emptyEl);
      return;
    }

    for (const musica of filtered) {
      const row = document.createElement('div');
      row.className = 'song-item';
      const isSelected = Boolean(selectedSong && selectedSong.id === musica.id);
      const isConverting = Boolean(convertingSongId && convertingSongId === musica.id);
      if (isSelected) {
        row.classList.add('active');
      }

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'song-select-btn';

      const titleSpan = document.createElement('span');
      titleSpan.className = 'song-item-title';
      titleSpan.textContent = musica.titulo || 'Sem título';

      const tagSpan = document.createElement('span');
      tagSpan.className = 'song-item-tag';
      if (isConverting) {
        tagSpan.classList.add('is-converting');
        tagSpan.textContent = '⏳ Convertendo';
      } else if (isSelected) {
        tagSpan.textContent = '🎵 No Palco';
      } else {
        tagSpan.textContent = '✅ Pronta';
      }

      selectBtn.appendChild(titleSpan);
      selectBtn.appendChild(tagSpan);
      selectBtn.addEventListener('click', () => selectSong(musica));

      const actionsDiv = document.createElement('div');
      actionsDiv.className = 'song-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'song-action-btn song-edit-btn';
      editBtn.textContent = '✏️';
      editBtn.title = 'Editar música e links';
      editBtn.setAttribute('aria-label', `Editar ${musica.titulo || 'música'}`);
      editBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        startEditingSong(musica);
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'song-action-btn song-delete-btn';
      deleteBtn.textContent = '🗑️';
      deleteBtn.title = 'Excluir música';
      deleteBtn.disabled = isDeletingSong;
      deleteBtn.setAttribute('aria-label', `Excluir ${musica.titulo || 'música'}`);
      deleteBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        deleteSong(musica);
      });

      actionsDiv.appendChild(editBtn);
      actionsDiv.appendChild(deleteBtn);

      row.appendChild(selectBtn);
      row.appendChild(actionsDiv);
      songsListEl.appendChild(row);
    }
  }

  async function deleteSong(musica) {
    if (isDeletingSong) return;

    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      songsStatusEl.textContent = 'Configure o GitHub Token na aba Configurações para excluir músicas.';
      switchTab('config');
      return;
    }

    if (!window.confirm('Tem certeza que deseja excluir esta música do repertório?')) {
      return;
    }

    isDeletingSong = true;
    renderSongsList();
    songsStatusEl.textContent = `Excluindo "${musica.titulo || musica.id}"...`;

    try {
      const { nextList, headers } = await mutateRepertorioInGitHub(
        `chore: remove musica ${musica.titulo || musica.id}`,
        (remoteList) => remoteList.filter((item) => item.id !== musica.id)
      );

      repertorio = nextList;

      if (selectedSong && selectedSong.id === musica.id) {
        stopAlignPreview();
        stopLocalPlayback(false);
        playbackBuffer = null;
        selectedSong = null;
        clearAlignStudioState();
        currentSongNameEl.textContent = 'Nenhuma música selecionada';
        updateTransportUI();
        updateAlignUI();
        renderMarkers();
        setPlaybackStatus('Selecione uma música no repertório abaixo.', '');
        broadcast(buildVoiceStatePayload());
      }

      if (editingSongId === musica.id) {
        cancelEditingSong();
      }

      await evictSongAudioCache(musica);
      renderSongsList();
      songsStatusEl.textContent = 'Removendo arquivos de áudio do repositório...';

      const audioPaths = musica.audios
        ? Object.values(musica.audios).filter(Boolean).map((rel) => `docs/${String(rel).replace(/^\/+/, '')}`)
        : [
            `docs/audios/${musica.id}_playback.webm`,
            `docs/audios/${musica.id}_tenor1.webm`,
            `docs/audios/${musica.id}_tenor2.webm`,
            `docs/audios/${musica.id}_baritono.webm`,
            `docs/audios/${musica.id}_baixo.webm`,
            `docs/audios/${musica.id}_playback.mp3`,
            `docs/audios/${musica.id}_tenor1.mp3`,
            `docs/audios/${musica.id}_tenor2.mp3`,
            `docs/audios/${musica.id}_baritono.mp3`,
            `docs/audios/${musica.id}_baixo.mp3`,
          ];

      for (const audioPath of audioPaths) {
        try {
          await deleteFileInGitHubIfExists(
            parsedRepo.full,
            headers,
            audioPath,
            `chore: remove audio ${musica.id}`
          );
        } catch (audioErr) {
          console.warn(`Aviso ao remover ${audioPath}:`, audioErr);
        }
      }

      songsStatusEl.textContent = repertorio.length === 0
        ? 'Nenhuma música cadastrada no repertório ainda.'
        : `${repertorio.length} ${repertorio.length === 1 ? 'música disponível' : 'músicas disponíveis'}.`;
    } catch (err) {
      console.error('Erro ao excluir música:', err);
      songsStatusEl.textContent = `Erro ao excluir música (${err.message}).`;
    } finally {
      isDeletingSong = false;
      renderSongsList();
    }
  }

  async function fetchRepertorio() {
    songsStatusEl.textContent = 'Carregando repertório...';
    const url = `${getPagesBaseUrl()}/repertorio.json?t=${Date.now()}`;

    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      repertorio = applyLocalOffsetsCacheToRepertorio(Array.isArray(data) ? data : []);

      if (selectedSong) {
        const refreshedSong = repertorio.find((item) => item.id === selectedSong.id);
        if (refreshedSong) {
          selectedSong = refreshedSong;
        }
      }
      renderAlignSnippetSelect();
      updateAudioFormatBadges();
      if (teleprompterOpen && !teleprompterEditing) {
        renderTeleprompterLyrics();
      }

      if (repertorio.length === 0) {
        songsStatusEl.textContent = 'Nenhuma música cadastrada no repertório ainda.';
      } else {
        songsStatusEl.textContent = `${repertorio.length} ${repertorio.length === 1 ? 'música disponível' : 'músicas disponíveis'}.`;
      }
      renderSongsList();
    } catch (err) {
      console.error('Erro ao buscar repertório:', err);
      repertorio = [];
      renderSongsList();
      songsStatusEl.textContent = 'Não foi possível carregar o repertório. Verifique o repositório e GitHub Pages.';
    }
  }

  // =========================================================
  // CADASTRAR MÚSICA (ABA 2)
  // =========================================================
  function cleanTitleForLyrics(rawTitle) {
    return rawTitle
      .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
      .replace(/\b(playback|karaoke|instrumental|oficial|official|video|audio|hd|4k|lyrics|letra)\b/gi, ' ')
      .replace(/[-–|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripLrcTimestamps(syncedLyrics) {
    return syncedLyrics
      .replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '')
      .trim();
  }

  async function queryLrcLib(query) {
    const response = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`);
    if (!response.ok) return null;
    const results = await response.json();
    if (!Array.isArray(results) || results.length === 0) return null;

    const match = results.find((item) => item.plainLyrics || item.syncedLyrics);
    if (!match) return null;
    return match.plainLyrics || stripLrcTimestamps(match.syncedLyrics || '');
  }

  async function fetchLyricsForTitle(title) {
    if (!title) return;
    lookupStatusEl.className = 'field-hint';
    lookupStatusEl.textContent = 'Buscando letra no LRCLIB...';

    try {
      let lyrics = await queryLrcLib(title);
      if (!lyrics) {
        const cleaned = cleanTitleForLyrics(title);
        if (cleaned && cleaned !== title) {
          lyrics = await queryLrcLib(cleaned);
        }
      }

      if (lyrics) {
        inputLetra.value = lyrics;
        lookupStatusEl.className = 'field-hint ok';
        lookupStatusEl.textContent = 'Título e letra preenchidos! Revise antes de enviar.';
      } else {
        lookupStatusEl.className = 'field-hint';
        lookupStatusEl.textContent = 'Título preenchido, mas a letra não foi encontrada no LRCLIB. Cole manualmente.';
      }
    } catch (err) {
      console.error('Erro ao buscar letra:', err);
      lookupStatusEl.className = 'field-hint error';
      lookupStatusEl.textContent = 'Falha ao consultar LRCLIB. Preencha a letra manualmente.';
    }
  }

  function isValidHttpUrl(value) {
    try {
      const parsed = new URL(String(value || '').trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  function isMegaUrl(value) {
    return isValidHttpUrl(value) && /mega\.nz/i.test(String(value || ''));
  }

  async function lookupYoutubeMetadata(url) {
    const trimmed = (url || '').trim();
    if (!trimmed || trimmed === lastLookedUpUrl) return;

    if (!isValidHttpUrl(trimmed)) {
      return;
    }

    lastLookedUpUrl = trimmed;

    if (isMegaUrl(trimmed)) {
      lookupStatusEl.className = 'field-hint ok';
      lookupStatusEl.textContent = 'Link do MEGA detectado. Informe o título (a letra será buscada automaticamente se deixada em branco).';
      return;
    }

    lookupStatusEl.className = 'field-hint';
    lookupStatusEl.textContent = 'Consultando título no YouTube...';

    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(trimmed)}&format=json`;
      const response = await fetch(oembedUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data && data.title) {
        inputTitulo.value = data.title;
        await fetchLyricsForTitle(data.title);
      } else {
        lookupStatusEl.textContent = 'Não foi possível extrair o título automaticamente.';
      }
    } catch (_) {
      lookupStatusEl.className = 'field-hint';
      lookupStatusEl.textContent = 'Link não reconhecido pelo YouTube oEmbed. Preencha título e letra manualmente (ou deixe vazio para busca automática).';
    }
  }

  async function dispatchConverterWorkflow(parsedRepo, inputs) {
    const endpoint = `https://api.github.com/repos/${parsedRepo.full}/actions/workflows/${WORKFLOW_FILE}/dispatches`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${config.githubToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ref: 'main',
        inputs,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`HTTP ${response.status}: ${errBody}`);
    }
  }

  function setBatchImportStatus(badgeText, badgeState, message, actionsUrl = '') {
    if (!batchImportStatusBox || !batchImportBadge || !batchImportText) return;
    batchImportStatusBox.hidden = false;
    batchImportBadge.textContent = badgeText;
    batchImportBadge.className = 'workflow-badge';
    if (badgeState) {
      batchImportBadge.classList.add(badgeState);
    }
    batchImportText.textContent = message;

    if (batchImportLink) {
      if (actionsUrl) {
        batchImportLink.href = actionsUrl;
        batchImportLink.hidden = false;
      } else {
        batchImportLink.hidden = true;
      }
    }
  }

  function parseHybridBatchTxt(rawText) {
    const normalized = String(rawText || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n');

    const rawBlocks = normalized.split(/\n[ \t]*\n+/);
    const songs = [];
    const errors = [];
    let completeCount = 0;
    let megaFolderCount = 0;

    rawBlocks.forEach((rawBlock, idx) => {
      const lines = rawBlock
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('//'));

      if (lines.length === 0) return;

      const blockNum = idx + 1;

      if (lines.length === 6) {
        const [titulo, urlPlayback, urlTenor1, urlTenor2, urlBaritono, urlBaixo] = lines;
        const urls = [urlPlayback, urlTenor1, urlTenor2, urlBaritono, urlBaixo];
        if (!titulo || urls.some((u) => !isValidHttpUrl(u))) {
          errors.push(`Bloco ${blockNum} ("${titulo || 'sem título'}"): bloco de 6 linhas exige Título + 5 URLs válidas.`);
          return;
        }
        songs.push({
          format: 'complete',
          titulo,
          url_playback: urlPlayback,
          url_tenor1: urlTenor1,
          url_tenor2: urlTenor2,
          url_baritono: urlBaritono,
          url_baixo: urlBaixo,
          mega_kit_folder_url: '',
        });
        completeCount += 1;
        return;
      }

      if (lines.length === 3) {
        const [titulo, urlPlayback, megaFolderUrl] = lines;
        if (!titulo || !isValidHttpUrl(urlPlayback) || !isMegaUrl(megaFolderUrl)) {
          errors.push(`Bloco ${blockNum} ("${titulo || 'sem título'}"): bloco de 3 linhas exige Título + URL do Playback + URL da pasta MEGA (mega.nz).`);
          return;
        }
        songs.push({
          format: 'mega_folder',
          titulo,
          url_playback: urlPlayback,
          url_tenor1: '',
          url_tenor2: '',
          url_baritono: '',
          url_baixo: '',
          mega_kit_folder_url: megaFolderUrl,
        });
        megaFolderCount += 1;
        return;
      }

      if (lines.length === 2) {
        const [titulo, megaFolderUrl] = lines;
        if (!titulo || !isMegaUrl(megaFolderUrl)) {
          errors.push(`Bloco ${blockNum} ("${titulo || 'sem título'}"): bloco de 2 linhas exige Título + URL da pasta MEGA (mega.nz).`);
          return;
        }
        songs.push({
          format: 'mega_folder_full',
          titulo,
          url_playback: '',
          url_tenor1: '',
          url_tenor2: '',
          url_baritono: '',
          url_baixo: '',
          mega_kit_folder_url: megaFolderUrl,
        });
        megaFolderCount += 1;
        return;
      }

      errors.push(`Bloco ${blockNum} ("${lines[0]}"): ${lines.length} linha(s) — esperado 2 linhas (Pasta MEGA completa), 3 linhas (Playback + Pasta MEGA) ou 6 linhas (Completo).`);
    });

    return {
      songs,
      errors,
      completeCount,
      megaFolderCount,
    };
  }

  function delayMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function handleBatchTxtFileSelected(event) {
    const file = event.target && event.target.files ? event.target.files[0] : null;
    if (inputImportTxt) {
      inputImportTxt.value = '';
    }
    if (!file || isBatchImporting) return;

    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      setBatchImportStatus(
        'Configuração pendente',
        'error',
        'Informe seu GitHub Token e Repositório em ⚙️ Config antes de importar.'
      );
      switchTab('config');
      return;
    }

    let rawText = '';
    try {
      rawText = await file.text();
    } catch (err) {
      setBatchImportStatus('Erro', 'error', `Não foi possível ler o arquivo (${err.message}).`);
      return;
    }

    const { songs, errors, completeCount, megaFolderCount } = parseHybridBatchTxt(rawText);

    if (songs.length === 0) {
      const firstErr = errors.length > 0 ? ` Detalhe: ${errors[0]}` : '';
      setBatchImportStatus(
        'Arquivo inválido',
        'error',
        `Nenhuma música válida encontrada em "${file.name}". Use blocos de 2 linhas (Título + Pasta MEGA com os 5 áudios), 3 linhas (Título + Playback + Pasta MEGA) ou 6 linhas (Título + Playback + 4 vozes).${firstErr}`
      );
      return;
    }

    const formatLabel = (fmt) => {
      if (fmt === 'mega_folder_full') return 'Pasta MEGA (5 faixas)';
      if (fmt === 'mega_folder') return 'Playback + Pasta MEGA';
      return '6 links';
    };

    const previewTitles = songs
      .slice(0, 8)
      .map((s, i) => `${i + 1}. ${s.titulo} (${formatLabel(s.format)})`)
      .join('\n');
    const extraTitlesMsg = songs.length > 8 ? `\n... e mais ${songs.length - 8} música(s).` : '';
    const skippedMsg = errors.length > 0
      ? `\n\n⚠️ ${errors.length} bloco(s) ignorado(s):\n${errors.slice(0, 3).join('\n')}`
      : '';

    const summaryLine = `${songs.length} ${songs.length === 1 ? 'música pronta' : 'músicas prontas'} para importar (${completeCount} ${completeCount === 1 ? 'completa' : 'completas'} + ${megaFolderCount} via pasta MEGA). Iniciar envio e busca automática de letras?`;
    const confirmed = window.confirm(`${summaryLine}\n\n${previewTitles}${extraTitlesMsg}${skippedMsg}`);
    if (!confirmed) {
      setBatchImportStatus('Cancelado', '', `Importação de "${file.name}" cancelada pelo usuário.`);
      return;
    }

    const actionsUrl = `https://github.com/${parsedRepo.full}/actions/workflows/${WORKFLOW_FILE}`;
    isBatchImporting = true;
    if (btnImportTxt) btnImportTxt.disabled = true;

    let sentCount = 0;
    const failedSongs = [];

    try {
      for (let i = 0; i < songs.length; i += 1) {
        const song = songs[i];
        setBatchImportStatus(
          `Enviando ${i + 1}/${songs.length}`,
          '',
          `Disparando "${song.titulo}" (${song.format === 'complete' ? 'Links individuais' : formatLabel(song.format)})...`,
          actionsUrl
        );

        try {
          await dispatchConverterWorkflow(parsedRepo, {
            titulo: song.titulo,
            letra: '',
            url_playback: song.url_playback,
            url_tenor1: song.url_tenor1,
            url_tenor2: song.url_tenor2,
            url_baritono: song.url_baritono,
            url_baixo: song.url_baixo,
            mega_kit_folder_url: song.mega_kit_folder_url,
          });
          sentCount += 1;
        } catch (err) {
          console.error(`Erro ao disparar "${song.titulo}":`, err);
          failedSongs.push(`${song.titulo} (${err.message})`);
        }

        if (i < songs.length - 1) {
          setBatchImportStatus(
            `Aguardando (${i + 1}/${songs.length})`,
            '',
            `"${song.titulo}" enviada. Aguardando 3s antes da próxima música...`,
            actionsUrl
          );
          await delayMs(3000);
        }
      }

      if (failedSongs.length === 0) {
        setBatchImportStatus(
          'Lote enviado',
          'success',
          `${sentCount}/${songs.length} músicas enviadas ao GitHub Actions com busca automática de letras! Acompanhe a conversão em Actions e clique em 🔄 Atualizar ao terminar.`,
          actionsUrl
        );
      } else {
        setBatchImportStatus(
          'Parcial',
          'error',
          `${sentCount}/${songs.length} enviadas; ${failedSongs.length} falharam: ${failedSongs.slice(0, 2).join('; ')}`,
          actionsUrl
        );
      }
    } finally {
      isBatchImporting = false;
      if (btnImportTxt) btnImportTxt.disabled = false;
    }
  }

  function setWorkflowStatus(badgeText, badgeState, message, runUrl = '') {
    workflowStatusBox.hidden = false;
    workflowBadge.textContent = badgeText;
    workflowBadge.className = 'workflow-badge';
    if (badgeState) {
      workflowBadge.classList.add(badgeState);
    }
    workflowStatusText.textContent = message;

    if (runUrl) {
      workflowRunLink.href = runUrl;
      workflowRunLink.hidden = false;
    } else {
      workflowRunLink.hidden = true;
    }
  }

  function stopWorkflowPolling() {
    if (workflowPollTimer !== null) {
      clearInterval(workflowPollTimer);
      workflowPollTimer = null;
    }
  }

  function startWorkflowPolling(repoFull, token, dispatchTimestamp) {
    stopWorkflowPolling();
    let trackedRunId = null;

    const pollOnce = async () => {
      const headers = {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
      };

      try {
        if (!trackedRunId) {
          const runsUrl = `https://api.github.com/repos/${repoFull}/actions/workflows/${WORKFLOW_FILE}/runs?event=workflow_dispatch&per_page=5`;
          const res = await fetch(runsUrl, { headers, cache: 'no-store' });
          if (!res.ok) return;
          const data = await res.json();
          const runs = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
          const match = runs.find(
            (run) => new Date(run.created_at).getTime() >= dispatchTimestamp - 15000
          );

          if (!match) {
            setWorkflowStatus(
              'Na fila',
              '',
              'Workflow disparado! Aguardando o GitHub Actions iniciar a execução...'
            );
            return;
          }
          trackedRunId = match.id;
        }

        const runUrl = `https://api.github.com/repos/${repoFull}/actions/runs/${trackedRunId}`;
        const runRes = await fetch(runUrl, { headers, cache: 'no-store' });
        if (!runRes.ok) return;
        const run = await runRes.json();

        if (run.status !== 'completed') {
          const label = run.status === 'in_progress' ? 'Convertendo' : 'Na fila';
          const msg = run.status === 'in_progress'
            ? 'Baixando e convertendo os 5 áudios na nuvem...'
            : 'Execução localizada na fila do GitHub Actions...';
          setWorkflowStatus(label, '', msg, run.html_url);
          return;
        }

        stopWorkflowPolling();
        btnConvert.disabled = false;
        convertingSongId = null;

        if (run.conclusion === 'success') {
          const wasEditing = Boolean(editingSongId);
          setWorkflowStatus(
            'Concluído',
            'success',
            wasEditing
              ? 'Música reconvertida e atualizada no repertório! Atualizando lista...'
              : 'Música convertida e salva no repertório! Atualizando lista...',
            run.html_url
          );
          if (wasEditing) {
            const editedSong = repertorio.find((item) => item.id === editingSongId);
            if (editedSong) {
              evictSongAudioCache(editedSong);
            }
            cancelEditingSong();
          } else {
            formCadastrar.reset();
            syncManualFormRequiredFields();
            lastLookedUpUrl = '';
            lookupStatusEl.className = 'field-hint';
            lookupStatusEl.textContent = 'Cole o link do playback para buscar título e letra automaticamente.';
          }
          fetchRepertorio();
        } else {
          setWorkflowStatus(
            'Falhou',
            'error',
            `A execução terminou com status: ${run.conclusion || 'erro'}. Verifique o log no GitHub.`,
            run.html_url
          );
        }
      } catch (err) {
        console.error('Erro ao consultar status do workflow:', err);
      }
    };

    pollOnce();
    workflowPollTimer = setInterval(pollOnce, WORKFLOW_POLL_MS);
  }

  function syncManualFormRequiredFields() {
    const hasMegaFolder = Boolean(inputMegaKitFolder && inputMegaKitFolder.value.trim());
    const requireIndividualLinks = !editingSongId && !hasMegaFolder;
    inputUrlPlayback.required = requireIndividualLinks;
    inputUrlTenor1.required = requireIndividualLinks;
    inputUrlTenor2.required = requireIndividualLinks;
    inputUrlBaritono.required = requireIndividualLinks;
    inputUrlBaixo.required = requireIndividualLinks;
  }

  function startEditingSong(musica) {
    const links = musica.links || {};
    editingSongId = musica.id;
    editingOriginalLinks = {
      playback: (links.playback || '').trim(),
      tenor1: (links.tenor1 || '').trim(),
      tenor2: (links.tenor2 || '').trim(),
      baritono: (links.baritono || '').trim(),
      baixo: (links.baixo || '').trim(),
      megaKitFolder: (links.megaKitFolder || '').trim(),
    };

    inputTitulo.value = musica.titulo || '';
    inputLetra.value = musica.letra || '';
    inputUrlPlayback.value = editingOriginalLinks.playback;
    inputUrlTenor1.value = editingOriginalLinks.tenor1;
    inputUrlTenor2.value = editingOriginalLinks.tenor2;
    inputUrlBaritono.value = editingOriginalLinks.baritono;
    inputUrlBaixo.value = editingOriginalLinks.baixo;
    if (inputMegaKitFolder) {
      inputMegaKitFolder.value = editingOriginalLinks.megaKitFolder;
    }
    lastLookedUpUrl = editingOriginalLinks.playback;

    syncManualFormRequiredFields();
    inputForceReconvert.checked = false;
    forceReconvertRow.hidden = false;
    editModeText.textContent = `✏️ Editando: ${musica.titulo || musica.id}`;
    editModeBanner.hidden = false;
    btnConvert.textContent = 'Salvar / Reconverter na Nuvem';
    workflowStatusBox.hidden = true;
    lookupStatusEl.className = 'field-hint';
    lookupStatusEl.textContent = 'Edite título/letra para salvar na hora ou altere um link para reconverter os áudios.';

    switchTab('cadastrar');
  }

  function cancelEditingSong() {
    editingSongId = null;
    editingOriginalLinks = null;
    lastLookedUpUrl = '';
    formCadastrar.reset();
    syncManualFormRequiredFields();
    inputForceReconvert.checked = false;
    forceReconvertRow.hidden = true;
    editModeBanner.hidden = true;
    btnConvert.textContent = 'Converter e Salvar na Nuvem';
    lookupStatusEl.className = 'field-hint';
    lookupStatusEl.textContent = 'Cole o link do playback para buscar título e letra automaticamente.';
    if (drawerCadastrar) {
      drawerCadastrar.open = false;
    }
  }

  async function handleCadastrarSubmit(event) {
    event.preventDefault();

    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      setWorkflowStatus(
        'Configuração pendente',
        'error',
        'Informe seu GitHub Token e Repositório na aba Configurações antes de converter.'
      );
      switchTab('config');
      return;
    }

    const titulo = inputTitulo.value.trim();
    const letra = inputLetra.value.trim();
    const currentLinks = {
      playback: inputUrlPlayback.value.trim(),
      tenor1: inputUrlTenor1.value.trim(),
      tenor2: inputUrlTenor2.value.trim(),
      baritono: inputUrlBaritono.value.trim(),
      baixo: inputUrlBaixo.value.trim(),
      megaKitFolder: inputMegaKitFolder ? inputMegaKitFolder.value.trim() : '',
    };

    if (currentLinks.megaKitFolder && !isMegaUrl(currentLinks.megaKitFolder)) {
      setWorkflowStatus(
        'Link inválido',
        'error',
        'Informe uma URL válida da pasta do MEGA (contendo mega.nz).'
      );
      return;
    }

    const hasAllFiveLinks = ['playback', 'tenor1', 'tenor2', 'baritono', 'baixo'].every(
      (key) => Boolean(currentLinks[key])
    );

    if (editingSongId) {
      const orig = editingOriginalLinks || {
        playback: '',
        tenor1: '',
        tenor2: '',
        baritono: '',
        baixo: '',
        megaKitFolder: '',
      };
      const linksChanged = ['playback', 'tenor1', 'tenor2', 'baritono', 'baixo', 'megaKitFolder'].some(
        (key) => currentLinks[key] !== orig[key] && currentLinks[key] !== ''
      );
      const forceReconvert = inputForceReconvert.checked;

      if (!linksChanged && !forceReconvert) {
        btnConvert.disabled = true;
        setWorkflowStatus('Salvando', '', 'Atualizando título e letra diretamente em docs/repertorio.json...');

        try {
          const targetId = editingSongId;
          let updatedIndex = -1;
          const { nextList } = await mutateRepertorioInGitHub(
            `chore: edita musica ${titulo}`,
            (remoteList) => {
              const idx = remoteList.findIndex((item) => item.id === targetId);
              if (idx === -1) {
                throw new Error('Música não encontrada no repertório remoto.');
              }
              updatedIndex = idx;
              remoteList[idx] = {
                ...remoteList[idx],
                titulo,
                letra,
              };
              return remoteList;
            }
          );

          repertorio = nextList;
          if (selectedSong && selectedSong.id === targetId && updatedIndex !== -1) {
            selectedSong = nextList[updatedIndex];
            currentSongNameEl.textContent = selectedSong.titulo || 'Música sem título';
            broadcast({
              acao: 'MUSICA_SELECIONADA',
              musicaId: selectedSong.id,
              titulo: selectedSong.titulo || null,
              letra: selectedSong.letra || '',
            });
          }

          renderSongsList();
          cancelEditingSong();
          setWorkflowStatus('Salvo', 'success', 'Título e letra atualizados na nuvem!');
        } catch (err) {
          console.error('Erro ao atualizar metadados:', err);
          setWorkflowStatus('Erro', 'error', `Falha ao atualizar repertório (${err.message}).`);
        } finally {
          btnConvert.disabled = false;
        }
        return;
      }

      if (!currentLinks.megaKitFolder && !hasAllFiveLinks) {
        setWorkflowStatus(
          'Links incompletos',
          'error',
          'Para reconverter os áudios, informe a Pasta do Kit no MEGA ou preencha os 5 links (Playback e as 4 vozes).'
        );
        return;
      }
    } else if (!currentLinks.megaKitFolder && !hasAllFiveLinks) {
      setWorkflowStatus(
        'Links incompletos',
        'error',
        'Informe a Pasta do Kit no MEGA ou preencha os 5 links (Playback e as 4 vozes).'
      );
      return;
    }

    const inputs = {
      titulo,
      letra,
      url_playback: currentLinks.playback,
      url_tenor1: currentLinks.tenor1,
      url_tenor2: currentLinks.tenor2,
      url_baritono: currentLinks.baritono,
      url_baixo: currentLinks.baixo,
      mega_kit_folder_url: currentLinks.megaKitFolder,
    };
    if (editingSongId) {
      inputs.musicaId = editingSongId;
    }

    btnConvert.disabled = true;
    convertingSongId = editingSongId || '__new__';
    renderSongsList();
    const dispatchTimestamp = Date.now();
    setWorkflowStatus(
      'Enviando',
      '',
      editingSongId
        ? 'Disparando reconversão dos áudios no GitHub Actions...'
        : 'Disparando robô de conversão no GitHub Actions...'
    );

    try {
      await dispatchConverterWorkflow(parsedRepo, inputs);

      setWorkflowStatus(
        'Disparado',
        '',
        'Workflow iniciado! Acompanhando status a cada 5 segundos...'
      );
      startWorkflowPolling(parsedRepo.full, config.githubToken, dispatchTimestamp);
    } catch (err) {
      console.error('Erro ao disparar workflow:', err);
      btnConvert.disabled = false;
      convertingSongId = null;
      renderSongsList();
      setWorkflowStatus(
        'Erro',
        'error',
        `Não foi possível iniciar o workflow (${err.message}). Confira o Token, o repositório e se o workflow já foi enviado ao GitHub.`
      );
    }
  }

  // =========================================================
  // TELEPROMPTER DE PALCO SINCRONIZADO
  // =========================================================
  function setTeleprompterFontSize(px) {
    const parsed = Number(px);
    const clamped = Number.isFinite(parsed) ? Math.min(76, Math.max(32, Math.round(parsed))) : 48;
    teleprompterFontSize = clamped;
    if (tpLyricsDisplayEl) {
      tpLyricsDisplayEl.style.fontSize = `${clamped}px`;
    }
    if (tpFontSizeLabelEl) {
      tpFontSizeLabelEl.textContent = `${clamped}px`;
    }
    try {
      localStorage.setItem(TP_FONT_STORAGE_KEY, String(clamped));
    } catch (_) {}
  }

  function setTeleprompterScrollSpeed(val) {
    const parsed = Number(val);
    const clamped = Number.isFinite(parsed) ? Math.min(2.0, Math.max(0.5, parsed)) : 1.0;
    teleprompterScrollSpeed = Number(clamped.toFixed(2));
    if (tpScrollSpeedSlider) {
      tpScrollSpeedSlider.value = String(teleprompterScrollSpeed);
    }
    if (tpSpeedLabelEl) {
      tpSpeedLabelEl.textContent = `${teleprompterScrollSpeed.toFixed(2)}x`;
    }
    try {
      localStorage.setItem(TP_SPEED_STORAGE_KEY, teleprompterScrollSpeed.toFixed(2));
    } catch (_) {}
  }

  function parseTimedLyrics(rawText) {
    const lines = String(rawText || '').split(/\r?\n/);
    const timeRegex = /^\s*\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
    const entries = [];
    let timedCount = 0;

    for (const line of lines) {
      const match = timeRegex.exec(line);
      if (match) {
        timedCount += 1;
        const mins = Number(match[1]) || 0;
        const secs = Number(match[2]) || 0;
        const fracRaw = match[3] || '';
        const frac = fracRaw ? Number(`0.${fracRaw}`) : 0;
        const timeSec = mins * 60 + secs + frac;
        entries.push({
          timeSec,
          text: match[4] || '',
          el: null,
        });
      } else if (entries.length > 0) {
        entries[entries.length - 1].text = `${entries[entries.length - 1].text}\n${line}`;
      }
    }

    if (timedCount < 2) {
      return null;
    }

    entries.sort((a, b) => a.timeSec - b.timeSec);
    return entries;
  }

  function applyProgrammaticTpScroll(targetTop) {
    if (!teleprompterViewport) return;
    const maxScroll = Math.max(0, teleprompterViewport.scrollHeight - teleprompterViewport.clientHeight);
    const clampedTop = Math.max(0, Math.min(maxScroll, targetTop));
    programmaticTpScrollUntil = performance.now() + 140;
    lastProgrammaticTpScrollTop = clampedTop;
    teleprompterViewport.scrollTop = clampedTop;
  }

  function getTeleprompterAudioState() {
    if (isPlaying && playbackBuffer) {
      return {
        active: true,
        source: 'palco',
        currentTime: getCurrentPlaybackPosition(),
        duration: playbackBuffer.duration,
      };
    }
    if (previewIsPlaying && playbackBuffer) {
      const previewPos = getPreviewMasterPosition();
      return {
        active: true,
        source: 'estudio',
        currentTime: previewPos !== null ? previewPos : alignGuideTimeSec,
        duration: playbackBuffer.duration,
      };
    }
    return {
      active: false,
      source: 'parado',
      currentTime: playbackBuffer ? getCurrentPlaybackPosition() : 0,
      duration: playbackBuffer ? playbackBuffer.duration : 0,
    };
  }

  function updateTimedLyricHighlights(activeIdx) {
    if (!parsedTimedLyrics || activeIdx === tpCurrentTimedIndex) return;
    tpCurrentTimedIndex = activeIdx;
    for (let i = 0; i < parsedTimedLyrics.length; i += 1) {
      const el = parsedTimedLyrics[i].el;
      if (!el) continue;
      el.classList.toggle('is-current', i === activeIdx);
      el.classList.toggle('is-past', i < activeIdx);
    }
  }

  function computeTeleprompterTargetScrollTop(currentTime, duration) {
    if (!teleprompterViewport) return 0;
    const maxScroll = Math.max(0, teleprompterViewport.scrollHeight - teleprompterViewport.clientHeight);
    if (maxScroll <= 0) return 0;

    if (parsedTimedLyrics && parsedTimedLyrics.length > 0) {
      let activeIdx = -1;
      for (let i = 0; i < parsedTimedLyrics.length; i += 1) {
        if (parsedTimedLyrics[i].timeSec <= currentTime) {
          activeIdx = i;
        } else {
          break;
        }
      }
      updateTimedLyricHighlights(activeIdx);

      const centerOffset = (entry) => {
        if (!entry || !entry.el) return 0;
        return entry.el.offsetTop + (entry.el.offsetHeight / 2) - (teleprompterViewport.clientHeight / 2);
      };

      let target = 0;
      if (activeIdx < 0) {
        const first = parsedTimedLyrics[0];
        const firstCenter = Math.max(0, centerOffset(first));
        const ratio = first.timeSec > 0 ? Math.max(0, Math.min(1, currentTime / first.timeSec)) : 1;
        target = firstCenter * ratio;
      } else if (activeIdx + 1 < parsedTimedLyrics.length) {
        const cur = parsedTimedLyrics[activeIdx];
        const next = parsedTimedLyrics[activeIdx + 1];
        const curCenter = centerOffset(cur);
        const nextCenter = centerOffset(next);
        const span = Math.max(0.1, next.timeSec - cur.timeSec);
        const frac = Math.max(0, Math.min(1, (currentTime - cur.timeSec) / span));
        target = curCenter + (nextCenter - curCenter) * frac;
      } else {
        target = centerOffset(parsedTimedLyrics[activeIdx]);
      }

      return Math.max(0, Math.min(maxScroll, target));
    }

    if (duration <= 0) return 0;
    const progress = Math.min(1, Math.max(0, (currentTime / duration) * teleprompterScrollSpeed));
    return progress * maxScroll;
  }

  function updateTeleprompterSyncBadge(audioState) {
    if (!tpSyncModeBadgeEl) return;
    tpSyncModeBadgeEl.classList.remove('is-synced', 'is-manual');

    if (teleprompterManualOverride) {
      tpSyncModeBadgeEl.textContent = '✋ Rolagem manual';
      tpSyncModeBadgeEl.classList.add('is-manual');
      if (btnTeleprompterRecenter) {
        btnTeleprompterRecenter.hidden = teleprompterEditing;
      }
      return;
    }

    if (btnTeleprompterRecenter) {
      btnTeleprompterRecenter.hidden = true;
    }

    if (audioState && audioState.active) {
      tpSyncModeBadgeEl.textContent = audioState.source === 'estudio'
        ? '● Sincronizado (Estúdio)'
        : '● Sincronizado (Palco)';
      tpSyncModeBadgeEl.classList.add('is-synced');
    } else {
      tpSyncModeBadgeEl.textContent = 'Pronto • Aguardando áudio';
    }
  }

  function renderTeleprompterLyrics() {
    if (!tpLyricsDisplayEl || !tpSongTitleEl) return;
    tpCurrentTimedIndex = -1;
    parsedTimedLyrics = null;
    tpLyricsDisplayEl.classList.remove('tp-empty-lyrics');

    if (!selectedSong) {
      tpSongTitleEl.textContent = 'Nenhuma música selecionada';
      tpLyricsDisplayEl.textContent = 'Selecione uma música no repertório para exibir a letra no teleprompter.';
      tpLyricsDisplayEl.classList.add('tp-empty-lyrics');
      return;
    }

    tpSongTitleEl.textContent = selectedSong.titulo || 'Música sem título';
    const rawLyrics = String(selectedSong.letra || '');
    if (!rawLyrics.trim()) {
      tpLyricsDisplayEl.textContent = 'Sem letra cadastrada para esta música.\nClique em ✏️ Editar Letra para colar e salvar na nuvem.';
      tpLyricsDisplayEl.classList.add('tp-empty-lyrics');
      return;
    }

    const timed = parseTimedLyrics(rawLyrics);
    if (timed) {
      parsedTimedLyrics = timed;
      tpLyricsDisplayEl.textContent = '';
      for (const entry of parsedTimedLyrics) {
        const lineEl = document.createElement('div');
        lineEl.className = 'tp-lyric-line';
        lineEl.textContent = entry.text || ' ';
        entry.el = lineEl;
        tpLyricsDisplayEl.appendChild(lineEl);
      }
    } else {
      tpLyricsDisplayEl.textContent = rawLyrics;
    }
  }

  function triggerTeleprompterManualOverride() {
    if (!teleprompterOpen || teleprompterEditing) return;
    if (!teleprompterManualOverride) {
      teleprompterManualOverride = true;
      tpRecentering = false;
    }
    if (btnTeleprompterRecenter) {
      btnTeleprompterRecenter.hidden = false;
    }
    updateTeleprompterSyncBadge(getTeleprompterAudioState());
  }

  function recenterTeleprompter() {
    if (!teleprompterOpen) return;
    teleprompterManualOverride = false;
    tpRecentering = true;
    if (btnTeleprompterRecenter) {
      btnTeleprompterRecenter.hidden = true;
    }
    const audioState = getTeleprompterAudioState();
    updateTeleprompterSyncBadge(audioState);
    if (audioState.duration > 0 && !audioState.active) {
      const target = computeTeleprompterTargetScrollTop(audioState.currentTime, audioState.duration);
      applyProgrammaticTpScroll(target);
      tpRecentering = false;
    }
  }

  function nudgeTeleprompterScroll(deltaPx) {
    if (!teleprompterOpen || teleprompterEditing || !teleprompterViewport) return;
    triggerTeleprompterManualOverride();
    const maxScroll = Math.max(0, teleprompterViewport.scrollHeight - teleprompterViewport.clientHeight);
    const nextTop = Math.max(0, Math.min(maxScroll, teleprompterViewport.scrollTop + deltaPx));
    programmaticTpScrollUntil = performance.now() + 100;
    lastProgrammaticTpScrollTop = nextTop;
    teleprompterViewport.scrollTop = nextTop;
  }

  function stopTeleprompterLoop() {
    if (teleprompterRafId !== null) {
      cancelAnimationFrame(teleprompterRafId);
      teleprompterRafId = null;
    }
  }

  function teleprompterTick() {
    if (!teleprompterOpen) {
      teleprompterRafId = null;
      return;
    }

    const audioState = getTeleprompterAudioState();
    if (tpTimeDisplayEl) {
      tpTimeDisplayEl.textContent = `${formatTime(audioState.currentTime)} / ${formatTime(audioState.duration)}`;
    }
    updateTeleprompterSyncBadge(audioState);

    if (!teleprompterEditing && !teleprompterManualOverride && audioState.duration > 0 && teleprompterViewport) {
      if (lastTpSyncedTime === null || Math.abs(audioState.currentTime - lastTpSyncedTime) > 0.05) {
        lastTpSyncedTime = audioState.currentTime;
        if (!audioState.active) {
          tpRecentering = true;
        }
      }
      const target = computeTeleprompterTargetScrollTop(audioState.currentTime, audioState.duration);
      if (audioState.active || tpRecentering) {
        const diff = target - teleprompterViewport.scrollTop;
        if (Math.abs(diff) < 0.75) {
          applyProgrammaticTpScroll(target);
          tpRecentering = false;
        } else {
          const lerpFactor = tpRecentering
            ? 0.22
            : Math.min(0.28, Math.max(0.05, 0.1 * teleprompterScrollSpeed));
          applyProgrammaticTpScroll(teleprompterViewport.scrollTop + diff * lerpFactor);
        }
      }
    }

    teleprompterRafId = requestAnimationFrame(teleprompterTick);
  }

  function syncTeleprompterTransportButtons() {
    if (!btnTpPlay || !btnTpPause || !btnTpReset) return;
    btnTpPlay.textContent = !isPlaying && tempoAtualSegundos > 0 ? '▶ Continuar' : '▶ Liberar';
    btnTpPlay.disabled = !playbackBuffer;
    btnTpPause.disabled = !playbackBuffer || !isPlaying;
    btnTpReset.disabled = !playbackBuffer || (!isPlaying && tempoAtualSegundos <= 0);
  }

  function toggleTeleprompterEdit(forceState = null) {
    const nextEditing = forceState === null ? !teleprompterEditing : Boolean(forceState);
    if (nextEditing && !selectedSong) {
      setPlaybackStatus('Selecione uma música antes de editar a letra.', 'error');
      return;
    }

    teleprompterEditing = nextEditing;
    if (btnTpEditLyrics) {
      btnTpEditLyrics.classList.toggle('is-active', nextEditing);
    }
    if (tpEditorPanel) {
      tpEditorPanel.hidden = !nextEditing;
    }
    if (tpEditStatusEl) {
      tpEditStatusEl.textContent = '';
      tpEditStatusEl.className = 'tp-edit-status';
    }

    if (nextEditing) {
      if (btnTeleprompterRecenter) {
        btnTeleprompterRecenter.hidden = true;
      }
      if (tpLyricsTextarea && selectedSong) {
        tpLyricsTextarea.value = selectedSong.letra || '';
        requestAnimationFrame(() => tpLyricsTextarea.focus());
      }
    } else {
      updateTeleprompterSyncBadge(getTeleprompterAudioState());
      if (teleprompterViewport && teleprompterOpen) {
        requestAnimationFrame(() => teleprompterViewport.focus());
      }
    }
  }

  async function saveTeleprompterLyricsToGitHub() {
    if (!selectedSong || isSavingTpLyrics || !tpLyricsTextarea) return;
    const targetSongId = selectedSong.id;
    const newLyrics = tpLyricsTextarea.value || '';

    isSavingTpLyrics = true;
    if (btnTpSaveLyrics) btnTpSaveLyrics.disabled = true;
    if (tpEditStatusEl) {
      tpEditStatusEl.className = 'tp-edit-status';
      tpEditStatusEl.textContent = 'Salvando letra no GitHub...';
    }

    try {
      const { nextList } = await mutateRepertorioInGitHub(
        `Atualizar letra: ${selectedSong.titulo || targetSongId}`,
        (list) => {
          const idx = list.findIndex((item) => item.id === targetSongId);
          if (idx === -1) {
            throw new Error('Música não encontrada no repertório remoto.');
          }
          list[idx] = { ...list[idx], letra: newLyrics };
          return list;
        }
      );

      repertorio = nextList;
      const updated = repertorio.find((item) => item.id === targetSongId);
      if (updated) {
        selectedSong = updated;
      } else if (selectedSong.id === targetSongId) {
        selectedSong.letra = newLyrics;
      }

      if (editingSongId === targetSongId && inputLetra) {
        inputLetra.value = newLyrics;
      }

      broadcast({
        acao: 'MUSICA_SELECIONADA',
        musicaId: selectedSong.id,
        titulo: selectedSong.titulo || null,
        letra: newLyrics,
        musicaAtualDados: buildCurrentSongData(),
      });

      renderSongsList();
      renderTeleprompterLyrics();
      toggleTeleprompterEdit(false);
      setPlaybackStatus('Letra salva na nuvem e sincronizada com o teleprompter!', 'ready');
    } catch (err) {
      console.error('Erro ao salvar letra no GitHub:', err);
      if (tpEditStatusEl) {
        tpEditStatusEl.className = 'tp-edit-status error';
        tpEditStatusEl.textContent = err.message === 'MISSING_CONFIG'
          ? 'Configure o Token e Repositório em ⚙️ Config primeiro.'
          : `Erro ao salvar: ${err.message}`;
      }
    } finally {
      isSavingTpLyrics = false;
      if (btnTpSaveLyrics) btnTpSaveLyrics.disabled = false;
    }
  }

  function openTeleprompter() {
    if (!teleprompterOverlay) return;
    teleprompterOpen = true;
    teleprompterManualOverride = false;
    tpRecentering = false;
    lastTpSyncedTime = null;
    toggleTeleprompterEdit(false);
    teleprompterOverlay.hidden = false;
    renderTeleprompterLyrics();
    syncTeleprompterTransportButtons();

    requestAnimationFrame(() => {
      const audioState = getTeleprompterAudioState();
      if (audioState.duration > 0) {
        const target = computeTeleprompterTargetScrollTop(audioState.currentTime, audioState.duration);
        applyProgrammaticTpScroll(target);
      } else {
        applyProgrammaticTpScroll(0);
      }
      if (teleprompterViewport) {
        teleprompterViewport.focus();
      }
    });

    stopTeleprompterLoop();
    teleprompterRafId = requestAnimationFrame(teleprompterTick);
  }

  function closeTeleprompter() {
    if (!teleprompterOverlay) return;
    teleprompterOpen = false;
    tpRecentering = false;
    toggleTeleprompterEdit(false);
    teleprompterOverlay.hidden = true;
    stopTeleprompterLoop();
  }

  // =========================================================
  // EVENT LISTENERS & INICIALIZAÇÃO
  // =========================================================
  if (btnOpenConfig) {
    btnOpenConfig.addEventListener('click', openConfigModal);
  }
  if (btnCloseConfig) {
    btnCloseConfig.addEventListener('click', closeConfigModal);
  }
  if (configModal) {
    configModal.addEventListener('click', (event) => {
      if (event.target === configModal) {
        closeConfigModal();
      }
    });
  }
  if (btnOpenTeleprompter) {
    btnOpenTeleprompter.addEventListener('click', openTeleprompter);
  }
  if (btnCloseTeleprompter) {
    btnCloseTeleprompter.addEventListener('click', closeTeleprompter);
  }
  if (teleprompterOverlay) {
    teleprompterOverlay.addEventListener('click', (event) => {
      if (event.target === teleprompterOverlay) {
        closeTeleprompter();
      }
    });
  }
  if (btnTpFontDec) {
    btnTpFontDec.addEventListener('click', () => setTeleprompterFontSize(teleprompterFontSize - 4));
  }
  if (btnTpFontInc) {
    btnTpFontInc.addEventListener('click', () => setTeleprompterFontSize(teleprompterFontSize + 4));
  }
  if (tpScrollSpeedSlider) {
    tpScrollSpeedSlider.addEventListener('input', () => {
      setTeleprompterScrollSpeed(Number(tpScrollSpeedSlider.value));
    });
  }
  if (btnTpEditLyrics) {
    btnTpEditLyrics.addEventListener('click', () => toggleTeleprompterEdit());
  }
  if (btnTpCancelEdit) {
    btnTpCancelEdit.addEventListener('click', () => toggleTeleprompterEdit(false));
  }
  if (btnTpSaveLyrics) {
    btnTpSaveLyrics.addEventListener('click', saveTeleprompterLyricsToGitHub);
  }
  if (btnTeleprompterRecenter) {
    btnTeleprompterRecenter.addEventListener('click', recenterTeleprompter);
  }
  if (btnTpScrollUp && teleprompterViewport) {
    btnTpScrollUp.addEventListener('click', () => {
      const step = Math.max(120, Math.round(teleprompterViewport.clientHeight * 0.25));
      nudgeTeleprompterScroll(-step);
    });
  }
  if (btnTpScrollDown && teleprompterViewport) {
    btnTpScrollDown.addEventListener('click', () => {
      const step = Math.max(120, Math.round(teleprompterViewport.clientHeight * 0.25));
      nudgeTeleprompterScroll(step);
    });
  }
  if (btnTpPlay) {
    btnTpPlay.addEventListener('click', () => startSyncedPlayback());
  }
  if (btnTpPause) {
    btnTpPause.addEventListener('click', pauseAllPlayback);
  }
  if (btnTpReset) {
    btnTpReset.addEventListener('click', resetPlaybackToStart);
  }
  if (teleprompterViewport) {
    teleprompterViewport.addEventListener('wheel', triggerTeleprompterManualOverride, { passive: true });
    teleprompterViewport.addEventListener('touchstart', triggerTeleprompterManualOverride, { passive: true });
    teleprompterViewport.addEventListener('scroll', () => {
      if (!teleprompterOpen || teleprompterEditing) return;
      if (performance.now() <= programmaticTpScrollUntil) return;
      if (
        lastProgrammaticTpScrollTop !== null
        && Math.abs(teleprompterViewport.scrollTop - lastProgrammaticTpScrollTop) <= 2
      ) {
        return;
      }
      triggerTeleprompterManualOverride();
    });
  }
  document.addEventListener('keydown', (event) => {
    if (teleprompterOpen) {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (teleprompterEditing) {
          toggleTeleprompterEdit(false);
        } else {
          closeTeleprompter();
        }
        return;
      }

      const tagName = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : '';
      if (teleprompterEditing || tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        nudgeTeleprompterScroll(-140);
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        nudgeTeleprompterScroll(140);
        return;
      }
      if ((event.key === ' ' || event.key === 'Enter') && teleprompterManualOverride) {
        event.preventDefault();
        recenterTeleprompter();
        return;
      }
    }

    if (event.key === 'Escape' && configModal && !configModal.hidden) {
      closeConfigModal();
    }
  });
  if (inputSongSearch) {
    inputSongSearch.addEventListener('input', () => {
      songSearchQuery = inputSongSearch.value || '';
      renderSongsList();
    });
  }
  if (btnRegenPassword) {
    btnRegenPassword.addEventListener('click', regenerateRoomPassword);
  }
  if (btnCopyCantores) {
    btnCopyCantores.addEventListener('click', () => copyWhatsappInvite(false));
  }
  if (btnCopyMesa) {
    btnCopyMesa.addEventListener('click', () => copyWhatsappInvite(true));
  }
  if (btnSyncPulse) {
    btnSyncPulse.addEventListener('click', sendManualSyncPulse);
  }

  for (const light of voiceLights) {
    const voz = light.dataset.voz;
    const toggleBtn = light.querySelector('.voice-toggle-btn');
    const releaseBtn = light.querySelector('.voice-release-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => toggleVoiceMute(voz));
    }
    if (releaseBtn) {
      releaseBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        releaseVoice(voz);
      });
    }
  }

  btnReconnectHost.addEventListener('click', initHostPeer);
  btnPlay.addEventListener('click', () => startSyncedPlayback());
  btnPause.addEventListener('click', pauseAllPlayback);
  btnReset.addEventListener('click', resetPlaybackToStart);
  btnCaptureTime.addEventListener('click', handleCaptureMarkerTime);
  formMarker.addEventListener('submit', handleMarkerSubmit);
  btnRefreshSongs.addEventListener('click', fetchRepertorio);

  pcVolumeSlider.addEventListener('input', (event) => {
    updatePcVolume(event.target.value);
  });

  playbackScrubber.addEventListener('pointerdown', () => {
    isScrubbing = true;
  });

  playbackScrubber.addEventListener('mousedown', () => {
    isScrubbing = true;
  });

  playbackScrubber.addEventListener('touchstart', () => {
    isScrubbing = true;
  }, { passive: true });

  playbackScrubber.addEventListener('input', () => {
    if (!playbackBuffer) return;
    isScrubbing = true;
    const previewSec = Math.min(playbackBuffer.duration, Math.max(0, Number(playbackScrubber.value) || 0));
    const formatted = formatTime(previewSec);
    playbackCurrentTimeEl.textContent = formatted;
    const pct = playbackBuffer.duration > 0 ? (previewSec / playbackBuffer.duration) * 100 : 0;
    playbackScrubber.style.setProperty('--scrubber-pct', `${pct.toFixed(2)}%`);

    lastCapturedFormatted = formatted;
    lastCapturedSeconds = Number(previewSec.toFixed(1));
    inputMarkerTime.value = formatted;
  });

  playbackScrubber.addEventListener('change', () => {
    isScrubbing = false;
    if (!playbackBuffer) return;
    const novoTempo = Math.min(playbackBuffer.duration, Math.max(0, Number(playbackScrubber.value) || 0));
    const formatted = formatTime(novoTempo);

    tempoAtualSegundos = novoTempo;
    lastCapturedFormatted = formatted;
    lastCapturedSeconds = Number(novoTempo.toFixed(1));
    inputMarkerTime.value = formatted;

    if (isPlaying) {
      jumpSyncedPlayback(novoTempo, 250);
    } else {
      updateTransportUI();
      autoFollowWaveformWindow(novoTempo);
      updatePreviewTimeDisplay();
      renderAllWaveforms();
      broadcastCommand({ acao: 'SEEK', tempoAtual: novoTempo });
      setPlaybackStatus(`Posicionado em ${formatted}.`, 'ready');
    }
  });

  playbackScrubber.addEventListener('pointerup', () => {
    isScrubbing = false;
  });

  playbackScrubber.addEventListener('blur', () => {
    isScrubbing = false;
  });

  inputUrlPlayback.addEventListener('change', () => {
    lookupYoutubeMetadata(inputUrlPlayback.value);
  });

  inputUrlPlayback.addEventListener('input', () => {
    clearTimeout(urlLookupDebounce);
    urlLookupDebounce = setTimeout(() => {
      lookupYoutubeMetadata(inputUrlPlayback.value);
    }, 600);
  });

  btnSearchLyrics.addEventListener('click', () => {
    fetchLyricsForTitle(inputTitulo.value.trim());
  });

  for (const zoomBtn of alignZoomButtons) {
    zoomBtn.addEventListener('click', () => {
      setAlignZoom(Number(zoomBtn.dataset.zoom) || 1);
    });
  }

  if (alignVolPlaybackSlider) {
    alignVolPlaybackSlider.addEventListener('input', () => {
      updatePreviewMixerGain('playback', alignVolPlaybackSlider.value);
    });
  }

  if (alignVolVoiceSlider) {
    alignVolVoiceSlider.addEventListener('input', () => {
      updatePreviewMixerGain('voice', alignVolVoiceSlider.value);
    });
  }

  if (alignPanSlider) {
    alignPanSlider.addEventListener('input', () => {
      alignViewStartSec = clampAlignViewStart(Number(alignPanSlider.value) || 0);
      updateAlignUI();
      renderAllWaveforms();
    });
  }

  if (btnSaveOffsets) {
    btnSaveOffsets.addEventListener('click', () => saveOffsetsToGitHub({ isAuto: false }));
  }

  if (btnPreviewPlay) {
    btnPreviewPlay.addEventListener('click', () => startAlignPreview(previewVoice));
  }

  if (btnPreviewPause) {
    btnPreviewPause.addEventListener('click', pauseAlignPreview);
  }

  if (btnPreviewRestart) {
    btnPreviewRestart.addEventListener('click', () => restartAlignPreviewFromStart(previewVoice));
  }

  if (alignSnippetSelect) {
    alignSnippetSelect.addEventListener('change', () => {
      applyAlignSnippetSelection(alignSnippetSelect.value);
    });
  }

  if (btnPreviewSoloVoice) {
    btnPreviewSoloVoice.addEventListener('click', togglePreviewSoloMode);
  }

  function computeMasterSecFromPointer(canvas, clientX) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const clickedSec = alignViewStartSec + (ratio * getAlignVisibleSec());
    const maxSec = playbackBuffer && Number.isFinite(playbackBuffer.duration)
      ? playbackBuffer.duration
      : getAlignTotalDurationSec();
    return Number(Math.max(0, Math.min(maxSec, clickedSec)).toFixed(2));
  }

  function previewTimelineScrubPosition(targetMasterSec) {
    const maxSec = playbackBuffer && Number.isFinite(playbackBuffer.duration)
      ? playbackBuffer.duration
      : getAlignTotalDurationSec();
    const clamped = Number(Math.max(0, Math.min(maxSec, targetMasterSec)).toFixed(2));

    alignGuideTimeSec = clamped;
    if (alignGuideTimeEl) {
      alignGuideTimeEl.textContent = `Guia: ${formatGuideTime(clamped)}`;
    }
    if (previewCurrentTimeEl) {
      previewCurrentTimeEl.textContent = formatGuideTime(clamped);
    }
    if (playbackBuffer) {
      syncScrubberUI(clamped, playbackBuffer.duration, true);
    }
    setAlignFeedback(`⏩ Navegando para ${formatGuideTime(clamped)} — solte para saltar`, '');
    renderAllWaveforms();
  }

  function commitTimelineScrubPosition(targetMasterSec) {
    isScrubbing = false;
    if (waveformTracksEl) {
      waveformTracksEl.classList.remove('is-timeline-scrubbing');
    }

    const maxSec = playbackBuffer && Number.isFinite(playbackBuffer.duration)
      ? playbackBuffer.duration
      : getAlignTotalDurationSec();
    const clamped = Number(Math.max(0, Math.min(maxSec, targetMasterSec)).toFixed(2));
    const formatted = formatTime(clamped);

    alignGuideTimeSec = clamped;
    lastCapturedFormatted = formatted;
    lastCapturedSeconds = Number(clamped.toFixed(1));
    if (inputMarkerTime) {
      inputMarkerTime.value = formatted;
    }

    if (isPlaying && playbackBuffer) {
      previewPausedAtSec = null;
      jumpSyncedPlayback(clamped);
      return;
    }

    if (previewIsPlaying && previewVoice) {
      previewPausedAtSec = null;
      startAlignPreview(previewVoice, clamped);
      return;
    }

    tempoAtualSegundos = clamped;
    previewPausedAtSec = clamped;
    updateTransportUI();
    updateAlignUI();
    renderAllWaveforms();
    if (playbackBuffer) {
      broadcastCommand({ acao: 'SEEK', tempoAtual: clamped });
      setPlaybackStatus(`Posicionado em ${formatted}.`, 'ready');
    }
    setAlignFeedback(
      `Agulha posicionada em ${formatGuideTime(clamped)}. Clique em ▶ LIBERAR AO VIVO ou 🎧 Ouvir Local para tocar daqui.`,
      ''
    );
  }

  function bindTimelineScrubCanvas(canvas, { allowShiftOffsetDrag = false, voz = null } = {}) {
    if (!canvas) return;

    let detachWindowDragListeners = null;

    const handleMove = (event) => {
      if (activeDrag && activeDrag.voz === voz && activeDrag.pointerId === event.pointerId) {
        const deltaX = event.clientX - activeDrag.startX;
        const pxPerSec = activeDrag.width / getAlignVisibleSec();
        const nextOffset = activeDrag.startOffset - (deltaX / pxPerSec);
        const now = performance.now();
        const shouldHotSwapNow = now - lastDragHotSwapAt >= 60;
        if (shouldHotSwapNow) {
          lastDragHotSwapAt = now;
        }
        setVoiceOffset(voz, nextOffset, {
          sendLive: shouldHotSwapNow,
          hotSwap: shouldHotSwapNow,
          persistLocal: false,
          markDirty: true,
        });
        return;
      }

      if (activeTimelineScrub && activeTimelineScrub.canvas === canvas && activeTimelineScrub.pointerId === event.pointerId) {
        const targetSec = computeMasterSecFromPointer(canvas, event.clientX);
        activeTimelineScrub.targetSec = targetSec;
        previewTimelineScrubPosition(targetSec);
      }
    };

    const finishPointerInteraction = (event) => {
      if (detachWindowDragListeners) {
        detachWindowDragListeners();
      }

      if (activeDrag && activeDrag.voz === voz && activeDrag.pointerId === event.pointerId) {
        activeDrag = null;
        canvas.classList.remove('is-offset-dragging', 'is-dragging');
        try {
          if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
        } catch (_) {}
        setVoiceOffset(voz, currentOffsets[voz], {
          sendLive: true,
          hotSwap: true,
          persistLocal: true,
          markDirty: true,
        });
        return;
      }

      if (activeTimelineScrub && activeTimelineScrub.canvas === canvas && activeTimelineScrub.pointerId === event.pointerId) {
        const finalSec = computeMasterSecFromPointer(canvas, event.clientX);
        activeTimelineScrub = null;
        canvas.classList.remove('is-scrubbing');
        try {
          if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
        } catch (_) {}
        commitTimelineScrubPosition(finalSec);
      }
    };

    const attachWindowDragListeners = () => {
      if (detachWindowDragListeners) {
        detachWindowDragListeners();
      }
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', finishPointerInteraction);
      window.addEventListener('pointercancel', finishPointerInteraction);
      detachWindowDragListeners = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', finishPointerInteraction);
        window.removeEventListener('pointercancel', finishPointerInteraction);
        detachWindowDragListeners = null;
      };
    };

    canvas.addEventListener('pointerdown', (event) => {
      if (!selectedSong) return;
      if (typeof event.button === 'number' && event.button !== 0) return;
      event.preventDefault();

      if (document.activeElement && document.activeElement.classList.contains('voice-offset-manual')) {
        document.activeElement.blur();
      }

      if (allowShiftOffsetDrag && event.shiftKey && voz && voicePeaks[voz]) {
        if (!previewIsPlaying && previewVoice !== voz) {
          previewVoice = voz;
          updateAlignUI();
        }
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0) return;
        lastDragHotSwapAt = 0;
        activeDrag = {
          voz,
          pointerId: event.pointerId,
          startX: event.clientX,
          startOffset: currentOffsets[voz] || 0,
          width: rect.width,
        };
        canvas.classList.add('is-offset-dragging', 'is-dragging');
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch (_) {}
        attachWindowDragListeners();
        return;
      }

      if (!playbackBuffer && !playbackPeaks && !(voz && voicePeaks[voz])) return;

      const targetSec = computeMasterSecFromPointer(canvas, event.clientX);
      isScrubbing = true;
      activeTimelineScrub = {
        canvas,
        pointerId: event.pointerId,
        targetSec,
      };
      canvas.classList.add('is-scrubbing');
      if (waveformTracksEl) {
        waveformTracksEl.classList.add('is-timeline-scrubbing');
      }
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (_) {}
      attachWindowDragListeners();

      previewTimelineScrubPosition(targetSec);
    });
  }

  if (wavePlaybackCanvas) {
    bindTimelineScrubCanvas(wavePlaybackCanvas);
  }

  for (const trackEl of voiceTrackEls) {
    const voz = trackEl.dataset.voz;
    const manualInput = trackEl.querySelector('.voice-offset-manual');
    const stepButtons = Array.from(trackEl.querySelectorAll('.btn-offset-step'));
    const applyAllBtn = trackEl.querySelector('.btn-apply-all-offset');
    const previewBtn = trackEl.querySelector('.btn-preview-voice');
    const pauseTrackBtn = trackEl.querySelector('.btn-preview-pause-voice');
    const restartTrackBtn = trackEl.querySelector('.btn-preview-restart-voice');
    const canvas = trackEl.querySelector('.waveform-canvas-voice');

    for (const stepBtn of stepButtons) {
      stepBtn.addEventListener('click', () => {
        const delta = Number(stepBtn.dataset.delta);
        if (Number.isFinite(delta)) {
          nudgeVoiceOffset(voz, delta);
        }
      });
    }

    if (manualInput) {
      manualInput.addEventListener('focus', () => {
        const currentVal = typeof currentOffsets[voz] === 'number' ? currentOffsets[voz] : 0;
        const cleanNum = Math.abs(currentVal) < 0.005 ? 0 : currentVal;
        manualInput.value = `${cleanNum >= 0 ? '+' : ''}${cleanNum.toFixed(2)}`;
        requestAnimationFrame(() => manualInput.select());
      });

      manualInput.addEventListener('input', () => {
        if (manualPreviewRestartTimer !== null) {
          clearTimeout(manualPreviewRestartTimer);
          manualPreviewRestartTimer = null;
        }
        const parsed = parseOffsetInputValue(manualInput.value);
        if (parsed === null) return;
        setVoiceOffset(voz, parsed, {
          sendLive: true,
          hotSwap: true,
          persistLocal: true,
          markDirty: true,
        });
      });

      const commitManualOffset = () => {
        const parsed = parseOffsetInputValue(manualInput.value);
        if (parsed !== null) {
          setVoiceOffset(voz, parsed, {
            sendLive: true,
            hotSwap: true,
            persistLocal: true,
            markDirty: true,
          });
        }
        manualInput.value = formatOffsetInputValue(currentOffsets[voz] || 0);
      };

      manualInput.addEventListener('change', commitManualOffset);
      manualInput.addEventListener('blur', commitManualOffset);

      manualInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commitManualOffset();
          manualInput.blur();
          return;
        }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
          event.preventDefault();
          const step = event.shiftKey ? -0.5 : -0.05;
          nudgeVoiceOffset(voz, step);
          const v = currentOffsets[voz] || 0;
          manualInput.value = `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
          return;
        }
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
          event.preventDefault();
          const step = event.shiftKey ? 0.5 : 0.05;
          nudgeVoiceOffset(voz, step);
          const v = currentOffsets[voz] || 0;
          manualInput.value = `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
        }
      });
    }

    if (applyAllBtn) {
      applyAllBtn.addEventListener('click', () => {
        applyOffsetToAllVoices(voz);
      });
    }

    if (previewBtn) {
      previewBtn.addEventListener('click', () => {
        startAlignPreview(voz);
      });
    }

    if (pauseTrackBtn) {
      pauseTrackBtn.addEventListener('click', () => {
        if (previewVoice === voz && previewIsPlaying) {
          pauseAlignPreview();
        }
      });
    }

    if (restartTrackBtn) {
      restartTrackBtn.addEventListener('click', () => {
        restartAlignPreviewFromStart(voz);
      });
    }

    if (canvas) {
      bindTimelineScrubCanvas(canvas, { allowShiftOffsetDrag: true, voz });
    }
  }

  if (waveformTracksEl && typeof ResizeObserver !== 'undefined') {
    const alignResizeObserver = new ResizeObserver(() => {
      if (isAlignStudioOpen()) {
        renderAllWaveforms();
      }
    });
    alignResizeObserver.observe(waveformTracksEl);
  }

  if (btnImportTxt && inputImportTxt) {
    btnImportTxt.addEventListener('click', () => {
      if (!isBatchImporting) {
        inputImportTxt.click();
      }
    });
    inputImportTxt.addEventListener('change', handleBatchTxtFileSelected);
  }
  if (inputMegaKitFolder) {
    inputMegaKitFolder.addEventListener('input', syncManualFormRequiredFields);
  }

  btnCancelEdit.addEventListener('click', cancelEditingSong);
  formCadastrar.addEventListener('submit', handleCadastrarSubmit);
  formConfig.addEventListener('submit', saveConfig);

  btnToggleToken.addEventListener('click', () => {
    const isPassword = inputGithubToken.type === 'password';
    inputGithubToken.type = isPassword ? 'text' : 'password';
    btnToggleToken.textContent = isPassword ? 'Ocultar' : 'Mostrar';
  });

  function sendStopAndResetToAllPeers() {
    const payload = {
      acao: 'STOP_AND_RESET',
      serverTimestamp: Date.now(),
    };
    for (const conn of connections.values()) {
      if (conn && conn.open) {
        try {
          conn.send(payload);
        } catch (_) {}
      }
    }
  }

  window.addEventListener('beforeunload', () => {
    sendStopAndResetToAllPeers();
    stopLocalPlayback(false);
    stopAlignPreview();
  });

  window.addEventListener('pagehide', () => {
    sendStopAndResetToAllPeers();
    stopWorkflowPolling();
    stopContinuousHeartbeat();
    if (redundantCommandTimer !== null) {
      clearTimeout(redundantCommandTimer);
      redundantCommandTimer = null;
    }
    if (redundantSongTimer !== null) {
      clearTimeout(redundantSongTimer);
      redundantSongTimer = null;
    }
    stopTeleprompterLoop();
    stopAlignPreview();
    stopLocalPlayback(false);
    if (peer) {
      try {
        peer.destroy();
      } catch (_) {}
    }
  });

  async function init() {
    try {
      const savedTpFont = localStorage.getItem(TP_FONT_STORAGE_KEY);
      if (savedTpFont) {
        setTeleprompterFontSize(Number(savedTpFont));
      } else {
        setTeleprompterFontSize(48);
      }
      const savedTpSpeed = localStorage.getItem(TP_SPEED_STORAGE_KEY);
      if (savedTpSpeed) {
        setTeleprompterScrollSpeed(Number(savedTpSpeed));
      } else {
        setTeleprompterScrollSpeed(1.0);
      }
    } catch (_) {
      setTeleprompterFontSize(48);
      setTeleprompterScrollSpeed(1.0);
    }

    updatePcVolume(pcVolumeSlider.value);
    if (alignVolPlaybackSlider) {
      updatePreviewMixerGain('playback', alignVolPlaybackSlider.value);
    }
    if (alignVolVoiceSlider) {
      updatePreviewMixerGain('voice', alignVolVoiceSlider.value);
    }
    updateTransportUI();
    updateAlignUI();
    await loadPersistentRoomCredentials();
    renderRoomPassword();
    renderAllWaveforms();
    renderMarkers();
    renderSemaphore();
    await loadConfig();
    await loadLocalOffsetsCache();
    initHostPeer();
    startContinuousHeartbeat();
    fetchRepertorio();
  }

  init();
})();
