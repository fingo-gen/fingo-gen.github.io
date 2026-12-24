"use strict";
{
// 创建组织后只需改这里：页面里所有带 data-org 的链接都会跟着变。
const ORG = "https://github.com/fingo-gen";

const $ = id => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-org]").forEach(a => (a.href = ORG));

/* 一组互斥按钮 */
const group = (root, items, pick, first = 0) => {
  root.innerHTML = items.map(html => `<button type="button" aria-pressed="false">${html}</button>`).join("");
  const buttons = [...root.children];
  const set = i => buttons.forEach((b, n) => b.setAttribute("aria-pressed", n === i));
  buttons.forEach((b, i) => b.addEventListener("click", () => pick(i, set)));
  set(first);
  return set;
};

/* 只在进入视口时播放 */
const onScreen = (el, fn) => new IntersectionObserver(e => fn(e[e.length - 1].isIntersecting), { rootMargin: "80px" }).observe(el);

/* 离视口还有两屏时就下载并解码，切换时不会先露出黑块 */
const early = el => { const io = new IntersectionObserver(e => { if (!e[e.length - 1].isIntersecting) return; io.disconnect(); el.querySelectorAll("img").forEach(i => { i.loading = "eager"; i.decode().catch(() => {}); }); }, { rootMargin: "200% 0px" }); io.observe(el); };

/* ---------- FlowDirector：一段源视频和三种编辑，四格同步播放 ---------- */
const edits = () => {
  const CLIPS = [["edit-zoo", "Zoo walk", ["Source: brown bear", "Panda", "Lion", "Dinosaur"]], ["edit-hat", "Witch hat", ["Source: puppy", "Guinea pig", "Cat", "Koala"]]];
  const video = $("editVideo"), names = $("editNames");
  let on = false;
  const play = () => { if (on && !calm.matches) video.play().catch(() => {}); };
  const show = i => { names.innerHTML = CLIPS[i][2].map(n => `<span>${n}</span>`).join(""); };
  group($("editTabs"), CLIPS.map(c => c[1]), (i, set) => { set(i); show(i); video.poster = `media/${CLIPS[i][0]}.jpg`; video.src = `media/${CLIPS[i][0]}.mp4`; play(); });
  show(0);
  onScreen(video, v => { on = v; v ? play() : video.pause(); });
};
edits();

