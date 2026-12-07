/* Тихие необязательные звуки (по умолчанию выключены, без автозапуска — только по действию игрока). */
let ctx: AudioContext | null = null;

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.04, delay = 0) {
  try {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur);
  } catch {
    /* звук недоступен — не важно */
  }
}

export const sfx = {
  snap: () => tone(1400, 0.05, 'square', 0.02),
  ok: () => {
    tone(660, 0.09, 'triangle', 0.035);
    tone(990, 0.12, 'triangle', 0.03, 0.08);
  },
  bad: () => tone(220, 0.14, 'sine', 0.035),
  stamp: () => tone(140, 0.08, 'square', 0.03),
};
