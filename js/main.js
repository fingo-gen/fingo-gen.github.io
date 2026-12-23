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
