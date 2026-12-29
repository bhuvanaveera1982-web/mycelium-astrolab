(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const W = canvas.width;   // 960
  const H = canvas.height;  // 600
  const TILE = 60;          // 16 x 10 grid

  // UI elements
  const chamberTitleEl = document.getElementById("chamber-title");
  const objectiveTextEl = document.getElementById("objective-text");
  const progressFillEl = document.getElementById("progress-fill");
  const carryIndicatorEl = document.getElementById("carry-indicator");
  const levelDotsEl = document.getElementById("level-dots");
  const hintTextEl = document.getElementById("hint-text");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayVictory = document.getElementById("overlay-victory");
  const victoryStatsEl = document.getElementById("victory-stats");
  const toastEl = document.getElementById("chamber-toast");
  const toastLabelEl = document.getElementById("toast-label");
  const btnStart = document.getElementById("btn-start");
  const btnReplay = document.getElementById("btn-replay");
  const btnRestart = document.getElementById("btn-restart");
  const btnMute = document.getElementById("btn-mute");
  const menuMain = document.getElementById("menu-main");
  const menuInstructions = document.getElementById("menu-instructions");
  const menuSettings = document.getElementById("menu-settings");
  const menuExit = document.getElementById("menu-exit");
  const btnInstructions = document.getElementById("btn-instructions");
  const btnSettings = document.getElementById("btn-settings");
  const btnMenuSound = document.getElementById("btn-menu-sound");
  const btnExit = document.getElementById("btn-exit");
  const btnBackInst = document.getElementById("btn-back-inst");
  const btnBackSet = document.getElementById("btn-back-set");
  const btnBackExit = document.getElementById("btn-back-exit");
  const settingMusicVol = document.getElementById("setting-music-vol");
  const settingSfxVol = document.getElementById("setting-sfx-vol");
  const settingMuteAll = document.getElementById("setting-mute-all");
  const settingSprint = document.getElementById("setting-sprint");

  const btnAstrolabe = document.getElementById("btn-astrolabe");
  const overlayAstrolabe = document.getElementById("overlay-astrolabe");
  const astroCanvas = document.getElementById("astrolabe-canvas");
  const astroCtx = astroCanvas ? astroCanvas.getContext("2d") : null;
  const astroStatusEl = document.getElementById("astrolabe-status");
  const btnAstroTarget = document.getElementById("btn-astro-target");
  const btnAstroReset = document.getElementById("btn-astro-reset");
  const btnAstroSwitch = document.getElementById("btn-astro-switch");
  const btnAstroClose = document.getElementById("btn-astro-close");

  const overlayPause = document.getElementById("overlay-pause");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseSettings = document.getElementById("btn-pause-settings");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseMenu = document.getElementById("btn-pause-menu");
  let settingsFromPause = false;

  const timerDisplayEl = document.getElementById("timer-display");
  const overlayLevelClear = document.getElementById("overlay-level-clear");
  const clearTitleEl = document.getElementById("clear-title");
  const clearStatsEl = document.getElementById("clear-stats");
  const btnNextLevel = document.getElementById("btn-next-level");

  let paused = false;
  let hoverTarget = null;
  let camShake = 0;
  let camX = 0;
  let camY = 0;
  let cineWave = 0;
  let hazardFlash = 0;
  let chamberStartMs = 0;
  let chamberRotations = 0;
  let empCountdown = 12;
  let empWave = 0; // 0..1 expanding wave animation
  let lastRotatedNode = null;
  let masterVolume = 0.8;
  let musicVolume = 0.55;
  let sfxVolume = 0.8;
  let stepCooldown = 0;
  let ambientStarted = false;
  let ambientGain = null;
  let sprintEnabled = true;

  // Directions: 0 = N, 1 = E, 2 = S, 3 = W
  const DIRS = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];

  // Minimal procedural Web Audio synthesizer
  const AudioFX = {
    ctx: null,
    muted: false,
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur = 0.14, type = "sine", vol = 0.08, slide = 0) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide) osc.frequency.exponentialRampToValueAtTime(freq + slide, now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * sfxVolume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    rotate() {
      this.tone(240, 0.09, "triangle", 0.09, 60);
    },
    pickup() {
      this.tone(420, 0.14, "sine", 0.08, 180);
      setTimeout(() => this.tone(640, 0.18, "sine", 0.06, 90), 55);
    },
    plant() {
      this.tone(520, 0.16, "triangle", 0.09, -120);
      setTimeout(() => this.tone(330, 0.22, "sine", 0.08, 0), 60);
    },
    power() {
      this.tone(392, 0.24, "sine", 0.08, 0);
      setTimeout(() => this.tone(587.3, 0.3, "sine", 0.06, 0), 80);
    },
    gateOpen() {
      [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.55, "sine", 0.07, 0), i * 80);
      });
    },
    stepChamber() {
      [330, 440, 554.4, 659.3].forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.35, "triangle", 0.05, 0), i * 65);
      });
    },
    footstep(run = false) {
      this.tone(run ? 125 : 95, 0.06, "triangle", run ? 0.032 : 0.022, -25);
    },
    startAmbience() {
      if (ambientStarted) return;
      const ac = this.ensure();
      if (!ac) return;
      ambientStarted = true;
      ambientGain = ac.createGain();
      ambientGain.gain.setValueAtTime(this.muted ? 0 : musicVolume * 0.055, ac.currentTime);
      ambientGain.connect(ac.destination);
      [110, 164.8, 220].forEach((freq, i) => {
        const osc = ac.createOscillator();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, ac.currentTime);
        osc.connect(ambientGain);
        osc.start();
      });
    },
    updateMusicGain() {
      if (!ambientGain || !this.ctx) return;
      ambientGain.gain.setTargetAtTime(this.muted ? 0 : musicVolume * 0.055, this.ctx.currentTime, 0.15);
    },
  };

  // 5 handcrafted chambers (16x10 tiles)
  // Node types:
  //   source: emits mycelium beam in `dir`
  //   relay:  rotatable brass node; accepts beam from any open port, re-emits through `ports` (rotated by `rot`)
  //   socket: needs a Lumen Seed planted inside to act as a powered rune / bridge (emits to all 4 dirs once seeded)
  //   target: gate rune that must be powered to unlock the chamber exit
  const LEVELS = [
    {
      name: "I. The Atrium (Tutorial)",
      objective: "Step 1: Walk east with WASD / Arrows to the brass relay",
      hint: "Tutorial: [WASD/Arrows] Move • [E/Click] Rotate Relay • [Tab] Astrolabe • [J] Jump",
      spawn: { c: 2, r: 5 },
      gate: { c: 14, r: 5 },
      walls: [
        [7, 2], [7, 3], [7, 7], [7, 8],
        [11, 2], [11, 8],
      ],
      nodes: [
        { type: "source", c: 3, r: 5, dir: 1 },
        // Straight relay: starts vertical [0,2], rotate once to horizontal [1,3]
        { type: "relay", c: 8, r: 5, basePorts: [0, 2], rot: 0 },
        { type: "target", c: 12, r: 5 },
      ],
      seeds: [],
      hazards: [{ c: 5, r: 2 }, { c: 12, r: 8 }],
      isTutorial: true,
    },
    {
      name: "II. Twin Rings (Crystal Split)",
      objective: "Navigate the split pathways and align both relays to power both runes",
      hint: "The T-relay splits starlight north & south — jump [J] over spore pods!",
      theme: "amethyst",
      spawn: { c: 2, r: 5 },
      gate: { c: 14, r: 5 },
      walls: [
        [5, 3], [5, 7],
        [6, 1], [6, 2], [6, 8],
        [10, 4], [10, 5], [10, 6],
        [12, 3], [12, 7],
      ],
      nodes: [
        { type: "source", c: 2, r: 2, dir: 2 },
        { type: "relay", c: 2, r: 5, basePorts: [0, 1], rot: 2 },
        { type: "relay", c: 8, r: 5, basePorts: [0, 1, 2], rot: 1 },
        { type: "target", c: 8, r: 2 },
        { type: "target", c: 8, r: 8 },
      ],
      seeds: [],
      hazards: [{ c: 4, r: 8 }, { c: 13, r: 2 }, { c: 13, r: 8 }],
      movingHazards: [
        { x: 4 * 60 + 30, y: 3 * 60 + 30, axis: "y", min: 2 * 60 + 30, max: 6 * 60 + 30, speed: 68, dir: 1 },
        { x: 11 * 60 + 30, y: 7 * 60 + 30, axis: "y", min: 2 * 60 + 30, max: 7 * 60 + 30, speed: 78, dir: -1 },
      ],
      empInterval: 9,
    },
    {
      name: "III. The Seed Vault",
      objective: "Carry the Lumen Seed to the empty socket to bridge the circuit",
      hint: "Press Space / E near the glowing teal seed to pick it up",
      spawn: { c: 2, r: 5 },
      gate: { c: 14, r: 5 },
      walls: [
        [5, 2], [5, 3], [5, 4],
        [10, 6], [10, 7], [10, 8],
      ],
      nodes: [
        { type: "source", c: 2, r: 2, dir: 1 },
        { type: "relay", c: 8, r: 2, basePorts: [1, 2], rot: 2 },
        { type: "socket", c: 8, r: 5, seeded: false },
        { type: "target", c: 8, r: 8 },
        { type: "target", c: 12, r: 5 },
      ],
      seeds: [{ c: 3, r: 7 }],
      hazards: [{ c: 6, r: 8 }, { c: 12, r: 2 }],
    },
    {
      name: "IV. Refractory Hall",
      objective: "Plant the seed and align all three brass relays",
      hint: "Check both vertical and horizontal lines around the stone pillars",
      spawn: { c: 1, r: 8 },
      gate: { c: 14, r: 2 },
      walls: [
        [4, 4], [4, 5],
        [8, 1], [8, 2], [8, 8],
        [11, 5], [11, 6],
      ],
      nodes: [
        { type: "source", c: 2, r: 2, dir: 2 },
        { type: "relay", c: 2, r: 6, basePorts: [0, 1], rot: 1 },
        { type: "socket", c: 6, r: 6, seeded: false },
        { type: "relay", c: 6, r: 3, basePorts: [1, 2], rot: 3 },
        { type: "relay", c: 10, r: 3, basePorts: [0, 1, 2, 3], rot: 0 },
        { type: "target", c: 10, r: 7 },
        { type: "target", c: 13, r: 3 },
      ],
      seeds: [{ c: 13, r: 7 }],
      hazards: [{ c: 4, r: 2 }, { c: 13, r: 5 }],
    },
    {
      name: "V. The Grand Astrolab",
      objective: "Unite twin seeds and all astrolabe relays to awaken G0900",
      hint: "Each socket broadcasts starlight in all four cardinal directions",
      spawn: { c: 1, r: 5 },
      gate: { c: 14, r: 5 },
      walls: [
        [4, 1], [4, 8],
        [7, 4], [8, 4],
        [11, 1], [11, 8],
      ],
      nodes: [
        { type: "source", c: 2, r: 2, dir: 1 },
        { type: "relay", c: 6, r: 2, basePorts: [1, 2, 3], rot: 1 },
        { type: "socket", c: 6, r: 6, seeded: false },
        { type: "relay", c: 10, r: 2, basePorts: [1, 2], rot: 0 },
        { type: "socket", c: 10, r: 6, seeded: false },
        { type: "target", c: 13, r: 2 },
        { type: "target", c: 13, r: 6 },
        { type: "target", c: 2, r: 6 },
      ],
      seeds: [
        { c: 3, r: 8 },
        { c: 12, r: 8 },
      ],
      hazards: [{ c: 5, r: 4 }, { c: 10, r: 4 }, { c: 7, r: 8 }],
    },
  ];

  // Game state
  let mode = "title"; // "title" | "playing" | "transition" | "victory"
  let levelIdx = 0;
  let state = null;
  let time = 0;
  let totalRotations = 0;
  let startTimeMs = 0;
  let toastTimer = 0;
  let transitionTimer = 0;

  // Ambient drifting spores
  const ambientSpores = Array.from({ length: 48 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 1 + Math.random() * 2.4,
    vx: (Math.random() - 0.5) * 10,
    vy: -6 - Math.random() * 12,
    alpha: 0.15 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    color: Math.random() < 0.72 ? "110, 252, 224" : "245, 210, 142",
  }));

  // Layered underground fungal forest scenery (with parallax offsets)
  const stars = Array.from({ length: 95 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 0.6 + Math.random() * 1.7,
    phase: Math.random() * Math.PI * 2,
    speed: 0.8 + Math.random() * 2.2,
    tint: Math.random() < 0.75 ? "#d8f8f0" : "#ffe6a8",
  }));

  const farMushrooms = [
    { x: 110, y: 525, h: 120, capR: 52, color: "#1c5e5a", glow: "rgba(78, 242, 210, 0.22)" },
    { x: 255, y: 540, h: 86, capR: 36, color: "#2b426b", glow: "rgba(130, 165, 255, 0.2)" },
    { x: 430, y: 535, h: 105, capR: 44, color: "#1d544f", glow: "rgba(78, 242, 210, 0.18)" },
    { x: 645, y: 545, h: 92, capR: 40, color: "#4a2c5e", glow: "rgba(195, 130, 255, 0.22)" },
    { x: 830, y: 528, h: 130, capR: 56, color: "#1c5e5a", glow: "rgba(78, 242, 210, 0.24)" },
    { x: 170, y: 125, h: 62, capR: 28, color: "#2c4e5c", glow: "rgba(78, 242, 210, 0.16)", flip: true },
    { x: 760, y: 118, h: 70, capR: 32, color: "#3f2c5c", glow: "rgba(195, 130, 255, 0.16)", flip: true },
  ];

  const forestCrystals = [
    { x: 78, y: 515, scale: 1.0, hue: "#4ef2d2", angle: -0.25 },
    { x: 345, y: 522, scale: 0.85, hue: "#b388ff", angle: 0.18 },
    { x: 565, y: 526, scale: 1.1, hue: "#ffe39b", angle: -0.1 },
    { x: 888, y: 516, scale: 0.95, hue: "#4ef2d2", angle: 0.22 },
    { x: 96, y: 92, scale: 0.8, hue: "#b388ff", angle: 2.9 },
    { x: 520, y: 82, scale: 0.75, hue: "#4ef2d2", angle: 3.1 },
    { x: 865, y: 88, scale: 0.9, hue: "#ffe39b", angle: 3.35 },
  ];

  const hangingRoots = [
    { x: 90, w: 48, len: 135, sway: 0.4 },
    { x: 240, w: 32, len: 95, sway: 1.2 },
    { x: 470, w: 54, len: 120, sway: 2.1 },
    { x: 700, w: 38, len: 110, sway: 3.0 },
    { x: 870, w: 44, len: 145, sway: 0.9 },
  ];

  // Sprite animals wandering the underground fungal forest
  const spriteAnimals = Array.from({ length: 6 }, (_, i) => ({
    kind: i % 2 === 0 ? "moth" : "moss",
    x: 160 + (i * 125) % 640,
    y: 160 + ((i * 97) % 300),
    vx: 25 + Math.random() * 20,
    vy: (Math.random() - 0.5) * 20,
    phase: Math.random() * Math.PI * 2,
    dirTimer: 1 + Math.random() * 3,
    hue: i % 3 === 0 ? "#4ef2d2" : i % 3 === 1 ? "#ffe39b" : "#c79bff",
  }));

  // Burst particles for feedback
  let particles = [];
  let trail = [];

  // Input
  const keys = new Set();

  function tileCenter(c, r) {
    return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
  }

  function cloneLevel(idx) {
    const def = LEVELS[idx];
    const walls = new Set();
    // Perimeter walls
    for (let c = 0; c < 16; c++) {
      walls.add(`${c},0`);
      walls.add(`${c},9`);
    }
    for (let r = 0; r < 10; r++) {
      walls.add(`0,${r}`);
      walls.add(`15,${r}`);
    }
    // Interior walls
    for (const [c, r] of def.walls) walls.add(`${c},${r}`);

    const spawnPos = tileCenter(def.spawn.c, def.spawn.r);
    return {
      def,
      walls,
      nodes: def.nodes.map((n) => ({
        ...n,
        powered: false,
        visualAngle: (n.rot || 0) * (Math.PI / 2),
        pulse: 0,
      })),
      seeds: def.seeds.map((s) => ({ ...s, carried: false, planted: false })),
      hazards: (def.hazards || []).map((h) => ({ ...h, cooldown: 0 })),
      movingHazards: (def.movingHazards || []).map((m) => ({ ...m, cooldown: 0, warning: false })),
      beams: [],
      gateOpen: false,
      gateProgress: 0,
      player: {
        x: spawnPos.x,
        y: spawnPos.y,
        vx: 0,
        vy: 0,
        radius: 14,
        facing: 0,
        facingLeft: false,
        animState: "idle",
        animTime: 0,
        interactTimer: 0,
        z: 0,
        vz: 0,
        squash: 1,
        carryingSeed: null,
      },
      nearInteractable: null,
      prevPoweredCount: 0,
      tutStep: 0, // 0: move, 1: rotate relay, 2: enter gate
    };
  }

  function loadLevel(idx, silent = false) {
    levelIdx = idx;
    state = cloneLevel(idx);
    chamberStartMs = performance.now();
    chamberRotations = 0;
    empCountdown = 12;
    empWave = 0;
    lastRotatedNode = null;
    particles = [];
    trail = [];
    recomputeBeams(true);
    updateHUD();
    if (!silent) AudioFX.stepChamber();
  }

  function getPorts(node) {
    if (node.type === "source") return [node.dir];
    if (node.type === "relay") return node.basePorts.map((p) => (p + node.rot) % 4);
    if (node.type === "socket") return node.seeded ? [0, 1, 2, 3] : [];
    return [];
  }

  function recomputeBeams(initial = false) {
    const nodes = state.nodes;
    const nodeAt = new Map();
    for (const n of nodes) {
      nodeAt.set(`${n.c},${n.r}`, n);
      n.powered = n.type === "source";
    }

    const beams = [];
    const visitedRays = new Set();
    const queue = [];

    for (const n of nodes) {
      if (n.type === "source") {
        queue.push({ from: n, dir: n.dir });
      }
    }

    while (queue.length > 0) {
      const { from, dir } = queue.shift();
      const rayKey = `${from.c},${from.r},${dir}`;
      if (visitedRays.has(rayKey)) continue;
      visitedRays.add(rayKey);

      const { dx, dy } = DIRS[dir];
      let c = from.c + dx;
      let r = from.r + dy;
      let hit = null;

      while (c >= 0 && c < 16 && r >= 0 && r < 10) {
        if (state.walls.has(`${c},${r}`)) break;
        const n = nodeAt.get(`${c},${r}`);
        if (n) {
          hit = n;
          break;
        }
        c += dx;
        r += dy;
      }

      const start = tileCenter(from.c, from.r);
      const end = hit ? tileCenter(hit.c, hit.r) : tileCenter(c - dx, r - dy);
      beams.push({ x1: start.x, y1: start.y, x2: end.x, y2: end.y, hit: Boolean(hit) });

      if (hit) {
        const opp = (dir + 2) % 4;
        if (hit.type === "target") {
          hit.powered = true;
        } else if (hit.type === "socket" && hit.seeded) {
          hit.powered = true;
          for (const outDir of [0, 1, 2, 3]) {
            if (outDir !== opp) queue.push({ from: hit, dir: outDir });
          }
        } else if (hit.type === "relay") {
          const ports = getPorts(hit);
          if (ports.includes(opp)) {
            hit.powered = true;
            for (const outDir of ports) {
              if (outDir !== opp) queue.push({ from: hit, dir: outDir });
            }
          }
        }
      }
    }

    state.beams = beams;

    const targets = nodes.filter((n) => n.type === "target");
    const poweredTargets = targets.filter((t) => t.powered).length;
    const allPowered = targets.length > 0 && poweredTargets === targets.length;

    if (!initial && poweredTargets > state.prevPoweredCount) {
      AudioFX.power();
      const newly = targets.find((t) => t.powered);
      if (newly) {
        const p = tileCenter(newly.c, newly.r);
        spawnBurst(p.x, p.y, "#4ef2d2", 14);
      }
    }
    state.prevPoweredCount = poweredTargets;

    if (allPowered && !state.gateOpen) {
      state.gateOpen = true;
      const g = tileCenter(state.def.gate.c, state.def.gate.r);
      spawnBurst(g.x, g.y, "#ffe39b", 26);
      if (!initial) {
        cineWave = 0.01;
        camShake = Math.max(camShake, 6);
        AudioFX.gateOpen();
        showToast("Gate Awakened — Proceed East");
      }
    } else if (!allPowered) {
      state.gateOpen = false;
    }

    updateHUD();
  }

  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 40 + Math.random() * 90;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 2.5,
        color,
      });
    }
  }

  function showToast(text) {
    toastLabelEl.textContent = text;
    toastEl.classList.remove("hidden");
    toastTimer = 2.6;
  }

  function updateHUD() {
    chamberTitleEl.textContent = state.def.name;
    const targets = state.nodes.filter((n) => n.type === "target");
    const powered = targets.filter((t) => t.powered).length;
    if (state.def.isTutorial && !state.gateOpen) {
      objectiveTextEl.textContent = state.tutStep === 0
        ? "Checkpoint 1/3: Move east [WASD / Arrows] toward the relay"
        : "Checkpoint 2/3: Press [E / Click] on the brass relay to align the beam";
    } else {
      objectiveTextEl.textContent = state.gateOpen
        ? (state.def.isTutorial ? "Checkpoint 3/3: Enter the glowing eastern gate!" : "Enter the glowing eastern gate!")
        : `${state.def.objective} (${powered}/${targets.length})`;
    }
    if (progressFillEl) {
      const pct = targets.length > 0 ? Math.round((powered / targets.length) * 100) : 0;
      progressFillEl.style.width = `${pct}%`;
    }
    hintTextEl.textContent = state.def.hint;
    carryIndicatorEl.classList.toggle("hidden", !state.player.carryingSeed);

    levelDotsEl.innerHTML = "";
    LEVELS.forEach((_, i) => {
      const dot = document.createElement("span");
      dot.className = "level-dot";
      if (i < levelIdx || mode === "victory") dot.classList.add("done");
      else if (i === levelIdx) dot.classList.add("active");
      levelDotsEl.appendChild(dot);
    });
  }

  function findNearestInteractable() {
    const p = state.player;
    let best = null;
    let bestDist = 78;

    for (const n of state.nodes) {
      if (n.type !== "relay" && n.type !== "socket") continue;
      if (n.type === "socket" && n.seeded && !p.carryingSeed) {
        // Can remove seed? keep simple: allow pickup only if needed
        continue;
      }
      if (n.type === "socket" && !n.seeded && !p.carryingSeed) continue;
      const pos = tileCenter(n.c, n.r);
      const d = Math.hypot(p.x - pos.x, p.y - pos.y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: "node", obj: n, dist: d };
      }
    }

    if (!p.carryingSeed) {
      for (const s of state.seeds) {
        if (s.carried || s.planted) continue;
        const pos = tileCenter(s.c, s.r);
        const d = Math.hypot(p.x - pos.x, p.y - pos.y);
        if (d < bestDist) {
          bestDist = d;
          best = { kind: "seed", obj: s, dist: d };
        }
      }
    }

    return best;
  }

  function interact(target) {
    if (!target) return;
    state.player.interactTimer = 0.38;
    state.player.animState = "interact";
    if (target.kind === "node") {
      const n = target.obj;
      const pos = tileCenter(n.c, n.r);
      if (n.type === "relay") {
        if (n.lockTimer > 0) {
          AudioFX.tone(180, 0.14, "sawtooth", 0.05, -40);
          showToast(`⚡ EMP-Locked (${Math.ceil(n.lockTimer)}s)`);
          return;
        }
        n.rot = (n.rot + 1) % 4;
        lastRotatedNode = n;
        totalRotations++;
        chamberRotations++;
        camShake = Math.max(camShake, 4);
        AudioFX.rotate();
        spawnBurst(pos.x, pos.y, "#f5d28e", 10);
        recomputeBeams();
      } else if (n.type === "socket" && !n.seeded && state.player.carryingSeed) {
        n.seeded = true;
        state.player.carryingSeed.planted = true;
        state.player.carryingSeed.carried = false;
        state.player.carryingSeed = null;
        camShake = Math.max(camShake, 6);
        AudioFX.plant();
        spawnBurst(pos.x, pos.y, "#4ef2d2", 20);
        recomputeBeams();
      }
    } else if (target.kind === "seed") {
      const s = target.obj;
      s.carried = true;
      state.player.carryingSeed = s;
      const pos = tileCenter(s.c, s.r);
      AudioFX.pickup();
      spawnBurst(pos.x, pos.y, "#4ef2d2", 10);
      updateHUD();
    }
  }

  // Circle vs tile wall collision
  function resolveWalls(p) {
    const minC = Math.max(0, Math.floor((p.x - p.radius) / TILE));
    const maxC = Math.min(15, Math.floor((p.x + p.radius) / TILE));
    const minR = Math.max(0, Math.floor((p.y - p.radius) / TILE));
    const maxR = Math.min(9, Math.floor((p.y + p.radius) / TILE));

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!state.walls.has(`${c},${r}`)) continue;
        const rx = c * TILE;
        const ry = r * TILE;
        const closestX = Math.max(rx, Math.min(p.x, rx + TILE));
        const closestY = Math.max(ry, Math.min(p.y, ry + TILE));
        const dx = p.x - closestX;
        const dy = p.y - closestY;
        const distSq = dx * dx + dy * dy;
        if (distSq < p.radius * p.radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = p.radius - dist;
          p.x += (dx / dist) * overlap;
          p.y += (dy / dist) * overlap;
        }
      }
    }
  }

  function update(dt) {
    time += dt;

    // Ambient spores
    for (const sp of ambientSpores) {
      sp.x += sp.vx * dt + Math.sin(time + sp.phase) * 6 * dt;
      sp.y += sp.vy * dt;
      if (sp.y < -10) {
        sp.y = H + 10;
        sp.x = Math.random() * W;
      }
      if (sp.x < -10) sp.x = W + 10;
      if (sp.x > W + 10) sp.x = -10;
    }

    // Burst particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.add("hidden");
    }

    if (mode === "transition") {
      transitionTimer -= dt;
      if (transitionTimer <= 0) {
        if (levelIdx + 1 < LEVELS.length) {
          const secs = Math.max(1, Math.round((performance.now() - chamberStartMs) / 1000));
          const mins = Math.floor(secs / 60);
          const rem = secs % 60;
          const score = Math.max(100, 1000 - secs * 5 - chamberRotations * 25);
          if (overlayLevelClear && clearTitleEl && clearStatsEl && btnNextLevel) {
            mode = "levelclear";
            clearTitleEl.textContent = `${state.def.name} Cleared!`;
            clearStatsEl.innerHTML =
              `<span>Score: <strong>${score}</strong></span>` +
              `<span>Time: <strong>${mins}:${String(rem).padStart(2, "0")}</strong></span>` +
              `<span>Moves: <strong>${chamberRotations}</strong></span>`;
            btnNextLevel.textContent = `→ Continue to Level ${levelIdx + 2}`;
            overlayLevelClear.classList.add("visible");
          } else {
            mode = "playing";
            loadLevel(levelIdx + 1);
          }
        } else {
          mode = "victory";
          const elapsed = Math.max(1, Math.round((performance.now() - startTimeMs) / 1000));
          const mins = Math.floor(elapsed / 60);
          const secs = elapsed % 60;
          victoryStatsEl.innerHTML =
            `<span>Chambers: <strong>5 / 5</strong></span>` +
            `<span>Rotations: <strong>${totalRotations}</strong></span>` +
            `<span>Time: <strong>${mins}:${String(secs).padStart(2, "0")}</strong></span>`;
          overlayVictory.classList.add("visible");
          updateHUD();
        }
      }
      return;
    }

    if (mode !== "playing" || paused) return;

    if (timerDisplayEl) {
      const elapsed = Math.max(0, Math.floor((performance.now() - chamberStartMs) / 1000));
      timerDisplayEl.textContent = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    }

    const p = state.player;
    let ix = 0;
    let iy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;

    const isRunning = sprintEnabled && (keys.has("ShiftLeft") || keys.has("ShiftRight"));
    const maxSpeed = isRunning ? 320 : 215;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      p.facing = Math.atan2(iy, ix);
      if (ix < -0.1) p.facingLeft = true;
      else if (ix > 0.1) p.facingLeft = false;
    }

    p.vx += (ix * maxSpeed - p.vx) * Math.min(1, dt * 14);
    p.vy += (iy * maxSpeed - p.vy) * Math.min(1, dt * 14);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    resolveWalls(p);

    // Pseudo-3D jump & landing physics
    if (p.z > 0 || p.vz > 0) {
      p.z += p.vz * dt;
      p.vz -= 780 * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
        p.squash = 0.72; // landing squash
        camShake = Math.max(camShake, 3.5);
        spawnBurst(p.x, p.y + 10, "#4ef2d2", 6);
      }
    }
    p.squash += (1 - p.squash) * Math.min(1, dt * 12);
    camShake = Math.max(0, camShake - dt * 18);
    // Smooth camera drift toward explorer for pseudo-3D depth
    const targetCamX = (W / 2 - p.x) * 0.035;
    const targetCamY = (H / 2 - p.y) * 0.03;
    camX += (targetCamX - camX) * Math.min(1, dt * 5);
    camY += (targetCamY - camY) * Math.min(1, dt * 5);
    if (cineWave > 0) {
      cineWave = Math.min(1, cineWave + dt * 1.15);
      if (cineWave >= 1) cineWave = 0;
    }

    const speedMag = Math.hypot(p.vx, p.vy);
    p.animTime += dt * (speedMag > 235 ? 14 : speedMag > 30 ? 9 : 2.5);
    if (p.interactTimer > 0) {
      p.interactTimer -= dt;
      p.animState = "interact";
    } else if (speedMag > 235) {
      p.animState = "run";
    } else if (speedMag > 30) {
      p.animState = "walk";
    } else {
      p.animState = "idle";
    }

    // Update wandering sprite animals
    for (const a of spriteAnimals) {
      a.dirTimer -= dt;
      if (a.dirTimer <= 0) {
        a.dirTimer = 1.6 + Math.random() * 2.8;
        const ang = Math.random() * Math.PI * 2;
        const spd = a.kind === "moth" ? 36 + Math.random() * 24 : 20 + Math.random() * 18;
        a.vx = Math.cos(ang) * spd;
        a.vy = Math.sin(ang) * spd;
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.x < TILE + 24 || a.x > W - TILE - 24) a.vx *= -1;
      if (a.y < TILE + 24 || a.y > H - TILE - 24) a.vy *= -1;
      a.x = Math.max(TILE + 20, Math.min(W - TILE - 20, a.x));
      a.y = Math.max(TILE + 20, Math.min(H - TILE - 20, a.y));
    }

    if (state.def.isTutorial && !state.gateOpen) {
      if (state.tutStep === 0 && p.x > 330) {
        state.tutStep = 1;
        AudioFX.pickup();
        showToast("Checkpoint 1 ✓ — Rotate the Brass Relay [E / Click]");
        updateHUD();
      }
    }

    // Check moving spore lane obstacles
    for (const mh of state.movingHazards) {
      if (mh.cooldown > 0) mh.cooldown -= dt;
      mh.y += mh.dir * mh.speed * dt;
      if (mh.y <= mh.min || mh.y >= mh.max) {
        mh.dir *= -1;
        mh.y = Math.max(mh.min, Math.min(mh.max, mh.y));
      }
      const dx = p.x - mh.x;
      const dy = p.y - mh.y;
      const dist = Math.hypot(dx, dy);
      mh.warning = dist < 56 && p.z < 10;
      if (dist < 26 && p.z < 10 && mh.cooldown <= 0) {
        mh.cooldown = 1.2;
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        p.vx += nx * 200;
        p.vy += ny * 200;
        camShake = Math.max(camShake, 5);
        hazardFlash = 0.65;
        AudioFX.tone(160, 0.2, "sawtooth", 0.06, -45);
        spawnBurst(mh.x, mh.y, "#c79bff", 12);
        showToast("⚠ Moving Spore Sentinel — Jump [J] or Time Your Crossing!");
      }
    }

    // Periodic EMP Pulse timer & relay lock countdown
    empCountdown -= dt;
    if (empWave > 0) empWave = Math.min(1, empWave + dt * 1.9);
    if (empWave >= 1) empWave = 0;
    if (empCountdown <= 0) {
      empCountdown = state.def.empInterval || 12;
      empWave = 0.01;
      camShake = Math.max(camShake, 4.5);
      AudioFX.tone(220, 0.28, "sawtooth", 0.06, -110);
      if (lastRotatedNode) {
        lastRotatedNode.lockTimer = 3.5;
        const lp = tileCenter(lastRotatedNode.c, lastRotatedNode.r);
        spawnBurst(lp.x, lp.y, "#9f8cff", 14);
        showToast("⚡ EMP Pulse! Last relay locked for 3.5s");
      } else {
        showToast("⚡ EMP Pulse Discharged!");
      }
    }
    for (const n of state.nodes) {
      if (n.lockTimer > 0) n.lockTimer = Math.max(0, n.lockTimer - dt);
    }

    // Check dormant spore warning zones
    hazardFlash = Math.max(0, hazardFlash - dt * 2.5);
    for (const h of state.hazards) {
      if (h.cooldown > 0) h.cooldown -= dt;
      const hp = tileCenter(h.c, h.r);
      const dx = p.x - hp.x;
      const dy = p.y - hp.y;
      const dist = Math.hypot(dx, dy);
      h.warning = dist < 58 && p.z < 10;
      if (dist < 28 && p.z < 10 && h.cooldown <= 0) {
        h.cooldown = 1.4;
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        p.vx += nx * 185;
        p.vy += ny * 185;
        camShake = Math.max(camShake, 5);
        hazardFlash = 0.65;
        AudioFX.tone(150, 0.22, "sawtooth", 0.06, -50);
        spawnBurst(hp.x, hp.y, "#ff7b6b", 12);
        showToast("⚠ Dormant Spore Zone — Jump [J] or Skirt Around!");
      }
    }

    // Smooth visual rotation on relays
    for (const n of state.nodes) {
      if (n.type === "relay") {
        const targetAngle = n.rot * (Math.PI / 2);
        let diff = targetAngle - n.visualAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        n.visualAngle += diff * Math.min(1, dt * 16);
      }
    }

    // Soft footsteps synced to walk/run movement
    if (stepCooldown > 0) stepCooldown -= dt;
    if (speedMag > 45 && p.z === 0 && stepCooldown <= 0) {
      AudioFX.footstep(isRunning);
      stepCooldown = isRunning ? 0.24 : 0.36;
    }

    // Spore trail
    if (Math.hypot(p.vx, p.vy) > 35 && Math.random() < 0.45) {
      trail.push({ x: p.x, y: p.y, life: 0.45, r: 3 + Math.random() * 2 });
    }
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= dt;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }

    state.nearInteractable = findNearestInteractable();

    // Gate animation & exit check
    if (state.gateOpen) {
      state.gateProgress = Math.min(1, state.gateProgress + dt * 2.2);
      const gp = tileCenter(state.def.gate.c, state.def.gate.r);
      if (Math.hypot(p.x - gp.x, p.y - gp.y) < 34) {
        mode = "transition";
        transitionTimer = 0.65;
        spawnBurst(gp.x, gp.y, "#4ef2d2", 28);
        AudioFX.gateOpen();
      }
    } else {
      state.gateProgress = Math.max(0, state.gateProgress - dt * 2);
    }
  }

  // Rendering
  function getParallaxOffset(factor) {
    const px = state ? (state.player.x - W / 2) : 0;
    const py = state ? (state.player.y - H / 2) : 0;
    return { x: -px * factor, y: -py * factor };
  }

  function drawStarrySky() {
    const isAmethyst = state && state.def && state.def.theme === "amethyst";
    const grad = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H / 2, W * 0.72);
    grad.addColorStop(0, isAmethyst ? "#1c1c3a" : "#122633");
    grad.addColorStop(0.55, isAmethyst ? "#101228" : "#0b1821");
    grad.addColorStop(1, "#050a0e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle cosmic nebula wash
    const neb1 = ctx.createRadialGradient(W * 0.25, H * 0.28, 10, W * 0.25, H * 0.28, 280);
    neb1.addColorStop(0, isAmethyst ? "rgba(175, 115, 255, 0.14)" : "rgba(78, 242, 210, 0.08)");
    neb1.addColorStop(1, "rgba(78, 242, 210, 0)");
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, W, H);

    const neb2 = ctx.createRadialGradient(W * 0.78, H * 0.65, 10, W * 0.78, H * 0.65, 290);
    neb2.addColorStop(0, "rgba(155, 105, 255, 0.08)");
    neb2.addColorStop(1, "rgba(155, 105, 255, 0)");
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, W, H);

    // Twinkling stars with deep parallax
    const par = getParallaxOffset(0.035);
    for (const s of stars) {
      const alpha = 0.28 + 0.62 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x + par.x, s.y + par.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMushroom(m, ox, oy) {
    ctx.save();
    ctx.translate(m.x + ox, m.y + oy);
    if (m.flip) ctx.scale(1, -1);

    // Ambient bioluminescent halo
    const halo = ctx.createRadialGradient(0, -m.h * 0.78, 6, 0, -m.h * 0.78, m.capR * 2.1);
    halo.addColorStop(0, m.glow);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, -m.h * 0.78, m.capR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Stalk
    ctx.strokeStyle = "#162d30";
    ctx.lineWidth = Math.max(7, m.capR * 0.24);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.sin(time * 0.7 + m.x) * 4, -m.h * 0.45, 0, -m.h * 0.78);
    ctx.stroke();

    // Glowing cap
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.ellipse(0, -m.h * 0.78, m.capR, m.capR * 0.5, 0, Math.PI, 0, false);
    ctx.quadraticCurveTo(0, -m.h * 0.78 + m.capR * 0.14, -m.capR, -m.h * 0.78);
    ctx.fill();

    // Cap bioluminescent rim
    ctx.strokeStyle = "rgba(110, 252, 224, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -m.h * 0.78, m.capR * 0.96, m.capR * 0.46, 0, Math.PI, 0, false);
    ctx.stroke();

    // Luminous spots
    ctx.fillStyle = "rgba(255, 240, 195, 0.5)";
    ctx.beginPath();
    ctx.arc(-m.capR * 0.35, -m.h * 0.78 - m.capR * 0.18, 3.2, 0, Math.PI * 2);
    ctx.arc(m.capR * 0.18, -m.h * 0.78 - m.capR * 0.26, 2.5, 0, Math.PI * 2);
    ctx.arc(m.capR * 0.48, -m.h * 0.78 - m.capR * 0.1, 2.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCrystalCluster(c, ox, oy) {
    ctx.save();
    ctx.translate(c.x + ox, c.y + oy);
    ctx.rotate(c.angle);
    ctx.scale(c.scale, c.scale);

    // Crystal glow
    const g = ctx.createRadialGradient(0, -14, 2, 0, -14, 42);
    g.addColorStop(0, c.hue + "55");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -14, 42, 0, Math.PI * 2);
    ctx.fill();

    const shards = [
      { dx: -10, w: 8, h: 28, rot: -0.28 },
      { dx: 0, w: 11, h: 40, rot: 0 },
      { dx: 11, w: 7, h: 24, rot: 0.32 },
    ];
    for (const sh of shards) {
      ctx.save();
      ctx.translate(sh.dx, 0);
      ctx.rotate(sh.rot);
      ctx.fillStyle = c.hue;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(-sh.w / 2, 0);
      ctx.lineTo(0, -sh.h);
      ctx.lineTo(sh.w / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(-sh.w * 0.12, -4);
      ctx.lineTo(0, -sh.h * 0.9);
      ctx.lineTo(sh.w * 0.25, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawParallaxRoots(ox, oy) {
    ctx.save();
    for (const rt of hangingRoots) {
      const sway = Math.sin(time * 0.65 + rt.sway) * 8;
      const rx = rt.x + ox;
      const ry = oy - 10;

      ctx.strokeStyle = "rgba(38, 62, 54, 0.55)";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.bezierCurveTo(rx - rt.w * 0.3, ry + rt.len * 0.35, rx + sway, ry + rt.len * 0.7, rx + sway * 1.2, ry + rt.len);
      ctx.stroke();

      // Secondary glowing root tendril
      ctx.strokeStyle = "rgba(78, 242, 210, 0.18)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.bezierCurveTo(rx - rt.w * 0.3, ry + rt.len * 0.35, rx + sway, ry + rt.len * 0.7, rx + sway * 1.2, ry + rt.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackground() {
    drawStarrySky();

    // Far fungal forest silhouettes (subtle parallax)
    const farPar = getParallaxOffset(0.06);
    drawParallaxRoots(farPar.x, farPar.y);

    const midPar = getParallaxOffset(0.11);
    for (const m of farMushrooms) drawMushroom(m, midPar.x, midPar.y);

    const cryPar = getParallaxOffset(0.15);
    for (const c of forestCrystals) drawCrystalCluster(c, cryPar.x, cryPar.y);

    // Perspective-tilted rotating brass floor platform
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.strokeStyle = state && state.gateOpen ? "rgba(78, 242, 210, 0.24)" : "rgba(217, 168, 91, 0.14)";
    ctx.lineWidth = 1.4;
    [130, 210, 290, 380].forEach((rad, i) => {
      ctx.beginPath();
      ctx.ellipse(0, 0, rad, rad * 0.72, Math.sin(time * 0.25 + i) * 0.05, 0, Math.PI * 2);
      ctx.stroke();

      const a = time * (i % 2 === 0 ? 0.16 : -0.12) + i;
      ctx.fillStyle = state && state.gateOpen ? "rgba(78, 242, 210, 0.45)" : "rgba(217, 168, 91, 0.26)";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad * 0.72, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Subtle tile grid
    ctx.strokeStyle = "rgba(78, 242, 210, 0.035)";
    ctx.lineWidth = 1;
    for (let c = 1; c < 16; c++) {
      ctx.beginPath();
      ctx.moveTo(c * TILE, 0);
      ctx.lineTo(c * TILE, H);
      ctx.stroke();
    }
    for (let r = 1; r < 10; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * TILE);
      ctx.lineTo(W, r * TILE);
      ctx.stroke();
    }
  }

  function drawWalls() {
    for (const key of state.walls) {
      const [c, r] = key.split(",").map(Number);
      const x = c * TILE;
      const y = r * TILE;

      // Soft drop shadow on interior pillars
      if (c > 0 && c < 15 && r > 0 && r < 9) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
        ctx.fillRect(x + 6, y + 8, TILE, TILE);
      }

      // Stone base with subtle vertical bevel
      const wg = ctx.createLinearGradient(x, y, x, y + TILE);
      wg.addColorStop(0, "#122126");
      wg.addColorStop(1, "#091215");
      ctx.fillStyle = wg;
      ctx.fillRect(x, y, TILE, TILE);

      ctx.strokeStyle = "rgba(217, 168, 91, 0.2)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);

      // Moss & tiny glowing shelf mushrooms on interior blocks
      if (c > 0 && c < 15 && r > 0 && r < 9) {
        ctx.fillStyle = "rgba(62, 138, 108, 0.32)";
        ctx.beginPath();
        ctx.arc(x + 14, y + 12, 8, 0, Math.PI * 2);
        ctx.arc(x + 26, y + 10, 5, 0, Math.PI * 2);
        ctx.fill();

        if ((c + r) % 2 === 0) {
          ctx.fillStyle = "rgba(78, 242, 210, 0.55)";
          ctx.beginPath();
          ctx.ellipse(x + 44, y + 46, 6, 3.2, 0, Math.PI, 0, false);
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(179, 136, 255, 0.55)";
          ctx.beginPath();
          ctx.moveTo(x + 42, y + 50);
          ctx.lineTo(x + 46, y + 38);
          ctx.lineTo(x + 50, y + 50);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  function drawGate() {
    const g = tileCenter(state.def.gate.c, state.def.gate.r);
    const open = state.gateProgress;

    ctx.save();
    ctx.translate(g.x, g.y);

    // Outer brass arch
    ctx.strokeStyle = open > 0.2 ? "#f5d28e" : "rgba(217, 168, 91, 0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();

    if (open > 0.02) {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 * open);
      glow.addColorStop(0, "rgba(78, 242, 210, 0.95)");
      glow.addColorStop(0.5, "rgba(78, 242, 210, 0.35)");
      glow.addColorStop(1, "rgba(78, 242, 210, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 32 * open, 0, Math.PI * 2);
      ctx.fill();

      // Rotating inner star ring
      ctx.rotate(time * 1.4);
      ctx.strokeStyle = "#ffe39b";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 18 * open, Math.sin(a) * 18 * open);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "rgba(10, 20, 24, 0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(217, 168, 91, 0.45)";
      ctx.font = "600 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SEALED", 0, 0);
    }

    ctx.restore();
  }

  function drawBeams() {
    ctx.save();
    for (const b of state.beams) {
      // Soft outer glow
      ctx.strokeStyle = "rgba(78, 242, 210, 0.25)";
      ctx.lineWidth = 10 + Math.sin(time * 6) * 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Core mycelium filament
      ctx.strokeStyle = "#6efce0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Animated pulse bead
      const t = (time * 0.9) % 1;
      const px = b.x1 + (b.x2 - b.x1) * t;
      const py = b.y1 + (b.y2 - b.y1) * t;
      ctx.fillStyle = "#ffe39b";
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNodes() {
    for (const n of state.nodes) {
      const pos = tileCenter(n.c, n.r);
      const isNear =
        state.nearInteractable &&
        state.nearInteractable.kind === "node" &&
        state.nearInteractable.obj === n;

      ctx.save();
      ctx.translate(pos.x, pos.y);

      // Highlight ring if player is nearby
      if (isNear) {
        ctx.strokeStyle = "rgba(245, 210, 142, 0.7)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 27 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (n.type === "source") {
        // Brass emitter
        const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 28);
        g.addColorStop(0, "#ffe39b");
        g.addColorStop(0.5, "rgba(78, 242, 210, 0.45)");
        g.addColorStop(1, "rgba(78, 242, 210, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#1a2d33";
        ctx.strokeStyle = "#f5d28e";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const d = DIRS[n.dir];
        ctx.strokeStyle = "#4ef2d2";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(d.dx * 22, d.dy * 22);
        ctx.stroke();
      } else if (n.type === "relay") {
        ctx.fillStyle = "#15252a";
        ctx.strokeStyle = n.powered ? "#4ef2d2" : "#d9a85b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Draw rotatable arms using visualAngle
        ctx.save();
        ctx.rotate(n.visualAngle);
        for (const p of n.basePorts) {
          const d = DIRS[p];
          ctx.strokeStyle = n.powered ? "#4ef2d2" : "#f5d28e";
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(d.dx * 19, d.dy * 19);
          ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = n.powered ? "#ffe39b" : "#d9a85b";
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();

        if (n.lockTimer > 0) {
          ctx.strokeStyle = "#b79cff";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, 26 + Math.sin(time * 22) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#e0d4ff";
          ctx.font = "700 11px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`⚡${Math.ceil(n.lockTimer)}`, 0, -30);
        }
      } else if (n.type === "socket") {
        ctx.fillStyle = "#0e1a1e";
        ctx.strokeStyle = n.seeded ? "#4ef2d2" : "rgba(217, 168, 91, 0.55)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (n.seeded) {
          ctx.fillStyle = "#4ef2d2";
          ctx.beginPath();
          ctx.arc(0, 0, 9 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffe39b";
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = "rgba(78, 242, 210, 0.35)";
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (n.type === "target") {
        if (n.powered) {
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
          g.addColorStop(0, "rgba(78, 242, 210, 0.85)");
          g.addColorStop(1, "rgba(78, 242, 210, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 28, 0, Math.PI * 2);
          ctx.fill();
        }
        // Diamond rune
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = n.powered ? "#4ef2d2" : "#18282e";
        ctx.strokeStyle = n.powered ? "#ffe39b" : "#d9a85b";
        ctx.lineWidth = 2.5;
        ctx.fillRect(-12, -12, 24, 24);
        ctx.strokeRect(-12, -12, 24, 24);
      }

      ctx.restore();
    }

    // Draw moving spore sentinels with subtle patrol lane lines
    for (const mh of state.movingHazards) {
      ctx.save();
      ctx.strokeStyle = "rgba(199, 155, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(mh.x, mh.min);
      ctx.lineTo(mh.x, mh.max);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(mh.x, mh.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, mh.warning ? "rgba(255, 130, 110, 0.55)" : "rgba(199, 155, 255, 0.35)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mh.warning ? "#582436" : "#2d1d46";
      ctx.strokeStyle = mh.warning ? "#ff9f85" : "#c79bff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSeeds() {
    for (const s of state.seeds) {
      if (s.carried || s.planted) continue;
      const pos = tileCenter(s.c, s.r);
      const bob = Math.sin(time * 3.5 + s.c) * 3;
      const isNear =
        state.nearInteractable &&
        state.nearInteractable.kind === "seed" &&
        state.nearInteractable.obj === s;

      ctx.save();
      ctx.translate(pos.x, pos.y + bob);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      g.addColorStop(0, "rgba(78, 242, 210, 0.85)");
      g.addColorStop(1, "rgba(78, 242, 210, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#4ef2d2";
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-2, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (isNear) {
        ctx.strokeStyle = "#f5d28e";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw moving spore sentinels with subtle patrol lane lines
    for (const mh of state.movingHazards) {
      ctx.save();
      ctx.strokeStyle = "rgba(199, 155, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(mh.x, mh.min);
      ctx.lineTo(mh.x, mh.max);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(mh.x, mh.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, mh.warning ? "rgba(255, 130, 110, 0.55)" : "rgba(199, 155, 255, 0.35)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mh.warning ? "#582436" : "#2d1d46";
      ctx.strokeStyle = mh.warning ? "#ff9f85" : "#c79bff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSpriteAnimals() {
    for (const a of spriteAnimals) {
      ctx.save();
      const hop = a.kind === "moss" ? Math.abs(Math.sin(time * 5 + a.phase)) * 6 : Math.sin(time * 3 + a.phase) * 5;
      ctx.translate(a.x, a.y - hop);

      // Soft glow
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 18);
      g.addColorStop(0, a.hue + "66");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      if (a.kind === "moth") {
        const flap = Math.sin(time * 16 + a.phase) * 4;
        ctx.fillStyle = a.hue;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.ellipse(-5, -2, 6, 3.5 + flap * 0.25, -0.4, 0, Math.PI * 2);
        ctx.ellipse(5, -2, 6, 3.5 + flap * 0.25, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#fff8e0";
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tiny glowing moss-sprite
        ctx.fillStyle = "#194a42";
        ctx.strokeStyle = a.hue;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-2, -1, 1.3, 0, Math.PI * 2);
        ctx.arc(2, -1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw moving spore sentinels with subtle patrol lane lines
    for (const mh of state.movingHazards) {
      ctx.save();
      ctx.strokeStyle = "rgba(199, 155, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(mh.x, mh.min);
      ctx.lineTo(mh.x, mh.max);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(mh.x, mh.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, mh.warning ? "rgba(255, 130, 110, 0.55)" : "rgba(199, 155, 255, 0.35)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mh.warning ? "#582436" : "#2d1d46";
      ctx.strokeStyle = mh.warning ? "#ff9f85" : "#c79bff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer() {
    const p = state.player;
    const isMoving = p.animState === "walk" || p.animState === "run";
    const isRun = p.animState === "run";
    const isInteract = p.animState === "interact";

    // Trail
    for (const t of trail) {
      ctx.fillStyle = `rgba(78, 242, 210, ${t.life * 0.6})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * (t.life / 0.45), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(p.x, p.y);

    // Perspective depth scaling based on vertical position
    const depthScale = 0.93 + (p.y / H) * 0.14;
    ctx.scale(depthScale, depthScale);

    // Ground contact shadow (shrinks with jump height)
    const shadowScale = Math.max(0.45, 1 - p.z / 75);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(0, 13, (isRun ? 14 : 12) * shadowScale, 5.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft headlamp glow
    const glow = ctx.createRadialGradient(0, -4 - p.z, 4, 0, -4 - p.z, isRun ? 62 : 52);
    glow.addColorStop(0, "rgba(245, 210, 142, 0.34)");
    glow.addColorStop(1, "rgba(245, 210, 142, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -4 - p.z, isRun ? 62 : 52, 0, Math.PI * 2);
    ctx.fill();

    // Interaction pulse ring
    if (isInteract) {
      const prog = 1 - Math.max(0, p.interactTimer / 0.38);
      ctx.strokeStyle = `rgba(78, 242, 210, ${1 - prog})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -p.z, 16 + prog * 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bobbing, jump elevation, landing squash/stretch & forward lean
    const bob = p.z > 0 ? 0 : (isMoving ? Math.abs(Math.sin(p.animTime)) * (isRun ? 4.5 : 2.8) : Math.sin(p.animTime) * 1.4);
    const stride = isMoving ? Math.sin(p.animTime) * (isRun ? 7 : 4.5) : 0;
    const lean = isRun ? (p.facingLeft ? -0.14 : 0.14) : 0;

    ctx.translate(0, -bob - p.z);
    ctx.scale(2 - p.squash, p.squash);
    ctx.rotate(lean);
    if (p.facingLeft) ctx.scale(-1, 1);

    // Legs (animated stride)
    ctx.strokeStyle = "#0e1d22";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(-4 - stride, 13);
    ctx.moveTo(4, 6);
    ctx.lineTo(4 + stride, 13);
    ctx.stroke();

    // Backpack brass astrolabe ring
    ctx.fillStyle = "#d9a85b";
    ctx.fillRect(-13, -4, 6, 11);

    // Explorer cloak/body
    ctx.fillStyle = "#1b3b3d";
    ctx.strokeStyle = "#4ef2d2";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, 9);
    ctx.quadraticCurveTo(-8, -5, 0, -7);
    ctx.quadraticCurveTo(8, -5, 9, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hood / head
    ctx.fillStyle = "#13292d";
    ctx.strokeStyle = "#f5d28e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -10, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing visor eye
    ctx.fillStyle = "#4ef2d2";
    ctx.beginPath();
    ctx.arc(4, -10, 3, 0, Math.PI * 2);
    ctx.fill();

    // Reaching arm / lantern on interact or swing when moving
    const armX = isInteract ? 14 : 7 + stride * 0.4;
    const armY = isInteract ? -6 : 1;
    ctx.strokeStyle = "#f5d28e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, -1);
    ctx.lineTo(armX, armY);
    ctx.stroke();

    // Carried Lumen Seed or glowing lantern tip
    ctx.fillStyle = p.carryingSeed ? "#4ef2d2" : "#ffe39b";
    ctx.beginPath();
    ctx.arc(armX + 2, armY, p.carryingSeed ? 5.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    for (const sp of ambientSpores) {
      ctx.fillStyle = `rgba(${sp.color}, ${sp.alpha * (0.6 + 0.4 * Math.sin(time * 2 + sp.phase))})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting() {
    // Soft atmospheric vignette shadow around cavern edges
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.68);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(2, 6, 9, 0.56)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Subtle coral flash on hazard contact
    if (hazardFlash > 0.01) {
      const hf = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.65);
      hf.addColorStop(0, "rgba(255, 90, 75, 0)");
      hf.addColorStop(1, `rgba(255, 90, 75, ${hazardFlash * 0.4})`);
      ctx.fillStyle = hf;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawInteractPrompt() {
    const target = state.nearInteractable || hoverTarget;
    if (!target || mode !== "playing" || paused) return;

    let pos = null;
    let label = "";
    if (target.kind === "node") {
      pos = tileCenter(target.obj.c, target.obj.r);
      if (target.obj.type === "relay") label = "[E / Click] Rotate";
      else if (target.obj.type === "socket" && !target.obj.seeded && state.player.carryingSeed) label = "[E / Click] Plant Seed";
      else return;
    } else if (target.kind === "seed" && !state.player.carryingSeed) {
      pos = tileCenter(target.obj.c, target.obj.r);
      label = "[E / Click] Take Seed";
    } else {
      return;
    }

    const x = pos.x;
    const y = pos.y - 38 + Math.sin(time * 5) * 2.5;
    ctx.save();
    ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = "rgba(8, 18, 22, 0.9)";
    ctx.strokeStyle = "rgba(245, 210, 142, 0.7)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 11, w, 22, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffe39b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  function drawHazards() {
    for (const h of state.hazards) {
      const pos = tileCenter(h.c, h.r);
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + h.c);

      ctx.save();
      ctx.translate(pos.x, pos.y);

      // Glowing warning zone ring
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 34);
      glow.addColorStop(0, `rgba(255, 110, 95, ${0.28 + pulse * 0.16})`);
      glow.addColorStop(1, "rgba(255, 110, 95, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 130, 105, ${0.45 + pulse * 0.3})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 26 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Dormant spore pod bulb (swells during proximity warning)
      const bulbR = h.warning ? 12.5 + Math.sin(time * 16) * 1.5 : 11;
      ctx.fillStyle = h.warning ? "#52212c" : "#3a1b24";
      ctx.strokeStyle = h.warning ? "#ff9f85" : "#ff8570";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, bulbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffb599";
      ctx.beginPath();
      ctx.arc(-3, -3, 2.5, 0, Math.PI * 2);
      ctx.arc(4, 2, 2, 0, Math.PI * 2);
      ctx.fill();

      if (h.warning) {
        ctx.fillStyle = "#ffe39b";
        ctx.font = "700 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", 0, -22 + Math.sin(time * 12) * 2);
      }

      ctx.restore();
    }

    // Draw moving spore sentinels with subtle patrol lane lines
    for (const mh of state.movingHazards) {
      ctx.save();
      ctx.strokeStyle = "rgba(199, 155, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(mh.x, mh.min);
      ctx.lineTo(mh.x, mh.max);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(mh.x, mh.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, mh.warning ? "rgba(255, 130, 110, 0.55)" : "rgba(199, 155, 255, 0.35)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mh.warning ? "#582436" : "#2d1d46";
      ctx.strokeStyle = mh.warning ? "#ff9f85" : "#c79bff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEmpEffects() {
    if (empWave > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(159, 140, 255, ${1 - empWave})`;
      ctx.lineWidth = 4 * (1 - empWave) + 1;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, empWave * W * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (mode === "playing" && !paused && empCountdown <= 3.2 && empCountdown > 0) {
      ctx.save();
      ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
      const label = `⚡ EMP PULSE IN ${Math.ceil(empCountdown)}s`;
      const tw = ctx.measureText(label).width + 22;
      ctx.fillStyle = "rgba(32, 18, 52, 0.88)";
      ctx.strokeStyle = "#b79cff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(W / 2 - tw / 2, 14, tw, 24, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e5d9ff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, W / 2, 26);
      ctx.restore();
    }

    // Draw moving spore sentinels with subtle patrol lane lines
    for (const mh of state.movingHazards) {
      ctx.save();
      ctx.strokeStyle = "rgba(199, 155, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(mh.x, mh.min);
      ctx.lineTo(mh.x, mh.max);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(mh.x, mh.y);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, mh.warning ? "rgba(255, 130, 110, 0.55)" : "rgba(199, 155, 255, 0.35)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mh.warning ? "#582436" : "#2d1d46";
      ctx.strokeStyle = mh.warning ? "#ff9f85" : "#c79bff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    ctx.translate(camX, camY);
    if (camShake > 0.1) {
      ctx.translate((Math.random() - 0.5) * camShake * 1.6, (Math.random() - 0.5) * camShake * 1.6);
    }
    drawBackground();
    drawWalls();
    drawHazards();
    drawGate();
    drawBeams();
    drawNodes();
    drawSeeds();
    drawSpriteAnimals();
    drawPlayer();
    drawParticles();
    drawInteractPrompt();
    drawEmpEffects();
    if (cineWave > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 227, 155, ${1 - cineWave})`;
      ctx.lineWidth = 5 * (1 - cineWave) + 1;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, cineWave * W * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawLighting();
    ctx.restore();
  }

  function syncMuteUI() {
    btnMute.textContent = AudioFX.muted ? "🔇" : "🔊";
    if (btnMenuSound) btnMenuSound.textContent = AudioFX.muted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
    if (settingMuteAll) settingMuteAll.checked = AudioFX.muted;
    AudioFX.updateMusicGain();
  }

  function showMenuPanel(panel) {
    [menuMain, menuInstructions, menuSettings, menuExit].forEach((el) => {
      if (el) el.classList.add("hidden");
    });
    if (panel) panel.classList.remove("hidden");
    AudioFX.rotate();
  }

  function setPaused(next) {
    paused = next;
    if (paused) {
      keys.clear();
      if (overlayPause) overlayPause.classList.add("visible");
    } else {
      if (overlayPause) overlayPause.classList.remove("visible");
    }
    AudioFX.rotate();
  }

  function findTargetAt(mx, my) {
    for (const n of state.nodes) {
      if (n.type !== "relay" && n.type !== "socket") continue;
      const pos = tileCenter(n.c, n.r);
      if (Math.hypot(mx - pos.x, my - pos.y) < 30) {
        return { kind: "node", obj: n };
      }
    }
    for (const s of state.seeds) {
      if (s.carried || s.planted) continue;
      const pos = tileCenter(s.c, s.r);
      if (Math.hypot(mx - pos.x, my - pos.y) < 26 && !state.player.carryingSeed) {
        return { kind: "seed", obj: s };
      }
    }
    return null;
  }

  // Prevent stuck keys when window loses focus
  window.addEventListener("blur", () => keys.clear());

  // Event listeners
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === "KeyM") {
      AudioFX.muted = !AudioFX.muted;
      syncMuteUI();
      return;
    }

    if ((e.code === "Escape" || e.code === "KeyP") && mode === "playing") {
      setPaused(!paused);
      return;
    }

    if (mode !== "playing" || paused) return;

    if (timerDisplayEl) {
      const elapsed = Math.max(0, Math.floor((performance.now() - chamberStartMs) / 1000));
      timerDisplayEl.textContent = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    }

    if (e.code === "Space" || e.code === "KeyE") {
      interact(state.nearInteractable);
    } else if (e.code === "KeyJ" && state.player.z === 0) {
      state.player.vz = 265;
      state.player.squash = 1.24; // takeoff stretch
      AudioFX.pickup();
    } else if (e.code === "KeyR") {
      loadLevel(levelIdx);
      showToast("Chamber Reset");
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener("mousemove", (e) => {
    if (mode !== "playing" || paused) {
      hoverTarget = null;
      canvas.style.cursor = "default";
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    hoverTarget = findTargetAt(mx, my);
    canvas.style.cursor = hoverTarget ? "pointer" : "crosshair";
  });

  canvas.addEventListener("click", (e) => {
    if (mode !== "playing" || paused) return;

    if (timerDisplayEl) {
      const elapsed = Math.max(0, Math.floor((performance.now() - chamberStartMs) / 1000));
      timerDisplayEl.textContent = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    }
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    const target = findTargetAt(mx, my);
    if (target) interact(target);
  });

  if (btnResume) btnResume.addEventListener("click", () => setPaused(false));
  if (btnPauseSettings) {
    btnPauseSettings.addEventListener("click", () => {
      settingsFromPause = true;
      if (overlayPause) overlayPause.classList.remove("visible");
      overlayTitle.classList.add("visible");
      showMenuPanel(menuSettings);
    });
  }
  if (btnPauseRestart) {
    btnPauseRestart.addEventListener("click", () => {
      setPaused(false);
      loadLevel(levelIdx);
      showToast("Chamber Reset");
    });
  }
  if (btnPauseMenu) {
    btnPauseMenu.addEventListener("click", () => {
      setPaused(false);
      mode = "title";
      overlayTitle.classList.add("visible");
      showMenuPanel(menuMain);
    });
  }

  btnStart.addEventListener("click", () => {
    overlayTitle.classList.remove("visible");
    mode = "playing";
    totalRotations = 0;
    startTimeMs = performance.now();
    AudioFX.startAmbience();
    loadLevel(0);
  });

  if (btnNextLevel) {
    btnNextLevel.addEventListener("click", () => {
      if (overlayLevelClear) overlayLevelClear.classList.remove("visible");
      mode = "playing";
      loadLevel(levelIdx + 1);
    });
  }

  btnReplay.addEventListener("click", () => {
    overlayVictory.classList.remove("visible");
    mode = "playing";
    totalRotations = 0;
    startTimeMs = performance.now();
    loadLevel(0);
  });

  btnRestart.addEventListener("click", () => {
    if (mode === "playing") {
      loadLevel(levelIdx);
      showToast("Chamber Reset");
    }
  });

  btnMute.addEventListener("click", () => {
    AudioFX.muted = !AudioFX.muted;
    syncMuteUI();
  });

  if (btnMenuSound) {
    btnMenuSound.addEventListener("click", () => {
      AudioFX.muted = !AudioFX.muted;
      syncMuteUI();
      AudioFX.pickup();
    });
  }
  if (btnInstructions) btnInstructions.addEventListener("click", () => showMenuPanel(menuInstructions));
  if (btnSettings) btnSettings.addEventListener("click", () => showMenuPanel(menuSettings));
  if (btnExit) btnExit.addEventListener("click", () => showMenuPanel(menuExit));
  if (btnBackInst) btnBackInst.addEventListener("click", () => showMenuPanel(menuMain));
  if (btnBackSet) {
    btnBackSet.addEventListener("click", () => {
      if (settingsFromPause) {
        settingsFromPause = false;
        overlayTitle.classList.remove("visible");
        if (overlayPause) overlayPause.classList.add("visible");
      } else {
        showMenuPanel(menuMain);
      }
    });
  }
  if (btnBackExit) btnBackExit.addEventListener("click", () => showMenuPanel(menuMain));

  if (settingMusicVol) {
    settingMusicVol.addEventListener("input", () => {
      musicVolume = Number(settingMusicVol.value) / 100;
      AudioFX.updateMusicGain();
    });
  }
  if (settingSfxVol) {
    settingSfxVol.addEventListener("input", () => {
      sfxVolume = Number(settingSfxVol.value) / 100;
    });
  }
  if (settingMuteAll) {
    settingMuteAll.addEventListener("change", () => {
      AudioFX.muted = settingMuteAll.checked;
      syncMuteUI();
    });
  }
  if (settingSprint) {
    settingSprint.addEventListener("change", () => {
      sprintEnabled = settingSprint.checked;
    });
  }

  // Boot
  loadLevel(0, true);

  // =========================================================
  // Magical 3D-Style Interactive Astrolabe
  // =========================================================
  const ASTRO_TARGETS = [
    { name: "Mycelium Crown", bearings: [-Math.PI / 2, -Math.PI / 2 + 0.65, -Math.PI / 2 - 0.65] },
    { name: "Twin Spore Axis", bearings: [Math.PI / 2, -Math.PI / 4, (3 * Math.PI) / 4] },
  ];

  const astrolabe = {
    open: false,
    solved: false,
    targetIdx: 0,
    completed: [false, false],
    dragRing: -1,
    lastAngle: 0,
    rings: [
      { r: 108, tilt: 0.42, angle: 1.6, target: ASTRO_TARGETS[0].bearings[0], color: "#d9a85b", aligned: false },
      { r: 76, tilt: 0.58, angle: -2.2, target: ASTRO_TARGETS[0].bearings[1], color: "#4ef2d2", aligned: false },
      { r: 46, tilt: 0.72, angle: 0.8, target: ASTRO_TARGETS[0].bearings[2], color: "#ffe39b", aligned: false },
    ],
  };

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function updateAstrolabeAlignment() {
    let count = 0;
    for (const ring of astrolabe.rings) {
      const diff = Math.abs(normAngle(ring.angle - ring.target));
      ring.aligned = diff < 0.24;
      if (ring.aligned) count++;
    }
    const curName = ASTRO_TARGETS[astrolabe.targetIdx].name;
    const labelA = astrolabe.completed[0] ? "A:✓" : "A:○";
    const labelB = astrolabe.completed[1] ? "B:✓" : "B:○";

    if (count === 3 && !astrolabe.solved) {
      astrolabe.solved = true;
      astrolabe.completed[astrolabe.targetIdx] = true;
      AudioFX.gateOpen();
      const bothDone = astrolabe.completed[0] && astrolabe.completed[1];
      showToast(bothDone ? "✦ Dual-Target Astrolabe Mastered!" : `${curName} Locked!`);
    } else if (count < 3) {
      astrolabe.solved = false;
    }

    if (astroStatusEl) {
      if (count === 3) {
        astroStatusEl.textContent = `✦ ${curName} Locked! (${labelA}  ${labelB})`;
        astroStatusEl.style.color = "#ffe39b";
      } else if (count === 0) {
        astroStatusEl.textContent = `${curName}: misaligned (0/3) • ${labelA}  ${labelB}`;
        astroStatusEl.style.color = "#ffb38a";
      } else {
        astroStatusEl.textContent = `${curName}: ${count}/3 locked • ${labelA}  ${labelB}`;
        astroStatusEl.style.color = "#4ef2d2";
      }
    }
  }

  function drawAstrolabe() {
    if (!astrolabe.open || !astroCtx) return;
    const w = astroCanvas.width;
    const h = astroCanvas.height;
    const cx = w / 2;
    const cy = h / 2;

    astroCtx.clearRect(0, 0, w, h);

    // Subtle background starfield
    astroCtx.fillStyle = "rgba(255, 240, 200, 0.35)";
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 73) % (w - 20)) + 10;
      const sy = ((i * 47) % (h - 20)) + 10;
      astroCtx.beginPath();
      astroCtx.arc(sx, sy, 1 + (i % 2) * 0.6, 0, Math.PI * 2);
      astroCtx.fill();
    }

    // Golden meridian target line
    astroCtx.save();
    astroCtx.strokeStyle = astrolabe.solved ? "#ffe39b" : "rgba(245, 210, 142, 0.45)";
    astroCtx.lineWidth = astrolabe.solved ? 2.5 : 1.5;
    astroCtx.setLineDash([4, 4]);
    astroCtx.beginPath();
    astroCtx.moveTo(cx, cy - 128);
    astroCtx.lineTo(cx, cy + 128);
    astroCtx.stroke();
    astroCtx.setLineDash([]);

    // Top meridian pointer triangle
    astroCtx.fillStyle = "#ffe39b";
    astroCtx.beginPath();
    astroCtx.moveTo(cx, cy - 122);
    astroCtx.lineTo(cx - 7, cy - 134);
    astroCtx.lineTo(cx + 7, cy - 134);
    astroCtx.closePath();
    astroCtx.fill();
    astroCtx.restore();

    // Draw ghost target markers & current star positions for constellation lines
    const targetPts = [];
    const currentPts = [];
    astrolabe.rings.forEach((ring, i) => {
      const wobble = Math.sin(time * (0.9 + i * 0.25) + i) * 0.04;
      const ry = ring.r * (ring.tilt + wobble);
      targetPts.push({ x: cx + Math.cos(ring.target) * ring.r, y: cy + Math.sin(ring.target) * ry });
      currentPts.push({ x: cx + Math.cos(ring.angle) * ring.r, y: cy + Math.sin(ring.angle) * ry, aligned: ring.aligned });
    });

    // Ghost target constellation outline
    astroCtx.save();
    astroCtx.strokeStyle = "rgba(255, 227, 155, 0.22)";
    astroCtx.lineWidth = 1.5;
    astroCtx.setLineDash([4, 5]);
    astroCtx.beginPath();
    targetPts.forEach((pt, i) => (i === 0 ? astroCtx.moveTo(pt.x, pt.y) : astroCtx.lineTo(pt.x, pt.y)));
    astroCtx.closePath();
    astroCtx.stroke();
    astroCtx.setLineDash([]);
    targetPts.forEach((pt) => {
      astroCtx.strokeStyle = "rgba(255, 227, 155, 0.55)";
      astroCtx.lineWidth = 1.5;
      astroCtx.beginPath();
      astroCtx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      astroCtx.stroke();
    });

    // Live constellation connection lines between the 3 orbiting stars
    astroCtx.strokeStyle = astrolabe.solved ? "#ffe39b" : "rgba(78, 242, 210, 0.55)";
    astroCtx.lineWidth = astrolabe.solved ? 3 : 1.8;
    astroCtx.shadowColor = astrolabe.solved ? "#ffe39b" : "#4ef2d2";
    astroCtx.shadowBlur = astrolabe.solved ? 16 : 6;
    if (!astrolabe.solved) astroCtx.setLineDash([6, 4]);
    astroCtx.beginPath();
    currentPts.forEach((pt, i) => (i === 0 ? astroCtx.moveTo(pt.x, pt.y) : astroCtx.lineTo(pt.x, pt.y)));
    astroCtx.closePath();
    astroCtx.stroke();
    astroCtx.restore();

    // Draw 3D-tilted altitude rings
    astrolabe.rings.forEach((ring, i) => {
      astroCtx.save();
      astroCtx.translate(cx, cy);
      const wobble = Math.sin(time * (0.9 + i * 0.25) + i) * 0.04;
      const ry = ring.r * (ring.tilt + wobble);

      // Ring shadow/glow
      astroCtx.strokeStyle = ring.aligned ? "rgba(255, 227, 155, 0.85)" : ring.color;
      astroCtx.lineWidth = ring.aligned ? 4 : 3;
      astroCtx.shadowColor = ring.aligned ? "#ffe39b" : ring.color;
      astroCtx.shadowBlur = ring.aligned ? 14 : 6;
      astroCtx.beginPath();
      astroCtx.ellipse(0, 0, ring.r, ry, 0, 0, Math.PI * 2);
      astroCtx.stroke();
      astroCtx.shadowBlur = 0;

      // Degree tick marks around ellipse
      astroCtx.strokeStyle = "rgba(245, 210, 142, 0.35)";
      astroCtx.lineWidth = 1;
      for (let t = 0; t < 12; t++) {
        const a = ring.angle + (t * Math.PI * 2) / 12;
        const x1 = Math.cos(a) * (ring.r - 4);
        const y1 = Math.sin(a) * (ry - 3);
        const x2 = Math.cos(a) * (ring.r + 4);
        const y2 = Math.sin(a) * (ry + 3);
        astroCtx.beginPath();
        astroCtx.moveTo(x1, y1);
        astroCtx.lineTo(x2, y2);
        astroCtx.stroke();
      }

      // Orbiting star indicator
      const sx = Math.cos(ring.angle) * ring.r;
      const sy = Math.sin(ring.angle) * ry;
      astroCtx.fillStyle = ring.aligned ? "#ffe39b" : "#4ef2d2";
      astroCtx.shadowColor = ring.aligned ? "#ffe39b" : "#4ef2d2";
      astroCtx.shadowBlur = 12;
      astroCtx.beginPath();
      astroCtx.arc(sx, sy, ring.aligned ? 8 : 6.5, 0, Math.PI * 2);
      astroCtx.fill();
      astroCtx.shadowBlur = 0;

      astroCtx.fillStyle = "#ffffff";
      astroCtx.beginPath();
      astroCtx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      astroCtx.fill();
      astroCtx.restore();
    });

    // Center brass core
    astroCtx.save();
    astroCtx.translate(cx, cy);
    const coreGlow = astroCtx.createRadialGradient(0, 0, 2, 0, 0, 22);
    coreGlow.addColorStop(0, astrolabe.solved ? "#ffe39b" : "#4ef2d2");
    coreGlow.addColorStop(1, "rgba(0,0,0,0)");
    astroCtx.fillStyle = coreGlow;
    astroCtx.beginPath();
    astroCtx.arc(0, 0, 22, 0, Math.PI * 2);
    astroCtx.fill();
    astroCtx.fillStyle = "#162a30";
    astroCtx.strokeStyle = "#f5d28e";
    astroCtx.lineWidth = 2;
    astroCtx.beginPath();
    astroCtx.arc(0, 0, 9, 0, Math.PI * 2);
    astroCtx.fill();
    astroCtx.stroke();
    astroCtx.restore();
  }

  function setAstrolabeOpen(open) {
    astrolabe.open = open;
    if (overlayAstrolabe) overlayAstrolabe.classList.toggle("visible", open);
    if (open) {
      keys.clear();
      updateAstrolabeAlignment();
    }
    AudioFX.rotate();
  }

  if (btnAstrolabe) btnAstrolabe.addEventListener("click", () => setAstrolabeOpen(!astrolabe.open));
  if (btnAstroClose) btnAstroClose.addEventListener("click", () => setAstrolabeOpen(false));
  if (btnAstroTarget) {
    btnAstroTarget.addEventListener("click", () => {
      astrolabe.targetIdx = (astrolabe.targetIdx + 1) % ASTRO_TARGETS.length;
      const t = ASTRO_TARGETS[astrolabe.targetIdx];
      astrolabe.rings.forEach((ring, i) => {
        ring.target = t.bearings[i];
      });
      astrolabe.solved = false;
      btnAstroTarget.textContent = `⇄ Target ${astrolabe.targetIdx === 0 ? "A" : "B"}`;
      AudioFX.rotate();
      updateAstrolabeAlignment();
    });
  }
  if (btnAstroReset) {
    btnAstroReset.addEventListener("click", () => {
      astrolabe.rings.forEach((ring) => {
        ring.angle = (Math.random() - 0.5) * Math.PI * 2;
      });
      astrolabe.solved = false;
      AudioFX.rotate();
      updateAstrolabeAlignment();
    });
  }
  if (btnAstroSwitch) {
    btnAstroSwitch.addEventListener("click", () => {
      const targetRing = astrolabe.rings.find((r) => !r.aligned) || astrolabe.rings[0];
      targetRing.angle = targetRing.target;
      AudioFX.pickup();
      updateAstrolabeAlignment();
    });
  }

  if (astroCanvas) {
    const getPos = (e) => {
      const rect = astroCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * astroCanvas.width - astroCanvas.width / 2,
        y: ((e.clientY - rect.top) / rect.height) * astroCanvas.height - astroCanvas.height / 2,
      };
    };

    astroCanvas.addEventListener("pointerdown", (e) => {
      const p = getPos(e);
      let best = -1;
      let bestDiff = 26;
      astrolabe.rings.forEach((ring, i) => {
        const d = Math.hypot(p.x, p.y / ring.tilt);
        const diff = Math.abs(d - ring.r);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = i;
        }
      });
      if (best >= 0) {
        astrolabe.dragRing = best;
        astrolabe.lastAngle = Math.atan2(p.y / astrolabe.rings[best].tilt, p.x);
        astroCanvas.setPointerCapture(e.pointerId);
        AudioFX.rotate();
      }
    });

    astroCanvas.addEventListener("pointermove", (e) => {
      if (astrolabe.dragRing < 0) return;
      const p = getPos(e);
      const ring = astrolabe.rings[astrolabe.dragRing];
      const ang = Math.atan2(p.y / ring.tilt, p.x);
      ring.angle += normAngle(ang - astrolabe.lastAngle);
      astrolabe.lastAngle = ang;
      updateAstrolabeAlignment();
    });

    astroCanvas.addEventListener("pointerup", () => {
      astrolabe.dragRing = -1;
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.code === "Tab") {
      e.preventDefault();
      setAstrolabeOpen(!astrolabe.open);
    }
  });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    drawAstrolabe();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
