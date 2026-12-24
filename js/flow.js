"use strict";
{
/* 首屏到研究方向是同一个画面：作品飘带随滚动停下、展开，每张图直接移到弧形墙上自己的位置；
   再往下，墙上四张图飞到四个研究方向上面，空出的格子淡入新作品。
   所有画面来自同一个视频图集 media/wall.mp4（2560x2304）：
   0-24 是 512x288 的横图（每行 5 个），25-48 是 288x288 的方图（每行 8 个）。 */
const KIND = "dddddddddddddffffffffffllrrrrrrrrrrrrrriiiiiissss";
const WORK = { d: ["DragAV", "dragav"], f: ["FlowDirector", "flowdirector"], l: ["LayerT2V", "layert2v"], r: ["RewardFlow", "rewardflow"], i: ["InsertFuse", "insertfuse"], s: ["STEP-OPD", "step-opd"] };
/* 由同一段视频改出来的结果画面很像，不同时出现 */
const TWIN = { 13: 14, 14: 13, 15: 16, 16: 15, 20: 21, 21: 20 };
/* 前 20 张按顺序排在飘带上（横方相间），其余 12 张在墙成形时补进来 */
const FIRST = [8, 34, 15, 32, 2, 40, 17, 36, 6, 29, 21, 41, 11, 39, 19, 45, 24, 27, 4, 48, 7, 26, 0, 33, 12, 43, 22, 37, 5, 28, 1, 46];
const WIDE = Array.from({ length: 25 }, (_, i) => i), SQUARE = Array.from({ length: 24 }, (_, i) => i + 25);
const ROWS = 4, PER = 8, GAP = 12, RIB_GAP = 10, W = 512 / 288, SEG = 14, STEP = 4, PITCH = .3;
const SPEED = [12, -17, 15, -11];                 // 墙成形后四排各自滚动，像素/秒
// 手机竖屏用六条较窄的轨道，复用同样的 32 张图。
const PHONE_ROWS = [6, 5, 5, 5, 5, 6], PHONE_SPEED = [8, -10, 7, -8, 10, -7];
const SKY = [191, 220, 243];

const $ = id => document.getElementById(id), track = document.querySelector(".open"), stage = document.querySelector(".stage"), hero = document.querySelector(".hero"), lead = document.querySelector(".lead");
const canvas = $("flow"), headEl = $("head"), copy = $("copy"), tag = $("tag"), research = document.querySelector(".research");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });

const VS = `#version 300 es
in vec3 pos; in vec4 q; in vec4 meta; in vec3 dim; uniform vec2 size;
out vec4 vq; flat out vec4 vm; flat out vec3 vd;
void main(){ vec2 s=pos.xy/size*2.-1.; gl_Position=vec4(s.x*pos.z,-s.y*pos.z,1.2*pos.z-.6,pos.z); vq=q; vm=meta; vd=dim; }`;
const FS = `#version 300 es
precision highp float; uniform sampler2D tex; uniform vec3 sky;
in vec4 vq; flat in vec4 vm; flat in vec3 vd; out vec4 color;
vec3 look(float id,vec2 uv){
  bool wide=id<24.5; float k=id-25.;
  vec2 cell=wide?vec2(512.,288.):vec2(288.);
  float r=vd.x/vd.y,c=cell.x/cell.y;                       // 画框比例和图不同时居中裁切
  uv=r>c?vec2(uv.x,(uv.y-.5)*c/r+.5):vec2((uv.x-.5)*r/c+.5,uv.y);
  vec2 org=wide?vec2(mod(id,5.)*512.,floor(id/5.)*288.):vec2(mod(k,8.)*288.,1440.+floor(k/8.)*288.);
  return textureLod(tex,(org+clamp(uv*cell,vec2(2.),cell-2.))/vec2(2560.,2304.),0.).rgb;
}
void main(){
  vec2 h=vd.xy*.5,d2=abs(vq.xy*vd.xy-h)-h+vd.z; float d=length(max(d2,0.))+min(max(d2.x,d2.y),0.)-vd.z;
  float a=(1.-smoothstep(-fwidth(d),0.,d))*vq.w; if(a<=0.) discard;
  vec2 uv=vq.xy; if(!gl_FrontFacing) uv.x=1.-uv.x;
  uv=(uv-.5)*(1.-.05*vm.w)+.5;
  vec3 c=look(vm.x,uv); if(vm.z>0.) c=mix(c,look(vm.y,uv),smoothstep(0.,1.,vm.z));
  color=vec4(mix(c,sky,vq.z),1.)*a;
}`;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

