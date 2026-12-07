/* Continuous reading: one document and a native, upright route at another depth. */
(() => {
  const root = document.querySelector(".reading-scroll"),
    body = document.body;
  const panels = [...document.querySelectorAll(".a-station-panel")],
    allNodes = [...document.querySelectorAll(".vertical-node")];
  const cfg = JSON.parse(document.querySelector("#route-data").textContent);
  const compact = () => innerWidth <= 700;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let world, scene, path, progress, marker, points, nodes, length, lengths;
  function bindWorld() {
    const next = document.querySelector(
      compact()
        ? ".compact-vertical-world"
        : ".vertical-world:not(.compact-vertical-world)",
    );
    if (next === world) return;
    world = next;
    scene = world.querySelector(".vertical-scene");
    path = world.querySelector(".vertical-rail");
    progress = world.querySelector(".vertical-progress");
    marker = world.querySelector(".vertical-player");
    points = JSON.parse(world.dataset.points);
    nodes = [...world.querySelectorAll(".vertical-node")];
    length = path.getTotalLength();
    lengths = points.map(([x, y]) => {
      let found = 0,
        best = Infinity;
      for (let i = 0; i <= 1600; i++) {
        const l = (length * i) / 1600,
          p = path.getPointAtLength(l),
          d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < best) {
          best = d;
          found = l;
        }
      }
      return found;
    });
    // Both the line endpoint and marker use the same native path length.
    progress.removeAttribute("pathLength");
    progress.style.strokeDasharray = `${length} ${length}`;
    initialized = false;
  }
  let queued = false,
    active = -1,
    frame = 0,
    last = 0,
    hover = null;
  let pose = { x: 0, y: 0, z: 1 },
    target = { x: 0, y: 0, z: 1 },
    initialized = false;
  function animate(t) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    let moving = false;
    for (const key of ["x", "y", "z"]) {
      pose[key] = reduced
        ? target[key]
        : pose[key] + (target[key] - pose[key]) * (1 - Math.exp(-dt * 7));
      moving ||= Math.abs(pose[key] - target[key]) > 0.01;
    }
    scene.setAttribute(
      "transform",
      `matrix(${pose.z} 0 0 ${pose.z} ${pose.x} ${pose.y})`,
    );
    if (moving) frame = requestAnimationFrame(animate);
    else {
      frame = 0;
      last = 0;
    }
  }
  function labels() {
    allNodes.forEach((node) => {
      node.classList.toggle(
        "is-current",
        Number(node.dataset.index) === (hover ?? active),
      );
    });
  }
  function draw() {
    queued = false;
    bindWorld();
    const top = root.getBoundingClientRect().top;
    let i = 0;
    panels.forEach((panel, j) => {
      if (panel.getBoundingClientRect().top <= top + root.clientHeight * 0.23)
        i = j;
    });
    const r = panels[i].getBoundingClientRect();
    const q = Math.max(
      0,
      Math.min(
        1,
        (top - r.top) /
          Math.max(1, panels[i].offsetHeight - root.clientHeight * 0.3),
      ),
    );
    const l = lengths[i] + ((lengths[i + 1] ?? lengths[i]) - lengths[i]) * q,
      p = path.getPointAtLength(l);
    const scale = compact()
      ? Math.min(world.clientWidth / 96, world.clientHeight / 1240)
      : 1;
    const markerW = compact() ? 12 / scale : 24;
    const markerH = compact() ? 12 / scale : 24;
    marker.setAttribute("width", markerW);
    marker.setAttribute("height", markerH);
    marker.setAttribute("x", p.x - markerW / 2);
    marker.setAttribute("y", p.y - markerH / 2);
    nodes.forEach((node, n) => {
      const hit = node.querySelector("rect"),
        [x, y] = points[n];
      const w = compact() ? 44 / scale : 50;
      const h = compact() ? 44 / scale : 50;
      hit.setAttribute("x", x - w / 2);
      hit.setAttribute("y", y - h / 2);
      hit.setAttribute("width", w);
      hit.setAttribute("height", h);
      const tile = node.querySelector(":scope > path");
      const tw = compact() ? 10 / scale : 22;
      const th = compact() ? 10 / scale : 22;
      tile.setAttribute(
        "d",
        compact()
          ? `M${x - tw / 2} ${y - th / 2}h${tw}v${th}h${-tw}Z`
          : `M${x - 11} ${y - 10}h20l2 2v18h-22Z`,
      );
    });
    progress.style.strokeDashoffset = length - l;
    const z = innerWidth > 700 ? 1 + 0.3 * (1 - Math.min(1, q * 5)) : 1;
    // The active bay stays in the middle of the map pane, with enough route ahead and behind.
    target = {
      z,
      x: compact() ? 0 : 170 - p.x * z,
      y: compact() ? 0 : 345 - p.y * z,
    };
    if (!initialized) {
      pose = { ...target };
      initialized = true;
      scene.setAttribute(
        "transform",
        `matrix(${z} 0 0 ${z} ${pose.x} ${pose.y})`,
      );
    }
    if (!frame) frame = requestAnimationFrame(animate);
    if (i !== active) {
      active = i;
      body.dataset.station = i;
      labels();
      history.replaceState(null, "", location.pathname + "#" + cfg.ids[i]);
    }
  }
  const schedule = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(draw);
    }
  };
  function go(i) {
    root.scrollTo({
      top:
        panels[i].getBoundingClientRect().top -
        root.getBoundingClientRect().top +
        root.scrollTop,
      behavior: reduced ? "instant" : "smooth",
    });
    document
      .querySelector("#study-menu")
      ?.dispatchEvent(new Event("request-close"));
  }
  allNodes.forEach((node) => {
    const i = Number(node.dataset.index);
    node.addEventListener("click", () => go(i));
    node.addEventListener("pointerenter", () => {
      hover = i;
      labels();
    });
    node.addEventListener("pointerleave", () => {
      hover = null;
      labels();
    });
    node.addEventListener("focus", () => {
      hover = i;
      labels();
    });
    node.addEventListener("blur", () => {
      hover = null;
      labels();
    });
    node.addEventListener("keydown", (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        go(i);
      }
    });
  });
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || ["#request", "#brief"].includes(a.hash)) return;
    const el = document.getElementById(a.hash.slice(1));
    if (!el) return;
    e.preventDefault();
    if (a.hash === "#top") go(0);
    else {
      root.scrollTo({
        top:
          el.getBoundingClientRect().top -
          root.getBoundingClientRect().top +
          root.scrollTop,
        behavior: reduced ? "instant" : "smooth",
      });
      document
        .querySelector("#study-menu")
        ?.dispatchEvent(new Event("request-close"));
    }
  });
  const map = document.querySelector(".vertical-map");
  map.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      root.scrollBy({
        top: e.deltaY * (e.deltaMode === 1 ? 16 : 1),
        behavior: "instant",
      });
    },
    { passive: false },
  );
  let touch = null;
  map.addEventListener("touchstart", (e) => (touch = e.touches[0]?.clientY), {
    passive: true,
  });
  map.addEventListener(
    "touchmove",
    (e) => {
      if (touch === null || document.querySelector("dialog[open]")) return;
      const y = e.touches[0].clientY;
      root.scrollTop += touch - y;
      touch = y;
      e.preventDefault();
    },
    { passive: false },
  );
  map.addEventListener("touchend", () => (touch = null));
  root.addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  document.documentElement.style.setProperty(
    "--reading-top",
    document.querySelector(".client-header").getBoundingClientRect().bottom +
      "px",
  );
  root.scrollTop = 0;
  draw();
  document.fonts.ready.then(schedule);
})();
