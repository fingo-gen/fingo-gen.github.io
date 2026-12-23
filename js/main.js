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

/* ---------- RewardFlow：同一提示词的多样性 ---------- */
const reward = () => {
  const SETS = [["fox", "Steampunk fox"], ["mountain", "Alpine lake"], ["koala", "Koala plush"]];
  const show = i => {
    const [k, name] = SETS[i];
    $("rewardRows").innerHTML = [["flow", "Flow-GRPO, three samples"], ["reward", "RewardFlow, three samples"]].map(([m, title]) =>
      `<div class="row"><p>${title}</p><div>${[1, 2, 3].map(n => `<img src="media/reward-${k}-${m}-${n}.webp" width="560" height="560" alt="${name}, sample ${n}">`).join("")}</div></div>`).join("");
  };
  group($("rewardTabs"), SETS.map(s => s[1]), (i, set) => { set(i); show(i); });
  show(0);
};
reward();

/* ---------- STEP-OPD ---------- */
const PROMPTS = [["weird", "A cat with a thought bubble saying “this is so weird”"], ["tower", "Toronto with the text “the cn tower”"], ["sofa", "A gray tabby kitten on the back of a dark blue sofa"], ["tall", "A sketch of a skyscraper"]];
$("stepGrid").innerHTML = [["base", "SD3.5-M, before distillation"], ["opd", "DiffusionOPD"], ["step", "STEP-OPD"]].map(([m, title]) =>
  `<h3>${title}</h3>` + PROMPTS.map(([k, p]) => `<img class="${m === "step" ? "ours" : ""}" loading="lazy" src="media/step-${k}-${m}.webp" width="242" height="242" alt="${title}: ${p}">`).join("")).join("") +
  PROMPTS.map(([, p]) => `<p>${p}</p>`).join("");

/* ---------- Sketch Then Paint：同一张图的八个生成步骤，选中的一格展开 ---------- */
const sketch = () => {
  const strip = $("strip");
  strip.innerHTML = Array.from({ length: 8 }, (_, i) => `<button type="button" aria-label="Step ${i + 1}"><img loading="lazy" src="media/sketch-${i + 1}.webp" width="512" height="512" alt="Two brown bears, step ${i + 1} of 8"></button>`).join("");
  const steps = [...strip.children];
  const show = i => {
    steps.forEach((b, n) => b.setAttribute("aria-pressed", n === i));
    $("stripNow").innerHTML = `<b>Step ${i + 1} of 8</b> ${i < 3 ? "Early tokens set the layout." : "Later tokens add the detail."}`;
  };
  steps.forEach((b, i) => {
    b.addEventListener("click", () => show(i));
    // 只认鼠标真的在动；页面滚过鼠标底下时不打断
    b.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && (e.movementX || e.movementY) && b.getAttribute("aria-pressed") !== "true") b.click(); });
  });
  strip.addEventListener("step", e => show(e.detail));   // scenes.js 随滚动推进
  show(7);
  early(strip);
};
sketch();

