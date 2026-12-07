/* Component interactions: service ink and client ribbon. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const mobile = matchMedia("(hover:none)");
  const watch = (card, go) => {
    let timer = 0;
    new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (!mobile.matches) return;
        if (entry.isIntersecting) {
          go(1);
          timer = setTimeout(() => go(0), 1600);
        } else go(0);
      },
      { threshold: 0.35 },
    ).observe(card);
  };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  document.querySelectorAll(".service-tile").forEach((card) => {
    const link = card.querySelector("h3 a");
    card.addEventListener("click", (e) => {
      if (e.target.closest("a,button") || getSelection().toString()) return;
      window.open(link.href, "_blank", "noopener,noreferrer");
    });
    if (!["03", "06"].includes(card.dataset.service)) {
      // Follow the eased fill, switching ink at the higher-contrast crossover.
      // A timed text delay breaks when the pointer reverses halfway through.
      let contrastFrame = 0;
      let foreground = "";
      const luminance = (rgb) => rgb.reduce((sum, channel, i) => {
        const v = channel / 255;
        return sum + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          * [0.2126, 0.7152, 0.0722][i];
      }, 0);
      const dark = luminance([15, 15, 15]);
      const light = luminance([233, 235, 239]);
      const syncContrast = () => {
        contrastFrame = 0;
        const rgb = getComputedStyle(card).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number);
        const bg = luminance(rgb);
        const next = (bg + 0.05) / (dark + 0.05) >= (light + 0.05) / (bg + 0.05)
          ? "var(--color-ink)" : "var(--color-paper)";
        if (next !== foreground) {
          foreground = next;
          card.style.setProperty("--service-foreground", next);
        }
        if (card.getAnimations().some((animation) => animation.transitionProperty === "background-color"))
          contrastFrame = requestAnimationFrame(syncContrast);
      };
      const followFill = () => {
        if (!contrastFrame) contrastFrame = requestAnimationFrame(syncContrast);
      };
      card.addEventListener("transitionrun", followFill);
      card.addEventListener("transitionend", followFill);
      card.addEventListener("transitioncancel", followFill);
      watch(card, (n) => {
        card.classList.toggle("is-inview", !!n);
        followFill();
      });
      followFill();
      return;
    }
    const layer = document.createElement("div");
    const canvas = document.createElement("canvas");
    layer.className = "service-wipe";
    layer.setAttribute("aria-hidden", "true");
    layer.append(canvas);
    card.prepend(layer);
    const ctx = canvas.getContext("2d");
    const ai = card.dataset.service === "03";
    const fill = ai ? "#0F0F0F" : "#BD0000";
    let value = 0,
      target = 0,
      frame = 0,
      last = 0;
    function draw(time) {
      const dt = last ? Math.min(0.04, (time - last) / 1000) : 1 / 60;
      last = time;
      value = reduced
        ? target
        : value + (target - value) * (1 - Math.exp(-dt * 3.3));
      const w = card.clientWidth,
        h = card.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      const step = 5,
        edge = value * 1.3 - 0.15;
      for (let y = 0; y < h; y += step)
        for (let x = 0; x < w; x += step) {
          const diagonal = (x / w + (1 - y / h)) / 2;
          const noise =
            (bayer[((y / step) & 3) * 4 + ((x / step) & 3)] / 15 - 0.5) * 0.2;
          if (edge > diagonal + noise) {
            // The two AI accents occupy 18% of the transient edge; never recolour media.
            const seed = ((x / step) * 17 + (y / step) * 31) % 100;
            ctx.fillStyle =
              ai && Math.abs(edge - diagonal) < 0.12 && seed < 18
                ? seed < 9
                  ? "#6A00FF"
                  : "#00F2D4"
                : fill;
            ctx.fillRect(x, y, step, step);
          }
        }
      if (Math.abs(value - target) > 0.002) frame = requestAnimationFrame(draw);
      else {
        value = target;
        frame = 0;
        last = 0;
        if (!value) {
          ctx.clearRect(0, 0, w, h);
          card.classList.remove("is-inking");
        } else {
          ctx.fillStyle = fill;
          ctx.fillRect(0, 0, w, h);
        }
      }
    }
    const go = (n) => {
      target = n;
      if (n) card.classList.add("is-inking");
      if (!frame) frame = requestAnimationFrame(draw);
    };
    watch(card, go);
    card.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") go(1);
    });
    card.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") go(0);
    });
    card.addEventListener("focusin", () => go(1));
    card.addEventListener("focusout", (e) => {
      if (!card.contains(e.relatedTarget)) go(0);
    });
  });
  document.querySelectorAll(".client-logo-grid").forEach((track) => {
    const clone = [...track.children].map((el) => {
      const c = el.cloneNode(true);
      c.setAttribute("aria-hidden", "true");
      c.querySelector("img").alt = "";
      return c;
    });
    track.append(...clone);
  });
})();
