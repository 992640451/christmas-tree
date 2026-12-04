// One-time texture baking from the MIT reference. No per-frame Canvas rendering.
export function bakeReferenceTextures(activeTheme) {
  const lavender = activeTheme.name === "lavender";
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hexToRgb(hex) {
    var h = hex.replace("#", "");
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  function rgba(rgb, a) {
    return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a + ")";
  }
  function makeSoftSprite(hex, coreRatio) {
    var rgb = hexToRgb(hex);
    var size = 48,
      half = size / 2;
    var c = document.createElement("canvas");
    c.width = c.height = size;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, rgba(rgb, 1));
    grad.addColorStop(coreRatio * 0.55, rgba(rgb, 0.94));
    grad.addColorStop(coreRatio, rgba(rgb, 0.48));
    grad.addColorStop(0.68, rgba(rgb, 0.08));
    grad.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }
  function makeStarGlowSprite() {
    var size = 128,
      half = size / 2;
    var c = document.createElement("canvas");
    c.width = c.height = size;
    var g = c.getContext("2d");
    var rgb = hexToRgb(activeTheme.glow);
    var grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, rgba(rgb, 0.95));
    grad.addColorStop(0.12, rgba(rgb, 0.55));
    grad.addColorStop(0.35, rgba(rgb, 0.16));
    grad.addColorStop(0.7, rgba(rgb, 0.035));
    grad.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }
  function makeDiamondSprite(hex, coreScale) {
    var rgb = hexToRgb(hex);
    var size = 36,
      half = size / 2;
    var c = document.createElement("canvas");
    c.width = c.height = size;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(half, half, 0, half, half, half);
    var cStop = clamp(coreScale || 0.3, 0.2, 0.42);
    grad.addColorStop(0, "rgba(255, 252, 254, 1)");
    grad.addColorStop(cStop * 0.58, rgba(rgb, 0.98));
    grad.addColorStop(cStop, rgba(rgb, 0.6));
    grad.addColorStop(0.56, rgba(rgb, 0.12));
    grad.addColorStop(0.84, rgba(rgb, 0.015));
    grad.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }
  function makeGalaxyGlintSprite() {
    var size = 48,
      half = size / 2;
    var c = document.createElement("canvas");
    c.width = c.height = size;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(half, half, 0, half, half, half * 0.7);
    grad.addColorStop(0, "rgba(255, 253, 254, 1)");
    grad.addColorStop(
      0.18,
      lavender ? "rgba(245, 240, 255, 0.95)" : "rgba(255, 236, 245, 0.95)",
    );
    grad.addColorStop(
      0.42,
      lavender ? "rgba(217, 194, 255, 0.28)" : "rgba(255, 182, 213, 0.28)",
    );
    grad.addColorStop(
      1,
      lavender ? "rgba(217, 194, 255, 0)" : "rgba(255, 158, 199, 0)",
    );
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);

    g.save();
    g.translate(half, half);
    g.strokeStyle = "rgba(255, 246, 251, 0.68)";
    g.lineWidth = 1.25;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-12, 0);
    g.lineTo(12, 0);
    g.moveTo(0, -12);
    g.lineTo(0, 12);
    g.stroke();
    g.restore();
    return c;
  }
  function makeGalaxyClusterSprite(
    sprites,
    angleRad,
    grainCount,
    rxSpan,
    rySpan,
  ) {
    var size = 88,
      half = size / 2;
    var c = document.createElement("canvas");
    c.width = c.height = size;
    var g = c.getContext("2d");
    g.save();
    g.translate(half, half);
    g.rotate(angleRad);
    g.globalCompositeOperation = "lighter";
    for (var i = 0; i < grainCount; i++) {
      var isOuterStray =
        i >= grainCount - Math.max(3, Math.floor(grainCount * 0.24));
      var u =
        (Math.random() - Math.random()) * rxSpan * (isOuterStray ? 1.15 : 1.0);
      var py =
        (Math.random() - Math.random()) * rySpan * (isOuterStray ? 1.75 : 0.85);
      var r = isOuterStray ? rand(1.3, 2.6) : rand(1.9, 4.4);
      var roll = Math.random();
      var ci = isOuterStray
        ? roll < 0.45
          ? 1
          : roll < 0.85
            ? 2
            : 3
        : roll < 0.24
          ? 0
          : roll < 0.64
            ? 1
            : roll < 0.92
              ? 2
              : 3;
      g.globalAlpha = isOuterStray ? rand(0.38, 0.72) : rand(0.62, 0.98);
      g.drawImage(sprites[ci], u - r, py - r, r * 2, r * 2);
    }
    g.restore();
    return c;
  }
  const soft = activeTheme.particles.map((c, i) =>
    makeSoftSprite(c, i <= 2 ? 0.4 : 0.36),
  );
  const diamond = activeTheme.particles.map((c, i) =>
    makeDiamondSprite(c, i === 0 ? 0.34 : i <= 2 ? 0.3 : 0.26),
  );
  return {
    soft,
    diamond,
    glint: makeGalaxyGlintSprite(),
    glow: makeStarGlowSprite(),
    clusters: Array.from({ length: 12 }, (_, i) =>
      makeGalaxyClusterSprite(diamond, (i / 12) * Math.PI, 20, 29, 10.5),
    ),
    dust: Array.from({ length: 6 }, (_, i) =>
      makeGalaxyClusterSprite(diamond, (i / 6) * Math.PI, 12, 27, 17.5),
    ),
  };
}
