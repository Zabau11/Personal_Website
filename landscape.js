// Draws the pixel lake at the end of every page.
// The mountains are generated once from a fixed seed. The ranges rise one by one as the lake scrolls
// into view, the pointer ripples the water, and the sky stays clear so sky.js shows through.
(() => {
  const lake = document.querySelector(".lake");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;

  const { abs, cos, exp, floor, hypot, max, min, round, sin } = Math;
  const TAU = Math.PI * 2;
  const LOOP = 10000;
  const FRAME = 100;

  // Palette indexes. Ridges use 4 to 7, reflections 1 to 3 plus 11 and 12.
  const palette = new Uint32Array(
    new Uint8Array(
      [
        0x3326a2, 0x382caf, 0x5140bf, 0x6551c6, 0x7964d5, 0x9887e5, 0xb1a1f2, 0xe8e18e, 0xfff8ea,
        0xf4ef91, 0xfff7b5, 0xa79a69, 0x7463a8,
      ].flatMap((color) => [color >> 16, (color >> 8) & 255, color & 255, 255]),
    ).buffer,
  );
  const SHORE = 14; // Drawn in the background color, but still covers what is behind it.

  const bayer = [
    0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60,
    28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47,
    7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
  ].map((value) => (value + 0.5) / 64);
  const dither = (x, y) => bayer[(x & 7) + (y & 7) * 8];

  function build(small) {
    const width = small ? 195 : 720;
    const height = small ? 136 : 170;
    const horizon = small ? 94 : 111;
    // The seed belongs to a grid three screens wide. Only the first screen is shown.
    const total = width * 3;
    const ranges = [0, 1, 2, 3].map(() => new Uint8Array(total * height)); // Color + 1, or 0.
    const mountains = new Uint8Array(total * height);
    const solid = new Uint8Array(total * height);
    const shore = new Uint8Array(total * height);
    const valleys = [0.558, 1.36, 2.52].map((position) => round(position * width));

    let seed = 112;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rise = (x) => min(1, ...valleys.map((valley) => (abs(valley - x) / width) * 2.35));

    function put(layer, x, y, color) {
      if (x >= 0 && x < total && y >= 0 && y < height) layer[y * total + x] = color;
    }

    function pine(layer, x, y, size, color) {
      for (let row = 0; row < size; row++) {
        const part = row / size;
        const reach = max(
          0,
          round((0.24 * part + 0.013) * size * (0.6 + 0.38 * sin(1.7 * row) + 0.3 * random())),
        );
        put(layer, x, y - size + row, color);
        if (part > 0.87 || row < 2) continue;
        for (let offset = 1; offset <= reach; offset++) {
          const branch = y - size + row + floor(offset * 0.44);
          if (random() > 0.18) put(layer, x + offset, branch, color);
          if (random() > 0.15) put(layer, x - offset, branch, color);
        }
      }
    }

    // Four ranges, back to front.
    for (let range = 0; range < 4; range++) {
      const shift = range * 3.23;
      const ridge = [];
      let noise = 0;
      for (let x = 0; x < total; x++) {
        const t = x / width;
        const slope = range === 0 ? 0.5 + 0.5 * rise(x) : rise(x);
        noise = noise * 0.91 + (random() - 0.5) * 2.1;
        let peak =
          slope * (small ? 61 : 70) -
          range * (small ? 10 : 13) -
          7 +
          (small ? 0.68 : 1) *
            (sin(t * 16 + shift) * 12 +
              cos(t * 27 + shift) * 7 +
              sin(t * 7 - shift) * 12 +
              sin(t * 63 + shift) * 3 +
              sin(t * 109) * 1.6) +
          noise;
        if (t > 1 && t < 2) peak += 25 * (1 - cos((t - 1) * TAU)) * 0.48;
        const top = round(horizon - peak);
        ridge.push(top);
        for (let y = top; y < horizon; y++) {
          const depth = (y - top) / height;
          const light =
            [0.82, 0.74, 0.45, 0.16][range] * exp(-depth * [3, 6, 9, 8][range]) +
            0.09 * sin(t * 16 + shift + depth * 8);
          put(
            ranges[range],
            x,
            y,
            1 + (light > dither(x, y) ? [4, 7, 6, 5][range] : [2, 2, 1, 0][range]),
          );
        }
      }
      if (range < 2) continue;
      for (let x = 1; x < total - 1; x++) {
        const size = round((range === 2 ? 5 : 12) * random());
        if (ridge[x] < horizon - 2) pine(ranges[range], x, ridge[x] + 2, size, range === 2 ? 2 : 1);
      }
    }
    // Stack the ranges, each one sunk below the horizon until its turn. `risen` goes from 0 to 1.
    let stacked = -1;
    function raise(risen) {
      if (risen === stacked) return;
      stacked = risen;
      mountains.fill(0);
      solid.fill(0);
      ranges.forEach((range, i) => {
        const part = min(1, max(0, (risen - i * 0.14) / 0.58));
        const sunk = round((1 - part) ** 3 * horizon);
        for (let y = sunk; y < horizon; y++) {
          const row = y * total;
          const from = (y - sunk) * total;
          for (let x = 0; x < width + 24; x++) {
            const color = range[from + x];
            if (!color) continue;
            mountains[row + x] = color - 1;
            solid[row + x] = 1;
          }
        }
      });
    }
    raise(1);

    const stars = [];
    for (let i = 0; i < (small ? 44 : 150); i++) {
      const x = floor(random() * total);
      const y = round(21 + random() * (horizon - 35));
      const twinkle = random();
      if (x < width) stars.push([x, y, twinkle]);
    }

    // The near shore and its trees.
    for (let x = 0; x < total; x++) {
      const t = x / width;
      const slope = rise(x);
      const size = round(
        height * (slope ** 3 * 0.51 - 0.1 + 0.06 * sin(t * 23 + 1.5) + 0.04 * sin(44 * t)) +
          random() * 2,
      );
      if (size < 1) continue;
      const top = height - size;
      for (let y = top; y < height; y++) {
        put(shore, x, y, dither(x, y) < 0.36 * exp(-(y - top) / 4) ? 5 : SHORE);
      }
      if (random() > 0.55) {
        pine(shore, x, top + 3, round(3 + random() * (small ? 16 : 27) * slope), SHORE);
      }
    }
    for (const t of [0.032, 0.087, 0.905, 1.055, 1.849, 2.078, 2.935]) {
      pine(shore, round(t * width), height - 27, small ? 56 : 81, SHORE);
    }

    // Birds, just above the ridge.
    const flockX = valleys[0] - round(0.155 * width);
    const flockY = (() => {
      let top = horizon;
      for (let column = flockX - 16; column < flockX + 40; column++) {
        for (let y = 0; y < top; y++) if (solid[y * total + column]) top = y;
      }
      return max(13, top - 9);
    })();

    const image = context.createImageData(width, height);
    const pixels = new Uint32Array(image.data.buffer);

    // Draw the loop at `time`, from 0 to 1, with the mountains `risen` from 0 to 1.
    function draw(time, risen, ripples) {
      raise(risen);
      const phase = time * TAU;
      const plot = (x, y, color) => {
        if (x >= 0 && x < width) pixels[y * width + x] = palette[color];
      };

      for (let y = 0; y < horizon; y++) {
        for (let x = 0; x < width; x++) {
          const i = y * total + x;
          pixels[y * width + x] = solid[i] ? palette[mountains[i]] : 0;
        }
      }
      for (const [x, y, twinkle] of stars) {
        if (solid[y * total + x]) continue;
        const color = round(2.4 + 1.6 * cos(phase * 2 + twinkle * 9));
        plot(x, y, color);
        if (twinkle <= 0.94) continue;
        plot(x, y, 7);
        for (const step of [-1, 1]) {
          plot(x + step, y, color);
          plot(x, y + step, color);
        }
      }
      for (let bird = 0; bird < 3; bird++) {
        const x = flockX + bird * 10 + round(12 * sin(phase + bird * 0.1));
        const y = flockY - [0, 8, 5][bird] + round(2 * cos(phase * 2 + bird));
        for (let wing = -2; wing <= 2; wing++) {
          if (solid[y * total + x + wing]) continue;
          plot(x + wing, y + round(abs(wing) * 0.78 * sin(phase * 5 + bird * 2)), 6);
        }
      }

      // Water: ripples, with the ridges mirrored and broken up by the waves.
      for (let y = horizon; y < height; y++) {
        const depth = (y - horizon) / (height - horizon);
        const wave = phase * 2 + depth * 18;
        const sway = sin(wave);
        const drift = round(
          (sin(phase * 2 + y * 23) + sin(wave * 2 + y * 9) + cos(phase + y * 81)) *
            (1 + depth * 3.8),
        );
        const swell = sin(wave + 3 * y);
        const glint = 0.054 + depth * 0.024 + 0.092 * sin(y * 2.8 + 1.2 * sway);
        const mirror = (horizon - 1 - round((y - horizon) * 1.25)) * total;
        for (let x = 0; x < width; x++) {
          const grain = sin((x + drift) * 0.37 + y * 72) + cos(x * 0.23 - y * 58 + sway) + swell;
          let color = dither(x, y) < glint + grain * 0.07 ? 4 : 0;
          if (y - horizon < 2) {
            if (grain > -0.8) color = 5;
          } else if (mirror > 0) {
            const reflected = mountains[mirror + min(total - 1, max(0, x + drift))];
            if (reflected && 0.8 - 0.55 * depth + grain * 0.12 > dither(x + 3, y + 5)) {
              if (reflected === 7) color = depth < 0.45 ? 11 : 12;
              else color = reflected >= 5 ? 3 : reflected === 4 ? 2 : 1;
            }
          }
          pixels[y * width + x] = palette[color];
        }
      }
      for (const { x, y, age, size } of ripples) {
        for (const lag of [0, 0.22, 0.4]) {
          const spread = (age - lag) * size;
          if (spread <= 0) continue;
          const light = (1 - age) * (1 - lag);
          for (let angle = 0; angle < TAU; angle += 0.7 / (spread + 1)) {
            const px = round(x + cos(angle) * spread);
            const py = round(y + sin(angle) * spread * 0.32);
            if (py <= horizon || py >= height || light < dither(px, py)) continue;
            plot(px, py, light > 0.6 ? 8 : light > 0.3 ? 7 : 6);
          }
        }
      }

      const shoreSunk = round((1 - min(1, risen * 1.15)) ** 2 * 70);
      for (let y = shoreSunk; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const color = shore[(y - shoreSunk) * total + x];
          if (color) pixels[y * width + x] = palette[color === SHORE ? 0 : color];
        }
      }
      context.putImageData(image, 0, 0);
    }

    return { width, height, horizon, draw };
  }

  const phone = matchMedia("(max-width: 640px)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const built = {};
  let art;
  let visible = true;
  let request;
  let drawn = "";
  let risen = 0;
  let last = 0;
  let ripples = [];

  function resize() {
    art = built[phone.matches] ??= build(phone.matches);
    canvas.width = art.width;
    canvas.height = art.height;
    drawn = "";
    schedule();
  }

  function tick(now) {
    request = undefined;
    const elapsed = min(50, now - last);
    last = now;

    if (still.matches) {
      risen = 1;
    } else {
      const { top, height } = lake.getBoundingClientRect();
      const goal = min(1, max(0, (innerHeight - top) / (height * 0.8)));
      risen += (goal - risen) * (1 - exp(-elapsed / 260));
      if (abs(goal - risen) < 0.002) risen = goal;
      for (const ripple of ripples) ripple.age += elapsed / ripple.life;
      ripples = ripples.filter((ripple) => ripple.age < 1);
    }

    const step = still.matches ? 0 : floor(now / FRAME) % (LOOP / FRAME);
    const next = `${step} ${risen} ${ripples.length ? now : ""}`;
    if (next !== drawn) {
      art.draw(step / (LOOP / FRAME), risen, ripples);
      drawn = next;
    }
    if (visible && !still.matches) schedule();
  }

  function schedule() {
    request ??= requestAnimationFrame(tick);
  }

  // Trail small ripples behind the pointer, and drop a big one on a click or tap.
  let trail;
  function ripple(event, size, life) {
    if (still.matches) return;
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * art.width;
    const y = ((event.clientY - box.top) / box.height) * art.height;
    if (y < art.horizon + 2) return;
    if (size < 20 && trail && hypot(x - trail.x, y - trail.y) < 9) return;
    trail = { x, y };
    ripples.push({ x, y, size, life, age: 0 });
    if (ripples.length > 14) ripples.shift();
  }
  lake.addEventListener("pointermove", (event) => ripple(event, 15, 1100));
  lake.addEventListener("pointerdown", (event) => ripple(event, 64, 2200));

  resize();
  phone.addEventListener("change", resize);
  still.addEventListener("change", () => {
    drawn = "";
    schedule();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
  }).observe(lake);
  lake.append(canvas);
  lake.classList.add("live");
})();