/* ---------- DragAV：轨迹与声音画在视频上 ---------- */
const drag = () => {
  const CLIPS = [["snd_drum", "Drum hit"], ["snd_basketball", "Bouncing ball"], ["roll_ship_l", "Camera roll"], ["multi_balloons_xl", "Two balloons"]];
  const COLORS = ["#ff3b4e", "#ffd23d", "#3ee0ff", "#ffffff", "#8dff7a", "#ff8ad8"];
  const video = $("dragVideo"), ink = $("paths").getContext("2d"), wave = $("wave"), w = wave.getContext("2d");
  let clip = CLIPS[0][0], on = false, raf = 0;
  const DUR = 124 / 24;

  const draw = () => {
    raf = 0;
    const { paths, wave: level } = window.FINGO_MOTION[clip], t = video.currentTime, f = Math.min(123, Math.floor(t * 24));
    ink.setTransform(2, 0, 0, 2, 0, 0); ink.clearRect(0, 0, 704, 384);
    ink.lineCap = ink.lineJoin = "round";
    paths.forEach((p, n) => {
      ink.strokeStyle = ink.fillStyle = COLORS[n % COLORS.length];
      const line = (a, b) => {
        ink.beginPath(); let pen = false;
        for (let j = a; j <= b; j++) { const x = p[j * 2], y = p[j * 2 + 1]; if (x < 0) { pen = false; continue; } pen ? ink.lineTo(x, y) : ink.moveTo(x, y); pen = true; }
        ink.stroke();
      };
      ink.globalAlpha = .4; ink.lineWidth = 1.5; line(0, 123);
      ink.globalAlpha = 1; ink.lineWidth = 3.5; line(Math.max(0, f - 22), f);
      if (p[f * 2] >= 0) { ink.beginPath(); ink.arc(p[f * 2], p[f * 2 + 1], 6, 0, 7); ink.fill(); }
    });
    const W = wave.width, H = wave.height, bar = W / level.length;
    w.clearRect(0, 0, W, H);
    level.forEach((v, i) => {
      w.fillStyle = i / level.length <= t / DUR ? "#d3202f" : "#16130f";
      const h = Math.max(2, Math.pow(v / 100, .6) * H);
      w.fillRect(i * bar, (H - h) / 2, Math.max(1, bar * .55), h);
    });
    if (on && !video.paused) raf = requestAnimationFrame(draw);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const play = () => { if (on && !calm.matches) video.play().catch(() => {}); };

  group($("dragTabs"), CLIPS.map(c => c[1]), (i, set) => {
    set(i); clip = CLIPS[i][0];
    video.poster = `media/${clip}.webp`; video.src = `media/${clip}.mp4`;
    play(); kick();
  });
  $("sound").addEventListener("click", e => {
    video.muted = !video.muted;
    e.currentTarget.textContent = video.muted ? "Turn sound on" : "Turn sound off";
    e.currentTarget.setAttribute("aria-pressed", !video.muted);
    if (!video.muted) video.play().catch(() => {});
  });
  ["play", "seeked", "loadeddata"].forEach(n => video.addEventListener(n, kick));
  new ResizeObserver(() => { const d = devicePixelRatio || 1; wave.width = wave.clientWidth * d; wave.height = wave.clientHeight * d; kick(); }).observe(wave);
  onScreen(video, v => { on = v; v ? (play(), kick()) : video.pause(); });
};
drag();

/* ---------- LayerT2V：图层拉开 ---------- */
$("pull").addEventListener("input", e => $("stack").style.setProperty("--p", e.target.value / 100));

/* ---------- InsertFuse：点一下把参考物体放进去 ---------- */
const insert = () => {
  const ITEMS = [["corgi", "corgi"], ["duck", "rubber duck"], ["redtoy", "red plush toy"], ["dog", "dog"], ["cat", "cat"], ["sofa", "sofa"]];
  const tiles = $("tiles"), all = $("all");
  tiles.innerHTML = ITEMS.map(([k, name], i) => `<button type="button" aria-pressed="${i % 2 === 0}" aria-label="Insert the ${name}">
    <img class="pic" loading="lazy" src="media/insert-${k}-source.webp" alt="">
    <img class="pic res" loading="lazy" src="media/insert-${k}-result.webp" alt="">
    <img class="ref" loading="lazy" src="media/insert-${k}-ref.webp" alt=""></button>`).join("");
  const buttons = [...tiles.children], isOn = b => b.getAttribute("aria-pressed") === "true";
  const sync = () => (all.textContent = buttons.every(isOn) ? "Take them out" : "Insert all six");
  buttons.forEach(b => b.addEventListener("click", () => { b.setAttribute("aria-pressed", !isOn(b)); sync(); }));
  all.addEventListener("click", () => { const to = !buttons.every(isOn); buttons.forEach(b => b.setAttribute("aria-pressed", to)); sync(); });
};
insert();

/* 提前下载并解码一组图片，返回完成的 Promise */
const ready = urls => Promise.all(urls.map(u => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); }));
/* 离视口还有两屏时执行一次 */
const near = (el, fn) => { const io = new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: "200% 0px" }); io.observe(el); };

