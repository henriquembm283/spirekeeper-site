/* Spirekeeper site: the Towers section. Pick a family, a tower and a level; its painting stands in front of its land
   and tilts toward the mouse, with light moving across it (CSS 3D, no WebGL, nothing extra to download). */
(() => {
  const root = document.querySelector("[data-forge]"); if (!root) return;
  const base = "assets/forge/", reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the game's own tower data (element-td js/data.js): names, colours, what they do
  const T = {
    fire: ["Fire", "#ff6b3d", "", "Explodes on impact and hurts groups. Cannot hit flyers.", "cinder-throne"],
    water: ["Water", "#3aa6ff", "", "Weak, but slows enemies. Hits flyers.", "frostmere"],
    earth: ["Earth", "#c08f52", "", "Slow, heavy rocks that ignore armor. Cannot hit flyers.", "sunscar-dunes"],
    air: ["Air", "#bfeaff", "", "Rapid darts. Double damage to flyers, weak against armor.", "crystal-spires"],
    lightning: ["Lightning", "#ffe14d", "", "Very fast bolts that jump to a second enemy. Hits flyers.", "heart-of-the-storm"],
    nature: ["Nature", "#5fcf5a", "", "Thorny vines grab an enemy and slow it hard. From level 2, roots burst from the road and hold it in place.", "greenhollow"],
    dark: ["Dark", "#a77bff", "", "Raises skeleton minions on the road. They hold enemies on foot and fight them.", "glass-flats"],
    magma: ["Magma", "#ff4422", "#c08f52", "Fire + Earth. Huge armor-piercing explosions. Ground only.", "cinder-throne"],
    storm: ["Storm", "#9c8cff", "#3aa6ff", "Water + Air. Lightning that jumps between up to 4 enemies. Hits flyers.", "heart-of-the-storm"],
    steam: ["Steam", "#dfe7ee", "#ff6b3d", "Fire + Water. Scalding clouds that slow groups. Hits flyers.", "sunken-temple"],
    plasma: ["Plasma", "#ff7ad9", "#ffe14d", "Fire + Lightning. Burning sparks that jump between 3 enemies. Hits flyers.", "crystal-spires"],
    golem: ["Grave Golem", "#a77bff", "#c08f52", "Earth + Dark. Raises one big golem on the road that holds enemies and stomps them.", "glass-flats"],
    mire: ["Mire", "#4fae74", "#3aa6ff", "Water + Nature. Turns a patch of road into a swamp: roots grab, the mud slows.", "mirewood"],
    spore: ["Spore", "#b6e05a", "#bfeaff", "Air + Nature. Poison spores that jump to a nearby enemy when one dies.", "greenhollow"],
    soulfire: ["Soulfire", "#8f6bff", "#ff6b3d", "Fire + Dark. Ghost flames. Burning enemies explode in dark fire when they die.", "glass-flats"],
    blight: ["Blight", "#7d9a3a", "#a77bff", "Nature + Dark. Bursts of rot: enemies it hits take more damage from every tower.", "mirewood"],
    tempest: ["Tempest", "#7fd0ff", "#9c8cff", "Steam + Storm. Freezing lightning that jumps between 6 enemies and slows them all.", "heart-of-the-storm"],
    geyser: ["Geyser", "#ffb38a", "#dfe7ee", "Magma + Steam. Boiling eruptions: huge splash that burns and slows.", "sunken-temple"],
    cataclysm: ["Cataclysm", "#ff3b6b", "#9c8cff", "Magma + Storm. Molten lightning that ignores armor and burns 5 enemies.", "cinder-throne"],
    sunfire: ["Sunfire", "#ffd23a", "#ff4422", "Magma + Plasma. A tiny sun: armor-piercing blasts that burn everything nearby.", "sunscar-dunes"],
    thunderhead: ["Thunderhead", "#fff07a", "#9c8cff", "Storm + Plasma. Non-stop burning lightning that jumps between 8 enemies.", "heart-of-the-storm"],
    aurora: ["Aurora", "#9dffcf", "#ff7ad9", "Steam + Plasma. Shimmering light that burns, slows and can freeze 4 enemies.", "frostmere"],
  };
  const SETS = {
    el: { keys: ["fire", "water", "earth", "air", "lightning", "nature", "dark"], ranks: [["", "Level 1", 1.55], ["-2", "Level 2", 1.8], ["-3", "Level 3", 2.05], ["-paragon", "Paragon", 2.4]] },
    fu: { keys: ["magma", "storm", "steam", "plasma", "golem", "mire", "spore", "soulfire", "blight"], ranks: [["", "Fusion", 2.05], ["-paragon", "Paragon", 2.4]] },
    su: { keys: ["tempest", "geyser", "cataclysm", "sunfire", "thunderhead", "aurora"], ranks: [["", "Super tower", 2.4]] },
  };
  const line = (set, k, r) => set === "el" ? (r[0] === "-paragon" ? `Three level 3 ${T[k][0]} towers become one Paragon. Only one per battle.` : T[k][3])
    : set === "fu" && r[0] === "-paragon" ? `Three level 3 ${T[k][0]} towers become one Paragon. Only one per battle.` : T[k][3];
  const kind = (set, k, r) => r[0] === "-paragon" ? `${T[k][0]} Paragon, the top of the line` : set === "el" ? `${T[k][0]} tower, ${r[1].toLowerCase()}` : set === "fu" ? (r[0] ? "Fusion Paragon" : "Fusion tower") : "Super tower, always at full power";

  const $ = (s) => root.querySelector(s);
  const still = $(".forge-still"), spot = $(".forge-spot"), sets = [...root.querySelectorAll(".forge-sets button")];
  const picks = $(".forge-picks"), ranks = $(".forge-ranks"), info = $(".stage-info"), bd = [...root.querySelectorAll(".stage-bd img")];
  const f = (n) => root.querySelector(`[data-f="${n}"]`);
  let set = "el", key = "fire", rank = 0, top = 0;

  const item = () => {
    const r = SETS[set].ranks[Math.min(rank, SETS[set].ranks.length - 1)], name = T[key][0], file = key + r[0];
    return { key, file, art: base + "art/" + file + ".webp", land: T[key][4],
      bg: `assets/img/sk/bg-${T[key][4]}.webp`, color: T[key][1], color2: T[key][2] || T[key][1],
      title: r[0] === "-paragon" ? name + " Paragon" : name, kind: kind(set, key, r), say: line(set, key, r) };
  };

  // the row of towers for the picked family
  const build = () => {
    picks.innerHTML = ""; picks.style.setProperty("--n", SETS[set].keys.length);
    SETS[set].keys.forEach((k) => {
      const li = document.createElement("li"), b = document.createElement("button"), im = document.createElement("img"), s = document.createElement("span");
      b.type = "button"; b.dataset.k = k; b.setAttribute("aria-pressed", k === key ? "true" : "false"); b.style.setProperty("--tc", T[k][1]);
      im.src = `${base}art/${k}${set === "su" ? "" : set === "el" ? "-3" : ""}.webp`; im.alt = ""; im.width = 293; im.height = 384; im.loading = "lazy"; im.decoding = "async";
      s.textContent = T[k][0]; b.append(im, s); li.append(b); picks.append(li);
      b.addEventListener("click", () => { key = k; show(); });
    });
    ranks.innerHTML = ""; ranks.hidden = SETS[set].ranks.length < 2;
    SETS[set].ranks.forEach((r, i) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = r[1]; b.setAttribute("aria-pressed", i === rank ? "true" : "false");
      b.addEventListener("click", () => { rank = i; show(); }); ranks.append(b);
    });
  };
  const show = () => {
    const it = item();
    sets.forEach((b) => b.setAttribute("aria-pressed", b.dataset.set === set ? "true" : "false"));
    picks.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === key ? "true" : "false"));
    ranks.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === rank ? "true" : "false"));
    f("name").textContent = it.title; f("no").textContent = it.kind; f("say").textContent = it.say;
    root.style.setProperty("--cw", it.color); root.style.setProperty("--cw2", it.color2);
    if (info && !reduce) { info.classList.remove("swap"); void info.offsetWidth; info.classList.add("swap"); }
    // the land behind
    const next = bd[1 - top]; if (next.getAttribute("src") !== it.bg) { const p = new Image(); p.src = it.bg; const flip = () => { next.src = it.bg; next.classList.add("on"); bd[top].classList.remove("on"); top = 1 - top; }; p.decode ? p.decode().then(flip, flip) : (p.onload = flip); }
    // the tower: the old one dips away, the new one rises in its place
    const p2 = new Image(); p2.src = it.art; spot.classList.add("swap");
    const put = () => { if (it.file !== item().file) return; still.src = it.art; still.alt = `${it.title}, painted`; card.style.setProperty("--mask", `url("${new URL(it.art, document.baseURI).href}")`); spot.classList.remove("swap"); };
    const go = () => setTimeout(put, reduce ? 0 : 140); p2.decode ? p2.decode().then(go, go) : (p2.onload = go);
  };
  sets.forEach((b) => b.addEventListener("click", () => { if (set === b.dataset.set) return; set = b.dataset.set; key = SETS[set].keys[0]; rank = set === "el" ? 2 : 0; build(); show(); }));
  // arrows walk the rows
  [picks, ranks, $(".forge-sets")].forEach((row) => row.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; const bs = [...row.querySelectorAll("button")]; const i = bs.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); const n = bs[(i + d + bs.length) % bs.length]; n.focus(); n.click();
  }));
  rank = 2; build(); show();

  // ---- the tilt: the painting leans toward the mouse (or the finger while dragging), its light moves across it,
  // its shadow slides the other way and the land behind shifts a little, so it reads as an object standing in front of the land.
  // Only transforms and two CSS variables change per frame; nothing runs while the section is off screen.
  const card = $(".forge-card"), back = $(".stage-bd");
  let tx = 0, ty = 0, x = 0, y = 0, near = false, raf = 0, then = 0, last = -1e9, drag = null;
  const loop = (now) => {
    raf = 0; const dt = Math.min(0.05, then ? (now - then) / 1000 : 0.016); then = now;
    // after two seconds without the mouse it sways on its own, slowly
    const idle = !drag && now - last > 2000, ax = idle ? Math.sin(now / 2600) * 0.45 : tx, ay = idle ? Math.sin(now / 3700) * 0.25 : ty;
    const k = 1 - Math.exp(-dt * (idle ? 2 : 9)); x += (ax - x) * k; y += (ay - y) * k;
    root.style.setProperty("--tx", x.toFixed(4)); root.style.setProperty("--ty", y.toFixed(4));
    if (near) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf && near && !reduce) { then = 0; raf = requestAnimationFrame(loop); } };
  const aim = (cx, cy) => { const r = card.getBoundingClientRect(), w = Math.max(r.width, 200), h = Math.max(r.height, 260);
    tx = Math.max(-1, Math.min(1, (cx - (r.left + r.width / 2)) / (w * 1.6))); ty = Math.max(-1, Math.min(1, (cy - (r.top + r.height / 2)) / (h * 1.2))); last = performance.now(); wake(); };
  if (!reduce && card) {
    root.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") aim(e.clientX, e.clientY); else if (drag) { tx = Math.max(-1, Math.min(1, drag.x + (e.clientX - drag.cx) / 140)); last = performance.now(); wake(); } });
    root.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { tx = ty = 0; } });
    // on a touch screen: drag sideways over the tower to tilt it; up and down still scrolls the page
    spot.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; drag = { cx: e.clientX, x: tx }; });
    const end = () => { if (drag) { drag = null; tx = ty = 0; last = performance.now(); wake(); } };
    addEventListener("pointerup", end); addEventListener("pointercancel", end);
    new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) wake(); }, { threshold: 0.05 }).observe(root);
  }
})();
