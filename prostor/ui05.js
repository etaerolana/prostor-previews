(() => {
  function fit() {
    const h = document.querySelector(".hero-heading h1");
    if (!h) return;
    if (innerWidth > 700) {
      const c = document.createElement("canvas").getContext("2d");
      c.font = "700 100px Steelfish";
      h.style.fontSize =
        ((h.parentElement.clientWidth * 0.99) /
          c.measureText(h.textContent.toUpperCase()).width) *
          100 +
        "px";
    } else h.style.fontSize = "";
  }
  document.fonts.ready.then(fit);
  addEventListener("resize", fit);
  // Fit the complete lower line to its grid span with the actual display font.
  const introTitle = document.querySelector(".entry-title");
  function fitIntro() {
    if (!introTitle || !introTitle.clientWidth) return;
    const entry = introTitle.closest(".entry-editorial"),
      age = entry.querySelector(".entry-age"),
      word = age.querySelector(".particle-word"),
      bottom = introTitle.querySelector(".entry-bottom");
    if (innerWidth <= 1050) {
      introTitle.style.fontSize = "";
      if (innerWidth <= 700) {
        const measure = document.createElement("canvas").getContext("2d");
        measure.font = "700 100px Steelfish";
        const fit =
          ((introTitle.clientWidth * 0.995) /
            measure.measureText("РАЗГОНЯЕМ МАРКЕТИНГ,").width) *
          100;
        introTitle.style.fontSize =
          Math.min(
            fit,
            parseFloat(getComputedStyle(introTitle).fontSize),
          ).toFixed(2) + "px";
      }
      age.style.width = "";
      age.style.marginTop = "";
      word.style.maxHeight = "none";
      entry.style.removeProperty("--entry-legend-top");
      return;
    }
    const context = document.createElement("canvas").getContext("2d");
    context.font = "700 100px Steelfish";
    const size =
      ((introTitle.clientWidth * 0.98) /
        context.measureText(bottom.textContent.toUpperCase()).width) *
      100;
    const value = size.toFixed(2) + "px";
    if (introTitle.style.fontSize !== value) introTitle.style.fontSize = value;
    context.font = `700 ${size}px Steelfish`;
    const metrics = context.measureText("РАЗГОНЯЕМ"),
      line = size * 0.94,
      inkHeight =
        metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
      inkTop =
        (line -
          (metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent)) /
          2 +
        metrics.fontBoundingBoxAscent -
        metrics.actualBoundingBoxAscent,
      numeralHeight = line * 2 + inkHeight;
    // Match actual glyph bounds rather than the canvas box or font em square.
    age.style.width = ((numeralHeight * 0.639) / 0.841 + 6).toFixed(2) + "px";
    age.style.marginTop = (inkTop - 8).toFixed(2) + "px";
    word.style.maxHeight = (numeralHeight + 16).toFixed(2) + "px";
    entry.style.setProperty(
      "--entry-legend-top",
      (line * 2 + 8).toFixed(2) + "px",
    );
  }
  if (introTitle) new ResizeObserver(fitIntro).observe(introTitle);
  document.fonts.ready.then(fitIntro);
  addEventListener("resize", fitIntro);
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  document
    .querySelectorAll(
      ".ui-button,.menu-toggle,.discuss,.dialog-close,.close-menu",
    )
    .forEach((b) => {
      if (b.matches(".close-menu")) return;
      b.classList.add("ui-button");
      let l = b.querySelector(".btn-label");
      if (!l) {
        l = document.createElement("span");
        l.className = "btn-label";
        [...b.childNodes]
          .filter((n) => n.nodeType === 3 && n.textContent.trim())
          .forEach((n) => {
            l.append(n);
          });
        b.prepend(l);
      }
      const text = l.textContent.trim();
      b.setAttribute("aria-label", b.getAttribute("aria-label") || text);
      l.setAttribute("aria-hidden", "true");
      l.innerHTML = "";
      const s = document.createElement("span");
      s.className = "word-roll";
      s.textContent = text;
      s.dataset.text = text;
      l.append(s);
    });
  // Four service families stay expanded on desktop and become compact mobile accordions.
  const menu = document.querySelector("#study-menu"),
    extraHome = menu.querySelector(".mega-extra"),
    extraItems = [...extraHome.children],
    mainMenu = menu.querySelector(".mega-main"),
    menuPhone = menu.querySelector(".mega-phone");
  extraItems.forEach((el) => el.classList.add("menu-extra-item"));
  let menuNarrow = null;
  function menuGroups() {
    const narrow = innerWidth <= 700;
    if (menuNarrow === narrow) return;
    menuNarrow = narrow;
    if (narrow) {
      // Place prices below reviews; all headings share the two column starts.
      mainMenu.append(extraItems[0], extraItems[1], extraItems[2]);
      menu.querySelector(".menu-contact-details").append(menuPhone);
    } else {
      extraHome.append(...extraItems);
      menu
        .querySelector(".mega-header")
        .insertBefore(menuPhone, menu.querySelector(".close-menu"));
    }
    document
      .querySelectorAll(".menu-service-group")
      .forEach((d) => (d.open = !narrow));
  }
  menuGroups();
  addEventListener("resize", menuGroups);
  let opener = null;
  const closers = new WeakMap();
  function open(d, from) {
    clearTimeout(closers.get(d));
    closers.delete(d);
    opener = from;
    d.classList.remove("is-closing");
    d.showModal();
    if (d.id === "study-menu")
      d.querySelector(".close-menu").focus({ preventScroll: true });
    from?.setAttribute("aria-expanded", "true");
  }
  function close(d) {
    if (!d.open || d.classList.contains("is-closing")) return;
    d.classList.add("is-closing");
    closers.set(
      d,
      setTimeout(
        () => {
          closers.delete(d);
          d.close();
          d.classList.remove("is-closing");
          opener?.setAttribute("aria-expanded", "false");
          if (d.id === "study-menu" && document.body.dataset.mode === "reading")
            document
              .querySelector(".reading-scroll")
              ?.focus({ preventScroll: true });
          else opener?.focus({ preventScroll: true });
        },
        reduced ? 0 : d.id === "study-menu" ? 560 : 420,
      ),
    );
  }
  document
    .querySelector(".menu-toggle")
    ?.addEventListener("click", (e) =>
      open(document.querySelector("#study-menu"), e.currentTarget),
    );
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href="#request"],a[href="#brief"]');
    if (a) {
      e.preventDefault();
      const menu = document.querySelector("#study-menu");
      if (menu?.open) {
        menu.close();
        menu.classList.remove("is-closing");
      }
      open(document.querySelector(a.hash), a);
    }
  });
  document.querySelectorAll("dialog").forEach((d) => {
    d.addEventListener("cancel", (e) => {
      // File inputs also bubble a cancel event when their native picker closes.
      if (e.target !== d) return;
      e.preventDefault();
      close(d);
    });
    d.addEventListener("request-close", () => close(d));
    d.addEventListener("click", (e) => {
      const r = d.getBoundingClientRect();
      if (
        (e.target === d &&
          (e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom)) ||
        e.target.matches(
          ".mega-grid,.mega-header,.mega-main,.mega-contact,.mega-services,.mega-agency,.mega-services>nav,.menu-social",
        )
      )
        close(d);
    });
    d.querySelector(".close-menu,.dialog-close")?.addEventListener(
      "click",
      () => close(d),
    );
  });
  document.querySelectorAll("form.contact-form").forEach((form) => {
    form
      .querySelectorAll(".float-field input,.float-field textarea")
      .forEach((input) => {
        const sync = () =>
          input.closest("label").classList.toggle("has-value", !!input.value);
        input.addEventListener("input", () => {
          sync();
          input.removeAttribute("aria-invalid");
          input.closest("label").querySelector(".field-error").textContent = "";
        });
        sync();
      });
    const phone = form.querySelector("[name=phone]"),
      country = form.querySelector("[name=country]");
    function mask() {
      const raw = phone.value;
      const caret = phone.selectionStart ?? raw.length;
      let digitsBefore = raw.slice(0, caret).replace(/\D/g, "").length;
      let n = raw.replace(/\D/g, "");
      const code = country?.value || "7";
      if (code === "7" || code === "77") {
        if ((raw.trim().startsWith("+7") || n.length > 10) && /^[78]/.test(n)) {
          n = n.slice(1);
          digitsBefore = Math.max(0, digitsBefore - 1);
        }
        n = n.slice(0, 10);
        phone.value = n
          ? "+7 (" +
            n.slice(0, 3) +
            (n.length >= 3 ? ") " : "") +
            n.slice(3, 6) +
            (n.length > 6 ? "-" : "") +
            n.slice(6, 8) +
            (n.length > 8 ? "-" : "") +
            n.slice(8, 10)
          : "";
      } else if (code === "375") {
        if (
          (raw.trim().startsWith("+375") || n.length > 9) &&
          n.startsWith("375")
        ) {
          n = n.slice(3);
          digitsBefore = Math.max(0, digitsBefore - 3);
        }
        n = n.slice(0, 9);
        phone.value = n
          ? "+375 " +
            n.slice(0, 2) +
            " " +
            n.slice(2, 5) +
            (n.length > 5 ? "-" : "") +
            n.slice(5, 7) +
            (n.length > 7 ? "-" : "") +
            n.slice(7, 9)
          : "";
      }
      if (document.activeElement === phone && code !== "other") {
        const prefixLength = code === "375" ? 3 : 1;
        const target = Math.min(digitsBefore, n.length) + prefixLength;
        let seen = 0,
          position = 0;
        while (position < phone.value.length && seen < target) {
          if (/\d/.test(phone.value[position])) seen++;
          position++;
        }
        phone.setSelectionRange(position, position);
      }
    }
    phone.addEventListener("beforeinput", (e) => {
      const backward = e.inputType === "deleteContentBackward";
      const forward = e.inputType === "deleteContentForward";
      const start = phone.selectionStart,
        end = phone.selectionEnd;
      if ((!backward && !forward) || start !== end || start == null) return;
      let index = backward ? start - 1 : start;
      if (
        index < 0 ||
        index >= phone.value.length ||
        /\d/.test(phone.value[index])
      )
        return;
      while (
        index >= 0 &&
        index < phone.value.length &&
        !/\d/.test(phone.value[index])
      )
        index += backward ? -1 : 1;
      if (index < 0 || index >= phone.value.length) return;
      e.preventDefault();
      phone.value = phone.value.slice(0, index) + phone.value.slice(index + 1);
      phone.setSelectionRange(index, index);
      phone.dispatchEvent(new Event("input", { bubbles: true }));
    });
    phone.addEventListener("input", () => {
      mask();
      phone.closest("label").classList.toggle("has-value", !!phone.value);
    });
    country?.addEventListener("change", () => {
      phone.value = "";
      phone.closest("label").classList.remove("has-value");
      phone.focus();
    });
    form.querySelector("[type=file]")?.addEventListener("change", (e) => {
      const file = e.target.files[0];
      e.target.parentElement.querySelector("span").textContent = file
        ? file.name
        : "＋ Приложить бриф или документ";
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let invalid = [];
      form
        .querySelectorAll(".field-error")
        .forEach((x) => (x.textContent = ""));
      for (const input of form.querySelectorAll("input[name],textarea[name]")) {
        let message = "";
        if (input.name === "name" && input.value.trim().length < 2)
          message = "Укажите имя.";
        if (input.name === "phone") {
          const n = input.value.replace(/\D/g, "");
          const c = country?.value || "7",
            expected = c === "7" || c === "77" ? 11 : c === "375" ? 12 : null;
          if (expected ? n.length !== expected : n.length < 10 || n.length > 15)
            message = "Проверьте номер телефона.";
        }
        if (input.type === "email" && input.value && !input.validity.valid)
          message = "Проверьте адрес почты.";
        if (message) {
          input.setAttribute("aria-invalid", "true");
          input.closest("label").querySelector(".field-error").textContent =
            message;
          invalid.push(input);
        }
      }
      const file = form.querySelector("[type=file]")?.files[0],
        status = form.querySelector(".form-status");
      if (invalid.length) {
        status.textContent = "Проверьте выделенные поля.";
        invalid[0].focus();
        return;
      }
      if (!form.querySelector("[name=consent]").checked) {
        status.textContent = "Нужно согласие на обработку персональных данных.";
        form.querySelector("[name=consent]").focus();
        return;
      }
      if (file && file.size > 20 * 1024 * 1024) {
        status.textContent = "Файл больше 20 МБ. Выберите другой.";
        return;
      }
      status.textContent =
        "Поля заполнены корректно. Отправка в демо не подключена.";
    });
  });
  // Preserve the supplied logo paths and source wordmark-to-symbol choreography.
  const brand = document.querySelector(".animated-brand"),
    scroll = document.querySelector(".reading-scroll");
  if (brand) {
    const paths = [...brand.querySelectorAll(".brand-word path")]
      .map((g) => ({ g, b: g.getBBox() }))
      .sort((a, b) => a.b.x - b.b.x);
    function update() {
      const past =
          scroll.scrollTop > 60 && document.body.dataset.mode !== "map",
        c = past && !brand.matches(":hover,:focus-visible");
      brand.closest("header").classList.toggle("is-scrolled", past);
      paths.forEach((o, i) => {
        o.g.style.transition = reduced
          ? "none"
          : `transform .9s cubic-bezier(.22,.68,.18,1) ${i * 25}ms,opacity .7s ease ${i * 25}ms`;
        o.g.style.transform = c ? `translate(${15 - o.b.x}px,0)` : "none";
        o.g.style.opacity = c ? "0" : "1";
      });
    }
    scroll.addEventListener("scroll", update, { passive: true });
    brand.addEventListener("pointerenter", update);
    brand.addEventListener("pointerleave", update);
  }
})();
