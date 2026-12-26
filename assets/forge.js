/* Spirekeeper site: the Towers section. Pick a family, a tower and a level; the 3D view shows it, the painting stands in when 3D cannot run.
   This file is small and plain. The 3D part (assets/forge/forge3d.min.js) is only fetched when the section comes near the screen,
   and only on devices that can run it. Everything here keeps working without it. */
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
  const view = $(".forge-view"), still = $(".forge-still"), spot = $(".forge-spot"), sets = [...root.querySelectorAll(".forge-sets button")];
  const picks = $(".forge-picks"), ranks = $(".forge-ranks"), info = $(".stage-info"), bd = [...root.querySelectorAll(".stage-bd img")];
  const f = (n) => root.querySelector(`[data-f="${n}"]`);
  let set = "el", key = "fire", rank = 0, gl = null, mode = "still", top = 0;

  const item = () => {
    const r = SETS[set].ranks[Math.min(rank, SETS[set].ranks.length - 1)], name = T[key][0], file = key + r[0];
    const next = SETS[set].ranks.map((q) => base + "models/" + key + q[0] + ".glb").filter((u) => !u.endsWith(file + ".glb"));
    return { key, file, fx: key, model: base + "models/" + file + ".glb", art: base + "art/" + file + ".webp", land: T[key][4],
      bg: `assets/img/sk/bg-${T[key][4]}.webp`, ground: `${base}ground/${T[key][4]}.webp`, color: T[key][1], color2: T[key][2] || T[key][1],
      size: r[2], next, title: r[0] === "-paragon" ? name + " Paragon" : name, kind: kind(set, key, r), say: line(set, key, r) };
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
    root.style.setProperty("--cw", it.color);
    view.setAttribute("aria-label", `${it.title}. ${gl ? "3D model: drag, or use the left and right arrow keys, to turn it." : "Painting of the tower."}`);
    if (info && !reduce) { info.classList.remove("swap"); void info.offsetWidth; info.classList.add("swap"); }
    // the painting behind (until the 3D view draws its own)
    const next = bd[1 - top]; if (next.getAttribute("src") !== it.bg) { const p = new Image(); p.src = it.bg; const flip = () => { next.src = it.bg; next.classList.add("on"); bd[top].classList.remove("on"); top = 1 - top; }; p.decode ? p.decode().then(flip, flip) : (p.onload = flip); }
    if (gl) gl.show(it); else { still.src = it.art; still.alt = `${it.title}, painted`; }
  };
  sets.forEach((b) => b.addEventListener("click", () => { if (set === b.dataset.set) return; set = b.dataset.set; key = SETS[set].keys[0]; rank = set === "el" ? 2 : 0; build(); show(); }));
  // arrows walk the rows
  [picks, ranks, $(".forge-sets")].forEach((row) => row.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; const bs = [...row.querySelectorAll("button")]; const i = bs.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); const n = bs[(i + d + bs.length) % bs.length]; n.focus(); n.click();
  }));
  view.addEventListener("keydown", (e) => { if (!gl) return; const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); gl.nudge(d); } });
  rank = 2; build(); show();

  // ---- can this device run the 3D view?
  const webgl = (() => { try { const c = document.createElement("canvas"); return !!c.getContext("webgl2"); } catch (e) { return false; } })();
  const lean = (navigator.connection && navigator.connection.saveData) || (navigator.deviceMemory && navigator.deviceMemory < 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);
  const go = $(".forge-go");
  const fail = (why) => { if (gl) { gl.dispose(); gl = null; } root.classList.remove("is-3d", "is-loading"); root.classList.add("no-3d"); mode = "still"; show(); if (why === "slow" && go) go.hidden = true; };
  const load = () => {
    if (gl || mode === "loading") return; mode = "loading"; root.classList.add("is-loading"); if (go) go.hidden = true;
    import(new URL(base + "forge3d.min.js?v=1", document.baseURI).href).then((m) => {
      gl = m.start(view, {
        spot: () => { const a = view.getBoundingClientRect(), b = spot.getBoundingClientRect(); return b.width ? { x: (b.left + b.width / 2 - a.left) / a.width, y: (b.top + b.height / 2 - a.top) / a.height, h: b.height / a.height, w: b.width / a.width } : null; },
        busy: (on) => root.classList.toggle("is-busy", on),
        ready: () => { root.classList.add("is-3d"); root.classList.remove("is-loading"); mode = "3d"; },
        touched: () => root.classList.add("was-turned"),
        fail,
      });
      if (!gl) return fail("webgl");
      view.tabIndex = 0; show();
    }, () => fail("load"));
  };
  if (!webgl) { root.classList.add("no-3d"); return; }
  // on a lean device (data saver, little memory, few cores) the 3D view waits for a tap; elsewhere it loads as the section comes near
  if (lean) { if (go) { go.hidden = false; go.addEventListener("click", load); } return; }
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "500px 0px" }).observe(root);
})();
