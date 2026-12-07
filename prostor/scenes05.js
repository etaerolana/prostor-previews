(() => {
  const root = document.querySelector(".reading-scroll"),
    industry = document.querySelector(".industry-scroll"),
    photos = [...document.querySelectorAll(".industry-photo")],
    words = [...document.querySelectorAll(".industry-word")],
    tabs = [...document.querySelectorAll(".process-tabs [role=tab]")],
    track = document.querySelector(".process-scroll-track"),
    panels = [...document.querySelectorAll(".process-panel")],
    head = track.querySelector(".chapter-heading"),
    history = [...head.querySelectorAll(".process-history>span")];
  let queued = false,
    lastIndustry = -1,
    lastStep = -1,
    wasMobile = null;
  const clamp = (x) => Math.max(0, Math.min(0.999, x)),
    mobile = () =>
      innerWidth <= 700 ||
      (document.body.classList.contains("experience-b") &&
        root.clientWidth <= 700);
  function select(i) {
    tabs.forEach((tab, j) => {
      const current = i === j;
      tab.setAttribute("aria-selected", String(current));
      tab.tabIndex = current ? 0 : -1;
      panels[j].hidden = !mobile() && !current;
      panels[j].classList.toggle("is-current", current);
      panels[j].classList.toggle("is-past", j < i);
    });
    history.forEach((slot, n) => {
      const j = i - 2 + n;
      slot.textContent =
        j >= 0
          ? String(j + 1).padStart(2, "0") +
            " / " +
            tabs[j].textContent.trim().replace(/^\d+\s*/, "")
          : "";
    });
  }
  function size() {
    const intro = document.querySelector(".process-intro");
    if (mobile()) {
      if (intro.nextElementSibling !== track) track.before(intro);
    } else if (intro.previousElementSibling !== head) head.after(intro);
    const available =
      root.clientHeight ||
      innerHeight -
        document.querySelector(".client-header").getBoundingClientRect().bottom;
    industry.style.setProperty("--industry-height", available + "px");
    industry.style.setProperty(
      "--industry-run",
      Math.round(available * 1.1 * 6) + "px",
    );
    track.style.setProperty("--process-height", available + "px");
    track.style.setProperty(
      "--process-run",
      Math.round(available * 0.7 * 4) + "px",
    );
    if (wasMobile !== mobile()) {
      wasMobile = mobile();
      panels.forEach(
        (p, i) => (p.hidden = !wasMobile && i !== Math.max(lastStep, 0)),
      );
      lastStep = -1;
    }
    track.style.setProperty(
      "--process-heading-height",
      head.getBoundingClientRect().height + "px",
    );
  }
  function draw() {
    queued = false;
    const top = root.getBoundingClientRect().top;
    if (!industry.closest("[hidden]")) {
      const r = industry.getBoundingClientRect(),
        pin = industry.querySelector(".industry-pinned"),
        p = clamp(
          (top - r.top) / Math.max(1, industry.offsetHeight - pin.offsetHeight),
        ),
        active = Math.min(6, Math.floor(p * 7));
      if (active !== lastIndustry) {
        lastIndustry = active;
        industry.dataset.step = active;
        industry.querySelector(".industry-counter>span").textContent = String(
          active + 1,
        ).padStart(2, "0");
        words.forEach((w, i) => {
          w.classList.toggle("is-current", i === active);
          w.setAttribute("aria-hidden", String(i !== active));
        });
        photos.forEach((photo, i) => {
          const previous = active - i;
          photo.style.zIndex = String(30 + i);
          photo.style.opacity = previous >= 0 ? "1" : "0";
          photo.style.transform =
            previous >= 0 ? `translateX(${-previous * 5}%)` : "translateX(10%)";
        });
        industry.dispatchEvent(
          new CustomEvent("industry:step", { detail: { index: active } }),
        );
      }
    }
    if (!track.closest("[hidden]")) {
      let active = 0;
      if (mobile()) {
        const threshold = top + head.getBoundingClientRect().height + 60;
        panels.forEach((p, i) => {
          if (p.getBoundingClientRect().top <= threshold) active = i;
        });
      } else {
        const r = track.getBoundingClientRect(),
          p = clamp(
            (top - r.top) / Math.max(1, track.offsetHeight - root.clientHeight),
          );
        active = Math.min(4, Math.floor(p * 5));
      }
      if (active !== lastStep) {
        lastStep = active;
        select(active);
      }
    }
  }
  function request() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(draw);
    }
  }
  function jump(i) {
    if (mobile())
      panels[i].scrollIntoView({ behavior: "smooth", block: "start" });
    else {
      const top =
        track.getBoundingClientRect().top -
        root.getBoundingClientRect().top +
        root.scrollTop;
      root.scrollTo({
        top: top + ((i + 0.15) / 5) * (track.offsetHeight - root.clientHeight),
        behavior: "smooth",
      });
    }
  }
  root.addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => {
    size();
    request();
  });
  new ResizeObserver(() => {
    size();
    request();
  }).observe(root);
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => jump(i));
    tab.addEventListener("keydown", (e) => {
      const n = ["ArrowRight", "ArrowDown"].includes(e.key)
        ? (i + 1) % 5
        : ["ArrowLeft", "ArrowUp"].includes(e.key)
          ? (i + 4) % 5
          : -1;
      if (n >= 0) {
        e.preventDefault();
        tabs[n].focus();
        jump(n);
      }
    });
  });
  size();
  request();
})();