const start = () => {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return; }
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  const uSize = gl.getUniformLocation(prog, "size"), uSky = gl.getUniformLocation(prog, "sky"), N = 14;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [["pos", 3, 0], ["q", 4, 3], ["meta", 4, 7], ["dim", 3, 11]].forEach(([n, c, o]) => { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, N * 4, o * 4); });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.BLEND); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  track.classList.add("on");

  const video = document.createElement("video");
  Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "auto" });
  video.src = innerWidth * (devicePixelRatio || 1) < 1300 ? "media/wall-small.mp4" : "media/wall.mp4";
  video.setAttribute("aria-hidden", "true"); video.style.cssText = "position:absolute;width:2px;height:2px;opacity:0;pointer-events:none";
  stage.append(video);

  /* 每张图：当前作品、下一个作品、淡变进度、悬停、墙上的格子、在飘带上的位置 */
  const tiles = FIRST.map((id, n) => ({ a: id, b: id, p: 0, busy: false, lift: 0, wide: id < 25, slot: -1, at: 0, w: 0, on: false, flip: false }));
  const slots = Array.from({ length: ROWS * PER }, (_, n) => ({ row: Math.floor(n / PER), wide: (n % PER + Math.floor(n / PER)) % 2 === 0, x: 0, w: 0, tile: null }));
  { const pools = [tiles.filter(t => !t.wide), tiles.filter(t => t.wide)]; slots.forEach((s, n) => { s.tile = pools[+s.wide].shift(); s.tile.slot = n; }); }

  /* 飞往研究方向的四张图：从哪张来（tile）、起飞时的画面 from、落地后的画面 id、进度 q */
  const scouts = [...document.querySelectorAll(".spot")].map(el => ({ el, kinds: el.dataset.kinds, tile: null, from: 0, id: 0, wide: true, q: 0, landed: false, lift: 0, hover: false }));
  const off = [140, 420, 0, 610, 72, 340], data = new Float32Array((tiles.length + scouts.length) * SEG * 6 * N);
  const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  let L = null, trail = [], yaw = 0, slope = 0, t = 0, carry = 0, pointer = null, rest = null, touched = -1e9;
  let p = 0, goal = 0, placed = false, formed = false, fade = 0, seen = -1, ready = false, visible = true, raf = 0, last = 0, clock = 0, nextSwap = 4, snap = true, push = 0, over = null, grab = null, mouse = null;

  /* ---------- 飘带 ---------- */
  const auto = k => ({ x: L.A * Math.cos(k), y: L.C * Math.sin(k), z: L.B * Math.sin(2 * k) });
  // 松开或接近鼠标后，沿当前飞行方向接回原来的轨迹，避免掉头寻找旧目标。
  const rejoin = h => {
    if (!pointer.turn) return;
    pointer.turn = 0;
    let best = Infinity;
    for (let i = 0; i < 120; ++i) {
      const a = i * Math.PI / 60, g = auto(a);
      const dx = g.x - h.x, dz = g.z - h.z, d = Math.hypot(dx, dz);
      if (d < L.R * 1.3 || Math.abs(h.x) > L.A * .59 && Math.abs(g.x) > Math.abs(h.x) * .75 && h.x * g.x > 0) continue;
      const angle = Math.atan2(dz, dx);
      const tangent = Math.atan2(2 * L.B * Math.cos(2 * a), -L.A * Math.sin(a));
      const score = d + L.R * (3 * (1 - Math.cos(angle - yaw)) + 2 * (1 - Math.cos(angle - tangent)))
        + L.A * Math.max(0, -Math.cos(yaw) * Math.cos(angle));
      if (score < best) { best = score; t = a; }
    }
  };
  const resume = h => {
    rejoin(h);
    rest = pointer; pointer = null;
  };
  const step = () => {
    const h = trail[trail.length - 1];
    let g = pointer;
    if (pointer) {
      // 目标落到身后时保留上下跟随，先顺势走完当前弧线，再转向指针。
      const dx = pointer.x - h.x, dz = pointer.z - h.z;
      const facing = (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / (Math.hypot(dx, dz) || 1);
      if (pointer.turn > 1.5) { resume(h); g = null; }
      else if (facing < -.18 || (Math.abs(h.x) > L.w * .36 && h.x * Math.cos(yaw) > 0)) {
        rejoin(h);
        g = null;
      }
    }
    const chasing = !!g;
    if (!g) { let n = 0; do { g = auto(t); if (Math.hypot(g.x - h.x, g.z - h.z) > L.R * 1.3) break; t += .02; } while (++n < 400); }
    const dx = g.x - h.x, dz = g.z - h.z, far = Math.hypot(dx, dz);
    let turn = Math.atan2(dz, dx) - yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const max = STEP / (chasing ? Math.max(L.R * 1.36, Math.min(L.B * .68, L.w * .128)) : L.R);
    const delta = clamp(turn * (chasing ? .029 : .06), -max, max);
    yaw += delta;
    if (chasing) pointer.turn += Math.abs(delta);
    // 飘带任何时候都留在导航和标题之间：按当前远近算出允许的高低范围，快到边时提前拉平
    const zz = h.z * cp - h.y * sp, k = L.dist / (L.dist - Math.min(zz, L.dist * .5)), half = L.th * .5;
    const low = ((L.floor - 32 - L.my) / k - half - h.z * sp) / cp, high = ((L.top + 9 - L.my) / k + half - h.z * sp) / cp;
    const aim = Math.max(high, Math.min(low, pointer ? pointer.y : g.y));
    let want = clamp((aim - h.y) / Math.max(Math.min(far, L.R * 2), L.R), -.37, .37);
    if (h.y + slope * 60 > low) want = Math.min(want, (low - h.y) / 60); else if (h.y + slope * 60 < high) want = Math.max(want, (high - h.y) / 60);
    slope += clamp((want - slope) * .06, -STEP * .68 / L.th, STEP * .68 / L.th);
    const c = 1 / Math.hypot(1, slope);
    trail.push({ x: h.x + Math.cos(yaw) * c * STEP, y: h.y + slope * c * STEP, z: h.z + Math.sin(yaw) * c * STEP });
    if (trail.length > L.keep) trail.shift();
  };
  /* 从头部往后 s 像素处的位置 */
  const at = s => { const f = clamp(trail.length - 2 + carry / STEP - s / STEP, 0, trail.length - 1), i = Math.floor(f), k = f - i, a = trail[i], b = trail[i + 1] || a; return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k]; };
  /* 三维点 → 屏幕 x、y、透视 w、远近 */
  const project = (x, y, z) => { const v = z * cp - y * sp, w = (L.dist - v) / L.dist; return [L.mx + x / w, L.my + (y * cp + z * sp) / w, w, v]; };
  const ribbon = c => {
    const cut = [], half = L.th / 2, reach = Math.min(32, L.th * .22);
    for (let i = 0; i <= SEG; i++) {
      const s = c.at + c.w * i / SEG, o = at(s), a = at(s - reach), b = at(s + reach);
      let tx = a[0] - b[0], ty = a[1] - b[1], tz = a[2] - b[2]; const n = Math.hypot(tx, ty, tz) || 1; tx /= n; ty /= n; tz /= n;
      let ux = -.74 * ty * tx, uy = 1 - ty * ty, uz = -.74 * ty * tz; const m = half / (Math.hypot(ux, uy, uz) || 1); ux *= m; uy *= m; uz *= m;
      cut.push([project(o[0] - ux, o[1] - uy, o[2] - uz), project(o[0] + ux, o[1] + uy, o[2] + uz)]);
    }
    return cut;
  };

  /* ---------- 弧形墙：站在圆柱内侧看作品 ---------- */
  const middle = s => { const x = s.x + s.w / 2 - off[s.row], P = L.period[s.row]; return ((x + P / 2) % P + P) % P - P / 2; };
  const rowY = r => {
    const step = r < L.halfRows ? L.halfRows - 1 - r : r - L.halfRows;
    return (r < L.halfRows ? -1 : 1) * (L.gap + step * (L.rh + L.gutter) + L.rh / 2);
  };
  const bend = (arc, y) => { const th = arc / L.focal, k = clamp(th, -L.edge, L.edge), c = Math.cos(k); return [L.w / 2 + L.focal * (Math.tan(k) + (th - k) / (c * c)), L.view / 2 + y / c, c, 0]; };

  const layout = () => {
    const w = stage.clientWidth, view = hero.offsetHeight, d = Math.min(devicePixelRatio || 1, 2);
    const keepTrail = L && L.w === w && L.floor === lead.offsetTop;
    const top = 70, floor = lead.offsetTop, room = floor - top, th = Math.max(74, Math.min(190, room * .33, w * (w < 700 ? .26 : .2)));
    L = { w, view, d, th, top, floor, mx: w / 2, my: top + room * .5, dist: Math.max(1000, w), A: w * (w < 700 ? .37 : .395), B: Math.min(w * (w < 700 ? .3 : .22), 330), C: room * .13, R: th * (w < 700 ? .45 : 1.05) };
    const phone = w <= 560, tall = phone && view >= w * 1.7;
    const counts = tall ? PHONE_ROWS : Array(ROWS).fill(PER);
    L.phone = phone;
    L.ribbonSpeed = clamp(w * .033, 22, 38); // 沿轨迹匀速前进，窄屏更慢
    L.halfRows = counts.length / 2;
    L.gutter = phone ? 7 : GAP;
    L.speeds = phone ? PHONE_SPEED : SPEED;
    L.radius = phone ? 9 : 12;
    L.focal = phone ? w * 1.32 : Math.max(w * .56, 300);
    L.gap = copy.offsetHeight / 2 + (phone ? Math.min(38, view * .044) : Math.min(54, view * .06));
    const half = Math.atan(w / 2 / L.focal), arc = 2 * half * L.focal;
    L.edge = Math.min(half + .3, 1.25);
    const wide = phone ? 1.58 : W;
    // 每排各自闭环。最短的一排也要比可见弧长多出一张横图，以免边缘突然跳动。
    const minUnits = tall ? 2 * wide + 3 : PER / 2 * (wide + 1);
    const gutters = (L.halfRows - 1) * L.gutter;
    L.rh = Math.max((arc - Math.min(...counts) * L.gutter) / (minUnits - wide), (view / 2 - L.gap - gutters) / L.halfRows);
    L.h = Math.ceil(view / 2 + (L.gap + L.halfRows * L.rh + gutters) / Math.cos(half)) + 2;
    L.period = [];
    let index = 0;
    counts.forEach((count, row) => {
      let x = 0;
      for (let i = 0; i < count; ++i) {
        const slot = slots[index++];
        slot.row = row; slot.x = x; slot.w = (slot.wide ? wide : 1) * L.rh;
        x += slot.w + L.gutter;
      }
      L.period.push(x);
    });
    L.run = view * (phone ? .94 : 1.15);
    research.style.top = L.h + "px"; L.hold = view * .2;
    const total = L.h + research.offsetHeight; stage.style.height = total + "px"; track.style.height = total + L.run + L.hold + "px";
    L.H = L.h;   // 画布一直画到最后一张研究方向的图
    scouts.forEach((m, i) => {
      let x = 0, y = 0; for (let n = m.el; n && n !== stage; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      m.w = m.el.offsetWidth; m.h = m.el.offsetHeight; m.x = x; m.y = y; L.H = Math.max(L.H, Math.ceil(y + m.h) + 4);
      // 四张一起按第一张的位置落地：窄屏上后几张先到下面等着，不会飞过前面的文字
      m.end = Math.max(scouts[0].y + m.h / 2 - view * .64, view * .4) + i * view * .035; m.begin = Math.max(view * .03, m.end - view * .72);
    });
    L.d = Math.min(d, 4096 / L.H, Math.sqrt(9.5e6 / (w * L.H)));
    track.style.setProperty("--research-top", L.run + L.hold + L.h + "px"); copy.style.top = view / 2 + "px";
    canvas.style.height = L.H + "px"; canvas.width = Math.round(w * L.d); canvas.height = Math.round(L.H * L.d);

    const loop = 2 * Math.PI * Math.hypot(L.A, L.B * 1.6) / 1.42; let len = 34;   // 头部圆点占前 34 像素
    tiles.forEach((c, i) => { c.on = i < 20 && len < Math.min(loop * .9, 5200); c.w = c.wide ? th * W : th; c.at = len; if (c.on) len += c.w + RIB_GAP; });
    L.count = tiles.filter(c => c.on).length; L.keep = Math.ceil(len / STEP) + 12;
    // 下方内容或字体加载引起的重新测量不应让飘带跳回起点。
    if (keepTrail) { wake(); return; }
    // 预先飞完一整圈，打开时飘带就是完整的
    t = 2.2; const s = auto(t - .3), e = auto(t); trail = [s]; yaw = Math.atan2(e.z - s.z, e.x - s.x); slope = 0;
    const hold = pointer; pointer = null; for (let i = 0; i < L.keep + 400; i++) step(); pointer = hold;
    placed = false; wake();
  };

  /* 开始展开时，给飘带上每张图挑墙上最近的格子，尽量少走路、少交叉。
     往回收时（back）墙可能已经转过，再配一次：墙上看到的图不动，只换由哪几张回到飘带 */
  const place = back => {
    placed = true;
    const from = tiles.map(c => {
      if (!c.on) return null;
      const cut = ribbon(c), a = cut[0], b = cut[SEG], m = cut[SEG / 2];
      c.flip = b[0][0] < a[0][0]; return [(m[0][0] + m[1][0]) / 2, (m[0][1] + m[1][1]) / 2];
    });
    const to = slots.map(s => bend(middle(s), rowY(s.row)));
    const cost = (n, k) => { const f = from[n]; if (!f) return 0; const g = to[k], out = Math.max(0, -g[0], g[0] - L.w); return (f[0] - g[0]) ** 2 + (f[1] - g[1]) ** 2 + (out ? 1e7 + out * out : 0); };
    for (let pass = 0, moved = true; moved && pass < 30; pass++) {
      moved = false;
      for (let n = 0; n < tiles.length; n++) for (let m = n + 1; m < tiles.length; m++) {
        const a = tiles[n], b = tiles[m]; if (a.wide !== b.wide) continue;
        if (cost(n, b.slot) + cost(m, a.slot) < cost(n, a.slot) + cost(m, b.slot) - 1) { [a.slot, b.slot] = [b.slot, a.slot]; slots[a.slot].tile = a; slots[b.slot].tile = b; moved = true;
          if (back) for (const k of ["a", "b", "p", "busy", "quick", "lift"]) [a[k], b[k]] = [b[k], a[k]]; }
      }
    }
  };

  /* 屏幕坐标 → 墙上的哪张图 */
  const pick = (cx, cy) => {
    if (p < .98) return null;
    const r = canvas.getBoundingClientRect(), th = Math.atan((cx - r.left - L.w / 2) / L.focal), y = (cy - r.top - L.view / 2) * Math.cos(th);
    return slots.find(s => Math.abs(y - rowY(s.row)) <= L.rh / 2 && Math.abs(th * L.focal - middle(s)) <= s.w / 2)?.tile ?? null;
  };
  const shown = c => WORK[KIND[c.p < .5 ? c.a : c.b]];
  const label = () => {
    over = !L.phone && mouse && !grab ? pick(mouse.x, mouse.y) : null;
    tag.hidden = !over; canvas.style.cursor = grab ? "grabbing" : over ? "pointer" : "";
    if (!over) return;
    const r = stage.getBoundingClientRect(), name = shown(over)[0];
    if (tag.textContent !== name) tag.textContent = name;
    tag.style.transform = `translate(${Math.min(mouse.x - r.left + 16, L.w - 140)}px,${mouse.y - r.top + 18}px)`;
  };

  const any = list => list[Math.floor(Math.random() * list.length)];
  const unused = list => { const used = new Set([...tiles.flatMap(c => [c.a, c.b]), ...scouts.flatMap(m => m.tile || m.landed ? [m.from, m.id] : [])]); return any(list.filter(id => !used.has(id) && !used.has(TWIN[id]))); };
  const renew = c => { c.b = unused(c.wide ? WIDE : SQUARE) ?? c.a; c.busy = c.b !== c.a; if (calm.matches) { c.a = c.b; c.busy = false; } };

  /* 在下面两排里给这张图找一个最近的格子；起飞时优先选属于这个方向的作品 */
  const nearest = (m, back) => {
    const taken = new Set(scouts.map(o => o.tile)); let best = null, low = Infinity;
    for (const s of slots) {
      const c = s.tile, x = middle(s); if (s.row < L.halfRows || taken.has(c) || (back ? c.wide !== m.wide : c.busy)) continue;
      const g = bend(x, rowY(s.row)), out = Math.max(0, Math.abs(g[0] - L.w / 2) + s.w * .4 - L.w / 2);
      const cost = Math.hypot(g[0] - m.x - m.w / 2, (L.period.length - 1 - s.row) * 90) + out * 20 + (!back && !m.kinds.includes(KIND[c.a]) ? 4000 : 0);
      if (cost < low) { low = cost; best = c; }
    }
    return best;
  };
  const release = m => { if (m.tile) Object.assign(m.tile, { a: m.from, b: m.from, p: 0, busy: false, quick: false }); m.tile = null; m.q = 0; m.landed = false; };
  const fly = (dt, still, scrolled) => {
    for (const m of scouts) {
      const goal = p < .98 ? 0 : clamp((scrolled - L.run - L.hold - m.begin) / (m.end - m.begin), 0, 1), was = m.q;
      m.q = still || snap || Math.abs(goal - m.q) < .0004 ? goal : m.q + (goal - m.q) * (1 - Math.exp(-dt * 8));
      m.lift += ((m.hover ? 1 : 0) - m.lift) * (1 - Math.exp(-dt * 9));
      if (p < .98 || m.q === 0) { if (was > 0 || m.tile) release(m); }
      else {
        if (!was) {   // 起飞
          const c = m.tile = nearest(m, false); if (!c) { m.q = 0; continue; }
          m.from = c.a; m.wide = c.wide;
          m.id = m.kinds.includes(KIND[c.a]) ? c.a : unused([...KIND].flatMap((k, id) => (m.kinds.includes(k) ? [id] : []))) ?? c.a;
        }
        if (m.q === 1) { if (m.tile) { if (m.tile.a === m.from && !m.tile.busy) renew(m.tile); m.tile = null; } m.landed = true; }
        else if (m.landed) { m.landed = false; m.tile = nearest(m, true); }
        else if (m.tile && !m.tile.busy && m.tile.a === m.from) { renew(m.tile); m.tile.quick = true; }   // 图一离开，原来的格子就换上新作品
      }
      m.el.parentElement.style.setProperty("--t", still ? 1 : ease(.3, 1, m.q));
    }
  };

  const swap = dt => {
    for (const c of tiles) {
      c.lift += ((c === over ? 1 : 0) - c.lift) * (1 - Math.exp(-dt * 9));
      if (c.busy && (c.p += dt / (c.quick ? .6 : 1.8)) >= 1) { c.a = c.b; c.p = 0; c.busy = c.quick = false; }
    }
    if (p < .98 || (clock += dt) < nextSwap) return;
    nextSwap = clock + 1.6;
    const free = tiles.filter(c => !c.busy && c !== over); if (free.length <= 28) return;
    const c = any(free); if (!scouts.some(m => m.tile === c)) renew(c);
  };

  const frame = now => {
    raf = 0; if (!L) return;
    const dt = clamp((now - last) / 1000, .001, .05), still = calm.matches; last = now;
    if (video.readyState >= 2 && seen !== video.currentTime) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); seen = video.currentTime; ready = true; }
    if (ready && fade < 1) {
      fade = still ? 1 : Math.min(1, fade + dt / .7);
      if (fade === 1) track.classList.add("has-video");
    }

    // 展开进度跟着滚动走，稍带缓冲，滚轮一格一格时也不会跳
    const scrolled = -track.getBoundingClientRect().top; goal = clamp(scrolled / L.run, 0, 1);
    p = still || snap || Math.abs(goal - p) < .0004 ? goal : p + (goal - p) * (1 - Math.exp(-dt * 8));

    if (pointer && (now - touched > 2400 || p > .02)) resume(trail[trail.length - 1]);
    if (!still) {
      // 指针只引导方向，不按距离加速。向下滚动时沿用原有的减速过渡。
      const h = trail[trail.length - 1];
      if (pointer && Math.hypot(pointer.x - h.x, pointer.z - h.z) < Math.max(L.R * 1.5, L.w * .13)) resume(h);
      for (carry += L.ribbonSpeed * dt * (1 - ease(0, .2, p)); carry >= STEP; carry -= STEP) step();
      push *= Math.exp(-dt * 2.4);
      if (!grab) for (let r = 0; r < L.period.length; r++) {
        // 有图正在飞时，它原来的格子不转出画面
        const stay = scouts.some(m => m.tile && slots[m.tile.slot].row === r && Math.abs(middle(slots[m.tile.slot])) > L.w * .45);
        off[r] += ((stay ? 0 : L.speeds[r]) * ease(.86, 1, p) + push) * dt;
      }
    }
    if (p === 0) placed = false; else if (!placed) place();
    if (p >= .98) formed = true; else if (formed) { formed = false; place(true); }
    fly(dt, still, scrolled); snap = false;
    label(); if (ready && !still) swap(dt);

    // 文字、底色
    const gone = ease(.02, .3, p), come = L.phone ? ease(.57, .86, p) : ease(.74, .98, p), tint = ease(.1, .8, p), bg = SKY.map(c => mix(c, 255, tint));
    hero.style.opacity = 1 - gone; hero.style.transform = still ? "" : `translateY(${-28 * gone}px)`; hero.classList.toggle("gone", gone > .4);
    copy.style.opacity = come; copy.style.transform = `translateY(calc(-50% + ${still ? 0 : 14 * (1 - come)}px))`;
    stage.style.backgroundColor = `rgb(${bg})`;

    const quads = [];
    let order = 0;
    for (const c of tiles) {
      const s = slots[c.slot], mid = middle(s), y = rowY(s.row), k = c.on ? order++ / Math.max(1, L.count - 1) : 0;
      let e = 1, alpha = fade, size = 1;
      if (still) { e = c.on && p < .5 ? 0 : 1; alpha *= p < .5 ? (c.on ? 1 - ease(.1, .5, p) : 0) : ease(.5, .9, p); }
      else if (c.on) e = ease(.03 + .12 * k, .8 + .12 * k, p);
      else {
        // 手机飘带起点较高，下面几排先淡入，避免画面下半部分长时间空白。
        const far = Math.min(1, Math.hypot(mid / L.w, y / L.view)) * .14;
        const start = L.phone ? (y > 0 ? .24 : .38) : .52;
        const v = ease(start + far, (L.phone ? .74 : .84) + far, p);
        alpha *= v; size = mix(.94, 1, v);
      }
      if (alpha <= 0 || (e === 1 && Math.abs(mid) - s.w / 2 > L.edge * L.focal)) continue;
      const rib = e < 1 ? ribbon(c) : null, cut = [];
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG - .5, x = mid + (c.flip && c.on ? -u : u) * s.w * size, g = [bend(x, y - L.rh / 2 * size), bend(x, y + L.rh / 2 * size)];
        cut.push(rib ? [0, 1].map(j => rib[i][j].map((v, n) => mix(v, g[j][n], e))) : g);
      }
      const dim = [mix(c.w, s.w, e), mix(L.th, L.rh, e), mix(L.th * .09, L.radius, e)];
      for (let i = 0; i < SEG; i++) quads.push({ a: cut[i], b: cut[i + 1], i, c, dim, alpha, z: c.on ? cut[i][0][3] + cut[i][1][3] + cut[i + 1][0][3] + cut[i + 1][1][3] : -1e6 });
    }
    for (const m of scouts) {
      if (!m.q) continue;
      // 双列研究区的卡片在各自格内显现，不横穿标题和第一排说明文字。
      const e = still || L.phone || !m.tile ? 1 : ease(0, 1, m.q), s = m.tile && slots[m.tile.slot], cut = [];
      const opacity = still ? m.q : L.phone ? ease(.12, .86, m.q) : 1;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, to = [[m.x + u * m.w, m.y, 1, 0], [m.x + u * m.w, m.y + m.h, 1, 0]];
        cut.push(e < 1 ? to.map((v, j) => { const g = bend(middle(s) + (u - .5) * s.w, rowY(s.row) + (j - .5) * L.rh); return v.map((x, n) => mix(g[n], x, e)); }) : to);
      }
      const dim = e < 1 ? [mix(s.w, m.w, e), mix(L.rh, m.h, e), mix(L.radius, 14, e)] : [m.w, m.h, 14], c = { a: m.from, b: m.id, p: m.from === m.id ? 0 : Math.max(.001, e), lift: m.lift };
      for (let i = 0; i < SEG; i++) quads.push({ a: cut[i], b: cut[i + 1], i, c, dim, alpha: fade * opacity, z: 1e6 + m.q });
    }
    quads.sort((a, b) => a.z - b.z);
    let n = 0;
    const put = (v, x, y, { c, dim, alpha }) => {
      data[n++] = v[0]; data[n++] = v[1]; data[n++] = v[2]; data[n++] = x; data[n++] = y; data[n++] = clamp(-v[3] / L.dist * 1.5, 0, .55); data[n++] = alpha;
      data[n++] = c.a; data[n++] = c.b; data[n++] = c.p; data[n++] = c.lift; data[n++] = dim[0]; data[n++] = dim[1]; data[n++] = dim[2];
    };
    for (const o of quads) { const { a, b, i } = o, x = i / SEG, X = (i + 1) / SEG; put(a[0], x, 0, o); put(a[1], x, 1, o); put(b[0], X, 0, o); put(b[0], X, 0, o); put(a[1], x, 1, o); put(b[1], X, 1, o); }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (p < .05) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);   // 飘带穿过自己时，交线干净，不出锯齿
    if (ready && n) {
      gl.uniform2f(uSize, L.w, L.H); gl.uniform3f(uSky, bg[0] / 255, bg[1] / 255, bg[2] / 255);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n / N);
    }
    const o = at(0), v = project(...o);
    headEl.classList.toggle("left", v[0] > L.w - 214);
    headEl.style.transform = `translate(${v[0]}px,${v[1]}px) scale(${1 / v[2]})`; headEl.style.opacity = fade * (1 - ease(0, .16, p));
    if (visible && (!still || !ready || grab)) wake();
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  /* ---------- 指针：首屏带着飘带飞；墙上悬停显示作品名，拖动转动，点击跳到对应板块 ---------- */
  stage.addEventListener("pointermove", e => {
    const r = stage.getBoundingClientRect();
    mouse = e.pointerType === "touch" ? null : { x: e.clientX, y: e.clientY };
    if (rest && Math.hypot(e.clientX - rest.cx, e.clientY - rest.cy) > Math.min(140, L.w * .24)) rest = null;   // 鼠标真的移开了，再跟过去
    if (p < .02 && !rest) {
      const y = clamp(e.clientY - r.top, L.top + L.th * .5, L.floor - L.th * .55);
      pointer = { turn: pointer?.turn || 0, x: clamp(e.clientX - r.left - L.mx, -L.A, L.A), y: (y - L.my) * .8 / cp, z: 0, cx: e.clientX, cy: e.clientY }; touched = performance.now(); headEl.classList.add("used");
    }
    if (grab) {
      const dx = e.clientX - grab.x, ms = Math.max(e.timeStamp - grab.t, 8);
      L.period.forEach((_, i) => (off[i] -= dx)); push = clamp(-dx / ms * 600, -900, 900); grab.x = e.clientX; grab.t = e.timeStamp;
    }
    wake();
  });
  canvas.addEventListener("pointerdown", e => { if (p < .98) return; grab = { x: e.clientX, from: e.clientX, t: e.timeStamp }; push = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener("pointerup", e => {
    const click = grab && Math.abs(e.clientX - grab.from) < 6, c = click ? pick(e.clientX, e.clientY) : null;
    if (click) push = 0;
    grab = null;
    if (c) $(shown(c)[1]).scrollIntoView();
  });
  canvas.addEventListener("pointercancel", () => { grab = null; });
  stage.addEventListener("pointerleave", () => { mouse = null; wake(); });
  hero.addEventListener("focusin", () => { if (p > .1) scrollTo(0, 0); });   // 键盘跳回导航时回到顶部

  for (const m of scouts) { m.el.addEventListener("pointerenter", () => { m.hover = true; }); m.el.addEventListener("pointerleave", () => { m.hover = false; }); }

  addEventListener("scroll", wake, { passive: true });
  ["loadeddata", "seeked"].forEach(n => video.addEventListener(n, wake));
  const ro = new ResizeObserver(layout); ro.observe(hero); ro.observe(copy); ro.observe(lead); ro.observe(research);
  document.fonts?.ready.then(layout);
  new IntersectionObserver(e => {
    const was = visible; visible = e[e.length - 1].isIntersecting; if (!was && visible) snap = true;   // 从别处跳回来时直接到位
    if (visible) { if (!calm.matches) video.play().catch(() => {}); wake(); } else video.pause();
  }).observe(stage);
};
if (gl) start();
}
