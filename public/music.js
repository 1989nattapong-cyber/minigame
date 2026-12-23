// Original Web Audio score. A short lookahead keeps percussion on the beat when rendering SVG.
let ac,
  master,
  comp,
  noise,
  muted = false,
  step = 0,
  next = 0,
  phase = "",
  hot = false,
  game = 0,
  phone = false,
  prev = 0,
  red = false,
  time = 0,
  vol = 0.78;
const button = () => document.getElementById("audio");
export const soundBtn =
  '<button id="audio">เปิดเสียง</button><button id="testSound">ลองเสียง</button><input id="volume" aria-label="ระดับเสียง" type="range" min="0" max="100" value="78">';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function control() {
  if (!ac) return;
  master.gain.setTargetAtTime(
    muted ? 0 : vol * (phone ? 0.46 : 1),
    ac.currentTime,
    0.014,
  );
  button().textContent = muted || ac.state !== "running" ? "เปิดเสียง" : "ปิดเสียง";
  button().classList.toggle("silent", muted || ac.state !== "running");
}
function unlock() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(master);
    master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const v = noise.getChannelData(0);
    for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
    ac.onstatechange = control;
    setInterval(score, 40);
  }
  if (ac.state !== "running") ac.resume();
  control();
}
function tone(f, d = 0.16, a = 0.18, w = "sine", t = ac?.currentTime, end = f) {
  if (!ac || muted) return;
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = w;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(end, t + d * 0.83);
  g.gain.setValueAtTime(0.00001, t);
  g.gain.linearRampToValueAtTime(a, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(comp);
  o.start(t);
  o.stop(t + d + 0.01);
}
function wash(t, cut = 5000, d = 0.1, a = 0.12) {
  const o = ac.createBufferSource(),
    filter = ac.createBiquadFilter(),
    g = ac.createGain();
  o.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.value = cut;
  g.gain.setValueAtTime(a, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(filter).connect(g).connect(comp);
  o.start(t);
  o.stop(t + d);
}
function bell(m, t, v = 0.24, d = 0.48) {
  tone(hz(m), d, v, "triangle", t);
  tone(hz(m + 12), d * 0.68, v * 0.35, "sine", t);
  tone(hz(m + 19), 0.16, v * 0.19, "sine", t);
  tone(hz(m), d * 0.8, v * 0.13, "sine", t + 0.155);
}
function fanfare(win = false) {
  if (!ac || muted) return;
  const t = ac.currentTime;
  (win ? [60, 64, 67, 72, 76, 79, 84, 79, 84] : [67, 72, 76, 79, 84]).forEach(
    (n, i) => {
      bell(n, t + i * 0.115, 0.36, 0.72);
      if (win) tone(hz(n - 12), 0.55, 0.2, "triangle", t + i * 0.115);
    },
  );
  if (win)
    for (let i = 0; i < 4; i++) {
      wash(t + 0.31 * i, 2400, 0.74, 0.42);
      tone(175, 0.4, 0.64, "sine", t + 0.31 * i, 46);
    }
}
function score() {
  if (
    !ac ||
    muted ||
    phone ||
    ac.state !== "running" ||
    !["lobby", "intro", "play"].includes(phase)
  )
    return;
  const active = phase === "play",
    dur = 30 / (active ? (hot ? 164 : 136) : 106);
  if (next < ac.currentTime) next = ac.currentTime + 0.01;
  while (next < ac.currentTime + 0.13) {
    const i = step % 32,
      j = i % 8,
      t = next,
      base = [48, 43, 45, 41][i >> 3],
      amp = active ? 1 : 0.62;
    const melody = [
      72, 76, 79, 81, 79, 76, 74, 67, 71, 74, 79, 83, 81, 79, 74, 71, 69, 72,
      76, 79, 81, 84, 81, 76, 77, 81, 84, 86, 84, 81, 79, 74,
    ];
    if (j % 2 === 0) tone(162, 0.33, 0.63 * amp, "sine", t, 47);
    if (j % 4 === 2) {
      wash(t, 1700, 0.2, 0.36 * amp);
      wash(t + 0.02, 2250, 0.13, 0.2 * amp);
    }
    if (j % 2 || hot) wash(t, 7700, 0.09, 0.135 * amp);
    if ([0, 3, 4, 6].includes(j))
      tone(
        hz(base - (j === 3 ? 0 : 12)),
        dur * 1.85,
        0.38 * amp,
        "triangle",
        t,
      );
    if (j === 1 || j === 5)
      for (let n of [0, base === 45 ? 3 : 4, 7])
        tone(hz(base + n + 12), 0.26, 0.079 * amp, "triangle", t);
    if (hot || ![1, 5, 7].includes(j))
      bell(melody[(i + 8 * (game % 4)) % 32], t, 0.15 * amp, 0.32);
    step++;
    next += dur;
  }
}
export function setup(isPhone = false) {
  phone = isPhone;
  const b = button();
  b.classList.add("silent");
  b.onclick = () => {
    muted = !!ac && ac.state === "running" && !muted;
    unlock();
    if (!muted) fanfare();
  };
  const slider = document.getElementById("volume");
  if (slider)
    slider.oninput = () => {
      vol = slider.value / 100;
      muted = !vol;
      unlock();
    };
  const test = document.getElementById("testSound");
  if (test)
    test.onclick = () => {
      muted = false;
      if (!vol) {
        vol = 0.78;
        slider.value = 78;
      }
      unlock();
      fanfare(true);
    };
  document.addEventListener(
    "click",
    (e) => {
      if (
        !muted &&
        !e.target.closest("#audio,#testSound,#volume,a") &&
        (!ac || ac.state !== "running")
      ) {
        unlock();
        if (!phone) bell(76, ac.currentTime);
      }
    },
    true,
  );
}
export function tap(g, stop = false) {
  if (muted) return;
  if (!ac || ac.state !== "running") unlock();
  const t = ac.currentTime;
  if (t - time < 0.064) return;
  time = t;
  if (stop) {
    tone(220, 0.24, 0.4, "triangle", t, 68);
    return;
  }
  const f =
    [430, 165, 235, 330, 510, 660, 245, 140, 480, 590][g] *
    (1 + Math.random() * 0.12);
  tone(
    f,
    0.165,
    0.35,
    "sine",
    t,
    [1200, 74, 110, 730, 265, 1180, 890, 60, 1080, 830][g],
  );
  if ([1, 2, 3, 6, 7, 9].includes(g))
    wash(t, g === 3 ? 2500 : 1400, 0.12, 0.24);
  if ([4, 5, 8].includes(g)) tone(f * 1.4, 0.1, 0.18, "sine", t + 0.055, f * 2);
}
export function update(s, display) {
  const change = phase !== s.phase,
    prior = hot;
  game = s.game;
  hot = s.hot;
  phase = s.phase;
  if (change) {
    step = 0;
    next = 0;
  }
  if (!ac || muted) return;
  const t = ac.currentTime,
    n =
      phase === "count"
        ? Math.min(3, Math.ceil((s.start - s.now) / 1000))
        : Math.ceil(s.left / 1000);
  if (change) {
    if (phase === "play") {
      tone(370, 0.5, 0.36, "triangle", t, 1480);
      wash(t, 3100, 0.6, 0.4);
      bell(84, t + 0.16);
    }
    if (phase === "intro") fanfare();
    if (phase === "end" || phase === "final") fanfare(true);
    if (phase === "paused") tone(560, 0.45, 0.33, "sine", t, 220);
  }
  if (
    (change || n !== prev) &&
    (phase === "count" || (phase === "play" && n <= 5))
  ) {
    bell(phase === "count" ? 76 - n * 2 : 84 - n, t, 0.42);
    tone(190, 0.29, 0.58, "sine", t, 48);
  }
  if (phase === "play") {
    if (display && s.raw[0] + s.raw[1] > (update.raw || 0)) tap(s.game, s.stop);
    if (!prior && hot) fanfare();
    if (red !== s.stop && game === 9)
      tone(s.stop ? 840 : 360, 0.32, 0.4, "triangle", t, s.stop ? 160 : 980);
  }
  red = s.stop;
  prev = n;
  update.raw = s.raw[0] + s.raw[1];
}
