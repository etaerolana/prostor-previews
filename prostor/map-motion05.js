/* Map effects remain SVG primitives. Levitation stays independent of the pointer; only a small edge area responds to hover. */
(() => {
  const stage = document.querySelector(".map-stage"),
    dust = [...document.querySelectorAll(".vector-dust")];
  let last = 0;
  stage.addEventListener("map:camera", (e) => {
    const z = e.detail.zoom;
    const nav = stage.querySelector(".b-map-index"),
      mw = stage.querySelector(".mobile-world");
    if (
      nav &&
      document.body.classList.contains("experience-b") &&
      document.body.dataset.bLayout === "split" &&
      innerWidth > 900
    ) {
      const matrix = mw.querySelector(".world-scene").getScreenCTM(),
        points = JSON.parse(mw.dataset.points),
        top = stage.getBoundingClientRect().top;
      if (matrix)
        nav.querySelectorAll("a").forEach((a, i) => {
          const pt = mw.createSVGPoint();
          pt.x = points[i][0];
          pt.y = points[i][1];
          a.style.top = pt.matrixTransform(matrix).y - top - 22 + "px";
          a.classList.toggle(
            "is-current",
            +document.body.dataset.station === i,
          );
        });
    }
    if (Math.abs(z - last) < 0.04) return;
    last = z;
    dust.forEach((p) =>
      p.setAttribute("r", Math.min(Number(p.dataset.radius), 2.2 / z)),
    );
    document.querySelectorAll(".route-world").forEach((w) => {
      if (!w.getBoundingClientRect().width) return;
      const matrix = w.querySelector(".world-scene").getScreenCTM();
      if (!matrix) return;
      const sx = Math.max(0.01, Math.hypot(matrix.a, matrix.b)),
        sy = Math.max(0.01, Math.hypot(matrix.c, matrix.d)),
        points = JSON.parse(w.dataset.points);
      w.querySelectorAll(".route-node").forEach((node, i) => {
        const hit = node.firstElementChild,
          hw = 44 / sx,
          hh = 44 / sy;
        hit.setAttribute("width", hw);
        hit.setAttribute("height", hh);
        hit.setAttribute("x", points[i][0] - hw / 2);
        hit.setAttribute("y", points[i][1] - hh / 2);
      });
    });
  });
  document.fonts.ready.then(() => {
    last = 0;
    stage.dispatchEvent(
      new CustomEvent("map:camera", {
        detail: {
          zoom:
            Number(
              getComputedStyle(stage).getPropertyValue("--camera-scale"),
            ) || 1,
        },
      }),
    );
  });
  addEventListener("resize", () => {
    last = 0;
    stage.dispatchEvent(
      new CustomEvent("map:camera", {
        detail: {
          zoom:
            Number(
              getComputedStyle(stage).getPropertyValue("--camera-scale"),
            ) || 1,
        },
      }),
    );
  });
  stage.dispatchEvent(
    new CustomEvent("map:camera", {
      detail: {
        zoom:
          Number(getComputedStyle(stage).getPropertyValue("--camera-scale")) ||
          1,
      },
    }),
  );
  document.querySelectorAll(".map-keepsake").forEach((egg) => {
    const toggle = () => {
      const active = egg.getAttribute("aria-pressed") !== "true";
      egg.setAttribute("aria-pressed", String(active));
      egg.classList.toggle("is-active", active);
    };
    egg.addEventListener("click", toggle);
    egg.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    });
  });
})();

/* Native vector edge dissolution. Each piece owns a local alpha mask.
   Masks are attached only while active; changing an inactive SVG mask used to
   invalidate the complete moving terrain and caused hover flashing. */