/* ---------- A²-Edit：点一个粗略的圈，小狗就出现在那里；再点一次拿走 ---------- */
const place = () => {
  const SPOTS = [["plant", "By the plant", "#ff8c96"], ["under", "Under the desk", "#5fe0da"], ["wide", "Wide mask", "#ffd84a"], ["small", "Tight mask", "#7da2ff"]];
  const MASKS = {
    wide: "M1172 302Q1182 316 1181 331Q1181 347 1167 359Q1154 371 1135 376Q1117 382 1104 386Q1091 390 1080 392Q1069 395 1059 396Q1050 397 1041 398Q1033 399 1025 399Q1017 400 1010 400Q1003 401 995 401Q988 401 980 400Q972 400 963 400Q954 400 943 399Q933 399 921 396Q910 394 896 389Q883 385 869 377Q856 369 847 357Q839 345 835 330Q831 316 834 301Q837 287 848 275Q860 264 873 256Q886 248 898 243Q911 239 922 235Q933 232 943 231Q953 230 962 229Q971 228 979 228Q987 228 995 228Q1003 229 1010 228Q1018 228 1026 229Q1034 230 1042 232Q1050 234 1059 235Q1069 237 1079 240Q1089 243 1101 247Q1114 251 1128 258Q1143 265 1152 276Q1162 288 1172 302Z",
    small: "M1131 289Q1134 300 1135 311Q1137 323 1135 335Q1133 347 1125 356Q1118 366 1108 372Q1098 379 1085 380Q1073 382 1063 383Q1053 385 1044 385Q1035 385 1027 384Q1019 384 1011 382Q1004 381 997 379Q990 377 984 374Q978 371 971 369Q965 367 958 364Q952 362 944 359Q937 356 929 352Q921 348 910 343Q900 338 888 330Q876 322 869 311Q863 300 863 287Q864 275 870 264Q876 253 886 245Q896 237 905 231Q914 225 925 222Q937 220 947 219Q957 219 966 219Q975 220 982 221Q990 222 997 223Q1004 224 1010 225Q1017 227 1024 226Q1031 226 1038 227Q1045 229 1053 230Q1061 232 1069 234Q1078 237 1087 241Q1097 246 1105 253Q1114 260 1121 269Q1128 278 1131 289Z",
    plant: "M618 356Q629 371 636 389Q643 408 643 427Q644 447 637 465Q631 484 616 497Q601 510 580 514Q559 518 539 517Q519 516 502 512Q485 509 472 506Q459 504 447 500Q435 497 424 493Q414 490 404 485Q395 481 386 477Q377 473 368 467Q359 462 350 456Q342 450 332 443Q323 436 313 427Q304 419 292 408Q281 398 267 384Q253 371 236 352Q220 333 217 312Q214 291 223 272Q232 254 250 242Q268 231 292 231Q317 231 337 233Q357 236 372 239Q388 242 400 244Q413 247 424 249Q435 252 445 255Q455 259 464 262Q474 265 483 269Q492 273 502 276Q512 280 522 285Q532 290 542 296Q553 303 566 311Q579 319 593 330Q607 341 618 356Z",
    under: "M1178 585Q1182 601 1183 617Q1185 633 1185 650Q1186 668 1173 680Q1160 693 1135 693Q1110 693 1094 693Q1078 693 1066 693Q1054 693 1044 693Q1034 693 1025 692Q1017 692 1009 692Q1001 693 993 692Q985 692 976 692Q967 693 957 693Q948 693 936 693Q924 693 907 693Q891 693 866 693Q841 693 825 681Q810 670 810 652Q811 634 811 617Q812 601 819 585Q826 570 837 557Q849 545 861 536Q873 527 886 521Q899 515 910 511Q922 507 931 502Q941 498 951 496Q962 495 971 492Q981 490 991 489Q1001 489 1011 489Q1021 489 1031 489Q1041 490 1052 491Q1063 493 1075 495Q1087 498 1099 503Q1112 508 1126 514Q1140 520 1150 531Q1161 542 1168 556Q1175 570 1178 585Z",
  };
  const desk = $("desk"), tabs = $("deskTabs");
  desk.innerHTML = `<img src="media/a2-desk.webp" width="1248" height="693" loading="lazy" alt="A wooden desk with a plant and a mug">` +
    SPOTS.map(([k, name]) => `<img class="put" data-spot="${k}" src="media/a2-${k}.webp" width="1248" height="693" loading="lazy" alt="The same desk with the puppy added: ${name.toLowerCase()}">`).join("") +
    `<svg viewBox="0 0 1248 693" aria-hidden="true">${SPOTS.map(([k, , c]) => `<path data-spot="${k}" fill="${c}" d="${MASKS[k]}"/>`).join("")}</svg>` +
    `<figure><img src="media/a2-puppy.webp" width="360" height="426" loading="lazy" alt="Reference picture: a cream puppy"><figcaption>Reference</figcaption></figure>`;
  tabs.innerHTML = SPOTS.map(([k, name, c]) => `<button type="button" data-spot="${k}"><i style="background:${c}"></i>${name}</button>`).join("");
  let at = null;
  const show = k => {
    at = k; desk.classList.toggle("done", !!k);
    desk.querySelectorAll(".put").forEach(p => { p.classList.toggle("on", p.dataset.spot === k); p.ariaHidden = p.dataset.spot !== k; });
    [...tabs.children].forEach(b => b.setAttribute("aria-pressed", b.dataset.spot === k));
  };
  [desk, tabs].forEach(el => el.addEventListener("click", e => { const t = e.target.closest("path,button"); if (t) show(t.dataset.spot === at ? null : t.dataset.spot); else if (el === desk) show(null); }));
  desk.addEventListener("spot", e => show(e.detail));
  show("plant");
  early(desk);
};
place();

