/* Cached square glyphs: two idle layers, local hover tiles, no spring simulation. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const css = getComputedStyle(document.documentElement);
  const motion = {
    radius: parseFloat(css.getPropertyValue("--motion-dissolveRadius")) || 112,
    spread: parseFloat(css.getPropertyValue("--motion-dissolveSpread")) || 48,
    cell: parseFloat(css.getPropertyValue("--motion-dissolveCell")) || 6,
    response:
      parseFloat(css.getPropertyValue("--motion-dissolveResponse")) || 8,
    assembly:
      parseFloat(css.getPropertyValue("--motion-pixelAssembly")) || 1550,
  };
  document.querySelectorAll(".particle-word").forEach((word) => {
    const glyphMotion = {
      ...motion,
      cell:
        word.dataset.word === "20"
          ? motion.cell
          : parseFloat(css.getPropertyValue("--motion-dissolveWordCell")) || 4,
      radius:
        word.dataset.word === "20"
          ? motion.radius
          : parseFloat(css.getPropertyValue("--motion-dissolveWordRadius")) ||
            140,
    };
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    word.append(canvas);
    const ctx = canvas.getContext("2d");
    const makeLayer = () => document.createElement("canvas");
    const mask = makeLayer(),
      assembly = makeLayer(),
      idle = [makeLayer(), makeLayer()];
    const ink = mask.getContext("2d", { willReadFrequently: true });
    const active = new Set(),
      grid = new Map();
    let tiles = [],
      width = 0,
      height = 0,
      frame = 0,
      last = 0,
      start = 0;
    let visible = false,
      pointer = null,
      version = 0,
      buildKey = "",
      burstUntil = 0;
    const wake = () => {
      if (visible && width && !frame) frame = requestAnimationFrame(paint);
    };
    const copy = (target, tile, x = tile.x, y = tile.y) =>
      target.drawImage(
        mask,
        tile.x,
        tile.y,
        tile.size,
        tile.size,
        x,
        y,
        tile.size,
        tile.size,
      );

    function paint(time) {
      frame = 0;
      if (!visible || !width || document.hidden) return;
      if (!reduced && last && time - last < 50) {
        wake();
        return;
      }
      const dt = last ? Math.min(0.1, (time - last) / 1000) : 1 / 20;
      last = time;
      if (!start) start = time;
      ctx.clearRect(0, 0, width, height);
      if (reduced) {
        ctx.drawImage(mask, 0, 0);
        canvas.dataset.state = "settled";
        return;
      }
      const progress = Math.min(1, (time - start) / glyphMotion.assembly);
      if (progress < 1) {
        const target = assembly.getContext("2d");
        for (const tile of tiles) {
          if (tile.arrived) continue;
          const q = Math.max(0, Math.min(1, (progress - tile.delay) / 0.37));
          if (!q) continue;
          const ease = q * q * (3 - 2 * q);
          if (q === 1) {
            copy(target, tile, tile.x + tile.idleX, tile.y + tile.idleY);
            tile.arrived = true;
          } else {
            ctx.globalAlpha = 0.25 + 0.75 * ease;
            copy(
              ctx,
              tile,
              tile.x + tile.idleX + Math.sin(tile.seed) * (1 - ease) * 8,
              tile.y + tile.idleY + (1 - ease) * Math.min(96, height * 0.22),
            );
          }
        }
        ctx.globalAlpha = 1;
        ctx.drawImage(assembly, 0, 0);
        canvas.dataset.state = "assembling";
        wake();
        return;
      }
      // Idle costs two image draws regardless of the number of small fragments.
      const blend =
        (1 - Math.cos((time - start - glyphMotion.assembly) * 0.0006)) / 2;
      ctx.globalAlpha = 1 - blend;
      ctx.drawImage(idle[0], 0, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = blend;
      ctx.drawImage(idle[1], 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      if (burstUntil && time > burstUntil) {
        pointer = null;
        burstUntil = 0;
      }
      if (pointer) {
        const step = glyphMotion.cell,
          r = glyphMotion.radius;
        for (
          let y = Math.max(0, Math.floor((pointer.y - r) / step));
          y <= Math.floor((pointer.y + r) / step);
          y++
        )
          for (
            let x = Math.max(0, Math.floor((pointer.x - r) / step));
            x <= Math.floor((pointer.x + r) / step);
            x++
          ) {
            const tile = grid.get(x + ":" + y);
            if (tile) active.add(tile);
          }
      }
      for (const tile of active) {
        const distance = pointer
          ? Math.hypot(
              tile.x + tile.size / 2 - pointer.x,
              tile.y + tile.size / 2 - pointer.y,
            )
          : Infinity;
        const target = Math.max(0, 1 - distance / glyphMotion.radius);
        tile.disperse +=
          (target - tile.disperse) * (1 - Math.exp(-dt * glyphMotion.response));
        if (tile.disperse < 0.002 && !target) {
          active.delete(tile);
          continue;
        }
        ctx.clearRect(tile.x, tile.y, tile.size, tile.size);
      }
      for (const tile of active) {
        const spread = tile.disperse * glyphMotion.spread;
        ctx.globalAlpha = 1 - tile.disperse * 0.45;
        copy(
          ctx,
          tile,
          tile.x + tile.idleX * (1 - 2 * blend) + Math.sin(tile.seed) * spread,
          tile.y + tile.idleY * (1 - 2 * blend) + Math.cos(tile.seed) * spread,
        );
      }
      ctx.globalAlpha = 1;
      canvas.dataset.activeCells = active.size;
      canvas.dataset.state = active.size ? "dispersing" : "levitating";
      wake();
    }

    async function build() {
      const revision = ++version;
      await document.fonts.load("700 100px Steelfish", word.dataset.word);
      if (revision !== version) return;
      const w = Math.round(word.clientWidth),
        limit = parseFloat(getComputedStyle(word).maxHeight) || Infinity;
      const key = w + ":" + limit;
      if (!w || key === buildKey) return;
      buildKey = key;
      ink.font = "700 1000px Steelfish";
      const sample = ink.measureText(word.dataset.word);
      const font =
        Math.min(
          (w * 0.99) / sample.width,
          (limit - 16) /
            (sample.actualBoundingBoxAscent + sample.actualBoundingBoxDescent),
        ) * 1000;
      ink.font = `700 ${font}px Steelfish`;
      const metrics = ink.measureText(word.dataset.word);
      width = w;
      height = Math.ceil(
        metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent + 16,
      );
      word.style.setProperty("--particle-height", height + "px");
      for (const layer of [canvas, mask, assembly, ...idle]) {
        layer.width = width;
        layer.height = height;
      }
      ink.font = `700 ${font}px Steelfish`;
      ink.textAlign = "center";
      ink.fillStyle = word.dataset.color || "#E9EBEF";
      ink.fillText(
        word.dataset.word,
        width / 2,
        metrics.actualBoundingBoxAscent + 8,
      );
      const data = ink.getImageData(0, 0, width, height).data,
        step = glyphMotion.cell;
      tiles = [];
      grid.clear();
      active.clear();
      for (let y = 0; y < height; y += step)
        for (let x = 0; x < width; x += step) {
          let occupied = false;
          for (
            let sy = y;
            sy < Math.min(y + step, height) && !occupied;
            sy += 2
          )
            for (let sx = x; sx < Math.min(x + step, width); sx += 2)
              if (data[(sy * width + sx) * 4 + 3]) {
                occupied = true;
                break;
              }
          if (!occupied) continue;
          const seed = (x * 7 + y * 3) % 31;
          const tile = {
            x,
            y,
            size: step,
            seed,
            delay:
              Math.max(0, 1 - (y + step) / height) * 0.56 + (seed % 7) / 100,
            idleX: 0,
            idleY: 0,
            disperse: 0,
            arrived: false,
          };
          {
            const age = word.dataset.word === "20";
            const alpha = (a, b) =>
              a < 0 || b < 0 || a >= width || b >= height
                ? 0
                : data[(Math.floor(b) * width + Math.floor(a)) * 4 + 3];
            const edge =
              !alpha(x - step, y + step / 2) ||
              !alpha(x + step * 2, y + step / 2) ||
              !alpha(x + step / 2, y - step) ||
              !alpha(x + step / 2, y + step * 2);
            const hint = edge
              ? Math.max(
                  0,
                  1 -
                    Math.hypot(
                      (x - width * (age ? 0.93 : 0.03)) /
                        (width * (age ? 0.18 : 0.08)),
                      (y - height * (age ? 0.25 : 0.78)) / (height * 0.28),
                    ),
                )
              : 0;
            tile.idleX = Math.sin(seed) * hint * glyphMotion.cell * 2;
            tile.idleY = Math.cos(seed) * hint * glyphMotion.cell * 2;
          }
          tiles.push(tile);
          grid.set(x / step + ":" + y / step, tile);
          copy(idle[0].getContext("2d"), tile, x + tile.idleX, y + tile.idleY);
          copy(idle[1].getContext("2d"), tile, x - tile.idleX, y - tile.idleY);
        }
      canvas.dataset.cells = tiles.length;
      canvas.dataset.cellSize = step;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      start = 0;
      last = 0;
      wake();
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      if (visible) wake();
    }).observe(word);
    word.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = canvas.getBoundingClientRect();
      pointer = {
        x: ((e.clientX - r.left) * width) / r.width,
        y: ((e.clientY - r.top) * height) / r.height,
      };
      wake();
    });
    word.addEventListener("pointerleave", () => {
      if (burstUntil > performance.now()) return;
      pointer = null;
      wake();
    });
    word.addEventListener("pointerdown", (e) => {
      if (reduced) return;
      const r = canvas.getBoundingClientRect();
      pointer = {
        x: ((e.clientX - r.left) * width) / r.width,
        y: ((e.clientY - r.top) * height) / r.height,
      };
      burstUntil = performance.now() + 850;
      wake();
    });
    document.addEventListener("visibilitychange", wake);
    new ResizeObserver(build).observe(word);
    build();
  });
})();
