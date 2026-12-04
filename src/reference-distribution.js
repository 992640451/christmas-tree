// Distribution formulas adapted from Yabuyu, MIT. See THIRD_PARTY.md.
// Keep reference sampling separate from the Three.js rendering lifecycle.
export function createReferenceDistribution(CFG, isMobile = false) {
  const lavender = CFG.theme.name === "lavender";
  const TAU = Math.PI * 2;
  const quality = isMobile ? CFG.performance.mobileScale : 1;
  const groundDustQuality = 1;
  const groundGoldSprites = new Array(3);
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let particles = [],
    heartTopParticles = [],
    rippleParticles = [],
    groundBandDust = [],
    groundBaseBridge = [],
    groundGoldParticles = [];
  const buildPhotoHeartParticles = () => {};
  const GALAXY_BAND_STOPS = [
    { r: 0.13, w: 0.017, bright: 1.32 },
    { r: 0.188, w: 0.02, bright: 1.28 },
    { r: 0.256, w: 0.024, bright: 1.24 },
    { r: 0.336, w: 0.028, bright: 1.2 },
    { r: 0.425, w: 0.032, bright: 1.15 },
    { r: 0.52, w: 0.036, bright: 1.1 },
    { r: 0.618, w: 0.039, bright: 1.05 },
    { r: 0.715, w: 0.042, bright: 0.99 },
    { r: 0.812, w: 0.045, bright: 0.91 },
    { r: 0.908, w: 0.048, bright: 0.81 },
    { r: 0.995, w: 0.052, bright: 0.68 },
  ];
  function pickColorIndex() {
    var r = Math.random();
    if (r < 0.1) return 0;
    if (r < 0.32) return 1;
    if (r < 0.72) return 2;
    if (r < 0.93) return 3;
    return 4;
  }

  function sampleT() {
    var k = CFG.tree.conePower + 1;
    var u = Math.random();
    return Math.min(0.985, 1 - Math.pow(1 - u, 1 / k));
  }

  function sampleTVolume() {
    var k = CFG.tree.conePower * 2 + 1;
    var u = Math.random();
    return Math.min(0.96, 1 - Math.pow(1 - u, 1 / k));
  }

  function getTreeRadiusAt(t) {
    var cone = Math.pow(Math.max(0, 1 - t), CFG.tree.conePower);
    var flare = 1 + 0.16 * Math.exp(-t * 4.2) + 0.022 * Math.cos(t * TAU * 4.2);
    return CFG.tree.radius * cone * flare;
  }

  function makeParticle(kind, t, theta0, radialFactor, o) {
    return {
      kind: kind,
      t: t,
      theta0: theta0,
      rf: radialFactor,
      yJitter:
        o.yJitterVal !== undefined ? o.yJitterVal : rand(-o.yJitter, o.yJitter),
      size: o.size,
      alpha: o.alpha,
      drift: o.drift,
      twinkle: o.twinkle,
      twinklePhase: rand(0, TAU),
      twinkleSpeed: rand(0.7, 1.8),
      colorIndex: o.colorIndex !== undefined ? o.colorIndex : pickColorIndex(),
      ribbonSpine: o.ribbonSpine || 0,
      isSparkle: Boolean(o.isSparkle),
      scatterDx: rand(-0.48, 0.48),
      scatterDy: rand(-0.34, 0.44),
      scatterDz: rand(-0.42, 0.42),
      scatterPhase: rand(0, TAU),
      sx: 0,
      sy: 0,
      zr: 0,
      front: 0.5,
    };
  }

  function particleCounts() {
    var s = quality;
    var tipBase =
      typeof CFG.particles.tip === "number" ? CFG.particles.tip : 110;
    var heartBase =
      typeof CFG.particles.heartTop === "number" ? CFG.particles.heartTop : 108;
    return {
      shell: Math.max(160, Math.round(CFG.particles.shell * s)),
      inner: Math.max(100, Math.round(CFG.particles.inner * s)),
      ribbon: Math.max(240, Math.round(CFG.particles.ribbon * s)),
      dust: Math.max(18, Math.round(CFG.particles.dust * s)),
      tip: Math.max(36, Math.round(tipBase * s)),
      heartTop: Math.max(54, Math.round(heartBase * s)),
    };
  }

  function pickRibbonColorIndex(spineProximity, isSparkle) {
    if (isSparkle) return Math.random() < 0.65 ? 0 : 1;
    var r = Math.random();
    if (spineProximity > 0.8 && r < 0.08) return 0;
    if (r < 0.56) return 1;
    if (r < 0.9) return 2;
    return 3;
  }

  function buildParticles() {
    var c = particleCounts();
    particles = [];

    // 外层暗粉细粒子：轮廓饱满但仍通透，中上部保持可辨认粉色轮廓
    for (var i = 0; i < c.shell; i++) {
      var tVal = lavender
        ? i % 3 === 0
          ? rand(0.08, 0.91)
          : sampleTVolume()
        : i % 4 === 0
          ? rand(0.32, 0.94)
          : sampleT();
      var shellCi = Math.random() < 0.5 ? 2 : Math.random() < 0.86 ? 3 : 1;
      var fineGrain = lavender && i % 5 !== 0;
      particles.push(
        makeParticle(
          "shell",
          tVal,
          rand(0, TAU),
          rand(lavender ? 0.73 : 0.84, 1.0),
          {
            yJitter: 0.014,
            size: fineGrain ? rand(0.6, 1.02) : rand(0.8, 1.36),
            alpha: fineGrain ? rand(0.48, 0.76) : rand(0.68, 0.96),
            drift: 0.45,
            twinkle: 0.14,
            colorIndex: shellCi,
          },
        ),
      );
    }

    for (var p = 0; p < c.tip; p++) {
      var tipT = 0.72 + Math.pow(Math.random(), 0.78) * 0.275;
      var tipCi = Math.random() < 0.28 ? 1 : Math.random() < 0.78 ? 2 : 3;
      particles.push(
        makeParticle("shell", tipT, rand(0, TAU), rand(0.72, 1.01), {
          yJitter: 0.008,
          size: rand(0.82, 1.34),
          alpha: rand(0.76, 0.98),
          drift: 0.65,
          twinkle: 0.14,
          colorIndex: tipCi,
        }),
      );
    }

    // 树体内部暗粉细粒子：提高约 20% 可见度与中上部层次，让轮廓饱满但保持通透星尘感
    for (var j = 0; j < c.inner; j++) {
      var innerT = lavender
        ? j % 3 === 0
          ? rand(0.14, 0.89)
          : sampleTVolume()
        : j % 2 === 0
          ? rand(0.32, 0.93)
          : sampleTVolume();
      var innerRoll = Math.random();
      var innerCi =
        innerRoll < 0.14 ? 1 : innerRoll < 0.54 ? 2 : innerRoll < 0.86 ? 3 : 4;
      particles.push(
        makeParticle(
          "inner",
          innerT,
          rand(0, TAU),
          Math.pow(Math.random(), 0.56) * 0.84 + 0.05,
          {
            yJitter: 0.018,
            size: lavender ? rand(0.58, 1.19) : rand(0.78, 1.32),
            alpha: lavender
              ? rand(0.52, j % 5 === 0 ? 0.96 : 0.78)
              : rand(0.56, 0.9),
            drift: 0.18,
            twinkle: 0.1,
            colorIndex: innerCi,
          },
        ),
      );
    }

    // 细密星尘粉色螺旋亮带：提升普通粒子可见直径与透明度，兼顾中上部连贯度，加入少量克制白粉钻石星芒
    var ribPow = 1 / (CFG.tree.conePower * 0.72 + 1);
    for (var k = 0; k < c.ribbon; k++) {
      var u = (k + Math.random() * 0.72) / c.ribbon;
      var ribT = lavender
        ? 0.014 + 0.963 * (1 - Math.pow(1 - u, 0.78))
        : 0.01 + 0.978 * (1 - Math.pow(1 - u * 0.99, ribPow));
      var isCore = k % 10 < 5;
      var isSparkle = isCore && k % (lavender ? 25 : 15) === 0;
      var isDiamondStar = isSparkle && k % (lavender ? 125 : 90) === 0;
      var taper = 1.26 - 0.5 * ribT;
      var spreadTri = Math.random() - Math.random();
      var thetaOff = isCore ? spreadTri * 0.115 : spreadTri * 0.28;
      var yOff =
        (Math.random() - Math.random()) * (isCore ? 0.0095 : 0.022) * taper;
      var spineProx = clamp(1 - Math.abs(thetaOff) / 0.24, 0, 1);

      var ribPt = makeParticle(
        "ribbon",
        ribT,
        thetaOff,
        isCore ? rand(0.99, 1.07) : rand(0.92, 1.11),
        {
          yJitter: 0,
          yJitterVal: yOff,
          size: isSparkle
            ? rand(1.3, 1.76)
            : isCore
              ? rand(0.96, 1.52)
              : rand(0.72, 1.24),
          alpha: isSparkle
            ? rand(0.94, 1.0)
            : isCore
              ? rand(0.9, 1.0)
              : rand(0.68, 0.96),
          drift: 1,
          twinkle: isSparkle ? 0.28 : CFG.particles.twinkleAmount,
          colorIndex: pickRibbonColorIndex(spineProx, isSparkle),
          ribbonSpine: spineProx,
          isSparkle: isSparkle,
        },
      );
      ribPt.isDiamondStar = isDiamondStar;
      particles.push(ribPt);
    }

    for (var m = 0; m < c.dust; m++) {
      particles.push(
        makeParticle("dust", rand(0.05, 0.95), rand(0, TAU), rand(0.9, 1.32), {
          yJitter: 0.04,
          size: rand(1.4, 2.4),
          alpha: rand(0.07, 0.14),
          drift: 0.3,
          twinkle: 0.22,
          colorIndex: 2,
        }),
      );
    }

    if (lavender) {
      particles.forEach(function (p) {
        p.baseRadius = getTreeRadiusAt(p.t);
        p.baseY =
          p.t * CFG.tree.height * 0.985 +
          p.yJitter * (p.kind === "ribbon" ? 0.65 : 1);
        var theta = p.theta0 + CFG.tree.spiralTurns * TAU * p.t;
        p.cosTheta = Math.cos(theta);
        p.sinTheta = Math.sin(theta);
        p.fineGrain =
          ((p.kind === "shell" || p.kind === "inner") &&
            p.size < 1.1 &&
            p.alpha < 0.84) ||
          (p.kind === "ribbon" && !p.isSparkle && p.size < 0.91);
      });
    } else {
      buildHeartTopParticles(c.heartTop);
    }
    buildPhotoHeartParticles();
    buildGroundRipples();
  }

  function buildHeartTopParticles(count) {
    heartTopParticles = [];
    var contourCount = Math.round(count * 0.5);
    var fillCount = Math.max(26, Math.round(count * 0.44));
    var stemCount = Math.max(6, count - contourCount - fillCount);

    for (var i = 0; i < contourCount; i++) {
      var u = (i / contourCount) * TAU + rand(-0.02, 0.02);
      var hx = 16 * Math.pow(Math.sin(u), 3);
      var hy =
        13 * Math.cos(u) -
        5 * Math.cos(2 * u) -
        2 * Math.cos(3 * u) -
        Math.cos(4 * u);
      var nx = hx / 16 + rand(-0.026, 0.026);
      var ny = -(hy - -2.3) / 14.8 + rand(-0.026, 0.026);
      var isSpk = i % 8 === 0;
      var ci = isSpk ? 0 : Math.random() < 0.68 ? 1 : 2;
      heartTopParticles.push({
        nx: nx,
        ny: ny,
        size: isSpk ? rand(1.22, 1.64) : rand(0.88, 1.34),
        alpha: rand(0.88, 1.0),
        colorIndex: ci,
        twinklePhase: rand(0, TAU),
        twinkleSpeed: rand(1.2, 2.4),
        isCore: isSpk,
        isDiamondStar: i % 22 === 0,
      });
    }

    for (var j = 0; j < fillCount; j++) {
      var uf = Math.random() * TAU;
      var scale = 0.14 + Math.sqrt(Math.random()) * 0.74;
      var fx = 16 * Math.pow(Math.sin(uf), 3) * scale;
      var fy =
        (13 * Math.cos(uf) -
          5 * Math.cos(2 * uf) -
          2 * Math.cos(3 * uf) -
          Math.cos(4 * uf)) *
        scale;
      var fnx = fx / 16 + rand(-0.03, 0.03);
      var fny = -(fy - -2.3) / 14.8 + rand(-0.03, 0.03);
      var fSpk = j % 11 === 0;
      var fci = fSpk ? 0 : Math.random() < 0.64 ? 1 : 2;
      heartTopParticles.push({
        nx: fnx,
        ny: fny,
        size: fSpk ? rand(1.16, 1.56) : rand(0.8, 1.24),
        alpha: rand(0.68, 0.94),
        colorIndex: fci,
        twinklePhase: rand(0, TAU),
        twinkleSpeed: rand(1.0, 2.2),
        isCore: fSpk,
      });
    }

    // 爱心底部尖端到树尖的柔顺光点衔接
    for (var s = 0; s < stemCount; s++) {
      var frac = (s + 0.5) / stemCount;
      heartTopParticles.push({
        nx: rand(-0.04, 0.04),
        ny: 0.96 + frac * 0.44,
        size: rand(0.76, 1.18),
        alpha: rand(0.72, 0.95),
        colorIndex: s % 2 === 0 ? 1 : 2,
        twinklePhase: rand(0, TAU),
        twinkleSpeed: rand(1.1, 2.0),
        isCore: false,
      });
    }
  }

  function buildGroundRipples() {
    var rCfg = CFG.ripples || {};
    var ringCount = Math.min(GALAXY_BAND_STOPS.length, rCfg.rings || 11);
    var totalTarget = isMobile
      ? rCfg.mobileRingParticlesTotal || 1180
      : rCfg.ringParticlesTotal || 2550;
    var scaledTotal = Math.max(
      420,
      Math.round(totalTarget * (isMobile ? 1 : quality)),
    );

    var weightSum = 0;
    for (var wIdx = 0; wIdx < ringCount; wIdx++) {
      weightSum += Math.pow(GALAXY_BAND_STOPS[wIdx].r, 0.56);
    }

    rippleParticles = [];
    for (var r = 0; r < ringCount; r++) {
      var band = GALAXY_BAND_STOPS[r];
      var fracW = Math.pow(band.r, 0.56) / Math.max(1e-4, weightSum);
      var countInBand = Math.max(40, Math.round(scaledTotal * fracW));
      for (var j = 0; j < countInBand; j++) {
        var ang = (j / countInBand) * TAU + rand(-0.075, 0.075);
        var kindRoll = j % 20;
        var isCluster = kindRoll < (lavender ? 9 : 15); // 75% 使用 20 粒不规则钻石星尘簇
        var isGlint = !isCluster && kindRoll >= 18; // 10% 白粉四芒微闪
        var ci = isGlint
          ? 0
          : Math.random() < 0.28
            ? 0
            : Math.random() < 0.68
              ? 1
              : Math.random() < 0.9
                ? 2
                : 3;
        var radialSpread = isCluster
          ? (Math.random() - Math.random()) * (band.w * 0.58)
          : (Math.random() - Math.random()) * (band.w * 1.32);
        var rFrac = clamp(band.r + radialSpread, 0.065, 1.06);
        // 环带沿圆周呈自然疏密起伏，避免机械等亮等宽
        var arcClusterMod = 0.8 + 0.26 * Math.sin(ang * 3.0 + r * 1.7);
        rippleParticles.push({
          ringIdx: r,
          rFrac: rFrac,
          bandBright: band.bright * arcClusterMod,
          ang: ang,
          isCluster: isCluster,
          isGlint: isGlint,
          size: isCluster
            ? rand(5.4, 8.6)
            : isGlint
              ? rand(1.65, 2.35)
              : rand(1.05, 1.8),
          alpha: isCluster
            ? rand(0.68, 0.98)
            : isGlint
              ? rand(0.86, 1.0)
              : rand(0.72, 0.98),
          colorIndex: ci,
          twinklePhase: rand(0, TAU),
          twinkleSpeed: isGlint ? rand(1.1, 2.1) : rand(0.6, 1.35),
        });
      }
    }
    buildGroundBandDust();
    buildGroundBaseBridge();
    buildGroundGoldParticles();
  }

  function buildGroundBandDust() {
    var rCfg = CFG.ripples || {};
    var base = isMobile
      ? rCfg.mobileBandDustCount || 260
      : rCfg.bandDustCount || 560;
    var count = Math.max(
      90,
      Math.round(base * (isMobile ? 1 : quality) * groundDustQuality),
    );
    groundBandDust = [];
    for (var i = 0; i < count; i++) {
      var radiusFrac = lavender
        ? 0.11 + Math.sqrt(Math.random()) * 1.08
        : 0.085 + Math.pow(Math.random(), 0.72) * 0.97;
      var isCluster = i % 10 < (lavender ? 3 : 5);
      var isGlint = !isCluster && i % 10 === 9;
      var ci = isGlint
        ? 0
        : Math.random() < 0.24
          ? 0
          : Math.random() < 0.62
            ? 1
            : Math.random() < 0.88
              ? 2
              : 3;
      groundBandDust.push({
        radiusFrac: radiusFrac,
        ang: rand(0, TAU),
        isCluster: isCluster,
        isGlint: isGlint,
        dustVariant: i % 6,
        size: isCluster
          ? rand(4.8, 7.8)
          : isGlint
            ? rand(1.35, 1.95)
            : rand(0.85, 1.48),
        alpha: isCluster
          ? rand(0.38, 0.64)
          : isGlint
            ? rand(0.68, 0.94)
            : rand(0.46, 0.8),
        colorIndex: ci,
        twinklePhase: rand(0, TAU),
        twinkleSpeed: isGlint ? rand(1.0, 1.9) : rand(0.65, 1.45),
      });
    }
  }

  function buildGroundBaseBridge() {
    var rCfg = CFG.ripples || {};
    var base = isMobile
      ? rCfg.mobileBaseBridgeCount || 120
      : rCfg.baseBridgeCount || 240;
    var count = Math.max(48, Math.round(base * (isMobile ? 1 : quality)));
    groundBaseBridge = [];
    for (var i = 0; i < count; i++) {
      var rFrac = 0.025 + Math.pow(Math.random(), 0.82) * 0.25;
      var isCluster = i % 6 === 0;
      var isHigh = !isCluster && i % 5 === 0;
      groundBaseBridge.push({
        rFrac: rFrac,
        ang: rand(0, TAU),
        yLift: rand(-0.008, 0.028) * (1 - rFrac / 0.29),
        isCluster: isCluster,
        isHigh: isHigh,
        size: isCluster
          ? rand(4.2, 6.4)
          : isHigh
            ? rand(1.15, 1.75)
            : rand(0.72, 1.25),
        alpha: isCluster
          ? rand(0.44, 0.72)
          : isHigh
            ? rand(0.74, 0.98)
            : rand(0.48, 0.84),
        colorIndex: isHigh ? 0 : Math.random() < 0.62 ? 1 : 2,
        twinklePhase: rand(0, TAU),
        twinkleSpeed: rand(0.75, 1.7),
      });
    }
  }

  function buildGroundGoldParticles() {
    var gCfg = CFG.groundGold || {};
    var base = isMobile ? gCfg.mobileCount || 95 : gCfg.count || 190;
    var count = Math.max(
      32,
      Math.round(base * (isMobile ? 1 : quality) * groundDustQuality),
    );
    groundGoldParticles = [];
    for (var i = 0; i < count; i++) {
      var radiusFrac = 0.12 + Math.pow(Math.random(), 0.72) * 0.88;
      var ciRoll = Math.random();
      var ci = ciRoll < 0.22 ? 0 : ciRoll < 0.7 ? 1 : 2;
      groundGoldParticles.push({
        radiusFrac: radiusFrac,
        ang: rand(0, TAU),
        size: rand(0.95, 1.65),
        alpha: rand(0.52, 0.9),
        colorIndex: ci % Math.max(1, groundGoldSprites.length),
        twinklePhase: rand(0, TAU),
        twinkleSpeed: rand(0.8, 1.9),
      });
    }
  }
  buildParticles();
  return {
    particles,
    heartTopParticles,
    rippleParticles,
    groundBandDust,
    groundBaseBridge,
    groundGoldParticles,
    radiusAt: getTreeRadiusAt,
  };
}
