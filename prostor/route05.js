/* Shared five-station state machine. A travels inside the world; B is an upright index. */
(() => {
  const $ = (s) => document.querySelector(s),
    body = document.body,
    stage = $(".map-stage"),
    reading = $("#reading"),
    scroller = $(".reading-scroll"),
    heading = $(".hero-heading"),
    caption = $(".route-caption"),
    entry = $(".station-entry"),
    leaderSvg = $(".route-caption-leader"),
    panels = [...document.querySelectorAll(".a-station-panel")],
    config = JSON.parse($("#route-data").textContent),
    { names, ids, descriptions: desc } = config;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches,
    isB = false,
    clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    smooth = (x) => x * x * (3 - 2 * x),
    mix = (a, b, q) => a + (b - a) * q,
    duration = (n) =>
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--motion-" + n,
        ),
      );
  let mode = "map",
    index = 0,
    p = 0,
    target = 0,
    restZoom = 1,
    pose = { z: 1, x: 0, y: 0 },
    raf = 0,
    last = 0,
    token = 0,
    hold = 0,
    world,
    pts,
    k = 1,
    offset = { x: 0, y: 0 },
    nodeLengths = [],
    touch = null,
    hoverIndex = null,
    captionAnchor = null,
    gateAt = 0,
    lastWheel = 0,
    freshGate = false,
    gateDistance = 0,
    journey = null;
  const distances = new WeakMap();
  const touchLayout = () =>
    innerWidth <= 700 && matchMedia("(pointer:coarse)").matches;
  function state(m) {
    mode = m;
    if (!["map", "entering"].includes(m))
      body.classList.remove("has-touch-preview");
    body.dataset.mode = m;
    body.dataset.station = String(index);
  }
  function routeDistances(w) {
    if (distances.has(w)) return distances.get(w);
    const points = JSON.parse(w.dataset.points),
      path = w.querySelector(".route-track"),
      L = path.getTotalLength(),
      samples = Array.from({ length: 1201 }, (_, i) => ({
        l: (L * i) / 1200,
        p: path.getPointAtLength((L * i) / 1200),
      })),
      values = points.map(([x, y]) => {
        let best = 0,
          d = Infinity;
        for (const v of samples) {
          const sq = (x - v.p.x) ** 2 + (y - v.p.y) ** 2;
          if (sq < d) {
            best = v.l;
            d = sq;
          }
        }
        let lo = Math.max(0, best - L / 1200),
          hi = Math.min(L, best + L / 1200);
        const sq = (l) => {
          const v = path.getPointAtLength(l);
          return (x - v.x) ** 2 + (y - v.y) ** 2;
        };
        for (let j = 0; j < 24; j++) {
          const a = lo + (hi - lo) / 3,
            b = hi - (hi - lo) / 3;
          if (sq(a) < sq(b)) hi = b;
          else lo = a;
        }
        return (lo + hi) / 2;
      });
    distances.set(w, values);
    return values;
  }
  function measure() {
    const top = heading.offsetTop + heading.offsetHeight + 8;
    stage.style.setProperty("--map-art-top", top + "px");
    world = $(
      innerWidth <= 700 || (isB && body.dataset.bLayout === "split")
        ? ".mobile-world"
        : ".desktop-world",
    );
    pts = JSON.parse(world.dataset.points);
    const vb = world.viewBox.baseVal,
      r = world.getBoundingClientRect(),
      sr = stage.getBoundingClientRect();
    k = Math.min(r.width / vb.width, r.height / vb.height);
    offset = {
      x: r.left - sr.left + (r.width - vb.width * k) / 2 - vb.x * k,
      y: r.top - sr.top + (r.height - vb.height * k) / 2 - vb.y * k,
    };
    nodeLengths = routeDistances(world);
    if (innerWidth <= 700) {
      world.querySelectorAll(".route-node").forEach((node, i) => {
        const hit = node.querySelector("rect"),
          size = Math.max(48, 46 / k);
        hit.setAttribute("x", pts[i][0] - size / 2);
        hit.setAttribute("y", pts[i][1] - size / 2);
        hit.setAttribute("width", size);
        hit.setAttribute("height", size);
      });
    }
    document.documentElement.style.setProperty(
      "--reading-top",
      $(".client-header").getBoundingClientRect().bottom + "px",
    );
  }
  function centered(i, z) {
    const [x, y] = pts[i];
    return {
      z,
      x: stage.clientWidth * 0.55 - (offset.x + x * k) * z,
      y: stage.clientHeight * 0.52 - (offset.y + y * k) * z,
    };
  }
  function setCopy(i) {
    caption.querySelector("span").textContent =
      i === 0
        ? "Digital-маркетинг с 2006 года"
        : String(i + 1).padStart(2, "0") + " / " + names[i];
    caption.querySelector("p").textContent = desc[i];
  }
  function leader() {
    if (!pts || !k) return;
    const selected = hoverIndex ?? index,
      [x, y] = pts[selected],
      cx = (offset.x + x * k) * pose.z + pose.x,
      cy = (offset.y + y * k) * pose.z + pose.y,
      W = stage.clientWidth,
      H = stage.clientHeight,
      pad = parseFloat(getComputedStyle($(".client-header")).paddingLeft) || 20,
      cw = caption.offsetWidth,
      ch = caption.offsetHeight;
    if (!captionAnchor) {
      const preferRight = selected >= Math.ceil(ids.length / 2),
        overviewX = offset.x + x * k,
        overviewY = offset.y + y * k;
      captionAnchor = {
        x: clamp(
          preferRight ? overviewX + 64 : overviewX - cw - 70,
          pad,
          Math.max(pad, W - pad - cw),
        ),
        y: clamp(
          selected === 0
            ? Math.max(H * 0.52, heading.offsetTop + heading.offsetHeight + 42)
            : overviewY -
                ch * 0.65 +
                (selected < Math.ceil(ids.length / 2) ? -95 : 85),
          Math.min(heading.offsetTop + heading.offsetHeight + 18, H - ch - 16),
          H - ch - 16,
        ),
      };
    }
    const moving = smooth(clamp((pose.z - 1) / 2.4)),
      dockRight = selected >= Math.ceil(ids.length / 2),
      dockX = clamp(dockRight ? cx + 76 : cx - cw - 76, pad, W - pad - cw),
      dockY = clamp(cy - ch + (dockRight ? 70 : -88), 56, H - ch - 64);
    caption.style.left =
      mix(captionAnchor.x, clamp(dockX, pad, W - pad - cw), moving) + "px";
    caption.style.right = "auto";
    caption.style.top =
      clamp(mix(captionAnchor.y, dockY, moving), 16, H - ch - 16) + "px";
    if (innerWidth <= 700) {
      // Short offset leader stays near its station and clear of the fixed header.
      const minY = Math.min(
        H - ch - 56,
        heading.offsetTop + heading.offsetHeight + 12,
      );
      caption.style.left =
        clamp(cx + (cx < W / 2 ? 24 : -cw - 24), 16, W - cw - 16) + "px";
      caption.style.top =
        clamp(cy - ch - 34, Math.max(16, minY * (1 - moving)), H - ch - 56) +
        "px";
    }
    const r = caption.getBoundingClientRect(),
      sr = stage.getBoundingClientRect(),
      left = r.left - sr.left,
      top = r.top - sr.top,
      sx =
        cx > left + r.width
          ? left + r.width
          : cx < left
            ? left
            : clamp(cx, left + 16, left + r.width - 16),
      sy = clamp(cy, top + 12, top + r.height - 12),
      ex = clamp(cx, 8, W - 8),
      ey = clamp(cy, 8, H - 8);
    leaderSvg.style.opacity = caption.style.opacity;
    leaderSvg
      .querySelector("path")
      .setAttribute(
        "d",
        `M${sx} ${sy} H${sx + (cx > sx ? 22 : -22)} L${ex} ${ey}`,
      );
  }
  function transform(a) {
    pose = a;
    if (!world || !k) return;
    world
      .querySelector(".world-scene")
      .setAttribute(
        "transform",
        `matrix(${a.z} 0 0 ${a.z} ${(a.x + offset.x * (a.z - 1)) / k} ${(a.y + offset.y * (a.z - 1)) / k})`,
      );
    stage.style.setProperty("--camera-scale", a.z);
    stage.dispatchEvent(
      new CustomEvent("map:camera", { detail: { zoom: a.z } }),
    );
    leader();
  }
  function progressAt(w, l) {
    const path = w.querySelector(".route-progress");
    path.style.strokeDasharray = "1 1";
    path.style.strokeDashoffset = String(
      1 - clamp(l / w.querySelector(".route-track").getTotalLength()),
    );
  }
  function commitProgress(i) {
    document
      .querySelectorAll(".route-world")
      .forEach((w) => progressAt(w, routeDistances(w)[i]));
  }
  function select(i) {
    hoverIndex = null;
    captionAnchor = null;
    index = clamp(i, 0, ids.length - 1);
    reading.hidden = true;
    reading.dataset.scrollPrepared = "false";
    reading.style.setProperty("--content-reveal", "0");
    scroller.scrollTop = 0;
    panels.forEach((el, j) => (el.hidden = j !== index));
    void scroller.scrollHeight;
    scroller.scrollTop = 0;
    body.dataset.station = String(index);
    $(".route-location span").textContent =
      String(index + 1).padStart(2, "0") +
      " / " +
      String(ids.length).padStart(2, "0");
    $(".route-location b").textContent = names[index];
    setCopy(index);
    entry.setAttribute("aria-label", "Войти в раздел «" + names[index] + "»");
    document.querySelectorAll(".route-world").forEach((w) => {
      const ps = JSON.parse(w.dataset.points),
        r = w.querySelector(".route-player");
      r.setAttribute("x", ps[index][0] - 12);
      r.setAttribute("y", ps[index][1] - 12);
      w.querySelectorAll(".route-node").forEach((n, j) =>
        n.classList.toggle("is-current", j === index),
      );
    });
    gateAt = 0;
    body.dataset.returnReady = "false";
    delete reading.dataset.handoff;
    body.classList.remove("is-return-hover");
  }
  function portal(q, cx, cy, startW, startH) {
    if (reading.dataset.scrollPrepared !== "true") {
      void scroller.offsetHeight;
      scroller.scrollTo({ top: 0, behavior: "instant" });
      reading.dataset.scrollPrepared = "true";
    }
    if (isB) {
      reading.style.clipPath = `inset(${(1 - q) * 100}% 0 0 0)`;
      reading.style.setProperty(
        "--content-reveal",
        String(smooth(clamp((q - 0.12) / 0.65))),
      );
      return;
    }
    cx -= reading.getBoundingClientRect().left;
    const W = reading.clientWidth,
      H = reading.clientHeight,
      l = mix(cx - startW / 2, 0, q),
      t = mix(cy - startH / 2, 0, q),
      r = mix(W - cx - startW / 2, 0, q),
      b = mix(H - cy - startH / 2, 0, q);
    reading.style.clipPath = `inset(${Math.max(0, t)}px ${Math.max(0, r)}px ${Math.max(0, b)}px ${Math.max(0, l)}px round ${mix(8, 0, q)}px)`;
    reading.style.setProperty(
      "--content-reveal",
      String(smooth(clamp((q - 0.35) / 0.65))),
    );
  }
  function paint() {
    if (isB) {
      body.dataset.bLayout = p > 0.01 ? "split" : "overview";
      measure();
      transform({ z: 1, x: 0, y: 0 });
    } else {
      const start =
          restZoom === 1 ? { z: 1, x: 0, y: 0 } : centered(index, restZoom),
        end = centered(index, 8),
        q = smooth(p);
      transform({
        z: mix(start.z, end.z, q),
        x: mix(start.x, end.x, q),
        y: mix(start.y, end.y, q),
      });
    }
    heading.style.transform = `translate3d(0,${-240 * smooth(clamp(p / 0.42))}px,0)`;
    heading.style.opacity = String(
      restZoom === 1 ? 1 - smooth(clamp((p - 0.18) / 0.3)) : 0,
    );
    caption.style.opacity = String(
      (hoverIndex !== null || restZoom > 1 ? 1 : smooth(clamp(p / 0.12))) *
        (1 - smooth(clamp((p - 0.65) / 0.25))),
    );
    const [x, y] = pts[index],
      cx = (offset.x + x * k) * pose.z + pose.x,
      cy = (offset.y + y * k) * pose.z + pose.y;
    entry.style.left = cx + "px";
    entry.style.top = cy + "px";
    entry.style.opacity = p < 0.02 ? "1" : "0";
    entry.style.pointerEvents = p < 0.02 ? "auto" : "none";
    stage.style.setProperty(
      "--terrain-fade",
      isB ? "1" : String(1 - smooth(clamp((p - 0.12) / 0.5))),
    );
    stage.style.setProperty(
      "--atmosphere",
      isB ? "0" : String(smooth(clamp((p - 0.5) / 0.5))),
    );
    const start = isB ? 0.28 : 0.64;
    if (p > start) {
      reading.hidden = false;
      reading.classList.add("in-transition");
      portal(
        smooth(clamp((p - start) / (1 - start))),
        cx,
        cy,
        24 * k * pose.z,
        24 * k * pose.z,
      );
    } else reading.hidden = true;
    leader();
  }
  function finish() {
    commitProgress(index);
    p = target = 1;
    state("reading");
    body.classList.remove("is-handoff");
    reading.style.transform = "";
    reading.style.clipPath = "";
    reading.hidden = false;
    reading.classList.remove("in-transition");
    reading.style.setProperty("--content-reveal", "1");
    scroller.scrollTo({ top: 0, behavior: "instant" });
    scroller.focus({ preventScroll: true });
    scroller.dispatchEvent(new Event("scroll"));
    history.replaceState(null, "", location.pathname + "#" + ids[index]);
    hold = 0;
  }
  function frame(t) {
    raf = 0;
    if (!["map", "entering"].includes(mode)) return;
    const dt = last ? Math.min(0.04, (t - last) / 1000) : 1 / 60;
    last = t;
    p += (target - p) * (1 - Math.exp(-dt * 4.1));
    if (Math.abs(target - p) < 0.0007) p = target;
    paint();
    if (p === 1) {
      finish();
      return;
    }
    if (p !== target) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function wake() {
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function enter(i = index) {
    ++token;
    state("entering");
    select(i);
    measure();
    p = 0;
    target = 1;
    if (reduced) {
      paint();
      finish();
    } else wake();
  }
  function tween(ms, fn, check) {
    return new Promise((resolve) => {
      const start = performance.now();
      function tick(t) {
        if (check !== token) {
          resolve(false);
          return;
        }
        const q = clamp((t - start) / (reduced ? 1 : ms));
        fn(smooth(q));
        if (q < 1) requestAnimationFrame(tick);
        else resolve(true);
      }
      requestAnimationFrame(tick);
    });
  }
  function handoffProgress() {
    const tail = panels[index].querySelector(".route-handoff"),
      r = tail.getBoundingClientRect(),
      view = scroller.getBoundingClientRect();
    return clamp((view.bottom - r.top) / scroller.clientHeight);
  }
  function prepareReturn() {
    restZoom = isB ? 1 : 3.4;
    transform(isB ? { z: 1, x: 0, y: 0 } : centered(index, restZoom));
    heading.style.opacity = "0";
    stage.style.setProperty("--atmosphere", "0");
    stage.style.setProperty("--terrain-fade", "1");
    caption.style.opacity = isB ? "0" : "1";
    leader();
  }
  function syncHandoff() {
    if (mode !== "reading") return;
    const q = handoffProgress();
    if (q > 0) {
      body.classList.add("is-handoff");
      prepareReturn();
      reading.style.clipPath = `inset(0 0 ${q * 100}% 0)`;
      reading.dataset.handoff = String(q);
      body.dataset.returnReady = q > 0.55 ? "true" : "false";
      if (q > 0.995 && !gateAt) {
        gateAt = performance.now();
        freshGate = false;
        gateDistance = 0;
      }
    } else {
      reading.style.clipPath = "";
      delete reading.dataset.handoff;
      body.classList.remove("is-handoff", "is-return-hover");
      body.dataset.returnReady = "false";
      gateAt = 0;
    }
  }
  scroller.addEventListener("scroll", syncHandoff, { passive: true });
  async function overview(reset = false, check = token) {
    const start = { ...pose };
    reading.hidden = true;
    reading.style.transform = "";
    reading.style.clipPath = "";
    body.classList.remove("is-handoff", "is-return-hover");
    body.dataset.returnReady = "false";
    if (isB) {
      body.dataset.bLayout = "overview";
      measure();
      transform({ z: 1, x: 0, y: 0 });
    } else
      await tween(
        1400,
        (q) => {
          transform({
            z: mix(start.z, 1, q),
            x: mix(start.x, 0, q),
            y: mix(start.y, 0, q),
          });
          heading.style.opacity = String(q);
        },
        check,
      );
    if (check !== token) return;
    if (reset) {
      select(0);
      commitProgress(0);
    }
    restZoom = 1;
    p = target = 0;
    hoverIndex = null;
    captionAnchor = null;
    state("map");
    measure();
    paint();
    scroller.dispatchEvent(new Event("scroll"));
    history.replaceState(null, "", location.pathname);
  }
  function leave(to = null, revealed = false, upward = true) {
    if (mode !== "reading") return;
    const from = index,
      savedScroll = Math.min(
        scroller.scrollTop,
        Math.max(0, scroller.scrollHeight - scroller.clientHeight * 2),
      );
    ++token;
    state("returning");
    body.dataset.returnReady = "false";
    body.classList.remove("is-return-hover", "is-handoff");
    measure();
    prepareReturn();
    reading.style.clipPath = "";
    delete reading.dataset.handoff;
    journey = {
      from,
      to,
      savedScroll,
      q: revealed ? 0.24 : 0,
      goal: 1,
      direction: upward ? 1 : -1,
      last: 0,
      selected: from,
    };
    function choose(i, scroll) {
      if (index !== i) {
        select(i);
        measure();
      }
      reading.hidden = false;
      scroller.scrollTop = scroll;
      reading.dataset.scrollPrepared = "true";
    }
    function restore() {
      choose(from, savedScroll);
      journey = null;
      reading.style.transform = "";
      reading.style.clipPath = "";
      reading.classList.remove("in-transition");
      reading.style.setProperty("--content-reveal", "1");
      p = target = 1;
      state("reading");
      commitProgress(from);
      transform(centered(from, 8));
      body.classList.remove("is-handoff");
      scroller.dispatchEvent(new Event("scroll"));
    }
    function tick(t) {
      if (!journey) return;
      const j = journey,
        dt = j.last ? Math.min(40, t - j.last) : 16;
      j.last = t;
      j.q = clamp(j.q + ((j.goal ? 1 : -1) * dt) / (reduced ? 1 : 3200));
      const q = j.q;
      if (q < 0.24) {
        state("returning");
        choose(from, savedScroll);
        const u = smooth(q / 0.24);
        reading.classList.add("in-transition");
        reading.style.setProperty("--content-reveal", "1");
        reading.style.clipPath = "";
        reading.style.transform = `translate3d(0,${-(upward ? 1 : -1) * u * reading.clientHeight}px,0)`;
        restZoom = 3.4;
        transform(centered(from, 3.4));
        caption.style.opacity = "1";
        stage.style.setProperty("--terrain-fade", String(u));
        stage.style.setProperty("--atmosphere", "0");
      } else if (q < 0.66) {
        state("travelling");
        reading.hidden = true;
        reading.style.transform = "";
        reading.style.clipPath = "";
        const u = smooth((q - 0.24) / 0.42);
        hoverIndex = to ?? from;
        setCopy(to ?? from);
        caption.style.opacity = "1";
        const start = centered(from, 3.4);
        if (to === null) {
          transform({
            z: mix(start.z, 1, u),
            x: mix(start.x, 0, u),
            y: mix(start.y, 0, u),
          });
          heading.style.opacity = String(u);
          heading.style.transform = `translateY(${-240 * (1 - u)}px)`;
        } else {
          const path = world.querySelector(".route-track"),
            l = mix(nodeLengths[from], nodeLengths[to], u),
            pt = path.getPointAtLength(l),
            player = world.querySelector(".route-player");
          player.setAttribute("x", pt.x - 12);
          player.setAttribute("y", pt.y - 12);
          progressAt(world, l);
          transform({
            z: 3.4,
            x: stage.clientWidth * 0.55 - (offset.x + pt.x * k) * 3.4,
            y: stage.clientHeight * 0.52 - (offset.y + pt.y * k) * 3.4,
          });
        }
        stage.style.setProperty("--terrain-fade", "1");
        stage.style.setProperty("--atmosphere", "0");
      } else if (to !== null) {
        state("entering");
        choose(to, 0);
        const u = smooth((q - 0.66) / 0.34),
          a = centered(to, 3.4),
          b = centered(to, 8);
        transform({
          z: mix(a.z, b.z, u),
          x: mix(a.x, b.x, u),
          y: mix(a.y, b.y, u),
        });
        stage.style.setProperty("--terrain-fade", String(1 - u));
        stage.style.setProperty("--atmosphere", String(u));
        caption.style.opacity = String(1 - u);
        const [x, y] = pts[to];
        reading.classList.add("in-transition");
        portal(
          u,
          (offset.x + x * k) * pose.z + pose.x,
          (offset.y + y * k) * pose.z + pose.y,
          24 * k * pose.z,
          24 * k * pose.z,
        );
      }
      if (q <= 0) {
        restore();
        return;
      }
      if (q >= 1) {
        journey = null;
        if (to === null) {
          reading.hidden = true;
          select(from === ids.length - 1 ? 0 : from);
          restZoom = 1;
          p = target = 0;
          state("map");
          measure();
          paint();
          commitProgress(index);
          history.replaceState(null, "", location.pathname);
        } else finish();
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function advance() {
    if (mode !== "reading") return;
    leave(index === ids.length - 1 ? null : index + 1, true);
  }
  function edge(delta, newGesture = false) {
    const bottom =
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 3,
      top = scroller.scrollTop <= 1;
    if (bottom && delta > 0) {
      if (!gateAt) {
        gateAt = performance.now();
        freshGate = false;
        gateDistance = 0;
      }
      if (performance.now() - gateAt >= duration("gatePause")) {
        if (newGesture) {
          freshGate = true;
          gateDistance = 0;
        }
        if (freshGate) {
          gateDistance += delta;
          if (gateDistance > 100) advance();
        }
      }
      return true;
    }
    if (top && delta < 0) {
      hold -= delta;
      if (hold > 120) {
        hold = 0;
        leave(null, false, false);
      }
      return true;
    }
    hold = 0;
    return false;
  }
  addEventListener(
    "wheel",
    (e) => {
      if (document.querySelector("dialog[open]") || e.ctrlKey) return;
      const now = performance.now(),
        fresh = now - lastWheel > 220;
      lastWheel = now;
      const d =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      if (journey) {
        e.preventDefault();
        journey.goal = d * journey.direction >= 0 ? 1 : 0;
        return;
      }
      if (mode === "entering" && p > 0.995 && d > 0) {
        finish();
        scroller.scrollTop += d;
        e.preventDefault();
        return;
      }
      if (mode === "reading") {
        if (edge(d, fresh)) e.preventDefault();
        else if (reading.dataset.handoff) {
          e.preventDefault();
          scroller.scrollTop += d;
        }
        return;
      }
      e.preventDefault();
      if (!["map", "entering"].includes(mode)) return;
      if (!isB && restZoom > 1 && d < 0 && target === 0) {
        restZoom = Math.max(1, restZoom + d / 450);
        paint();
        return;
      }
      target = clamp(target + d / 1000);
      state("entering");
      wake();
    },
    { passive: false },
  );
  let freshTouch = false;
  addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 1) {
        touch = e.touches[0].clientY;
        freshTouch = true;
      }
    },
    { passive: true },
  );
  addEventListener(
    "touchmove",
    (e) => {
      if (touch === null || document.querySelector("dialog[open]")) return;
      const y = e.touches[0].clientY,
        d = touch - y;
      touch = y;
      if (journey) {
        journey.goal = d * journey.direction >= 0 ? 1 : 0;
        e.preventDefault();
        return;
      }
      if (mode === "reading") {
        if (edge(d * 3, freshTouch)) e.preventDefault();
        else if (reading.dataset.handoff) {
          e.preventDefault();
          scroller.scrollTop += d;
        }
        freshTouch = false;
        return;
      }
      e.preventDefault();
      if (["map", "entering"].includes(mode)) {
        target = clamp(target + d / 550);
        state("entering");
        wake();
      }
    },
    { passive: false },
  );
  addEventListener("touchend", () => (touch = null));
  function preview(n) {
    if (!["map", "entering"].includes(mode) || p > 0.6) return;
    hoverIndex = n;
    captionAnchor = null;
    setCopy(n);
    caption.style.opacity = "1";
    leader();
  }
  document.querySelectorAll(".route-node").forEach((node) => {
    const n = Number(node.dataset.node);
    node.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") preview(n);
    });
    node.addEventListener("focus", () => {
      if (!touchLayout()) preview(n);
    });
    node.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      hoverIndex = null;
      captionAnchor = null;
      setCopy(index);
      caption.style.opacity = p > 0 ? "1" : "0";
      leader();
    });
    node.addEventListener("click", () => {
      if (mode === "reading") {
        if (n !== index) leave(n);
        else scroller.scrollTo({ top: 0, behavior: "smooth" });
      } else if (["map", "entering"].includes(mode)) {
        if (touchLayout()) {
          select(n);
          paint();
          preview(n);
          body.classList.add("has-touch-preview");
        } else enter(n);
      }
    });
    node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (mode === "reading") leave(n);
        else enter(n);
      }
    });
  });
  entry.addEventListener("pointerenter", () => preview(index));
  entry.addEventListener("focus", () => preview(index));
  entry.addEventListener("click", () => {
    if (touchLayout()) {
      preview(index);
      body.classList.add("has-touch-preview");
    } else enter();
  });
  caption.querySelector(".caption-enter").addEventListener("click", () => {
    if (touchLayout()) {
      const n = hoverIndex ?? index;
      body.classList.remove("has-touch-preview");
      enter(n);
    }
  });
  entry.addEventListener("pointerleave", () => {
    hoverIndex = null;
    caption.style.opacity = p > 0 ? "1" : "0";
    leader();
  });
  document.querySelectorAll("[data-return-map]").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.classList.contains("return-gate")) advance();
      else leave(null, false);
    }),
  );
  const gate = $(".return-gate");
  document.addEventListener(
    "pointermove",
    (e) => {
      const q = Number(reading.dataset.handoff || 0),
        r = stage.getBoundingClientRect();
      const controls = [
        ...document.querySelectorAll(".lab-switch,.return-map-float"),
      ];
      const overControls = controls.some((el) => {
        const r = el.getBoundingClientRect();
        return (
          e.clientX >= r.left - 24 &&
          e.clientX <= r.right + 24 &&
          e.clientY >= r.top - 24 &&
          e.clientY <= r.bottom + 24
        );
      });
      gate?.classList.toggle("is-control-overlap", overControls);
      const show =
        !overControls &&
        body.dataset.returnReady === "true" &&
        e.clientY > r.top + r.height * (1 - q) &&
        e.pointerType === "mouse";
      body.classList.toggle("is-return-hover", show);
      if (show) {
        body.style.setProperty(
          "--gate-x",
          Math.min(e.clientX, innerWidth - 260) + "px",
        );
        body.style.setProperty(
          "--gate-y",
          Math.min(e.clientY, innerHeight - 80) + "px",
        );
      }
    },
    { passive: true },
  );
  stage.addEventListener(
    "click",
    (e) => {
      if (body.classList.contains("is-return-hover")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        advance();
      }
    },
    true,
  );

  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const key = a.hash.slice(1);
    if (["request", "brief"].includes(key)) return;
    const menu = $("#study-menu");
    if (key === "top") {
      e.preventDefault();
      menu?.dispatchEvent(new Event("request-close"));
      if (mode === "reading") leave(null, false);
      else if (mode === "map" || mode === "entering") {
        ++token;
        select(0);
        restZoom = 1;
        p = target = 0;
        state("map");
        if (isB) body.dataset.bLayout = "overview";
        measure();
        paint();
      }
      return;
    }
    const el = document.getElementById(key),
      panel = el?.closest(".a-station-panel");
    if (!panel) return;
    e.preventDefault();
    menu?.dispatchEvent(new Event("request-close"));
    const to = Number(panel.dataset.station);
    if (mode === "reading" && to !== index) leave(to);
    else if (mode === "reading")
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (["map", "entering"].includes(mode)) enter(to);
  });
  addEventListener("keydown", (e) => {
    if (
      document.querySelector("dialog[open]") ||
      e.target.closest("a,button,input,textarea,select")
    )
      return;
    if (journey) {
      if (["ArrowUp", "PageUp", "Escape"].includes(e.key)) {
        e.preventDefault();
        journey.goal = 0;
      } else if (["ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        journey.goal = 1;
      }
      return;
    }
    if (["map", "entering"].includes(mode)) {
      if (["ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        target = clamp(target + 0.2);
        state("entering");
        wake();
      } else if (["ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault();
        target = clamp(target - 0.2);
        wake();
      }
    } else if (
      mode === "reading" &&
      body.dataset.returnReady === "true" &&
      e.key === "PageDown"
    ) {
      e.preventDefault();
      if (performance.now() - gateAt > duration("gatePause")) advance();
    }
  });
  addEventListener("resize", () => {
    captionAnchor = null;
    measure();
    if (mode === "reading") {
      if (reading.dataset.handoff) syncHandoff();
      else transform(isB ? { z: 1, x: 0, y: 0 } : centered(index, 8));
    } else if (["map", "entering"].includes(mode)) paint();
  });
  body.dataset.bLayout = "overview";
  select(0);
  measure();
  commitProgress(0);
  paint();
  state("map");
  history.replaceState(null, "", location.pathname);
  document.fonts.ready.then(() => {
    captionAnchor = null;
    measure();
    if (["map", "entering"].includes(mode)) paint();
    body.dataset.mapReady = "true";
  });
})();
