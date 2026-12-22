// Headings fade up, content rises into view, and words sway away from the pointer.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const items = [
    ...document.querySelectorAll(
      ".pages, .about p, .section .link, .project, .note, footer .link, .entry-date, .entry-body > p, .essay > .link",
    ),
  ];
  // If the page was already on screen before this ran, don't blink it out and back in.
  const painted = performance.getEntriesByName("first-contentful-paint").length > 0;
  const onScreen = (element) => element.getBoundingClientRect().top < innerHeight * 0.96;
  function rise(element, delay = 0) {
    element.style.opacity = "";
    element.animate(
      [
        { opacity: 0, transform: "translateY(18px)", filter: "blur(6px)" },
        { opacity: 1, transform: "none", filter: "blur(0)" },
      ],
      { duration: 750, delay, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" },
    );
  }

  const later = [];
  let order = 0;
  for (const item of items) {
    if (!onScreen(item)) {
      item.style.opacity = 0;
      later.push(item);
    } else if (!painted) {
      rise(item, 260 + 55 * order++);
    }
  }

  for (const heading of document.querySelectorAll("h2")) {
    if (!onScreen(heading)) {
      heading.classList.add("heading-pending");
      later.push(heading);
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      let stagger = 0;
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (target.classList.contains("heading-pending")) {
          target.classList.remove("heading-pending");
        } else {
          rise(target, 55 * stagger++);
        }
      }
    },
    { rootMargin: "0px 0px -6% 0px" },
  );
  for (const element of later) observer.observe(element);

  // Give the runner a short hop without sending him across the page.
  const runner = document.querySelector(".runner");
  runner?.addEventListener("click", () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (runner.getAnimations().some((animation) => animation.playState === "running")) return;
    runner.animate(
      [
        { translate: "0 0", easing: "cubic-bezier(.16, 1, .3, 1)" },
        { translate: "12px -18px", offset: 0.4, easing: "cubic-bezier(.5, 0, .75, .5)" },
        { translate: "0 0" },
      ],
      { duration: 440 },
    );
  });

  if (matchMedia("(hover: hover) and (pointer: fine)").matches) sway();

  function sway() {
    const REACH = 105;
    const words = [];

    // Wrap each word. Punctuation stays attached to a link beside it, and links keep still.
    for (const block of document.querySelectorAll(
      ".about p, .project b, .project small, .note b, .note em, .opening",
    )) {
      const parts = [];
      let open = false;
      for (const node of [...block.childNodes]) {
        const tokens =
          node.nodeType === Node.TEXT_NODE
            ? node.textContent.split(/(\s+)/).filter(Boolean)
            : [node];
        for (const token of tokens) {
          if (typeof token === "string" && !token.trim()) {
            parts.push(" ");
            open = false;
          } else if (open) {
            parts.at(-1).append(token);
          } else {
            const word = document.createElement("span");
            word.className = "word";
            word.append(token);
            parts.push(word);
            open = true;
          }
        }
      }
      block.replaceChildren(...parts);
      for (const part of parts) {
        if (part instanceof Element && !part.querySelector("a")) {
          words.push({ part, x: 0, y: 0, turn: 0, vx: 0, vy: 0, vturn: 0 });
        }
      }
    }

    function measure() {
      for (const word of words) {
        const box = word.part.getBoundingClientRect();
        word.homeX = box.left + box.width / 2 + scrollX - word.x;
        word.homeY = box.top + box.height / 2 + scrollY - word.y;
      }
    }
    measure();
    addEventListener("resize", measure);
    document.fonts.ready.then(measure);

    let mouse;
    let moving = false;
    let last = 0;
    function frame(now) {
      const time = Math.min(2.5, (now - last) / 16.7);
      last = now;
      let busy = false;
      for (const word of words) {
        let goalX = 0;
        let goalY = 0;
        let goalTurn = 0;
        if (mouse) {
          const dx = word.homeX - mouse.clientX - scrollX;
          const dy = word.homeY - mouse.clientY - scrollY;
          const distance = Math.hypot(dx, dy);
          if (distance < REACH) {
            const push = (1 - distance / REACH) ** 2;
            goalX = (dx / (distance + 1)) * push * 15;
            goalY = (dy / (distance + 1)) * push * 15;
            goalTurn = (dx / REACH) * push * 26;
          }
        }
        if (!goalX && !goalY && !word.x && !word.y && !word.turn) continue;
        word.vx = (word.vx + (goalX - word.x) * 0.13 * time) * 0.76 ** time;
        word.vy = (word.vy + (goalY - word.y) * 0.13 * time) * 0.76 ** time;
        word.vturn = (word.vturn + (goalTurn - word.turn) * 0.13 * time) * 0.76 ** time;
        word.x += word.vx * time;
        word.y += word.vy * time;
        word.turn += word.vturn * time;
        const speed = Math.abs(word.vx) + Math.abs(word.vy) + Math.abs(word.vturn);
        const offset = Math.abs(goalX - word.x) + Math.abs(goalY - word.y);
        if (speed > 0.02 || offset > 0.05) {
          busy = true;
        } else if (!goalX && !goalY) {
          word.x = word.y = word.turn = 0;
        }
        word.part.style.transform =
          word.x || word.y || word.turn
            ? `translate(${word.x.toFixed(2)}px, ${word.y.toFixed(2)}px) rotate(${word.turn.toFixed(2)}deg)`
            : "";
      }
      moving = busy;
      if (busy) requestAnimationFrame(frame);
    }
    function wake() {
      if (moving) return;
      moving = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
    addEventListener("pointermove", (event) => {
      mouse = event;
      wake();
    });
    addEventListener("scroll", wake, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => {
      mouse = undefined;
      wake();
    });
  }
})();
