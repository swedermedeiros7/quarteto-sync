(() => {
  'use strict';

  const HOST_ID = 'quarteto-regente-sync';
  const urlParams = new URLSearchParams(window.location.search);
  const TARGET_HOST_ID = (urlParams.get('sala') || '').trim() || HOST_ID;
  const IS_MESA_MODE = (urlParams.get('modo') || '').trim().toLowerCase() === 'mesa';
  const INITIAL_ROOM_PASSWORD = (urlParams.get('senha') || '').trim();
  const DRIFT_THRESHOLD_SECONDS = 0.035;
  const RECONNECT_DELAY_MS = 3000;
  const SYNC_PING_INTERVAL_MS = 1500;
  const HOST_WATCHDOG_TIMEOUT_MS = 4000;
  const DEVICE_ID_STORAGE_KEY = 'quarteto_device_id';
  const BT_COMP_STORAGE_KEY = 'quarteto_bt_comp_ms';
  const MAX_VALID_RTT_MS = 1500;
  const AUDIO_CACHE_NAME = 'quarteto-sync-audio-v1';
  const MAX_DECODED_BUFFER_CACHE = 8;

  function getOrCreateDeviceId() {
    try {
      const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
      if (existing) return existing;
      const created = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
      return created;
    } catch (_) {
      return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  const deviceId = getOrCreateDeviceId();

  const VOICE_LABELS = {
    tenor1: '1º Tenor',
    tenor2: '2º Tenor',
    baritono: 'Barítono',
    baixo: 'Baixo',
    playback: 'Mesa de Som (Playback)',
  };

  function getSongAudioUrlForVoice(songObj, voz) {
    if (!songObj || !voz) return '';
    return (
      (songObj.audios && songObj.audios[voz]) ||
      (songObj.arquivos && songObj.arquivos[voz]) ||
      ''
    );
  }

  // DOM Elements
  const screenLobby = document.getElementById('screen-lobby');
  const screenStage = document.getElementById('screen-stage');
  const connectionStatusEl = document.getElementById('connection-status');
  const connectionStatusText = connectionStatusEl.querySelector('.status-text');
  const lobbySongBanner = document.getElementById('lobby-song-banner');
  const lobbyLiveBadge = document.getElementById('lobby-live-badge');
  const lobbySongTitleEl = document.getElementById('lobby-song-title');
  const inputRoomPassword = document.getElementById('input-room-password');
  const btnAuthConnect = document.getElementById('btn-auth-connect');
  const authErrorBanner = document.getElementById('auth-error-banner');
  const singerLobbySection = document.getElementById('singer-lobby-section');
  const mesaLobbySection = document.getElementById('mesa-lobby-section');
  const btnEnterMesa = document.getElementById('btn-enter-mesa');
  const voiceCards = Array.from(document.querySelectorAll('.voice-card'));

  const stageHeaderCard = document.getElementById('stage-header-card');
  const activeVoiceBadge = document.getElementById('active-voice-badge');
  const btnChangeVoice = document.getElementById('btn-change-voice');
  const stageSongTitleEl = document.getElementById('stage-song-title');
  const clockSyncBadgeEl = document.getElementById('clock-sync-badge');
  const audioReadyBanner = document.getElementById('audio-ready-banner');
  const playbackDotEl = document.getElementById('playback-dot');
  const playbackStatusEl = document.getElementById('playback-status');
  const playbackTimeEl = document.getElementById('playback-time');
  const mesaVisualizerEl = document.getElementById('mesa-visualizer');
  const mesaHeroTimerEl = document.getElementById('mesa-hero-timer');
  const mesaTimeCurrentEl = document.getElementById('mesa-time-current');
  const mesaTimeDurationEl = document.getElementById('mesa-time-duration');
  const audioProgressTrack = document.getElementById('audio-progress-track');
  const audioProgressBar = document.getElementById('audio-progress-bar');
  const directorMuteBanner = document.getElementById('director-mute-banner');
  const mesaRemoteControlsEl = document.getElementById('mesa-remote-controls');
  const mesaRemoteFeedbackEl = document.getElementById('mesa-remote-feedback');
  const btnRemotePlay = document.getElementById('btn-remote-play');
  const volumeControlRow = document.getElementById('volume-control-row');
  const volumeSlider = document.getElementById('volume-slider');
  const volumeValueEl = document.getElementById('volume-value');
  const bluetoothCompRow = document.getElementById('bluetooth-comp-row');
  const btnBtMinus = document.getElementById('btn-bt-minus');
  const btnBtPlus = document.getElementById('btn-bt-plus');
  const btCompValueEl = document.getElementById('bt-comp-value');
  const lyricsContainer = document.getElementById('lyrics-container');
  const lyricsTextEl = document.getElementById('lyrics-text');

  const countdownOverlay = document.getElementById('countdown-overlay');
  const countdownNumberEl = document.getElementById('countdown-number');

  // Application State
  let peer = null;
  let conn = null;
  let myPeerId = null;
  let reconnectTimer = null;
  let voiceTransitionTimer = null;

  function loadBluetoothCompMs() {
    try {
      const raw = localStorage.getItem(BT_COMP_STORAGE_KEY);
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        return Math.max(-1000, Math.min(1000, Math.round(parsed)));
      }
    } catch (_) {}
    return 0;
  }

  let clockOffsetMs = 0;
  let hasClockSync = false;
  let bestClockRtt = Infinity;
  let lastClockRtt = null;
  let clockSyncBurstTimers = [];
  let periodicSyncPingTimer = null;
  let hostWatchdogTimer = null;
  let lastHostSignalAt = 0;
  let pulseFeedbackTimer = null;
  let remoteFeedbackTimer = null;
  let mesaRemotePlayPending = false;
  let mesaRemotePendingTimer = null;
  let mesaFinishedLocked = false;
  let mesaEndedNaturally = false;
  let currentRoomPassword = INITIAL_ROOM_PASSWORD;
  let authBlocked = false;
  let isHostAuthenticated = false;
  let parsedTimedLyrics = null;
  let activeLyricLineIndex = -1;
  let lastAutoLyricScrollPos = -1;
  let lastProcessedCommandSeq = 0;

  let occupiedVoices = {};
  let occupiedDevices = {};
  let selectedVoice = null;

  let audioContext = null;
  let gainNode = null;
  let analyserNode = null;
  let visualizerFreqData = null;
  let mesaEqBars = [];
  let mesaVisualizerRafId = null;
  let keepAliveOsc = null;
  let keepAliveGain = null;
  let audioBuffer = null;
  let currentSource = null;
  let currentVolume = 1;
  let bluetoothCompMs = loadBluetoothCompMs();

  let loadToken = 0;
  let loadedMusicaId = null;
  let loadingMusicaId = null;
  let expectedMusicaId = null;
  let lastLobbyTitle = '';
  let lastRequestedSongId = null;
  let pendingSong = null;
  let pendingCountdown = null;
  let pendingLateJoin = null;
  let latestHostPlayback = null;
  let isMutedByDirector = false;
  let voiceOffset = 0;

  const decodedBufferCache = new Map();
  const inFlightDecodePromises = new Map();
  let repertorioCache = [];
  let preloadRunToken = 0;
  let activePreloadVoice = null;

  let isPlaying = false;
  let pausedOffset = 0;
  let scheduledStartCtxTime = 0;
  let playbackStartCtxTime = 0;
  let scheduleSeq = 0;
  let timerRafId = null;
  let countdownRafId = null;
  let lastCountdownDigit = null;
  let wakeLock = null;

  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function updateTimeDisplay(seconds) {
    const currentFormatted = formatTime(seconds);
    const totalFormatted = formatTime(audioBuffer && audioBuffer.duration > 0 ? audioBuffer.duration : 0);
    if (playbackTimeEl) {
      playbackTimeEl.textContent = `${currentFormatted} / ${totalFormatted}`;
    }
    if (mesaTimeCurrentEl) {
      mesaTimeCurrentEl.textContent = currentFormatted;
    }
    if (mesaTimeDurationEl) {
      mesaTimeDurationEl.textContent = totalFormatted;
    }
    if (audioProgressBar && !audioProgressBar.classList.contains('is-loading')) {
      const ratio = audioBuffer && audioBuffer.duration > 0
        ? Math.max(0, Math.min(1, (seconds || 0) / audioBuffer.duration))
        : 0;
      audioProgressBar.style.width = `${(ratio * 100).toFixed(2)}%`;
    }
  }

  function setAudioProgress(ratio, isLoading = false) {
    if (!audioProgressBar) return;
    audioProgressBar.classList.toggle('is-loading', isLoading);
    if (audioProgressTrack) {
      audioProgressTrack.dataset.state = isLoading ? 'loading' : 'ready';
    }
    if (isLoading) {
      audioProgressBar.style.width = '35%';
    } else {
      const clamped = Math.max(0, Math.min(1, ratio || 0));
      audioProgressBar.style.width = `${(clamped * 100).toFixed(2)}%`;
    }
  }

  function getLocalPlaybackPosition() {
    if (!audioBuffer) return pausedOffset;
    if (!isPlaying || !audioContext || audioContext.currentTime < scheduledStartCtxTime) {
      return Math.min(audioBuffer.duration, Math.max(0, pausedOffset));
    }
    return Math.min(
      audioBuffer.duration,
      Math.max(0, audioContext.currentTime - playbackStartCtxTime)
    );
  }

  function getSyncedNow() {
    return Date.now() + clockOffsetMs;
  }

  function updateClockSyncBadge() {
    if (!clockSyncBadgeEl) return;
    clockSyncBadgeEl.classList.remove('is-calibrating', 'is-synced', 'is-high-rtt');

    if (!hasClockSync || !Number.isFinite(bestClockRtt)) {
      clockSyncBadgeEl.textContent = '⏱️ Calibrando relógio...';
      clockSyncBadgeEl.classList.add('is-calibrating');
      return;
    }

    const rttMs = Math.round(lastClockRtt !== null ? Math.min(lastClockRtt, bestClockRtt * 1.5) : bestClockRtt);
    clockSyncBadgeEl.textContent = `⏱️ Sincronizado (RTT ${rttMs}ms)`;
    clockSyncBadgeEl.classList.add(rttMs > 250 ? 'is-high-rtt' : 'is-synced');
  }

  function updateClockOffsetSample(sampleOffset, rtt) {
    if (!Number.isFinite(sampleOffset) || !Number.isFinite(rtt) || rtt < 0 || rtt > MAX_VALID_RTT_MS) {
      return;
    }

    lastClockRtt = Math.round(rtt);

    if (!hasClockSync || rtt <= bestClockRtt) {
      bestClockRtt = rtt;
      clockOffsetMs = hasClockSync
        ? (clockOffsetMs * 0.3) + (sampleOffset * 0.7)
        : sampleOffset;
      hasClockSync = true;
    } else if (rtt <= (bestClockRtt * 1.35) + 25) {
      clockOffsetMs = (clockOffsetMs * 0.85) + (sampleOffset * 0.15);
    }

    updateClockSyncBadge();
  }

  function shouldProcessCommand(msg) {
    if (typeof msg.commandSeq === 'number') {
      if (msg.commandSeq <= lastProcessedCommandSeq) {
        return false;
      }
      lastProcessedCommandSeq = msg.commandSeq;
    }
    return true;
  }

  function setConnectionState(state, text) {
    connectionStatusEl.classList.remove('status-connecting', 'status-connected', 'status-error');
    connectionStatusEl.classList.add(`status-${state}`);
    connectionStatusText.textContent = text;
  }

  function updateLobbySongTitle(titulo) {
    const cleanTitle = typeof titulo === 'string' ? titulo.trim() : '';
    if (cleanTitle !== lastLobbyTitle) {
      lastLobbyTitle = cleanTitle;
      if (cleanTitle) {
        lobbySongTitleEl.textContent = cleanTitle;
        lobbySongBanner.classList.remove('is-waiting');
      } else {
        lobbySongTitleEl.textContent = 'Aguardando o diretor selecionar a música...';
        lobbySongBanner.classList.add('is-waiting');
      }
    }
    if (cleanTitle) {
      stageSongTitleEl.textContent = cleanTitle;
      stageSongTitleEl.title = cleanTitle;
    } else {
      stageSongTitleEl.textContent = 'Nenhuma música carregada';
      stageSongTitleEl.title = '';
    }
  }

  function parseTimedLyricsLines(rawText) {
    const clean = typeof rawText === 'string' ? rawText.trim() : '';
    if (!clean) return null;
    const rawLines = clean.split(/\r?\n/);
    const timed = [];
    const tsRegex = /^\[(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?\]\s*(.*)$/;
    for (const rawLine of rawLines) {
      const m = rawLine.trim().match(tsRegex);
      if (!m) continue;
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const fracRaw = m[3] || '';
      const frac = fracRaw ? Number(`0.${fracRaw}`) : 0;
      const timeSec = (mins * 60) + secs + frac;
      if (Number.isFinite(timeSec)) {
        timed.push({ time: timeSec, text: (m[4] || '').trim() || '♪' });
      }
    }
    if (timed.length < 2) return null;
    timed.sort((a, b) => a.time - b.time);
    return timed;
  }

  function resetLyricsScroll(smooth = false) {
    activeLyricLineIndex = -1;
    lastAutoLyricScrollPos = -1;
    if (!lyricsContainer) return;
    lyricsContainer.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    const lines = lyricsTextEl ? Array.from(lyricsTextEl.querySelectorAll('.lyric-line')) : [];
    for (const lineEl of lines) {
      lineEl.classList.remove('is-past', 'is-current');
    }
  }

  function syncLyricsScroll(currentSec) {
    if (IS_MESA_MODE) return;
    if (!lyricsContainer || !lyricsTextEl) return;
    if (lyricsTextEl.classList.contains('lyrics-empty')) return;

    const pos = Math.max(0, Number(currentSec) || 0);

    if (parsedTimedLyrics && parsedTimedLyrics.length > 0) {
      let nextIdx = -1;
      for (let i = 0; i < parsedTimedLyrics.length; i += 1) {
        if (parsedTimedLyrics[i].time <= pos + 0.2) {
          nextIdx = i;
        } else {
          break;
        }
      }
      if (nextIdx === activeLyricLineIndex) return;
      activeLyricLineIndex = nextIdx;

      const lineEls = Array.from(lyricsTextEl.querySelectorAll('.lyric-line'));
      lineEls.forEach((el, idx) => {
        el.classList.toggle('is-past', nextIdx >= 0 && idx < nextIdx);
        el.classList.toggle('is-current', idx === nextIdx);
      });

      if (nextIdx >= 0 && lineEls[nextIdx]) {
        const targetEl = lineEls[nextIdx];
        const targetTop = Math.max(
          0,
          targetEl.offsetTop - (lyricsContainer.clientHeight * 0.36) + (targetEl.clientHeight / 2)
        );
        lyricsContainer.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
      return;
    }

    if (audioBuffer && audioBuffer.duration > 0) {
      const maxScroll = Math.max(0, lyricsContainer.scrollHeight - lyricsContainer.clientHeight);
      if (maxScroll <= 0) return;
      const ratio = Math.max(0, Math.min(1, pos / audioBuffer.duration));
      const targetTop = Math.round(maxScroll * ratio);
      if (Math.abs(targetTop - lastAutoLyricScrollPos) >= 6) {
        lastAutoLyricScrollPos = targetTop;
        lyricsContainer.scrollTop = targetTop;
      }
    }
  }

  function applyLyricsText(letra) {
    parsedTimedLyrics = null;
    activeLyricLineIndex = -1;
    lastAutoLyricScrollPos = -1;

    if (typeof letra === 'string' && letra.trim()) {
      const timed = parseTimedLyricsLines(letra);
      lyricsTextEl.innerHTML = '';
      lyricsTextEl.classList.remove('lyrics-empty');
      if (timed) {
        parsedTimedLyrics = timed;
        for (const item of timed) {
          const lineEl = document.createElement('div');
          lineEl.className = 'lyric-line';
          lineEl.textContent = item.text;
          lyricsTextEl.appendChild(lineEl);
        }
      } else {
        lyricsTextEl.textContent = letra;
      }
    } else if (typeof letra === 'string') {
      lyricsTextEl.textContent = 'Letra não informada para esta música.';
      lyricsTextEl.classList.add('lyrics-empty');
    }
    resetLyricsScroll(true);
  }

  function setPlaybackStatus(message, state = 'waiting') {
    playbackStatusEl.textContent = message;
    playbackDotEl.className = 'playback-dot';
    if (state !== 'waiting') {
      playbackDotEl.classList.add(state);
    }
    if (audioReadyBanner) {
      audioReadyBanner.classList.remove('is-waiting', 'is-loading', 'is-ready', 'is-playing', 'is-paused', 'is-error');
      audioReadyBanner.classList.add(`is-${state}`);
    }
  }

  function setAuthError(message) {
    if (!authErrorBanner) return;
    if (message) {
      authErrorBanner.textContent = `🔒 ${message}`;
      authErrorBanner.hidden = false;
    } else {
      authErrorBanner.textContent = '';
      authErrorBanner.hidden = true;
    }
  }

  function updateMesaPlayButtonState() {
    const isMesaStage = IS_MESA_MODE && selectedVoice === 'playback';
    if (mesaRemoteControlsEl) {
      mesaRemoteControlsEl.hidden = !isMesaStage;
    }
    if (!btnRemotePlay) return;

    if (!isMesaStage) {
      btnRemotePlay.disabled = true;
      btnRemotePlay.classList.remove('is-locked-live', 'is-locked-finished');
      if (btnChangeVoice) btnChangeVoice.disabled = false;
      return;
    }

    const playingOrWaiting = Boolean(
      isPlaying ||
      countdownRafId !== null ||
      pendingCountdown !== null ||
      mesaRemotePlayPending ||
      (latestHostPlayback && latestHostPlayback.isPlaying)
    );

    if (playingOrWaiting) {
      btnRemotePlay.disabled = true;
      btnRemotePlay.classList.remove('is-locked-finished');
      btnRemotePlay.classList.add('is-locked-live');
      btnRemotePlay.textContent = '🔊 TOCANDO AO VIVO — Controle com o Diretor';
      if (btnChangeVoice) {
        btnChangeVoice.disabled = true;
      }
      return;
    }

    if (mesaFinishedLocked) {
      btnRemotePlay.disabled = true;
      btnRemotePlay.classList.remove('is-locked-live');
      btnRemotePlay.classList.add('is-locked-finished');
      btnRemotePlay.textContent = mesaEndedNaturally
        ? '✅ Música Concluída — Aguardando Diretor'
        : '⏸ Pausado — Aguardando Diretor';
      if (btnChangeVoice) {
        btnChangeVoice.disabled = false;
      }
      return;
    }

    btnRemotePlay.classList.remove('is-locked-live', 'is-locked-finished');
    btnRemotePlay.textContent = '▶ LIBERAR PLAYBACK';
    const readyToTrigger = Boolean(
      conn &&
      conn.open &&
      isHostAuthenticated &&
      audioBuffer &&
      loadedMusicaId &&
      !loadingMusicaId
    );
    btnRemotePlay.disabled = !readyToTrigger;
    if (btnChangeVoice) {
      btnChangeVoice.disabled = false;
    }
  }

  function sendToHost(payload) {
    if (conn && conn.open) {
      conn.send({
        ...payload,
        deviceId,
        senha: currentRoomPassword,
      });
      return true;
    }
    return false;
  }

  // =========================================================
  // SINCRONIZAÇÃO DE RELÓGIO (NTP BURST SYNC_PING / SYNC_PONG)
  // =========================================================
  function clearClockSyncBurst() {
    for (const timerId of clockSyncBurstTimers) {
      clearTimeout(timerId);
    }
    clockSyncBurstTimers = [];
  }

  function sendSyncPing() {
    sendToHost({ acao: 'SYNC_PING', clientSentAt: Date.now(), voz: selectedVoice || null });
  }

  function stopPeriodicSyncPing() {
    if (periodicSyncPingTimer !== null) {
      clearInterval(periodicSyncPingTimer);
      periodicSyncPingTimer = null;
    }
  }

  function startPeriodicSyncPing() {
    stopPeriodicSyncPing();
    periodicSyncPingTimer = setInterval(() => {
      if (conn && conn.open) {
        sendSyncPing();
      }
    }, SYNC_PING_INTERVAL_MS);
  }

  function startClockSyncBurst() {
    clearClockSyncBurst();
    bestClockRtt = Infinity;
    lastClockRtt = null;
    updateClockSyncBadge();

    sendSyncPing();
    clockSyncBurstTimers.push(
      setTimeout(sendSyncPing, 250),
      setTimeout(sendSyncPing, 500),
      setTimeout(sendSyncPing, 750)
    );
  }

  function handleSyncPong(msg) {
    if (typeof msg.echoClientSentAt !== 'number' || typeof msg.serverTimestamp !== 'number') {
      return;
    }
    const now = Date.now();
    const rtt = now - msg.echoClientSentAt;
    if (rtt < 0 || rtt > MAX_VALID_RTT_MS) return;

    const estimatedServerNow = msg.serverTimestamp + (rtt / 2);
    const sampleOffset = estimatedServerNow - now;
    updateClockOffsetSample(sampleOffset, rtt);
  }

  function handlePong(msg) {
    if (typeof msg.t0 !== 'number' || typeof msg.serverTime !== 'number') return;
    const now = Date.now();
    const rtt = now - msg.t0;
    const offset = msg.serverTime - ((now + msg.t0) / 2);
    updateClockOffsetSample(offset, rtt);
  }

  // =========================================================
  // WEB AUDIO API + KEEP-ALIVE + COMPENSAÇÃO BLUETOOTH
  // =========================================================
  function startAudioKeepAlive() {
    ensureAudioContext();
    if (!audioContext || keepAliveOsc) return;
    try {
      const osc = audioContext.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(20, audioContext.currentTime);

      const gain = audioContext.createGain();
      gain.gain.setValueAtTime(0.00001, audioContext.currentTime);

      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start();

      keepAliveOsc = osc;
      keepAliveGain = gain;
    } catch (_) {}
  }

  function stopAudioKeepAlive() {
    if (keepAliveOsc) {
      try {
        keepAliveOsc.stop();
        keepAliveOsc.disconnect();
      } catch (_) {}
      keepAliveOsc = null;
    }
    if (keepAliveGain) {
      try {
        keepAliveGain.disconnect();
      } catch (_) {}
      keepAliveGain = null;
    }
  }

  function getEffectiveVoiceOffset() {
    if (IS_MESA_MODE && selectedVoice === 'playback') return 0;
    return voiceOffset + (bluetoothCompMs / 1000);
  }

  function initMesaVisualizerBars() {
    if (!IS_MESA_MODE || !mesaVisualizerEl || mesaEqBars.length > 0) return;
    const barCount = 28;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < barCount; i += 1) {
      const bar = document.createElement('span');
      bar.className = 'mesa-eq-bar';
      frag.appendChild(bar);
      mesaEqBars.push(bar);
    }
    mesaVisualizerEl.appendChild(frag);
  }

  function stopMesaVisualizerLoop() {
    if (mesaVisualizerRafId !== null) {
      cancelAnimationFrame(mesaVisualizerRafId);
      mesaVisualizerRafId = null;
    }
    if (mesaVisualizerEl) {
      mesaVisualizerEl.classList.remove('is-playing');
    }
    for (const bar of mesaEqBars) {
      bar.style.height = '8%';
    }
  }

  function startMesaVisualizerLoop() {
    if (!IS_MESA_MODE || !mesaVisualizerEl) return;
    initMesaVisualizerBars();
    if (mesaVisualizerRafId !== null) return;

    const tick = (nowMs) => {
      if (!IS_MESA_MODE || screenStage.hidden || selectedVoice !== 'playback') {
        mesaVisualizerRafId = null;
        return;
      }

      const activePlaying = Boolean(
        isPlaying &&
        audioContext &&
        audioContext.currentTime >= scheduledStartCtxTime
      );
      const pendingOrCountdown = Boolean(
        countdownRafId !== null ||
        pendingCountdown !== null ||
        mesaRemotePlayPending ||
        (latestHostPlayback && latestHostPlayback.isPlaying)
      );

      mesaVisualizerEl.classList.toggle('is-playing', activePlaying);

      if (activePlaying && analyserNode && visualizerFreqData) {
        analyserNode.getByteFrequencyData(visualizerFreqData);
      }

      const t = nowMs * 0.0028;
      const count = mesaEqBars.length;
      const half = (count - 1) / 2;

      for (let i = 0; i < count; i += 1) {
        let pct = 8;
        const distFromCenter = half > 0 ? Math.abs(i - half) / half : 0;
        const arch = 1 - (distFromCenter * 0.35);

        if (activePlaying) {
          let specRatio = 0;
          if (analyserNode && visualizerFreqData && visualizerFreqData.length > 0) {
            const symNorm = distFromCenter;
            const binIndex = Math.min(
              visualizerFreqData.length - 1,
              Math.floor(symNorm * (visualizerFreqData.length * 0.72))
            );
            specRatio = visualizerFreqData[binIndex] / 255;
          }
          const wave = (Math.sin(t + (i * 0.48)) * 0.5 + 0.5) * 0.32;
          const pulse = (Math.cos((t * 1.45) - (i * 0.32)) * 0.5 + 0.5) * 0.22;
          const level = Math.min(1, (specRatio * 0.85) + wave + pulse);
          pct = Math.max(12, Math.min(92, (12 + (level * 78)) * arch));
        } else if (pendingOrCountdown) {
          const readyWave = Math.sin((t * 1.4) + (i * 0.42)) * 0.5 + 0.5;
          pct = 10 + (readyWave * 16 * arch);
        } else {
          const idleWave = Math.sin((t * 0.55) + (i * 0.36)) * 0.5 + 0.5;
          pct = 6 + (idleWave * 7 * arch);
        }

        mesaEqBars[i].style.height = `${pct.toFixed(1)}%`;
      }

      mesaVisualizerRafId = requestAnimationFrame(tick);
    };

    mesaVisualizerRafId = requestAnimationFrame(tick);
  }

  function renderBluetoothCompUI() {
    if (!btCompValueEl) return;
    const prefix = bluetoothCompMs > 0 ? '+' : '';
    btCompValueEl.textContent = `${prefix}${bluetoothCompMs} ms`;
    btCompValueEl.classList.toggle('is-active', bluetoothCompMs !== 0);
  }

  function adjustBluetoothComp(deltaMs) {
    bluetoothCompMs = Math.max(-1000, Math.min(1000, bluetoothCompMs + deltaMs));
    try {
      localStorage.setItem(BT_COMP_STORAGE_KEY, String(bluetoothCompMs));
    } catch (_) {}
    renderBluetoothCompUI();

    if (isPlaying && audioContext && audioBuffer) {
      const currentMasterPos = Math.max(0, audioContext.currentTime - playbackStartCtxTime);
      startBufferAtContextTime(audioContext.currentTime, currentMasterPos);
    }
  }
  function ensureAudioContext() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioCtx();
      gainNode = audioContext.createGain();
      const baseGain = IS_MESA_MODE ? 1 : currentVolume;
      gainNode.gain.setValueAtTime(isMutedByDirector ? 0 : baseGain, audioContext.currentTime);
      try {
        analyserNode = audioContext.createAnalyser();
        analyserNode.fftSize = 128;
        analyserNode.smoothingTimeConstant = 0.82;
        visualizerFreqData = new Uint8Array(analyserNode.frequencyBinCount);
        gainNode.connect(analyserNode);
        analyserNode.connect(audioContext.destination);
      } catch (_) {
        analyserNode = null;
        visualizerFreqData = null;
        gainNode.connect(audioContext.destination);
      }
    }

    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }

    // Desbloqueio de áudio em navegadores móveis dentro do gesto do usuário
    try {
      const silentBuffer = audioContext.createBuffer(1, 1, audioContext.sampleRate);
      const silentSource = audioContext.createBufferSource();
      silentSource.buffer = silentBuffer;
      silentSource.connect(gainNode);
      silentSource.start(0);
    } catch (_) {
      // Ignora caso o contexto ainda esteja inicializando
    }
  }

  function applyEffectiveGain() {
    if (!gainNode || !audioContext) return;
    const baseGain = IS_MESA_MODE ? 1 : currentVolume;
    const effective = isMutedByDirector ? 0 : baseGain;
    gainNode.gain.setTargetAtTime(effective, audioContext.currentTime, 0.015);
  }

  function setDirectorMute(muted) {
    isMutedByDirector = Boolean(muted);
    if (directorMuteBanner) {
      directorMuteBanner.hidden = !isMutedByDirector;
    }
    applyEffectiveGain();
  }

  function updateVolume(value) {
    currentVolume = Math.max(0, Math.min(1, Number(value)));
    volumeValueEl.textContent = `${Math.round(currentVolume * 100)}%`;
    applyEffectiveGain();
  }

  function computeCompensatedOffset(currentOffset, serverTimestamp) {
    const base = Math.max(0, Number(currentOffset) || 0);
    if (typeof serverTimestamp !== 'number') {
      return base;
    }
    const elapsedSec = Math.max(0, (getSyncedNow() - serverTimestamp) / 1000);
    return base + elapsedSec;
  }

  function cancelCountdownOverlay() {
    if (countdownRafId !== null) {
      cancelAnimationFrame(countdownRafId);
      countdownRafId = null;
    }
    lastCountdownDigit = null;
    countdownOverlay.hidden = true;
  }

  function stopSourceNode() {
    if (!currentSource) return;
    const sourceToStop = currentSource;
    currentSource = null;
    sourceToStop.onended = null;
    try {
      sourceToStop.stop(0);
    } catch (_) {
      // Já encerrado ou não iniciado
    }
    try {
      sourceToStop.disconnect();
    } catch (_) {
      // Ignora erro de desconexão
    }
  }

  function cancelTimerLoop() {
    if (timerRafId !== null) {
      cancelAnimationFrame(timerRafId);
      timerRafId = null;
    }
  }

  function startTimerLoop() {
    cancelTimerLoop();
    const tick = () => {
      if (!isPlaying || !audioContext || !audioBuffer) return;
      if (audioContext.currentTime >= scheduledStartCtxTime) {
        const pos = getLocalPlaybackPosition();
        updateTimeDisplay(pos);
        syncLyricsScroll(pos);
        if (audioBuffer.duration > 0 && pos >= audioBuffer.duration - 0.05) {
          mesaFinishedLocked = true;
          mesaEndedNaturally = true;
        }
      }
      timerRafId = requestAnimationFrame(tick);
    };
    timerRafId = requestAnimationFrame(tick);
  }

  function stopPlayback(resetPending = true, preserveOffset = false) {
    scheduleSeq += 1;
    cancelCountdownOverlay();
    cancelTimerLoop();
    stopSourceNode();
    isPlaying = false;
    scheduledStartCtxTime = 0;
    playbackStartCtxTime = 0;
    if (!preserveOffset) {
      pausedOffset = 0;
      updateTimeDisplay(0);
      resetLyricsScroll(false);
    }
    if (resetPending) {
      pendingCountdown = null;
    }
    updateMesaPlayButtonState();
  }

  function stopLocalAudio(preserveOffset = true) {
    stopPlayback(true, preserveOffset);
  }

  function stopAudioPlayback(preserveOffset = false) {
    stopPlayback(true, preserveOffset);
  }

  function handleHostDisconnectedStop() {
    pendingLateJoin = null;
    latestHostPlayback = null;
    mesaRemotePlayPending = false;
    if (mesaRemotePendingTimer !== null) {
      clearTimeout(mesaRemotePendingTimer);
      mesaRemotePendingTimer = null;
    }
    if (lobbyLiveBadge) lobbyLiveBadge.hidden = true;
    if (isPlaying || countdownRafId !== null || pendingCountdown !== null) {
      stopAudioPlayback(true);
      setPlaybackStatus('⚠️ Regente desconectado — áudio pausado', 'error');
    }
    updateMesaPlayButtonState();
  }

  function stopHostWatchdog() {
    if (hostWatchdogTimer !== null) {
      clearInterval(hostWatchdogTimer);
      hostWatchdogTimer = null;
    }
  }

  function startHostWatchdog() {
    stopHostWatchdog();
    hostWatchdogTimer = setInterval(() => {
      if (
        (isPlaying || countdownRafId !== null || pendingCountdown !== null) &&
        lastHostSignalAt > 0 &&
        (Date.now() - lastHostSignalAt) > HOST_WATCHDOG_TIMEOUT_MS
      ) {
        handleHostDisconnectedStop();
      }
    }, 500);
  }

  function resolveVoiceOffset(songMsg) {
    if (selectedVoice === 'playback') return 0;
    if (!songMsg || typeof songMsg !== 'object') return 0;
    if (typeof songMsg.voiceOffset === 'number' && Number.isFinite(songMsg.voiceOffset)) {
      return songMsg.voiceOffset;
    }
    if (
      selectedVoice &&
      songMsg.offsets &&
      typeof songMsg.offsets[selectedVoice] === 'number' &&
      Number.isFinite(songMsg.offsets[selectedVoice])
    ) {
      return songMsg.offsets[selectedVoice];
    }
    return 0;
  }

  function startBufferAtContextTime(startCtxTime, audioOffsetSec) {
    if (!audioContext || !gainNode || !audioBuffer) return;

    const safePlaybackOffset = Math.max(0, Number(audioOffsetSec) || 0);
    const targetVoicePos = safePlaybackOffset + getEffectiveVoiceOffset();

    if (targetVoicePos >= audioBuffer.duration) {
      stopSourceNode();
      isPlaying = false;
      pausedOffset = 0;
      mesaFinishedLocked = true;
      mesaEndedNaturally = true;
      updateTimeDisplay(0);
      setPlaybackStatus('Música finalizada — aguardando o diretor...', 'ready');
      updateMesaPlayButtonState();
      return;
    }

    stopSourceNode();

    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(gainNode);

    currentSource = source;
    pausedOffset = safePlaybackOffset;
    scheduledStartCtxTime = startCtxTime;
    playbackStartCtxTime = startCtxTime - safePlaybackOffset;
    isPlaying = true;
    mesaFinishedLocked = true;
    mesaEndedNaturally = false;
    updateTimeDisplay(safePlaybackOffset);
    syncLyricsScroll(safePlaybackOffset);
    startTimerLoop();
    updateMesaPlayButtonState();

    source.onended = () => {
      if (currentSource === source) {
        currentSource = null;
        isPlaying = false;
        pausedOffset = 0;
        mesaRemotePlayPending = false;
        mesaFinishedLocked = true;
        mesaEndedNaturally = true;
        cancelTimerLoop();
        updateTimeDisplay(0);
        resetLyricsScroll(true);
        setPlaybackStatus('Música finalizada — aguardando o diretor...', 'ready');
        updateMesaPlayButtonState();
      }
    };

    if (targetVoicePos < 0) {
      const waitSec = Math.abs(targetVoicePos);
      source.start(startCtxTime + waitSec, 0);
    } else {
      source.start(startCtxTime, targetVoicePos);
    }
  }

  function renderCountdownTick(targetTimestamp) {
    const remainingMs = targetTimestamp - getSyncedNow();

    if (remainingMs <= 0) {
      cancelCountdownOverlay();
      setPlaybackStatus('▶ Tocando ao vivo sincronizado com o diretor', 'playing');
      return;
    }

    const digit = Math.max(1, Math.min(2, Math.ceil(remainingMs / 1000)));
    countdownOverlay.hidden = false;

    if (digit !== lastCountdownDigit) {
      lastCountdownDigit = digit;
      countdownNumberEl.textContent = String(digit);
      countdownNumberEl.classList.remove('countdown-pop');
      // Força reflow para reiniciar a animação a cada número
      void countdownNumberEl.offsetWidth;
      countdownNumberEl.classList.add('countdown-pop');
    }

    countdownRafId = requestAnimationFrame(() => renderCountdownTick(targetTimestamp));
  }

  async function schedulePlaybackAt(targetTimestamp, startOffset = 0, showCountdown = true) {
    if (typeof targetTimestamp !== 'number') return;

    if (!audioContext || !audioBuffer) {
      pendingCountdown = { targetTimestamp, startOffset, showCountdown };
      setPlaybackStatus('Carregando áudio para iniciar...', 'waiting');
      updateMesaPlayButtonState();
      return;
    }

    pendingCountdown = null;
    mesaRemotePlayPending = false;
    if (mesaRemotePendingTimer !== null) {
      clearTimeout(mesaRemotePendingTimer);
      mesaRemotePendingTimer = null;
    }
    cancelCountdownOverlay();
    const myScheduleSeq = ++scheduleSeq;

    if (audioContext.state === 'suspended') {
      try {
        await audioContext.resume();
      } catch (_) {}
      if (myScheduleSeq !== scheduleSeq || !audioContext || !audioBuffer) {
        return;
      }
    }

    const delaySec = (targetTimestamp - getSyncedNow()) / 1000;

    if (delaySec >= 0) {
      const startCtxTime = audioContext.currentTime + delaySec;
      startBufferAtContextTime(startCtxTime, startOffset);
      if (showCountdown && delaySec > 0.25) {
        setPlaybackStatus('Contagem regressiva iniciada...', 'ready');
        renderCountdownTick(targetTimestamp);
      } else {
        setPlaybackStatus('▶ Tocando ao vivo sincronizado com o diretor', 'playing');
      }
    } else {
      const immediateLeadSec = 0.02;
      const catchUpPlaybackPos = startOffset + Math.abs(delaySec) + immediateLeadSec;
      startBufferAtContextTime(audioContext.currentTime + immediateLeadSec, catchUpPlaybackPos);
      if (isPlaying) {
        setPlaybackStatus('▶ Tocando ao vivo sincronizado com o diretor', 'playing');
      }
    }
  }

  function handleHeartbeat(tempoAtual) {
    if (typeof tempoAtual !== 'number' || !isPlaying || !audioBuffer || !audioContext) {
      return;
    }

    // Não ajusta antes do instante agendado de início após o countdown
    if (audioContext.currentTime < scheduledStartCtxTime) {
      return;
    }

    const localPos = audioContext.currentTime - playbackStartCtxTime;
    const drift = Math.abs(localPos - tempoAtual);

    if (
      drift > DRIFT_THRESHOLD_SECONDS &&
      tempoAtual >= 0 &&
      (tempoAtual + getEffectiveVoiceOffset()) < audioBuffer.duration
    ) {
      startBufferAtContextTime(audioContext.currentTime, tempoAtual);
    }
  }

  function normalizeAudioUrl(rawUrl) {
    const clean = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!clean) return '';
    try {
      return new URL(clean, window.location.href).href;
    } catch (_) {
      return clean;
    }
  }

  function getCachedDecodedBuffer(normalizedUrl) {
    if (!normalizedUrl || !decodedBufferCache.has(normalizedUrl)) {
      return null;
    }
    const cached = decodedBufferCache.get(normalizedUrl);
    decodedBufferCache.delete(normalizedUrl);
    decodedBufferCache.set(normalizedUrl, cached);
    return cached;
  }

  function setCachedDecodedBuffer(normalizedUrl, buffer) {
    if (!normalizedUrl || !buffer) return;
    if (decodedBufferCache.has(normalizedUrl)) {
      decodedBufferCache.delete(normalizedUrl);
    }
    decodedBufferCache.set(normalizedUrl, buffer);
    while (decodedBufferCache.size > MAX_DECODED_BUFFER_CACHE) {
      const oldestKey = decodedBufferCache.keys().next().value;
      if (!oldestKey) break;
      decodedBufferCache.delete(oldestKey);
    }
  }

  async function fetchAudioArrayBuffer(audioUrl) {
    const normalizedUrl = normalizeAudioUrl(audioUrl);
    if (!normalizedUrl) {
      throw new Error('URL de áudio vazia.');
    }

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        const cachedResponse = await cache.match(normalizedUrl);
        if (cachedResponse && cachedResponse.ok) {
          return await cachedResponse.arrayBuffer();
        }
      } catch (_) {}
    }

    const response = await fetch(normalizedUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        await cache.put(normalizedUrl, response.clone());
      } catch (_) {}
    }

    return await response.arrayBuffer();
  }

  async function getOrDecodeAudioBuffer(audioUrl) {
    const normalizedUrl = normalizeAudioUrl(audioUrl);
    if (!normalizedUrl) {
      throw new Error('URL de áudio vazia.');
    }

    const cached = getCachedDecodedBuffer(normalizedUrl);
    if (cached) {
      return cached;
    }

    if (inFlightDecodePromises.has(normalizedUrl)) {
      return await inFlightDecodePromises.get(normalizedUrl);
    }

    const decodePromise = (async () => {
      ensureAudioContext();
      const arrayBuffer = await fetchAudioArrayBuffer(normalizedUrl);
      const decoded = await audioContext.decodeAudioData(arrayBuffer);
      setCachedDecodedBuffer(normalizedUrl, decoded);
      return decoded;
    })();

    inFlightDecodePromises.set(normalizedUrl, decodePromise);
    try {
      return await decodePromise;
    } finally {
      inFlightDecodePromises.delete(normalizedUrl);
    }
  }

  async function fetchRepertorioList() {
    try {
      const url = `${new URL('repertorio.json', window.location.href).href}?t=${Date.now()}`;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (Array.isArray(data)) {
        repertorioCache = data;
      }
    } catch (_) {}
    return repertorioCache;
  }

  function cancelVoicePreload() {
    preloadRunToken += 1;
    activePreloadVoice = null;
  }

  async function preloadAllSongsForVoice(voz) {
    if (!voz || !VOICE_LABELS[voz]) return;
    if (activePreloadVoice === voz) return;

    const myRunToken = ++preloadRunToken;
    activePreloadVoice = voz;

    try {
      const songs = await fetchRepertorioList();
      if (myRunToken !== preloadRunToken || selectedVoice !== voz) return;

      const readySongs = songs.filter((song) => Boolean(getSongAudioUrlForVoice(song, voz)));
      const cache = typeof caches !== 'undefined'
        ? await caches.open(AUDIO_CACHE_NAME).catch(() => null)
        : null;

      for (const song of readySongs) {
        if (myRunToken !== preloadRunToken || selectedVoice !== voz) return;

        while (loadingMusicaId && myRunToken === preloadRunToken && selectedVoice === voz) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        if (myRunToken !== preloadRunToken || selectedVoice !== voz) return;

        const url = normalizeAudioUrl(getSongAudioUrlForVoice(song, voz));
        if (!url) continue;

        try {
          let alreadyCached = false;
          if (cache) {
            const match = await cache.match(url);
            alreadyCached = Boolean(match && match.ok);
          }
          if (!alreadyCached) {
            const response = await fetch(url);
            if (response.ok && cache) {
              await cache.put(url, response.clone());
            }
          }
        } catch (_) {
          // Ignora falha pontual de um arquivo para não interromper o restante da fila
        }

        await new Promise((resolve) => setTimeout(resolve, 80));
      }
    } finally {
      if (myRunToken === preloadRunToken) {
        activePreloadVoice = null;
      }
    }
  }

  function finalizeLoadedSong(incomingId, decodedBuffer) {
    audioBuffer = decodedBuffer;
    loadedMusicaId = incomingId;
    loadingMusicaId = null;
    setAudioProgress(0, false);
    updateTimeDisplay(0);
    resetLyricsScroll(false);
    setPlaybackStatus(
      selectedVoice === 'playback'
        ? '✅ Playback pronto na RAM! Clique em LIBERAR PLAYBACK ou aguarde o diretor...'
        : '✅ Pronto na RAM! Aguardando o diretor liberar o som...',
      'ready'
    );
    updateMesaPlayButtonState();

    if (selectedVoice && loadedMusicaId) {
      sendToHost({
        acao: 'SONG_READY_ACK',
        musicaId: loadedMusicaId,
        voz: selectedVoice,
        deviceId,
      });
    }

    if (pendingCountdown && (!pendingCountdown.musicaId || pendingCountdown.musicaId === loadedMusicaId)) {
      const { targetTimestamp, startOffset, showCountdown = true } = pendingCountdown;
      schedulePlaybackAt(targetTimestamp, startOffset, showCountdown);
    } else if (
      ((latestHostPlayback && latestHostPlayback.isPlaying) || pendingLateJoin) &&
      (!latestHostPlayback?.musicaAtualId || latestHostPlayback.musicaAtualId === loadedMusicaId)
    ) {
      const snapshot = (latestHostPlayback && latestHostPlayback.isPlaying)
        ? latestHostPlayback
        : pendingLateJoin;
      pendingLateJoin = null;
      if (!snapshot.musicaId || snapshot.musicaId === loadedMusicaId) {
        const compensated = computeCompensatedOffset(
          snapshot.currentOffset,
          snapshot.serverTimestamp
        );
        if ((compensated + getEffectiveVoiceOffset()) < audioBuffer.duration) {
          startBufferAtContextTime(audioContext.currentTime, compensated);
          setPlaybackStatus('▶ Tocando ao vivo sincronizado com o diretor', 'playing');
        }
      }
    }
  }

  async function loadSong(songMsg) {
    const incomingId = songMsg.musicaId || songMsg.id || songMsg.titulo || null;
    if (incomingId) {
      expectedMusicaId = incomingId;
    }

    if (incomingId && incomingId === loadedMusicaId && audioBuffer) {
      voiceOffset = resolveVoiceOffset(songMsg);
      if (selectedVoice) {
        sendToHost({
          acao: 'SONG_READY_ACK',
          musicaId: loadedMusicaId,
          voz: selectedVoice,
          deviceId,
        });
      }
      return;
    }

    if (incomingId && incomingId === loadingMusicaId) {
      if (
        typeof songMsg.voiceOffset === 'number' ||
        (selectedVoice && songMsg.offsets && typeof songMsg.offsets[selectedVoice] === 'number')
      ) {
        voiceOffset = resolveVoiceOffset(songMsg);
      }
      if (typeof songMsg.muted === 'boolean') {
        setDirectorMute(songMsg.muted);
      }
      if (
        songMsg.isPlaying &&
        typeof songMsg.currentOffset === 'number' &&
        typeof songMsg.serverTimestamp === 'number'
      ) {
        pendingLateJoin = {
          musicaId: incomingId,
          currentOffset: songMsg.currentOffset,
          serverTimestamp: songMsg.serverTimestamp,
        };
      }
      return;
    }

    const token = ++loadToken;
    loadedMusicaId = null;
    loadingMusicaId = incomingId;
    lastRequestedSongId = null;
    voiceOffset = resolveVoiceOffset(songMsg);

    if (typeof songMsg.muted === 'boolean') {
      setDirectorMute(songMsg.muted);
    }

    if (
      songMsg.isPlaying &&
      typeof songMsg.currentOffset === 'number' &&
      typeof songMsg.serverTimestamp === 'number'
    ) {
      pendingLateJoin = {
        musicaId: incomingId,
        currentOffset: songMsg.currentOffset,
        serverTimestamp: songMsg.serverTimestamp,
      };
    } else {
      pendingLateJoin = null;
    }

    stopPlayback(false);
    audioBuffer = null;
    mesaFinishedLocked = Boolean(songMsg.isPlaying);
    mesaEndedNaturally = false;
    setAudioProgress(0, false);
    updateMesaPlayButtonState();

    const titulo = songMsg.titulo || 'Música sem título';
    const fallbackRepoSong = !songMsg.audioUrl && incomingId
      ? repertorioCache.find((item) => item && item.id === incomingId)
      : null;
    const dadosObj = songMsg.musicaAtualDados || songMsg.musicaAtualPayload || fallbackRepoSong || null;
    const audioUrl = songMsg.audioUrl
      || getSongAudioUrlForVoice(songMsg, selectedVoice)
      || getSongAudioUrlForVoice(dadosObj, selectedVoice)
      || '';

    updateLobbySongTitle(titulo);
    stageSongTitleEl.textContent = titulo;
    stageSongTitleEl.title = titulo;
    applyLyricsText(typeof songMsg.letra === 'string' ? songMsg.letra : '');
    updateTimeDisplay(0);

    if (!audioUrl) {
      loadingMusicaId = null;
      setPlaybackStatus('Aguardando URL do áudio...', 'waiting');
      updateMesaPlayButtonState();
      return;
    }

    if (!audioContext) {
      pendingSong = songMsg;
      loadingMusicaId = null;
      updateMesaPlayButtonState();
      return;
    }

    pendingSong = null;
    const normalizedUrl = normalizeAudioUrl(audioUrl);
    const cachedDecoded = getCachedDecodedBuffer(normalizedUrl);
    if (cachedDecoded) {
      finalizeLoadedSong(incomingId, cachedDecoded);
      return;
    }

    setAudioProgress(0, true);
    setPlaybackStatus('⏳ Preparando e decodificando áudio na RAM...', 'loading');
    updateMesaPlayButtonState();

    try {
      const decoded = await getOrDecodeAudioBuffer(normalizedUrl);
      if (token !== loadToken) return;
      finalizeLoadedSong(incomingId, decoded);
    } catch (err) {
      if (token !== loadToken) return;
      loadingMusicaId = null;
      loadedMusicaId = null;
      setAudioProgress(0, false);
      console.error('Erro ao carregar áudio:', err);
      setPlaybackStatus('Falha ao carregar o áudio desta voz.', 'error');
      updateMesaPlayButtonState();
    }
  }

  // =========================================================
  // LOBBY, VOZES E NAVEGAÇÃO ENTRE TELAS
  // =========================================================
  function normalizeOccupiedVoices(rawState) {
    const next = {};
    if (Array.isArray(rawState)) {
      for (const voz of rawState) {
        if (VOICE_LABELS[voz]) {
          next[voz] = true;
        }
      }
      return next;
    }

    if (rawState && typeof rawState === 'object') {
      for (const voz of Object.keys(VOICE_LABELS)) {
        const value = rawState[voz];
        if (value) {
          next[voz] = value;
        }
      }
    }
    return next;
  }

  function isVoiceOccupiedByOther(voz) {
    const occupantPeer = occupiedVoices[voz];
    const occupantDevice = occupiedDevices[voz];
    if (!occupantPeer && !occupantDevice) return false;
    if (typeof occupantDevice === 'string' && occupantDevice === deviceId) {
      return false;
    }
    if (typeof occupantPeer === 'string' && myPeerId && occupantPeer === myPeerId) {
      return false;
    }
    return true;
  }

  function renderVoiceCards() {
    for (const card of voiceCards) {
      const voz = card.dataset.voz || card.dataset.voice;
      const statusSpan = card.querySelector('.voice-status');
      const isSelected = selectedVoice === voz;
      const occupied = !isSelected && isVoiceOccupiedByOther(voz);

      card.classList.toggle('selected', isSelected);
      card.classList.toggle('occupied', occupied);
      card.disabled = occupied;

      if (isSelected) {
        statusSpan.textContent = 'Selecionada';
      } else if (occupied) {
        statusSpan.textContent = 'Em uso';
      } else {
        statusSpan.textContent = 'Disponível';
      }
    }
  }

  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch (_) {
      // Navegador não permitiu ou economia de bateria ativa
    }
  }

  function releaseWakeLock() {
    if (!wakeLock) return;
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }

  function enterStageScreen(voz) {
    if (!IS_MESA_MODE && voz === 'playback') return;
    const label = VOICE_LABELS[voz] || voz;
    const isMesa = IS_MESA_MODE && voz === 'playback';
    activeVoiceBadge.textContent = isMesa
      ? '🎹 MESA DE SOM (PLAYBACK)'
      : `🎤 ${label.toUpperCase()}`;
    activeVoiceBadge.classList.toggle('is-playback', isMesa);
    if (btnChangeVoice) {
      btnChangeVoice.textContent = isMesa ? '⇄ Sair da Mesa' : '⇄ Trocar Voz';
    }
    if (mesaRemoteControlsEl) {
      mesaRemoteControlsEl.hidden = !isMesa;
    }
    if (stageHeaderCard) {
      stageHeaderCard.dataset.voz = voz;
    }
    screenLobby.hidden = true;
    screenStage.hidden = false;
    startAudioKeepAlive();
    requestWakeLock();
    if (isMesa) {
      startMesaVisualizerLoop();
    } else {
      stopMesaVisualizerLoop();
    }
    updateMesaPlayButtonState();
    if (activePreloadVoice !== voz) {
      preloadAllSongsForVoice(voz);
    }

    if (pendingSong) {
      const songToLoad = pendingSong;
      pendingSong = null;
      loadSong(songToLoad);
    }
  }

  function returnToLobby(notifyHost = true) {
    if (voiceTransitionTimer) {
      clearTimeout(voiceTransitionTimer);
      voiceTransitionTimer = null;
    }

    cancelVoicePreload();
    mesaRemotePlayPending = false;
    mesaFinishedLocked = false;
    mesaEndedNaturally = false;
    if (mesaRemotePendingTimer !== null) {
      clearTimeout(mesaRemotePendingTimer);
      mesaRemotePendingTimer = null;
    }
    stopPlayback(true);
    stopMesaVisualizerLoop();
    stopAudioKeepAlive();

    if (notifyHost && selectedVoice) {
      sendToHost({ acao: 'SAIR_VOZ', voz: selectedVoice, deviceId });
    }

    pendingLateJoin = null;
    loadedMusicaId = null;
    loadingMusicaId = null;
    expectedMusicaId = null;
    audioBuffer = null;
    voiceOffset = 0;
    setDirectorMute(false);
    selectedVoice = null;
    if (mesaRemoteControlsEl) {
      mesaRemoteControlsEl.hidden = true;
    }
    if (activeVoiceBadge) {
      activeVoiceBadge.classList.remove('is-playback');
    }
    if (btnChangeVoice) {
      btnChangeVoice.textContent = '⇄ Trocar Voz';
      btnChangeVoice.disabled = false;
    }
    renderVoiceCards();
    updateMesaPlayButtonState();
    releaseWakeLock();

    screenStage.hidden = true;
    screenLobby.hidden = false;
  }

  function autoEnterMesaChannel() {
    if (!IS_MESA_MODE || !isHostAuthenticated || selectedVoice === 'playback') return;
    if (isVoiceOccupiedByOther('playback')) return;
    ensureAudioContext();
    selectedVoice = 'playback';
    renderVoiceCards();
    sendToHost({ acao: 'SELECIONAR_VOZ', voz: 'playback' });
    preloadAllSongsForVoice('playback');
    enterStageScreen('playback');
  }

  function handleVoiceSelection(card) {
    const voz = card.dataset.voz || card.dataset.voice;
    if (!voz || card.disabled) return;
    if (!IS_MESA_MODE && voz === 'playback') return;
    if (IS_MESA_MODE && voz !== 'playback') return;

    if (!currentRoomPassword) {
      setAuthError('Informe a senha da sala antes de entrar.');
      if (inputRoomPassword) inputRoomPassword.focus();
      return;
    }

    // Inicializa/desbloqueia o AudioContext diretamente no toque do usuário
    ensureAudioContext();
    setAuthError('');

    selectedVoice = voz;
    renderVoiceCards();
    if (!conn || !conn.open) {
      authBlocked = false;
      connectToHost();
    } else {
      sendToHost({ acao: 'SELECIONAR_VOZ', voz });
    }
    preloadAllSongsForVoice(voz);

    if (voiceTransitionTimer) {
      clearTimeout(voiceTransitionTimer);
    }

    voiceTransitionTimer = setTimeout(() => {
      voiceTransitionTimer = null;
      if (selectedVoice === voz) {
        enterStageScreen(voz);
      }
    }, 220);
  }

  // =========================================================
  // TESTE DE PULSO SINCRONIZADO E MENSAGENS DO HOST (PEERJS)
  // =========================================================
  async function playSyncPulseTest(targetTimestamp) {
    ensureAudioContext();
    if (!audioContext) return;
    if (audioContext.state === 'suspended') {
      try {
        await audioContext.resume();
      } catch (_) {}
    }

    const hardwareLatencyOffsetSec = bluetoothCompMs / 1000;
    const delaySec = ((targetTimestamp - getSyncedNow()) / 1000) - hardwareLatencyOffsetSec;
    const baseCtxTime = audioContext.currentTime + delaySec;
    const beepPeakGain = Math.max(0.25, currentVolume) * 0.5;

    for (let i = 0; i < 4; i += 1) {
      const scheduledBeepTime = baseCtxTime + (i * 0.6);
      if (scheduledBeepTime < audioContext.currentTime - 0.03) {
        continue;
      }
      const startTime = Math.max(audioContext.currentTime + 0.005, scheduledBeepTime);
      const osc = audioContext.createOscillator();
      const beepGain = audioContext.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, startTime);

      beepGain.gain.setValueAtTime(0.0001, startTime);
      beepGain.gain.exponentialRampToValueAtTime(beepPeakGain, startTime + 0.005);
      beepGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);

      osc.connect(beepGain);
      beepGain.connect(audioContext.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.07);
      osc.onended = () => {
        try {
          osc.disconnect();
          beepGain.disconnect();
        } catch (_) {}
      };
    }

    setPlaybackStatus('🔔 Teste de Pulso recebido!', 'playing');
    if (pulseFeedbackTimer !== null) {
      clearTimeout(pulseFeedbackTimer);
      pulseFeedbackTimer = null;
    }
    const restoreMs = Math.max(2500, Math.round((Math.max(0, delaySec) + 2.5) * 1000));
    pulseFeedbackTimer = setTimeout(() => {
      pulseFeedbackTimer = null;
      if (!isPlaying && !loadingMusicaId) {
        if (audioBuffer) {
          setPlaybackStatus(
            selectedVoice === 'playback'
              ? '✅ Playback pronto na RAM! Use Play Geral ou aguarde o diretor...'
              : '✅ Pronto na RAM! Aguardando o diretor liberar o som...',
            'ready'
          );
        } else {
          setPlaybackStatus('Aguardando o diretor liberar o som...', 'waiting');
        }
      }
    }, restoreMs);
  }

  function handleHostMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    lastHostSignalAt = Date.now();

    const acao = msg.acao;

    if (acao === 'AUTH_ERROR') {
      authBlocked = true;
      isHostAuthenticated = false;
      mesaRemotePlayPending = false;
      if (mesaRemotePendingTimer !== null) {
        clearTimeout(mesaRemotePendingTimer);
        mesaRemotePendingTimer = null;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      returnToLobby(false);
      if (conn) {
        const badConn = conn;
        conn = null;
        try {
          badConn.close();
        } catch (_) {}
      }
      const motivo = msg.motivo || 'Senha da sala incorreta!';
      setConnectionState('error', motivo);
      setAuthError(motivo);
      if (inputRoomPassword) {
        inputRoomPassword.focus();
        inputRoomPassword.select();
      }
      return;
    }

    if (acao === 'SYNC_PONG') {
      isHostAuthenticated = true;
      setAuthError('');
      handleSyncPong(msg);
      if (IS_MESA_MODE && !selectedVoice) {
        autoEnterMesaChannel();
      }
      updateMesaPlayButtonState();
      return;
    }

    if (acao === 'PONG') {
      isHostAuthenticated = true;
      handlePong(msg);
      return;
    }

    // Atualiza mapa de vozes ocupadas caso venha em qualquer formato de estado
    const rawVoices = msg.vozes || msg.vozesOcupadas || msg.ocupadas || msg.estadoVozes;
    if (
      rawVoices !== undefined ||
      acao === 'ESTADO_VOZES' ||
      acao === 'VOZES_OCUPADAS' ||
      acao === 'ATUALIZAR_VOZES' ||
      acao === 'ESTADO' ||
      acao === 'SYNC_STATE'
    ) {
      isHostAuthenticated = true;
      setAuthError('');
      occupiedVoices = normalizeOccupiedVoices(rawVoices || {});
      occupiedDevices = normalizeOccupiedVoices(msg.vozesDispositivos || {});
      renderVoiceCards();
      if (IS_MESA_MODE && !selectedVoice) {
        autoEnterMesaChannel();
      }
      updateMesaPlayButtonState();
    }

    if ('musicaAtualTitulo' in msg) {
      updateLobbySongTitle(msg.musicaAtualTitulo);
    }

    if (typeof msg.isPlaying === 'boolean' && lobbyLiveBadge) {
      lobbyLiveBadge.hidden = !msg.isPlaying;
    }

    switch (acao) {
      case 'MUSICA_SELECIONADA': {
        const incomingId = msg.musicaId || msg.titulo || null;
        if (incomingId) {
          expectedMusicaId = incomingId;
        }
        if (incomingId && incomingId !== loadedMusicaId && !msg.isPlaying) {
          mesaFinishedLocked = false;
          mesaEndedNaturally = false;
        }
        updateLobbySongTitle(msg.titulo);
        if (typeof msg.letra === 'string') {
          applyLyricsText(msg.letra);
        }
        const dados = msg.musicaAtualDados
          || msg.musicaAtualPayload
          || (incomingId ? repertorioCache.find((item) => item && item.id === incomingId) : null);
        const resolvedSelectedAudio = selectedVoice ? getSongAudioUrlForVoice(dados, selectedVoice) : '';

        if (selectedVoice && resolvedSelectedAudio) {
          loadSong({
            musicaId: incomingId || dados.id,
            titulo: msg.titulo || dados.titulo,
            letra: typeof msg.letra === 'string' ? msg.letra : (dados.letra || ''),
            audioUrl: resolvedSelectedAudio,
            offsets: dados.offsets || null,
            voiceOffset: selectedVoice === 'playback'
              ? 0
              : ((dados.offsets && typeof dados.offsets[selectedVoice] === 'number')
                ? dados.offsets[selectedVoice]
                : 0),
          });
        } else if (incomingId && incomingId !== loadedMusicaId && incomingId !== loadingMusicaId) {
          stopPlayback(false);
          audioBuffer = null;
          loadedMusicaId = null;
          pendingLateJoin = null;
          updateTimeDisplay(0);
          if (selectedVoice) {
            setAudioProgress(0, true);
            setPlaybackStatus('⏳ Baixando e preparando sua guia de voz...', 'loading');
          } else {
            setAudioProgress(0, false);
          }
        }
        break;
      }

      case 'SET_MUTE':
        setDirectorMute(Boolean(msg.muted));
        break;

      case 'SET_VOICE_OFFSET': {
        if (selectedVoice === 'playback') break;
        if (msg.voz && selectedVoice && msg.voz !== selectedVoice) break;
        if (msg.musicaId && loadedMusicaId && msg.musicaId !== loadedMusicaId) break;
        const newOffset = Number(msg.offset);
        if (!Number.isFinite(newOffset)) break;
        if (Math.abs(newOffset - voiceOffset) < 0.0005) break;
        voiceOffset = newOffset;
        if (isPlaying && audioContext && audioBuffer) {
          const currentMasterPos = Math.max(0, audioContext.currentTime - playbackStartCtxTime);
          startBufferAtContextTime(audioContext.currentTime, currentMasterPos);
          if (isPlaying) {
            setPlaybackStatus('▶ Tocando ao vivo sincronizado com o diretor', 'playing');
          }
        }
        break;
      }

      case 'VOZ_RECUSADA':
      case 'VOZ_OCUPADA':
      case 'VOZ_LIBERADA_PELO_DIRETOR':
        if (selectedVoice && (!msg.voz || msg.voz === selectedVoice)) {
          returnToLobby(false);
        }
        break;

      case 'CARREGAR_MUSICA':
        if (!shouldProcessCommand(msg)) break;
        if (!msg.isPlaying) {
          mesaFinishedLocked = false;
          mesaEndedNaturally = false;
        }
        loadSong(msg);
        break;

      case 'START_COUNTDOWN': {
        if (!shouldProcessCommand(msg)) break;
        pendingLateJoin = null;
        mesaFinishedLocked = true;
        mesaEndedNaturally = false;
        if (msg.musicaId) {
          expectedMusicaId = msg.musicaId;
        }
        const offsetSegundos = typeof msg.offsetSegundos === 'number'
          ? msg.offsetSegundos
          : (typeof msg.tempoAtual === 'number'
            ? msg.tempoAtual
            : (typeof msg.offset === 'number' ? msg.offset : 0));
        pausedOffset = Math.max(0, offsetSegundos);

        if (expectedMusicaId && loadedMusicaId !== expectedMusicaId) {
          stopLocalAudio(false);
          pendingCountdown = {
            targetTimestamp: msg.targetTimestamp,
            startOffset: pausedOffset,
            showCountdown: true,
            musicaId: expectedMusicaId,
          };
          setPlaybackStatus('⏳ Baixando e preparando sua guia de voz...', 'loading');
          if (selectedVoice && loadingMusicaId !== expectedMusicaId) {
            sendToHost({ acao: 'SOLICITAR_MUSICA' });
          }
          break;
        }

        updateTimeDisplay(pausedOffset);
        syncLyricsScroll(pausedOffset);
        schedulePlaybackAt(msg.targetTimestamp, pausedOffset, true);
        updateMesaPlayButtonState();
        break;
      }

      case 'JUMP_NOW': {
        if (!shouldProcessCommand(msg)) break;
        pendingLateJoin = null;
        mesaFinishedLocked = true;
        mesaEndedNaturally = false;
        if (msg.musicaId) {
          expectedMusicaId = msg.musicaId;
        }
        const offsetSegundos = typeof msg.offsetSegundos === 'number'
          ? msg.offsetSegundos
          : (typeof msg.tempoAtual === 'number' ? msg.tempoAtual : 0);
        pausedOffset = Math.max(0, offsetSegundos);

        const showJumpCountdown = typeof msg.targetTimestamp === 'number' &&
          (msg.targetTimestamp - getSyncedNow()) > 500;

        if (expectedMusicaId && loadedMusicaId !== expectedMusicaId) {
          stopLocalAudio(false);
          pendingCountdown = {
            targetTimestamp: msg.targetTimestamp,
            startOffset: pausedOffset,
            showCountdown: showJumpCountdown,
            musicaId: expectedMusicaId,
          };
          setPlaybackStatus('⏳ Baixando e preparando sua guia de voz...', 'loading');
          if (selectedVoice && loadingMusicaId !== expectedMusicaId) {
            sendToHost({ acao: 'SOLICITAR_MUSICA' });
          }
          break;
        }

        updateTimeDisplay(pausedOffset);
        syncLyricsScroll(pausedOffset);
        schedulePlaybackAt(msg.targetTimestamp, pausedOffset, showJumpCountdown);
        updateMesaPlayButtonState();
        break;
      }

      case 'SYNC_PULSE_TEST': {
        if (!shouldProcessCommand(msg)) break;
        if (typeof msg.targetTimestamp === 'number') {
          playSyncPulseTest(msg.targetTimestamp);
        }
        break;
      }

      case 'STOP_AND_RESET':
      case 'ZERAR': {
        pendingLateJoin = null;
        mesaRemotePlayPending = false;
        mesaFinishedLocked = false;
        mesaEndedNaturally = false;
        if (mesaRemotePendingTimer !== null) {
          clearTimeout(mesaRemotePendingTimer);
          mesaRemotePendingTimer = null;
        }
        latestHostPlayback = { isPlaying: false, currentOffset: 0, serverTimestamp: Date.now() };
        if (lobbyLiveBadge) lobbyLiveBadge.hidden = true;
        pausedOffset = 0;
        stopAudioPlayback(false);
        updateTimeDisplay(0);
        resetLyricsScroll(true);
        setPlaybackStatus('⏹️ Parado pelo regente — aguardando...', 'ready');
        updateMesaPlayButtonState();
        break;
      }

      case 'PAUSE':
      case 'STOP': {
        if (!shouldProcessCommand(msg)) break;
        pendingLateJoin = null;
        mesaRemotePlayPending = false;
        if (mesaRemotePendingTimer !== null) {
          clearTimeout(mesaRemotePendingTimer);
          mesaRemotePendingTimer = null;
        }
        latestHostPlayback = { isPlaying: false, currentOffset: 0, serverTimestamp: Date.now() };
        if (lobbyLiveBadge) lobbyLiveBadge.hidden = true;
        const tempoAtualLocal = getLocalPlaybackPosition();
        pausedOffset = typeof msg.tempoAtual === 'number'
          ? Math.max(0, msg.tempoAtual)
          : tempoAtualLocal;
        stopLocalAudio(true);
        updateTimeDisplay(pausedOffset);
        syncLyricsScroll(pausedOffset);
        setPlaybackStatus(
          pausedOffset > 0
            ? `Pausado em ${formatTime(pausedOffset)} — aguardando...`
            : 'Pausado pelo diretor — aguardando...',
          'paused'
        );
        updateMesaPlayButtonState();
        break;
      }

      case 'SEEK': {
        if (!shouldProcessCommand(msg)) break;
        pendingLateJoin = null;
        const targetSec = typeof msg.tempo === 'number'
          ? Math.max(0, msg.tempo)
          : (typeof msg.tempoAtual === 'number' ? Math.max(0, msg.tempoAtual) : 0);
        pausedOffset = targetSec;

        if (typeof msg.targetTimestamp === 'number') {
          mesaFinishedLocked = true;
          mesaEndedNaturally = false;
          if (msg.musicaId) {
            expectedMusicaId = msg.musicaId;
          }
          latestHostPlayback = {
            isPlaying: true,
            currentOffset: targetSec,
            serverTimestamp: msg.targetTimestamp,
          };
          if (lobbyLiveBadge) lobbyLiveBadge.hidden = false;

          if (expectedMusicaId && loadedMusicaId !== expectedMusicaId) {
            stopLocalAudio(false);
            pendingCountdown = {
              targetTimestamp: msg.targetTimestamp,
              startOffset: targetSec,
              showCountdown: false,
              musicaId: expectedMusicaId,
            };
            setPlaybackStatus('⏳ Baixando e preparando sua guia de voz...', 'loading');
            if (selectedVoice && loadingMusicaId !== expectedMusicaId) {
              sendToHost({ acao: 'SOLICITAR_MUSICA' });
            }
            break;
          }

          updateTimeDisplay(targetSec);
          schedulePlaybackAt(msg.targetTimestamp, targetSec, false);
          break;
        }

        latestHostPlayback = { isPlaying: false, currentOffset: 0, serverTimestamp: Date.now() };
        mesaRemotePlayPending = false;
        if (lobbyLiveBadge) lobbyLiveBadge.hidden = true;
        stopLocalAudio(true);
        updateTimeDisplay(pausedOffset);
        if (pausedOffset === 0) {
          resetLyricsScroll(true);
        } else {
          syncLyricsScroll(pausedOffset);
        }
        setPlaybackStatus(
          pausedOffset === 0
            ? 'No início (00:00) — aguardando o diretor...'
            : `Posicionado em ${formatTime(pausedOffset)} — aguardando...`,
          'ready'
        );
        updateMesaPlayButtonState();
        break;
      }

      case 'HEARTBEAT': {
        const clientNow = Date.now();

        // Calibração NTP com eco de timestamp no HEARTBEAT
        if (
          typeof msg.echoClientSentAt === 'number' &&
          typeof msg.echoServerReceivedAt === 'number' &&
          typeof msg.serverTimestamp === 'number'
        ) {
          const t1 = msg.echoClientSentAt;
          const t2 = msg.echoServerReceivedAt;
          const t3 = msg.serverTimestamp;
          const t4 = clientNow;
          const rtt = (t4 - t1) - (t3 - t2);
          const sampleOffset = ((t2 - t1) + (t3 - t4)) / 2;
          updateClockOffsetSample(sampleOffset, rtt);
        } else if (
          typeof msg.echoClientSentAt === 'number' &&
          typeof msg.serverTimestamp === 'number'
        ) {
          const rtt = clientNow - msg.echoClientSentAt;
          const estimatedServerNow = msg.serverTimestamp + (rtt / 2);
          const sampleOffset = estimatedServerNow - clientNow;
          updateClockOffsetSample(sampleOffset, rtt);
        } else if (typeof msg.serverTimestamp === 'number' && !hasClockSync) {
          clockOffsetMs = msg.serverTimestamp - clientNow;
          hasClockSync = true;
          updateClockSyncBadge();
        }

        sendToHost({
          acao: 'HEARTBEAT_ACK',
          deviceId,
          voz: selectedVoice || null,
          loadedMusicaId,
          clientSentAt: Date.now(),
        });

        const hostPlaying = typeof msg.isPlaying === 'boolean'
          ? msg.isPlaying
          : msg.tocando !== false;
        const inCountdown = Boolean(msg.inCountdown);
        const rawOffset = typeof msg.currentOffset === 'number'
          ? msg.currentOffset
          : msg.tempoAtual;
        if (msg.musicaAtualId) {
          expectedMusicaId = msg.musicaAtualId;
        }
        latestHostPlayback = {
          musicaAtualId: msg.musicaAtualId || null,
          isPlaying: hostPlaying,
          currentOffset: typeof rawOffset === 'number' ? rawOffset : 0,
          serverTimestamp: typeof msg.serverTimestamp === 'number' ? msg.serverTimestamp : clientNow,
        };
        if (lobbyLiveBadge) {
          lobbyLiveBadge.hidden = !hostPlaying;
        }

        // Autocorreção contínua de música: se o diretor mudou de música e este celular ainda não tem a atual
        if (
          selectedVoice &&
          msg.musicaAtualId &&
          msg.musicaAtualId !== loadedMusicaId &&
          msg.musicaAtualId !== loadingMusicaId
        ) {
          stopLocalAudio(false);
          audioBuffer = null;
          loadedMusicaId = null;

          const dados = msg.musicaAtualDados || msg.musicaAtualPayload;
          const hbAudioUrl = selectedVoice ? getSongAudioUrlForVoice(dados, selectedVoice) : '';
          if (dados && hbAudioUrl) {
            loadSong({
              musicaId: dados.id || msg.musicaAtualId,
              titulo: dados.titulo || msg.musicaAtualTitulo,
              letra: dados.letra || '',
              audioUrl: hbAudioUrl,
              offsets: dados.offsets || null,
              voiceOffset: selectedVoice === 'playback'
                ? 0
                : ((dados.offsets && typeof dados.offsets[selectedVoice] === 'number')
                  ? dados.offsets[selectedVoice]
                  : 0),
              isPlaying: hostPlaying,
              currentOffset: rawOffset,
              serverTimestamp: msg.serverTimestamp,
            });
          } else if (msg.musicaAtualId !== lastRequestedSongId) {
            lastRequestedSongId = msg.musicaAtualId;
            sendToHost({ acao: 'SOLICITAR_MUSICA' });
          }
          break;
        }

        const songMatches = !msg.musicaAtualId || loadedMusicaId === msg.musicaAtualId;
        if (!songMatches) {
          if (isPlaying) {
            stopLocalAudio(false);
          }
          break;
        }

        const hbDados = msg.musicaAtualDados || msg.musicaAtualPayload;
        const hbOffsets = (hbDados && hbDados.offsets) || msg.offsets;
        if (
          selectedVoice &&
          selectedVoice !== 'playback' &&
          hbOffsets &&
          typeof hbOffsets[selectedVoice] === 'number' &&
          Number.isFinite(hbOffsets[selectedVoice]) &&
          Math.abs(hbOffsets[selectedVoice] - voiceOffset) >= 0.001
        ) {
          voiceOffset = hbOffsets[selectedVoice];
          if (isPlaying && audioContext && audioBuffer) {
            const currentMasterPos = Math.max(0, audioContext.currentTime - playbackStartCtxTime);
            startBufferAtContextTime(audioContext.currentTime, currentMasterPos);
          }
        }

        // Trava de segurança autoritativa: diretor pausado -> força parada local
        if (!hostPlaying && !inCountdown) {
          pendingLateJoin = null;
          mesaRemotePlayPending = false;
          if (mesaRemotePendingTimer !== null) {
            clearTimeout(mesaRemotePendingTimer);
            mesaRemotePendingTimer = null;
          }
          if (isPlaying || countdownRafId !== null || pendingCountdown !== null) {
            if (typeof msg.commandSeq === 'number' && msg.commandSeq > lastProcessedCommandSeq) {
              lastProcessedCommandSeq = msg.commandSeq;
            }
            pausedOffset = typeof rawOffset === 'number' ? Math.max(0, rawOffset) : 0;
            stopLocalAudio(true);
            updateTimeDisplay(pausedOffset);
            if (pausedOffset === 0) {
              resetLyricsScroll(false);
            } else {
              syncLyricsScroll(pausedOffset);
            }
            setPlaybackStatus(
              pausedOffset > 0
                ? `Pausado em ${formatTime(pausedOffset)} — aguardando...`
                : 'Pausado pelo diretor — aguardando...',
              'paused'
            );
          }
          updateMesaPlayButtonState();
        } else if (hostPlaying && typeof rawOffset === 'number') {
          mesaRemotePlayPending = false;
          mesaFinishedLocked = true;
          mesaEndedNaturally = false;
          if (mesaRemotePendingTimer !== null) {
            clearTimeout(mesaRemotePendingTimer);
            mesaRemotePendingTimer = null;
          }
          const compensatedPos = typeof msg.serverTimestamp === 'number'
            ? computeCompensatedOffset(rawOffset, msg.serverTimestamp)
            : rawOffset;

          if (isPlaying) {
            handleHeartbeat(compensatedPos);
          } else if (
            selectedVoice &&
            audioBuffer &&
            audioContext &&
            !loadingMusicaId &&
            songMatches &&
            compensatedPos >= 0 &&
            (compensatedPos + getEffectiveVoiceOffset()) < audioBuffer.duration
          ) {
            startBufferAtContextTime(audioContext.currentTime, compensatedPos);
            setPlaybackStatus('▶ Tocando ao vivo sincronizado com o diretor', 'playing');
          }
          updateMesaPlayButtonState();
        } else if (inCountdown) {
          updateMesaPlayButtonState();
        }
        break;
      }

      default:
        break;
    }
  }

  function scheduleReconnect() {
    if (authBlocked || !currentRoomPassword) return;
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connectToHost();
    }, RECONNECT_DELAY_MS);
  }

  function connectToHost() {
    if (authBlocked) return;
    if (!currentRoomPassword) {
      setConnectionState('error', 'Digite a senha da sala para conectar');
      return;
    }
    if (!peer || peer.destroyed || peer.disconnected) return;
    if (conn && conn.open) return;

    if (conn) {
      try {
        conn.close();
      } catch (_) {}
      conn = null;
    }

    isHostAuthenticated = false;
    setConnectionState('connecting', 'Conectando ao diretor...');

    const nextConn = peer.connect(TARGET_HOST_ID, { reliable: true });
    conn = nextConn;

    nextConn.on('open', () => {
      if (conn !== nextConn) return;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      setConnectionState('connected', 'Conectado ao diretor');
      lastHostSignalAt = Date.now();
      lastProcessedCommandSeq = 0;
      hasClockSync = false;
      startClockSyncBurst();
      startPeriodicSyncPing();
      startHostWatchdog();

      if (selectedVoice) {
        sendToHost({ acao: 'SELECIONAR_VOZ', voz: selectedVoice });
      }
      updateMesaPlayButtonState();
    });

    nextConn.on('data', (data) => {
      if (conn !== nextConn) return;
      handleHostMessage(data);
    });

    nextConn.on('close', () => {
      if (conn !== nextConn) return;
      conn = null;
      isHostAuthenticated = false;
      clearClockSyncBurst();
      stopPeriodicSyncPing();
      hasClockSync = false;
      bestClockRtt = Infinity;
      lastClockRtt = null;
      updateClockSyncBadge();
      handleHostDisconnectedStop();
      if (!authBlocked) {
        setConnectionState('connecting', 'Reconectando ao diretor...');
        scheduleReconnect();
      }
      updateMesaPlayButtonState();
    });

    nextConn.on('error', (err) => {
      console.error('Erro na conexão com o host:', err);
      if (conn !== nextConn) return;
      isHostAuthenticated = false;
      clearClockSyncBurst();
      stopPeriodicSyncPing();
      hasClockSync = false;
      bestClockRtt = Infinity;
      lastClockRtt = null;
      updateClockSyncBadge();
      handleHostDisconnectedStop();
      if (!authBlocked) {
        setConnectionState('error', 'Diretor indisponível — tentando...');
        scheduleReconnect();
      }
      updateMesaPlayButtonState();
    });
  }

  function initPeer() {
    if (typeof Peer === 'undefined') {
      setConnectionState('error', 'Erro ao carregar PeerJS');
      return;
    }

    setConnectionState(
      currentRoomPassword ? 'connecting' : 'error',
      currentRoomPassword ? 'Conectando ao diretor...' : 'Informe a senha da sala para conectar'
    );
    peer = new Peer();

    peer.on('open', (id) => {
      myPeerId = id;
      connectToHost();
    });

    peer.on('disconnected', () => {
      setConnectionState('connecting', 'Reconectando ao servidor...');
      if (peer && !peer.destroyed) {
        peer.reconnect();
      }
    });

    peer.on('error', (err) => {
      console.error('Erro PeerJS:', err);
      if (err && err.type === 'peer-unavailable') {
        setConnectionState('connecting', 'Aguardando diretor abrir sala...');
      } else {
        setConnectionState('error', 'Falha de conexão — tentando...');
      }
      scheduleReconnect();
    });
  }

  // =========================================================
  // CONTROLE REMOTO DA MESA DE SOM & EVENT LISTENERS
  // =========================================================
  function sendRemotePlayCommand() {
    ensureAudioContext();
    if (!IS_MESA_MODE || selectedVoice !== 'playback') return;
    if (
      isPlaying ||
      countdownRafId !== null ||
      pendingCountdown !== null ||
      mesaRemotePlayPending ||
      mesaFinishedLocked ||
      (latestHostPlayback && latestHostPlayback.isPlaying)
    ) {
      return;
    }

    mesaRemotePlayPending = true;
    mesaFinishedLocked = true;
    mesaEndedNaturally = false;
    updateMesaPlayButtonState();

    const sent = sendToHost({
      acao: 'REMOTE_TRANSPORT',
      comando: 'PLAY',
      voz: 'playback',
    });

    if (mesaRemotePendingTimer !== null) {
      clearTimeout(mesaRemotePendingTimer);
      mesaRemotePendingTimer = null;
    }

    if (!sent) {
      mesaRemotePlayPending = false;
      mesaFinishedLocked = false;
      updateMesaPlayButtonState();
      if (mesaRemoteFeedbackEl) {
        mesaRemoteFeedbackEl.textContent = '⚠️ Sem conexão com o diretor';
      }
      return;
    }

    if (mesaRemoteFeedbackEl) {
      mesaRemoteFeedbackEl.textContent = '▶ Playback liberado! Somente o diretor pode pausar ou voltar.';
    }

    mesaRemotePendingTimer = setTimeout(() => {
      mesaRemotePendingTimer = null;
      if (mesaRemotePlayPending && !isPlaying && countdownRafId === null && pendingCountdown === null) {
        mesaRemotePlayPending = false;
        mesaFinishedLocked = false;
        updateMesaPlayButtonState();
      }
    }, 3500);
  }

  function applyModeVisibilityAndPassword() {
    document.body.classList.toggle('is-mesa-mode', IS_MESA_MODE);
    document.title = IS_MESA_MODE
      ? 'Quarteto Sync — Mesa de Som (Playback)'
      : 'Quarteto Sync — Cantor';

    if (singerLobbySection) {
      singerLobbySection.hidden = IS_MESA_MODE;
    }
    if (mesaLobbySection) {
      mesaLobbySection.hidden = !IS_MESA_MODE;
    }
    if (mesaVisualizerEl) {
      mesaVisualizerEl.hidden = !IS_MESA_MODE;
    }
    if (mesaHeroTimerEl) {
      mesaHeroTimerEl.hidden = !IS_MESA_MODE;
    }
    if (lyricsContainer) {
      lyricsContainer.hidden = IS_MESA_MODE;
    }
    if (volumeControlRow) {
      volumeControlRow.hidden = IS_MESA_MODE;
    }
    if (bluetoothCompRow) {
      bluetoothCompRow.hidden = IS_MESA_MODE;
    }
    if (IS_MESA_MODE) {
      currentVolume = 1;
      initMesaVisualizerBars();
    }
    if (inputRoomPassword && currentRoomPassword && !inputRoomPassword.value) {
      inputRoomPassword.value = currentRoomPassword;
    }
  }

  function submitRoomPasswordAndConnect() {
    const typedPass = inputRoomPassword ? inputRoomPassword.value.trim() : currentRoomPassword;
    currentRoomPassword = typedPass;
    if (!currentRoomPassword) {
      setAuthError('Digite a senha de 4 dígitos enviada pelo diretor.');
      if (inputRoomPassword) inputRoomPassword.focus();
      return;
    }
    authBlocked = false;
    setAuthError('');
    ensureAudioContext();
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (conn) {
      const oldConn = conn;
      conn = null;
      try {
        oldConn.close();
      } catch (_) {}
    }
    connectToHost();
  }

  for (const card of voiceCards) {
    card.addEventListener('click', () => handleVoiceSelection(card));
  }

  if (btnAuthConnect) {
    btnAuthConnect.addEventListener('click', submitRoomPasswordAndConnect);
  }
  if (inputRoomPassword) {
    inputRoomPassword.addEventListener('input', () => {
      currentRoomPassword = inputRoomPassword.value.trim();
      setAuthError('');
    });
    inputRoomPassword.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        submitRoomPasswordAndConnect();
      }
    });
  }

  if (IS_MESA_MODE) {
    const unlockMesaAudioOnGesture = () => {
      if (selectedVoice === 'playback') {
        ensureAudioContext();
      }
    };
    document.addEventListener('pointerdown', unlockMesaAudioOnGesture, { passive: true });
    document.addEventListener('keydown', unlockMesaAudioOnGesture);
  }

  btnChangeVoice.addEventListener('click', () => {
    if (btnChangeVoice.disabled) return;
    returnToLobby(true);
  });

  if (btnRemotePlay) {
    btnRemotePlay.addEventListener('click', sendRemotePlayCommand);
  }

  volumeSlider.addEventListener('input', (event) => {
    updateVolume(event.target.value);
  });

  if (btnBtMinus) {
    btnBtMinus.addEventListener('click', () => adjustBluetoothComp(-50));
  }
  if (btnBtPlus) {
    btnBtPlus.addEventListener('click', () => adjustBluetoothComp(50));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !screenStage.hidden) {
      startAudioKeepAlive();
      requestWakeLock();
      if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume().catch(() => {});
      }
    }
  });

  window.addEventListener('pagehide', () => {
    cancelVoicePreload();
    clearClockSyncBurst();
    stopPeriodicSyncPing();
    stopHostWatchdog();
    if (pulseFeedbackTimer !== null) {
      clearTimeout(pulseFeedbackTimer);
      pulseFeedbackTimer = null;
    }
    if (remoteFeedbackTimer !== null) {
      clearTimeout(remoteFeedbackTimer);
      remoteFeedbackTimer = null;
    }
    if (mesaRemotePendingTimer !== null) {
      clearTimeout(mesaRemotePendingTimer);
      mesaRemotePendingTimer = null;
    }
    stopMesaVisualizerLoop();
    stopAudioKeepAlive();
    if (selectedVoice) {
      sendToHost({ acao: 'SAIR_VOZ', voz: selectedVoice, deviceId });
    }
  });

  applyModeVisibilityAndPassword();
  renderVoiceCards();
  renderBluetoothCompUI();
  updateClockSyncBadge();
  updateVolume(volumeSlider.value);
  updateMesaPlayButtonState();
  initPeer();
})();
