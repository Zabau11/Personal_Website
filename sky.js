// The night behind every page: pixel stars, shooting stars and an aurora.
// One aurora hangs above the heading and a brighter one stands behind the mountains at the end.
(() => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  canvas.className = "sky";
  canvas.setAttribute("aria-hidden", "true");

  const { abs, ceil, exp, floor, hypot, max, min, round, sin } = Math;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const lake = document.querySelector(".lake");

  // Same colors as the lake, from night to snow.
  const palette = new Uint32Array(
    new Uint8Array(
      [
        0x15263a, 0x1d3249, 0x2b4560, 0x3a5673, 0x54738f, 0x7391aa, 0x9db4c5, 0xf3b3b0, 0xf3eeea,
        0xf59ca4, 0xf9c9be, 0xc98394, 0x6b5f7d,
      ].flatMap((color) => [color >> 16, (color >> 8) & 255, color & 255, 255]),
    ).buffer,
  );
  const bayer = Array.from({ length: 64 }, (_, i) => {
    const x = i & 7;
    const y = i >> 3;
    let value = 0;
    for (let bit = 0; bit < 3; bit++) {
      const a = (x >> bit) & 1;
      const b = (y >> bit) & 1;
      value = value * 4 + ((a ^ b) * 2 + b);
    }
    return (value + 0.5) / 64;
  });

  // The seed is fixed, so the stars hold their places from page to page.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 170 }, () => ({
    x: random(),
    y: random(),
    depth: 0.03 + random() * 0.14,
    phase: random() * 6.28,
    speed: 0.5 + random() * 1.6,
    bright: random(),
  }));

  let width, height, cell, image, pixels;
  let pointer = { x: -999, y: -999 };
  let comets = [];
  let nextComet = 2.4;
  let last = 0;
  let drawnAt = -1000;
  let scrolled = true;

  function resize() {
    const view = document.documentElement.clientWidth;
    width = view <= 640 ? 195 : 720;
    cell = view / width;
    height = ceil(innerHeight / cell);
    canvas.width = width;
    canvas.height = height;
    canvas.style.height = `${height * cell}px`;
    image = context.createImageData(width, height);
    pixels = new Uint32Array(image.data.buffer);
    scrolled = true;
  }

  function plot(x, y, color) {
    if (x >= 0 && x < width && y >= 0 && y < height) pixels[y * width + x] = palette[color];
  }

  function aurora(floorY, tall, strength, time, offset) {
    if (floorY < -tall * 0.4 || floorY - tall * 1.6 > height) return;
    const zoom = width === 720 ? 1 : 2.2;
    for (let x = 0; x < width; x++) {
      const u = x * zoom;
      const fold =
        sin(u * 0.0095 + time * 0.13 + offset) * 0.7 +
        sin(u * 0.031 - time * 0.11 + offset * 2) * 0.3 +
        sin(u * 0.0043 + time * 0.06) * 0.5;
      // Fine rays inside broad curtains, with dark sky between the curtains.
      const bend = u + 14 * sin(u * 0.021 + time * 0.2);
      const ray =
        0.5 + 0.25 * sin(bend * 0.29 + time * 0.5) + 0.25 * sin(bend * 0.083 - time * 0.3);
      const curtain = sin(u * 0.0115 - time * 0.1 + offset) + 0.45 * sin(u * 0.029 + time * 0.07);
      const open = min(1, max(0, curtain * 0.6 + 0.5));
      if (!open) continue;
      const light = strength * open * (0.5 + 0.6 * ray * ray);
      const reach = tall * (0.5 + 0.5 * ray) * (0.55 + 0.45 * open);
      const foot = round(floorY + fold * tall * 0.3);
      const end = min(foot, height - 1);
      for (let y = max(0, foot - ceil(reach * 1.4)); y <= end; y++) {
        const up = (foot - y) / reach;
        const glow = light * exp(-up * 1.7) * min(1, (foot - y + 1) / 9) - 0.045;
        if (glow <= bayer[(x & 7) + (y & 7) * 8]) continue;
        const color = up < 0.14 ? 11 : up < 0.42 ? 12 : up < 0.8 ? 3 : 2;
        pixels[y * width + x] = palette[color];
      }
    }
  }

  function draw(time) {
    pixels.fill(0);
    const scroll = scrollY / cell;
    const phone = width === 195;

    aurora((phone ? 24 : 40) - scroll * 0.8, phone ? 40 : 66, 0.72, time, 0);
    if (lake) {
      const box = lake.getBoundingClientRect();
      const tall = phone ? 66 : 104;
      aurora((box.top + box.height * 0.56) / cell, tall, 1, time, 2.1);
    }

    // Stars slide a little slower than the page. None sit behind the text, where they read as
    // punctuation. Text fills a phone, so there they are only faint.
    const span = height * 1.15;
    const column = phone ? 0 : (min(264, (width * cell) / 2 - 24) + 14) / cell;
    for (const star of phone ? stars.slice(0, 60) : stars) {
      const x = floor(star.x * width);
      const y = floor((((star.y * span - scroll * star.depth) % span) + span) % span);
      const twinkle = 0.5 + 0.5 * sin(time * star.speed + star.phase);
      if (abs(x - width / 2) < column) continue;
      if (phone) {
        plot(x, y, twinkle > 0.6 ? 3 : 2);
        continue;
      }
      const near = max(0, 1 - hypot(x - pointer.x, y - pointer.y) / 70);
      const shine = star.bright * 0.6 + twinkle * 0.4 + near * 0.7;
      plot(x, y, shine > 1 ? 8 : shine > 0.82 ? 7 : shine > 0.6 ? 5 : shine > 0.35 ? 4 : 2);
      if (shine > 0.9) {
        const arm = shine > 1.15 ? 2 : 1;
        for (let i = 1; i <= arm; i++) {
          const color = i === 1 ? 5 : 3;
          plot(x + i, y, color);
          plot(x - i, y, color);
          plot(x, y + i, color);
          plot(x, y - i, color);
        }
      }
    }

    for (const comet of comets) {
      const fade = min(1, (comet.life - comet.age) * 4);
      for (let i = 0; i < comet.tail; i++) {
        const part = i / comet.tail;
        const x = round(comet.x - comet.vx * part * 0.11);
        const y = round(comet.y - comet.vy * part * 0.11);
        if ((1 - part) * fade < bayer[(x & 7) + (y & 7) * 8] * 0.9) continue;
        const color = part < 0.06 ? 8 : part < 0.25 ? 10 : part < 0.5 ? 9 : part < 0.75 ? 11 : 12;
        plot(x, y, color);
        if (part < 0.16) plot(x, y + 1, color);
      }
    }
    context.putImageData(image, 0, 0);
  }

  function launch(x, y, direction) {
    const speed = (width === 720 ? 300 : 150) * (0.85 + Math.random() * 0.4);
    comets.push({
      x,
      y,
      vx: speed * direction,
      vy: speed * (0.32 + Math.random() * 0.22),
      tail: width === 720 ? 46 : 26,
      life: 0.95 + Math.random() * 0.4,
      age: 0,
    });
  }

  function tick(now) {
    const time = Date.now() / 1000 - 1.76e9; // Shared by every page, so the aurora never jumps.
    const elapsed = min(0.05, (now - last) / 1000);
    last = now;
    nextComet -= elapsed;
    if (nextComet < 0) {
      const direction = Math.random() < 0.5 ? 1 : -1;
      const edge = Math.random() * 0.45;
      launch(width * (direction > 0 ? edge : 1 - edge), Math.random() * height * 0.3, direction);
      nextComet = 4 + Math.random() * 6;
    }
    for (const comet of comets) {
      comet.age += elapsed;
      comet.x += comet.vx * elapsed;
      comet.y += comet.vy * elapsed;
    }
    comets = comets.filter((comet) => comet.age < comet.life);
    // The night moves slowly, so it only needs full speed for comets and scrolling.
    if (comets.length || scrolled || now - drawnAt > 80) {
      draw(time);
      drawnAt = now;
      scrolled = false;
    }
    if (!still.matches) requestAnimationFrame(tick);
  }

  resize();
  addEventListener("resize", () => {
    resize();
    if (still.matches) draw(0);
  });
  addEventListener(
    "scroll",
    () => {
      scrolled = true;
      if (still.matches) draw(0);
    },
    { passive: true },
  );
  addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse")
      pointer = { x: event.clientX / cell, y: event.clientY / cell };
  });
  // Click any empty bit of night to send a shooting star from there.
  addEventListener("click", (event) => {
    if (still.matches || event.target.closest("a, .runner, .lake, h1")) return;
    if (!getSelection().isCollapsed) return;
    const x = event.clientX / cell;
    launch(x, event.clientY / cell, x < width / 2 ? 1 : -1);
  });
  still.addEventListener("change", () => (still.matches ? draw(0) : requestAnimationFrame(tick)));

  document.body.prepend(canvas);
  draw(still.matches ? 0 : Date.now() / 1000 - 1.76e9);
  if (!still.matches) requestAnimationFrame(tick);
})();
