import * as THREE from "three";
import { getTheme } from "./themes.js";
import { createReferenceDistribution } from "./reference-distribution.js";
import { bakeReferenceTextures } from "./reference-textures.js";
import { createAtlas, PointBatch } from "./point-batch.js";
import { lavenderArt } from "./lavender-art.js";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (v) => v * v * (3 - 2 * v);
const random = (a, b) => a + Math.random() * (b - a);

export class TreeScene {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
    this.camera.position.z = 2.6;
    this.screenCamera = new THREE.OrthographicCamera(0, 1, 0, -1, 0.1, 100);
    this.screenCamera.position.z = 10;
    this.scene = new THREE.Scene();
    this.background = new THREE.Scene();
    this.foreground = new THREE.Scene();
    this.time = 0;
    this.rotation = 0;
    this.heart = 0;
    this.scatter = 0;
    this.mode = "tree";
    this.paused = false;
    this.viewingPhoto = false;
    this.photoComposition = 0;
    this.photoSprites = [];
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.mobile = matchMedia("(pointer: coarse)").matches || innerWidth < 600;
    this.setTheme("pink");
  }
  setTheme(name) {
    this.clearTheme();
    this.name = name;
    this.cfg = getTheme(name);
    this.purple = name === "lavender";
    this.data = createReferenceDistribution(this.cfg, this.mobile);
    this.sprites = bakeReferenceTextures(this.cfg.theme);
    this.atlas = createAtlas([
      ...this.sprites.soft,
      ...this.sprites.diamond,
      ...this.sprites.clusters,
      ...this.sprites.dust,
      this.sprites.glint,
      this.sprites.glow,
    ]);
    this.tree = new PointBatch(20000, this.atlas);
    this.ground = new PointBatch(7000, this.atlas, true);
    this.top = new PointBatch(500, this.atlas);
    this.sky = new PointBatch(1600, this.atlas);
    this.trails = new PointBatch(200, this.atlas, true);
    this.tree.object.renderOrder = 2;
    this.ground.object.renderOrder = 0;
    this.top.object.renderOrder = 3;
    this.scene.add(this.ground.object, this.tree.object, this.top.object);
    this.background.add(this.sky.object);
    this.foreground.add(this.trails.object);
    this.batches = [this.tree, this.ground, this.top, this.sky, this.trails];
    this.textureResources = [this.atlas.texture];
    this.stars = Array.from(
      { length: this.mobile ? this.cfg.sky.mobileStars : this.cfg.sky.stars },
      () => ({
        x: Math.random(),
        y: Math.random() * 0.82,
        size: random(0.4, 1.1),
        alpha: random(0.06, 0.22),
        phase: random(0, TAU),
        speed: random(0.4, 1.1),
      }),
    );
    const snowCount = this.mobile
      ? this.cfg.snow.mobileCount
      : this.cfg.snow.count;
    this.snow = Array.from({ length: snowCount }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      size: random(0.9, 3.2),
      alpha: random(0.38, 0.86),
      speed: random(14, 40),
      phase: i * 2.4,
    }));
    this.born = this.time;
    this.photoComposition = 0;
    this.rotation = 0;
    this.mode = "tree";
    this.heart = 0;
    this.scatter = 0;
    this.trail = null;
    this.makeDecorations();
    this.resize();
  }
  clearTheme() {
    if (!this.batches) return;
    this.batches.forEach((b) => b.dispose());
    this.scene.clear();
    this.background.clear();
    this.foreground.clear();
    this.decorations?.forEach((s) => s.material.dispose());
    this.ribbon?.geometry.dispose();
    this.ribbon?.material.dispose();
    this.ribbon = null;
    this.star = null;
    this.gifts = [];
    this.butterflies = [];
    this.textureResources.forEach((t) => t.dispose());
    this.batches = null;
  }
  makeSprite(canvas, foreground = false) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.textureResources.push(texture);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sprite.renderOrder = 4;
    (foreground ? this.foreground : this.scene).add(sprite);
    this.decorations.push(sprite);
    return sprite;
  }
  makeDecorations() {
    this.decorations = [];
    const glow = document.createElement("canvas");
    glow.width = glow.height = 256;
    const g = glow.getContext("2d");
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, this.purple ? "#f5f0ff66" : "#fff8fb66");
    grad.addColorStop(0.24, this.purple ? "#eadfff33" : "#ffcee433");
    grad.addColorStop(0.58, this.purple ? "#c9a0ff0e" : "#e36c9f0e");
    grad.addColorStop(1, "#00000000");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    this.glow = this.makeSprite(glow);
    this.glow.renderOrder = -1;
    this.glow.material.blending = THREE.AdditiveBlending;
    if (!this.purple) return;
    const art = document.createElement("canvas");
    art.width = art.height = 256;
    lavenderArt.drawStar(
      art.getContext("2d"),
      128,
      128,
      80,
      1,
      0,
      this.sprites.glow,
    );
    this.star = this.makeSprite(art);
    this.gifts = [
      this.makeSprite(
        lavenderArt.makeGift(
          ["#D9C2FF22", "#D8B4FE17", "#EADFFF2C"],
          "#D9C2FF",
          912,
        ),
      ),
      this.makeSprite(
        lavenderArt.makeGift(
          ["#F4F4F820", "#D9C2FF19", "#F5F0FF2C"],
          "#EADFFF",
          407,
        ),
      ),
    ];
    this.butterflyMaps = Array.from({ length: 8 }, (_, i) => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      lavenderArt.butterfly(c.getContext("2d"), 64, 64, 40, i * 0.11, 0);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.textureResources.push(t);
      return t;
    });
    this.butterflies = Array.from({ length: 3 }, () => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.butterflyMaps[0],
          transparent: true,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      this.decorations.push(s);
      this.scene.add(s);
      s.renderOrder = 5;
      return s;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(157 * 3), 3),
    );
    this.ribbon = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({
        color: 0xeadfff,
        opacity: 0.23,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.ribbon.renderOrder = 1;
    this.scene.add(this.ribbon);
  }
  resize() {
    const mobile = matchMedia("(pointer: coarse)").matches || innerWidth < 600;
    if (mobile !== this.mobile) {
      this.mobile = mobile;
      this.data = createReferenceDistribution(this.cfg, mobile);
      this.stars = Array.from(
        { length: mobile ? this.cfg.sky.mobileStars : this.cfg.sky.stars },
        () => ({
          x: Math.random(),
          y: Math.random() * 0.82,
          size: random(0.4, 1.1),
          alpha: random(0.06, 0.22),
          phase: random(0, TAU),
          speed: random(0.4, 1.1),
        }),
      );
      this.snow = Array.from(
        { length: mobile ? this.cfg.snow.mobileCount : this.cfg.snow.count },
        (_, i) => ({
          x: Math.random(),
          y: Math.random(),
          size: random(0.9, 3.2),
          alpha: random(0.38, 0.86),
          speed: random(14, 40),
          phase: i * 2.4,
        }),
      );
    }
    this.width = innerWidth;
    this.height = innerHeight;
    this.pixelRatio = Math.min(devicePixelRatio || 1, this.mobile ? 1.5 : 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    const w = this.width,
      h = this.height;
    const portrait = h >= w;
    const minTop = portrait ? Math.max(h * 0.08, 95) : h * 0.085;
    const toolbarBounds = document
      .querySelector(".toolbar")
      ?.getBoundingClientRect();
    const toolbarTop = toolbarBounds?.height
      ? toolbarBounds.top
      : h - (w < 700 ? 102 : 54);
    const estimatedUnit = Math.min(
      (h * 0.64) / 1.07,
      (w * 0.84) / (2 * this.cfg.tree.radius * 1.16),
    );
    const radiusScale = portrait ? 1.06 : this.cfg.ripples.maxRadiusScale;
    this.flatness = portrait ? 0.35 : this.cfg.ripples.flatness;
    if (portrait) {
      const estimatedRadius = Math.min(estimatedUnit * radiusScale, w * 0.485);
      this.baseY = Math.min(
        h * 0.69,
        toolbarTop - Math.max(42, estimatedRadius * this.flatness * 1.22 + 14),
      );
    } else
      this.baseY = Math.min(h * 0.685, toolbarTop - Math.max(120, h * 0.18));
    if (portrait && this.purple)
      this.baseY = Math.min(h * 0.735, toolbarTop - 72);
    this.unit = Math.min(
      Math.min(h * (portrait ? 0.64 : 0.66), this.baseY - minTop) / 1.075,
      (w * (portrait ? (this.purple ? 0.88 : 0.84) : 0.5)) /
        (2 * this.cfg.tree.radius * 1.16),
    );
    this.groundRadius = Math.min(
      this.unit * radiusScale,
      w * (portrait ? 0.485 : 0.56),
    );
    const rest = {
      unit: this.unit,
      baseY: this.baseY,
      groundRadius: this.groundRadius,
    };
    let photo = { ...rest };
    if (portrait) {
      const photoTop = h * 0.47,
        span = Math.max(160, photoTop - (minTop + 4));
      const photoUnit = clamp(
        Math.min(
          span / (1.075 + this.flatness * 1.22 * radiusScale),
          rest.unit * 0.6,
        ),
        rest.unit * 0.44,
        rest.unit * 0.64,
      );
      const photoRadius = Math.min(photoUnit * radiusScale, w * 0.46);
      photo = {
        unit: photoUnit,
        groundRadius: photoRadius,
        baseY: Math.max(
          minTop + photoUnit * 1.075 + 4,
          photoTop - photoRadius * this.flatness * 1.22 - 6,
        ),
      };
    }
    this.layout = { rest, photo };
    this.updateCamera();
    this.screenCamera.right = w;
    this.screenCamera.bottom = -h;
    this.screenCamera.updateProjectionMatrix();
  }
  setMode(mode) {
    this.mode = mode;
  }
  updateCamera() {
    const t = smooth(this.photoComposition),
      { rest, photo } = this.layout;
    this.unit = lerp(rest.unit, photo.unit, t);
    this.baseY = lerp(rest.baseY, photo.baseY, t);
    this.groundRadius = lerp(rest.groundRadius, photo.groundRadius, t);
    this.camera.aspect = this.width / this.height;
    this.camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(this.height / (2 * this.unit * 2.6)),
    );
    this.camera.setViewOffset(
      this.width,
      this.height,
      0,
      this.height / 2 - this.baseY,
      this.width,
      this.height,
    );
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
  update(dt) {
    const motion = this.reducedMotion ? 0 : dt;
    this.time += motion;
    if (!this.paused) this.rotation += this.cfg.tree.rotationSpeed * motion;
    const blend = this.reducedMotion ? 1 : 1 - Math.exp(-5 * dt);
    this.photoComposition = lerp(
      this.photoComposition,
      this.viewingPhoto ? 1 : 0,
      blend,
    );
    this.updateCamera();
    this.heart = lerp(this.heart, this.mode === "heart" ? 1 : 0, blend);
    this.scatter = lerp(this.scatter, this.mode === "scatter" ? 1 : 0, blend);
    const age = this.time - this.born;
    this.reveal = this.reducedMotion ? 1 : clamp((age - 1) / 3, 0, 1);
    this.revealGround = this.reducedMotion ? 1 : clamp(age - 3, 0, 1);
    this.updateTree();
    this.updateGround();
    this.updateSky(motion);
    this.updateTop();
    this.updateTrail();
    this.renderer.info.reset();
    this.renderer.clear();
    this.renderer.render(this.background, this.screenCamera);
    this.renderer.render(this.scene, this.camera);
    this.renderer.render(this.foreground, this.screenCamera);
  }
  updateTree() {
    const { particles, radiusAt } = this.data;
    const cfg = this.cfg,
      time = this.time;
    const breath =
      1 + cfg.tree.breathAmount * Math.sin(time * cfg.tree.breathSpeed);
    const flow = time * cfg.tree.flowSpeed;
    const cos = Math.cos(this.rotation),
      sin = Math.sin(this.rotation);
    const scatter = smooth(this.scatter),
      heart = smooth(this.heart);
    for (const p of particles) {
      const baseRadius = radiusAt(p.t);
      const radius = baseRadius * p.rf * breath;
      const theta =
        p.theta0 + cfg.tree.spiralTurns * TAU * p.t + flow * p.drift;
      const x = radius * Math.cos(theta),
        z = radius * Math.sin(theta);
      p.x = x * cos - z * sin + p.scatterDx * scatter;
      p.y = this.purple ? p.baseY : p.t * 0.985 + p.yJitter;
      p.y += p.scatterDy * scatter;
      p.z = x * sin + z * cos + p.scatterDz * scatter;
      p.front = clamp((1 - p.z / Math.max(0.038, baseRadius * 1.12)) / 2, 0, 1);
    }
    particles.sort((a, b) => b.z - a.z);
    this.tree.reset();
    const unitScale = clamp(this.unit / 480, 0.72, 1.24);
    for (const p of particles) {
      const f = p.front;
      const shade =
        f < 0.42
          ? 0.36 + (0.32 * f) / 0.42
          : 0.68 + 0.34 * Math.pow((f - 0.42) / 0.58, 0.82);
      const upper = 1 + 0.24 * clamp((p.t - 0.34) / 0.62, 0, 1);
      const twinkle =
        1 + p.twinkle * Math.sin(time * p.twinkleSpeed + p.twinklePhase);
      const grow =
        this.reveal >= 1
          ? 1
          : clamp(
              (this.reveal * 1.115 -
                (1 - p.t) -
                (p.kind === "ribbon" ? 0 : 0.028)) /
                0.085,
              0,
              1,
            );
      let alpha =
        p.alpha *
        shade *
        upper *
        twinkle *
        grow *
        (1 - 0.36 * heart - 0.14 * scatter);
      let ci = p.colorIndex;
      if (p.kind === "ribbon") {
        if (f < 0.34) ci = Math.min(3, ci + 1);
        else if (f > 0.78 && p.ribbonSpine > 0.55) ci = Math.max(0, ci - 1);
      } else {
        if (f < 0.3) ci = Math.min(4, ci + 1);
        else if (f > 0.74) ci = Math.max(1, ci - 1);
      }
      const depthScale = 2.6 / (2.6 + p.z);
      let r =
        p.size *
        (p.kind === "ribbon" ? 0.9 + 0.36 * f : 0.82 + 0.26 * depthScale) *
        unitScale *
        (p.kind === "dust" ? 1.4 : 1);
      let grain = 0;
      if (this.purple) {
        r *= 0.81;
        alpha *=
          p.kind === "inner"
            ? 0.99
            : p.kind === "ribbon"
              ? 0.85 + (1 - p.ribbonSpine) * 0.11
              : 0.92;
        if (p.fineGrain && this.reveal === 1) {
          grain = 1;
          alpha = alpha < 0.27 ? 0.25 : alpha < 0.43 ? 0.39 : 0.53;
        }
      }
      this.tree.add(
        p.x,
        p.y,
        -p.z,
        r * (grain ? (p.kind === "inner" ? 1.48 : 1.41) : 4.5),
        Math.min(0.98, alpha),
        ci,
        grain,
      );
      if (p.isDiamondStar && f > 0.58 && this.mode === "tree") {
        const pulse = Math.pow(
          Math.max(0, Math.sin(time * 2.1 + p.twinklePhase)),
          2,
        );
        this.tree.add(
          p.x,
          p.y,
          -p.z,
          r * (7.2 + 2.2 * pulse),
          alpha * pulse * 0.92,
          28,
        );
      }
    }
    this.tree.commit(this.pixelRatio);
    if (this.ribbon) {
      const attr = this.ribbon.geometry.attributes.position;
      for (let i = 0; i < 157; i++) {
        const t = 0.977 - (i / 156) * 0.963,
          a = t * cfg.tree.spiralTurns * TAU + this.rotation + flow;
        const r = this.data.radiusAt(t) * breath * 1.025;
        attr.setXYZ(i, Math.cos(a) * r, t * 0.985, -Math.sin(a) * r);
      }
      attr.needsUpdate = true;
      this.ribbon.material.opacity =
        0.23 * this.reveal * (1 - scatter) * (1 - 0.36 * heart);
    }
  }
  updateGround() {
    this.ground.reset();
    const time = this.time,
      cfg = this.cfg,
      rx = this.groundRadius / this.unit;
    const opacity =
      (1 - 0.54 * smooth(this.heart) - 0.42 * smooth(this.scatter)) *
      this.revealGround;
    const draw = (p, type) => {
      const frac = p.rFrac ?? p.radiusFrac;
      const reveal =
        this.revealGround >= 1
          ? 1
          : clamp((0.06 + 1.04 * this.revealGround - frac) / 0.14, 0, 1);
      const a =
        p.ang +
        time *
          0.036 *
          (type === "bridge"
            ? 1.45
            : type === "dust"
              ? (0.92 * 1.18) / (0.48 + frac)
              : 1.28 / (0.48 + frac));
      const co = Math.cos(a),
        si = Math.sin(a),
        near = (si + 1) / 2;
      const wave =
        frac *
        (1 +
          (type === "ring" ? 0.024 : 0.018) *
            Math.sin(frac * 15 - time * 0.92));
      const persp = 2.8 / (2.8 - si * wave * 0.68);
      const edge = wave > 0.92 ? clamp(1 - (wave - 0.92) / 0.14, 0.24, 1) : 1;
      const tw =
        (p.isGlint ? 0.68 : 0.84) +
        (p.isGlint ? 0.32 : 0.16) *
          Math.sin(time * p.twinkleSpeed + p.twinklePhase);
      let alpha =
        p.alpha *
        (0.28 + 0.72 * Math.pow(near, 0.84)) *
        edge *
        tw *
        opacity *
        reveal *
        (p.bandBright ?? 0.95);
      const r =
        p.size *
        (this.mobile ? 1 : 1.06) *
        (0.78 + 0.44 * near) *
        Math.pow(persp, 0.65);
      let tile = p.isGlint ? 28 : 5 + p.colorIndex,
        diameter = r * 3.9;
      if (p.isCluster) {
        const tangent = Math.atan2(this.flatness * co, -si);
        const slot = ((Math.round((tangent / Math.PI) * 12) % 12) + 12) % 12;
        tile = type === "dust" ? 22 + (p.dustVariant % 6) : 10 + slot;
        diameter = r * (type === "ring" ? 4.7 : 4.2);
      }
      this.ground.add(
        co * rx * wave,
        -0.016 - si * rx * this.flatness * wave + (p.yLift ?? 0),
        (si * wave * 0.68 * 2.6) / 2.8,
        diameter,
        Math.min(0.98, alpha),
        tile,
      );
    };
    this.data.groundBaseBridge.forEach((p) => draw(p, "bridge"));
    this.data.groundBandDust.forEach((p) => draw(p, "dust"));
    this.data.rippleParticles.forEach((p) => draw(p, "ring"));
    this.data.groundGoldParticles.forEach((p) => draw(p, "gold"));
    this.ground.commit(this.pixelRatio);
    this.glow.position.set(0, -0.012, 0.01);
    this.glow.scale.set(0.72, 0.72 * this.flatness * 0.92, 1);
    this.glow.material.opacity =
      0.56 * opacity * (1 + 0.06 * Math.sin(time * 0.9));
  }
  updateSky(dt) {
    this.sky.reset();
    for (const s of this.stars)
      this.sky.add(
        s.x * this.width,
        -s.y * this.height,
        0,
        s.size * 5.2,
        s.alpha * (0.72 + 0.28 * Math.sin(this.time * s.speed + s.phase)),
        0,
      );
    for (const s of this.snow) {
      s.y = (s.y + (dt * s.speed) / this.height) % 1;
      this.sky.add(
        s.x * this.width + Math.sin(this.time * 0.6 + s.phase) * 15,
        -s.y * this.height,
        0.1,
        s.size * 3.1,
        s.alpha,
        0,
      );
    }
    this.sky.commit(this.pixelRatio);
  }
  updateTop() {
    const heartRadius = Math.max(13, this.unit * 0.044),
      scale = heartRadius / this.unit;
    const opacity =
      (1 - 0.45 * smooth(this.heart) - 0.55 * smooth(this.scatter)) *
      (this.reducedMotion ? 1 : clamp((this.time - this.born - 4) / 0.5, 0, 1));
    this.top.reset();
    if (!this.purple) {
      const pulse = 1 + 0.03 * Math.sin(this.time * 1.4);
      for (const p of this.data.heartTopParticles) {
        const alpha =
          p.alpha *
          (0.8 + 0.2 * Math.sin(this.time * p.twinkleSpeed + p.twinklePhase)) *
          opacity;
        const size = p.size * clamp(heartRadius / 21, 0.78, 1.36) * 4.3;
        this.top.add(
          p.nx * scale * pulse,
          1.028 - p.ny * scale * 0.9 * pulse,
          0.01,
          size,
          alpha,
          p.colorIndex,
        );
      }
    } else {
      this.star.position.set(0, 1.028, 0.01);
      this.star.scale.setScalar(scale * 3.2);
      this.star.material.opacity = opacity;
      this.gifts[0].position.set(-0.3, -0.067 + 0.147 / 6, 0.01);
      this.gifts[1].position.set(0.185, -0.113 + 0.123 / 6, 0.01);
      this.gifts[0].scale.setScalar(0.147);
      this.gifts[1].scale.setScalar(0.123);
      this.gifts.forEach((g) => (g.material.opacity = this.revealGround));
      this.butterflies.forEach((s, i) => {
        const phase = this.time * (0.41 + i * 0.034) + (i * TAU) / 3;
        s.position.set(
          (i === 1 ? -1 : 1) * (0.34 + 0.053 * Math.sin(phase)),
          0.33 + 0.16 * i + 0.07 * Math.cos(phase * 1.32),
          0.06,
        );
        s.scale.setScalar((0.0255 + (i % 2) * 0.004) * 3.2);
        s.material.map =
          this.butterflyMaps[Math.floor((this.time * 9 + i * 2) % 8)];
        s.material.opacity = this.reveal;
      });
    }
    this.top.commit(this.pixelRatio);
  }
  startTrail(from, to, returning = false) {
    this.trail = { from, to, returning, start: performance.now() };
  }
  updateTrail() {
    this.trails.reset();
    if (this.trail) {
      const t = (performance.now() - this.trail.start) / 750;
      if (t > 1.4) this.trail = null;
      else
        for (let i = 0; i < 65; i++) {
          const p = clamp(t - i * 0.009, 0, 1),
            jitter = Math.sin(i * 13.1) * 10 * (1 - p);
          const x =
            lerp(this.trail.from.x, this.trail.to.x, smooth(p)) + jitter;
          const y =
            lerp(this.trail.from.y, this.trail.to.y, smooth(p)) +
            Math.sin(p * Math.PI) * 35 +
            jitter;
          const alpha = clamp(1 - (t - p) * 2, 0, 1) * (p > 0 && p < 1 ? 1 : 0);
          this.trails.add(x, -y, 1, i % 8 === 0 ? 9 : 4, alpha * 0.6, i % 3);
        }
    }
    this.trails.commit(this.pixelRatio);
  }
  project(position) {
    const p = position.clone().project(this.camera);
    return {
      x: ((p.x + 1) * this.width) / 2,
      y: ((1 - p.y) * this.height) / 2,
    };
  }
  screenToWorld(x, y, z = 0) {
    // Inverse of the reference's off-axis perspective at the chosen depth.
    const perspective = 2.6 / (2.6 - z);
    return new THREE.Vector3(
      (x - this.width / 2) / this.unit / perspective,
      (this.baseY - y) / this.unit / perspective,
      z,
    );
  }
  dispose() {
    this.clearTheme();
    this.renderer.dispose();
  }
}
