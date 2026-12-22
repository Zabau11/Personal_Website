// Choreography: headings are written in ink, everything else rises in behind them,
// and words sway away from the pointer. Nothing here runs with reduced motion on.
(async () => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const headings = [...document.querySelectorAll("h1, h2")];
  const items = [
    ...document.querySelectorAll(
      ".pages, .about p, .section .link, .project, .note, footer .link, .entry-date, .entry-body > p, .essay > .link",
    ),
  ];
  // If the page was already on screen before this ran, don't blink it out and back in.
  const painted = performance.getEntriesByName("first-contentful-paint").length > 0;
  const onScreen = (element) => element.getBoundingClientRect().top < innerHeight * 0.96;
  const first = headings[0];

  for (const heading of headings) {
    if (heading !== first || !painted) heading.classList.add("inking");
  }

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

  // Wait for the handwriting font, but never leave a heading blank because of it.
  const wait = new Promise((resolve) => setTimeout(resolve, 1500));
  await Promise.race([document.fonts.load("42px Signature"), wait]);

  const home = document.querySelector("#home");
  if (first && !painted) writeInk(first, { duration: home ? 1250 : 1000, delay: home ? 520 : 120 });

  const ready = performance.now();
  let queue = 0;
  const observer = new IntersectionObserver(
    (entries) => {
      let stagger = 0;
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (target.matches("h1, h2")) {
          // On arrival, section headings wait for the first one to finish.
          const delay = performance.now() - ready < 400 ? 1450 + 350 * queue++ : 0;
          writeInk(target, { duration: 650, delay });
        } else {
          rise(target, 55 * stagger++);
        }
      }
    },
    { rootMargin: "0px 0px -6% 0px" },
  );
  for (const element of [...headings.slice(1), ...later]) observer.observe(element);

  // Click the heading to see it written again.
  first?.addEventListener("click", () => {
    if (!first.classList.contains("inking")) writeInk(first, { duration: 1100 });
  });

  // Click the runner and he laps the page.
  const runner = document.querySelector(".runner");
  runner?.addEventListener("click", () => {
    if (runner.getAnimations().some((animation) => animation.playState === "running")) return;
    const { left, right } = runner.getBoundingClientRect();
    const lap = [
      { transform: "none", easing: "cubic-bezier(.5, 0, .9, .6)" },
      { transform: `translateX(${innerWidth - left}px)`, offset: 0.38 },
      {
        transform: `translateX(${-right}px)`,
        offset: 0.381,
        easing: "cubic-bezier(.2, .6, .35, 1)",
      },
      { transform: "none" },
    ];
    runner.animate(lap, { duration: 2600 });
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
