/**
 * 多生态 Web Audio 合成引擎 + 原版魔改奶龙大笑音频预加载
 * - 海滩模式（crab）：动态海浪白噪音 + 吐泡泡 + 咔哒夹钳 + 刨沙声
 * - 森林模式（bird）：柔和林风树叶沙沙 + 远方清脆鸟鸣 / 月夜虫鸣 + 奶鸟咕咕啾啾 + 笃笃啄米 + 扑棱短翅 + 胖肚皮啪叽落地声
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.oceanGain = null;
    this.oceanFilter = null;
    this.forestGain = null;
    this.forestFilter = null;
    this.savannaGain = null;
    this.savannaFilter = null;

    this.enabled = false;
    this.isNight = false;
    this.habitat = "crab"; // "crab" | "bird" | "elephant"
    this.duckFactor = 1;
    this.masterVolume = 0.72;
    this.lastNonZeroVolume = 0.72;
    try {
      const storedVolume = localStorage.getItem("nai_world_volume_v1");
      const savedVol = storedVolume === null ? NaN : Number(storedVolume);
      if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
        this.masterVolume = savedVol;
        if (savedVol > 0.05) this.lastNonZeroVolume = savedVol;
      }
    } catch {
      // ignore storage errors
    }

    // 自然环境点缀音定时器（林间鸟鸣 / 草原夜虫）
    this.forestAmbienceTimer = 1.6;
    this.savannaAmbienceTimer = 2.4;
    this.teaRainTimer = 0;

    this.customLaughBuffer = null;
    this.customLaughUrl = null;
    this.rawLaughBytes = null;
    this.prefetchPromise = null;
    this.activeLaughSource = null;
    this.activeHtmlAudio = null;
    this._clipRawBytes = new Map();
    this._clipBuffers = new Map();
    this._clipPrefetch = new Map();
    this._activeClipHandles = new Set();
    this._snakeBgm = null;
    this._snakeBgmGain = null;
    this._snakeBgmActive = false;
  }

  _ensurePrefetchLaughAudio() {
    if (!this.prefetchPromise) {
      this.prefetchPromise = this._prefetchCustomLaughAudio();
    }
    return this.prefetchPromise;
  }

  async _prefetchCustomLaughAudio() {
    const candidates = [
      "assets/audio/nailong-laugh.mp3",
      encodeURI("assets/audio/奶龙笑.mp3"),
      "assets/audio/nailong-laugh.wav",
      "assets/audio/nailong-laugh.ogg",
      "assets/audio/nailong-laugh.m4a",
    ];
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        if (arr.byteLength < 256) continue;
        this.rawLaughBytes = arr;
        this.customLaughUrl = url;
        return;
      } catch {
        // 尝试下一个候选文件
      }
    }
  }

  async _decodeCustomLaughIfReady() {
    if (this.customLaughBuffer || !this.ctx) return;
    await this._ensurePrefetchLaughAudio();
    if (!this.rawLaughBytes || this.customLaughBuffer) return;
    try {
      this.customLaughBuffer = await this.ctx.decodeAudioData(this.rawLaughBytes.slice(0));
    } catch {
      // 使用 HTMLAudioElement 兜底
    }
  }

  async ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      if (!this.sceneAudio) this._setupAmbientLoops();
    }

    if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }

    // 首次手势也可能是切换物种，让切换先决定是否需要通用笑声。
    if (this.habitatWarmed) setTimeout(() => {
      if (this.habitatWarmed) this._decodeCustomLaughIfReady();
    }, 100);
    this._decodePrefetchedClips();
    this._syncSnakeBgm();
    return true;
  }

  _setupAmbientLoops() {
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 4;
    const noiseBuf = this.ctx.createBuffer(2, len, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.048;
        b6 = white * 0.115926;
      }
    }

    // 1. 海滩海浪通道
    this.noiseBuffer = noiseBuf;
    const oceanSrc = this.ctx.createBufferSource();
    oceanSrc.buffer = noiseBuf;
    oceanSrc.loop = true;

    const oceanFilter = this.ctx.createBiquadFilter();
    oceanFilter.type = "lowpass";
    oceanFilter.frequency.value = 460;
    oceanFilter.Q.value = 0.7;

    const oceanGain = this.ctx.createGain();
    oceanGain.gain.value = 0.0001;

    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(this.masterGain);
    oceanSrc.start();

    this.oceanFilter = oceanFilter;
    this.oceanGain = oceanGain;

    // 2. 森林微风吹拂树叶通道
    const forestSrc = this.ctx.createBufferSource();
    forestSrc.buffer = noiseBuf;
    forestSrc.loop = true;

    const forestFilter = this.ctx.createBiquadFilter();
    forestFilter.type = "bandpass";
    forestFilter.frequency.value = 780;
    forestFilter.Q.value = 0.65;

    const forestGain = this.ctx.createGain();
    forestGain.gain.value = 0.0001;

    forestSrc.connect(forestFilter);
    forestFilter.connect(forestGain);
    forestGain.connect(this.masterGain);
    forestSrc.start();

    this.forestFilter = forestFilter;
    this.forestGain = forestGain;

    // 3. 稀树草原辽阔暖风通道
    const savSrc = this.ctx.createBufferSource();
    savSrc.buffer = noiseBuf;
    savSrc.loop = true;

    const savFilter = this.ctx.createBiquadFilter();
    savFilter.type = "lowpass";
    savFilter.frequency.value = 340;
    savFilter.Q.value = 0.85;

    const savGain = this.ctx.createGain();
    savGain.gain.value = 0.0001;

    savSrc.connect(savFilter);
    savFilter.connect(savGain);
    savGain.connect(this.masterGain);
    savSrc.start();

    this.savannaFilter = savFilter;
    this.savannaGain = savGain;
  }

  async setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled) {
      if (this.masterVolume <= 0.01) {
        this.masterVolume = Math.max(0.35, this.lastNonZeroVolume || 0.72);
      }
      const ok = await this.ensureContext();
      if (!ok) {
        this.enabled = false;
        return false;
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.masterVolume * 0.9), now, 0.08);
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      if (this.activeHtmlAudio) {
        try {
          this.activeHtmlAudio.volume = 0;
        } catch {
          // ignore
        }
      }
    }
    return this.enabled;
  }

  async setVolume(vol01) {
    const v = Math.max(0, Math.min(1, Number(vol01) || 0));
    this.masterVolume = v;
    if (v > 0.02) this.lastNonZeroVolume = v;
    try {
      localStorage.setItem("nai_world_volume_v1", String(v));
    } catch {
      // ignore
    }
    if (v <= 0.005) {
      await this.setEnabled(false);
      return false;
    }
    const ok = await this.ensureContext();
    if (!ok) return false;
    this.enabled = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, v * 0.9), now, 0.04);
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.volume = Math.max(0.02, Math.min(1, v * 0.42));
      } catch {
        // ignore
      }
    }
    return true;
  }

  getVolume() {
    return this.enabled ? this.masterVolume : 0;
  }

  setHabitat(habitat, sceneAudio = false) {
    // 全景地图自带环境声。首次手势不重复合成主场景噪声，离开旧场景时淡出。
    this.sceneAudio = sceneAudio;
    this.habitatWarmed = false;
    if (sceneAudio && this.oceanGain) {
      for (const gain of [this.oceanGain, this.forestGain, this.savannaGain]) {
        gain.gain.setTargetAtTime(0, this.ctx.currentTime, .04);
      }
    } else if (!sceneAudio && this.ctx && !this.oceanGain) {
      this._setupAmbientLoops();
    }
    this.habitat = habitat;
  }

  preloadHabitat(habitat) {
    this.habitatWarmed = true;
    this._decodeCustomLaughIfReady();
    if (habitat === "crab") {
      this.preloadAudioClip("assets/audio/crab-scream.mp3");
    } else if (habitat === "shrimp") {
      this.preloadAudioClip("assets/audio/shrimp-scream.mp3");
    } else if (habitat === "elephant") {
      this.preloadAudioClip("assets/audio/elephant-spray.mp3");
    } else if (habitat === "penguin") {
      this.preloadAudioClip("assets/audio/crab-scream.mp3");
      this.preloadAudioClip("assets/audio/quest-ball-bonk.mp3");
    } else if (habitat === "pterosaur") {
      this.preloadAudioClip("assets/audio/crab-scream.mp3");
      this.preloadAudioClip("assets/audio/quest-ball-bonk.mp3");
    } else if (habitat === "capybara") {
      this.preloadAudioClip("assets/audio/nailong-laugh.mp3");
    } else if (habitat === "snake") {
      this.preloadAudioClip("assets/audio/nailong-laugh.mp3");
    } else if (habitat === "teabag") {
      this.preloadAudioClip("assets/audio/quest-tomato-hit.mp3?v=2.3.1");
      this.preloadAudioClip("assets/audio/crab-scream.mp3");
      this.preloadAudioClip("assets/audio/teabag-pour.mp3");
    }
  }

  setNightMode(isNight) {
    this.isNight = isNight;
  }

  setDuck(factor) {
    this.duckFactor = factor;
  }

  /** 每帧平滑更新当前生态白噪音（海浪 ↔ 森林风声鸟鸣 ↔ 稀树草原暖风自动交叉淡入淡出） */
  updateAmbience(dt, phaseMetric = 0.5) {
    if (!this.ctx || !this.enabled || !this.oceanGain || !this.forestGain || !this.savannaGain) return;
    const now = this.ctx.currentTime;
    const nightScale = this.isNight ? 0.68 : 1.0;

    if (this.habitat === "crab" || this.habitat === "shrimp") {
      const isTank = this.habitat === "shrimp";
      const freq = (isTank ? 220 + phaseMetric * 180 : 240 + phaseMetric * 540) * (this.isNight ? 0.78 : 1.0);
      const vol = (isTank ? 0.085 + phaseMetric * 0.045 : 0.14 + phaseMetric * 0.2) * nightScale * this.duckFactor;
      this.oceanFilter.frequency.setTargetAtTime(freq, now, 0.15);
      this.oceanGain.gain.setTargetAtTime(Math.max(0.0001, vol), now, 0.14);
      this.forestGain.gain.setTargetAtTime(0.0001, now, 0.18);
      this.savannaGain.gain.setTargetAtTime(0.0001, now, 0.18);
    } else if (this.habitat === "pterosaur") {
      // 白垩纪火山海崖：高空海风 + 远处柔和拍岸海浪
      const waveFreq = (260 + phaseMetric * 320) * (this.isNight ? 0.76 : 1.0);
      const waveVol = (0.075 + phaseMetric * 0.055) * nightScale * this.duckFactor;
      const windFreq = (520 + phaseMetric * 420) * (this.isNight ? 0.78 : 1.0);
      const windVol = (0.055 + phaseMetric * 0.045) * nightScale * this.duckFactor;
      this.oceanFilter.frequency.setTargetAtTime(waveFreq, now, 0.18);
      this.oceanGain.gain.setTargetAtTime(Math.max(0.0001, waveVol), now, 0.18);
      this.forestFilter.frequency.setTargetAtTime(windFreq, now, 0.2);
      this.forestGain.gain.setTargetAtTime(Math.max(0.0001, windVol), now, 0.2);
      this.savannaGain.gain.setTargetAtTime(0.0001, now, 0.18);
    } else if (this.habitat === "turtle") {
      // 阳光林间溪流：潺潺浅水声 + 柔和林风（夜晚附虫鸣）
      const streamFreq = (320 + phaseMetric * 220) * (this.isNight ? 0.8 : 1.0);
      const streamVol = (0.072 + phaseMetric * 0.036) * nightScale * this.duckFactor;
      const windFreq = (540 + phaseMetric * 240) * (this.isNight ? 0.74 : 1.0);
      const windVol = (0.048 + phaseMetric * 0.028) * nightScale * this.duckFactor;
      this.oceanFilter.frequency.setTargetAtTime(streamFreq, now, 0.2);
      this.oceanGain.gain.setTargetAtTime(Math.max(0.0001, streamVol), now, 0.2);
      this.forestFilter.frequency.setTargetAtTime(windFreq, now, 0.2);
      this.forestGain.gain.setTargetAtTime(Math.max(0.0001, windVol), now, 0.2);
      this.savannaGain.gain.setTargetAtTime(0.0001, now, 0.18);
    } else if (this.habitat === "capybara") {
      // 日式露天柚子温泉：温润竹泉水声 + 柔和林风（夜晚附轻柔虫鸣，白天偶发惊鹿竹敲声）
      const streamFreq = (380 + phaseMetric * 180) * (this.isNight ? 0.82 : 1.0);
      const streamVol = (0.075 + phaseMetric * 0.025) * nightScale * this.duckFactor;
      const windFreq = (480 + phaseMetric * 160) * (this.isNight ? 0.76 : 1.0);
      const windVol = (0.03 + phaseMetric * 0.015) * nightScale * this.duckFactor;
      this.oceanFilter.frequency.setTargetAtTime(streamFreq, now, 0.2);
      this.oceanGain.gain.setTargetAtTime(Math.max(0.0001, streamVol), now, 0.2);
      this.forestFilter.frequency.setTargetAtTime(windFreq, now, 0.22);
      this.forestGain.gain.setTargetAtTime(Math.max(0.0001, windVol), now, 0.22);
      this.savannaGain.gain.setTargetAtTime(0.0001, now, 0.18);
      if (this.duckFactor > 0.5) {
        this.forestAmbienceTimer -= dt;
        if (this.forestAmbienceTimer <= 0) {
          if (this.isNight) {
            this._playDistantCricket();
            this.forestAmbienceTimer = 3.2 + Math.random() * 4.0;
          } else {
            this._playBambooKnock();
            this.forestAmbienceTimer = 6.5 + Math.random() * 6.5;
          }
        }
      }
    } else if (this.habitat === "snake") {
      // 暖阳竹林苔石：柔和穿林竹风 + 白昼轻竹敲 / 月夜虫鸣
      const windFreq = (520 + phaseMetric * 210) * (this.isNight ? 0.74 : 1.0);
      const windVol = (0.048 + phaseMetric * 0.025) * nightScale * this.duckFactor;
      this.oceanGain.gain.setTargetAtTime(0.0001, now, 0.2);
      this.forestFilter.frequency.setTargetAtTime(windFreq, now, 0.22);
      this.forestGain.gain.setTargetAtTime(Math.max(0.0001, windVol), now, 0.22);
      this.savannaGain.gain.setTargetAtTime(0.0001, now, 0.2);
      if (this.duckFactor > 0.5) {
        this.forestAmbienceTimer -= dt;
        if (this.forestAmbienceTimer <= 0) {
          if (this.isNight) {
            this._playDistantCricket();
            this.forestAmbienceTimer = 3.0 + Math.random() * 3.8;
          } else {
            this._playBambooKnock();
            this.forestAmbienceTimer = 6.0 + Math.random() * 6.0;
          }
        }
      }
    } else if (this.habitat === "teabag" && this.isNight) {
      // 沿用环境声通道铺出远雨，近处檐雨用短促、不规则的滴答声。
      const rain = (.105 + .012 * Math.sin(now * 1.3)) * this.duckFactor;
      this.oceanFilter.frequency.setTargetAtTime(520, now, .2);
      this.oceanGain.gain.setTargetAtTime(rain * .32, now, .2);
      this.forestFilter.frequency.setTargetAtTime(2150, now, .2);
      this.forestGain.gain.setTargetAtTime(rain, now, .2);
      this.savannaGain.gain.setTargetAtTime(.0001, now, .2);
      this.teaRainTimer -= dt;
      if (this.teaRainTimer <= 0) {
        this.teaRainTimer = .025 + Math.random() * .125;
        this._teaTexture(Math.random() * 3, .018 + Math.random() * .048, 1,
          rain * (.8 + Math.random() * 3), 800 + Math.random() * 3200, false);
      }
    } else if (this.habitat === "egg" || this.habitat === "teabag" || this.habitat === "lamp" || this.habitat === "panda") {
      // 温暖室内窗边氛围：极轻柔的窗外微风与静谧暖意
      const windFreq = (420 + phaseMetric * 160) * (this.isNight ? 0.72 : 1.0);
      const windVol = (this.habitat === "egg" ? 0.032 + phaseMetric * 0.018 : 0.026) * nightScale * this.duckFactor;
      this.oceanGain.gain.setTargetAtTime(0.0001, now, 0.2);
      this.forestFilter.frequency.setTargetAtTime(windFreq, now, 0.22);
      this.forestGain.gain.setTargetAtTime(Math.max(0.0001, windVol), now, 0.22);
      this.savannaGain.gain.setTargetAtTime(0.0001, now, 0.2);
      if (this.duckFactor > 0.5 && this.isNight) {
        this.forestAmbienceTimer -= dt;
        if (this.forestAmbienceTimer <= 0) {
          this._playDistantCricket();
          this.forestAmbienceTimer = 3.0 + Math.random() * 3.8;
        }
      }
    } else if (this.habitat === "bird" || this.habitat === "rabbit" || this.habitat === "cat" || this.habitat === "dog" || this.habitat === "penguin") {
      const breezeFreq = (this.habitat === "penguin" ? 720 : this.habitat === "cat" ? 460 : this.habitat === "dog" ? 600 : this.habitat === "rabbit" ? 640 : 560) + phaseMetric * 340;
      const breezeVol = (this.habitat === "penguin" ? 0.062 : this.habitat === "cat" ? 0.048 : 0.068 + phaseMetric * 0.045) * nightScale * this.duckFactor;
      this.forestFilter.frequency.setTargetAtTime(breezeFreq * (this.isNight ? 0.72 : 1.0), now, 0.22);
      this.forestGain.gain.setTargetAtTime(Math.max(0.0001, breezeVol), now, 0.18);
      this.oceanGain.gain.setTargetAtTime(0.0001, now, 0.18);
      this.savannaGain.gain.setTargetAtTime(0.0001, now, 0.18);

      if (this.duckFactor > 0.5) {
        this.forestAmbienceTimer -= dt;
        if (this.forestAmbienceTimer <= 0) {
          if (this.isNight) {
            this._playDistantCricket();
            this.forestAmbienceTimer = 2.6 + Math.random() * 3.4;
          } else {
            this._playDistantForestBird();
            this.forestAmbienceTimer = this.habitat === "rabbit" ? 4.4 + Math.random() * 5.0 : 3.2 + Math.random() * 4.5;
          }
        }
      }
    } else {
      // 东非稀树草原暖风（低沉开阔，伴随夜空轻柔虫鸣）
      const savFreq = (220 + phaseMetric * 280) * (this.isNight ? 0.75 : 1.0);
      const savVol = (0.11 + phaseMetric * 0.07) * nightScale * this.duckFactor;
      this.savannaFilter.frequency.setTargetAtTime(savFreq, now, 0.24);
      this.savannaGain.gain.setTargetAtTime(Math.max(0.0001, savVol), now, 0.18);
      this.oceanGain.gain.setTargetAtTime(0.0001, now, 0.18);
      this.forestGain.gain.setTargetAtTime(0.0001, now, 0.18);

      if (this.duckFactor > 0.5 && this.isNight) {
        this.savannaAmbienceTimer -= dt;
        if (this.savannaAmbienceTimer <= 0) {
          this._playDistantCricket();
          this.savannaAmbienceTimer = 3.4 + Math.random() * 4.2;
        }
      }
    }
  }

  _playDistantForestBird() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const base = 2100 + Math.random() * 900;
    const notes = Math.random() > 0.45 ? [0, 0.13] : [0, 0.11, 0.24];
    notes.forEach((off, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      const f0 = base * (i % 2 === 0 ? 1 : 1.18);
      osc.frequency.setValueAtTime(f0, now + off);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, now + off + 0.045);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.94, now + off + 0.095);

      gain.gain.setValueAtTime(0.0001, now + off);
      gain.gain.linearRampToValueAtTime(0.022 * this.duckFactor, now + off + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.11);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.12);
    });
  }

  _playDistantCricket() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 4150 + Math.random() * 140;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.012 * this.duckFactor, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.048);
    }
  }

  // === 奶蟹音效 ===

  playSquish(intensity = 0.6) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    const base = 180 + Math.random() * 45;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playBubble() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    const startF = 380 + Math.random() * 240;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.25, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  /** 大海啸奔涌轰鸣与拍岸浪花音效 */
  playTsunamiRoar() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 2.6;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.2 + white * 0.25;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.72);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.38, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur);
  }

  playClack() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);

    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.03), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.22));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1850;
    bp.Q.value = 2.4;
    const nGain = this.ctx.createGain();
    nGain.gain.value = 0.22;
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  playSandShuffle(duration = 0.28) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env * 0.6;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.linearRampToValueAtTime(900, now + duration);
    bp.Q.value = 1.1;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.14;
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  /** 奶蟹横行爬动时的清脆“咔咔”小步声 */
  playCrabStep() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.042].forEach((off, idx) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      const base = (idx === 0 ? 1150 : 1380) + Math.random() * 240;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.022);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.055, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.03);
    });
  }

  // === 奶鸟专属音效 ===

  /** 引导奶鸟蹦跳时的欢快“叽叽喳喳”清脆连鸣 */
  playBirdChatter() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const count = 2 + (Math.random() > 0.45 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const t = now + i * (0.095 + Math.random() * 0.025);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      const f = 1320 + i * 160 + Math.random() * 220;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.38, t + 0.032);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.072);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.088, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.078);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.085);
    }
  }

  /** 奶鸟软萌咕咕/啾啾叫声 */
  playBirdChirp(happy = true) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    if (happy) {
      const f = 760 + Math.random() * 180;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.42, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, now + 0.12);
    } else {
      const f = 1150 + Math.random() * 200;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.55, now + 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 0.85, now + 0.1);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(happy ? 0.095 : 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /** 清脆“笃！”啄米声 */
  playBirdPeck() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    const startF = 1280 + Math.random() * 260;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.032);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  /** 小米撒落青苔的轻盈颗粒声 */
  playSeedDrop() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * (0.025 + Math.random() * 0.02);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1600 + Math.random() * 700, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.024);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.032);
    }
  }

  /** 短翅膀疯狂扑棱空气声 */
  playWingFlap() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.value = 520 + Math.random() * 160;
    lp.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.22;
    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  /** 起飞失败重重“啪叽”掉回青苔的软糯闷响 */
  playThud() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playChickenPoke() {
    if (!this.ctx || !this.enabled) return;
    const when = this.ctx.currentTime;
    const tap = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    tap.frequency.setValueAtTime(315, when);
    tap.frequency.exponentialRampToValueAtTime(118, when + 0.063);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(0.20, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.075);
    tap.connect(gain);
    gain.connect(this.masterGain);
    tap.start(when);
    tap.stop(when + 0.082);
  }

  // === 奶象专属音效 ===

  /** 奶象软糯沉稳的“咚”重步落地声 */
  playElephantStep() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    const startF = 96 + Math.random() * 14;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.13);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** 揉大耳朵时憨厚温柔的小象低沉“呜噜~”共鸣 */
  playElephantRumble() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(118 + Math.random() * 16, now);
    osc.frequency.linearRampToValueAtTime(98, now + 0.34);

    lfo.frequency.value = 18;
    lfoGain.gain.value = 10;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = "lowpass";
    filter.frequency.value = 280;
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.38);
    lfo.stop(now + 0.38);
  }

  /** 戳胖屁股受惊时滑稽的“噗——叭！”小号象鸣 */
  playElephantTrumpet() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc2.type = "square";

    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.32);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.44);

    osc2.frequency.setValueAtTime(244, now);
    osc2.frequency.exponentialRampToValueAtTime(598, now + 0.14);
    osc2.frequency.exponentialRampToValueAtTime(315, now + 0.44);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.linearRampToValueAtTime(1450, now + 0.18);
    filter.Q.value = 2.6;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.48);
    osc2.stop(now + 0.48);
  }

  /** 吃香蕉“吧唧吧唧”咀嚼声 */
  playMunch() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.13, 0.26].forEach((off) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340 + Math.random() * 80, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.065);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  /** 长鼻伸进水洼“咕噜咕噜”吸水声 */
  playWaterSlurp() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.095;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      const f = 220 + i * 48 + Math.random() * 40;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 2.1, t + 0.07);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.085);
    }
  }

  /** 对着屏幕“噗呲——！”喷水花并溅上玻璃水珠的声效 */
  playWaterSpray() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.42;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(Math.sin((i / len) * Math.PI), 0.7);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(1100, now + dur);
    bp.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    // 紧接着 2-3 滴清脆水珠打在玻璃上的轻响
    [0.18, 0.26, 0.34].forEach((off) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(780 + Math.random() * 340, t);
      osc.frequency.exponentialRampToValueAtTime(1480, t + 0.04);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.052);
    });
  }

  // === 奶兔专属音效 ===

  /** 奶兔草地轻快蹦跳噗嗒声 */
  playRabbitHop() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    const base = 195 + Math.random() * 40;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.75, now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.11);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /** 奶兔害羞捂脸 / 被轻抚时的软萌小兔哼唧声 */
  playRabbitSqueak() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    const f = 680 + Math.random() * 140;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.32, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(f * 1.05, now + 0.14);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** 清脆解压的“咔嚓咔嚓”啃胡萝卜声 */
  playCarrotCrunch() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.075);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (len * 0.32)) * (0.65 + 0.35 * Math.sin(i * 0.08));
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2100 + Math.random() * 450, now);
    bp.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.28;

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    // 补一小下酥脆的啃断瞬态
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(620 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.032);
    og.gain.setValueAtTime(0.11, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  // === 奶蝎专属音效 ===

  /** 奶蝎 8 条节肢在沙漠金沙上高频轻快跑动的“哒哒沙沙”声 */
  playScorpionStep() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.036, 0.072].forEach((off, idx) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      const base = (idx % 2 === 0 ? 1520 : 1820) + Math.random() * 240;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.018);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.025);
    });
  }

  /** 戳尾针受惊警告：短促沙漠“嘶——咔哒！”甩尾声 */
  playScorpionSting() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // 1. 短促高频“嘶”气警告音
    const len = Math.floor(this.ctx.sampleRate * 0.16);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(3400, now);
    hp.frequency.exponentialRampToValueAtTime(1900, now + 0.15);
    hp.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.value = 0.19;
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    // 2. 紧接一声大钳“咔哒”夹击声
    setTimeout(() => this.playClack(), 75);
  }

  /** UV 紫外线照亮生物荧光时的晶莹赛博清鸣 */
  playUvZap() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [720, 1080, 1440].forEach((freq, i) => {
      const t = now + i * 0.032;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.14);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /** 大钳夹着金黄烤面包虫“咔嚓咔嚓”酥脆咀嚼声 */
  playMealwormCrunch() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.055);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2650 + Math.random() * 520;
    bp.Q.value = 1.9;
    const g = this.ctx.createGain();
    g.gain.value = 0.24;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  // === 奶鼠专属音效 ===

  /** 奶鼠软萌“吱吱”叫声（happy=true 温柔撒娇；false 听到猫铃铛受惊尖吱！） */
  playMouseSqueak(happy = true) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const count = happy ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      if (happy) {
        const f = 1480 + Math.random() * 260;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.38, t + 0.042);
        osc.frequency.exponentialRampToValueAtTime(f * 1.08, t + 0.072);
      } else {
        const f = 1850 + Math.random() * 240;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.65, t + 0.055);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.14);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(happy ? 0.068 : 0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (happy ? 0.078 : 0.15));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + (happy ? 0.085 : 0.16));
    }
  }

  /** 奶鼠小短腿在木地板上轻快“嗒嗒嗒”奔跑脚步声 */
  playMousePatter() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.048].forEach((off, idx) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      const base = (idx === 0 ? 480 : 560) + Math.random() * 90;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.022);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.062, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.032);
    });
  }

  /** 双手捧瑞士大奶酪“咔哧咔哧”高频啃咬声 */
  playCheeseNibble() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.075].forEach((off) => {
      const t = now + off;
      const len = Math.floor(this.ctx.sampleRate * 0.045);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1850 + Math.random() * 480;
      bp.Q.value = 1.5;
      const g = this.ctx.createGain();
      g.gain.value = 0.22;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(t);
    });
  }

  /** 清脆金属猫咪小铃铛“叮铃铃——！”声（经典猫来了预警！） */
  playCatBell() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const rings = [0, 0.075, 0.15];
    const partials = [2680, 4120, 5860];
    rings.forEach((off, rIdx) => {
      const t = now + off;
      partials.forEach((freq, pIdx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq + Math.random() * 60, t);
        const amp = (rIdx === 1 ? 0.072 : 0.052) / (pIdx + 1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(amp, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    });
  }

  // === 奶虾水下专属音效 ===

  /** 奶虾经典「弹尾倒飞」水下喷射“咻咕噜——！”声 */
  playShrimpDash(pitchMult = 1.0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // 1. 水下高速水流喷射噪声
    const dur = 0.22;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1100 * pitchMult, now);
    bp.frequency.exponentialRampToValueAtTime(340 * pitchMult, now + dur);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.value = 0.24;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    // 2. 连串上浮气泡声
    [0.02, 0.075, 0.13].forEach((off, i) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      osc.type = "sine";
      const f = (420 + i * 150) * pitchMult;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 2.05, t + 0.055);
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(0.075, t + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      osc.connect(bg);
      bg.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.068);
    });
  }

  /** 奶虾紧抱绿藻片水下轻脆“咔滋”啃食声 */
  playAlgaeNibble(pitchMult = 1.0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime((920 + Math.random() * 220) * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(320 * pitchMult, now + 0.032);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  /** 迷你小捞网在水中划过的水流“哗——”声 */
  playWaterSwish() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.18;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.setValueAtTime(680, now);
    lp.frequency.linearRampToValueAtTime(420, now + dur);
    lp.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.value = 0.18;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  /** 相机快门咔嚓声 */
  playShutter() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.055].forEach((offset, idx) => {
      const len = Math.floor(this.ctx.sampleRate * 0.025);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = idx === 0 ? 1800 : 1200;
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.26 : 0.18;
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now + offset);
    });
  }

  /** 播放原版魔改奶龙大笑（优先播放 nailong-laugh.mp3，否则程序化兜底） */
  playNailongLaugh(volume = 0.42) {
    if (!this.enabled) {
      return this.customLaughBuffer
        ? Math.min(4.8, Math.max(2.6, this.customLaughBuffer.duration + 0.15))
        : 4.0;
    }

    if (this.activeLaughSource) {
      try {
        this.activeLaughSource.stop();
      } catch {
        // ignore
      }
      this.activeLaughSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }

    if (this.ctx && this.customLaughBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.customLaughBuffer;
      const gain = this.ctx.createGain();
      // v2.0 柔和降噪：将爆笑相对响度从 1.0 下调至 0.42，保留喜剧反差但不炸耳
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(this.masterGain);
      src.start(this.ctx.currentTime + 0.12);
      this.activeLaughSource = src;
      return Math.min(5.0, Math.max(2.4, this.customLaughBuffer.duration + 0.18));
    }

    if (this.customLaughUrl) {
      const el = new Audio(this.customLaughUrl);
      el.volume = Math.max(0.04, Math.min(1, this.masterVolume * volume));
      this.activeHtmlAudio = el;
      setTimeout(() => {
        el.play().catch(() => {});
      }, 120);
      return 4.15;
    }

    if (!this.ctx) return 2.6;

    const now = this.ctx.currentTime + 0.14;
    const bursts = [
      { t: 0.0, dur: 0.14, f: 340, peak: 420 },
      { t: 0.17, dur: 0.14, f: 365, peak: 450 },
      { t: 0.34, dur: 0.16, f: 390, peak: 495 },
      { t: 0.56, dur: 0.13, f: 330, peak: 410 },
      { t: 0.72, dur: 0.13, f: 355, peak: 445 },
      { t: 0.88, dur: 0.15, f: 385, peak: 485 },
      { t: 1.07, dur: 0.13, f: 350, peak: 430 },
      { t: 1.24, dur: 0.14, f: 375, peak: 465 },
      { t: 1.42, dur: 0.16, f: 410, peak: 525 },
      { t: 1.64, dur: 0.24, f: 360, peak: 450 },
    ];

    for (const b of bursts) {
      const start = now + b.t;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc2.type = "triangle";

      osc.frequency.setValueAtTime(b.f, start);
      osc.frequency.exponentialRampToValueAtTime(b.peak, start + b.dur * 0.35);
      osc.frequency.exponentialRampToValueAtTime(b.f * 0.86, start + b.dur);

      osc2.frequency.setValueAtTime(b.f * 2.02, start);
      osc2.frequency.exponentialRampToValueAtTime(b.peak * 1.98, start + b.dur * 0.35);

      const formant1 = this.ctx.createBiquadFilter();
      formant1.type = "bandpass";
      formant1.frequency.setValueAtTime(860, start);
      formant1.Q.value = 3.2;

      const formant2 = this.ctx.createBiquadFilter();
      formant2.type = "bandpass";
      formant2.frequency.setValueAtTime(1450, start);
      formant2.Q.value = 3.8;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.16, start + 0.025);
      env.gain.exponentialRampToValueAtTime(0.001, start + b.dur);

      osc.connect(formant1);
      osc2.connect(formant2);
      formant1.connect(env);
      formant2.connect(env);
      env.connect(this.masterGain);

      osc.start(start);
      osc2.start(start);
      osc.stop(start + b.dur + 0.02);
      osc2.stop(start + b.dur + 0.02);
    }

    return 2.45;
  }

  /** 点赞 / 投票时的清脆欢快爱心气泡声 */
  playLikePop(combo = 0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    const base = 520 + Math.min(10, combo) * 42;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.62, now + 0.095);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  // === 奶猫专属音效 ===

  /** 超解压真实的 26Hz 低频猫咪「咕噜咕噜」呼噜声 */
  playCatPurr() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.72;
    const carrier = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const outGain = this.ctx.createGain();

    carrier.type = "sawtooth";
    carrier.frequency.setValueAtTime(52 + Math.random() * 6, now);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(25 + Math.random() * 3, now);
    lfoGain.gain.value = 0.055;

    filter.type = "lowpass";
    filter.frequency.value = 185;
    filter.Q.value = 1.4;

    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.linearRampToValueAtTime(0.11, now + 0.14);
    outGain.gain.setValueAtTime(0.1, now + dur - 0.18);
    outGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(outGain.gain);
    carrier.connect(filter);
    filter.connect(outGain);
    outGain.connect(this.masterGain);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);
  }

  /** 奶猫软萌“喵呜”叫声 */
  playCatMeow(happy = true) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    const f0 = (happy ? 620 : 540) + Math.random() * 90;
    osc.frequency.setValueAtTime(f0 * 0.9, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + 0.085);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.98, now + 0.24);

    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1250, now);
    bp.Q.value = 2.0;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /** 奶猫飞机耳炸毛短促呆萌“哈气”警告 */
  playCatHiss() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.22;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(3600, now);
    hp.frequency.exponentialRampToValueAtTime(2200, now + dur);
    hp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.value = 0.2;
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  /** 羽毛逗猫棒挥舞的轻脆呼啸 + 极轻金铃叮当 */
  playFeatherSwish() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2480 + Math.random() * 240, now);
    osc.frequency.exponentialRampToValueAtTime(2100, now + 0.08);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** 奶猫钻进或跳出牛皮纸箱的沙沙纸板声 */
  playBoxRustle() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.16;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 920;
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.value = 0.18;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  // === 奶狗专属音效 ===

  /** 奶狗元气短促「汪汪！」小狗叫声 */
  playDogBark(happy = true) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const count = happy ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.145;
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      const f0 = (happy ? 390 : 320) + Math.random() * 65;
      osc.frequency.setValueAtTime(f0 * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, t + 0.032);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.65, t + 0.105);

      bp.type = "bandpass";
      bp.frequency.setValueAtTime(980, t);
      bp.Q.value = 1.9;

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.125);
    }
  }

  /** 奶狗吐舌开心「哈哧哈哧」轻喘声 */
  playDogPant() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.13].forEach((off) => {
      const t = now + off;
      const len = Math.floor(this.ctx.sampleRate * 0.075);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1550;
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.value = 0.065;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(t);
    });
  }

  /** 甩出炫彩飞盘的空气「咻——」呼啸声 */
  playFrisbeeThrow() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** 奶狗抱大骨头「咔嚓咔嚓」清脆啃骨声 */
  playBoneCrunch() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.06);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1850 + Math.random() * 380;
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.value = 0.24;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  /** 景观奇遇彩蛋 / 全态图鉴解锁的治愈风铃琶音 */
  playSparkleChime(celebrate = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = celebrate
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const t = now + i * (celebrate ? 0.075 : 0.055);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(celebrate ? 0.11 : 0.08, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (celebrate ? 0.45 : 0.28));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  /** 提前预加载并解码 MP3 音效片段，避免首次触发时的网络与解码延迟 */
  preloadAudioClip(url) {
    if (!url) return Promise.resolve(null);
    if (this._clipBuffers.has(url)) return Promise.resolve(this._clipBuffers.get(url));
    if (this._clipPrefetch.has(url)) return this._clipPrefetch.get(url);

    const job = (async () => {
      try {
        let raw = this._clipRawBytes.get(url);
        if (!raw) {
          const res = await fetch(url);
          if (!res.ok) return null;
          raw = await res.arrayBuffer();
          this._clipRawBytes.set(url, raw);
        }
        if (this.ctx && !this._clipBuffers.has(url)) {
          const buf = await this.ctx.decodeAudioData(raw.slice(0));
          this._clipBuffers.set(url, buf);
          return buf;
        }
      } catch {
        // 静默忽略预加载错误
      }
      return null;
    })();
    this._clipPrefetch.set(url, job);
    return job;
  }

  async _decodePrefetchedClips() {
    if (!this.ctx) return;
    for (const [url, raw] of this._clipRawBytes.entries()) {
      if (this._clipBuffers.has(url) || !raw) continue;
      try {
        const buf = await this.ctx.decodeAudioData(raw.slice(0));
        this._clipBuffers.set(url, buf);
      } catch {
        // ignore
      }
    }
  }

  /** 播放真实定制 MP3 音效片段（预加载后 0ms 同步起播，支持跳过前导静音 offsetSec，支持跟踪停止） */
  playAudioClip(url, gainLevel = 0.72, offsetSec = 0, trackForQuest = false) {
    if (!this.enabled || this.masterVolume <= 0.005) return;
    const safeOffset = Math.max(0, Number(offsetSec) || 0);

    const registerSource = (src) => {
      if (!trackForQuest) return;
      const handle = {
        stop: () => {
          try {
            src.stop();
          } catch {
            // ignore
          }
        },
      };
      this._activeClipHandles.add(handle);
      src.onended = () => this._activeClipHandles.delete(handle);
    };

    const registerHtmlAudio = (el) => {
      if (!trackForQuest) return;
      const handle = {
        stop: () => {
          try {
            el.pause();
            el.currentTime = 0;
          } catch {
            // ignore
          }
        },
      };
      this._activeClipHandles.add(handle);
      el.addEventListener("ended", () => this._activeClipHandles.delete(handle), { once: true });
    };

    // 热路径：已解码缓冲直接 0ms 同步起播，无任何 await 延迟！
    if (this.ctx && this._clipBuffers.has(url)) {
      if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
        this.ctx.resume().catch(() => {});
      }
      const buf = this._clipBuffers.get(url);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.value = gainLevel;
      src.connect(g);
      g.connect(this.masterGain);
      registerSource(src);
      src.start(0, Math.min(safeOffset, Math.max(0, buf.duration - 0.05)));
      return;
    }

    // 冷启动兜底：异步加载解码并播放
    (async () => {
      try {
        if (this.ctx) {
          if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
            await this.ctx.resume().catch(() => {});
          }
          const buf = (await this.preloadAudioClip(url)) || this._clipBuffers.get(url);
          if (buf) {
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            const g = this.ctx.createGain();
            g.gain.value = gainLevel;
            src.connect(g);
            g.connect(this.masterGain);
            registerSource(src);
            src.start(0, Math.min(safeOffset, Math.max(0, buf.duration - 0.05)));
            return;
          }
        }
      } catch {
        // 降级到 HTMLAudioElement
      }
      try {
        const el = new Audio(url);
        el.volume = Math.max(0, Math.min(1, this.masterVolume * gainLevel));
        if (safeOffset > 0) {
          el.addEventListener(
            "loadedmetadata",
            () => {
              try {
                el.currentTime = Math.min(safeOffset, Math.max(0, (el.duration || 1) - 0.05));
              } catch {
                // ignore
              }
            },
            { once: true }
          );
        }
        registerHtmlAudio(el);
        el.play().catch(() => {});
      } catch {
        // ignore
      }
    })();
  }

  /** 预加载猫鼠跨图联动剧场全套音效（0ms 精准卡点） */
  preloadQuestAudio() {
    this._ensurePrefetchLaughAudio();
    this.preloadAudioClip("assets/audio/quest-mouse-alert.mp3");
    this.preloadAudioClip("assets/audio/quest-tomato-hit.mp3?v=2.3.1");
    this.preloadAudioClip("assets/audio/quest-mouse-flee.mp3");
    this.preloadAudioClip("assets/audio/quest-rock-toss.mp3?v=2.6.2");
    this.preloadAudioClip("assets/audio/quest-ball-bonk.mp3");
  }

  /** 中途退出追捕剧场时立刻停止所有联动音效与大笑音轨 */
  stopQuestAudio() {
    for (const h of Array.from(this._activeClipHandles)) {
      h.stop();
    }
    this._activeClipHandles.clear();
    if (this.activeLaughSource) {
      try {
        this.activeLaughSource.stop();
      } catch {
        // ignore
      }
      this.activeLaughSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }
  }

  /** 奶蟹被海啸卷飞专属惨叫音效（跳过 0.22s 前导静音，碰撞瞬间零延迟爆发） */
  playCrabScream() {
    this.playAudioClip("assets/audio/crab-scream.mp3", 0.78, 0.22);
  }

  /** 奶虾被大抄网捞走专属惊叫音效（预加载零延迟，网兜结合拉起瞬间触发） */
  playShrimpScream() {
    this.playAudioClip("assets/audio/shrimp-scream.mp3", 0.78, 0);
  }

  /** 奶象吸水后喷水专属真实音效（2.25s，跳过 0.06s 前导） */
  playElephantSpray() {
    this.playAudioClip("assets/audio/elephant-spray.mp3", 0.76, 0.06);
  }

  /** 猫鼠联动：奶鼠看到奶猫惊醒抖动（跳过 0.16s 前导，总持续 1.68s） */
  playQuestMouseAlert() {
    this.playAudioClip("assets/audio/quest-mouse-alert.mp3", 0.76, 0.16, true);
  }

  /** 猫鼠联动：番茄被踢飞到正中奶猫脸（跳过 0.22s 前导，精确 1.43s 处爆汁击中！已增益响度） */
  playQuestTomatoHit(volume = 1.15) {
    this.playAudioClip("assets/audio/quest-tomato-hit.mp3?v=2.3.1", volume, 0.22, true);
  }

  /** 猫鼠联动：奶鼠逃跑溜走（1.01s） */
  playQuestMouseFlee() {
    this.playAudioClip("assets/audio/quest-mouse-flee.mp3", 0.78, 0, true);
  }

  /** 猫鼠联动：沙漠掀开石头发现空空如也的乌鸦冷场音效（1.32s，跳过 0.08s 前导） */
  playQuestRockToss() {
    this.playAudioClip("assets/audio/quest-rock-toss.mp3?v=2.6.2", 0.82, 0, true);
  }

  /** 猫鼠联动：网球砸中狗窝奶鼠惨叫（1.11s） */
  playQuestBallBonk() {
    this.playAudioClip("assets/audio/quest-ball-bonk.mp3", 0.82, 0, true);
  }

  /** 猫鼠联动大结局：奶猫制服奶鼠后的专属雷霆大笑（4.0s） */
  playQuestFinaleLaugh() {
    this.playAudioClip("assets/audio/nailong-laugh.mp3", 0.52, 0.12, true);
  }

  /** 双奶企鹅：呆萌嘎咕叫声 */
  playPenguinChirp(happy = true) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    const base = happy ? 520 + Math.random() * 90 : 390 + Math.random() * 60;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(happy ? base * 1.38 : base * 0.78, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(happy ? base * 1.12 : base * 0.65, now + 0.17);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** 双奶企鹅：冰面肚皮滑行嗖嗖声 */
  playIceSlide() {
    if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1650, now);
    bp.frequency.exponentialRampToValueAtTime(880, now + 0.34);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.38);
  }

  /** 双奶企鹅：冰窟窿扑通入水/破水声 */
  playWaterSplash() {
    if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.19, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.34);
  }

  /** 双奶企鹅：雪球砸中/雪壳炸开蓬松闷响 */
  playSnowPoof(big = false) {
    if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(big ? 620 : 960, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(big ? 0.22 : 0.13, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (big ? 0.28 : 0.18));
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.3);
  }

  /** 奶翼龙：软萌史前奶叫（求抱 / 吃鱼 / 失速慌张） */
  playPteroChirp(mood = "happy") {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc2.type = "sine";

    if (mood === "panic") {
      const base = 640 + Math.random() * 120;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(base * 0.56, now + 0.24);
      osc2.frequency.setValueAtTime(base * 1.5, now);
      osc2.frequency.exponentialRampToValueAtTime(base * 0.8, now + 0.24);
    } else if (mood === "gulp") {
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.15);
      osc2.frequency.setValueAtTime(510, now);
      osc2.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    } else {
      const base = 470 + Math.random() * 90;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.36, now + 0.1);
      osc.frequency.exponentialRampToValueAtTime(base * 1.16, now + 0.22);
      osc2.frequency.setValueAtTime(base * 2, now);
      osc2.frequency.exponentialRampToValueAtTime(base * 2.4, now + 0.18);
    }

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(mood === "panic" ? 0.16 : 0.13, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    osc.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.26);
    osc2.stop(now + 0.26);
  }

  /** 奶翼龙：大芭蕉扇呼呼造风 / 迎面强风声 */
  playFanWhoosh(strong = false) {
    if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(strong ? 680 : 440, now);
    bp.frequency.exponentialRampToValueAtTime(strong ? 1480 : 960, now + 0.12);
    bp.frequency.exponentialRampToValueAtTime(strong ? 520 : 340, now + 0.3);
    bp.Q.value = strong ? 1.4 : 1.05;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(strong ? 0.22 : 0.14, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.34);
  }

  /** 奶翼龙：星夜穿越星光气流圈清脆升阶竖琴音 */
  playRingChime(step = 0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const roots = [523.25, 659.25, 783.99, 1046.5];
    const f0 = roots[Math.min(roots.length - 1, Math.max(0, step))];
    [1, 1.5, 2].forEach((mult, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f0 * mult, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  /** 奶翼龙：白垩纪流星伴翼奇遇梦幻和弦与流星划空音 */
  playMeteorShow() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? "sine" : "triangle";
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.008, t + 1.4);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.75);
    });
  }

  /** 奶龟：空心龟壳咔哒缩壳 / 青石冰壶撞击反弹声 */
  playShellClack(hard = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    const f0 = hard ? 310 + Math.random() * 60 : 420 + Math.random() * 70;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.42, now + (hard ? 0.14 : 0.09));
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(hard ? 0.24 : 0.16, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (hard ? 0.16 : 0.11));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** 龟兔赛跑：高仿真金属滚珠裁判开赛哨声（哔——！） */
  playRaceWhistle(short = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = short ? 0.28 : 0.62;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(2860, now);
    osc1.frequency.linearRampToValueAtTime(2980, now + 0.08);
    osc1.frequency.linearRampToValueAtTime(2820, now + dur);

    osc2.frequency.setValueAtTime(3040, now);
    osc2.frequency.linearRampToValueAtTime(3140, now + 0.08);
    osc2.frequency.linearRampToValueAtTime(2960, now + dur);

    // 滚珠颤音调制（34Hz）
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(0.055, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.022);
    g.gain.setValueAtTime(0.16, now + dur - 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  /** 龟兔赛跑：猛点 🦶 / ⏪ 冲刺小短腿哒哒声 */
  playRaceStep(reverse = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = reverse ? "sawtooth" : "triangle";
    const base = reverse ? 520 + Math.random() * 110 : 280 + Math.random() * 70;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(reverse ? base * 1.45 : base * 0.62, now + 0.065);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(reverse ? 0.11 : 0.12, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  /** 龟兔赛跑 Day 2：头号玩家倒车穿屏空间传送音效（咻——叮！） */
  playWarpPortal() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.24);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.46);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);
    setTimeout(() => this.playSparkleChime(true), 160);
  }

  /** 龟兔赛跑：冲线夺冠欢呼号角 */
  playRaceVictory() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 3 ? 0.72 : 0.24));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.76);
    });
  }

  // === NO.13 奶蛋温馨治愈专属音效 ===

  /** 奶蛋 QQ 弹弹硅胶果冻「噗叽 / duing~」弹性声 */
  playJellySquish(intensity = 0.7, release = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    const base = release ? 260 + intensity * 120 : 340 + intensity * 90;
    if (release) {
      osc.frequency.setValueAtTime(base * 0.78, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.085);
      osc.frequency.exponentialRampToValueAtTime(base * 1.06, now + 0.19);
    } else {
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.62, now + 0.11);
    }
    const amp = 0.09 + Math.min(1, intensity) * 0.09;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (release ? 0.22 : 0.14));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** 奶蛋夜晚拍拍小夜灯：清澈温润的硅胶拍击 + 逐级升高暖光铃音 */
  playEggTap(level = 1, { resetTone = true } = {}) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const tones = [523.25, 659.25, 783.99, resetTone ? 392 : 1046.5];
    const freq = tones[Math.max(0, Math.min(tones.length - 1, level - 1))];
    // 柔软硅胶拍击底音
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(210, now);
    thud.frequency.exponentialRampToValueAtTime(95, now + 0.07);
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(0.14, now + 0.008);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.1);

    // 温润八音盒轻音
    const bell = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bell.type = "sine";
    bell.frequency.setValueAtTime(freq, now + 0.015);
    bg.gain.setValueAtTime(0.0001, now + 0.015);
    bg.gain.linearRampToValueAtTime(0.12, now + 0.03);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    bell.connect(bg);
    bg.connect(this.masterGain);
    bell.start(now + 0.015);
    bell.stop(now + 0.5);
  }

  playChickenPenalty() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const tone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    tone.type = "triangle";
    tone.frequency.setValueAtTime(245, now);
    tone.frequency.exponentialRampToValueAtTime(158, now + 0.09);
    tone.frequency.setValueAtTime(129, now + 0.11);
    tone.frequency.exponentialRampToValueAtTime(80, now + 0.25);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.048, now + 0.095);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.115);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    tone.connect(gain);
    gain.connect(this.masterGain);
    tone.start(now);
    tone.stop(now + 0.28);
  }

  /** 奶蛋委屈掉晶莹泪珠「呜叽滴答」软萌哭哭音 */
  playEggCry() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.14].forEach((off, idx) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const f = idx === 0 ? 640 : 520;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.74, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /** 问问奶蛋：举 ✅ 牌（清脆叮咚！）或举 ❌ 牌（俏皮软萌噗噗～） */
  playOracleResult(isYes = true) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = isYes ? [587.33, 880.0, 1174.66] : [440.0, 349.23];
    notes.forEach((f, idx) => {
      const t = now + idx * (isYes ? 0.075 : 0.11);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isYes ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, t);
      if (!isYes) {
        osc.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.14);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (isYes ? 0.36 : 0.22));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  /** 晚安拍拍小夜灯满格点亮：治愈系八音盒摇篮曲柔光和弦 */
  playLullabyChime() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const melody = [
      { f: 523.25, t: 0.0, d: 0.7 },
      { f: 659.25, t: 0.18, d: 0.7 },
      { f: 783.99, t: 0.36, d: 0.85 },
      { f: 1046.5, t: 0.56, d: 1.1 },
      { f: 987.77, t: 0.88, d: 0.75 },
      { f: 783.99, t: 1.12, d: 1.25 },
    ];
    for (const n of melody) {
      const t = now + n.t;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + n.d + 0.05);
    }
  }

  _playBambooKnock() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.09);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032 * this.duckFactor, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** 温泉木水瓢浸入池水舀汤声 */
  playOnsenScoop() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.24;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(880, now + dur);
    bp.Q.value = 1.05;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    const bub = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bub.type = "sine";
    bub.frequency.setValueAtTime(260, now + 0.06);
    bub.frequency.exponentialRampToValueAtTime(520, now + 0.2);
    bg.gain.setValueAtTime(0.001, now + 0.06);
    bg.gain.linearRampToValueAtTime(0.06, now + 0.09);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    bub.connect(bg);
    bg.connect(this.masterGain);
    bub.start(now + 0.06);
    bub.stop(now + 0.23);
  }

  /** 温泉木水瓢温柔浇水声 */
  playOnsenPour() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.22;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1150, now);
    bp.frequency.exponentialRampToValueAtTime(760, now + dur);
    bp.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    [0.05, 0.13].forEach((off) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = "sine";
      const f = 540 + Math.random() * 240;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.045);
      og.gain.setValueAtTime(0.001, t);
      og.gain.linearRampToValueAtTime(0.045, t + 0.01);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  /** 温泉潜汤与软木塞咕嘟浮起声 */
  playOnsenSubmerge(rising = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    if (rising) {
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.16);
    } else {
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(155, now + 0.16);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    const popT = now + 0.11;
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = "sine";
    pop.frequency.setValueAtTime(rising ? 480 : 320, popT);
    pop.frequency.exponentialRampToValueAtTime(rising ? 920 : 540, popT + 0.05);
    pg.gain.setValueAtTime(0.001, popT);
    pg.gain.linearRampToValueAtTime(0.075, popT + 0.01);
    pg.gain.exponentialRampToValueAtTime(0.001, popT + 0.06);
    pop.connect(pg);
    pg.connect(this.masterGain);
    pop.start(popT);
    pop.stop(popT + 0.065);
  }

  /** 温泉橘子逐层稳稳落顶音效（音高随层数递增） */
  playTangerineDrop(tierIndex = 0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const base = 260 + tierIndex * 45;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base * 1.18, now);
    osc.frequency.exponentialRampToValueAtTime(base, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(base * 1.12, now + 0.1);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** 橘子塔失衡哗啦啦滚进温泉水花声 */
  playTangerineCollapse() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.38;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(Math.sin((i / len) * Math.PI), 0.75);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.value = 0.85;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    [0.03, 0.11, 0.20].forEach((off, idx) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = "sine";
      const f = 460 - idx * 75;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.055);
      og.gain.setValueAtTime(0.001, t);
      og.gain.linearRampToValueAtTime(0.095, t + 0.01);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  /** 奶水豚破防后长呼一口气恢复佛系白气声 */
  playZenSteam() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.32;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(950, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.value = 1.1;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  /** 超细纤维抹布擦拭潮湿玻璃的轻柔摩擦声 */
  playGlassWipe(speed = 200) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.085;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    const spdNorm = Math.min(1, Math.max(0, speed / 900));
    bp.frequency.setValueAtTime(1450 + spdNorm * 1100, now);
    bp.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055 + spdNorm * 0.035, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  /** 湿润草原红泥拍中象身声 */
  playMudSplat() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.13);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    const dur = 0.14;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.setValueAtTime(720, now);
    lp.Q.value = 1.0;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
  }

  /** 大西瓜长鼻颠球声（随连颠次数逐级升调） */
  playMelonBounce(combo = 1) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const base = 175 + Math.min(6, Math.max(1, combo)) * 34;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 1.08, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** 大西瓜失手砸裂红瓤脆裂声 */
  playMelonCrack() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.22;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.1);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1650, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + dur);
    bp.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = "triangle";
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    tg.gain.setValueAtTime(0.22, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.15);
  }

  /** 奶翼龙俯冲抢瓜破风呼啸与俏皮尖鸣 */
  playPteroSwoop() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // 破风呼啸
    const dur = 0.36;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.exponentialRampToValueAtTime(1380, now + 0.16);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    // 得意史前小尖鸣
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(1060, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.3);
    og.gain.setValueAtTime(0.001, now + 0.08);
    og.gain.linearRampToValueAtTime(0.14, now + 0.11);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now + 0.08);
    osc.stop(now + 0.33);
  }

  /** 奶蛇轻吐小信子柔和嘶嘶声 */
  playSnakeHiss() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = 0.22;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = Math.sin(p * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(3400, now);
    bp.frequency.exponentialRampToValueAtTime(5200, now + dur * 0.5);
    bp.frequency.exponentialRampToValueAtTime(3600, now + dur);
    bp.Q.value = 2.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  /** 奶蛇俯身咬肉咀嚼噗叽声 */
  playSnakeChomp() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.17].forEach((off, idx) => {
      const t0 = now + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(idx === 0 ? 310 : 270, t0);
      osc.frequency.exponentialRampToValueAtTime(140, t0 + 0.08);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.12);

      // 柔和肉块咬合气声
      const dur = 0.065;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1400;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.1, t0);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.masterGain);
      src.start(t0);
    });
  }

  /** 奶蛇吞下肉块咕嘟与呆萌小打嗝声 */
  playSnakeGulp() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.23);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);

    // 小打嗝泡泡音
    const burp = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    burp.type = "triangle";
    burp.frequency.setValueAtTime(190, now + 0.28);
    burp.frequency.exponentialRampToValueAtTime(320, now + 0.39);
    bg.gain.setValueAtTime(0.001, now + 0.28);
    bg.gain.linearRampToValueAtTime(0.12, now + 0.31);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    burp.connect(bg);
    bg.connect(this.masterGain);
    burp.start(now + 0.28);
    burp.stop(now + 0.43);
  }

  /** 催蛇小木笛八孔音阶（Do / Re / Mi / Fa / Sol / La / Si / Do⁺） */
  playFluteNote(index = 0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const freqs = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];
    const freq = freqs[Math.max(0, Math.min(freqs.length - 1, Number(index) || 0))];
    const dur = 0.36;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(freq * 0.97, now);
    osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.035);
    osc2.frequency.setValueAtTime(freq * 2, now);

    // 柔和颤音
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 5.4;
    lfoGain.gain.value = 4.2;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.2, now + 0.035);
    g1.gain.exponentialRampToValueAtTime(0.001, now + dur);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.001, now);
    g2.gain.linearRampToValueAtTime(0.04, now + 0.03);
    g2.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.7);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.masterGain);
    g2.connect(this.masterGain);

    // 轻柔吹气木管气声头
    const breathDur = 0.07;
    const len = Math.floor(this.ctx.sampleRate * breathDur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const breath = this.ctx.createBufferSource();
    breath.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq * 2.2;
    bp.Q.value = 3.0;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.055, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + breathDur);
    breath.connect(bp);
    bp.connect(bg);
    bg.connect(this.masterGain);
    breath.start(now);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  /** 曲终入梦转场音效：清亮竹笛上行琶音 + 竹林薄雾轻拂 */
  playSnakePortalTransition() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    arp.forEach((f, idx) => {
      const t0 = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f * 0.985, t0);
      osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.04);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.44);
    });

    // 竹雾转场柔风扫频
    const dur = 0.78;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.sin(p * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(620, now + 0.05);
    bp.frequency.exponentialRampToValueAtTime(2200, now + dur * 0.65);
    bp.frequency.exponentialRampToValueAtTime(980, now + dur);
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.11, now + 0.24);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now + 0.04);
  }

  /** 2D 贪吃奶蛇吃肉音效（黄金肉排双音更亮） */
  playSnakeArcadeEat(isGold = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = isGold ? [659.25, 880, 1174.66] : [523.25, 783.99];
    notes.forEach((f, idx) => {
      const t0 = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isGold ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.06, t0 + 0.11);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(isGold ? 0.18 : 0.15, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  /** 2D 贪吃奶蛇撞晕卡通 bonk 音效 */
  playSnakeArcadeBonk() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  /** 2D 贪吃奶蛇通关欢快四音琶音 */
  playSnakeArcadeWin() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      const t0 = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });
  }

  _syncSnakeBgm() {
    if (!this._snakeBgm) return;
    if (!this._snakeBgmGain && this.ctx && this.masterGain) {
      try {
        const source = this.ctx.createMediaElementSource(this._snakeBgm);
        this._snakeBgmGain = this.ctx.createGain();
        this._snakeBgmGain.gain.value = 0;
        source.connect(this._snakeBgmGain);
        this._snakeBgmGain.connect(this.masterGain);
        this._snakeBgm.muted = false;
      } catch {
        this._snakeBgm.volume = this.enabled ? Math.min(1, 0.24 * this.masterVolume) : 0;
        this._snakeBgm.muted = false;
      }
    }
    if (this._snakeBgmGain) {
      const target = this._snakeBgmActive ? 0.24 : 0;
      if (this._snakeBgmGain.gain.value !== target) {
        this._snakeBgmGain.gain.value = target;
      }
    }
  }

  startSnakeArcadeBgm(rate = 1.0) {
    if (typeof Audio === "undefined") return;
    if (!this._snakeBgm) {
      this._snakeBgm = new Audio("assets/audio/snake-arcade-bgm.mp3");
      this._snakeBgm.preload = "auto";
      this._snakeBgm.loop = true;
      this._snakeBgm.muted = true;
    }
    this._snakeBgmActive = true;
    this._snakeBgm.currentTime = 0;
    this._snakeBgm.playbackRate = rate;
    this._syncSnakeBgm();
    this._snakeBgm.play().catch(() => {});
  }

  setSnakeArcadeBgmRate(rate = 1.0) {
    if (!this._snakeBgm) return;
    this._snakeBgm.playbackRate = rate;
    this._syncSnakeBgm();
    if (this._snakeBgmActive && this._snakeBgm.paused) {
      this._snakeBgm.play().catch(() => {});
    }
  }

  stopSnakeArcadeBgm() {
    this._snakeBgmActive = false;
    if (!this._snakeBgm) return;
    this._snakeBgm.pause();
    this._snakeBgm.currentTime = 0;
    this._syncSnakeBgm();
  }

  _lampTone(type, startHz, endHz, duration, volume, attack, delay = 0, output = this.masterGain) {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(output);
    osc.start(now);
    osc.stop(now + duration);
  }

  playLampSwitch() {
    this._lampTone("triangle", 1950, 420, 0.055, 0.14, 0.002);
    if (this.ctx && this.enabled && this.masterGain && this.noiseBuffer) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2200, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.015);
    }
  }

  playLampPurr() {
    this._lampTone("sine", 130, 118, 0.65, 0.10, 0.13);
    this._lampTone("sine", 260, 236, 0.52, 0.035, 0.14, 0.04);
  }

  playLampSnore() {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    if (!this._lampSnoreGain) {
      this._lampSnoreGain = this.ctx.createGain();
      this._lampSnoreGain.connect(this.masterGain);
    }
    const output = this._lampSnoreGain;
    output.gain.setTargetAtTime(1,this.ctx.currentTime,.02);
    this._lampTone("triangle",105,63,.79,.065,.24,0,output);
    this._lampTone("sawtooth",52,32,.69,.019,.20,0,output);
    this._lampTone("sine",145,121,.37,.033,.13,.61,output);
  }

  stopLampSnore() {
    this._lampSnoreGain?.gain.setTargetAtTime(0,this.ctx.currentTime,.018);
  }

  playLampTrip() {
    this._lampTone("sawtooth", 275, 48, 0.22, 0.10, 0.005);
    this._lampTone("square", 140, 42, 0.16, 0.045, 0.003, 0.02);
    if (this.ctx && this.enabled && this.masterGain && this.noiseBuffer) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1100, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.095);
    }
  }

  playLampHit() {
    this._lampTone("sawtooth", 190, 58, 0.20, 0.11, 0.004);
    this._lampTone("square", 620, 210, 0.11, 0.045, 0.002, 0.015);
    if (this.ctx && this.enabled && this.masterGain && this.noiseBuffer) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2400, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.10);
    }
  }

  playLampFail() {
    const notes = [329.63, 277.18, 220, 146.83];
    notes.forEach((note, i) => {
      this._lampTone("triangle", note, note * 0.92, 0.24, 0.07, 0.01, i * 0.11);
    });
  }

  playLampSwitchReady() {
    this._lampTone("triangle", 659.25, 659.25, 0.22, 0.08, 0.012);
    this._lampTone("sine", 987.77, 987.77, 0.34, 0.09, 0.014, 0.09);
  }


  playLampAdventureBeat(beat) {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    if (!this._lampMusicGain) {
      this._lampMusicGain = this.ctx.createGain();
      this._lampMusicGain.connect(this.masterGain);
    }
    const now = this.ctx.currentTime;
    this._lampMusicGain.gain.setTargetAtTime(1, now, .04);
    const phrase = [
      293.66, 0, 440, 0, 392, 0, 349.23, 0,
      261.63, 0, 392, 0, 349.23, 293.66, 0, 0,
    ];
    const i = beat % phrase.length;
    const note = phrase[i];
    const output = this._lampMusicGain;
    if (i % 4 === 0) {
      const bass = i < 8 ? 73.42 : 65.41;
      this._lampTone("sine", bass, bass, 2.05, .061, .44, 0, output);
    } else if (i % 4 === 2) {
      this._lampTone("sine", 110, 98, 0.28, .022, .02, 0, output);
    }
    if (note) {
      this._lampTone("sine", note, note, 1.35, .045, .035, 0, output);
      this._lampTone("triangle", note * 2, note * 2, .45, .016, .012, 0.01, output);
    }
  }

  stopLampAdventureMusic() {
    const output = this._lampMusicGain;
    if (!output) return;
    this._lampMusicGain = null;
    output.gain.setTargetAtTime(0, this.ctx.currentTime, .035);
    setTimeout(() => output.disconnect(), 180);
  }

  playLampPickup() {
    this._lampTone("sine", 784, 784, .2, .085, .012);
    this._lampTone("triangle", 1174.66, 1174.66, .27, .066, .014, .055);
  }

  playLampStageClear(final) {
    const notes = final ? [392, 523.25, 659.25, 783.99, 1046.5] : [392, 493.88, 587.33, 783.99];
    notes.forEach((note, i) => {
      this._lampTone("triangle", note, note, .56, .085, .023, i * .12);
    });
  }

  _teaTone(from, to, len, volume, delay = 0, type = "sine") {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + len * .76);
    gain.gain.setValueAtTime(.00001, t);
    gain.gain.linearRampToValueAtTime(volume, t + .007);
    gain.gain.exponentialRampToValueAtTime(.00001, t + len);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + len + .01);
  }

  // 从已预载的倒水录音取短片段，干声或录音未就绪时用环境噪声。
  _teaTexture(offset, len, rate, volume, cutoff, wet = true, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    src.buffer = (wet && this._clipBuffers.get("assets/audio/teabag-pour.mp3")) || this.noiseBuffer;
    src.playbackRate.value = rate;
    filter.type = "bandpass";
    filter.frequency.value = cutoff;
    filter.Q.value = .8;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + len * .27);
    gain.gain.linearRampToValueAtTime(0, t + len);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t, offset % Math.max(.01, src.buffer.duration - len * rate));
    src.stop(t + len + .01);
  }

  playTeaBubble(pitch, volume, delay = 0) {
    this._teaTone(pitch, pitch * 2.7, .135, volume, delay);
    this._teaTone(pitch * 2.12, pitch * 4.3, .072, volume * .3, delay + .018);
  }

  playTeaDip(intensity = 1, steep = 0) {
    this.playTeaBubble(225 + steep * 133, .08 * intensity);
    this._teaTexture(1 + (this.ctx?.currentTime || 0) % 2, .14, .98, .086 * intensity, 1360);
  }

  playTeaPeek() {
    this._teaTexture(.34, .18, .94, .10, 2600, false);
    this._teaTone(410, 310, .135, .09);
  }

  playTeaSqueeze(guard) {
    if (guard) {
      this._teaTexture(.4, .11, 1, .073, 1540, false);
      this._teaTone(305, 206, .15, .118, 0, "triangle");
      this._teaTone(218, 145, .27, .115, .095, "triangle");
    } else {
      this._teaTone(295, 610, .38, .09, 0, "triangle");
      this._teaTexture(.62, .27, .84, .105, 1290, false);
    }
  }

  playTeaTag(pulls) {
    const pitch = 410 + pulls * 105;
    this._teaTone(pitch, pitch * .76, .28, .11, 0, "triangle");
    this._teaTone(pitch * 2, pitch * 1.66, .11, .037);
  }

  playTeaTug() {
    this._teaTexture(.18, .13, .9, .09, 1870, false);
    this._teaTone(328, 712, .74, .088, .21, "triangle");
    this._teaTone(585, 118, .39, .1, 1.13, "triangle");
  }

  playTeaSplash() {
    this._teaTexture(1.57, .43, .77, .52, 850);
    this._teaTexture(2.56, .235, 1.3, .145, 2450, false, .028);
    this._teaTone(252, 85, .29, .19);
    this.playTeaBubble(209, .091, .075);
    this.playTeaBubble(350, .057, .23);
    this.playTeaBubble(449, .04, .34);
  }

  playTeaSwirl(age, angle, power) {
    const wave = Math.sin(angle);
    this._teaTexture(.52 + (age * .82) % 3, .31, .68 + .39 * power + .05 * wave,
      (.13 + .077 * wave) * power, 600 + power * 640);
  }

  playTeaDizzy() {
    for (const [i, hz] of [1090, 892, 703].entries()) {
      this._teaTone(hz, hz * .89, .38, .052, i * .096);
    }
  }

  playPearlPlop(pitchBoost = 0) {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    const base = 360 + pitchBoost * 35;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.055);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCupLift(pitch = 970, volume = .075) {
    this._teaTone(pitch, pitch * .998, .52, volume);
    this._teaTone(pitch * 2.61, pitch * 2.59, .19, volume * .36);
    this._teaTexture(.29, .032, 1, .048, 3700, false);
  }

  /** 热水壶倒水入空玻璃杯（精确匹配倒水.mp3 4.87s 时长） */
  playTeaPour() {
    this.playAudioClip("assets/audio/teabag-pour.mp3", 0.31, 0);
  }

  /** 端起茶杯真喝光：吸溜声 + 三声咕噜下咽 + 满足叹气（~2.2s） */
  playTeaDrink() {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;

    // 1. 起始抿茶吸溜声 (0.10s..0.38s)
    if (this.noiseBuffer) {
      const sipSrc = this.ctx.createBufferSource();
      sipSrc.buffer = this.noiseBuffer;
      sipSrc.loop = true;
      const sipBp = this.ctx.createBiquadFilter();
      sipBp.type = "bandpass";
      sipBp.Q.value = 3.2;
      sipBp.frequency.setValueAtTime(860, now + 0.1);
      sipBp.frequency.exponentialRampToValueAtTime(1480, now + 0.36);
      const sipG = this.ctx.createGain();
      sipG.gain.setValueAtTime(0.0001, now + 0.1);
      sipG.gain.linearRampToValueAtTime(0.12, now + 0.18);
      sipG.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      sipSrc.connect(sipBp);
      sipBp.connect(sipG);
      sipG.connect(this.masterGain);
      sipSrc.start(now + 0.1);
      sipSrc.stop(now + 0.4);
    }

    // 2. 三次“咕噜咕噜”喝茶吞咽共振
    const gulpTimes = [0.42, 0.94, 1.44];
    for (const dt of gulpTimes) {
      const t0 = now + dt;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = "sine";
      osc2.type = "triangle";
      osc.frequency.setValueAtTime(215, t0);
      osc.frequency.exponentialRampToValueAtTime(430, t0 + 0.09);
      osc.frequency.exponentialRampToValueAtTime(165, t0 + 0.24);
      osc2.frequency.setValueAtTime(320, t0);
      osc2.frequency.exponentialRampToValueAtTime(590, t0 + 0.08);
      osc2.frequency.exponentialRampToValueAtTime(230, t0 + 0.22);

      lp.type = "lowpass";
      lp.frequency.setValueAtTime(760, t0);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.22, t0 + 0.055);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);

      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc2.start(t0);
      osc.stop(t0 + 0.28);
      osc2.stop(t0 + 0.28);
    }

    // 3. 喝完心满意足长呼一声（1.78s..2.22s）
    if (this.noiseBuffer) {
      const sighSrc = this.ctx.createBufferSource();
      sighSrc.buffer = this.noiseBuffer;
      sighSrc.loop = true;
      const sighBp = this.ctx.createBiquadFilter();
      sighBp.type = "bandpass";
      sighBp.Q.value = 1.9;
      sighBp.frequency.setValueAtTime(680, now + 1.78);
      sighBp.frequency.exponentialRampToValueAtTime(410, now + 2.2);
      const sighG = this.ctx.createGain();
      sighG.gain.setValueAtTime(0.0001, now + 1.78);
      sighG.gain.linearRampToValueAtTime(0.11, now + 1.9);
      sighG.gain.exponentialRampToValueAtTime(0.0001, now + 2.22);
      sighSrc.connect(sighBp);
      sighBp.connect(sighG);
      sighG.connect(this.masterGain);
      sighSrc.start(now + 1.78);
      sighSrc.stop(now + 2.24);
    }
  }

  playTeabagJump() {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }
}