(() => {
  const stage = document.querySelector(".map-stage");
  if (!stage || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const ns = "http://www.w3.org/2000/svg";
  const style = getComputedStyle(document.documentElement);
  const motion = {
    radius:
      parseFloat(style.getPropertyValue("--motion-dissolveRadius")) || 112,
    spread: parseFloat(style.getPropertyValue("--motion-dissolveSpread")) || 48,
    cell: parseFloat(style.getPropertyValue("--motion-dissolveCell")) || 6,
    response:
      parseFloat(style.getPropertyValue("--motion-dissolveResponse")) || 8,
  };
  const make = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const records = [];
  let burstUntil = 0;
  let pointer = null,
    frame = 0,
    last = 0;
  document.querySelectorAll(".route-world").forEach((svg, wi) => {
    svg.querySelectorAll(".plane-piece").forEach((piece, i) => {
      const path = piece.querySelector(".plane-top"),
        L = path.getTotalLength(),
        box = piece.getBBox();
      const id = `edge-${wi}-${i}`,
        mask = make("mask", {
          id,
          maskUnits: "userSpaceOnUse",
          maskContentUnits: "userSpaceOnUse",
          x: box.x - 30,
          y: box.y - 30,
          width: box.width + 60,
          height: box.height + 60,
          style: "mask-type:luminance",
        });
      mask.append(
        make("rect", {
          x: box.x - 30,
          y: box.y - 30,
          width: box.width + 60,
          height: box.height + 60,
          fill: "white",
        }),
      );
      svg.querySelector("defs").append(mask);
      const cloud = make("g", {
        "aria-hidden": "true",
        "pointer-events": "none",
      });
      piece.parentElement.append(cloud);
      const dots = Array.from({ length: 160 }, (_, n) => {
        const p = path.getPointAtLength((L * (n + 0.5)) / 160),
          hole = make("rect", {
            x: p.x,
            y: p.y,
            width: 0,
            height: 0,
            fill: "black",
          }),
          dust = make("rect", {
            x: p.x,
            y: p.y,
            width: 0,
            height: 0,
            fill: path.getAttribute("fill"),
          });
        mask.append(hole);
        cloud.append(dust);
        return { p, hole, dust, n, value: 0 };
      });
      records.push({ svg, piece, path, id, dots, active: false });
    });
  });
  function tick(t) {
    frame = 0;
    if (burstUntil && t > burstUntil) {
      pointer = null;
      burstUntil = 0;
    }
    const dt = last ? Math.min(0.04, (t - last) / 1000) : 1 / 60;
    last = t;
    const live =
      ["map", "entering"].includes(document.body.dataset.mode) &&
      Number(getComputedStyle(stage).getPropertyValue("--camera-scale")) < 1.7;
    let pending = false;
    for (const r of records) {
      const m = r.path.getScreenCTM();
      if (!m || !r.svg.getBoundingClientRect().width) continue;
      const scale = Math.max(0.01, Math.hypot(m.a, m.b));
      let active = false;
      for (const d of r.dots) {
        const px = m.a * d.p.x + m.c * d.p.y + m.e,
          py = m.b * d.p.x + m.d * d.p.y + m.f;
        const target =
          live && pointer
            ? (() => {
                const ring =
                  Math.hypot(px - pointer.x, py - pointer.y) / motion.radius;
                return ring > 0.45 && ring < 1
                  ? Math.sin(((ring - 0.45) / 0.55) * Math.PI)
                  : 0;
              })()
            : 0;
        d.value += (target - d.value) * (1 - Math.exp(-dt * motion.response));
        if (d.value < 0.004) {
          if (d.value) {
            d.hole.setAttribute("width", 0);
            d.hole.setAttribute("height", 0);
            d.dust.setAttribute("width", 0);
            d.dust.setAttribute("height", 0);
            d.value = 0;
          }
          continue;
        }
        active = true;
        pending = true;
        const size = ((motion.cell + (d.n % 3) * 1.4) * d.value) / scale;
        for (const [el, factor] of [
          [d.hole, 2],
          [d.dust, 1],
        ]) {
          el.setAttribute("width", (size * factor).toFixed(3));
          el.setAttribute("height", (size * factor).toFixed(3));
          el.setAttribute("x", (d.p.x - (size * factor) / 2).toFixed(3));
          el.setAttribute("y", (d.p.y - (size * factor) / 2).toFixed(3));
        }
        d.dust.setAttribute(
          "x",
          (
            d.p.x +
            (Math.sin(d.n * 2.3) * motion.spread * d.value) / scale
          ).toFixed(3),
        );
        d.dust.setAttribute(
          "y",
          (
            d.p.y +
            ((Math.cos(d.n * 1.7) * motion.spread - 10) * d.value) / scale
          ).toFixed(3),
        );
      }
      if (active !== r.active) {
        r.active = active;
        if (active) r.path.setAttribute("mask", `url(#${r.id})`);
        else r.path.removeAttribute("mask");
      }
    }
    if (pending || (pointer && live)) frame = requestAnimationFrame(tick);
    else last = 0;
  }
  stage.addEventListener("pointerdown", (e) => {
    if (
      e.target.closest(".route-node,.station-entry,.route-caption,button,a") ||
      matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      return;
    pointer = { x: e.clientX, y: e.clientY };
    burstUntil = performance.now() + 850;
    if (!frame) frame = requestAnimationFrame(tick);
  });
  stage.addEventListener("pointermove", (e) => {
    if (burstUntil > performance.now() && e.pointerType !== "mouse") return;
    pointer = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null;
    if (!frame) frame = requestAnimationFrame(tick);
  });
  stage.addEventListener("pointerleave", () => {
    if (burstUntil > performance.now()) return;
    pointer = null;
    if (!frame) frame = requestAnimationFrame(tick);
  });
})();

/* Levitation uses native SVG matrices, so mask invalidation cannot restart a CSS layer. */
(() => {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const layers = [
    ...document.querySelectorAll(".stratum-float,.fragment-float"),
  ];
  let previous = 0,
    elapsed = 0;
  function tick(t) {
    if (t - previous > 32) {
      const dt = previous ? Math.min(50, t - previous) : 32;
      previous = t;
      if (
        ["map", "entering", "travelling", "returning"].includes(
          document.body.dataset.mode,
        ) ||
        document.body.classList.contains("is-handoff")
      ) {
        elapsed += dt;
        layers.forEach((el, i) => {
          if (!el.closest("svg").getBoundingClientRect().width) return;
          const phase = (elapsed / 1000) * (0.3 + (i % 3) * 0.06) + i * 1.7,
            depth =
              el
                .closest(".terrain-stratum")
                ?.style.getPropertyValue("--depth") || 1;
          el.setAttribute(
            "transform",
            `translate(${(Math.sin(phase) * 10).toFixed(2)} ${(Math.cos(phase) * (14 + Number(depth) * 4)).toFixed(2)})`,
          );
        });
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
