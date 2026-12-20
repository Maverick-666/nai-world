// 按原采样率解码，保留每段拟音的切点。音频准备与场景贴图并行。
async function decode(path, decoder, signal) {
  const response = await fetch(path, {signal});
  if (!response.ok) throw new Error("音频加载失败 " + response.status);
  return decoder.decodeAudioData(await response.arrayBuffer());
}

export async function loadFoley(id, root = "../assets/audio/panorama/", signal) {
  if (!window.OfflineAudioContext) return null;
  const decoder = new OfflineAudioContext(1, 1, 24000);
  const base = root + id + "-v51";
  try {
    return await decode(base + ".flac", decoder, signal);
  } catch {
    if (signal?.aborted) return null;
    // 部分内置浏览器不能解码 FLAC。
    return decode(base + ".wav", decoder, signal).catch(() => null);
  }
}

export async function loadTracks(tracks, yardOnly) {
  const names = yardOnly ? ["yard", "finish", "effects"] : ["kitchen", "yard", "finish", "effects"];
  const missing = names.filter(name => !tracks[name]);
  if (!missing.length) return;
  try {
    const decoder = new OfflineAudioContext(1, 1, 24000);
    const decoded = await Promise.all(missing.map(name => decode("../assets/audio/panorama/" + name + "-v51.flac", decoder)));
    missing.forEach((name, i) => { tracks[name] = decoded[i]; });
  } catch {
    // 旧版原始 PCM 音轨仅在兼容回退时读取。
    const raw = await (await fetch("chase-music.json")).json();
    for (const name of missing) {
      const pcm = new Int16Array(Uint8Array.from(atob(raw[name]), c => c.charCodeAt(0)).buffer);
      const buffer = new AudioBuffer({numberOfChannels: 1, length: pcm.length, sampleRate: 24000});
      const data = buffer.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) data[i] = pcm[i] / 32768;
      tracks[name] = buffer;
    }
  }
}
