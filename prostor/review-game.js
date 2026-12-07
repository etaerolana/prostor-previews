/* A six-card sorting game. Pointer, tap and keyboard share one placement action. */
(() => {
  const game = document.querySelector(".review-game");
  if (!game) return;
  const board = game.querySelector(".review-board");
  const cells = [...board.querySelectorAll(".review-cell")];
  const cards = [...board.querySelectorAll(".review-card")];
  const status = game.querySelector(".review-game-status");
  const progress = game.querySelector(".review-progress strong");
  const reward = document.querySelector("#review-reward");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let selected = null;
  let drag = null;
  let won = false;
  let rewardTimer = 0;
  let ignoreClickUntil = 0;

  const number = (card) => card.dataset.review;
  function select(card) {
    selected = card;
    cards.forEach((item) => {
      item.classList.toggle("is-selected", item === card);
      item
        .querySelector(".review-handle")
        .setAttribute("aria-pressed", String(item === card));
    });
    game.classList.toggle("has-selection", !!card);
    if (card)
      status.textContent = `Выбран отзыв ${number(card)}. Нажми на ячейку с тем же номером.`;
  }

  function check(announce = true) {
    let count = 0;
    cells.forEach((cell) => {
      const correct =
        number(cell.querySelector(".review-card")) === cell.dataset.cell;
      cell.classList.toggle("is-correct", correct);
      cell
        .querySelector(".review-cell-target")
        .setAttribute(
          "aria-label",
          `Ячейка ${cell.dataset.cell}${correct ? ", отзыв на своём месте" : ", поместить выбранный отзыв"}`,
        );
      if (correct) count++;
    });
    progress.textContent = String(count).padStart(2, "0");
    game.classList.toggle("is-complete", count === cells.length);
    if (announce)
      status.textContent =
        count === cells.length
          ? "Все шесть отзывов на своих местах. Бесплатный аудит – твой!"
          : `${count} из 6 на своих местах. Продолжай – номера помогут.`;
    if (count === cells.length && !won) {
      won = true;
      rewardTimer = setTimeout(
        () => {
          reward.classList.remove("is-closing");
          reward.showModal();
        },
        reduced ? 0 : 550,
      );
    }
  }

  function settle(card, before) {
    if (reduced) return;
    const after = card.getBoundingClientRect();
    const angle =
      getComputedStyle(card).getPropertyValue("--review-angle") || "0deg";
    card.animate(
      [
        {
          transform: `translate(${before.x - after.x}px, ${before.y - after.y}px) rotate(${angle})`,
        },
        { transform: `translate(0, 0) rotate(${angle})` },
      ],
      { duration: 480, easing: "cubic-bezier(.22,.72,.18,1)" },
    );
  }

  function place(card, target) {
    const source = card.closest(".review-cell");
    const other = target.querySelector(".review-card");
    const before = card.getBoundingClientRect();
    const otherBefore = other.getBoundingClientRect();
    card.style.transform = "";
    card.classList.remove("is-dragging");
    if (source !== target) {
      source.append(other);
      target.append(card);
    }
    select(null);
    check();
    settle(card, before);
    if (source !== target) settle(other, otherBefore);
  }

  function shuffle() {
    clearTimeout(rewardTimer);
    won = false;
    select(null);
    let order;
    do {
      order = [...cards];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    } while (order.some((card, i) => number(card) === cells[i].dataset.cell));
    order.forEach((card, i) => {
      card.style.transform = "";
      card.classList.remove("is-dragging");
      cells[i].append(card);
    });
    check(false);
    status.textContent =
      "Карточки перемешаны. У каждого отзыва есть своё место.";
  }

  cells.forEach((cell) => {
    cell.querySelector(".review-cell-target").addEventListener("click", () => {
      if (selected) place(selected, cell);
      else status.textContent = "Сначала выбери карточку отзыва.";
    });
  });
  cards.forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("a") || performance.now() < ignoreClickUntil) return;
      if (
        matchMedia("(pointer:coarse)").matches &&
        !e.target.closest(".review-handle")
      ) {
        card.classList.toggle("is-expanded");
        return;
      }
      select(selected === card ? null : card);
    });
    card.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("a")) return;
      // A handle drags immediately; holding the surface arms dragging without stealing a normal swipe.
      const hold =
        e.pointerType === "touch" && !e.target.closest(".review-handle");
      drag = {
        card,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        moved: false,
        armed: !hold,
        timer: 0,
      };
      if (hold)
        drag.timer = setTimeout(() => {
          if (!drag || drag.card !== card) return;
          drag.armed = true;
          select(card);
          card.setPointerCapture(e.pointerId);
        }, 280);
      else card.setPointerCapture(e.pointerId);
    });
    card.addEventListener("pointermove", (e) => {
      if (!drag || drag.card !== card || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.armed) {
        if (Math.hypot(dx, dy) > 8) {
          clearTimeout(drag.timer);
          drag = null;
        }
        return;
      }
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      card.classList.add("is-dragging");
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(0deg)`;
      cells.forEach((cell) => {
        const r = cell.getBoundingClientRect();
        cell.classList.toggle(
          "is-drop-target",
          e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom,
        );
      });
    });
    const end = (e) => {
      if (!drag || drag.card !== card || drag.id !== e.pointerId) return;
      const moved = drag.moved;
      clearTimeout(drag.timer);
      drag = null;
      if (card.hasPointerCapture(e.pointerId))
        card.releasePointerCapture(e.pointerId);
      const target = cells.find((cell) => {
        const r = cell.getBoundingClientRect();
        return (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        );
      });
      cells.forEach((cell) => cell.classList.remove("is-drop-target"));
      if (moved) {
        ignoreClickUntil = performance.now() + 300;
        place(
          card,
          e.type === "pointercancel"
            ? card.closest(".review-cell")
            : target || card.closest(".review-cell"),
        );
      } else card.classList.remove("is-dragging");
    };
    card.addEventListener(
      "touchmove",
      (e) => {
        if (drag?.card === card && drag.armed) e.preventDefault();
      },
      { passive: false },
    );
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
  });
  game.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      select(null);
      status.textContent = "Выбор карточки отменён.";
    }
  });
  game.querySelector(".review-shuffle").addEventListener("click", shuffle);
  reward
    .querySelector(".review-claim")
    .addEventListener("click", () => reward.close());
  shuffle();
})();
