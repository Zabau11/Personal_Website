// Pixel stars behind every page and an aurora behind the mountains at the end.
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
        0x3326a2, 0x382caf, 0x5140bf, 0x6551c6, 0x7964d5, 0x9887e5, 0xb1a1f2, 0xe8e18e, 0xfff8ea,
        0xf4ef91, 0xfff7b5, 0xa79a69, 0x7463a8,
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

    context.putImageData(image, 0, 0);
  }

  function tick(now) {
    const time = Date.now() / 1000 - 1.76e9; // Shared by every page, so the aurora never jumps.
    // Draw at full speed while scrolling and less often for ambient motion.
    if (scrolled || now - drawnAt > 80) {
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
  still.addEventListener("change", () => (still.matches ? draw(0) : requestAnimationFrame(tick)));

  document.body.prepend(canvas);
  draw(still.matches ? 0 : Date.now() / 1000 - 1.76e9);
  if (!still.matches) requestAnimationFrame(tick);
})();
