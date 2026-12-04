// Decode each MP3 to 16 kHz mono float32 little-endian raw for Whisper.
import { readFileSync, writeFileSync } from "node:fs";
import { MPEGDecoder } from "mpg123-decoder";

const files = process.argv.slice(2);
const decoder = new MPEGDecoder();
await decoder.ready;

for (const file of files) {
  decoder.reset && (await decoder.reset());
  const { channelData, sampleRate } = decoder.decode(readFileSync(file));
  const n = channelData[0].length;
  const mono = new Float32Array(n);
  for (const ch of channelData) for (let i = 0; i < n; i++) mono[i] += ch[i] / channelData.length;
  // Linear resample to 16 kHz.
  const ratio = sampleRate / 16000;
  const out = new Float32Array(Math.floor(n / ratio));
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio;
    const i0 = Math.floor(x);
    const t = x - i0;
    out[i] = mono[i0] * (1 - t) + (mono[i0 + 1] ?? mono[i0]) * t;
  }
  const target = file.replace(/\.[^.\\/]+$/, "") + ".f32";
  const name = target.split(/[\\/]/).pop();
  writeFileSync(new URL("./" + name, import.meta.url), Buffer.from(out.buffer));
  console.log(name, sampleRate, "Hz,", (n / sampleRate).toFixed(1), "s");
}
decoder.free();
