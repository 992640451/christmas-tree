// MIT reference artwork helpers, used only to bake static textures.
/* Decorative Canvas 2D passes and wrist motion for the lavender theme. */
export const lavenderArt = (function () {
  "use strict";

  const tau = Math.PI * 2;
  const star = Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const radius = i % 2 === 0 ? 1 : 0.45;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  const facets = [
    "#faf8ff",
    "#dad3e8",
    "#f4f4f8",
    "#b7accb",
    "#eae4f3",
    "#c4bbd6",
    "#f9f6ff",
    "#aea4c1",
    "#e8e3ee",
    "#d2c9e1",
  ];

  function polygon(ctx, points, color) {
    ctx.beginPath();
    points.forEach(([x, y], i) =>
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y),
    );
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  const starDust = Array.from({ length: 26 }, (_, i) => ({
    angle: i * 2.39996323,
    radius: 1.04 + ((i * 17) % 25) / 29,
    size: i % 8 === 0 ? 0.047 : 0.019 + (i % 5) * 0.004,
  }));

  function drawStar(ctx, x, y, radius, alpha, time, halo) {
    if (alpha <= 0.01) return;
    const r = radius * 0.72;
    ctx.save();
    ctx.globalAlpha = alpha * 0.55;
    ctx.drawImage(halo, x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(r, r);
    star.forEach((point, i) =>
      polygon(ctx, [[0, 0.03], point, star[(i + 1) % 10]], facets[i]),
    );
    ctx.strokeStyle = "#f4f4f8ba";
    ctx.lineWidth = 0.026;
    ctx.beginPath();
    star.forEach(([a, b], i) =>
      i === 0 ? ctx.moveTo(a, b) : ctx.lineTo(a, b),
    );
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = "#F4F4F8";
    starDust.forEach(({ angle, radius, size }, i) => {
      const pulse =
        0.5 + 0.5 * Math.sin(time * (1.15 + (i % 3) * 0.24) + i * 1.63);
      ctx.globalAlpha = (alpha * (0.14 + 0.49 * pulse * pulse)) / radius;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius * 0.92;
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
    });
    ctx.restore();
  }

  const ribbonSteps = 156;
  let ribbonSamples;

  function drawRibbon(ctx, frame) {
    const {
      cx,
      baseY,
      unit,
      focal,
      rotation,
      turns,
      height,
      breath,
      reveal,
      alpha,
      radiusAt,
    } = frame;
    if (alpha < 0.025) return;
    ribbonSamples ||= Array.from({ length: ribbonSteps + 1 }, (_, i) => {
      const t = 0.977 - (i / ribbonSteps) * 0.963;
      return { t, radius: radiusAt(t) };
    });
    const bands = Array.from({ length: 6 }, () => new Path2D());
    let lastX, lastY;
    for (const { t, radius } of ribbonSamples) {
      const light = Math.min(1, (reveal - (1 - t)) / 0.09);
      if (light <= 0) break;
      const angle = t * turns * tau + rotation;
      const z = Math.sin(angle);
      const r = radius * breath * 1.025;
      const depth = focal / (focal + z * r);
      const x = cx + Math.cos(angle) * r * unit * depth;
      const y = baseY - t * height * 0.985 * unit * depth;
      if (lastX !== undefined) {
        const shade = Math.min(
          5,
          Math.floor((0.18 + (0.82 * (1 - z)) / 2) * light * 6),
        );
        bands[shade].moveTo(lastX, lastY);
        bands[shade].lineTo(x, y);
      }
      lastX = x;
      lastY = y;
    }
    ctx.save();
    ctx.lineCap = "round";
    bands.forEach((path, shade) => {
      const intensity = (alpha * (shade + 1)) / bands.length;
      ctx.strokeStyle = "#D9C2FF";
      ctx.lineWidth = Math.max(1.8, unit * 0.0068);
      ctx.globalAlpha = intensity * 0.1;
      ctx.stroke(path);
      ctx.strokeStyle = "#EADFFF";
      ctx.lineWidth = Math.max(0.45, unit * 0.0014);
      ctx.globalAlpha = intensity * 0.35;
      ctx.stroke(path);
    });
    ctx.restore();
  }

  const giftFaces = [
    [
      [-0.42, -0.59],
      [0.16, -0.47],
      [0.16, 0],
      [-0.42, -0.12],
    ],
    [
      [0.16, -0.47],
      [0.43, -0.66],
      [0.43, -0.19],
      [0.16, 0],
    ],
    [
      [-0.42, -0.59],
      [-0.16, -0.78],
      [0.43, -0.66],
      [0.16, -0.47],
    ],
  ];

  function makeGift(shades, tint, seed) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const ink = canvas.getContext("2d");
    ink.translate(96, 128);
    ink.scale(116, 116);
    const glow = ink.createRadialGradient(0, 0, 0.01, 0, 0, 0.62);
    glow.addColorStop(0, tint + "46");
    glow.addColorStop(1, tint + "00");
    ink.save();
    ink.scale(1, 0.34);
    ink.fillStyle = glow;
    ink.fillRect(-0.65, -0.65, 1.3, 1.3);
    ink.restore();

    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    giftFaces.forEach((face, i) => {
      polygon(ink, face, shades[i]);
      const [a, b, , d] = face;
      for (let j = 0; j < 52; j++) {
        const u = random();
        const v = random();
        const x = a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v;
        const y = a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v;
        ink.globalAlpha = 0.22 + random() * 0.6;
        ink.fillStyle = j % 4 === 0 ? "#F4F4F8" : tint;
        const size = 0.006 + random() * 0.012;
        ink.fillRect(x, y, size, size);
      }
      face.forEach(([x, y], n) => {
        const [endX, endY] = face[(n + 1) % 4];
        for (let j = 0; j < 22; j++) {
          const t = (j + random() * 0.7) / 22;
          ink.globalAlpha = 0.38 + random() * 0.51;
          ink.fillStyle = j % 3 ? tint : "#F4F4F8";
          const size = 0.008 + random() * 0.011;
          ink.fillRect(x + (endX - x) * t, y + (endY - y) * t, size, size);
        }
      });
    });

    ink.strokeStyle = "#F4F4F8";
    ink.lineCap = "round";
    ink.lineJoin = "round";
    ink.beginPath();
    ink.moveTo(-0.14, -0.06);
    ink.lineTo(-0.14, -0.53);
    ink.lineTo(0.12, -0.72);
    ink.moveTo(-0.29, -0.68);
    ink.lineTo(0.29, -0.56);
    ink.lineTo(0.29, -0.09);
    ink.moveTo(0, -0.65);
    ink.bezierCurveTo(-0.48, -0.75, -0.15, -1.04, 0, -0.65);
    ink.bezierCurveTo(0.3, -1.03, 0.53, -0.75, 0, -0.65);
    ink.globalAlpha = 0.22;
    ink.lineWidth = 0.039;
    ink.stroke();
    ink.globalAlpha = 0.89;
    ink.lineWidth = 0.014;
    ink.stroke();

    for (let i = 0; i < 37; i++) {
      const angle = random() * tau;
      const r = random() * 0.58;
      ink.globalAlpha = (0.19 + random() * 0.42) * (1 - r);
      ink.fillStyle = tint;
      ink.fillRect(
        Math.cos(angle) * r,
        Math.sin(angle) * r * 0.23 + 0.035,
        0.013,
        0.01,
      );
    }
    return canvas;
  }

  let giftSprites;
  function drawGifts(ctx, x, y, unit, alpha, time) {
    if (alpha <= 0.01) return;
    giftSprites ||= [
      makeGift(["#D9C2FF22", "#D8B4FE17", "#EADFFF2C"], "#D9C2FF", 912),
      makeGift(["#F4F4F820", "#D9C2FF19", "#F5F0FF2C"], "#EADFFF", 407),
    ];
    const draw = (sprite, dx, dy, size) => {
      const width = unit * size;
      const px = x + unit * dx;
      const py = y + unit * dy;
      ctx.drawImage(
        sprite,
        px - width * 0.5,
        py - (width * 2) / 3,
        width,
        width,
      );
    };
    ctx.save();
    ctx.globalAlpha = alpha * (0.85 + 0.08 * Math.sin(time * 1.45));
    draw(giftSprites[0], -0.3, 0.067, 0.147);
    ctx.globalAlpha = alpha * (0.86 + 0.07 * Math.sin(time * 1.17 + 1.7));
    draw(giftSprites[1], 0.185, 0.113, 0.123);
    ctx.restore();
  }

  function butterfly(ctx, x, y, size, time, id) {
    const flap = 0.22 + 0.78 * Math.abs(Math.cos(time * 3.2 + id));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.9 + id) * 0.28);
    ctx.scale(size, size);
    ctx.strokeStyle = "#F4F4F8AB";
    ctx.lineWidth = 0.038;
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign * flap, 1);
      const wing = ctx.createLinearGradient(0, 0.22, 0.96, -0.54);
      wing.addColorStop(0, "#D8B4FE65");
      wing.addColorStop(0.54, "#D9C2FF47");
      wing.addColorStop(1, "#F5F0FFA3");
      ctx.fillStyle = wing;
      ctx.beginPath();
      ctx.moveTo(0.03, 0.12);
      ctx.bezierCurveTo(0.35, -0.27, 0.63, -0.84, 0.98, -0.72);
      ctx.bezierCurveTo(1.12, -0.39, 0.78, -0.04, 0.46, 0.04);
      ctx.bezierCurveTo(0.92, 0.25, 0.58, 0.67, 0.22, 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#EADFFF59";
      ctx.lineWidth = 0.026;
      ctx.beginPath();
      ctx.moveTo(0.08, 0.13);
      ctx.quadraticCurveTo(0.48, -0.05, 0.87, -0.59);
      ctx.moveTo(0.08, 0.13);
      ctx.quadraticCurveTo(0.33, 0.19, 0.63, 0.3);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#f4f4f8";
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.064, 0.32, 0, 0, tau);
    ctx.fill();
    ctx.restore();
  }

  function drawAir(ctx, frame, time) {
    const { x, y, unit, left, top, width, height, portrait } = frame;
    for (let i = 0; i < 3; i++) {
      const phase = time * (0.41 + i * 0.034) + (i * tau) / 3;
      const sign = i === 1 ? -1 : 1;
      const offset = unit * (0.34 + 0.053 * Math.sin(phase));
      const bx = Math.max(
        left + 12,
        Math.min(left + width - 12, x + sign * offset),
      );
      const by = y - unit * (0.33 + 0.16 * i + 0.07 * Math.cos(phase * 1.32));
      butterfly(
        ctx,
        bx,
        by,
        Math.max(4, unit * (0.0255 + (i % 2) * 0.004)),
        time,
        i,
      );
    }

    // A single streak on a low-duty cycle, away from the greeting.
    const cycle = (time + 2.5) % 19;
    const p = (cycle - 14) / 1.1;
    if (p < 0 || p >= 1) return;
    const mx = left + width * ((portrait ? 0.86 : 0.43) + p * 0.12);
    const my = top + height * ((portrait ? 0.24 : 0.18) + p * 0.12);
    const tx = mx - width * 0.057;
    const ty = my - height * 0.048;
    const tail = ctx.createLinearGradient(tx, ty, mx, my);
    tail.addColorStop(0, "#d9c2ff00");
    tail.addColorStop(1, "#f4f4f8");
    ctx.save();
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.72;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.restore();
  }

  function detectWave(state, x, now, palmWidth) {
    if (!state || now - state.lastAt > 220 || now < state.lastAt) {
      return { x, lastAt: now, direction: 0, strokes: [], triggered: false };
    }
    const strokes = state.strokes.filter((at) => now - at <= 950);
    const delta = x - state.x;
    const direction =
      Math.abs(delta) >= Math.max(0.045, palmWidth * 0.69)
        ? Math.sign(delta)
        : 0;
    if (!direction) return { ...state, lastAt: now, strokes, triggered: false };
    if (direction !== state.direction) strokes.push(now);
    return {
      x,
      lastAt: now,
      direction,
      strokes,
      triggered: strokes.length >= 3,
    };
  }

  return {
    drawStar,
    drawRibbon,
    drawGifts,
    drawAir,
    detectWave,
    makeGift,
    butterfly,
  };
})();
