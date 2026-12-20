import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audio = file => readFileSync(new URL("../assets/audio/panorama/" + file, import.meta.url));
const samples = {cat:105720, dog:52800, mouse:89760, scorpion:115584, kitchen:781017, yard:640000, finish:48000, effects:142560};

test("全景拟音和追捕配乐保留单声道 24kHz 16 位原采样长度", () => {
  for (const [id, count] of Object.entries(samples)) {
    const flac = audio(id + "-v51.flac");
    assert.equal(flac.toString("ascii", 0, 4), "fLaC");
    // STREAMINFO 里连续的采样率、声道数、位深、总采样数。
    assert.equal(flac.readUInt32BE(18) >>> 4, (24000 << 8) | 15, id);
    assert.equal(flac.readUInt32BE(22), count, id);
    if (["cat", "dog", "mouse", "scorpion"].includes(id)) {
      assert.equal(audio(id + "-v51.wav").readUInt32LE(40), count * 2, id);
    }
  }
});

test("全景页面不再嵌入整段长音频", () => {
  for (const id of ["cat", "dog", "mouse", "scorpion", "turtle"]) {
    const html = readFileSync(new URL("../js/" + id + "-panorama.html", import.meta.url), "utf8");
    assert.ok(html.split(/[^a-zA-Z0-9+/=]+/).every(s => s.length < 50000), id);
  }
});
