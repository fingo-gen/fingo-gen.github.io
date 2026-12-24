"use strict";
/* 研究方向以下的过渡，全部跟着滚动走，往回滚会倒放。
   每个板块得到三个变量：--k 弧形顶边的高度（1 → 0），--t 线性进度，--e 缓动后的进度；画面怎么动写在 css/motion.css。
   没有脚本或系统开了“减少动态效果”时，变量取默认值，页面直接显示最终样子。 */
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const clamp = x => Math.max(0, Math.min(1, x)), ease = x => { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10); };
  const phone = matchMedia("(max-width: 560px)");
  const all = s => [...document.querySelectorAll(s)], items = [];
  /* 元素顶边从视口的 from 处走到 to 处时，进度 0 → 1 */
  const add = (el, from, to, paint) => items.push({ el, from, to, paint, now: -1, goal: 0 });
  const vars = el => t => { el.style.setProperty("--t", t.toFixed(4)); el.style.setProperty("--e", ease(t).toFixed(4)); };

  all(".band,.papers,.end").forEach(el => add(el, 1, .12, t => el.style.setProperty("--k", (1 - ease(t)).toFixed(4))));
  all(".say").forEach(el => add(el, .95, .42, vars(el)));
  all(".papers>h2").forEach(el => add(el, .95, .55, vars(el)));
  all(".papers ol li + li").forEach(el => add(el, 1, .84, vars(el)));
  let formed = 0; all(".mark").forEach(el => add(el, 1.05, .5, t => { formed = ease(t); }));

  /* LayerT2V：图层随滚动拉开，滑块同步；用户一碰滑块就交给用户 */
  const pull = document.getElementById("pull"), stack = document.getElementById("stack");
  let mine = true; ["pointerdown", "keydown", "input"].forEach(n => pull.addEventListener(n, () => { mine = false; }));
  /* InsertFuse：板块到位后，把物体一个个放进去 */
  const tiles = [...document.getElementById("tiles").children]; let dropped = false;
  const drop = () => { dropped = true; [0, 4, 2].forEach((n, i) => setTimeout(() => { if (!touched) tiles[n].setAttribute("aria-pressed", true); }, 150 + i * 380)); };
  let touched = false; [...tiles, document.getElementById("all")].forEach(b => b.addEventListener("click", () => { touched = true; }, true));
  tiles.forEach(b => b.setAttribute("aria-pressed", false));

  /* Sketch Then Paint：草图、线稿、上色跟着滚动走；A²-Edit：先看到空沙发和几个位置，再把猫放上去。用户一点就交给用户 */
  const easel = document.getElementById("easel"), sofa = document.getElementById("sofa"); let drawn = -1, hands = false, seated = false;
  document.getElementById("stages").addEventListener("click", () => { hands = true; }, true);
  sofa.addEventListener("click", () => { seated = true; }, true);
  easel.dispatchEvent(new CustomEvent("progress", { detail: 0 })); sofa.dispatchEvent(new CustomEvent("spot", { detail: null }));

  all(".show").forEach(el => {
    const set = vars(el), band = el.parentElement.id;
    add(el, .98, band === "flowdirector" ? .16 : .26, t => {
      set(t);
      if (band === "layert2v" && mine) { const v = .78 * ease((t - .25) / .75); stack.style.setProperty("--p", v.toFixed(4)); pull.value = Math.round(v * 100); }
      if (band === "sketch-then-paint" && !hands) { const p = clamp((t - .3) / .66); if (Math.abs(p - drawn) > .002 || (p !== drawn && (p === 0 || p === 1))) { drawn = p; easel.dispatchEvent(new CustomEvent("progress", { detail: p })); } }
      if (band === "a2-edit" && t > .92 && !seated) { seated = true; setTimeout(() => sofa.classList.contains("done") || sofa.dispatchEvent(new CustomEvent("spot", { detail: "middle" })), 700); }
      if (band === "insertfuse" && t > .8 && !dropped && !touched) drop();
    });
  });

  /* 结尾的 Fingo：离鼠标近的字母变宽，其他的让出位置，整行始终正好铺满；没有鼠标时有一道缓慢的起伏 */
  const mark = document.querySelector(".mark"), letters = [...mark.children], SET = [75, 100, 125];
  let size = [], wide = 0, aim = null, focus = .5, pull2 = 0, loop = 0, before = 0;
  const measure = () => {
    wide = mark.clientWidth; size = letters.map(() => []);
    SET.forEach((s, k) => { letters.forEach(l => { l.style.fontStretch = s + "%"; }); letters.forEach((l, i) => { const c = getComputedStyle(l); size[i][k] = l.getBoundingClientRect().width + parseFloat(c.marginLeft) + parseFloat(c.marginRight); }); });
  };
  const widthAt = (i, s) => s < 100 ? size[i][0] + (size[i][1] - size[i][0]) * (s - 75) / 25 : size[i][1] + (size[i][2] - size[i][1]) * (s - 100) / 25;
  const shape = now => {
    loop = requestAnimationFrame(shape); const dt = Math.min((now - before) / 1000, .05); before = now;
    const idle = .5 + .42 * Math.sin(now / 2600), k = 1 - Math.exp(-dt * 6);
    focus += ((aim ?? idle) - focus) * k; pull2 += ((aim === null ? 26 : 46) - pull2) * k;
    let x = 0; const want = letters.map((_, i) => { const w = size[i][1], c = (x + w / 2) / wide; x += w; return pull2 * Math.exp(-(((c - focus) / .2) ** 2)); });
    // 找一个共同的基准宽度，让五个字母加起来正好等于目标宽度
    const fit = b => want.map(v => Math.max(75, Math.min(125, b + v))), goal = wide * (.78 + .22 * formed); let lo = 20, hi = 130;
    for (let n = 0; n < 18; n++) { const mid = (lo + hi) / 2; if (fit(mid).reduce((s, v, i) => s + widthAt(i, v), 0) < goal) lo = mid; else hi = mid; }
    fit(lo).forEach((v, i) => { letters[i].style.fontStretch = v.toFixed(2) + "%"; });
  };
  const foot = document.querySelector(".end");
  foot.addEventListener("pointermove", e => { const r = mark.getBoundingClientRect(); aim = (e.clientX - r.left) / r.width; });
  foot.addEventListener("pointerleave", () => { aim = null; }); foot.addEventListener("pointerup", e => { if (e.pointerType === "touch") aim = null; });
  document.fonts.ready.then(() => {
    measure(); new ResizeObserver(() => { if (mark.clientWidth !== wide) measure(); }).observe(mark);
    new IntersectionObserver(e => { cancelAnimationFrame(loop); if (e[e.length - 1].isIntersecting) loop = requestAnimationFrame(shape); }).observe(mark);
  });

  let raf = 0, last = 0, jump = true;
  const frame = now => {
    raf = 0; const dt = Math.min((now - last) / 1000, .05), y = scrollY, h = innerHeight, end = document.documentElement.scrollHeight - h; last = now;
    // 先统一量位置，再统一写样式
    for (const o of items) {
      const top = o.el.getBoundingClientRect().top + y, a = top - h * o.from;
      // On phones the demo follows the headline. Finish its reveal before the controls reach the middle.
      const to = phone.matches && o.el.classList.contains("show") ? .62 : o.to;
      const b = Math.max(a + 1, Math.min(top - h * to, end - 2));
      o.goal = clamp((y - a) / (b - a));
    }
    let busy = false;
    for (const o of items) {
      if (o.now === o.goal) continue;
      const next = jump || Math.abs(o.goal - o.now) < .0008 ? o.goal : o.now + (o.goal - o.now) * (1 - Math.exp(-dt * 9));
      o.now = next; o.paint(next); if (next !== o.goal) busy = true;
    }
    jump = false; if (busy) wake();
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(t => { if (t - last > 100) last = t - 16; frame(t); }); };
  addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake);
  new ResizeObserver(wake).observe(document.body);
  wake();
}
