/* ================= 环境音效（Web Audio 合成，无外部文件） ================= */
const AudioFX = (function () {
  let ctx = null;
  let master = null;
  let muted = localStorage.getItem("mve_muted") === "1";
  let pulseNodes = [];
  let noiseNodes = [];

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function setMuted(m) {
    muted = !!m;
    localStorage.setItem("mve_muted", muted ? "1" : "0");
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
    updateButton();
  }
  function isMuted() { return muted; }

  /* 推演：低频脉冲（55Hz 正弦 + 2.4Hz 起伏包络） */
  function startBootPulse() {
    const c = ensure();
    if (!c || muted) return;
    stopBootPulse();
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 55;
    const g = c.createGain();
    g.gain.value = 0.001;
    const lfo = c.createOscillator();
    lfo.frequency.value = 2.4;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.1;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    osc.connect(g);
    g.connect(master);
    osc.start();
    lfo.start();
    pulseNodes = [osc, lfo, g];
  }
  function stopBootPulse() {
    pulseNodes.forEach((n) => { try { n.stop(); n.disconnect(); } catch (e) { /* 忽略 */ } });
    pulseNodes = [];
  }

  /* 进入宇宙：星海白噪音（低通滤波的粉噪声） */
  function startStarNoise() {
    const c = ensure();
    if (!c || muted) return;
    stopStarNoise();
    const len = Math.floor(c.sampleRate * 2);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.4;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const g = c.createGain();
    g.gain.value = 0.05;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
    noiseNodes = [src, g];
  }
  function stopStarNoise() {
    noiseNodes.forEach((n) => { try { n.stop(); n.disconnect(); } catch (e) { /* 忽略 */ } });
    noiseNodes = [];
  }

  function updateButton() {
    const b = document.querySelector("#btnSound");
    if (b) {
      b.textContent = muted ? "🔇" : "🔊";
      b.classList.toggle("off", muted);
    }
  }

  return {
    ensure,
    setMuted,
    isMuted,
    startBootPulse,
    stopBootPulse,
    startStarNoise,
    stopStarNoise,
    updateButton,
  };
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", AudioFX.updateButton);
} else {
  AudioFX.updateButton();
}
