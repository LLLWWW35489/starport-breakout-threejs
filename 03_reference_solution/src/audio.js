// audio.js — 极简 WebAudio 合成音效（全部由振荡器 / 噪声合成，无外部音频文件）
let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.25;
    master.connect(ctx.destination);
  } catch (e) { ctx = null; }
  return ctx;
}

function tone(freq, dur, type = 'square', gain = 0.4, slide = 0) {
  if (muted) return;
  const c = ensure(); if (!c) return;
  if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
  const t0 = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(dur = 0.15, gain = 0.35) {
  if (muted) return;
  const c = ensure(); if (!c) return;
  if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let s = 1;
  for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  const src = c.createBufferSource(); src.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  src.connect(g); g.connect(master);
  src.start();
}

export function createAudio() {
  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; },
    handleEvents(events) {
      for (const ev of events) {
        if (ev.type === 'shoot') tone(ev.weapon === 2 ? 180 : (ev.weapon === 1 ? 140 : 640), 0.05, ev.weapon === 0 ? 'square' : 'sawtooth', 0.12, -80);
        else if (ev.type === 'kill') noise(0.12, 0.25), tone(220, 0.09, 'triangle', 0.18, 180);
        else if (ev.type === 'playerHit') tone(110, 0.25, 'sawtooth', 0.35, -60);
        else if (ev.type === 'bomb') noise(0.5, 0.5), tone(70, 0.5, 'sine', 0.4, 30);
        else if (ev.type === 'pickup') tone(880, 0.12, 'sine', 0.25, 300);
        else if (ev.type === 'dash') tone(420, 0.08, 'sine', 0.16, 400);
        else if (ev.type === 'waveClear') tone(523, 0.16, 'triangle', 0.25), tone(784, 0.22, 'triangle', 0.2);
        else if (ev.type === 'waveStart') tone(392, 0.2, 'sawtooth', 0.16);
        else if (ev.type === 'bossPhase') tone(160, 0.5, 'sawtooth', 0.3, -50);
        else if (ev.type === 'enemyShoot') tone(300, 0.05, 'triangle', 0.08);
        else if (ev.type === 'telegraph') tone(260, 0.12, 'square', 0.1, 120);
        else if (ev.type === 'victory') { tone(523, 0.2, 'triangle', 0.3); setTimeout(() => tone(659, 0.2, 'triangle', 0.3), 160); setTimeout(() => tone(784, 0.35, 'triangle', 0.3), 320); }
        else if (ev.type === 'gameOver') tone(180, 0.7, 'sawtooth', 0.3, -120);
      }
    }
  };
}