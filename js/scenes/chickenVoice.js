const clips = {
  andy: "chicken-andy.mp3",
  wake: "chicken-rooster-wake.mp3",
  // “Medium rooster crowing” by alys, released into the public domain.
  // https://commons.wikimedia.org/wiki/File:Medium_rooster_crowing.ogg
  crow: "chicken-rooster-crow.wav",
};

export class ChickenVoice {
  constructor(audio) {
    this.audio = audio;
    this.bytes = new Map();
    this.decoded = new Map();
    this.context = null;
    this.generation = 0;
    this.node = null;
  }

  get enabled() {
    return this.audio.enabled && (this.audio.masterVolume ?? 1) > 0;
  }

  load(name) {
    if (!this.bytes.has(name)) {
      const url = new URL(`../../assets/audio/${clips[name]}`, import.meta.url);
      const pending = fetch(url).then((response) => {
        if (!response.ok) throw new Error(`Audio unavailable: ${name}`);
        return response.arrayBuffer();
      }).catch(() => {
        this.bytes.delete(name);
        return null;
      });
      this.bytes.set(name, pending);
    }
    return this.bytes.get(name);
  }

  decode(name, ctx) {
    if (this.context !== ctx) {
      this.context = ctx;
      this.decoded.clear();
    }
    if (!this.decoded.has(name)) {
      const pending = this.load(name).then((bytes) => {
        return bytes ? ctx.decodeAudioData(bytes.slice(0)) : null;
      }).catch(() => null).then((buffer) => {
        if (!buffer && this.decoded.get(name) === pending) this.decoded.delete(name);
        return buffer;
      });
      this.decoded.set(name, pending);
    }
    return this.decoded.get(name);
  }

  preload() {
    for (const name of Object.keys(clips)) this.load(name);
  }

  warm() {
    const ctx = this.audio.ctx;
    if (!ctx || this.context === ctx || !this.enabled) return;
    for (const name of Object.keys(clips)) this.decode(name, ctx);
  }

  async play(name, onStart, gesture = false) {
    this.stop();
    const generation = this.generation;
    if (!this.enabled) return;
    const { ctx, masterGain } = this.audio;
    if (!ctx || !masterGain) return;
    const requested = performance.now();

    try {
      if (ctx.state !== "running" && gesture && ctx.state !== "closed") {
        await ctx.resume();
      }
      if (ctx.state !== "running" || generation !== this.generation) return;
      const buffer = await this.decode(name, ctx);
      if (!buffer || generation !== this.generation || !this.enabled ||
          ctx.state !== "running" || this.audio.ctx !== ctx ||
          performance.now() - requested > 500) return;

      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      source.buffer = buffer;
      const volume = name === "crow" ? 0.56 : 0.64;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.012);
      source.connect(gain);
      gain.connect(masterGain);
      const node = { source, gain, ctx, volume };
      source.onended = () => {
        if (this.node === node) this.node = null;
        source.disconnect();
        gain.disconnect();
      };
      try {
        source.start(t);
      } catch {
        source.disconnect();
        gain.disconnect();
        return;
      }
      this.node = node;
      onStart?.(buffer.duration, t);
    } catch {
      // A browser may interrupt the context or reject a resume request.
    }
  }

  stop(fade = 0.025) {
    this.generation += 1;
    if (!this.node) return;
    const { source, gain, ctx, volume } = this.node;
    const time = ctx.currentTime;
    this.node = null;
    if (!fade || ctx.state !== "running") {
      source.disconnect();
      gain.disconnect();
      try { source.stop(); } catch { /* The context may have closed. */ }
      return;
    }
    gain.gain.cancelScheduledValues(time);
    gain.gain.setValueAtTime(volume, time);
    gain.gain.linearRampToValueAtTime(0, time + fade);
    try { source.stop(time + fade); } catch { /* The context may have closed. */ }
  }
}

export class ChickenCatchMusic {
  constructor(audio) {
    this.audio = audio;
    this.track = null;
    this.gain = null;
    this.active = false;
  }

  arm() {
    if (typeof Audio === "undefined") return;
    if (!this.track) {
      this.track = new Audio("assets/audio/chicken-catch-music.mp3");
      this.track.preload = "auto";
      this.track.loop = true;
      this.track.muted = true;
    }
    this.sync();
    this.track.play().catch(() => {});
  }

  start(rate) {
    this.active = true;
    if (this.track) {
      this.track.currentTime = 0;
      this.track.playbackRate = rate;
    }
    this.arm();
    if (this.track) this.track.playbackRate = rate;
  }

  sync() {
    if (!this.track) return;
    const { ctx, masterGain } = this.audio;
    if (!this.gain && ctx && masterGain) {
      const source = ctx.createMediaElementSource(this.track);
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      source.connect(this.gain);
      this.gain.connect(masterGain);
      this.track.muted = false;
    }
    if (this.gain) {
      const target = this.active ? 0.34 * 0.8 : 0;
      if (this.gain.gain.value !== target) this.gain.gain.value = target;
    }
  }

  stop() {
    this.active = false;
    if (!this.track) return;
    this.track.pause();
    this.track.currentTime = 0;
    this.sync();
  }
}
