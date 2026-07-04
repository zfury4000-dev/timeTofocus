/* =========================================================
   Antigravity Foco — Application Logic
   ========================================================= */

(function () {
  'use strict';

  // ── Phase Enum ────────────────────────────────────────
  const Phase = {
    FOCUS: 'focus',
    BREAK: 'break',
    LONG_BREAK: 'long-break',
  };

  // ── Music Presets ─────────────────────────────────────
  const MUSIC_PRESETS = {
    silent: null,
    lofi: 'jfKfPfyJRdk',       // Lofi Girl Live Stream
    rain: 'mPZkdNFkNps',       // Cozy Rainy Night
    fireplace: 'L_LUpnjgPso'   // Cozy Fireplace
  };

  // ── Motivational Quotes ───────────────────────────────
  const MOTIVATIONAL_QUOTES = [
    "O segredo do sucesso é a constância no objetivo. Mantenha o foco!",
    "Um ciclo de cada vez. O progresso é silencioso, mas constante.",
    "Proteja sua atenção. Diga não às distrações temporárias.",
    "Desconectar para reconectar. Descanse profundamente na pausa.",
    "Sua mente é seu maior patrimônio. Mantenha-a afiada.",
    "A persistência realiza o impossível. Você está indo muito bem!",
    "O foco é a chave que abre todas as portas do aprendizado.",
    "Respire fundo. Volte sua atenção plena ao momento presente."
  ];

  const TOTAL_CYCLES = 4;

  // ── State ─────────────────────────────────────────────
  const state = {
    taskName: '',
    subtasks: [],
    currentCycle: 1,       // 1–4
    currentPhase: Phase.FOCUS,
    timeRemaining: 25 * 60,
    isRunning: false,
    intervalId: null,
    sessionStartTime: null,
    focusSecondsElapsed: 0, // track elapsed time in focus for reminders

    // Custom configurations
    durationFocus: 25 * 60,
    durationShortBreak: 5 * 60,
    durationLongBreak: 15 * 60,

    // Wallpaper & Media state
    activeWallpaper: 'nebula',
    selectedPresetMusic: 'silent',
    customYoutubeId: '',
    useYoutubeAsWallpaper: false,

    musicVolume: 50,
    musicMuted: false,
    musicIsPlaying: false
  };

  // ── DOM References ────────────────────────────────────
  const dom = {
    // Screens
    setupScreen: document.getElementById('setup-screen'),
    timerScreen: document.getElementById('timer-screen'),
    completionScreen: document.getElementById('completion-screen'),

    // Setup Form
    taskInput: document.getElementById('task-input'),
    subtaskInputs: [
      document.getElementById('subtask-1'),
      document.getElementById('subtask-2'),
      document.getElementById('subtask-3'),
      document.getElementById('subtask-4'),
    ],
    btnStartSession: document.getElementById('btn-start-session'),
    durationFocus: document.getElementById('duration-focus'),
    durationShort: document.getElementById('duration-short'),
    durationLong: document.getElementById('duration-long'),
    customYtInput: document.getElementById('custom-yt-input'),
    chkYtWallpaper: document.getElementById('chk-yt-wallpaper'),

    // Notification Controls
    btnRequestNotification: document.getElementById('btn-request-notification'),
    toastContainer: document.getElementById('toast-container'),

    // Timer UI
    phaseTag: document.getElementById('phase-tag'),
    phaseTask: document.getElementById('phase-task'),
    timerTime: document.getElementById('timer-time'),
    timerCycle: document.getElementById('timer-cycle'),
    ringProgress: document.getElementById('ring-progress'),
    ringGlow: document.getElementById('ring-glow'),
    ringSvg: document.getElementById('timer-ring-svg'),
    subtaskList: document.getElementById('subtask-list'),
    btnPlay: document.getElementById('btn-play'),
    btnPause: document.getElementById('btn-pause'),
    btnReset: document.getElementById('btn-reset'),
    btnBackSetup: document.getElementById('btn-back-setup'),
    dots: [
      document.getElementById('dot-1'),
      document.getElementById('dot-2'),
      document.getElementById('dot-3'),
      document.getElementById('dot-4'),
    ],

    // Float Player Widget
    mediaWidgetSource: document.getElementById('media-widget-source'),
    mediaBtnPlay: document.getElementById('media-btn-play'),
    mediaVolIcon: document.getElementById('media-vol-icon'),
    mediaVolSlider: document.getElementById('media-vol-slider'),
    quickWpSelect: document.getElementById('quick-wp-select'),

    // Completion
    statTotalTime: document.getElementById('stat-total-time'),
    btnNewSession: document.getElementById('btn-new-session'),

    // Confetti
    confettiCanvas: document.getElementById('confetti-canvas'),
  };

  // ── SVG Ring Calculations ─────────────────────────────
  const RING_RADIUS = 90;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  function initRing() {
    dom.ringProgress.setAttribute('stroke-dasharray', RING_CIRCUMFERENCE);
    dom.ringProgress.setAttribute('stroke-dashoffset', '0');
    dom.ringGlow.setAttribute('stroke-dasharray', RING_CIRCUMFERENCE);
    dom.ringGlow.setAttribute('stroke-dashoffset', '0');
  }

  function updateRing(fraction) {
    const offset = fraction * RING_CIRCUMFERENCE;
    dom.ringProgress.setAttribute('stroke-dashoffset', offset);
    dom.ringGlow.setAttribute('stroke-dashoffset', offset);
  }

  // ── Audio Alerts ──────────────────────────────────────
  function playBeep(frequency = 660, duration = 200, times = 2) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      let startTime = ctx.currentTime;

      for (let i = 0; i < times; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.value = frequency;
        osc.connect(gain);
        gain.connect(ctx.destination);

        gain.gain.setValueAtTime(0, startTime + i * (duration / 1000 + 0.15));
        gain.gain.linearRampToValueAtTime(0.3, startTime + i * (duration / 1000 + 0.15) + 0.02);
        gain.gain.linearRampToValueAtTime(0, startTime + i * (duration / 1000 + 0.15) + duration / 1000);

        osc.start(startTime + i * (duration / 1000 + 0.15));
        osc.stop(startTime + i * (duration / 1000 + 0.15) + duration / 1000 + 0.05);
      }
    } catch (e) { }
  }

  function playCompletionSound() {
    playBeep(523, 150, 1);
    setTimeout(() => playBeep(659, 150, 1), 180);
    setTimeout(() => playBeep(784, 250, 1), 360);
    setTimeout(() => playBeep(1047, 400, 1), 560);
  }

  // ── Formatting ────────────────────────────────────────
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function formatDuration(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  // ── Phase Helpers ─────────────────────────────────────
  function getPhaseDuration(phase) {
    switch (phase) {
      case Phase.FOCUS: return state.durationFocus;
      case Phase.BREAK: return state.durationShortBreak;
      case Phase.LONG_BREAK: return state.durationLongBreak;
      default: return state.durationFocus;
    }
  }

  function getPhaseLabel(phase) {
    switch (phase) {
      case Phase.FOCUS: return '🎯 Foco Absoluto';
      case Phase.BREAK: return '☕ Pausa Curta';
      case Phase.LONG_BREAK: return '🌿 Pausa Longa';
      default: return '🎯 Foco Absoluto';
    }
  }

  function getGradientId(phase) {
    switch (phase) {
      case Phase.FOCUS: return 'url(#ringGradientFocus)';
      case Phase.BREAK: return 'url(#ringGradientBreak)';
      case Phase.LONG_BREAK: return 'url(#ringGradientLongBreak)';
      default: return 'url(#ringGradientFocus)';
    }
  }

  // ── UI Screens Switcher ────────────────────────────────
  function showScreen(screen) {
    dom.setupScreen.classList.add('hidden');
    dom.timerScreen.classList.remove('active');
    dom.completionScreen.classList.remove('active');

    switch (screen) {
      case 'setup':
        dom.setupScreen.classList.remove('hidden');
        break;
      case 'timer':
        dom.timerScreen.classList.add('active');
        break;
      case 'completion':
        dom.completionScreen.classList.add('active');
        break;
    }
  }

  function updateTimerUI() {
    dom.timerTime.textContent = formatTime(state.timeRemaining);

    const totalDuration = getPhaseDuration(state.currentPhase);
    const elapsed = totalDuration - state.timeRemaining;
    const fraction = elapsed / totalDuration;
    updateRing(1 - fraction);

    dom.phaseTag.textContent = getPhaseLabel(state.currentPhase);
    dom.phaseTag.dataset.phase = state.currentPhase;

    if (state.currentPhase === Phase.FOCUS) {
      dom.phaseTask.textContent = state.subtasks[state.currentCycle - 1] || state.taskName;
    } else {
      dom.phaseTask.textContent = 'Restaure sua energia mental';
    }

    if (state.currentPhase === Phase.FOCUS) {
      dom.timerCycle.textContent = `Ciclo ${state.currentCycle} de ${TOTAL_CYCLES}`;
    } else if (state.currentPhase === Phase.BREAK) {
      dom.timerCycle.textContent = `Pausa após Ciclo ${state.currentCycle}`;
    } else {
      dom.timerCycle.textContent = 'Pausa Longa Final';
    }

    const gradientId = getGradientId(state.currentPhase);
    dom.ringProgress.setAttribute('stroke', gradientId);
    dom.ringGlow.setAttribute('stroke', gradientId);
    dom.ringSvg.dataset.phase = state.currentPhase;

    dom.timerScreen.dataset.phase = state.currentPhase;
    dom.timerScreen.dataset.state = state.isRunning ? 'running' : 'idle';

    // Cycle dots
    dom.dots.forEach((dot, i) => {
      dot.classList.remove('active', 'completed');
      const cycleNum = i + 1;

      if (state.currentPhase === Phase.LONG_BREAK) {
        dot.classList.add('completed');
        return;
      }

      if (cycleNum < state.currentCycle) {
        dot.classList.add('completed');
      } else if (cycleNum === state.currentCycle && state.currentPhase === Phase.FOCUS) {
        dot.classList.add('active');
      } else if (cycleNum === state.currentCycle && state.currentPhase !== Phase.FOCUS) {
        dot.classList.add('completed');
      }
    });

    updateSubtaskList();

    document.title = `${formatTime(state.timeRemaining)} — ${getPhaseLabel(state.currentPhase).replace(/^[^\s]+\s/, '')} | Foco & Performance`;
  }

  function updateSubtaskList() {
    dom.subtaskList.innerHTML = '';
    state.subtasks.forEach((text, i) => {
      const li = document.createElement('li');
      li.className = 'subtask-list__item';

      const cycleNum = i + 1;
      if (cycleNum < state.currentCycle) {
        li.classList.add('completed');
      } else if (cycleNum === state.currentCycle && state.currentPhase === Phase.FOCUS) {
        li.classList.add('current');
      } else if (cycleNum === state.currentCycle && state.currentPhase !== Phase.FOCUS) {
        li.classList.add('completed');
      }

      li.innerHTML = `
        <span class="subtask-list__bullet"></span>
        <span><strong>Ciclo ${cycleNum}:</strong> ${text}</span>
      `;
      dom.subtaskList.appendChild(li);
    });
  }

  function updateControlButtons() {
    if (state.isRunning) {
      dom.btnPlay.style.display = 'none';
      dom.btnPause.style.display = '';
    } else {
      dom.btnPlay.style.display = '';
      dom.btnPause.style.display = 'none';

      if (state.timeRemaining < getPhaseDuration(state.currentPhase)) {
        dom.btnPlay.textContent = '▶ Continuar';
      } else {
        dom.btnPlay.textContent = '▶ Iniciar';
      }
    }
  }

  // ── YouTube Player API Integration ────────────────────
  let ytPlayer = null;
  let ytPlayerReady = false;

  // Load YouTube Player API script dynamically
  const tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  const firstScriptTag = document.getElementsByTagName('script')[0];
  firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

  window.onYouTubeIframeAPIReady = function () {
    ytPlayerReady = true;
    console.log('YouTube Player API carregada e pronta.');
  };

  function getYouTubeId(urlOrId) {
    if (!urlOrId) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = urlOrId.match(regExp);
    return (match && match[2].length === 11) ? match[2] : urlOrId.trim();
  }

  function setupMediaController(videoId) {
    if (!ytPlayerReady) {
      setTimeout(() => setupMediaController(videoId), 500);
      return;
    }

    if (ytPlayer) {
      try {
        ytPlayer.destroy();
      } catch (e) {
        console.error(e);
      }
      ytPlayer = null;
    }

    if (!videoId) {
      dom.mediaWidgetSource.textContent = 'Silencioso';
      dom.mediaBtnPlay.textContent = '▶';
      state.musicIsPlaying = false;
      return;
    }

    if (state.selectedPresetMusic !== 'custom') {
      const activePresetBtn = document.querySelector(`.preset-music-btn[data-preset="${state.selectedPresetMusic}"]`);
      dom.mediaWidgetSource.textContent = activePresetBtn ? activePresetBtn.textContent.replace(/^[^\s]+\s/, '') : 'YouTube';
    } else {
      dom.mediaWidgetSource.textContent = 'Customizado';
    }

    ytPlayer = new YT.Player('yt-player-container', {
      height: '100%',
      width: '100%',
      videoId: videoId,
      playerVars: {
        autoplay: state.isRunning ? 1 : 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        loop: 1,
        playlist: videoId,
        modestbranding: 1,
        rel: 0,
        showinfo: 0
      },
      events: {
        onReady: (event) => {
          event.target.setVolume(state.musicVolume);
          if (state.musicMuted) {
            event.target.mute();
          } else {
            event.target.unMute();
          }
          if (state.isRunning) {
            event.target.playVideo();
            state.musicIsPlaying = true;
            dom.mediaBtnPlay.textContent = '⏸';
          } else {
            event.target.pauseVideo();
            state.musicIsPlaying = false;
            dom.mediaBtnPlay.textContent = '▶';
          }
        },
        onStateChange: (event) => {
          if (event.data === YT.PlayerState.ENDED) {
            ytPlayer.playVideo();
          }
        }
      }
    });
  }

  function playMedia() {
    if (ytPlayer && typeof ytPlayer.playVideo === 'function') {
      ytPlayer.playVideo();
      state.musicIsPlaying = true;
      dom.mediaBtnPlay.textContent = '⏸';
    }
  }

  function pauseMedia() {
    if (ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
      ytPlayer.pauseVideo();
      state.musicIsPlaying = false;
      dom.mediaBtnPlay.textContent = '▶';
    }
  }

  function toggleMediaPlay() {
    if (!ytPlayer) return;
    if (state.musicIsPlaying) {
      pauseMedia();
    } else {
      playMedia();
    }
  }

  function setMediaVolume(volume) {
    state.musicVolume = volume;
    if (ytPlayer && typeof ytPlayer.setVolume === 'function') {
      ytPlayer.setVolume(volume);
    }
    if (volume == 0) {
      dom.mediaVolIcon.textContent = '🔇';
      dom.mediaVolIcon.classList.add('muted');
    } else {
      dom.mediaVolIcon.textContent = '🔊';
      dom.mediaVolIcon.classList.remove('muted');
    }
  }

  // Toggle audio mute state
  function toggleMediaMute() {
    if (!ytPlayer) return;
    state.musicMuted = !state.musicMuted;
    if (state.musicMuted) {
      if (typeof ytPlayer.mute === 'function') ytPlayer.mute();
      dom.mediaVolIcon.textContent = '🔇';
      dom.mediaVolIcon.classList.add('muted');
    } else {
      if (typeof ytPlayer.unMute === 'function') ytPlayer.unMute();
      dom.mediaVolIcon.textContent = '🔊';
      dom.mediaVolIcon.classList.remove('muted');
      if (typeof ytPlayer.setVolume === 'function') ytPlayer.setVolume(state.musicVolume);
    }
  }

  // ── Notification and Toast Alert System ────────────────

  // Show a beautiful in-app toast notification card
  function showToast(title, desc, type = 'focus', icon = '🔔') {
    if (!dom.toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast-alert toast-alert--${type}`;
    toast.innerHTML = `
      <span class="toast-alert__icon">${icon}</span>
      <div class="toast-alert__content">
        <div class="toast-alert__title">${title}</div>
        <div class="toast-alert__desc">${desc}</div>
      </div>
      <div class="toast-alert__progress"></div>
    `;

    dom.toastContainer.appendChild(toast);

    // Fade/Slide In
    setTimeout(() => {
      toast.classList.add('show');
    }, 10);

    // Fade Out & Remove
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        toast.remove();
      }, 400);
    }, 4600);
  }

  // Send desktop/push notifications if permission is granted
  function sendDesktopNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body: body,
          icon: 'favicon.svg'
        });
      } catch (e) {
        console.error('Falha ao disparar notificação desktop:', e);
      }
    }
  }

  // Universal dispatch helper (Sends BOTH toast and desktop notification)
  function sendSystemAlert(title, desc, type = 'focus', icon = '🔔') {
    showToast(title, desc, type, icon);
    sendDesktopNotification(title, desc);
  }

  // Request browser desktop notification permissions
  function requestNotificationPermission() {
    if (!('Notification' in window)) {
      showToast('Navegador Incompatível', 'Este navegador não suporta notificações de área de trabalho.', 'alert', '🚫');
      return;
    }

    Notification.requestPermission().then((permission) => {
      updateNotificationBadge(permission);
      if (permission === 'granted') {
        sendSystemAlert('Notificações Ativas!', 'Você receberá alertas no início e fim de cada fase.', 'focus', '🔔');
      } else if (permission === 'denied') {
        showToast('Permissão Negada', 'Notificações bloqueadas nas configurações do navegador.', 'alert', '🚫');
      }
    });
  }

  // Update header permission pill button visual status
  function updateNotificationBadge(permission) {
    if (!dom.btnRequestNotification) return;

    const status = permission || ('Notification' in window ? Notification.permission : 'unsupported');

    if (status === 'granted') {
      dom.btnRequestNotification.textContent = '🔕 Alertas Ativos no Desktop';
      dom.btnRequestNotification.classList.add('active');
    } else if (status === 'denied') {
      dom.btnRequestNotification.textContent = '🚫 Alertas Bloqueados';
      dom.btnRequestNotification.classList.remove('active');
      dom.btnRequestNotification.style.borderColor = 'rgba(244, 63, 94, 0.3)';
      dom.btnRequestNotification.style.color = 'var(--accent-rose)';
    } else {
      dom.btnRequestNotification.textContent = '🔔 Ativar Alertas de Foco';
      dom.btnRequestNotification.classList.remove('active');
    }
  }

  // Trigger a golden motivational quote toast
  function showMotivationalQuote() {
    const randomIndex = Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length);
    const quote = MOTIVATIONAL_QUOTES[randomIndex];
    showToast('Frase de Motivação', quote, 'quote', '💡');
  }

  // Focus distraction alarm (alertas de foco)
  function triggerFocusReminder() {
    sendSystemAlert(
      'Alerta de Foco! 🧠',
      'Como está o seu ritmo de trabalho? Mantenha o foco absoluto na sua subtarefa ativa.',
      'alert',
      '📢'
    );
  }

  // ── Cozy Canvas Animations ────────────────────────────
  let activeAnimationId = null;
  let canvasCleanupFn = null;

  function stopAllAnimations() {
    if (activeAnimationId) {
      cancelAnimationFrame(activeAnimationId);
      activeAnimationId = null;
    }
    if (canvasCleanupFn) {
      canvasCleanupFn();
      canvasCleanupFn = null;
    }
  }

  function startRainAnimation() {
    stopAllAnimations();
    const canvas = document.getElementById('rain-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const drops = [];
    const dropCount = 90;
    for (let i = 0; i < dropCount; i++) {
      drops.push({
        x: Math.random() * width,
        y: Math.random() * height,
        length: Math.random() * 22 + 10,
        speed: Math.random() * 9 + 4,
      });
    }

    const windowDrops = [];
    const windowDropCount = 45;
    for (let i = 0; i < windowDropCount; i++) {
      windowDrops.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2.5 + 1,
        speed: Math.random() * 0.4 + 0.1,
      });
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(174, 194, 224, 0.16)';
      ctx.lineWidth = 1;
      drops.forEach((d) => {
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 0.8, d.y + d.length);
        ctx.stroke();

        d.y += d.speed;
        d.x -= 0.1;
        if (d.y > height) {
          d.y = -d.length;
          d.x = Math.random() * width;
        }
      });

      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      windowDrops.forEach((wd) => {
        ctx.beginPath();
        ctx.arc(wd.x, wd.y, wd.r, 0, Math.PI * 2);
        ctx.fill();

        wd.y += wd.speed;
        if (Math.random() < 0.04) {
          wd.x += (Math.random() - 0.5) * 0.4;
        }
        if (wd.y > height) {
          wd.y = -10;
          wd.x = Math.random() * width;
        }
      });

      activeAnimationId = requestAnimationFrame(draw);
    }

    draw();

    canvasCleanupFn = () => {
      window.removeEventListener('resize', handleResize);
    };
  }

  function startFireplaceAnimation() {
    stopAllAnimations();
    const canvas = document.getElementById('fireplace-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const embers = [];
    const emberCount = 60;
    for (let i = 0; i < emberCount; i++) {
      embers.push({
        x: Math.random() * width,
        y: height + Math.random() * 100,
        r: Math.random() * 3.5 + 1.2,
        speedY: Math.random() * 1.6 + 0.6,
        speedX: (Math.random() - 0.5) * 0.9,
        life: Math.random() * 0.65 + 0.35,
        decay: Math.random() * 0.004 + 0.0015,
        color: Math.random() < 0.65 ? '#f59e0b' : '#f43f5e'
      });
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);

      embers.forEach((e) => {
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * e.life, 0, Math.PI * 2);
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 6;
        ctx.globalAlpha = e.life * 0.75;
        ctx.fill();

        e.y -= e.speedY;
        e.x += e.speedX + Math.sin(e.y * 0.008) * 0.25;
        e.life -= e.decay;

        if (e.life <= 0 || e.y < -10) {
          e.y = height + 10;
          e.x = Math.random() * width;
          e.life = Math.random() * 0.65 + 0.35;
        }
      });

      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;

      activeAnimationId = requestAnimationFrame(draw);
    }

    draw();

    canvasCleanupFn = () => {
      window.removeEventListener('resize', handleResize);
    };
  }

  function startCafeAnimation() {
    stopAllAnimations();
    const canvas = document.getElementById('cafe-steam-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const particles = [];
    const particleCount = 30;
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 14 + 5,
        speedY: Math.random() * 0.35 + 0.15,
        speedX: (Math.random() - 0.5) * 0.25,
        alpha: Math.random() * 0.12 + 0.03,
      });
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(240, 205, 175, 0.3)';
        ctx.globalAlpha = p.alpha;
        ctx.fill();

        p.y -= p.speedY;
        p.x += p.speedX;
        p.alpha += Math.sin(Date.now() * 0.0008 + p.r) * 0.0008;
        p.alpha = Math.max(0.01, Math.min(0.18, p.alpha));

        if (p.y < -p.r) {
          p.y = height + p.r;
          p.x = Math.random() * width;
        }
      });

      ctx.globalAlpha = 1;
      activeAnimationId = requestAnimationFrame(draw);
    }

    draw();

    canvasCleanupFn = () => {
      window.removeEventListener('resize', handleResize);
    };
  }

  function setWallpaper(wpName) {
    if (canvasCleanupFn) {
      canvasCleanupFn();
      canvasCleanupFn = null;
    }
    stopAllAnimations();

    document.querySelectorAll('.wallpaper-layer').forEach(layer => {
      layer.classList.remove('active');
    });

    const activeLayer = document.getElementById(`wp-layer-${wpName}`);
    if (activeLayer) {
      activeLayer.classList.add('active');
    }

    state.activeWallpaper = wpName;

    // Trigger animations
    if (wpName === 'rain') {
      startRainAnimation();
    } else if (wpName === 'fireplace') {
      startFireplaceAnimation();
    } else if (wpName === 'cafe') {
      startCafeAnimation();
    }

    // Sync elements
    if (dom.quickWpSelect) {
      dom.quickWpSelect.value = wpName;
    }

    document.querySelectorAll('.wallpaper-btn').forEach(btn => {
      if (btn.dataset.wp === wpName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  // ── Timer Engine ──────────────────────────────────────
  function startTimer() {
    if (state.isRunning) return;

    state.isRunning = true;
    if (!state.sessionStartTime) {
      state.sessionStartTime = Date.now();
      // First session play: Notify focus start
      const currentTask = state.subtasks[0] || state.taskName;
      sendSystemAlert('Sessão Iniciada! 🚀', `Foco no Ciclo 1: "${currentTask}"`, 'focus', '🚀');
      setTimeout(showMotivationalQuote, 3000);
    } else {
      // Simple resume
      showToast('Timer Retomado', 'A contagem de tempo foi reiniciada.', 'focus', '▶');
    }

    updateControlButtons();
    updateTimerUI();
    playMedia();

    state.intervalId = setInterval(() => {
      state.timeRemaining--;

      // Track elapsed seconds in focus for distraction alerts
      if (state.currentPhase === Phase.FOCUS) {
        state.focusSecondsElapsed++;
        // Trigger focus prompt reminder every 8 minutes (480 seconds)
        if (state.focusSecondsElapsed >= 480) {
          state.focusSecondsElapsed = 0;
          triggerFocusReminder();
        }
      }

      if (state.timeRemaining <= 0) {
        onPhaseComplete();
      } else {
        updateTimerUI();
      }
    }, 1000);
  }

  function pauseTimer() {
    if (!state.isRunning) return;

    state.isRunning = false;
    clearInterval(state.intervalId);
    state.intervalId = null;

    dom.timerScreen.dataset.state = 'idle';
    updateControlButtons();
    pauseMedia();
    showToast('Timer Pausado', 'A contagem de tempo está em espera.', 'alert', '⏸');
  }

  function resetSession() {
    pauseTimer();

    state.currentCycle = 1;
    state.currentPhase = Phase.FOCUS;
    state.timeRemaining = getPhaseDuration(Phase.FOCUS);
    state.sessionStartTime = null;
    state.focusSecondsElapsed = 0;

    updateTimerUI();
    updateControlButtons();

    // Reload media
    let videoId = null;
    if (state.selectedPresetMusic !== 'silent') {
      videoId = MUSIC_PRESETS[state.selectedPresetMusic];
    }
    if (state.selectedPresetMusic === 'custom' && state.customYoutubeId) {
      videoId = state.customYoutubeId;
    }
    setupMediaController(videoId);
    showToast('Timer Reiniciado', 'Sessão redefinida para o primeiro ciclo.', 'alert', '↺');
  }

  function onPhaseComplete() {
    pauseTimer();
    playBeep(880, 180, 3);
    state.focusSecondsElapsed = 0; // reset counter

    if (state.currentPhase === Phase.FOCUS) {
      if (state.currentCycle >= TOTAL_CYCLES) {
        // Move to long break
        state.currentPhase = Phase.LONG_BREAK;
        state.timeRemaining = getPhaseDuration(Phase.LONG_BREAK);
        sendSystemAlert('Pausa Longa Iniciada! 🌿', `Muito bem! Relaxe por ${state.durationLongBreak / 60} minutos.`, 'break', '🌿');
      } else {
        // Move to short break
        state.currentPhase = Phase.BREAK;
        state.timeRemaining = getPhaseDuration(Phase.BREAK);
        sendSystemAlert('Hora da Pausa! ☕', `Bom trabalho. Faça uma pausa de ${state.durationShortBreak / 60} minutos.`, 'break', '☕');
      }
      setTimeout(showMotivationalQuote, 2500);
    } else if (state.currentPhase === Phase.BREAK) {
      state.currentCycle++;
      state.currentPhase = Phase.FOCUS;
      state.timeRemaining = getPhaseDuration(Phase.FOCUS);
      const nextTask = state.subtasks[state.currentCycle - 1] || state.taskName;
      sendSystemAlert(`Ciclo ${state.currentCycle} Iniciado! 🎯`, `Hora de focar em: "${nextTask}"`, 'focus', '🎯');
      setTimeout(showMotivationalQuote, 2500);
    } else if (state.currentPhase === Phase.LONG_BREAK) {
      onSessionComplete();
      return;
    }

    updateTimerUI();
    updateControlButtons();

    setTimeout(() => {
      startTimer();
    }, 1500);
  }

  function onSessionComplete() {
    playCompletionSound();
    pauseMedia();
    state.focusSecondsElapsed = 0;

    const totalElapsed = Date.now() - state.sessionStartTime;
    const totalMinutes = Math.round(totalElapsed / 60000);
    dom.statTotalTime.textContent = formatDuration(totalMinutes * 60);

    sendSystemAlert('Sessão Concluída! 🏆', 'Parabéns, você finalizou com sucesso todos os ciclos de foco.', 'focus', '🏆');

    showScreen('completion');
    triggerConfetti();
  }

  // ── Confetti ──────────────────────────────────────────
  function triggerConfetti() {
    const canvas = dom.confettiCanvas;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#7c3aed', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#a78bfa', '#67e8f9'];
    const particles = [];
    const particleCount = 120;

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        w: Math.random() * 10 + 4,
        h: Math.random() * 6 + 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 3,
        vy: Math.random() * 4 + 2,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 8,
        opacity: 1,
      });
    }

    let frame = 0;
    const maxFrames = 180;

    function animateConfetti() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      frame++;

      const fadeStart = maxFrames * 0.6;
      const globalOpacity = frame > fadeStart ? 1 - (frame - fadeStart) / (maxFrames - fadeStart) : 1;

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.rotation += p.rotationSpeed;

        ctx.save();
        ctx.globalAlpha = globalOpacity * p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (frame < maxFrames) {
        requestAnimationFrame(animateConfetti);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    animateConfetti();
  }

  // ── Event Handlers ────────────────────────────────────
  function onStartSession() {
    const taskName = dom.taskInput.value.trim();
    if (!taskName) {
      dom.taskInput.focus();
      dom.taskInput.style.borderColor = 'var(--accent-rose)';
      dom.taskInput.style.boxShadow = '0 0 0 3px rgba(244, 63, 94, 0.15)';
      setTimeout(() => {
        dom.taskInput.style.borderColor = '';
        dom.taskInput.style.boxShadow = '';
      }, 2000);
      return;
    }

    state.taskName = taskName;

    // Save previous values to check for adjustments
    const oldDurationFocus = state.durationFocus;
    const oldDurationShortBreak = state.durationShortBreak;
    const oldDurationLongBreak = state.durationLongBreak;

    const focusVal = parseInt(dom.durationFocus.value, 10);
    const shortVal = parseInt(dom.durationShort.value, 10);
    const longVal = parseInt(dom.durationLong.value, 10);

    state.durationFocus = (focusVal && focusVal > 0) ? focusVal * 60 : 25 * 60;
    state.durationShortBreak = (shortVal && shortVal > 0) ? shortVal * 60 : 5 * 60;
    state.durationLongBreak = (longVal && longVal > 0) ? longVal * 60 : 15 * 60;

    const subtasks = dom.subtaskInputs.map((input) => input.value.trim());
    const hasAnySubtask = subtasks.some((s) => s.length > 0);
    if (!hasAnySubtask) {
      state.subtasks = [
        `Planejamento e estrutura de "${taskName}"`,
        `Desenvolvimento principal de "${taskName}"`,
        `Refinamento e testes de "${taskName}"`,
        `Revisão final e entrega de "${taskName}"`,
      ];
    } else {
      state.subtasks = subtasks.map((s, i) =>
        s || `Etapa ${i + 1} de "${taskName}"`
      );
    }

    const customYtUrl = dom.customYtInput.value.trim();
    if (customYtUrl) {
      state.selectedPresetMusic = 'custom';
      state.customYoutubeId = getYouTubeId(customYtUrl);
    }

    state.useYoutubeAsWallpaper = dom.chkYtWallpaper.checked;

    const isNewSession = (state.sessionStartTime === null);

    if (isNewSession) {
      state.currentCycle = 1;
      state.currentPhase = Phase.FOCUS;
      state.timeRemaining = getPhaseDuration(Phase.FOCUS);
      state.focusSecondsElapsed = 0;
    } else {
      // Adjust remaining time proportionally if the duration of the current phase was changed
      if (state.currentPhase === Phase.FOCUS && state.durationFocus !== oldDurationFocus) {
        const diff = state.durationFocus - oldDurationFocus;
        state.timeRemaining = Math.max(0, state.timeRemaining + diff);
      } else if (state.currentPhase === Phase.BREAK && state.durationShortBreak !== oldDurationShortBreak) {
        const diff = state.durationShortBreak - oldDurationShortBreak;
        state.timeRemaining = Math.max(0, state.timeRemaining + diff);
      } else if (state.currentPhase === Phase.LONG_BREAK && state.durationLongBreak !== oldDurationLongBreak) {
        const diff = state.durationLongBreak - oldDurationLongBreak;
        state.timeRemaining = Math.max(0, state.timeRemaining + diff);
      }
    }

    initRing();
    showScreen('timer');
    updateTimerUI();
    updateControlButtons();

    let videoId = null;
    if (state.selectedPresetMusic !== 'silent') {
      videoId = MUSIC_PRESETS[state.selectedPresetMusic];
    }
    if (state.selectedPresetMusic === 'custom' && state.customYoutubeId) {
      videoId = state.customYoutubeId;
    }

    if (videoId) {
      setupMediaController(videoId);
      if (state.useYoutubeAsWallpaper) {
        setWallpaper('youtube');
      }
    } else {
      setupMediaController(null);
    }
  }

  function onNewSession() {
    state.taskName = '';
    state.subtasks = [];
    state.currentCycle = 1;
    state.currentPhase = Phase.FOCUS;
    state.timeRemaining = 25 * 60;
    state.isRunning = false;
    state.sessionStartTime = null;
    state.focusSecondsElapsed = 0;

    dom.taskInput.value = '';
    dom.subtaskInputs.forEach((input) => (input.value = ''));
    dom.customYtInput.value = '';
    dom.chkYtWallpaper.checked = false;

    document.querySelectorAll('.preset-music-btn').forEach(btn => {
      if (btn.dataset.preset === 'silent') {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
    state.selectedPresetMusic = 'silent';
    setupMediaController(null);

    setWallpaper('nebula');

    showScreen('setup');
    dom.taskInput.focus();

    document.title = 'Foco & Performance — Pomodoro Timer';
  }

  // ── Keyboard Shortcut ─────────────────────────────────
  function onKeyDown(e) {
    if (e.code === 'Space' && dom.timerScreen.classList.contains('active')) {
      e.preventDefault();
      if (state.isRunning) {
        pauseTimer();
      } else {
        startTimer();
      }
    }
  }

  // ── Initialize ────────────────────────────────────────
  function init() {
    // Event listeners
    dom.btnStartSession.addEventListener('click', onStartSession);
    dom.btnPlay.addEventListener('click', startTimer);
    dom.btnPause.addEventListener('click', pauseTimer);
    dom.btnReset.addEventListener('click', resetSession);
    dom.btnNewSession.addEventListener('click', onNewSession);
    dom.btnBackSetup.addEventListener('click', () => {
      pauseTimer();
      showScreen('setup');
      showToast('Painel de Ajustes', 'O timer foi pausado para modificações.', 'alert', '⚙️');
    });
    document.addEventListener('keydown', onKeyDown);

    dom.taskInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') onStartSession();
    });

    dom.subtaskInputs[3].addEventListener('keydown', (e) => {
      if (e.key === 'Enter') onStartSession();
    });

    // Wallpaper Button Clicks
    document.querySelectorAll('.wallpaper-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wp = btn.dataset.wp;
        setWallpaper(wp);
      });
    });

    // Preset Music Button Clicks
    document.querySelectorAll('.preset-music-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.preset-music-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.selectedPresetMusic = btn.dataset.preset;
        if (state.selectedPresetMusic !== 'custom') {
          dom.customYtInput.value = '';
          state.customYoutubeId = '';
        }
      });
    });

    // Custom YouTube Focus behaviors
    dom.customYtInput.addEventListener('input', () => {
      if (dom.customYtInput.value.trim().length > 0) {
        document.querySelectorAll('.preset-music-btn').forEach(b => b.classList.remove('active'));
        state.selectedPresetMusic = 'custom';
      } else {
        const silentBtn = document.querySelector('.preset-music-btn[data-preset="silent"]');
        if (silentBtn) silentBtn.click();
      }
    });

    // Floating Media Controls
    dom.mediaBtnPlay.addEventListener('click', toggleMediaPlay);
    dom.mediaVolIcon.addEventListener('click', toggleMediaMute);
    dom.mediaVolSlider.addEventListener('input', (e) => {
      setMediaVolume(parseInt(e.target.value, 10));
    });

    // Floating select change
    dom.quickWpSelect.addEventListener('change', (e) => {
      setWallpaper(e.target.value);
    });

    // Notifications Button Request
    dom.btnRequestNotification.addEventListener('click', requestNotificationPermission);

    // Initialize Ring & Wallpaper
    initRing();
    setWallpaper('nebula');

    // Sync current Notification badge state
    if ('Notification' in window) {
      updateNotificationBadge(Notification.permission);
    } else {
      updateNotificationBadge('unsupported');
    }

    // Handle window resize
    window.addEventListener('resize', () => {
      dom.confettiCanvas.width = window.innerWidth;
      dom.confettiCanvas.height = window.innerHeight;
    });
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
