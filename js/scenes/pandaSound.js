// 所有分轨通过全站音量节点。循环只在场景可见时存在。
const clips = ["grove", "pet-1", "pet-2", "panda-bleat", "panda-chirp", "bamboo",
  "chew-1", "chew-2", "chew-3", "chew-4", "apple-1", "apple-2", "apple-3"];

export class PandaSound {
  constructor(engine) {
    this.engine = engine;
    this.sources = new Set();
    this.buffers = {};
  }
  update(visible, night) {
    const { ctx, enabled } = this.engine;
    if (!visible || !ctx || !enabled) {
      if (this.sources.size) this.stop();
      return;
    }
    if (!this.loading) {
      this.loading = true;
      this.requests = new AbortController();
      for (const id of clips) {
        fetch("assets/audio/panda/" + id + ".mp3", {signal:this.requests.signal})
          .then(r => r.arrayBuffer()).then(bytes => ctx.decodeAudioData(bytes))
          .then(buf => { this.buffers[id] = buf; })
          .catch(() => {});
      }
    }
    if (!this.loop && this.buffers.grove) this.loop = this.play("grove", .085, 1, true);
    if (this.loop && this.night !== night) {
      this.night = night;
      this.loop.gain.setTargetAtTime(night ? .046 : .085, ctx.currentTime, .35);
    }
  }
  play(id, volume, rate = 1, loop = false) {
    const { ctx, masterGain, enabled } = this.engine;
    if (!enabled || !this.buffers[id]) return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = this.buffers[id];
    src.playbackRate.value = rate;
    src.loop = loop;
    gain.gain.value = volume;
    src.connect(gain).connect(masterGain);
    this.sources.add(src);
    src.onended = () => this.sources.delete(src);
    src.start();
    return gain;
  }
  stop() {
    for (const src of this.sources) src.stop();
    this.sources.clear();
    this.loop = null;
    this.night = null;
  }
}
