(() => {
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const bayer = [
    0, 48, 12, 60, 3, 51, 15, 63, 32, 16, 44, 28, 35, 19, 47, 31, 8, 56, 4, 52,
    11, 59, 7, 55, 40, 24, 36, 20, 43, 27, 39, 23, 2, 50, 14, 62, 1, 49, 13, 61,
    34, 18, 46, 30, 33, 17, 45, 29, 10, 58, 6, 54, 9, 57, 5, 53, 42, 26, 38, 22,
    41, 25, 37, 21,
  ];
  document.querySelectorAll(".dither-transition").forEach((el) => {
    const cv = document.createElement("canvas");
    el.append(cv);
    const ctx = cv.getContext("2d");
    let raf = 0,
      visible = false,
      last = 0;
    function draw(t = 0) {
      raf = 0;
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      ctx.fillStyle = "#E9EBEF";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#BD0000";
      const step = 4,
        time = t * 0.00023;
      for (let y = 0; y < h; y += step)
        for (let x = 0; x < w; x += step) {
          const nx = x / w,
            ny = y / h,
            bound =
              0.42 +
              0.15 * Math.sin(nx * 6.28 + time) +
              0.07 * Math.sin(nx * 15 - time * 0.7),
            v = Math.max(0, Math.min(1, (ny - bound) / 0.4 + 0.5));
          if (v > (bayer[((y / step) & 7) * 8 + ((x / step) & 7)] + 0.5) / 64)
            ctx.fillRect(x, y, step, step);
        }
      cv.dataset.phase = String(Math.round(t));
      if (visible && !reduced) raf = requestAnimationFrame(frame);
    }
    function frame(t) {
      if (t - last < 40) {
        raf = requestAnimationFrame(frame);
        return;
      }
      last = t;
      draw(t);
    }
    new ResizeObserver(() => draw(performance.now())).observe(el);
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
      else if (!visible && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }).observe(el);
    draw();
  });
})();

/* A full-surface, animated dither wipe. Never applied to the SVG map or photographs. */
(() => {
  const section = document.querySelector(".industry-scroll"),
    el = section?.querySelector(".industry-fill");
  if (!el) return;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches,
    cv = document.createElement("canvas");
  el.append(cv);
  const ctx = cv.getContext("2d"),
    bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let from = "#0F0F0F",
    to = "#414141",
    raf = 0,
    start = 0,
    visible = false,
    current = 0;
  function frame(t) {
    if (!start) start = t;
    const q = reduced ? 1 : Math.min(1, (t - start) / 1150),
      ease = q * q * (3 - 2 * q),
      w = el.clientWidth,
      h = el.clientHeight;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    ctx.fillStyle = from;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = to;
    const step = 4;
    for (let y = 0; y < h; y += step)
      for (let x = 0; x < w; x += step) {
        const boundary =
            (x / w) * 0.36 +
            (y / h) * 0.64 +
            Math.sin((x / w) * 7 + (y / h) * 4) * 0.035,
          threshold =
            ease * 1.28 -
            0.14 +
            (bayer[((y / step) & 3) * 4 + ((x / step) & 3)] / 15 - 0.5) * 0.2;
        if (boundary < threshold) ctx.fillRect(x, y, step, step);
      }
    cv.dataset.phase = String(Math.round(q * 1000));
    if (q < 1 && visible) raf = requestAnimationFrame(frame);
    else {
      raf = 0;
      if (q === 1) {
        ctx.fillStyle = to;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }
  function play(i) {
    current = i;
    from = to;
    to = i % 2 ? "#0F0F0F" : "#414141";
    if (from === to) from = to === "#414141" ? "#0F0F0F" : "#414141";
    start = 0;
    if (raf) cancelAnimationFrame(raf);
    if (visible) raf = requestAnimationFrame(frame);
  }
  section.addEventListener("industry:step", (e) => play(e.detail.index));
  new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) play(current);
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { threshold: 0.1 },
  ).observe(el);
  new ResizeObserver(() => {
    if (visible) play(current);
  }).observe(el);
})();
