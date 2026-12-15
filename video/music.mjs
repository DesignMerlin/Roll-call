// Original score for the Rollcall launch video, synthesized from scratch (no samples, no licensing).
// Warm pad + soft arpeggio + light beat, scored to the scene timings in comp.html.
// Writes out/music.wav (48 kHz, 16-bit stereo).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SR = 48000;
const DUR = 48.5;
const N = Math.ceil(DUR * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const revL = new Float32Array(N), revR = new Float32Array(N); // reverb sends
const dlyL = new Float32Array(N), dlyR = new Float32Array(N); // delay sends
const duck = new Float32Array(N).fill(1); // kick sidechain on pad/bass

const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4; // 0.625 s beat, 2.5 s bar
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
let seed = 12345;
const noise = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1;

// Scene cues (seconds) from comp.html
const CUE = { problem: 4.4, product: 10.1, click: 13.38, clean: 19.3, export: 26.2, files: 27.6, contacts: 32.6, drop: 34.55, privacy: 38.6, end: 43.2 };

// Chords: [bass root, pad voicing]
const F = [41, [57, 60, 64, 67]];   // Fmaj9 (A C E G over F)
const Am = [45, [55, 60, 64, 67]];  // Am7 (G C E G)
const Dm = [38, [53, 57, 60, 64]];  // Dm9 (F A C E)
const Bb = [46, [57, 62, 65, 69]];  // Bbmaj7 (A D F A)
const SEG = [[0, 5, F], [5, 10, Am], [10, 15, Dm], [15, 20, Bb], [20, 25, F], [25, 30, Am], [30, 35, Dm], [35, CUE.end, Bb], [CUE.end, DUR, F]];
const chordAt = (t) => (SEG.find(([a, b]) => t >= a && t < b) ?? SEG.at(-1))[2];

const put = (i, l, r, rev = 0, dly = 0) => {
  if (i < 0 || i >= N) return;
  L[i] += l; R[i] += r;
  if (rev) { revL[i] += l * rev; revR[i] += r * rev; }
  if (dly) { dlyL[i] += l * dly; dlyR[i] += r * dly; }
};

// ── Pad: detuned additive saws (soft rolloff), slow swells per chord
for (const [a, b, [, notes]] of SEG) {
  const s0 = Math.max(0, Math.floor((a - 0.4) * SR)), s1 = Math.min(N, Math.floor((b + 2.0) * SR));
  notes.forEach((m, ni) => {
    for (const [det, pan] of [[-7, 0.25], [0, 0.5], [7, 0.75]]) {
      const f = hz(m) * Math.pow(2, det / 1200);
      let ph = (noise() + 1) * 3.1416;
      const w = 2 * Math.PI * f / SR;
      for (let i = s0; i < s1; i++) {
        const t = i / SR;
        const env = smooth(ramp(t, a - 0.4, a + 1.1)) * (1 - smooth(ramp(t, b - 0.1, b + 1.9)));
        if (env <= 0) { ph += w; continue; }
        let v = 0;
        for (let h = 1; h <= 6; h++) v += Math.sin(ph * h) / Math.pow(h, 1.7);
        ph += w;
        const trem = 1 + 0.08 * Math.sin(2 * Math.PI * (0.13 + ni * 0.03) * t);
        const g = 0.018 * env * trem;
        put(i, v * g * (1 - pan) * 2, v * g * pan * 2, 0.55);
      }
    }
  });
}

// ── Arpeggio: soft bell-ish plucks on 8ths, ping-pong, from the problem scene
const ARP = [0, 2, 1, 3, 2, 0, 3, 1];
const arpLevel = (t) => smooth(ramp(t, CUE.problem, CUE.problem + 1.5)) * (t > CUE.privacy ? 0.55 + 0.45 * (1 - ramp(t, CUE.privacy, CUE.privacy + 1)) : 1);
for (let k = 0; ; k++) {
  const t0 = CUE.problem - 0.3 + k * (BEAT / 2);
  if (t0 > CUE.end - 0.2) break;
  const lvl = arpLevel(t0 + 0.3);
  if (lvl < 0.01) continue;
  const [, notes] = chordAt(t0);
  const m = notes[ARP[k % 8]] + 12;
  const f = hz(m), w = 2 * Math.PI * f / SR;
  const pan = k % 2 ? 0.3 : 0.7;
  const accent = k % 4 === 0 ? 1 : 0.7;
  const s0 = Math.floor(t0 * SR), len = Math.floor(1.2 * SR);
  for (let j = 0; j < len; j++) {
    const tt = j / SR;
    const env = Math.min(1, tt / 0.004) * Math.exp(-tt / 0.22);
    const v = Math.sin(w * j) + 0.25 * Math.sin(2 * w * j) * Math.exp(-tt / 0.06) + 0.08 * Math.sin(3 * w * j) * Math.exp(-tt / 0.03);
    const g = 0.05 * lvl * accent * env;
    put(s0 + j, v * g * (1 - pan) * 2, v * g * pan * 2, 0.35, 0.35);
  }
}

// ── Drums: from the product scene (first bar line at 10.0) until the privacy breakdown
const beatStart = 10.0, beatEnd = CUE.privacy;
function kick(t0, gain) {
  const s0 = Math.floor(t0 * SR);
  let ph = 0;
  for (let j = 0; j < 0.45 * SR; j++) {
    const tt = j / SR;
    const f = 45 + 85 * Math.exp(-tt / 0.035);
    ph += 2 * Math.PI * f / SR;
    const v = Math.sin(ph) * Math.exp(-tt / 0.18) * gain;
    put(s0 + j, v, v);
    // sidechain: dip pad/bass after each kick
    if (s0 + j < N) duck[s0 + j] = Math.min(duck[s0 + j], 1 - 0.35 * Math.exp(-tt / 0.12));
  }
}
function hat(t0, gain, pan) {
  const s0 = Math.floor(t0 * SR);
  let lp = 0;
  for (let j = 0; j < 0.08 * SR; j++) {
    const n = noise();
    lp += 0.5 * (n - lp);
    const v = (n - lp) * Math.exp(-j / SR / 0.018) * gain;
    put(s0 + j, v * (1 - pan) * 2, v * pan * 2, 0.15);
  }
}
function snap(t0, gain) {
  const s0 = Math.floor(t0 * SR);
  let lp = 0, lp2 = 0;
  for (let j = 0; j < 0.25 * SR; j++) {
    const tt = j / SR;
    const n = noise();
    lp += 0.35 * (n - lp); lp2 += 0.08 * (lp - lp2); // crude bandpass
    const body = Math.sin(2 * Math.PI * 190 * tt) * Math.exp(-tt / 0.04) * 0.4;
    const v = ((lp - lp2) * 1.6 + body) * Math.exp(-tt / 0.07) * gain;
    put(s0 + j, v, v, 0.45);
  }
}
for (let t = beatStart; t < beatEnd - 0.05; t += BEAT) {
  const b = Math.round((t - beatStart) / BEAT) % 4;
  const build = 0.75 + 0.25 * ramp(t, beatStart, CUE.clean);
  if (b === 0 || b === 2) kick(t, 0.3 * build);
  if (t >= 20 && (b === 1 || b === 3)) snap(t, 0.12);
  hat(t + BEAT / 2, 0.05 * build, 0.62);
  if (t >= CUE.clean) hat(t + BEAT * 0.75, 0.022, 0.38);
}

// ── Bass: warm sine on the root, pulsing with the beat
for (let i = Math.floor(beatStart * SR); i < Math.floor((beatEnd + 0.8) * SR) && i < N; i++) {
  const t = i / SR;
  const [root] = chordAt(t);
  const f = hz(root + 12 * (root < 40 ? 1 : 0));
  const pos = ((t - beatStart) % (BEAT / 2)) / (BEAT / 2);
  const env = (0.55 + 0.45 * Math.exp(-pos * 3)) * smooth(ramp(t, beatStart, beatStart + 0.3)) * (1 - smooth(ramp(t, beatEnd, beatEnd + 0.8)));
  const v = (Math.sin(2 * Math.PI * f * t) + 0.18 * Math.sin(4 * Math.PI * f * t)) * 0.11 * env;
  L[i] += v * duck[i]; R[i] += v * duck[i];
}

// ── Transitions: filtered-noise whooshes into each scene
function whoosh(tc, gain = 0.07, pre = 0.9, post = 0.5) {
  const s0 = Math.floor((tc - pre) * SR), s1 = Math.floor((tc + post) * SR);
  let lpL = 0, lpR = 0;
  for (let i = Math.max(0, s0); i < Math.min(N, s1); i++) {
    const t = i / SR;
    const x = t < tc ? smooth(ramp(t, tc - pre, tc)) : 1 - smooth(ramp(t, tc, tc + post));
    const c = 0.01 + 0.22 * x * x;
    lpL += c * (noise() - lpL); lpR += c * (noise() - lpR);
    const g = gain * x * 2.2;
    put(i, lpL * g, lpR * g, 0.4);
  }
}
[CUE.problem, CUE.product, CUE.clean, CUE.export, CUE.contacts, CUE.privacy].forEach((c) => whoosh(c));
whoosh(CUE.end, 0.09, 1.4, 0.4);

// ── UI foley: Extract click, file-drop pop, file "swish" on export
function blip(t0, f, gain, decay = 0.03) {
  const s0 = Math.floor(t0 * SR);
  for (let j = 0; j < 0.2 * SR; j++) {
    const tt = j / SR;
    const v = Math.sin(2 * Math.PI * f * tt) * Math.exp(-tt / decay) * gain;
    put(s0 + j, v, v, 0.3);
  }
}
blip(CUE.click, 1800, 0.12, 0.012); blip(CUE.click + 0.004, 900, 0.08, 0.02);
blip(CUE.drop, 420, 0.16, 0.05); blip(CUE.drop + 0.06, 840, 0.06, 0.04);
whoosh(CUE.files + 0.7, 0.035, 0.6, 0.4);
blip(17.75, 1320, 0.06, 0.08); blip(17.85, 1760, 0.06, 0.1); // extraction done chime

// ── End card: soft impact + shimmering bell chord
(() => {
  const s0 = Math.floor(CUE.end * SR);
  for (let j = 0; j < 2.5 * SR && s0 + j < N; j++) {
    const tt = j / SR;
    const v = Math.sin(2 * Math.PI * (38 + 30 * Math.exp(-tt / 0.08)) * tt) * Math.exp(-tt / 0.7) * 0.32;
    put(s0 + j, v, v, 0.2);
  }
  [77, 81, 84, 88, 91].forEach((m, k) => {
    const st = s0 + Math.floor(k * 0.07 * SR), w = 2 * Math.PI * hz(m) / SR, pan = 0.25 + k * 0.12;
    for (let j = 0; j < 5 * SR && st + j < N; j++) {
      const tt = j / SR;
      const v = (Math.sin(w * j) + 0.3 * Math.sin(2.01 * w * j) * Math.exp(-tt / 0.4)) * Math.exp(-tt / 1.6) * 0.028;
      put(st + j, v * (1 - pan) * 2, v * pan * 2, 0.7, 0.2);
    }
  });
})();

// ── Ping-pong delay (dotted 8th) → reverb
(() => {
  const d = Math.floor(BEAT * 0.75 * SR);
  for (let i = d; i < N; i++) {
    dlyL[i] += dlyR[i - d] * 0.42;
    dlyR[i] += dlyL[i - d] * 0.42;
  }
  for (let i = 0; i < N; i++) { L[i] += dlyL[i] * 0.35; R[i] += dlyR[i] * 0.35; revL[i] += dlyL[i] * 0.2; revR[i] += dlyR[i] * 0.2; }
})();

// ── Pad/bass/reverb ducking already applied to bass; apply gently to the whole bed under kicks
for (let i = 0; i < N; i++) { revL[i] *= duck[i]; revR[i] *= duck[i]; }

// ── Schroeder reverb (stereo, slightly different tunings per side)
function reverb(input, combs, aps, damp = 0.35, fb = 0.83) {
  const out = new Float32Array(N);
  for (const D of combs) {
    const buf = new Float32Array(D); let idx = 0, lp = 0;
    for (let i = 0; i < N; i++) {
      const y = buf[idx];
      lp = y * (1 - damp) + lp * damp;
      buf[idx] = input[i] + lp * fb;
      out[i] += y;
      idx = (idx + 1) % D;
    }
  }
  for (const D of aps) {
    const buf = new Float32Array(D); let idx = 0;
    for (let i = 0; i < N; i++) {
      const b = buf[idx], x = out[i];
      const y = -x + b;
      buf[idx] = x + b * 0.5;
      out[i] = y;
      idx = (idx + 1) % D;
    }
  }
  return out;
}
const k = SR / 44100;
const wetL = reverb(revL, [1557, 1617, 1491, 1422, 1277, 1356].map((d) => Math.floor(d * k * 1.6)), [225, 556, 441].map((d) => Math.floor(d * k)));
const wetR = reverb(revR, [1580, 1640, 1514, 1445, 1300, 1379].map((d) => Math.floor(d * k * 1.6)), [248, 579, 464].map((d) => Math.floor(d * k)));
for (let i = 0; i < N; i++) { L[i] += wetL[i] * 0.09; R[i] += wetR[i] * 0.09; }

// ── Master: gentle high-pass on the very lows, fades, normalise, soft clip
let hpL = 0, hpR = 0;
for (let i = 0; i < N; i++) {
  hpL += 0.0015 * (L[i] - hpL); hpR += 0.0015 * (R[i] - hpR);
  L[i] -= hpL * 0.5; R[i] -= hpR * 0.5;
  const t = i / SR;
  const fade = Math.min(1, t / 0.4) * (1 - smooth(ramp(t, DUR - 2.2, DUR)));
  L[i] *= fade; R[i] *= fade;
}
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const norm = 0.82 / peak;
const pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVE', 8);
pcm.write('fmt ', 12); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34);
pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const l = Math.tanh(L[i] * norm * 1.1) / Math.tanh(1.1), r = Math.tanh(R[i] * norm * 1.1) / Math.tanh(1.1);
  pcm.writeInt16LE(Math.round(clamp(l, -1, 1) * 32767), 44 + i * 4);
  pcm.writeInt16LE(Math.round(clamp(r, -1, 1) * 32767), 46 + i * 4);
}
const outDir = join(import.meta.dirname, 'out');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'music.wav'), pcm);
console.log('wrote out/music.wav', DUR + 's', 'peak scale', norm.toFixed(2));
