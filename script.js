(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scenes = Object.fromEntries([...document.querySelectorAll(".scene")].map((scene) => [scene.id, scene]));
  const yesButton = document.querySelector("#yes-button");
  const noButton = document.querySelector("#no-button");
  const noStage = document.querySelector("#no-stage");
  const musicToggle = document.querySelector("#music-toggle");
  const musicHint = document.querySelector("#music-hint");
  const backgroundMusic = document.querySelector("#background-music");
  const backButton = document.querySelector("#back-button");
  const memoryScroll = document.querySelector("#memory-scroll");
  const fireworksCanvas = document.querySelector("#fireworks-canvas");
  const snowCanvas = document.querySelector("#snow-canvas");
  const lightbox = document.querySelector("#lightbox");
  const lightboxImage = document.querySelector("#lightbox-image");
  const lightboxTitle = document.querySelector("#lightbox-title");
  const lightboxCaption = document.querySelector("#lightbox-caption");
  const lightboxClose = document.querySelector("#lightbox-close");
  const wishButton = document.querySelector("#wish-button");
  const wishNote = document.querySelector("#wish-note");

  let currentScene = "intro";
  let noAttempts = 0;
  let musicOn = false;
  let userPausedMusic = false;
  let journeyToken = 0;
  let fireworkRaf = 0;
  let snowRaf = 0;
  let lastFocusedPolaroid = null;
  let wishIndex = 0;
  let audioCtx = null;
  let noiseBuffer = null;
  let fireworkTimers = [];

  const noMessages = ["No", "Are you sure?", "Really?", "Think again 😭", "Nice try ♥"];
  const wishMessages = [
    "Sent straight to the stars for you ✦",
    "Here’s to every wish coming true ♥",
    "Another wish sealed for our new year ✨"
  ];
  const backMap = {
    "new-year": "intro",
    letter: "new-year",
    memories: "letter"
  };

  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  function getAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function getNoiseBuffer(ctx) {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
      return noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function canPlaySfx() {
    return !userPausedMusic;
  }

  function playChime(notes = [523.25, 659.25, 783.99], stepMs = 75, gainPeak = 0.065) {
    if (!canPlaySfx()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const start = now + (idx * stepMs) / 1000;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  function playNoPop() {
    if (!canPlaySfx()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(460, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function playSoftTap() {
    if (!canPlaySfx()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function playRocketLaunch() {
    if (!canPlaySfx()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const buffer = getNoiseBuffer(ctx);

    // Subtle ignition fizz followed by rising airy whoosh
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(2.4, now);
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.8);
    filter.frequency.exponentialRampToValueAtTime(1250, now + 3.25);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.35);
    gain.gain.linearRampToValueAtTime(0.075, now + 1.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.35);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + 3.4);
  }

  function playFireworkBurst(intensity = 1) {
    if (!canPlaySfx()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const buffer = getNoiseBuffer(ctx);

    // Warm distant thump
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = "sine";
    thumpOsc.frequency.setValueAtTime(135, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(38, now + 0.32);

    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.14 * intensity, now + 0.015);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.42);

    // Soft air burst
    const burstSrc = ctx.createBufferSource();
    burstSrc.buffer = buffer;
    const burstFilter = ctx.createBiquadFilter();
    burstFilter.type = "lowpass";
    burstFilter.frequency.setValueAtTime(1600, now);
    burstFilter.frequency.exponentialRampToValueAtTime(320, now + 0.65);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.0001, now);
    burstGain.gain.exponentialRampToValueAtTime(0.11 * intensity, now + 0.02);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    burstSrc.connect(burstFilter);
    burstFilter.connect(burstGain);
    burstGain.connect(ctx.destination);
    burstSrc.start(now);
    burstSrc.stop(now + 0.75);

    // Delicate sparkle crackle tail
    const crackleCount = Math.round(7 * intensity);
    for (let i = 0; i < crackleCount; i += 1) {
      const t = now + 0.08 + Math.random() * 0.65;
      const crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = buffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2800 + Math.random() * 2200, t);

      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.0001, t);
      cGain.gain.exponentialRampToValueAtTime(0.028 * intensity, t + 0.006);
      cGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

      crackleSrc.connect(hp);
      hp.connect(cGain);
      cGain.connect(ctx.destination);
      crackleSrc.start(t, Math.random() * 0.5, 0.07);
    }
  }

  function syncMusicUI(isPlaying) {
    musicOn = isPlaying;
    musicToggle.classList.toggle("is-on", isPlaying);
    musicToggle.setAttribute("aria-pressed", String(isPlaying));
    musicToggle.setAttribute("aria-label", isPlaying ? "Pause Snowman by Sia" : "Play Snowman by Sia");
    musicToggle.querySelector(".music-label").textContent = isPlaying ? "Snowman" : "Music";
    if (musicHint) {
      musicHint.classList.toggle("is-hidden", isPlaying || userPausedMusic);
    }
  }

  function tryPlayMusic() {
    if (userPausedMusic || !backgroundMusic.paused) {
      if (!backgroundMusic.paused) syncMusicUI(true);
      return;
    }
    try {
      const playPromise = backgroundMusic.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            syncMusicUI(true);
            removeUnlockListeners();
          })
          .catch(() => {
            syncMusicUI(false);
          });
      }
    } catch {
      syncMusicUI(false);
    }
  }

  function handleFirstGesture(event) {
    getAudioContext();
    if (userPausedMusic || !backgroundMusic.paused) {
      removeUnlockListeners();
      return;
    }
    if (event.target instanceof Element && event.target.closest("#music-toggle")) {
      return;
    }
    tryPlayMusic();
  }

  const unlockEvents = ["touchend", "pointerdown", "click", "keydown"];

  function addUnlockListeners() {
    unlockEvents.forEach((evt) => {
      document.addEventListener(evt, handleFirstGesture, { capture: true, passive: true });
    });
  }

  function removeUnlockListeners() {
    unlockEvents.forEach((evt) => {
      document.removeEventListener(evt, handleFirstGesture, { capture: true });
    });
  }

  function toggleMusic() {
    if (backgroundMusic.paused) {
      userPausedMusic = false;
      try {
        const playPromise = backgroundMusic.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise
            .then(() => {
              syncMusicUI(true);
              removeUnlockListeners();
            })
            .catch(() => syncMusicUI(false));
        }
      } catch {
        syncMusicUI(false);
      }
    } else {
      userPausedMusic = true;
      backgroundMusic.pause();
      syncMusicUI(false);
    }
  }

  function resetIntroState() {
    yesButton.disabled = false;
    noAttempts = 0;
    noButton.textContent = noMessages[0];
    noButton.style.left = "50%";
    noButton.style.top = "0px";
    noButton.style.transform = "translateX(-50%)";
    noButton.style.setProperty("--x", "-50%");
    noButton.classList.remove("is-moving");
  }

  function setScene(nextScene) {
    if (nextScene === currentScene) return;
    if (currentScene === "fireworks") stopFireworksCanvas();
    if (currentScene === "new-year") stopSnowCanvas();

    scenes[currentScene].classList.remove("is-active", "is-running");
    currentScene = nextScene;
    document.body.dataset.scene = nextScene;
    const next = scenes[nextScene];
    next.classList.add("is-active");

    if (nextScene === "intro") {
      journeyToken += 1;
      resetIntroState();
    }
    if (nextScene === "new-year" && !reducedMotion) {
      startSnowCanvas();
    }
    if (nextScene === "letter" || nextScene === "memories") {
      const scrollContainer = next.querySelector(".letter-scroll, .memory-scroll");
      if (scrollContainer) scrollContainer.scrollTop = 0;
    }
  }

  function moveNoButton() {
    playNoPop();
    const stageRect = noStage.getBoundingClientRect();
    const buttonRect = noButton.getBoundingClientRect();
    const maxX = Math.max(0, stageRect.width - buttonRect.width - 6);
    const maxY = Math.max(0, stageRect.height - buttonRect.height - 2);
    const x = Math.round(Math.random() * maxX);
    const y = Math.round(Math.random() * maxY);
    noButton.style.left = `${x}px`;
    noButton.style.top = `${y}px`;
    noButton.style.transform = "none";
    noButton.style.setProperty("--x", "0px");
    noButton.textContent = noMessages[Math.min(++noAttempts, noMessages.length - 1)];
    noButton.classList.remove("is-moving");
    void noButton.offsetWidth;
    noButton.classList.add("is-moving");
  }

  function createRisingHearts(originEl = yesButton, total = 8) {
    const rect = originEl.getBoundingClientRect();
    for (let index = 0; index < total; index += 1) {
      const heart = document.createElement("span");
      heart.className = "rising-heart";
      heart.textContent = index % 3 === 0 ? "✦" : "♥";
      const spreadX = Math.max(24, rect.width - 28);
      heart.style.left = `${rect.left + 14 + Math.random() * spreadX}px`;
      heart.style.top = `${rect.top + 6 + Math.random() * 14}px`;
      heart.style.setProperty("--drift", `${Math.round(-48 + Math.random() * 96)}px`);
      heart.style.animationDelay = `${index * 40}ms`;
      document.body.append(heart);
      window.setTimeout(() => heart.remove(), 1450);
    }
  }

  function makeFirework() {
    const firework = document.querySelector("#main-firework");
    firework.replaceChildren();
    const colors = ["#f6c6be", "#f8dda4", "#fff3df", "#d5c2e8", "#d68ba2"];
    const count = reducedMotion ? 14 : 42;
    for (let index = 0; index < count; index += 1) {
      const spark = document.createElement("i");
      const angle = (index / count) * 360 + (Math.random() * 9 - 4.5);
      spark.style.setProperty("--angle", `${angle}deg`);
      spark.style.setProperty("--distance", `${85 + Math.random() * 80}px`);
      spark.style.setProperty("--spark", colors[index % colors.length]);
      spark.style.setProperty("--delay", `${Math.random() * 130}ms`);
      firework.append(spark);
    }
    firework.classList.remove("is-burst");
    void firework.offsetWidth;
    firework.classList.add("is-burst");
  }

  function resizeCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height };
  }

  let fireworkParticles = [];
  let rocketExhaustActive = false;
  let triggerCanvasShells = null;

  function startFireworksCanvas(emitExhaustOnly = false) {
    if (reducedMotion || !fireworksCanvas) return;
    if (!emitExhaustOnly && fireworkRaf && triggerCanvasShells) {
      rocketExhaustActive = false;
      triggerCanvasShells();
      return;
    }

    stopFireworksCanvas();
    const { ctx, width, height } = resizeCanvas(fireworksCanvas);
    const palette = ["#f6c6be", "#f8dda4", "#fff3df", "#d5c2e8", "#e598b2", "#ffd6a5"];
    const emberColors = ["#fff4d6", "#ffd28a", "#f5a264", "#f7c1b8"];
    const rocketFlame = document.querySelector(".rocket-flame");
    fireworkParticles = [];
    rocketExhaustActive = emitExhaustOnly;

    function spawnShell(rx, ry, count = 46) {
      const cx = rx * width;
      const cy = ry * height;
      const baseColor = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speed = 1.6 + Math.random() * 3.4;
        fireworkParticles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.011 + Math.random() * 0.01,
          gravity: 0.036,
          drag: 0.982,
          radius: 1.5 + Math.random() * 1.8,
          color: i % 3 === 0 ? "#fff7e8" : baseColor
        });
      }
    }

    function spawnExhaust() {
      if (!rocketExhaustActive || !rocketFlame) return;
      const canvasRect = fireworksCanvas.getBoundingClientRect();
      const flameRect = rocketFlame.getBoundingClientRect();
      if (!flameRect.width && !flameRect.height) return;
      const ex = flameRect.left - canvasRect.left + flameRect.width * 0.5;
      const ey = flameRect.top - canvasRect.top + flameRect.height * 0.35;

      for (let i = 0; i < 3; i += 1) {
        fireworkParticles.push({
          x: ex + (Math.random() - 0.5) * 4,
          y: ey + (Math.random() - 0.5) * 3,
          vx: (Math.random() - 0.5) * 0.9,
          vy: 1.2 + Math.random() * 2.1,
          life: 1,
          decay: 0.026 + Math.random() * 0.02,
          gravity: 0.045,
          drag: 0.96,
          radius: 0.9 + Math.random() * 1.4,
          color: emberColors[Math.floor(Math.random() * emberColors.length)]
        });
      }

      if (Math.random() < 0.45) {
        fireworkParticles.push({
          x: ex + (Math.random() - 0.5) * 5,
          y: ey + 4,
          vx: (Math.random() - 0.5) * 0.45,
          vy: 0.35 + Math.random() * 0.55,
          life: 0.45,
          decay: 0.012 + Math.random() * 0.008,
          gravity: -0.006,
          drag: 0.985,
          radius: 2.8 + Math.random() * 3.2,
          color: "rgba(235, 212, 224, 0.28)"
        });
      }
    }

    triggerCanvasShells = () => {
      fireworkTimers.forEach((id) => window.clearTimeout(id));
      fireworkTimers = [];
      spawnShell(0.51, 0.16, 56);
      playFireworkBurst(1);
      fireworkTimers.push(
        window.setTimeout(() => {
          if (currentScene === "fireworks") {
            spawnShell(0.28, 0.29, 36);
            playFireworkBurst(0.65);
          }
        }, 340),
        window.setTimeout(() => {
          if (currentScene === "fireworks") {
            spawnShell(0.72, 0.25, 38);
            playFireworkBurst(0.7);
          }
        }, 640),
        window.setTimeout(() => {
          if (currentScene === "fireworks") {
            spawnShell(0.54, 0.17, 42);
            playFireworkBurst(0.75);
          }
        }, 950)
      );
    };

    if (!emitExhaustOnly) {
      triggerCanvasShells();
    }

    function tick() {
      ctx.clearRect(0, 0, width, height);
      if (rocketExhaustActive) spawnExhaust();

      for (let i = fireworkParticles.length - 1; i >= 0; i -= 1) {
        const p = fireworkParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.life -= p.decay;
        if (p.life <= 0) {
          fireworkParticles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (currentScene === "fireworks" && (fireworkParticles.length > 0 || rocketExhaustActive)) {
        fireworkRaf = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        fireworkRaf = 0;
      }
    }

    fireworkRaf = window.requestAnimationFrame(tick);
  }

  function stopFireworksCanvas() {
    fireworkTimers.forEach((id) => window.clearTimeout(id));
    fireworkTimers = [];
    rocketExhaustActive = false;
    triggerCanvasShells = null;
    fireworkParticles = [];
    if (fireworkRaf) {
      window.cancelAnimationFrame(fireworkRaf);
      fireworkRaf = 0;
    }
    if (fireworksCanvas) {
      const ctx = fireworksCanvas.getContext("2d");
      ctx.clearRect(0, 0, fireworksCanvas.width, fireworksCanvas.height);
    }
  }

  function startSnowCanvas() {
    if (reducedMotion || !snowCanvas) return;
    stopSnowCanvas();
    let { ctx, width, height } = resizeCanvas(snowCanvas);
    const flakeCount = width < 600 ? 32 : 52;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.1,
      vy: 0.35 + Math.random() * 0.65,
      vx: -0.25 + Math.random() * 0.5,
      alpha: 0.22 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2
    }));

    function handleSnowResize() {
      if (currentScene !== "new-year") return;
      ({ ctx, width, height } = resizeCanvas(snowCanvas));
    }

    window.addEventListener("resize", handleSnowResize);
    snowCanvas._onResize = handleSnowResize;

    function tick() {
      if (currentScene !== "new-year") return;
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.phase += 0.015;
        flake.y += flake.vy;
        flake.x += flake.vx + Math.sin(flake.phase) * 0.2;
        if (flake.y > height + 6) {
          flake.y = -6;
          flake.x = Math.random() * width;
        }
        if (flake.x > width + 6) flake.x = -6;
        if (flake.x < -6) flake.x = width + 6;
        ctx.globalAlpha = flake.alpha;
        ctx.fillStyle = "#fff7ef";
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      snowRaf = window.requestAnimationFrame(tick);
    }

    snowRaf = window.requestAnimationFrame(tick);
  }

  function stopSnowCanvas() {
    if (snowRaf) {
      window.cancelAnimationFrame(snowRaf);
      snowRaf = 0;
    }
    if (snowCanvas) {
      if (snowCanvas._onResize) {
        window.removeEventListener("resize", snowCanvas._onResize);
        snowCanvas._onResize = null;
      }
      const ctx = snowCanvas.getContext("2d");
      ctx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
    }
  }

  async function startNewYearJourney() {
    if (currentScene !== "intro") return;
    const token = ++journeyToken;
    yesButton.disabled = true;
    createRisingHearts(yesButton, 8);
    await wait(reducedMotion ? 80 : 480);
    if (token !== journeyToken) return;

    setScene("fireworks");
    scenes.fireworks.classList.add("is-running");
    if (reducedMotion) {
      makeFirework();
      playFireworkBurst(0.75);
      await wait(250);
      if (token === journeyToken) setScene("new-year");
      return;
    }

    playRocketLaunch();
    startFireworksCanvas(true);
    await wait(3450);
    if (token !== journeyToken) return;
    makeFirework();
    startFireworksCanvas(false);

    await wait(1900);
    if (token === journeyToken) setScene("new-year");
  }

  function setupMemoryReveal() {
    const revealTargets = [...document.querySelectorAll(".memory-entry, #final-message")];
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      revealTargets.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { root: memoryScroll, threshold: 0.16 }
    );

    revealTargets.forEach((target) => observer.observe(target));
  }

  function openLightbox(polaroid) {
    const img = polaroid.querySelector("img");
    const entry = polaroid.closest(".memory-entry");
    const title = entry?.querySelector(".memory-caption")?.textContent || "";
    const caption = polaroid.querySelector("figcaption")?.textContent || "";
    if (!img || !polaroid.classList.contains("has-photo")) return;

    lastFocusedPolaroid = polaroid;
    playSoftTap();
    lightboxImage.src = img.src;
    lightboxImage.alt = img.alt;
    lightboxTitle.textContent = title;
    lightboxCaption.textContent = caption;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox.classList.contains("is-open")) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    if (lastFocusedPolaroid) {
      lastFocusedPolaroid.focus();
      lastFocusedPolaroid = null;
    }
  }

  function setupPhotosAndLightbox() {
    document.querySelectorAll(".photo-slot").forEach((slot) => {
      const img = slot.querySelector("img");
      if (img) {
        img.addEventListener("error", () => slot.classList.remove("has-photo"));
      }
      slot.addEventListener("click", () => openLightbox(slot));
      slot.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openLightbox(slot);
        }
      });
    });

    lightboxClose.addEventListener("click", closeLightbox);
    lightbox.querySelectorAll("[data-close-lightbox]").forEach((el) => {
      el.addEventListener("click", closeLightbox);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeLightbox();
    });
  }

  noButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    moveNoButton();
  });
  noButton.addEventListener("click", (event) => {
    event.preventDefault();
    moveNoButton();
  });
  noButton.addEventListener("mouseenter", () => {
    if (window.matchMedia("(hover: hover)").matches && noAttempts < 4) moveNoButton();
  });

  yesButton.addEventListener("click", () => {
    getAudioContext();
    playChime([523.25, 659.25, 783.99], 70, 0.06);
    tryPlayMusic();
    startNewYearJourney();
  });

  document.querySelector("#letter-button").addEventListener("click", () => {
    playSoftTap();
    setScene("letter");
  });
  document.querySelector("#memory-button").addEventListener("click", () => {
    playSoftTap();
    setScene("memories");
  });
  backButton.addEventListener("click", () => {
    const previousScene = backMap[currentScene];
    if (previousScene) {
      playSoftTap();
      setScene(previousScene);
    }
  });
  document.querySelector("#revisit-letter-button").addEventListener("click", () => {
    playSoftTap();
    setScene("letter");
  });
  document.querySelector("#replay-button").addEventListener("click", () => {
    playSoftTap();
    if (wishNote) wishNote.textContent = "";
    setScene("intro");
  });

  wishButton.addEventListener("click", () => {
    playChime([587.33, 739.99, 880, 1046.5], 65, 0.065);
    createRisingHearts(wishButton, 16);
    wishNote.textContent = wishMessages[wishIndex % wishMessages.length];
    wishIndex += 1;
  });

  musicToggle.addEventListener("click", toggleMusic);
  backgroundMusic.addEventListener("play", () => syncMusicUI(true));
  backgroundMusic.addEventListener("pause", () => syncMusicUI(false));
  backgroundMusic.addEventListener("canplay", () => {
    if (!userPausedMusic && backgroundMusic.paused) tryPlayMusic();
  });
  window.addEventListener("pageshow", () => {
    if (!userPausedMusic && backgroundMusic.paused) tryPlayMusic();
  });

  setupMemoryReveal();
  setupPhotosAndLightbox();
  addUnlockListeners();
  tryPlayMusic();
})();