/* ---------- 论文列表 ---------- */
const PAPERS = [
  ["DragAV: Motion-Controllable Joint Audio-Video Generation", "Guangzhao Li, Jiaming Wang, Huayu Zheng, Qingyan Wei, Xiufeng Song, Yunan Ding, Chaoyang Zhang, Xiaohong Liu", "arXiv, 2026", { Project: "https://drag-av.github.io/", Paper: "https://arxiv.org/abs/2612.34078", Code: "https://github.com/guangzhaoli/DragAV" }],
  ["InsertFuse: A Unified Framework for Multi-Category Reference-Guided Image Insertion", "Guangzhao Li, Qingyan Wei, Huayu Zheng, Yige Zheng, Chaoyang Zhang, Jie Yang, Yunan Ding, Yan Tai, Siqi Luo, Xiaohong Liu", "arXiv, 2026", { Project: "https://insertfuse.github.io/", Paper: "https://arxiv.org/abs/2608.06490", Code: "https://github.com/guangzhaoli/InsertFuse" }],
  ["STEP-OPD: Rethinking Output Targets and Internal Dynamics in On-Policy Distillation for Diffusion Models", "Qingyan Wei, Guangzhao Li, Xiaobing Tu, Yinggui Wang, Xiantao Zhang, Jinkui Ren, Xiaohong Liu, Linfeng Zhang", "arXiv, 2026", { Project: "https://stepopd.github.io/", Paper: "https://arxiv.org/abs/2608.04887", Code: "https://github.com/LiangrunFlora/STEP-OPD" }],
  ["RewardFlow: Learning to Align Flow Models with Reward Distributions", "Qingyan Wei, Guangzhao Li, Xiaohong Liu, Xiaobing Tu, Jinkui Ren, Xiantao Zhang, Peiyuan Chen, Linfeng Zhang", "Manuscript, 2026", { Project: "https://guangzhaoli.github.io/RewardFlow-homepage/" }],
  ["Sketch Then Paint: Hierarchical Reinforcement Learning for Diffusion Multi-Modal Large Language Models", "Siqi Luo, Jianghan Shen, Yi Xin, Huayu Zheng, Haoxing Chen, Yan Tai, Yue Li, Junjun He, Yihao Liu, Guangtao Zhai, Yuewen Cao, Xiaohong Liu", "NeurIPS, 2026", { Paper: "https://arxiv.org/abs/2605.16842", Code: "https://github.com/Alpha-VLLM/Lumina-DiMOO/tree/main/ht_grpo" }],
  ["A²-Edit: Precise Reference-Guided Image Editing of Arbitrary Objects and Ambiguous Masks", "Huayu Zheng, Guangzhao Li, Baixuan Zhao, Siqi Luo, Hantao Jiang, Guangtao Zhai, Xiaohong Liu", "ECCV, 2026", { Project: "https://huayu-zheng.github.io/a2edit-project-page/", Paper: "https://arxiv.org/abs/2603.10685", Code: "https://github.com/huayu-zheng/A2Edit" }],
  ["LayerT2V: A Unified Multi-Layer Video Generation Framework", "Guangzhao Li, Kangrui Cen, Baixuan Zhao, Yi Xin, Siqi Luo, Guangtao Zhai, Lei Zhang, Xiaohong Liu", "ICML, 2026", { Project: "https://layert2v.github.io/", Paper: "https://arxiv.org/abs/2508.04228", Code: "https://github.com/guangzhaoli/LayerT2V" }],
  ["FlowDirector: Training-Free Flow Steering for Precise Text-to-Video Editing", "Guangzhao Li, Yanming Yang, Chenxi Song, Xiaohong Liu, Chi Zhang", "CVPR, 2026", { Project: "https://flowdirector-edit.github.io/", Paper: "https://openaccess.thecvf.com/content/CVPR2026/html/Li_FlowDirector_Training-Free_Flow_Steering_for_Precise_Text-to-Video_Editing_CVPR_2026_paper.html", Code: "https://github.com/Westlake-AGI-Lab/FlowDirector" }],
];
$("paperList").innerHTML = PAPERS.map(([title, who, venue, links]) =>
  `<li><div><h3>${title}</h3><p>${who}</p></div><p>${venue}</p><p class="links">${Object.entries(links).map(([n, u]) => `<a href="${u}">${n}</a>`).join("")}</p></li>`).join("");
}
