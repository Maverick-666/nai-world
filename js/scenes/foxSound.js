// 只在秋林处于前台时播放，所有分轨通过全站音量节点。
export class FoxSound {
  constructor(engine) {
    this.engine = engine;
    this.clips = {};
    this.sources = new Set();
  }
  update(visible, camera, half, night) {
    const {ctx, enabled} = this.engine;
    if (!visible || !ctx || !enabled) {
      if (this.sources.size) this.stop();
      return;
    }
    this.camera = camera;
    this.half = half;
    if (!this.loading) {
      this.loading = true;
      for (const id of ["creek","step1","step2","leaves","dig","chuckle","pet-1","pet-2","chew-1","chew-2","chew-3"]) {
        const folder = id.includes("-") ? "panda" : "fox";
        this.engine.preloadAudioClip("assets/audio/"+folder+"/"+id+".mp3")
          .then(buffer => { this.clips[id] = buffer; });
      }
    }
    const proximity = Math.max(0,1-(camera-half)/1050);
    if (proximity>0 && !this.creek) this.creek = this.play("creek",0,405,1,true);
    if (this.creek && (this.lastCamera!==camera || this.night!==night)) {
      this.lastCamera = camera;
      this.night = night;
      const {gain,pan} = this.creek;
      gain.setTargetAtTime(proximity*(night ? .13 : .19),ctx.currentTime,.18);
      pan?.setTargetAtTime(this.direction(405),ctx.currentTime,.15);
    }
  }
  direction(x) {
    return Math.max(-.84,Math.min(.84,(x-this.camera)/this.half*.72));
  }
  play(id,level,x,rate=1,loop=false) {
    const {ctx,enabled,masterGain} = this.engine;
    if (!enabled || !this.clips[id] || !this.half) return;
    const distance = Math.abs(x-this.camera)/this.half;
    if (!loop && distance>2.4) return;
    const src = ctx.createBufferSource();
    src.buffer = this.clips[id];
    src.playbackRate.value = rate;
    src.loop = loop;
    const gain = ctx.createGain();
    gain.gain.value = level/Math.max(1,distance*distance);
    const stereo = ctx.createStereoPanner?.();
    src.connect(gain);
    if (stereo) {
      stereo.pan.value = this.direction(x);
      gain.connect(stereo).connect(masterGain);
    } else gain.connect(masterGain);
    this.sources.add(src);
    src.onended = () => this.sources.delete(src);
    src.start();
    return {gain:gain.gain,pan:stereo?.pan};
  }
  stop() {
    for (const src of this.sources) src.stop();
    this.sources.clear();
    this.creek = this.lastCamera = null;
  }
}
