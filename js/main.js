/* ================= 主程序 ================= */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  /* ---------- 星海背景 ---------- */
  const canvas = $("#starfield");
  const ctx = canvas.getContext("2d");
  let stars = [];

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    initStars();
  }

  function initStars() {
    const count = Math.min(320, Math.floor((canvas.width * canvas.height) / 4200));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.3 + 0.2,
      depth: Math.random(),
      tw: Math.random() * Math.PI * 2,
      twSpeed: 0.004 + Math.random() * 0.02,
    }));
  }

  let shooting = null;
  function drawStarfield(t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      const alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.twSpeed + s.tw));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(210, 228, 255, ${alpha * (0.35 + s.depth * 0.65)})`;
      ctx.fill();
    }
    if (!shooting || shooting.done) {
      if (Math.random() < 0.0025) {
        const fromX = Math.random() * canvas.width * 0.8 + canvas.width * 0.1;
        shooting = { x: fromX, y: Math.random() * canvas.height * 0.4, vx: 7 + Math.random() * 4, vy: 2.4 + Math.random() * 1.6, life: 0 };
      }
    }
    if (shooting && !shooting.done) {
      shooting.life += 1;
      shooting.x += shooting.vx;
      shooting.y += shooting.vy;
      const tail = 14;
      const grad = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x - shooting.vx * tail, shooting.y - shooting.vy * tail);
      grad.addColorStop(0, "rgba(255,255,255,0.95)");
      grad.addColorStop(1, "rgba(126,231,255,0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(shooting.x, shooting.y);
      ctx.lineTo(shooting.x - shooting.vx * tail, shooting.y - shooting.vy * tail);
      ctx.stroke();
      if (shooting.life > 90 || shooting.x > canvas.width + 40) shooting.done = true;
    }
    requestAnimationFrame(drawStarfield);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (engine) drawOcean(); }, 200);
  });
  requestAnimationFrame(drawStarfield);

  /* ---------- 表单初始化 ---------- */
  function fillMbtiOptions(sel) {
    sel.innerHTML = Object.entries(MBTI_INFO)
      .map(([code, info]) => `<option value="${code}">${code} · ${info.zh}</option>`)
      .join("");
  }
  $$(".mbti-select").forEach(fillMbtiOptions);

  function buildInterestChips(id) {
    const host = document.querySelector(`[data-target="${id}"]`);
    host.innerHTML = INTEREST_LIST.map(
      (it, i) => `<button type="button" class="chip" data-value="${it}" ${i < 3 ? "data-pre='1'" : ""}>${it}</button>`
    ).join("");
  }
  buildInterestChips("aInterests");
  buildInterestChips("bInterests");

  /* 单选与多选交互 */
  document.addEventListener("click", (e) => {
    if (e.target.classList.contains("radio")) {
      const tgt = e.target;
      tgt.parentElement.querySelectorAll(".radio").forEach((b) => b.classList.remove("active"));
      tgt.classList.add("active");
      $(`#${tgt.dataset.target}`).value = tgt.dataset.value;
    }
    if (e.target.classList.contains("chip") && !e.target.classList.contains("add-chip")) {
      const tgt = e.target;
      const multi = tgt.parentElement.classList.contains("multi");
      if (multi) {
        tgt.classList.toggle("active");
      } else {
        tgt.parentElement.querySelectorAll(".chip").forEach((b) => b.classList.remove("active"));
        tgt.classList.add("active");
      }
    }
  });

  /* 默认选中的兴趣前三个 */
  $$(".chip-row.multi .chip[data-pre]").forEach((c) => c.classList.add("active"));

  /* 自定义兴趣 */
  function addCustomInterest(input) {
    const val = input.value.trim();
    if (!val) return;
    const host = input.closest(".field").querySelector(".chip-row.multi");
    const existing = [...host.querySelectorAll(".chip")].find((c) => c.dataset.value === val);
    if (existing) {
      existing.classList.add("active");
      input.value = "";
      return;
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip active";
    btn.dataset.value = val;
    btn.textContent = val;
    host.appendChild(btn);
    input.value = "";
  }
  document.addEventListener("click", (e) => {
    if (e.target.classList.contains("add-chip")) {
      const wrap = e.target.closest(".custom-interest");
      if (wrap) addCustomInterest(wrap.querySelector("input"));
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches(".custom-interest input")) {
      e.preventDefault();
      addCustomInterest(e.target);
    }
  });

  /* 生日选择器（年/月/日 + 星座提示） */
  function buildBirthPicker(prefix, yearAgo, month, day) {
    const yearSel = $(`#${prefix}Year`);
    const monthSel = $(`#${prefix}Month`);
    const daySel = $(`#${prefix}Day`);
    const now = new Date().getFullYear();
    for (let y = now; y >= now - 90; y--) yearSel.appendChild(new Option(y, y));
    for (let m = 1; m <= 12; m++) monthSel.appendChild(new Option(m, m));
    function refreshZodiac() {
      const z = getZodiac(+monthSel.value, +daySel.value);
      const info = ZODIAC_INFO[z];
      const el = $(`#${prefix}Zodiac`);
      if (el) el.textContent = `${info.symbol} ${z}座`;
    }
    function setDays() {
      const n = new Date(+yearSel.value, +monthSel.value, 0).getDate();
      const cur = +daySel.value;
      daySel.innerHTML = "";
      for (let d = 1; d <= n; d++) daySel.appendChild(new Option(d, d));
      daySel.value = Math.min(cur || 1, n);
      refreshZodiac();
    }
    yearSel.onchange = setDays;
    monthSel.onchange = setDays;
    daySel.onchange = refreshZodiac;
    yearSel.value = now - yearAgo;
    monthSel.value = month;
    setDays();
    daySel.value = day;
    refreshZodiac();
  }
  buildBirthPicker("a", 22, 4, 17);
  buildBirthPicker("b", 24, 11, 3);

  function readPerson(prefix) {
    return {
      name: $(`#${prefix}Name`).value.trim(),
      mbti: $(`#${prefix}Mbti`).value,
      birth: `${$(`#${prefix}Year`).value}-${String($(`#${prefix}Month`).value).padStart(2, "0")}-${String($(`#${prefix}Day`).value).padStart(2, "0")}`,
      gender: $(`#${prefix}Gender`).value,
      rhythm: document.querySelector(`[data-target="${prefix}Rhythm"] .chip.active`)?.dataset.value || "",
      interests: $$(`[data-target="${prefix}Interests"] .chip.active`).map((c) => c.dataset.value),
      belief: $(`#${prefix}Belief`).value.trim(),
    };
  }

  /* ---------- 提示 ---------- */
  const toast = document.createElement("div");
  toast.className = "toast hidden";
  document.body.appendChild(toast);
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.remove("hidden");
    toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  /* ---------- 推演 ---------- */
  const inputPanel = $("#inputPanel");
  const loadingPanel = $("#loadingPanel");
  const resultsPanel = $("#resultsPanel");
  const btnLaunch = $("#btnLaunch");
  const btnAgain = $("#btnAgain");
  const btnRandom = $("#btnRandom");
  const logLine = $("#logLine");
  const progressBar = $("#progressBar");
  const oceanCanvas = $("#oceanCanvas");
  const oceanCtx = oceanCanvas.getContext("2d");

  let engine = null;
  let booting = false;

  btnLaunch.addEventListener("click", () => {
    const p1 = readPerson("a");
    const p2 = readPerson("b");
    if (!p1.birth || !p2.birth) {
      showToast("请先输入两位旅行者的生日");
      return;
    }
    currentP1 = p1;
    currentP2 = p2;
    runSimulation(p1, p2);
  });

  function runSimulation(p1, p2) {
    if (booting) return;
    booting = true;
    btnLaunch.disabled = true;
    btnLaunch.classList.add("disabled");
    inputPanel.classList.add("hidden");
    resultsPanel.classList.add("hidden");
    loadingPanel.classList.remove("hidden");
    showGenLoading();
    AudioFX.startBootPulse();
    loadingPanel.scrollIntoView({ behavior: "smooth", block: "center" });

    let i = 0;
    const total = BOOT_LOGS.length;
    const timer = setInterval(() => {
      i++;
      logLine.textContent = BOOT_LOGS[Math.min(i - 1, total - 1)];
      progressBar.style.width = `${(i / total) * 100}%`;
      if (i >= total) {
        clearInterval(timer);
        setTimeout(() => {
          engine = simulateUniverses(p1, p2, 2048);
          booting = false;
          btnLaunch.disabled = false;
          btnLaunch.classList.remove("disabled");
          AudioFX.stopBootPulse();
          loadingPanel.classList.add("hidden");
          hideGenLoading();
          resultsPanel.classList.remove("hidden");
          requestAnimationFrame(() => requestAnimationFrame(() => {
            renderResults();
            resultsPanel.scrollIntoView({ behavior: "smooth", block: "start" });
          }));
        }, 450);
      }
    }, 330);
  }

  /* ---------- 结果渲染 ---------- */
  function countUp(el, target, decimals, suffix) {
    const dur = 1400;
    const t0 = performance.now();
    function tick(t) {
      const p = Math.min(1, (t - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * ease).toFixed(decimals) + (suffix || "");
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function renderResults() {
    const metUniverses = engine.universes.filter((u) => u.met);
    const missCount = engine.count - metUniverses.length;
    const pct = (metUniverses.length / engine.count) * 100;

    countUp($("#probNumber"), pct, 1);
    $("#statSoul").textContent = engine.soul.value;

    const quote = pct >= 60
      ? `在如此多的世界里，他们都找到了彼此。这已不是巧合，而是宇宙反复确认的答案。`
      : pct >= 25
      ? `他们在少数世界里交会，在更多世界里平行。而概率从不承诺什么——它只是把选择，留给了踏入的那一刻。`
      : `他们的轨道大多错过了，却仍留下几个灯火般的世界。命运不偏心，但总有一两扇门，是特意为你留的。`;
    $("#probQuote").textContent = quote;

    renderDestiny(metUniverses);
    drawOcean(engine);
    drawRadar();
    recordHistory(pct, engine.soul.value);
    renderHistory(pct);
  }

  function renderDestiny(metUniverses) {
    const top = [...metUniverses].sort((a, b) => b.strength - a.strength).slice(0, 3);
    const grid = $("#destinyGrid");
    grid.innerHTML = "";
    top.forEach((u, idx) => {
      const card = document.createElement("div");
      card.className = "destiny-card";
      card.innerHTML = `
        <div class="destiny-rank">RANK 0${idx + 1} · 缘分强度</div>
        <div class="destiny-id">${u.code} · ${u.year} 年</div>
        <p class="destiny-line">${u.place}。${u.echo}。</p>
        <div class="destiny-strength"><span>${u.strength}</span><span class="strength-bar"><i style="width:${u.strength}%"></i></span></div>
      `;
      card.addEventListener("click", () => openStory(u));
      grid.appendChild(card);
    });
  }

  let currentP1 = null, currentP2 = null;

  /* ---------- 宇宙之海（3D 立体星图） ---------- */
  const oceanState = {
    dots: [],        // 三维空间中的星尘 {x,y,z,tx,ty,tz,u,glow}
    lastProjected: [],
    style: 0,
    R: 0,
    cloudSeeds: [],
    yaw: 0.45, pitch: 0.3, zoom: 1, targetZoom: 1, panX: 0, panY: 0,
    yawVel: 0, pitchVel: 0, panVelX: 0, panVelY: 0,
    dragging: false, panMode: false,
    lastX: 0, lastY: 0, moved: 0,
    hovered: null,
    pinchDist: 0,
    touch: null,
    _lastPct: 0,
    focus: null,
    pendingOpen: null,
  };
  window.__oceanDebug = oceanState; /* 调试/QA 用 */
  let oceanAnimId = null;

  function hashNoise(i, salt) {
    const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function makeGlowSprite(inner, mid, outer) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.3, mid);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  const GLOW_GOLD = makeGlowSprite("rgba(255,244,214,1)", "rgba(255,211,122,0.55)", "rgba(255,180,80,0)");
  const GLOW_CYAN = makeGlowSprite("rgba(224,250,255,1)", "rgba(126,231,255,0.4)", "rgba(80,160,255,0)");
  const GLOW_VIOLET = makeGlowSprite("rgba(238,224,255,1)", "rgba(192,132,252,0.4)", "rgba(140,80,255,0)");
  const GLOW_PINK = makeGlowSprite("rgba(255,236,246,1)", "rgba(255,158,207,0.42)", "rgba(255,90,160,0)");
  const GLOW_GREEN = makeGlowSprite("rgba(226,255,242,1)", "rgba(120,255,190,0.4)", "rgba(60,220,160,0)");

  /* ---------- 生成动画：粒子向心旋涡星系 ---------- */
  function runParticleBurst(canvas, size) {
    const ctx = canvas.getContext("2d");
    canvas.width = size;
    canvas.height = size;
    const cx = size / 2, cy = size / 2;
    const colors = ["#7ee7ff", "#c084fc", "#ffd37a", "#ffffff"];
    const spawn = () => {
      const ang = Math.random() * Math.PI * 2;
      return {
        ang,
        rad: size * (0.34 + Math.random() * 0.44),
        speed: 0.006 + Math.random() * 0.014,
        size: 0.6 + Math.random() * 1.7,
        color: colors[(Math.random() * colors.length) | 0],
        tw: Math.random() * Math.PI * 2,
        prevX: 0,
        prevY: 0,
      };
    };
    const particles = Array.from({ length: 150 }, spawn);
    let raf = null;
    function frame(t) {
      const el = t / 1000;
      ctx.clearRect(0, 0, size, size);
      /* 旋转轨道环 */
      ctx.strokeStyle = "rgba(126,231,255,0.32)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.4, el * 0.7, el * 0.7 + Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = "rgba(192,132,252,0.26)";
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.32, -el * 0.55, -el * 0.55 + Math.PI * 1.15);
      ctx.stroke();
      /* 向心粒子 */
      for (const p of particles) {
        p.ang += p.speed * (1 - p.rad / (size * 0.8));
        p.rad -= 0.22 + p.speed * 16;
        if (p.rad < 2) Object.assign(p, spawn());
        const x = cx + Math.cos(p.ang) * p.rad;
        const y = cy + Math.sin(p.ang) * p.rad * 0.85;
        const tw = 0.55 + 0.45 * Math.sin(t / 600 + p.tw);
        if (p.prevX) {
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = 0.16 * tw;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        ctx.globalAlpha = tw;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
        p.prevX = x;
        p.prevY = y;
      }
      ctx.globalAlpha = 1;
      /* 炽白核心 */
      const pulse = 1 + 0.12 * Math.sin(t / 300);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.17 * pulse);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.25, "rgba(126,231,255,0.5)");
      g.addColorStop(1, "rgba(192,132,252,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.17 * pulse, 0, Math.PI * 2);
      ctx.fill();
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }

  let genAnimStop = null;
  let storyAnimStop = null;
  function showGenLoading() {
    if (!genAnimStop) genAnimStop = runParticleBurst($("#genCanvas"), 220);
  }
  function hideGenLoading() {
    if (genAnimStop) { genAnimStop(); genAnimStop = null; }
  }
  function showStoryLoading() {
    if (!storyAnimStop) storyAnimStop = runParticleBurst($("#storyGenCanvas"), 120);
  }
  function hideStoryLoading() {
    if (storyAnimStop) { storyAnimStop(); storyAnimStop = null; }
  }

  function findOceanDot(x, y) {
    let best = null, bestD = 16;
    for (const p of oceanState.lastProjected) {
      const dist = Math.hypot(p.sx - x, p.sy - y);
      if (dist < bestD) { best = { d: p.d, x: p.sx, y: p.sy }; bestD = dist; }
    }
    return best;
  }

  function drawOcean() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = oceanCanvas.clientWidth;
    const h = oceanCanvas.clientHeight;
    if (!w || !h) { setTimeout(drawOcean, 60); return; }
    oceanCanvas.width = w * dpr;
    oceanCanvas.height = h * dpr;
    oceanCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* 银河：中心棒状核球 + 旋臂 + 铺满盘面的场星 */
    oceanState.dots.length = 0;
    const R = Math.min(w, h) * 0.47;
    const n = engine.universes.length;
    const st = oceanState;
    st.R = R;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const h1 = hashNoise(i, 1), h2 = hashNoise(i, 2);
      const roll = hashNoise(i, 7);
      let g;
      if (t < 0.16) {
        /* 棒状核球：沿 x 方向拉长的椭圆，是银河的标志 */
        g = {
          x: (h1 - 0.5) * R * 0.44,
          y: (h2 - 0.5) * R * 0.1,
          z: (hashNoise(i, 4) - 0.5) * R * 0.16,
        };
      } else if (roll < 0.42) {
        /* 旋臂恒星：宽而松的臂 */
        const arm = i % 2;
        const rad = Math.pow(t, 0.55) * R * 0.95;
        const ang = arm * Math.PI + t * 2.1 + (h1 - 0.5) * 1.15;
        g = {
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          z: (h2 - 0.5) * R * 0.1,
        };
      } else {
        /* 场星：均匀铺满银盘，让银河看起来是完整的盘 */
        const rad = Math.sqrt(Math.max(0.03, h1)) * R * 0.95;
        const ang = h2 * Math.PI * 2;
        g = {
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          z: (hashNoise(i, 8) - 0.5) * R * 0.06,
        };
      }
      oceanState.dots.push({
        x: g.x, y: g.y, z: g.z,
        u: engine.universes[i],
        glow: hashNoise(i, 3) < 0.45 ? GLOW_CYAN : GLOW_VIOLET,
      });
    }

    /* 背景散星与星云尘埃 */
    const bgStars = Array.from({ length: 190 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() * 1.1 + 0.3,
      a: 0.08 + Math.random() * 0.35,
      tw: Math.random() * Math.PI * 2,
      sp: 0.003 + Math.random() * 0.015,
    }));
    if (!st.cloudSeeds.length) {
      for (let i = 0; i < 12; i++) {
        const t = Math.random();
        const arm = i % 2;
        const rad = (0.25 + t * 0.75) * R * 0.95;
        const ang = arm * Math.PI + t * 2.6 + (Math.random() - 0.5) * 0.7;
        st.cloudSeeds.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          z: (Math.random() - 0.5) * R * 0.25,
          r: 30 + Math.random() * 50,
          alpha: 0.02 + Math.random() * 0.025,
          i,
        });
      }
    }

    const cx = w / 2, cy = h / 2;
    const FOCAL = 760;
    if (oceanAnimId) cancelAnimationFrame(oceanAnimId);

    function frame(t) {
      const st = oceanState;
      st.zoom += (st.targetZoom - st.zoom) * 0.16;

      /* 惯性：松手后继续滑行并逐渐减速 */
      if (!st.dragging && !st.focus) {
        if (Math.abs(st.yawVel) > 0.00004 || Math.abs(st.pitchVel) > 0.00004 ||
            Math.abs(st.panVelX) > 0.02 || Math.abs(st.panVelY) > 0.02) {
          st.yaw += st.yawVel;
          st.pitch = Math.max(-1.25, Math.min(1.25, st.pitch + st.pitchVel));
          st.panX += st.panVelX;
          st.panY += st.panVelY;
          st.yawVel *= 0.95;
          st.pitchVel *= 0.95;
          st.panVelX *= 0.92;
          st.panVelY *= 0.92;
        }
      }

      /* 双击聚焦：镜头飞向目标星点 */
      if (st.focus) {
        st.panX += (st.focus.panX - st.panX) * 0.09;
        st.panY += (st.focus.panY - st.panY) * 0.09;
        if (Math.abs(st.focus.panX - st.panX) < 2 && Math.abs(st.focus.panY - st.panY) < 2 &&
            Math.abs(st.zoom - st.targetZoom) < 0.06) {
          const u = st.focus.u;
          st.focus = null;
          setTimeout(() => openStory(u), 260);
        }
      }

      const cosY = Math.cos(st.yaw), sinY = Math.sin(st.yaw);
      const cosX = Math.cos(st.pitch), sinX = Math.sin(st.pitch);

      oceanCtx.clearRect(0, 0, w, h);
      const bg = oceanCtx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25);
      bg.addColorStop(0, "rgba(30,42,96,0.9)");
      bg.addColorStop(0.55, "rgba(10,16,44,0.8)");
      bg.addColorStop(1, "rgba(3,5,16,0.96)");
      oceanCtx.fillStyle = bg;
      oceanCtx.fillRect(0, 0, w, h);

      for (const s of bgStars) {
        oceanCtx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(t / 800 + s.tw));
        oceanCtx.beginPath();
        oceanCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        oceanCtx.fillStyle = "rgba(200,220,255,1)";
        oceanCtx.fill();
      }
      oceanCtx.globalAlpha = 1;

      const core = oceanCtx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.55);
      core.addColorStop(0, "rgba(126,231,255,0.24)");
      core.addColorStop(0.6, "rgba(192,132,252,0.07)");
      core.addColorStop(1, "transparent");
      oceanCtx.fillStyle = core;
      oceanCtx.fillRect(0, 0, w, h);

      /* 星云尘埃（随星系一同旋转） */
      st.cloudSeeds.forEach((seed, i) => {
        const cl = seed;
        const sprite = i % 2 ? GLOW_VIOLET : GLOW_CYAN;
        const x1 = cl.x * cosY - cl.z * sinY;
        const z1 = cl.x * sinY + cl.z * cosY;
        const y1 = cl.y * cosX - z1 * sinX;
        const z2 = cl.y * sinX + z1 * cosX;
        if (z2 < -FOCAL * 0.9) return;
        const s = (FOCAL / (FOCAL + z2)) * st.zoom;
        const sx = cx + st.panX + x1 * s;
        const sy = cy + st.panY + y1 * s;
        const rr = cl.r * s * 1.6;
        oceanCtx.globalAlpha = cl.alpha;
        oceanCtx.drawImage(sprite, sx - rr, sy - rr, rr * 2, rr * 2);
      });
      oceanCtx.globalAlpha = 1;

      const projected = [];
      for (const d of st.dots) {
        const x1 = d.x * cosY - d.z * sinY;
        const z1 = d.x * sinY + d.z * cosY;
        const y1 = d.y * cosX - z1 * sinX;
        const z2 = d.y * sinX + z1 * cosX;
        if (z2 < -FOCAL * 0.88) continue;
        const s = (FOCAL / (FOCAL + z2)) * st.zoom;
        projected.push({ sx: cx + st.panX + x1 * s, sy: cy + st.panY + y1 * s, s, z: z2, d });
      }
      projected.sort((a, b) => b.z - a.z);
      st.lastProjected = projected;

      for (const p of projected) {
        const twinkle = 0.6 + 0.4 * Math.sin(t / 700 + p.d.u.id * 1.7);
        const depth = Math.max(0.4, 1 - Math.abs(p.z) / (R * 0.5));
        const base = Math.max(0.9, p.s * 1.2 * twinkle);
        if (p.d.u.met) {
          oceanCtx.globalAlpha = 0.7 * depth;
          oceanCtx.drawImage(GLOW_GOLD, p.sx - base * 1.7, p.sy - base * 1.7, base * 3.4, base * 3.4);
          oceanCtx.globalAlpha = 0.95 * depth;
          oceanCtx.fillStyle = "rgba(255,246,220,1)";
          oceanCtx.beginPath();
          oceanCtx.arc(p.sx, p.sy, Math.max(0.8, base * 0.5), 0, Math.PI * 2);
          oceanCtx.fill();
        } else {
          oceanCtx.globalAlpha = 0.3 * depth;
          oceanCtx.drawImage(p.d.glow, p.sx - base, p.sy - base, base * 2, base * 2);
          oceanCtx.globalAlpha = 0.85 * depth * twinkle;
          oceanCtx.fillStyle = "rgba(238,244,255,0.95)";
          oceanCtx.beginPath();
          oceanCtx.arc(p.sx, p.sy, Math.max(0.5, base * 0.3), 0, Math.PI * 2);
          oceanCtx.fill();
        }
      }
      oceanCtx.globalAlpha = 1;

      const pct = Math.round(st.zoom * 100);
      if (pct !== st._lastPct) {
        st._lastPct = pct;
        $("#oceanZoomLabel").textContent = pct + "%";
      }

      const hov = st.hovered;
      if (hov && hov.d) {
        oceanCtx.strokeStyle = hov.d.u.met ? "rgba(255,211,122,0.85)" : "rgba(126,231,255,0.6)";
        oceanCtx.lineWidth = 1.2;
        oceanCtx.beginPath();
        oceanCtx.arc(hov.x, hov.y, 9, 0, Math.PI * 2);
        oceanCtx.stroke();
        oceanCtx.font = "11px 'Noto Sans SC'";
        const label = hov.d.u.met
          ? `${hov.d.u.code} · ${hov.d.u.year} · 相遇（点击进入）`
          : `${hov.d.u.code} · ${hov.d.u.year} · 擦肩`;
        const tw = oceanCtx.measureText(label).width;
        const tx = Math.min(Math.max(hov.x - tw / 2, 8), w - tw - 8);
        const ty = Math.max(hov.y - 16, 14);
        oceanCtx.fillStyle = "rgba(4,8,24,0.92)";
        oceanCtx.fillRect(tx - 8, ty - 13, tw + 16, 22);
        oceanCtx.fillStyle = hov.d.u.met ? "#ffd37a" : "rgba(200,215,255,0.85)";
        oceanCtx.fillText(label, tx, ty + 2);
      }
      oceanAnimId = requestAnimationFrame(frame);
    }
    oceanAnimId = requestAnimationFrame(frame);

    if (!oceanCanvas._bound) {
      oceanCanvas._bound = true;
      const pos = (e) => {
        const rect = oceanCanvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
      };
      oceanCanvas.addEventListener("mousedown", (e) => {
        const st = oceanState;
        st.focus = null;
        st.panMode = e.button === 2 || e.shiftKey;
        st.dragging = true;
        st.lastX = e.clientX; st.lastY = e.clientY; st.moved = 0;
        oceanCanvas.classList.add("dragging");
        e.preventDefault();
      });
      window.addEventListener("mousemove", (e) => {
        const st = oceanState;
        if (!st.dragging) { st.hovered = findOceanDot(e.clientX - oceanCanvas.getBoundingClientRect().left, e.clientY - oceanCanvas.getBoundingClientRect().top); return; }
        const dx = e.clientX - st.lastX, dy = e.clientY - st.lastY;
        st.moved += Math.abs(dx) + Math.abs(dy);
        if (st.panMode) { st.panX += dx; st.panY += dy; }
        else {
          st.yaw -= dx * 0.005;
          st.pitch = Math.max(-1.25, Math.min(1.25, st.pitch + dy * 0.005));
          st.yawVel = -dx * 0.005;
          st.pitchVel = dy * 0.005;
        }
        st.panVelX = dx;
        st.panVelY = dy;
        st.lastX = e.clientX; st.lastY = e.clientY;
      });
      window.addEventListener("mouseup", (e) => {
        const st = oceanState;
        if (st.dragging && st.moved < 6) {
          const p = pos(e);
          const hit = findOceanDot(p.x, p.y);
          if (hit && hit.d.u.met) {
            /* 延迟判定，避免双击时抢先打开故事 */
            st.pendingOpen = hit.d.u;
            clearTimeout(oceanState._pendingTimer);
            oceanState._pendingTimer = setTimeout(() => {
              if (st.pendingOpen) {
                const u = st.pendingOpen;
                st.pendingOpen = null;
                openStory(u);
              }
            }, 280);
          }
        }
        st.dragging = false;
        oceanCanvas.classList.remove("dragging");
      });
      oceanCanvas.addEventListener("mouseleave", () => { if (!oceanState.dragging) oceanState.hovered = null; });
      oceanCanvas.addEventListener("contextmenu", (e) => e.preventDefault());
      oceanCanvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        oceanState.focus = null;
        oceanState.targetZoom = Math.max(0.45, Math.min(3.4, oceanState.targetZoom * Math.exp(-e.deltaY * 0.0012)));
      }, { passive: false });
      oceanCanvas.addEventListener("dblclick", (e) => {
        const st = oceanState;
        st.pendingOpen = null;
        clearTimeout(st._pendingTimer);
        const p = pos(e);
        const hit = findOceanDot(p.x, p.y);
        if (!hit || !hit.d.u.met) return;
        const rect = oceanCanvas.getBoundingClientRect();
        const cx = rect.width / 2, cy = rect.height / 2;
        st.focus = {
          panX: st.panX + (cx - hit.x),
          panY: st.panY + (cy - hit.y),
          u: hit.d.u,
        };
        st.targetZoom = 2.3;
        st.yawVel = st.pitchVel = st.panVelX = st.panVelY = 0;
      });
      $("#oceanZoomIn").addEventListener("click", () => {
        oceanState.targetZoom = Math.min(3.4, oceanState.targetZoom * 1.3);
      });
      $("#oceanZoomOut").addEventListener("click", () => {
        oceanState.targetZoom = Math.max(0.45, oceanState.targetZoom / 1.3);
      });
      $("#oceanReset").addEventListener("click", () => {
        const st = oceanState;
        st.targetZoom = 1;
        st.yaw = 0.45;
        st.pitch = 0.3;
        st.panX = 0;
        st.panY = 0;
        st.yawVel = st.pitchVel = st.panVelX = st.panVelY = 0;
        st.focus = null;
      });
      $("#oceanFull").addEventListener("click", toggleImmersive);

      /* 触屏：单指旋转，双指缩放 */
      oceanCanvas.addEventListener("touchstart", (e) => {
        e.preventDefault();
        const st = oceanState;
        const t = e.touches[0];
        st.touch = { x: t.clientX, y: t.clientY, moved: 0, tapX: t.clientX, tapY: t.clientY };
        if (e.touches.length === 2) {
          const [a, b] = e.touches;
          st.pinchDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        }
      }, { passive: false });
      oceanCanvas.addEventListener("touchmove", (e) => {
        e.preventDefault();
        const st = oceanState;
        if (e.touches.length === 2) {
          const [a, b] = e.touches;
          const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          if (st.pinchDist) st.targetZoom = Math.max(0.45, Math.min(3.4, st.targetZoom * (dist / st.pinchDist)));
          st.pinchDist = dist;
        } else if (e.touches.length === 1 && st.touch) {
          const t = e.touches[0];
          const dx = t.clientX - st.touch.x, dy = t.clientY - st.touch.y;
          st.touch.moved += Math.abs(dx) + Math.abs(dy);
          st.yaw -= dx * 0.005;
          st.pitch = Math.max(-1.25, Math.min(1.25, st.pitch + dy * 0.005));
          st.yawVel = -dx * 0.005;
          st.pitchVel = dy * 0.005;
          st.touch.x = t.clientX; st.touch.y = t.clientY;
        }
      }, { passive: false });
      oceanCanvas.addEventListener("touchend", (e) => {
        const st = oceanState;
        st.pinchDist = 0;
        if (e.touches.length === 0 && st.touch && st.touch.moved < 10) {
          const rect = oceanCanvas.getBoundingClientRect();
          const hit = findOceanDot(st.touch.tapX - rect.left, st.touch.tapY - rect.top);
          if (hit && hit.d.u.met) openStory(hit.d.u);
        }
        st.touch = null;
      }, { passive: false });
    }
  }

  /* ---------- 进入宇宙 ---------- */
  const overlay = $("#storyOverlay");
  const storyBody = $("#storyBody");
  let storyToken = 0;
  let currentStory = null;
  let aiAbort = null;

  function buildAIStoryContext(u, p1, p2) {
    const d1 = new Date(p1.birth), d2 = new Date(p2.birth);
    const z1 = getZodiac(d1.getMonth() + 1, d1.getDate());
    const z2 = getZodiac(d2.getMonth() + 1, d2.getDate());
    const describe = (p, zodiac) => ({
      称呼: p.name || "旅行者",
      MBTI: `${p.mbti} · ${MBTI_INFO[p.mbti]?.zh || ""}`,
      人格特质: MBTI_INFO[p.mbti]?.poem || "",
      星座: `${ZODIAC_INFO[zodiac].symbol} ${zodiac}座`,
      生命数字: lifePath(p.birth),
      性别代词: p.gender || "TA",
      兴趣: p.interests.length ? p.interests : ["未知"],
      作息: p.rhythm || "未知",
      人生信条: p.belief || "无",
    });
    return {
      宇宙编号: u.code,
      时间线: `${u.year} 年`,
      相遇地点: u.place,
      场景氛围: u.echo,
      巧合事件: u.twist,
      相遇概率: `${u.overlap}%`,
      灵魂契合度: engine.soul.value,
      人物A: describe(p1, z1),
      人物B: describe(p2, z2),
      创作提示: "请把上述参数化为具体情节与细节，不要罗列数据。",
    };
  }

  function renderStory(story, source, u) {
    $("#storyId").textContent = u.code;
    $("#storyCoord").textContent = story.placeLine || `TIMELINE ${u.year} · LUCK ${u.luck}`;
    const src = $("#storySource");
    src.textContent = source === "ai" ? "✦ DeepSeek 现场生成" : "✦ 本地备选故事";
    src.classList.toggle("warn", source !== "ai");

    storyBody.innerHTML = "";
    const title = document.createElement("h2");
    title.className = "story-title";
    title.textContent = story.title;
    storyBody.appendChild(title);

    if (story.placeLine) {
      const place = document.createElement("p");
      place.className = "story-place";
      place.textContent = story.placeLine;
      place.classList.add("show");
      storyBody.appendChild(place);
    }

    story.paragraphs.forEach((txt) => {
      const p = document.createElement("p");
      p.textContent = txt;
      storyBody.appendChild(p);
    });

    story.milestones.forEach((m) => {
      const div = document.createElement("div");
      div.className = "milestone";
      div.innerHTML = `<time>${m.time}</time><p>${m.text}</p>`;
      storyBody.appendChild(div);
    });

    if (story.poem) {
      const poem = document.createElement("div");
      poem.className = "poem";
      poem.textContent = story.poem;
      storyBody.appendChild(poem);
    }

    /* 逐段显现 */
    const ps = storyBody.querySelectorAll("p, .milestone, .poem");
    ps.forEach((el, i) => {
      setTimeout(() => el.classList.add("show"), 220 + i * 320);
    });
    currentStory = { story, source, u };
    $("#btnFavorite").textContent = isFavorite(u.code) ? "★ 已收藏" : "☆ 收藏这个故事";
  }

  async function openStory(u) {
    if (aiAbort) aiAbort.abort();
    aiAbort = new AbortController();
    const signal = aiAbort.signal;
    const token = ++storyToken;
    const loading = $("#storyLoading");
    storyBody.innerHTML = "";
    $("#storySource").textContent = "";
    $("#storyId").textContent = u.code;
    $("#storyCoord").textContent = `TIMELINE ${u.year} · LUCK ${u.luck}`;
    overlay.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    overlay.scrollTop = 0;
    AudioFX.startStarNoise();
    loading.classList.remove("hidden");
    showStoryLoading();

    let story, source;
    if (hasAIKey()) {
      const loadTxt = loading.querySelector(".story-loading-text");
      const t0 = Date.now();
      loadTxt.textContent = "正在连接 AI，起笔这段平行宇宙…";
      let firstPiece = true;
      try {
        const context = buildAIStoryContext(u, currentP1, currentP2);
        const fullText = await generateAIStoryStream(context, (delta, full) => {
          const secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
          const partial = parseAIStoryPartial(full);
          if (partial.title) {
            if (firstPiece) {
              firstPiece = false;
              loading.classList.add("hidden");
              hideStoryLoading();
            }
            renderAIProgress(partial, u, secs);
          } else {
            loadTxt.textContent = `AI 正在起笔… ${secs}s`;
          }
        });
        aiAbort = null;
        story = parseAIStory(fullText);
        source = "ai";
      } catch (err) {
        if (err && err.name === "AbortError") return;
        console.warn("[AI] 生成失败，已切换本地备选：", err);
        aiAbort = null;
        loading.classList.add("hidden");
        hideStoryLoading();
        story = storyFor(engine, u, currentP1, currentP2);
        source = "local";
      }
    } else {
      loading.querySelector(".story-loading-text").textContent = "未配置 AI，正在展开本地备选故事…";
      story = storyFor(engine, u, currentP1, currentP2);
      source = "local";
    }

    if (token !== storyToken) return; /* 用户已切到另一个宇宙 */
    renderStory(story, source, u);
  }

  function renderAIProgress(p, u, secs) {
    $("#storyId").textContent = u.code;
    $("#storyCoord").textContent = p.placeLine || `TIMELINE ${u.year} · LUCK ${u.luck}`;
    const src = $("#storySource");
    src.textContent = `✦ DeepSeek 现场书写 · ${secs}s`;
    src.classList.remove("warn");

    storyBody.innerHTML = "";
    if (p.title) {
      const h = document.createElement("h2");
      h.className = "story-title";
      h.textContent = p.title;
      storyBody.appendChild(h);
    }
    if (p.placeLine) {
      const pl = document.createElement("p");
      pl.className = "story-place show";
      pl.textContent = p.placeLine;
      storyBody.appendChild(pl);
    }
    p.paragraphs.forEach((txt) => {
      const el = document.createElement("p");
      el.className = "show";
      el.textContent = txt;
      storyBody.appendChild(el);
    });
    if (p.typing) {
      const el = document.createElement("p");
      el.className = "typing show";
      el.textContent = p.typing;
      storyBody.appendChild(el);
      overlay.scrollTop = overlay.scrollHeight;
    }
    p.milestones.forEach((m) => {
      const d = document.createElement("div");
      d.className = "milestone show";
      d.innerHTML = `<time>${m.time}</time><p>${m.text}</p>`;
      storyBody.appendChild(d);
    });
    if (p.poem) {
      const d = document.createElement("div");
      d.className = "poem show";
      d.textContent = p.poem;
      storyBody.appendChild(d);
    }
  }

  function closeStory() {
    if (aiAbort) { aiAbort.abort(); aiAbort = null; }
    overlay.classList.add("hidden");
    document.body.style.overflow = "";
    hideStoryLoading();
    AudioFX.stopStarNoise();
    storyBody.querySelectorAll(".show").forEach((el) => el.classList.remove("show"));
  }

  function pickWeighted(metList) {
    const total = metList.reduce((s, u) => s + u.strength, 0);
    let r = Math.random() * total;
    for (const u of metList) {
      r -= u.strength;
      if (r <= 0) return u;
    }
    return metList[metList.length - 1];
  }

  $("#btnBackOcean").addEventListener("click", closeStory);
  $("#btnRollAgain").addEventListener("click", () => {
    const met = engine.universes.filter((u) => u.met);
    if (met.length) openStory(pickWeighted(met));
  });
  btnRandom.addEventListener("click", () => {
    const met = engine.universes.filter((u) => u.met);
    if (met.length) {
      const u = pickWeighted(met);
      openStory(u);
      overlay.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  btnAgain.addEventListener("click", () => {
    resultsPanel.classList.add("hidden");
    inputPanel.classList.remove("hidden");
    inputPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ---------- 全屏观星 ---------- */
  function toggleImmersive() {
    const on = document.body.classList.toggle("immersive");
    $("#oceanFull").textContent = on ? "✕" : "⛶";
    $("#oceanFull").title = on ? "退出全屏" : "全屏观星";
    requestAnimationFrame(() => requestAnimationFrame(() => { if (engine) drawOcean(); }));
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("immersive")) toggleImmersive();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.classList.contains("hidden")) closeStory();
  });

  /* ---------- 音效开关 ---------- */
  $("#btnSound").addEventListener("click", () => {
    AudioFX.setMuted(!AudioFX.isMuted());
    if (AudioFX.isMuted()) {
      AudioFX.stopBootPulse();
      AudioFX.stopStarNoise();
    }
  });
  AudioFX.updateButton();

  /* ---------- 故事收藏夹 ---------- */
  function getFavorites() {
    try { return JSON.parse(localStorage.getItem("mve_favorites") || "[]"); } catch { return []; }
  }
  function saveFavorites(list) {
    localStorage.setItem("mve_favorites", JSON.stringify(list));
    updateFavCount();
  }
  function isFavorite(code) {
    return getFavorites().some((f) => f.code === code);
  }
  function updateFavCount() {
    $("#favCount").textContent = getFavorites().length;
  }
  function toggleFavorite() {
    if (!currentStory) return;
    const { story, source, u } = currentStory;
    const list = getFavorites();
    const idx = list.findIndex((f) => f.code === u.code);
    if (idx >= 0) {
      list.splice(idx, 1);
      saveFavorites(list);
      showToast("已从收藏夹移除");
    } else {
      list.unshift({
        code: u.code,
        year: u.year,
        luck: u.luck,
        source,
        title: story.title,
        placeLine: story.placeLine || "",
        paragraphs: story.paragraphs,
        milestones: story.milestones,
        poem: story.poem,
        savedAt: Date.now(),
        aName: currentP1?.name || "",
        bName: currentP2?.name || "",
      });
      saveFavorites(list);
      showToast("已收藏这个宇宙 ✦");
    }
    $("#btnFavorite").textContent = isFavorite(u.code) ? "★ 已收藏" : "☆ 收藏这个故事";
  }
  $("#btnFavorite").addEventListener("click", toggleFavorite);

  const favModal = $("#favModal");
  $("#btnFavorites").addEventListener("click", () => {
    renderFavList();
    favModal.classList.remove("hidden");
  });
  $("#favClose").addEventListener("click", () => favModal.classList.add("hidden"));
  favModal.addEventListener("click", (e) => { if (e.target === favModal) favModal.classList.add("hidden"); });

  function renderFavList() {
    const list = getFavorites();
    const host = $("#favList");
    const empty = $("#favEmpty");
    host.innerHTML = "";
    empty.style.display = list.length ? "none" : "";
    list.forEach((f, i) => {
      const item = document.createElement("div");
      item.className = "fav-item";
      item.innerHTML = `
        <div class="fav-title">${f.title || "未命名宇宙"}</div>
        <div class="fav-meta">${f.code} · ${f.year} 年 · ${new Date(f.savedAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
      `;
      const actions = document.createElement("div");
      actions.className = "fav-actions";
      const readBtn = document.createElement("button");
      readBtn.type = "button";
      readBtn.className = "chip";
      readBtn.textContent = "阅读";
      readBtn.addEventListener("click", () => {
        favModal.classList.add("hidden");
        const story = { title: f.title, placeLine: f.placeLine, paragraphs: f.paragraphs, milestones: f.milestones, poem: f.poem };
        const meta = { code: f.code, year: f.year, luck: f.luck };
        openFavStory(story, f.source, meta);
      });
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "chip fav-del";
      delBtn.textContent = "删除";
      delBtn.addEventListener("click", () => {
        const l = getFavorites();
        l.splice(i, 1);
        saveFavorites(l);
        renderFavList();
      });
      actions.appendChild(readBtn);
      actions.appendChild(delBtn);
      item.appendChild(actions);
      host.appendChild(item);
    });
  }

  function openFavStory(story, source, meta) {
    overlay.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    AudioFX.startStarNoise();
    renderStory(story, source, meta);
    overlay.scrollTop = 0;
  }
  updateFavCount();

  /* ---------- 缘分维度雷达图 ---------- */
  function drawRadar() {
    const cv = $("#radarCanvas");
    if (!cv || !engine) return;
    const w = Math.max(320, cv.clientWidth || 480);
    const h = 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * dpr;
    cv.height = h * dpr;
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const labels = ["MBTI", "星座", "兴趣", "作息", "信条"];
    const parts = engine.soul.parts;
    const values = [parts.mbti, parts.star, parts.interest, parts.rhythm, parts.belief].map((v) => Math.round(v * 100));
    const cx = w / 2, cy = h / 2 + 4;
    const R = Math.min(w, h) * 0.34;

    const point = (i, r) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r };
    };
    for (let ring = 1; ring <= 5; ring++) {
      g.beginPath();
      for (let i = 0; i <= 5; i++) {
        const p = point(i % 5, (R * ring) / 5);
        i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y);
      }
      g.strokeStyle = `rgba(160,200,255,${0.05 + ring * 0.03})`;
      g.lineWidth = 1;
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const p = point(i, R);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(p.x, p.y);
      g.strokeStyle = "rgba(160,200,255,0.16)";
      g.stroke();
      const lp = point(i, R * 1.18);
      g.fillStyle = "rgba(232,236,255,0.72)";
      g.font = "12px 'Noto Sans SC'";
      g.textAlign = "center";
      g.fillText(labels[i], lp.x, lp.y + 4);
      g.fillStyle = "rgba(126,231,255,0.85)";
      g.font = "11px 'Orbitron'";
      g.fillText(String(values[i]), lp.x, lp.y + 20);
    }
    /* 数据多边形 */
    g.beginPath();
    for (let i = 0; i <= 5; i++) {
      const p = point(i % 5, (R * values[i % 5]) / 100);
      i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y);
    }
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    grad.addColorStop(0, "rgba(126,231,255,0.32)");
    grad.addColorStop(1, "rgba(192,132,252,0.14)");
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = "rgba(126,231,255,0.85)";
    g.lineWidth = 1.6;
    g.stroke();
    for (let i = 0; i < 5; i++) {
      const p = point(i, (R * values[i]) / 100);
      g.beginPath();
      g.arc(p.x, p.y, 3, 0, Math.PI * 2);
      g.fillStyle = "#ffd37a";
      g.fill();
    }
  }

  /* ---------- 缘分档案 ---------- */
  function loadHistory() {
    try { return JSON.parse(localStorage.getItem("mve_history") || "[]"); } catch { return []; }
  }
  function saveHistory(h) {
    localStorage.setItem("mve_history", JSON.stringify(h.slice(-50)));
  }
  function recordHistory(pct, soul) {
    const h = loadHistory();
    h.push({ t: Date.now(), pct: Math.round(pct * 10) / 10, soul });
    saveHistory(h);
  }
  function renderHistory(pct) {
    const h = loadHistory();
    $("#histCount").textContent = h.length;
    $("#histLast").textContent = pct.toFixed(1) + "%";
    if (h.length) {
      const vals = h.map((x) => x.pct);
      $("#histMin").textContent = Math.min(...vals).toFixed(1) + "%";
      $("#histMax").textContent = Math.max(...vals).toFixed(1) + "%";
      $("#histMean").textContent = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 + "%";
    }
    drawHistorySpark(h);
  }
  function drawHistorySpark(h) {
    const cv = $("#historyCanvas");
    if (!cv) return;
    const w = Math.max(300, cv.clientWidth || 480);
    const hh = 150;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * dpr;
    cv.height = hh * dpr;
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hh);
    g.fillStyle = "rgba(232,236,255,0.35)";
    g.font = "11px 'Noto Sans SC'";
    g.textAlign = "center";
    if (h.length <= 1) {
      g.fillText("再推演几次，这里会出现你的命运漂移轨迹", w / 2, hh / 2);
      return;
    }
    const vals = h.map((x) => x.pct);
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = Math.max(1, max - min);
    const pad = 18, bw = (w - pad * 2) / vals.length;
    const baseline = 116;
    vals.forEach((v, i) => {
      const bh = ((v - min) / span) * (hh - 58);
      const x = pad + i * bw;
      const isLast = i === vals.length - 1;
      g.fillStyle = isLast ? "rgba(255,211,122,0.95)" : "rgba(126,231,255,0.55)";
      g.fillRect(x + 2, baseline - bh, Math.max(4, bw - 4), bh);
    });
    g.fillStyle = "rgba(232,236,255,0.5)";
    g.fillText(`${min.toFixed(1)}%`, pad, hh - 4);
    g.fillText(`${max.toFixed(1)}%`, w - pad, hh - 4);
  }

  /* ---------- 缘分海报 ---------- */
  $("#btnPoster").addEventListener("click", generatePoster);
  function generatePoster() {
    if (!engine) return;
    const met = engine.universes.filter((u) => u.met);
    const top = [...met].sort((a, b) => b.strength - a.strength)[0];
    const story = top ? storyFor(engine, top, currentP1, currentP2) : null;
    const W = 1080, H = 1440;
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const g = cv.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#060a22");
    bg.addColorStop(0.55, "#0c1138");
    bg.addColorStop(1, "#180f3d");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 220; i++) {
      g.globalAlpha = 0.15 + Math.random() * 0.5;
      g.fillStyle = Math.random() < 0.75 ? "#cfe4ff" : "#ffd37a";
      g.beginPath();
      g.arc(Math.random() * W, Math.random() * H, Math.random() * 1.6 + 0.4, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    const glow = g.createRadialGradient(W / 2, H * 0.3, 0, W / 2, H * 0.3, 420);
    glow.addColorStop(0, "rgba(126,231,255,0.16)");
    glow.addColorStop(1, "transparent");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);

    g.textAlign = "center";
    g.fillStyle = "rgba(126,231,255,0.85)";
    g.font = "26px Orbitron, sans-serif";
    g.fillText("平行宇宙 · 相遇模拟器", W / 2, 120);

    const aN = currentP1?.name || "旅行者 A";
    const bN = currentP2?.name || "旅行者 B";
    g.fillStyle = "#f2f6ff";
    g.font = "64px 'ZCOOL XiaoWei', serif";
    g.fillText(`${aN} × ${bN}`, W / 2, 250);
    g.fillStyle = "rgba(232,236,255,0.55)";
    g.font = "26px 'Noto Sans SC'";
    g.fillText(`${currentP1?.mbti || ""} · ${currentP2?.mbti || ""}`, W / 2, 300);

    g.font = "190px Orbitron, sans-serif";
    g.fillStyle = "rgba(255,211,122,1)";
    g.shadowColor = "rgba(255,211,122,0.45)";
    g.shadowBlur = 40;
    g.fillText(`${Math.round(engine.universes.filter((u) => u.met).length / engine.count * 100)}%`, W / 2, 560);
    g.shadowBlur = 0;
    g.fillStyle = "rgba(232,236,255,0.6)";
    g.font = "28px 'Noto Sans SC'";
    g.fillText("相遇概率 · 灵魂契合度 " + engine.soul.value, W / 2, 640);

    if (story && story.poem) {
      g.fillStyle = "rgba(255,211,122,0.9)";
      g.font = "34px 'ZCOOL XiaoWei', serif";
      wrapPosterText(g, story.poem, W / 2, 780, W - 200, 52);
    }
    g.fillStyle = "rgba(232,236,255,0.35)";
    g.font = "24px 'Noto Sans SC'";
    if (top) g.fillText(top.code + " · " + top.year + " 年 · " + top.place, W / 2, H - 150);
    g.fillText("∞ 个平行宇宙中，只有这一枚被掷中", W / 2, H - 100);

    const a = document.createElement("a");
    a.href = cv.toDataURL("image/png");
    a.download = "平行宇宙缘分卡.png";
    a.click();
  }
  function wrapPosterText(g, text, cx, y, maxW, lineH) {
    let line = "";
    for (const ch of text) {
      if (g.measureText(line + ch).width > maxW) {
        g.fillText(line, cx, y);
        y += lineH;
        line = ch;
      } else {
        line += ch;
      }
    }
    if (line) g.fillText(line, cx, y);
  }

  /* ---------- 双人协作 ---------- */
  const shareModal = $("#shareModal");
  function b64url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function fromB64url(s) {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  function shareBase() {
    if (location.protocol === "http:" || location.protocol === "https:") {
      return location.origin + location.pathname;
    }
    /* 直接用 file:// 打开时，回退到本地服务器地址 */
    return "http://localhost:8787/";
  }
  $("#btnShare").addEventListener("click", () => {
    const payload = { a: readPerson("a"), b: readPerson("b") };
    const url = `${shareBase()}?p=${b64url(JSON.stringify(payload))}`;
    $("#shareLink").value = url;
    $("#shareStatus").textContent = "";
    shareModal.classList.remove("hidden");
  });
  $("#shareClose").addEventListener("click", () => shareModal.classList.add("hidden"));
  shareModal.addEventListener("click", (e) => { if (e.target === shareModal) shareModal.classList.add("hidden"); });
  $("#shareCopy").addEventListener("click", async () => {
    const link = $("#shareLink").value;
    try {
      await navigator.clipboard.writeText(link);
      $("#shareStatus").textContent = "✓ 链接已复制";
    } catch {
      $("#shareLink").select();
      document.execCommand("copy");
      $("#shareStatus").textContent = "✓ 已复制（请手动 Ctrl+C 备份）";
    }
  });

  function setBirth(prefix, birthStr) {
    if (!birthStr) return;
    const [y, m, d] = birthStr.split("-").map(Number);
    if (!y || !m || !d) return;
    const yearSel = $(`#${prefix}Year`);
    const monthSel = $(`#${prefix}Month`);
    const daySel = $(`#${prefix}Day`);
    if ([...yearSel.options].some((o) => +o.value === y)) yearSel.value = y;
    if ([...monthSel.options].some((o) => +o.value === m)) monthSel.value = m;
    monthSel.dispatchEvent(new Event("change"));
    if ([...daySel.options].some((o) => +o.value === d)) daySel.value = d;
    daySel.dispatchEvent(new Event("change"));
  }
  function prefillPerson(prefix, p, up) {
    if (!p) return;
    $(`#${prefix}Name`).value = p.name || "";
    if (p.mbti && MBTI_INFO[p.mbti]) $(`#${prefix}Mbti`).value = p.mbti;
    setBirth(prefix, p.birth);
    if (p.gender) {
      $(`#${prefix}Gender`).value = p.gender;
      document.querySelectorAll(`#person${up} .radio`).forEach((b) => b.classList.toggle("active", b.dataset.value === p.gender));
    }
    const rhythmHost = document.querySelector(`[data-target="${prefix}Rhythm"]`);
    rhythmHost.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.value === p.rhythm));
    const intHost = document.querySelector(`[data-target="${prefix}Interests"]`);
    intHost.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    (p.interests || []).forEach((it) => {
      const existing = [...intHost.querySelectorAll(".chip")].find((c) => c.dataset.value === it);
      if (existing) existing.classList.add("active");
      else {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip active";
        b.dataset.value = it;
        b.textContent = it;
        intHost.appendChild(b);
      }
    });
    $(`#${prefix}Belief`).value = p.belief || "";
  }
  (function loadSharePayload() {
    try {
      const p = new URLSearchParams(location.search).get("p");
      if (!p) return;
      const payload = JSON.parse(fromB64url(p));
      prefillPerson("a", payload.a, "A");
      prefillPerson("b", payload.b, "B");
      showToast("已载入分享信息，补全后即可推演");
      history.replaceState(null, "", location.pathname);
    } catch { /* 无效链接忽略 */ }
  })();

  /* ---------- DeepSeek AI 配置 ---------- */
  const aiModal = $("#aiModal");
  const aiStatus = $("#aiStatus");
  const provSel = $("#aiProvider");
  const keyHint = document.createElement("span");
  keyHint.className = "ai-hint";
  keyHint.id = "aiKeyHint";
  document.querySelector(".ai-modal label:has(#aiKey) .ai-key-wrap").insertAdjacentElement("beforebegin", keyHint);

  /* 供应商下拉 */
  AI_PROVIDERS.forEach((p) => provSel.appendChild(new Option(p.name, p.id)));
  provSel.addEventListener("change", () => {
    const p = providerInfo(provSel.value);
    $("#aiBase").value = p.base;
    if (p.model) restoreModelSelect(p.model);
    keyHint.textContent = p.hint ? `（${p.hint}）` : "";
  });

  function openAIModal() {
    const cfg = loadAIConfig();
    const prov = providerInfo(cfg.provider || AI_DEFAULTS.provider);
    provSel.value = prov.id;
    $("#aiBase").value = cfg.base || prov.base;
    keyHint.textContent = prov.hint ? `（${prov.hint}）` : "";
    $("#aiKey").value = cfg.key;
    restoreModelSelect(cfg.model || prov.model);
    aiStatus.textContent = "";
    aiModal.classList.remove("hidden");
  }

  /* 把已保存的模型放回下拉框（若不在选项里则临时追加） */
  function restoreModelSelect(model) {
    const sel = $("#aiModel");
    if (!model) { sel.value = ""; return; }
    const exists = [...sel.options].some((o) => o.value === model);
    if (!exists) {
      const opt = document.createElement("option");
      opt.value = model;
      opt.textContent = model;
      sel.appendChild(opt);
    }
    sel.value = model;
  }

  function closeAIModal() {
    aiModal.classList.add("hidden");
    updateAIDot();
  }

  function updateAIDot() {
    const on = hasAIKey();
    $("#aiDot").classList.toggle("on", on);
    $("#btnAiSettings").classList.toggle("configured", on);
  }

  $("#btnAiSettings").addEventListener("click", openAIModal);
  $("#aiClose").addEventListener("click", closeAIModal);
  aiModal.addEventListener("click", (e) => { if (e.target === aiModal) closeAIModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAIModal();
  });

  /* 密钥显隐切换 */
  $("#aiEye").addEventListener("click", () => {
    const input = $("#aiKey");
    input.type = input.type === "password" ? "text" : "password";
  });

  /* 从 DeepSeek 官网获取模型列表 */
  $("#aiFetchModels").addEventListener("click", async () => {
    saveAIConfig({
      key: $("#aiKey").value.trim(),
      provider: provSel.value,
      base: $("#aiBase").value.trim() || AI_DEFAULTS.base,
      model: $("#aiModel").value,
    });
    aiStatus.textContent = "正在从供应商官网获取模型…";
    try {
      const models = await fetchDeepSeekModels();
      if (!models.length) throw new Error("官网返回了空列表");
      const sel = $("#aiModel");
      const prev = sel.value;
      sel.innerHTML = "";
      models.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m;
        opt.textContent = m;
        sel.appendChild(opt);
      });
      if (prev && models.includes(prev)) sel.value = prev;
      aiStatus.textContent = `✓ 已从官网获取 ${models.length} 个模型`;
    } catch (err) {
      aiStatus.textContent = "✕ 获取失败：" + String(err.message).slice(0, 150);
    }
  });

  $("#aiSave").addEventListener("click", () => {
    const cfg = {
      key: $("#aiKey").value.trim(),
      provider: provSel.value,
      base: $("#aiBase").value.trim() || providerInfo(provSel.value).base,
      model: $("#aiModel").value || providerInfo(provSel.value).model,
    };
    saveAIConfig(cfg);
    aiStatus.textContent = "✓ 配置已保存到本机浏览器";
    updateAIDot();
  });

  $("#aiTest").addEventListener("click", async () => {
    saveAIConfig({
      key: $("#aiKey").value.trim(),
      provider: provSel.value,
      base: $("#aiBase").value.trim() || providerInfo(provSel.value).base,
      model: $("#aiModel").value || providerInfo(provSel.value).model,
    });
    aiStatus.textContent = "正在测试连接…";
    try {
      const reply = await testDeepSeek();
      aiStatus.textContent = "✓ 连接成功：" + String(reply).trim().slice(0, 60);
    } catch (err) {
      aiStatus.textContent = "✕ 测试失败：" + String(err.message).slice(0, 150);
    }
  });

  updateAIDot();

})();
