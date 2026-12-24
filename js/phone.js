"use strict";
{
  const phone = matchMedia("(max-width: 560px)");
  let unmount;
  function mount() {
    const root = document.documentElement;
    const byId = id => document.getElementById(id);
    const events = new AbortController();
    const listen = (el, type, callback, options) => el.addEventListener(type, callback, { ...options, signal: events.signal });
    const make = (tag, name, html) => {
      const node = document.createElement(tag);
      node.className = name;
      node.innerHTML = html;
      return node;
    };

    // Reuse the introduction and its links, including when the device rotates.
    const intro = document.querySelector(".lead p:not(.go)");
    const about = make("details", "phone-about", `
      <summary>About Fingo <span>SJTU &amp; SII</span></summary>`);
    intro.before(about);
    about.append(intro);

    // A single menu for the whole page. The header slides away when reading down.
    const bar = make("nav", "phone-bar", `
      <a class="logo" href="#top">Fingo</a>
      <a class="phone-git" href="${document.querySelector('header [data-org]').href}">GitHub <span aria-hidden="true">↗</span></a>
      <button type="button" aria-haspopup="dialog" aria-controls="phone-menu">Menu</button>`);
    bar.setAttribute("aria-label", "Main");
    const menu = make("dialog", "phone-sheet", `
      <div class="sheet-head"><h2 id="phone-title">Explore Fingo</h2><button type="button" aria-label="Close menu" autofocus>×</button></div>
      <nav aria-label="Sections"><a href="#research">Research</a><a href="#work">Work</a><a href="#papers">Papers</a></nav>
      <div class="phone-catalog"></div>`);
    menu.id = "phone-menu";
    menu.setAttribute("aria-labelledby", "phone-title");
    const catalog = menu.querySelector(".phone-catalog");
    for (const band of document.querySelectorAll(".band")) {
      const preview = document.querySelector(`.preview[href="#${band.id}"]`);
      if (!preview) continue;
      const link = preview.cloneNode(true);
      link.removeAttribute("aria-label");
      const thumb = make("span", "preview", "");
      thumb.append(link.firstElementChild);
      link.className = "phone-project";
      if (band.id === "flowdirector") thumb.classList.add("zoo");
      link.append(thumb, band.querySelector("h2").textContent);
      catalog.append(link);
    }
    document.body.prepend(bar);
    document.body.append(menu);
    root.classList.add("phone-ready");
    let last = scrollY;
    const update = () => {
      const y = Math.max(scrollY, 0);
      bar.classList.toggle("floating", y > 36);
      if (y < 36 || Math.abs(y - last) > 6) {
        bar.classList.toggle("away", y > 36 && y > last);
        last = y;
      }
    };
    listen(window, "scroll", update, { passive: true });
    update();
    listen(bar.querySelector("button"), "click", () => {
      menu.showModal();
      menu.scrollTop = 0;
    });
    listen(menu, "click", e => {
      if (e.target.closest("button, a") || (e.target === menu && e.clientY < menu.getBoundingClientRect().top)) menu.close();
    });

    // Keep the original selectors and their pressed state as the only source of truth.
    const clips = ["snd_drum", "snd_basketball", "roll_ship_l", "multi_balloons_xl"];
    byId("dragTabs").querySelectorAll("button").forEach((button, i) => {
      const image = new Image();
      image.className = "phone-clip";
      image.alt = "";
      image.src = "media/" + clips[i] + ".webp";
      button.prepend(image);
    });
    for (const [surface, group] of [[".film","dragTabs"], [".quad","editTabs"], [".fan","fanTabs"], [".stairs","stairTabs"]]) {
      const el = document.querySelector(surface);
      let start;
      listen(el, "touchstart", e => {
        start = e.touches.length === 1 && !e.target.closest("button,a") ? e.touches[0] : null;
      }, { passive: true });
      listen(el, "touchend", e => {
        if (!start) return;
        const end = e.changedTouches[0], dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
        start = null;
        if (Math.abs(dx) < Math.max(42, Math.abs(dy) * 1.6)) return;
        const buttons = [...byId(group).querySelectorAll("button")];
        const i = buttons.findIndex(b => b.getAttribute("aria-pressed") === "true");
        buttons[(i + (dx < 0 ? 1 : -1) + buttons.length) % buttons.length].click();
      }, { passive: true });
    }

    // Allow explicit playback when a phone blocks inline autoplay.
    for (const id of ["dragVideo", "editVideo"]) {
      const video = byId(id);
      const play = make("button", "phone-play", '<span aria-hidden="true">▶</span>');
      play.setAttribute("aria-label", "Play video");
      play.type = "button";
      const sync = () => { play.hidden = !video.paused; };
      video.parentNode.append(play);
      listen(video, "play", sync);
      listen(video, "pause", sync);
      listen(video, "emptied", sync);
      listen(play, "click", () => video.play().catch(sync));
      sync();
    }
    return () => {
      events.abort();
      about.replaceWith(intro);
      if (menu.open) menu.close();
      menu.remove();
      bar.remove();
      document.querySelectorAll(".phone-clip,.phone-play").forEach(el => el.remove());
      root.classList.remove("phone-ready");
    };
  }
  function refresh() {
    if (phone.matches) unmount = mount();
    else unmount?.();
  }
  phone.addEventListener("change", refresh);
  refresh();
}
