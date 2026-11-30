"use strict";
// Gaming mode: shows the frame rate (FPS) at the bottom left, also while a site is shown full screen.
// It counts the frames of this page. Proxied sites run in a same-origin frame on the same thread,
// so a heavy game makes this number drop as well.
const MirageGaming = (() => {
  const S = () => MirageData.state.settings;
  const enabled = () => !!(S().gaming && S().gaming.enabled);
  const $ = (s) => document.querySelector(s);

  // ---------- numbers ----------
  // durations: frame times in milliseconds
  function summarize(durations) {
    const n = durations.length;
    if (!n) return { fps: 0, ms: 0, low1: 0 };
    const avg = durations.reduce((a, b) => a + b, 0) / n;
    const worst = durations.slice().sort((a, b) => b - a).slice(0, Math.max(1, Math.ceil(n * 0.01)));
    const worstAvg = worst.reduce((a, b) => a + b, 0) / worst.length;
    return { fps: 1000 / avg, ms: avg, low1: 1000 / worstAvg };
  }
  const level = (fps) => (fps >= 55 ? "good" : fps >= 30 ? "ok" : "bad");
  const COLORS = { good: "#4ade80", ok: "#fbbf24", bad: "#f87171" };
  const label = (st) => ({ main: `${Math.round(st.fps)} FPS`, sub: `${st.ms.toFixed(1)}ms  1%low ${Math.round(st.low1)}` });

  // ---------- measuring loop ----------
  const WINDOW_MS = 500, KEEP = 300;
  let running = false, raf = 0, last = 0, windowStart = 0, windowTimes = [], samples = [], shownDoc = null, shownEl = null;

  function reset() { last = 0; windowStart = 0; windowTimes = []; samples = []; }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (last) {
      const dt = now - last;
      windowTimes.push(dt);
      samples.push(dt);
      if (samples.length > KEEP) samples.shift();
    }
    last = now;
    if (!windowStart) windowStart = now;
    if (now - windowStart >= WINDOW_MS) {
      const cur = summarize(windowTimes), low = summarize(samples);
      show({ fps: cur.fps, ms: cur.ms, low1: low.low1 });
      windowStart = now;
      windowTimes = [];
    }
  }

  function show(st) {
    const text = label(st), lv = level(Math.round(st.fps)), meter = $("#fps-meter"); // the color follows the number that is shown
    if (meter) {
      meter.dataset.level = lv;
      meter.querySelector(".fps-val").textContent = text.main;
      meter.querySelector(".fps-sub").textContent = text.sub;
    }
    mirrorIntoFullscreenFrame(text, lv);
  }

  // When a game inside the frame goes full screen with the browser's Fullscreen API, only that frame is
  // visible, so the meter is also drawn inside it (and removed again afterwards).
  function mirrorIntoFullscreenFrame(text, lv) {
    const fs = document.fullscreenElement;
    let doc = null;
    if (fs && fs.tagName === "IFRAME") { try { doc = fs.contentDocument; } catch {} }
    if (doc !== shownDoc) {
      if (shownEl) shownEl.remove();
      shownEl = null; shownDoc = doc;
      if (doc && doc.body) {
        shownEl = document.createElement("div");
        shownEl.setAttribute("aria-hidden", "true");
        shownEl.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483647;pointer-events:none;padding:4px 9px;border-radius:8px;" +
          "background:rgba(0,0,0,.62);font:600 13px/1.25 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre";
        doc.body.appendChild(shownEl);
      }
    }
    if (shownEl) { shownEl.style.color = COLORS[lv]; shownEl.textContent = text.main + "\n" + text.sub; }
  }

  function start() {
    if (running) return;
    running = true;
    reset();
    const m = $("#fps-meter");
    if (m) m.hidden = false;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    const m = $("#fps-meter");
    if (m) m.hidden = true;
    if (shownEl) shownEl.remove();
    shownEl = shownDoc = null;
  }
  function apply() {
    document.body.classList.toggle("gaming", enabled());
    if (enabled()) start(); else stop();
  }

  // ---------- settings ----------
  function settingsHtml() {
    return `
        <section>
          <h3>ゲーミングモード</h3>
          <label class="check"><input id="gm-enabled" type="checkbox"><span>ゲーミングモードを有効にする</span></label>
          <p class="note">オンにすると、画面の左下に FPS(1秒あたりの描画回数)を表示します。サイトを全画面表示にしているときも表示されます。開いているゲームやサイトの動きの目安になります。Alt+G でも切り替えられます。</p>
        </section>
`;
  }
  function syncSettings(d) {
    const box = d.querySelector("#gm-enabled");
    if (box) box.checked = enabled();
  }
  function wireSettings(d) {
    d.addEventListener("change", (e) => { if (e.target.id === "gm-enabled") MirageData.setSettings({ gaming: { enabled: e.target.checked } }); });
  }
  function toggle() { MirageData.setSettings({ gaming: { enabled: !enabled() } }); }

  function init() {
    apply();
    let was = enabled();
    MirageData.on("settings", () => { if (enabled() !== was) { was = enabled(); apply(); } });
    document.addEventListener("visibilitychange", reset);   // a hidden tab would otherwise show one huge frame time
  }

  return { init, toggle, settingsHtml, syncSettings, wireSettings, summarize, level, label };
})();