/* ---------- RewardFlow：同一提示词的四个结果像一手牌展开，翻面是 Flow-GRPO ---------- */
const reward = () => {
  const SETS = [["church", "Night church", "Milky Way galaxy illuminates the night sky above a quaint stone church with a pointed steeple…"], ["guitar", "Guitar", "Mayones Jabba 5 Custom Amazakoe from the Master Builder Collection 2014…"], ["clock", "Clock tower", "Time blossoms into serenity as a clocktower emerges from the clouds…"]];
  const fan = $("fan"), url = (k, m, n) => `media/fan-${k}-${m}-${n}.webp`, N = [1, 2, 3, 4];
  fan.innerHTML = N.map(() => `<div class="card"><div><img width="330" height="512"><img width="330" height="512"></div></div>`).join("");
  const cards = [...fan.children]; let turn = 0;
  const files = k => N.flatMap(n => [url(k, "reward", n), url(k, "flow", n)]);
  const fill = i => {
    const [k, name, text] = SETS[i];
    cards.forEach((c, n) => { const [a, b] = c.querySelectorAll("img"); a.src = url(k, "reward", n + 1); a.alt = `${name}, RewardFlow sample ${n + 1}`; b.src = url(k, "flow", n + 1); b.alt = `${name}, Flow-GRPO sample ${n + 1}`; });
    $("fanPrompt").textContent = `One prompt, four samples: “${text}”`;
  };
  const side = back => { fan.classList.toggle("back", back); cards.forEach(c => c.querySelectorAll("img").forEach((m, n) => (m.ariaHidden = (n === 1) !== back))); };
  // 换提示词：先收拢，图片解码好了再展开
  group($("fanTabs"), SETS.map(s => s[1]), async (i, set) => {
    const mine = ++turn; set(i); fan.classList.add("shut");
    await Promise.all([ready(files(SETS[i][0])), new Promise(r => setTimeout(r, calm.matches ? 0 : 340))]);
    if (mine === turn) { fill(i); fan.classList.remove("shut"); }
  });
  group($("fanSide"), ["RewardFlow", "Flow-GRPO"], (i, set) => { set(i); side(i === 1); });
  near(fan, () => { fill(0); ready(SETS.flatMap(s => files(s[0]))); });
  side(false);
};
reward();

/* ---------- STEP-OPD：三位老师是三级台阶，学生站在最上面 ---------- */
const stairs = () => {
  const SETS = [["cat", "Cat", "A cartoon of a cat with a thought bubble saying “this is so weird”."], ["tower", "CN Tower", "The city of toronto as seen from an airplane… with the text “the cn tower” in comic sans."], ["kitten", "Kitten", "A gray tabby kitten is laying down on the back of a dark blue sofa."], ["desk", "Desk", "Minimal desk setup."]];
  const WHO = [["gen", "Composition"], ["ocr", "Text"], ["aes", "Aesthetics"], ["step", "STEP-OPD student"]];
  const root = $("stairs"), url = (k, m) => `media/stair-${k}-${m}.webp`; let turn = 0;
  root.innerHTML = `<div class="ask"><h3>Three teachers, one skill each</h3><p id="stairPrompt"></p></div>` +
    WHO.map(([m, name]) => `<figure class="${m}"><img width="420" height="420"><figcaption>${name}</figcaption></figure>`).join("") +
    `<div class="tabs" id="stairTabs" role="group" aria-label="Choose a prompt"></div>`;
  const pics = [...root.querySelectorAll("img")];
  const fill = i => { const [k, name, text] = SETS[i]; pics.forEach((p, n) => { p.src = url(k, WHO[n][0]); p.alt = `${name}, ${WHO[n][1]}${n < 3 ? " teacher" : ""}`; }); $("stairPrompt").textContent = text; };
  group($("stairTabs"), SETS.map(s => s[1]), async (i, set) => { const mine = ++turn; set(i); await ready(WHO.map(w => url(SETS[i][0], w[0]))); if (mine === turn) fill(i); });
  near(root, () => { fill(0); ready(SETS.flatMap(s => WHO.map(w => url(s[0], w[0])))); });
};
stairs();

