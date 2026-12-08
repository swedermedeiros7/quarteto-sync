(() => {
  'use strict';

  const HOST_ID = 'quarteto-regente-sync';
  const DEFAULT_REPO = 'swedermedeiros7/quarteto-sync';
  const WORKFLOW_FILE = 'converter-audios.yml';
  const COUNTDOWN_MS = 3000;
  const HEARTBEAT_INTERVAL_MS = 1500;
  const VOICE_STALE_TIMEOUT_MS = 7000;
  const WORKFLOW_POLL_MS = 5000;
  const VOICES = ['tenor1', 'tenor2', 'baritono', 'baixo'];
  const VOICE_LABELS = {
    tenor1: '1º Tenor',
    tenor2: '2º Tenor',
    baritono: 'Barítono',
    baixo: 'Baixo',
  };

  // DOM Elements
  const hostStatusEl = document.getElementById('host-status');
  const hostStatusText = hostStatusEl.querySelector('.status-text');
  const btnReconnectHost = document.getElementById('btn-reconnect-host');

  const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));
  const tabPanels = {
    ensaio: document.getElementById('tab-ensaio'),
    cadastrar: document.getElementById('tab-cadastrar'),
    config: document.getElementById('tab-config'),
  };

  const voiceLights = Array.from(document.querySelectorAll('.voice-light'));
  const connectedCountEl = document.getElementById('connected-count');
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
  const pcVolumeSlider = document.getElementById('pc-volume-slider');
  const pcVolumeValueEl = document.getElementById('pc-volume-value');
  const alignSection = document.getElementById('align-section');
  const alignStatusEl = document.getElementById('align-status');
  const btnAutoAlign = document.getElementById('btn-auto-align');
  const btnSaveOffsets = document.getElementById('btn-save-offsets');
  const alignFeedbackEl = document.getElementById('align-feedback');
  const offsetRows = Array.from(document.querySelectorAll('.offset-row'));
  const markersStatusEl = document.getElementById('markers-status');
  const markersListEl = document.getElementById('markers-list');
  const formMarker = document.getElementById('form-marker');
  const inputMarkerName = document.getElementById('input-marker-name');
  const inputMarkerTime = document.getElementById('input-marker-time');
  const btnCaptureTime = document.getElementById('btn-capture-time');
  const btnSaveMarker = document.getElementById('btn-save-marker');
  const btnRefreshSongs = document.getElementById('btn-refresh-songs');
  const songsStatusEl = document.getElementById('songs-status');
  const songsListEl = document.getElementById('songs-list');

  const editModeBanner = document.getElementById('edit-mode-banner');
  const editModeText = document.getElementById('edit-mode-text');
  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  const formCadastrar = document.getElementById('form-cadastrar');
  const inputUrlPlayback = document.getElementById('input-url-playback');
  const lookupStatusEl = document.getElementById('lookup-status');
  const inputTitulo = document.getElementById('input-titulo');
  const btnSearchLyrics = document.getElementById('btn-search-lyrics');
  const inputLetra = document.getElementById('input-letra');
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

  // State
  let config = {
    githubToken: '',
    githubRepo: DEFAULT_REPO,
  };

  let peer = null;
  const connections = new Map();
  const peerClockMeta = new Map();
  let commandSeq = 0;
  let redundantCommandTimer = null;
  let redundantSongTimer = null;
  const vozesConectadas = {
    tenor1: null,
    tenor2: null,
    baritono: null,
    baixo: null,
  };
  const vozesSilenciadas = {
    tenor1: false,
    tenor2: false,
    baritono: false,
    baixo: false,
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
  let isAutoAligning = false;
  let isSavingOffsets = false;
  let editingSongId = null;
  let editingOriginalLinks = null;
  let isDeletingSong = false;

  let urlLookupDebounce = null;
  let lastLookedUpUrl = '';
  let workflowPollTimer = null;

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

  function switchTab(tabKey) {
    for (const btn of tabButtons) {
      const isTarget = btn.dataset.tab === tabKey;
      btn.classList.toggle('active', isTarget);
      btn.setAttribute('aria-selected', String(isTarget));
    }
    for (const [key, panel] of Object.entries(tabPanels)) {
      panel.hidden = key !== tabKey;
    }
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
  // PEERJS HOST & SEMÁFORO DE VOZES
  // =========================================================
  function broadcast(payload) {
    for (const conn of connections.values()) {
      if (conn && conn.open) {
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
    for (const voz of VOICES) {
      const entry = vozesConectadas[voz];
      if (entry && entry.peerId === peerId) {
        return voz;
      }
    }
    return null;
  }

  function releaseVoicesByIdentity({ peerId = null, deviceId = null, voz = null } = {}) {
    let changed = false;
    const targetVoices = voz && VOICES.includes(voz) ? [voz] : VOICES;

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

    for (const voz of VOICES) {
      const entry = vozesConectadas[voz];
      if (!entry) continue;

      const conn = entry.peerId ? connections.get(entry.peerId) : null;
      const expired = typeof entry.lastSeen !== 'number' || (now - entry.lastSeen > VOICE_STALE_TIMEOUT_MS);

      if (!conn || !conn.open || expired) {
        vozesConectadas[voz] = null;
        changed = true;
      }
    }

    // 2. Regra estrita 1 aparelho = no máximo 1 voz (deduplicação por peerId e deviceId)
    const activeEntries = [];
    for (const voz of VOICES) {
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
    for (const voz of VOICES) {
      map[voz] = vozesConectadas[voz] ? vozesConectadas[voz].peerId : null;
    }
    return map;
  }

  function getOccupiedDeviceMap() {
    const map = {};
    for (const voz of VOICES) {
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
    for (const voz of VOICES) {
      const entry = vozesConectadas[voz];
      if (entry && entry.loadedMusicaId !== selectedSong.id) {
        pending.push(VOICE_LABELS[voz] || voz);
      }
    }
    return pending;
  }

  function renderSyncValidationBar() {
    if (!syncValidationBarEl) return;

    const hasOccupied = VOICES.some((voz) => Boolean(vozesConectadas[voz]));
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
      syncValidationBarEl.textContent = '✅ Todos os celulares prontos na música atual!';
    }
  }

  function renderSemaphore() {
    for (const light of voiceLights) {
      const voz = light.dataset.voz;
      const entry = vozesConectadas[voz];
      const occupied = Boolean(entry);
      const muted = Boolean(vozesSilenciadas[voz]);

      light.classList.toggle('online', occupied);
      light.classList.toggle('muted', muted);

      const stateEl = light.querySelector('.light-state');
      const readyEl = light.querySelector('.voice-ready-badge');
      const iconEl = light.querySelector('.voice-mute-icon');
      const releaseBtn = light.querySelector('.voice-release-btn');

      if (stateEl) {
        if (muted) {
          stateEl.textContent = occupied ? 'Silenciada' : 'Livre (Mudo)';
        } else {
          stateEl.textContent = occupied ? 'Ativa' : 'Livre';
        }
      }
      if (readyEl) {
        if (occupied && selectedSong) {
          const isReady = entry.loadedMusicaId === selectedSong.id;
          readyEl.hidden = false;
          readyEl.className = `voice-ready-badge ${isReady ? 'is-ready' : 'is-loading'}`;
          readyEl.textContent = isReady ? '✅ Pronta' : '⏳ Baixando...';
        } else {
          readyEl.hidden = true;
          readyEl.className = 'voice-ready-badge';
          readyEl.textContent = '';
        }
      }
      if (iconEl) {
        iconEl.textContent = muted ? '🔇' : '🔊';
      }
      if (releaseBtn) {
        releaseBtn.hidden = !occupied;
      }
    }
    const total = connections.size;
    connectedCountEl.textContent = `${total} ${total === 1 ? 'conectado' : 'conectados'}`;
    renderSyncValidationBar();
  }

  function toggleVoiceMute(voz) {
    if (!VOICES.includes(voz)) return;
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
    if (!VOICES.includes(voz)) return;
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
    const voiceOffset = typeof currentOffsets[voz] === 'number' && Number.isFinite(currentOffsets[voz])
      ? currentOffsets[voz]
      : 0;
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
      if (voz && conn && conn.open && selectedSong.audios && selectedSong.audios[voz]) {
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
      case 'PING':
        for (const voz of VOICES) {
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
        const voz = msg.voz;
        if (!VOICES.includes(voz)) return;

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

        // Remove este aparelho/peer de qualquer outra voz antes de registrar na nova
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
        const targetVoz = msg.voz && VOICES.includes(msg.voz) ? msg.voz : getVoiceOfPeer(conn.peer);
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

        if (!ackVoz || !VOICES.includes(ackVoz)) {
          // Celular está na Tela 1 (Lobby): remove de qualquer voz fantasma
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
        const voz = getVoiceOfPeer(conn.peer);
        if (voz && selectedSong) {
          sendSongToPeer(conn, voz, selectedSong);
        }
        break;
      }

      default:
        break;
    }
  }

  function cleanupPeerConnection(conn) {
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
    for (const voz of VOICES) {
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
        conn.send(buildVoiceStatePayload());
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
        if (!conn || !conn.open) continue;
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

  function syncScrubberUI(currentSec, durationSec) {
    const safeDuration = Math.max(0, durationSec || 0);
    const clampedPos = safeDuration > 0
      ? Math.min(safeDuration, Math.max(0, currentSec || 0))
      : 0;

    playbackCurrentTimeEl.textContent = formatTime(clampedPos);
    playbackDurationEl.textContent = formatTime(safeDuration);
    playbackScrubber.disabled = !playbackBuffer;
    playbackScrubber.max = safeDuration > 0 ? String(Number(safeDuration.toFixed(1))) : '100';

    if (!isScrubbing) {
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
      ? '▶ CONTINUAR (3, 2, 1)'
      : '▶ LIBERAR SOM (3, 2, 1)';

    btnPlay.disabled = !playbackBuffer;
    btnPause.disabled = !playbackBuffer || !isPlaying;
    btnReset.disabled = !playbackBuffer || (!isPlaying && tempoAtualSegundos <= 0);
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
  }

  function updatePlaybackTimerLoop() {
    if (!isPlaying || !audioContext || !playbackBuffer) return;

    if (audioContext.currentTime >= scheduledStartCtxTime) {
      tempoAtualSegundos = Math.min(
        playbackBuffer.duration,
        Math.max(0, audioContext.currentTime - playbackStartCtxTime)
      );
      if (!isScrubbing) {
        syncScrubberUI(tempoAtualSegundos, playbackBuffer.duration);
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

    const digit = Math.max(1, Math.ceil(remainingMs / 1000));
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

  async function startSyncedPlayback(customOffset = null) {
    if (!playbackBuffer) return;

    const pendingVoices = getPendingVoicesForCurrentSong();
    if (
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
    stopLocalPlayback(true);
    tempoAtualSegundos = offsetSegundos;

    const targetTimestamp = Date.now() + COUNTDOWN_MS;
    broadcastCommand({
      acao: 'START_COUNTDOWN',
      targetTimestamp,
      offsetSegundos,
      musicaId: selectedSong ? selectedSong.id : null,
    });

    const delaySeconds = Math.max(0, (targetTimestamp - Date.now()) / 1000);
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
    setPlaybackStatus(
      offsetSegundos > 0
        ? `Contagem regressiva a partir de ${formatTime(offsetSegundos)}...`
        : 'Contagem regressiva 3, 2, 1...',
      'ready'
    );
    renderCountdownLoop(targetTimestamp);
    updatePlaybackTimerLoop();
  }

  async function jumpSyncedPlayback(targetOffsetSec, leadMs = 300) {
    if (!playbackBuffer) return;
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

    stopLocalPlayback(true);
    tempoAtualSegundos = offsetSegundos;

    const targetTimestamp = Date.now() + leadMs;
    broadcastCommand({
      acao: 'JUMP_NOW',
      targetTimestamp,
      offsetSegundos,
      musicaId: selectedSong ? selectedSong.id : null,
    });

    const delaySeconds = Math.max(0, (targetTimestamp - Date.now()) / 1000);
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
    setPlaybackStatus(`Tocando a partir de ${formatTime(offsetSegundos)}!`, 'playing');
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
    broadcastCommand({ acao: 'SEEK', tempoAtual: 0 });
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
      const emptyEl = document.createElement('p');
      emptyEl.className = 'markers-empty';
      emptyEl.textContent = 'Selecione uma música para usar marcadores.';
      markersListEl.appendChild(emptyEl);
      return;
    }

    setMarkerFormEnabled(!isSavingMarkers);
    renderScrubberTicks();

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
        jumpSyncedPlayback(Number(trecho.tempo), 300);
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
  // ALINHAMENTO INDIVIDUAL DAS VOZES (OFFSETS DE SINCRONIA)
  // =========================================================
  function normalizeOffsetsMap(raw) {
    const clean = { tenor1: 0, tenor2: 0, baritono: 0, baixo: 0 };
    if (!raw || typeof raw !== 'object') return clean;
    for (const voz of VOICES) {
      const val = Number(raw[voz]);
      if (Number.isFinite(val)) {
        clean[voz] = Number(Math.max(-60, Math.min(60, val)).toFixed(2));
      }
    }
    return clean;
  }

  function buildOffsetsPayload() {
    return {
      tenor1: currentOffsets.tenor1 || 0,
      tenor2: currentOffsets.tenor2 || 0,
      baritono: currentOffsets.baritono || 0,
      baixo: currentOffsets.baixo || 0,
    };
  }

  function setAlignFeedback(text, state = '') {
    if (!alignFeedbackEl) return;
    alignFeedbackEl.textContent = text;
    alignFeedbackEl.className = 'align-feedback';
    if (state) {
      alignFeedbackEl.classList.add(state);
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

    if (btnAutoAlign) {
      btnAutoAlign.disabled = !hasSong || !playbackBuffer || isAutoAligning || isSavingOffsets;
      btnAutoAlign.textContent = isAutoAligning ? '⏳ Analisando...' : '✨ Auto-Alinhar Vozes';
    }
    if (btnSaveOffsets) {
      btnSaveOffsets.disabled = !hasSong || isAutoAligning || isSavingOffsets;
      btnSaveOffsets.textContent = isSavingOffsets ? '⏳ Salvando...' : '💾 Salvar na Nuvem';
    }

    for (const row of offsetRows) {
      const voz = row.dataset.voz;
      const val = typeof currentOffsets[voz] === 'number' ? currentOffsets[voz] : 0;
      const input = row.querySelector('.offset-input');
      const nudges = row.querySelectorAll('.offset-nudge-btn');
      if (input) {
        input.disabled = !hasSong || isAutoAligning;
        if (document.activeElement !== input) {
          input.value = val.toFixed(2);
        }
      }
      for (const btn of nudges) {
        btn.disabled = !hasSong || isAutoAligning;
      }
    }
  }

  function setVoiceOffset(voz, rawValue, sendLive = true) {
    if (!VOICES.includes(voz)) return;
    const numeric = Number(rawValue);
    if (!Number.isFinite(numeric)) return;

    const cleanVal = Number(Math.max(-60, Math.min(60, numeric)).toFixed(2));
    currentOffsets[voz] = cleanVal;

    if (selectedSong) {
      selectedSong.offsets = buildOffsetsPayload();
    }

    updateAlignUI();

    if (sendLive && selectedSong) {
      const entry = vozesConectadas[voz];
      const conn = entry && entry.peerId ? connections.get(entry.peerId) : null;
      if (conn && conn.open) {
        conn.send({
          acao: 'SET_VOICE_OFFSET',
          voz,
          offset: cleanVal,
          musicaId: selectedSong.id,
        });
      }
    }
  }

  function zNormalizeArray(arr) {
    const len = arr.length;
    const out = new Float32Array(len);
    if (len === 0) return out;

    let sum = 0;
    for (let i = 0; i < len; i += 1) {
      sum += arr[i];
    }
    const mean = sum / len;

    let sqSum = 0;
    for (let i = 0; i < len; i += 1) {
      const d = arr[i] - mean;
      out[i] = d;
      sqSum += d * d;
    }
    const std = Math.sqrt(sqSum / len);
    if (std > 1e-8) {
      for (let i = 0; i < len; i += 1) {
        out[i] /= std;
      }
    }
    return out;
  }

  function computeAudioEnvelope(buffer, frameRate = 100, maxSeconds = 120) {
    const sampleRate = buffer.sampleRate || 44100;
    const hop = Math.max(1, Math.floor(sampleRate / frameRate));
    const maxSamples = Math.min(buffer.length, Math.floor(sampleRate * maxSeconds));
    const numFrames = Math.floor(maxSamples / hop);
    if (numFrames < 20) return new Float32Array(0);

    const numChannels = Math.max(1, buffer.numberOfChannels || 1);
    const channels = [];
    for (let c = 0; c < numChannels; c += 1) {
      channels.push(buffer.getChannelData(c));
    }

    const logRms = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f += 1) {
      const start = f * hop;
      let energy = 0;
      for (let s = 0; s < hop; s += 1) {
        const idx = start + s;
        let mono = 0;
        for (let c = 0; c < numChannels; c += 1) {
          mono += channels[c][idx];
        }
        mono /= numChannels;
        energy += mono * mono;
      }
      const rms = Math.sqrt(energy / hop);
      logRms[f] = Math.log1p(120 * rms);
    }

    const onset = new Float32Array(numFrames);
    for (let f = 1; f < numFrames; f += 1) {
      const diff = logRms[f] - logRms[f - 1];
      onset[f] = diff > 0 ? diff : 0;
    }

    const smoothOnset = new Float32Array(numFrames);
    for (let f = 1; f < numFrames - 1; f += 1) {
      smoothOnset[f] = (0.25 * onset[f - 1]) + (0.5 * onset[f]) + (0.25 * onset[f + 1]);
    }

    const normOnset = zNormalizeArray(smoothOnset);
    const normRms = zNormalizeArray(logRms);
    const combined = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f += 1) {
      combined[f] = (0.65 * normOnset[f]) + (0.35 * normRms[f]);
    }
    return combined;
  }

  function findBestAlignmentOffsetSec(refEnv, tgtEnv, frameRate = 100, maxShiftSec = 25) {
    const n = refEnv.length;
    const m = tgtEnv.length;
    if (n < 50 || m < 50) return { offsetSec: 0, confidence: 0 };

    const maxLag = Math.min(Math.floor(maxShiftSec * frameRate), Math.max(n, m) - 10);
    const minOverlap = Math.max(20, Math.min(n, m, Math.floor(15 * frameRate)));

    const corrs = new Float64Array((maxLag * 2) + 1);
    let bestIdx = maxLag;
    let bestCorr = -Infinity;

    for (let lag = -maxLag; lag <= maxLag; lag += 1) {
      const iStart = Math.max(0, -lag);
      const iEnd = Math.min(n, m - lag);
      const count = iEnd - iStart;
      if (count < minOverlap) {
        corrs[lag + maxLag] = -1;
        continue;
      }

      let sumX = 0;
      let sumY = 0;
      let sumX2 = 0;
      let sumY2 = 0;
      let sumXY = 0;
      for (let i = iStart; i < iEnd; i += 1) {
        const x = refEnv[i];
        const y = tgtEnv[i + lag];
        sumX += x;
        sumY += y;
        sumX2 += x * x;
        sumY2 += y * y;
        sumXY += x * y;
      }

      const num = sumXY - ((sumX * sumY) / count);
      const varX = Math.max(0, sumX2 - ((sumX * sumX) / count));
      const varY = Math.max(0, sumY2 - ((sumY * sumY) / count));
      const denom = Math.sqrt(varX * varY);
      const r = denom > 1e-8 ? (num / denom) : 0;

      const arrIdx = lag + maxLag;
      corrs[arrIdx] = r;
      if (r > bestCorr) {
        bestCorr = r;
        bestIdx = arrIdx;
      }
    }

    let refinedLag = bestIdx - maxLag;
    if (bestIdx > 0 && bestIdx < corrs.length - 1) {
      const y1 = corrs[bestIdx - 1];
      const y2 = corrs[bestIdx];
      const y3 = corrs[bestIdx + 1];
      const denom = y1 - (2 * y2) + y3;
      if (Math.abs(denom) > 1e-9) {
        const delta = (0.5 * (y1 - y3)) / denom;
        if (Math.abs(delta) <= 1) {
          refinedLag += delta;
        }
      }
    }

    return {
      offsetSec: Number((refinedLag / frameRate).toFixed(2)),
      confidence: bestCorr,
    };
  }

  async function autoAlignSelectedSong() {
    if (!selectedSong || !playbackBuffer || isAutoAligning) return;

    ensureAudioContext();
    const songSnapshot = selectedSong;
    isAutoAligning = true;
    updateAlignUI();
    setAlignFeedback('Baixando e analisando envelopes das 4 vozes...', '');

    try {
      const refEnv = computeAudioEnvelope(playbackBuffer, 100, 120);
      const audios = songSnapshot.audios || {};
      const results = [];

      for (const voz of VOICES) {
        const relPath = audios[voz];
        if (!relPath) continue;

        setAlignFeedback(`Analisando ${VOICE_LABELS[voz]}...`, '');
        const res = await fetch(`${buildAudioUrl(relPath)}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ao baixar ${VOICE_LABELS[voz]}`);
        }
        const buf = await res.arrayBuffer();
        const decoded = await audioContext.decodeAudioData(buf);
        const tgtEnv = computeAudioEnvelope(decoded, 100, 120);
        const { offsetSec, confidence } = findBestAlignmentOffsetSec(refEnv, tgtEnv, 100, 25);

        if (selectedSong && selectedSong.id === songSnapshot.id) {
          setVoiceOffset(voz, offsetSec, true);
          results.push(`${VOICE_LABELS[voz]}: ${offsetSec >= 0 ? '+' : ''}${offsetSec.toFixed(2)}s (r=${confidence.toFixed(2)})`);
        }
      }

      if (results.length > 0) {
        setAlignFeedback(`Alinhamento calculado: ${results.join(' | ')}. Clique em "Salvar na Nuvem" para gravar.`, 'ok');
      } else {
        setAlignFeedback('Nenhuma faixa de voz encontrada nesta música.', 'error');
      }
    } catch (err) {
      console.error('Erro ao auto-alinhar vozes:', err);
      setAlignFeedback(`Falha no auto-alinhamento (${err.message}).`, 'error');
    } finally {
      isAutoAligning = false;
      updateAlignUI();
    }
  }

  async function saveOffsetsToGitHub() {
    if (!selectedSong || isSavingOffsets) return;

    const parsedRepo = parseRepo(config.githubRepo);
    if (!config.githubToken || !parsedRepo) {
      setAlignFeedback('Configure o Token do GitHub em Configurações antes de salvar.', 'error');
      switchTab('config');
      return;
    }

    const targetId = selectedSong.id;
    const offsetsToSave = buildOffsetsPayload();
    isSavingOffsets = true;
    updateAlignUI();
    setAlignFeedback('Salvando offsets no GitHub...', '');

    try {
      let updatedIndex = -1;
      const { nextList } = await mutateRepertorioInGitHub(
        `chore: salva offsets de sincronia para ${selectedSong.titulo || targetId}`,
        (remoteList) => {
          const idx = remoteList.findIndex((item) => item.id === targetId);
          if (idx === -1) {
            throw new Error('Música não encontrada no repertório remoto.');
          }
          updatedIndex = idx;
          remoteList[idx] = {
            ...remoteList[idx],
            offsets: offsetsToSave,
          };
          return remoteList;
        }
      );

      repertorio = nextList;
      if (selectedSong && selectedSong.id === targetId && updatedIndex !== -1) {
        selectedSong = nextList[updatedIndex];
        currentOffsets = normalizeOffsetsMap(selectedSong.offsets);
      }
      renderSongsList();
      setAlignFeedback('Offsets salvos na nuvem e sincronizados com o repertório!', 'ok');
    } catch (err) {
      console.error('Erro ao salvar offsets no GitHub:', err);
      setAlignFeedback(`Erro ao salvar no GitHub (${err.message}).`, 'error');
    } finally {
      isSavingOffsets = false;
      updateAlignUI();
    }
  }

  async function selectSong(musica) {
    const token = ++loadToken;
    tempoAtualSegundos = 0;
    stopLocalPlayback(false);
    playbackBuffer = null;
    selectedSong = musica;
    currentOffsets = normalizeOffsetsMap(musica.offsets);

    for (const voz of VOICES) {
      if (vozesConectadas[voz]) {
        vozesConectadas[voz].loadedMusicaId = null;
      }
    }

    updateTransportUI();
    updateAlignUI();
    renderSemaphore();
    renderMarkers();

    const hasSavedOffsets = musica.offsets && VOICES.some((voz) => Math.abs(Number(musica.offsets[voz]) || 0) >= 0.005);
    setAlignFeedback(
      hasSavedOffsets
        ? 'Offsets carregados desta música. Ajuste fino ao vivo ou clique em Auto-Alinhar.'
        : 'Nenhum offset salvo (0.00s). Se as vozes iniciarem fora do playback, use Auto-Alinhar Vozes.',
      hasSavedOffsets ? 'ok' : ''
    );

    currentSongNameEl.textContent = musica.titulo || 'Música sem título';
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
      const response = await fetch(`${buildAudioUrl(playbackRel)}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const decoded = await audioContext.decodeAudioData(arrayBuffer);

      if (token !== loadToken) return;

      playbackBuffer = decoded;
      updateTransportUI();
      updateAlignUI();
      renderMarkers();
      setPlaybackStatus('Playback pronto! Clique em Liberar Som para iniciar.', 'ready');
    } catch (err) {
      if (token !== loadToken) return;
      console.error('Erro ao carregar playback:', err);
      setPlaybackStatus('Erro ao baixar/decodificar o playback.', 'error');
    }
  }

  function renderSongsList() {
    songsListEl.innerHTML = '';

    if (!repertorio.length) {
      return;
    }

    for (const musica of repertorio) {
      const row = document.createElement('div');
      row.className = 'song-item';
      const isSelected = Boolean(selectedSong && selectedSong.id === musica.id);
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
      tagSpan.textContent = isSelected ? 'Selecionada' : 'Carregar';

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
        stopLocalPlayback(false);
        playbackBuffer = null;
        selectedSong = null;
        currentSongNameEl.textContent = 'Nenhuma música selecionada';
        updateTransportUI();
        renderMarkers();
        setPlaybackStatus('Selecione uma música no repertório abaixo.', '');
        broadcast(buildVoiceStatePayload());
      }

      if (editingSongId === musica.id) {
        cancelEditingSong();
      }

      renderSongsList();
      songsStatusEl.textContent = 'Removendo áudios MP3 do repositório...';

      const audioPaths = musica.audios
        ? Object.values(musica.audios).map((rel) => `docs/${String(rel).replace(/^\/+/, '')}`)
        : [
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
      repertorio = Array.isArray(data) ? data : [];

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

  async function lookupYoutubeMetadata(url) {
    const trimmed = (url || '').trim();
    if (!trimmed || trimmed === lastLookedUpUrl) return;

    try {
      new URL(trimmed);
    } catch (_) {
      return;
    }

    lastLookedUpUrl = trimmed;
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
      lookupStatusEl.textContent = 'Link não reconhecido pelo YouTube oEmbed. Preencha título e letra manualmente.';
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
            cancelEditingSong();
          } else {
            formCadastrar.reset();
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

  function setUrlInputsRequired(isRequired) {
    inputUrlPlayback.required = isRequired;
    inputUrlTenor1.required = isRequired;
    inputUrlTenor2.required = isRequired;
    inputUrlBaritono.required = isRequired;
    inputUrlBaixo.required = isRequired;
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
    };

    inputTitulo.value = musica.titulo || '';
    inputLetra.value = musica.letra || '';
    inputUrlPlayback.value = editingOriginalLinks.playback;
    inputUrlTenor1.value = editingOriginalLinks.tenor1;
    inputUrlTenor2.value = editingOriginalLinks.tenor2;
    inputUrlBaritono.value = editingOriginalLinks.baritono;
    inputUrlBaixo.value = editingOriginalLinks.baixo;
    lastLookedUpUrl = editingOriginalLinks.playback;

    setUrlInputsRequired(false);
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
    setUrlInputsRequired(true);
    formCadastrar.reset();
    inputForceReconvert.checked = false;
    forceReconvertRow.hidden = true;
    editModeBanner.hidden = true;
    btnConvert.textContent = 'Converter e Salvar na Nuvem';
    lookupStatusEl.className = 'field-hint';
    lookupStatusEl.textContent = 'Cole o link do playback para buscar título e letra automaticamente.';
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
    };

    if (editingSongId) {
      const orig = editingOriginalLinks || {
        playback: '',
        tenor1: '',
        tenor2: '',
        baritono: '',
        baixo: '',
      };
      const linksChanged = ['playback', 'tenor1', 'tenor2', 'baritono', 'baixo'].some(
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

      if (Object.values(currentLinks).some((val) => !val)) {
        setWorkflowStatus(
          'Links incompletos',
          'error',
          'Para reconverter os áudios, preencha os 5 links (Playback e as 4 vozes).'
        );
        return;
      }
    }

    const inputs = {
      titulo,
      letra,
      url_playback: currentLinks.playback,
      url_tenor1: currentLinks.tenor1,
      url_tenor2: currentLinks.tenor2,
      url_baritono: currentLinks.baritono,
      url_baixo: currentLinks.baixo,
    };
    if (editingSongId) {
      inputs.musicaId = editingSongId;
    }

    btnConvert.disabled = true;
    const dispatchTimestamp = Date.now();
    setWorkflowStatus(
      'Enviando',
      '',
      editingSongId
        ? 'Disparando reconversão dos áudios no GitHub Actions...'
        : 'Disparando robô de conversão no GitHub Actions...'
    );

    try {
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

      setWorkflowStatus(
        'Disparado',
        '',
        'Workflow iniciado! Acompanhando status a cada 5 segundos...'
      );
      startWorkflowPolling(parsedRepo.full, config.githubToken, dispatchTimestamp);
    } catch (err) {
      console.error('Erro ao disparar workflow:', err);
      btnConvert.disabled = false;
      setWorkflowStatus(
        'Erro',
        'error',
        `Não foi possível iniciar o workflow (${err.message}). Confira o Token, o repositório e se o workflow já foi enviado ao GitHub.`
      );
    }
  }

  // =========================================================
  // EVENT LISTENERS & INICIALIZAÇÃO
  // =========================================================
  for (const btn of tabButtons) {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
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

  if (btnAutoAlign) {
    btnAutoAlign.addEventListener('click', autoAlignSelectedSong);
  }
  if (btnSaveOffsets) {
    btnSaveOffsets.addEventListener('click', saveOffsetsToGitHub);
  }
  for (const row of offsetRows) {
    const voz = row.dataset.voz;
    const input = row.querySelector('.offset-input');
    const nudges = row.querySelectorAll('.offset-nudge-btn');
    for (const btn of nudges) {
      btn.addEventListener('click', () => {
        const step = Number(btn.dataset.step) || 0;
        const next = (currentOffsets[voz] || 0) + step;
        setVoiceOffset(voz, next, true);
      });
    }
    if (input) {
      input.addEventListener('change', () => {
        const parsed = Number(String(input.value).replace(',', '.'));
        if (Number.isFinite(parsed)) {
          setVoiceOffset(voz, parsed, true);
        } else {
          input.value = (currentOffsets[voz] || 0).toFixed(2);
        }
      });
    }
  }

  btnCancelEdit.addEventListener('click', cancelEditingSong);
  formCadastrar.addEventListener('submit', handleCadastrarSubmit);
  formConfig.addEventListener('submit', saveConfig);

  btnToggleToken.addEventListener('click', () => {
    const isPassword = inputGithubToken.type === 'password';
    inputGithubToken.type = isPassword ? 'text' : 'password';
    btnToggleToken.textContent = isPassword ? 'Ocultar' : 'Mostrar';
  });

  window.addEventListener('pagehide', () => {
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
    stopLocalPlayback();
    if (peer) {
      try {
        peer.destroy();
      } catch (_) {}
    }
  });

  async function init() {
    updatePcVolume(pcVolumeSlider.value);
    updateTransportUI();
    updateAlignUI();
    renderMarkers();
    renderSemaphore();
    await loadConfig();
    initHostPeer();
    startContinuousHeartbeat();
    fetchRepertorio();
  }

  init();
})();
