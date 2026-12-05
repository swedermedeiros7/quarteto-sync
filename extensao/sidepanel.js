(() => {
  'use strict';

  const HOST_ID = 'quarteto-regente-sync';
  const DEFAULT_REPO = 'swedermedeiros7/quarteto-sync';
  const WORKFLOW_FILE = 'converter-audios.yml';
  const COUNTDOWN_MS = 3000;
  const HEARTBEAT_INTERVAL_MS = 3000;
  const WORKFLOW_POLL_MS = 5000;
  const VOICES = ['tenor1', 'tenor2', 'baritono', 'baixo'];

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
  const playbackTimerEl = document.getElementById('playback-timer');
  const playbackStatusEl = document.getElementById('playback-status');
  const btnPlay = document.getElementById('btn-play');
  const btnPause = document.getElementById('btn-pause');
  const pcVolumeSlider = document.getElementById('pc-volume-slider');
  const pcVolumeValueEl = document.getElementById('pc-volume-value');
  const btnRefreshSongs = document.getElementById('btn-refresh-songs');
  const songsStatusEl = document.getElementById('songs-status');
  const songsListEl = document.getElementById('songs-list');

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
  const vozesOcupadas = {
    tenor1: null,
    tenor2: null,
    baritono: null,
    baixo: null,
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
  let scheduledStartCtxTime = 0;
  let playbackStartCtxTime = 0;
  let heartbeatInterval = null;
  let timerRafId = null;
  let countdownRafId = null;
  let lastCountdownDigit = null;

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

  function getVoiceOfPeer(peerId) {
    for (const voz of VOICES) {
      if (vozesOcupadas[voz] === peerId) {
        return voz;
      }
    }
    return null;
  }

  function releaseVoiceOfPeer(peerId) {
    let changed = false;
    for (const voz of VOICES) {
      if (vozesOcupadas[voz] === peerId) {
        vozesOcupadas[voz] = null;
        changed = true;
      }
    }
    return changed;
  }

  function renderSemaphore() {
    for (const light of voiceLights) {
      const voz = light.dataset.voz;
      light.classList.toggle('online', Boolean(vozesOcupadas[voz]));
    }
    const total = connections.size;
    connectedCountEl.textContent = `${total} ${total === 1 ? 'conectado' : 'conectados'}`;
  }

  function sendSongToPeer(conn, voz, musica) {
    if (!conn || !conn.open || !musica || !musica.audios || !musica.audios[voz]) return;
    conn.send({
      acao: 'CARREGAR_MUSICA',
      titulo: musica.titulo,
      letra: musica.letra,
      audioUrl: buildAudioUrl(musica.audios[voz]),
    });
  }

  function broadcastCurrentSongToSingers() {
    if (!selectedSong) return;
    for (const [peerId, conn] of connections.entries()) {
      const voz = getVoiceOfPeer(peerId);
      if (voz) {
        sendSongToPeer(conn, voz, selectedSong);
      }
    }
  }

  function handlePeerMessage(conn, msg) {
    if (!msg || typeof msg !== 'object') return;

    switch (msg.acao) {
      case 'PING':
        conn.send({
          acao: 'PONG',
          t0: msg.t0,
          serverTime: Date.now(),
        });
        break;

      case 'SELECIONAR_VOZ': {
        const voz = msg.voz;
        if (!VOICES.includes(voz)) return;

        if (vozesOcupadas[voz] && vozesOcupadas[voz] !== conn.peer) {
          conn.send({
            acao: 'VOZ_OCUPADA',
            voz,
            vozesOcupadas: { ...vozesOcupadas },
          });
          return;
        }

        releaseVoiceOfPeer(conn.peer);
        vozesOcupadas[voz] = conn.peer;
        renderSemaphore();
        broadcast({ acao: 'ESTADO_VOZES', vozesOcupadas: { ...vozesOcupadas } });

        if (selectedSong) {
          sendSongToPeer(conn, voz, selectedSong);
        }
        break;
      }

      case 'LIBERAR_VOZ':
        if (releaseVoiceOfPeer(conn.peer)) {
          renderSemaphore();
          broadcast({ acao: 'ESTADO_VOZES', vozesOcupadas: { ...vozesOcupadas } });
        }
        break;

      default:
        break;
    }
  }

  function cleanupPeerConnection(conn) {
    if (connections.get(conn.peer) === conn) {
      connections.delete(conn.peer);
    }
    const released = releaseVoiceOfPeer(conn.peer);
    renderSemaphore();
    if (released) {
      broadcast({ acao: 'ESTADO_VOZES', vozesOcupadas: { ...vozesOcupadas } });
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
    for (const voz of VOICES) {
      vozesOcupadas[voz] = null;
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
        conn.send({ acao: 'ESTADO_VOZES', vozesOcupadas: { ...vozesOcupadas } });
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
    if (heartbeatInterval !== null) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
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

  function stopLocalPlayback() {
    cancelTimersAndOverlay();
    stopLocalSource();
    isPlaying = false;
    scheduledStartCtxTime = 0;
    playbackStartCtxTime = 0;
    btnPause.disabled = true;
    if (playbackBuffer) {
      btnPlay.disabled = false;
      playbackTimerEl.textContent = `00:00 / ${formatTime(playbackBuffer.duration)}`;
    } else {
      playbackTimerEl.textContent = '00:00 / 00:00';
    }
  }

  function updatePlaybackTimerLoop() {
    if (!isPlaying || !audioContext || !playbackBuffer) return;

    if (audioContext.currentTime >= scheduledStartCtxTime) {
      const elapsed = Math.min(
        playbackBuffer.duration,
        Math.max(0, audioContext.currentTime - playbackStartCtxTime)
      );
      playbackTimerEl.textContent = `${formatTime(elapsed)} / ${formatTime(playbackBuffer.duration)}`;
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

  function startSyncedPlayback() {
    if (!playbackBuffer) return;
    ensureAudioContext();
    stopLocalPlayback();

    const targetTimestamp = Date.now() + COUNTDOWN_MS;
    broadcast({ acao: 'START_COUNTDOWN', targetTimestamp });

    const delaySeconds = Math.max(0, (targetTimestamp - Date.now()) / 1000);
    const startCtxTime = audioContext.currentTime + delaySeconds;

    const source = audioContext.createBufferSource();
    source.buffer = playbackBuffer;
    source.connect(gainNode);

    currentSource = source;
    scheduledStartCtxTime = startCtxTime;
    playbackStartCtxTime = startCtxTime;
    isPlaying = true;
    btnPause.disabled = false;

    source.onended = () => {
      if (currentSource === source) {
        stopLocalPlayback();
        setPlaybackStatus('Música finalizada.', 'ready');
      }
    };

    source.start(startCtxTime, 0);
    setPlaybackStatus('Contagem regressiva 3, 2, 1...', 'ready');
    renderCountdownLoop(targetTimestamp);
    updatePlaybackTimerLoop();

    heartbeatInterval = setInterval(() => {
      if (!isPlaying || !audioContext || audioContext.currentTime < scheduledStartCtxTime) {
        return;
      }
      const tempoAtual = audioContext.currentTime - playbackStartCtxTime;
      broadcast({ acao: 'HEARTBEAT', tempoAtual });
    }, HEARTBEAT_INTERVAL_MS);
  }

  function pauseAllPlayback() {
    broadcast({ acao: 'PAUSE' });
    stopLocalPlayback();
    setPlaybackStatus('Pausado para todos.', '');
  }

  async function selectSong(musica) {
    const token = ++loadToken;
    stopLocalPlayback();
    playbackBuffer = null;
    selectedSong = musica;
    btnPlay.disabled = true;
    btnPause.disabled = true;

    currentSongNameEl.textContent = musica.titulo || 'Música sem título';
    renderSongsList();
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
      btnPlay.disabled = false;
      playbackTimerEl.textContent = `00:00 / ${formatTime(decoded.duration)}`;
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
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'song-item';
      if (selectedSong && selectedSong.id === musica.id) {
        btn.classList.add('active');
      }

      const titleSpan = document.createElement('span');
      titleSpan.className = 'song-item-title';
      titleSpan.textContent = musica.titulo || 'Sem título';

      const tagSpan = document.createElement('span');
      tagSpan.className = 'song-item-tag';
      tagSpan.textContent = selectedSong && selectedSong.id === musica.id ? 'Selecionada' : 'Carregar';

      btn.appendChild(titleSpan);
      btn.appendChild(tagSpan);
      btn.addEventListener('click', () => selectSong(musica));
      songsListEl.appendChild(btn);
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
          setWorkflowStatus(
            'Concluído',
            'success',
            'Música convertida e salva no repertório! Atualizando lista...',
            run.html_url
          );
          formCadastrar.reset();
          lastLookedUpUrl = '';
          lookupStatusEl.className = 'field-hint';
          lookupStatusEl.textContent = 'Cole o link do playback para buscar título e letra automaticamente.';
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

    const inputs = {
      titulo: inputTitulo.value.trim(),
      letra: inputLetra.value.trim(),
      url_playback: inputUrlPlayback.value.trim(),
      url_tenor1: inputUrlTenor1.value.trim(),
      url_tenor2: inputUrlTenor2.value.trim(),
      url_baritono: inputUrlBaritono.value.trim(),
      url_baixo: inputUrlBaixo.value.trim(),
    };

    btnConvert.disabled = true;
    const dispatchTimestamp = Date.now();
    setWorkflowStatus('Enviando', '', 'Disparando robô de conversão no GitHub Actions...');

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

  btnReconnectHost.addEventListener('click', initHostPeer);
  btnPlay.addEventListener('click', startSyncedPlayback);
  btnPause.addEventListener('click', pauseAllPlayback);
  btnRefreshSongs.addEventListener('click', fetchRepertorio);

  pcVolumeSlider.addEventListener('input', (event) => {
    updatePcVolume(event.target.value);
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

  formCadastrar.addEventListener('submit', handleCadastrarSubmit);
  formConfig.addEventListener('submit', saveConfig);

  btnToggleToken.addEventListener('click', () => {
    const isPassword = inputGithubToken.type === 'password';
    inputGithubToken.type = isPassword ? 'text' : 'password';
    btnToggleToken.textContent = isPassword ? 'Ocultar' : 'Mostrar';
  });

  window.addEventListener('pagehide', () => {
    stopWorkflowPolling();
    stopLocalPlayback();
    if (peer) {
      try {
        peer.destroy();
      } catch (_) {}
    }
  });

  async function init() {
    updatePcVolume(pcVolumeSlider.value);
    renderSemaphore();
    await loadConfig();
    initHostPeer();
    fetchRepertorio();
  }

  init();
})();