/* ---------- Sketch Then Paint：线稿铺在底色上，画笔扫过的地方变成上色稿 ---------- */
const easel = () => {
  const canvas = $("easel"), ink = canvas.getContext("2d"), W = canvas.width, H = canvas.height, stages = $("stages"), buttons = [...stages.children];
  const [wash, line, paint] = buttons.map(b => b.querySelector("img"));
  const layer = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const hand = layer(), handInk = hand.getContext("2d"), mask = layer(), maskInk = mask.getContext("2d");
  // 画笔：中间实、边上散的一团笔毛；随机数固定，每次形状一样
  const R = 62, brush = document.createElement("canvas"); brush.width = brush.height = R * 2;
  { const b = brush.getContext("2d"); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * (R - 6); b.globalAlpha = .25 + .6 * (1 - d / R); b.beginPath(); b.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, 2 + rnd() * 7 * (1 - d / R * .6), 0, 7); b.fill(); } }
  // 来回扫的笔画，从上到下；left 是每一行左边界
  const sweep = left => { const p = []; for (let y = 10, k = 0; y < H + 30; y += 52, k++) { const a = left(y), n = Math.ceil((W - a) / 20); for (let i = 0; i <= n; i++) { const u = k % 2 ? i / n : 1 - i / n; p.push([a + (W - a) * u, y + u * 26]); } } return p; };
  const BIG = sweep(y => y < 330 ? 290 : y < 470 ? 290 - (y - 330) * .3 : 250), ALL = sweep(() => 0);
  const stamp = (c, x, y) => c.drawImage(brush, x - R, y - R);
  let faint = 0, part = 1, full = 0, raf = 0, run = 0, last = null;   // faint：草图的浓度；part：大兔子画了多少；full：整张画了多少

  const draw = () => {
    raf = 0; ink.globalCompositeOperation = "source-over"; ink.globalAlpha = 1; ink.clearRect(0, 0, W, H);
    if (!(wash.naturalWidth && line.naturalWidth && paint.naturalWidth)) return;
    maskInk.globalCompositeOperation = "source-over"; maskInk.clearRect(0, 0, W, H); maskInk.drawImage(hand, 0, 0);
    if (full >= 1) maskInk.fillRect(0, 0, W, H);
    else { for (let i = 0; i < BIG.length * part; i++) stamp(maskInk, ...BIG[i]); for (let i = 0; i < ALL.length * full; i++) stamp(maskInk, ...ALL[i]); }
    maskInk.globalCompositeOperation = "source-in"; maskInk.drawImage(paint, 0, 0);
    ink.drawImage(line, 0, 0); ink.globalAlpha = faint; ink.drawImage(wash, 0, 0); ink.globalAlpha = 1;
    ink.drawImage(mask, 0, 0);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const TEXT = ["Rough out where everything goes.", "Fix the layout and the outlines.", `${matchMedia("(hover: hover)").matches ? "Move" : "Drag"} across the sketch to paint the rest.`];
  const label = i => { buttons.forEach((b, n) => b.setAttribute("aria-pressed", n === i)); $("stageNow").textContent = TEXT[i]; };
  const show = i => {   // 点按钮：从当前样子过渡到这一步
    label(i); if (i < 2) handInk.clearRect(0, 0, W, H); else $("stageNow").textContent = "Add color, texture and fine detail.";
    const from = [faint, part, full], to = [i === 0 ? 1 : 0, i === 2 ? part : 0, i === 2 ? 1 : 0], t0 = performance.now(), id = ++run, D = calm.matches ? 0 : i === 2 ? 1100 : 450;
    const tick = now => { if (id !== run) return; const t = D ? Math.min(1, Math.max(0, (now - t0) / D)) : 1; [faint, part, full] = from.map((v, n) => v + (to[n] - v) * t); draw(); if (t < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  buttons.forEach((b, i) => b.addEventListener("click", () => show(i)));
  // scenes.js 随滚动推进：草图 → 线稿 → 给大兔子上色，小兔子留给访客
  canvas.addEventListener("progress", e => { const p = e.detail; run++; full = 0; faint = 1 - Math.min(1, Math.max(0, (p - .12) / .22)); part = Math.min(1, Math.max(0, (p - .42) / .58)); label(p < .24 ? 0 : p < .46 ? 1 : 2); kick(); });
  canvas.addEventListener("pointermove", e => {
    if (!(e.movementX || e.movementY)) return;   // 页面滚过鼠标底下时不算
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    const a = last && Math.hypot(last[0] - x, last[1] - y) < 220 ? last : [x, y], n = Math.ceil(Math.hypot(a[0] - x, a[1] - y) / 14) || 1;
    for (let i = 1; i <= n; i++) stamp(handInk, a[0] + (x - a[0]) * i / n, a[1] + (y - a[1]) * i / n);
    last = [x, y]; kick();
  });
  canvas.addEventListener("pointerleave", () => { last = null; });
  [wash, line, paint].forEach(i => i.addEventListener("load", kick));
  label(2); kick(); early(stages);
};
easel();

/* ---------- A²-Edit：点沙发上的一个位置，猫就坐到那里；点别处把猫请走 ---------- */
const sofa = () => {
  const SPOTS = [["left", "On the left seat", 37.5, 61], ["back", "On the backrest", 40, 41], ["middle", "In the middle", 57, 60], ["right", "On the right seat", 71, 54]];
  const root = $("sofa"), pic = (k, alt) => `<img${k === "empty" ? "" : ` class="put" data-spot="${k}"`} src="media/sofa-${k}.webp" width="1248" height="832" loading="lazy" alt="${alt}">`;
  root.innerHTML = pic("empty", "A cream sofa in front of tall windows") + SPOTS.map(([k, name]) => pic(k, `The same room with a grey cat ${name.toLowerCase()}`)).join("") +
    SPOTS.map(([k, name, x, y]) => `<button type="button" data-spot="${k}" aria-label="${name}" style="left:${x}%;top:${y}%"></button>`).join("") +
    `<figure><img src="media/sofa-cat.webp" width="360" height="432" loading="lazy" alt="Reference picture: a grey cat on a fence post"><figcaption>Reference</figcaption></figure>`;
  let at = null;
  const show = k => {
    at = k; root.classList.toggle("done", !!k);
    root.querySelectorAll(".put").forEach(p => { p.classList.toggle("on", p.dataset.spot === k); p.ariaHidden = p.dataset.spot !== k; });
    root.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.spot === k));
  };
  root.addEventListener("click", e => { const b = e.target.closest("button"); show(b && b.dataset.spot !== at ? b.dataset.spot : null); });
  root.addEventListener("spot", e => show(e.detail));
  show("middle");
  early(root);
};
sofa();

/* ---------- 论文列表 ---------- */
const PAPERS = {
  "dragav": ["DragAV: Motion-Controllable Joint Audio-Video Generation", "Guangzhao Li, Jiaming Wang, Huayu Zheng, Qingyan Wei, Xiufeng Song, Yunan Ding, Chaoyang Zhang, Xiaohong Liu", "arXiv, 2026", { Project: "https://drag-av.github.io/", Paper: "https://arxiv.org/abs/2612.34078", Code: "https://github.com/guangzhaoli/DragAV" }],
  "insertfuse": ["InsertFuse: A Unified Framework for Multi-Category Reference-Guided Image Insertion", "Guangzhao Li, Qingyan Wei, Huayu Zheng, Yige Zheng, Chaoyang Zhang, Jie Yang, Yunan Ding, Yan Tai, Siqi Luo, Xiaohong Liu", "arXiv, 2026", { Project: "https://insertfuse.github.io/", Paper: "https://arxiv.org/abs/2608.06490", Code: "https://github.com/guangzhaoli/InsertFuse" }],
  "step-opd": ["STEP-OPD: Rethinking Output Targets and Internal Dynamics in On-Policy Distillation for Diffusion Models", "Qingyan Wei, Guangzhao Li, Xiaobing Tu, Yinggui Wang, Xiantao Zhang, Jinkui Ren, Xiaohong Liu, Linfeng Zhang", "arXiv, 2026", { Project: "https://stepopd.github.io/", Paper: "https://arxiv.org/abs/2608.04887", Code: "https://github.com/LiangrunFlora/STEP-OPD" }],
  "rewardflow": ["RewardFlow: Learning to Align Flow Models with Reward Distributions", "Qingyan Wei, Guangzhao Li, Xiaohong Liu, Xiaobing Tu, Jinkui Ren, Xiantao Zhang, Peiyuan Chen, Linfeng Zhang", "Manuscript, 2026", { Project: "https://guangzhaoli.github.io/RewardFlow-homepage/" }],
  "sketch-then-paint": ["Sketch Then Paint: Hierarchical Reinforcement Learning for Diffusion Multi-Modal Large Language Models", "Siqi Luo, Jianghan Shen, Yi Xin, Huayu Zheng, Haoxing Chen, Yan Tai, Yue Li, Junjun He, Yihao Liu, Guangtao Zhai, Yuewen Cao, Xiaohong Liu", "NeurIPS, 2026", { Paper: "https://arxiv.org/abs/2605.16842", Code: "https://github.com/Alpha-VLLM/Lumina-DiMOO/tree/main/ht_grpo" }],
  "a2-edit": ["A²-Edit: Precise Reference-Guided Image Editing of Arbitrary Objects and Ambiguous Masks", "Huayu Zheng, Guangzhao Li, Baixuan Zhao, Siqi Luo, Hantao Jiang, Guangtao Zhai, Xiaohong Liu", "ECCV, 2026", { Project: "https://huayu-zheng.github.io/a2edit-project-page/", Paper: "https://arxiv.org/abs/2603.10685", Code: "https://github.com/huayu-zheng/A2Edit" }],
  "layert2v": ["LayerT2V: A Unified Multi-Layer Video Generation Framework", "Guangzhao Li, Kangrui Cen, Baixuan Zhao, Yi Xin, Siqi Luo, Guangtao Zhai, Lei Zhang, Xiaohong Liu", "ICML, 2026", { Project: "https://layert2v.github.io/", Paper: "https://arxiv.org/abs/2508.04228", Code: "https://github.com/guangzhaoli/LayerT2V" }],
  "flowdirector": ["FlowDirector: Training-Free Flow Steering for Precise Text-to-Video Editing", "Guangzhao Li, Yanming Yang, Chenxi Song, Xiaohong Liu, Chi Zhang", "CVPR, 2026", { Project: "https://flowdirector-edit.github.io/", Paper: "https://openaccess.thecvf.com/content/CVPR2026/html/Li_FlowDirector_Training-Free_Flow_Steering_for_Precise_Text-to-Video_Editing_CVPR_2026_paper.html", Code: "https://github.com/Westlake-AGI-Lab/FlowDirector" }],
};
const previews = {
  "rewardflow": "fan-church-reward-1.webp", "step-opd": "stair-tower-step.webp", "sketch-then-paint": "rabbit-paint.webp",
  "dragav": "snd_drum.webp", "layert2v": "layer-full.webp", "insertfuse": "insert-corgi-result.webp",
  "flowdirector": "edit-zoo.jpg", "a2-edit": "sofa-middle.webp"
};
const paperRow = id => {
  const [title, who, venue, links] = PAPERS[id];
  const resources = Object.entries(links).map(([label, url]) => `<a href="${url}">${label}</a>`).join("");
  return `<li>
    <a class="preview" href="#${id}" aria-label="View ${title.split(":")[0]} demo"><img loading="lazy" src="media/${previews[id]}" alt=""></a>
    <div class="citation"><h4>${title}</h4><p>${who}</p></div>
    <div class="resources"><span>${venue}</span>${resources}</div>
  </li>`;
};

// 同一份方向标题及排序用于概览和论文索引。
for (const area of document.querySelectorAll(".areas article")) {
  const section = document.createElement("section");
  section.dataset.area = area.dataset.area;
  section.id = "papers-" + area.dataset.area;
  section.append(area.querySelector(".area-title").cloneNode(true));
  if (area.dataset.area === "pre-training") {
    const datasets = area.querySelector("ul").cloneNode(true);
    datasets.className = "datasets";
    for (const link of datasets.querySelectorAll("a")) {
      const samples = document.createElement("span");
      samples.className = "samples";
      samples.innerHTML = link.dataset.samples.split(" ").map(id => `<img loading="lazy" src="media/${id}.webp" alt="">`).join("");
      link.prepend(samples);
    }
    section.append(datasets);
  } else {
    const list = document.createElement("ol");
    const ids = Array.from(area.querySelectorAll("li a"), a => a.hash.slice(1));
    list.innerHTML = ids.filter(id => PAPERS[id]).map(paperRow).join("");
    section.append(list);
  }
  $("paperList").append(section);
}
}
