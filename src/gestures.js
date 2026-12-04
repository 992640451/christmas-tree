// Recognition owns its camera stream and model; the scene only receives semantic actions.
export class GestureController {
  constructor({ onPose, onMove, notify }) {
    this.onPose = onPose;
    this.onMove = onMove;
    this.notify = notify;
    this.video = document.querySelector("#camera");
    this.preview = document.querySelector("#gesture-preview");
    this.hint = document.querySelector("#gesture-hint");
    this.button = document.querySelector("#gestures");
    this.enabled = false;
    this.session = 0;
    this.pending = null;
    this.latched = null;
    this.button.addEventListener("click", () =>
      this.enabled ? this.stop() : this.start(),
    );
  }
  async start() {
    if (this.enabled) return;
    const session = ++this.session;
    this.enabled = true;
    this.button.disabled = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("请通过 localhost 或 HTTPS 开启摄像头。");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      if (session !== this.session) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
      this.preview.hidden = false;
      this.hint.textContent = "正在加载手势模型…";
      const { FilesetResolver, HandLandmarker } =
        await import("../vendor/mediapipe/vision_bundle.mjs");
      const files = await FilesetResolver.forVisionTasks(
        new URL("../vendor/mediapipe/wasm", import.meta.url).href,
      );
      if (session !== this.session) return;
      this.model = await HandLandmarker.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: new URL(
            "../vendor/mediapipe/hand_landmarker.task",
            import.meta.url,
          ).href,
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numHands: 1,
      });
      if (session !== this.session) {
        this.model.close();
        this.model = null;
        return;
      }
      this.button.disabled = false;
      this.button.textContent = "关闭手势互动";
      this.button.setAttribute("aria-pressed", "true");
      this.hint.textContent = "张掌展开 · 捏合看照片 · 握拳收回";
      this.lastVideoTime = -1;
      this.loop(session);
    } catch (error) {
      if (session === this.session) {
        this.stop();
        this.notify(
          error.name === "NotAllowedError"
            ? "相机未获授权，仍可使用鼠标与触屏。"
            : `手势未能启动：${error.message}`,
        );
      }
    }
  }
  loop(session) {
    if (!this.enabled || session !== this.session) return;
    if (
      !document.hidden &&
      this.video.readyState >= 2 &&
      this.lastVideoTime !== this.video.currentTime
    ) {
      this.lastVideoTime = this.video.currentTime;
      try {
        const result = this.model.detectForVideo(this.video, performance.now());
        this.consume(result.landmarks[0], performance.now());
      } catch {
        this.stop();
        this.notify("手势识别已停止，可继续使用页面按钮。");
        return;
      }
    }
    this.timer = setTimeout(() => this.loop(session), 100);
  }
  consume(points, now) {
    if (!points) {
      this.pending = null;
      this.latched = null;
      this.lastPalm = null;
      this.hint.textContent = "请把手放进镜头";
      return;
    }
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const scale = Math.max(0.04, distance(points[0], points[9]));
    const extended = [
      [5, 6, 8],
      [9, 10, 12],
      [13, 14, 16],
      [17, 18, 20],
    ].map(
      ([base, joint, tip]) =>
        distance(points[tip], points[0]) >
          distance(points[joint], points[0]) * 1.13 &&
        distance(points[tip], points[base]) > scale * 0.45,
    );
    const count = extended.filter(Boolean).length;
    const pinch = distance(points[4], points[8]) / scale;
    let pose =
      count === 0
        ? "fist"
        : pinch < 0.32
          ? "pinch"
          : count >= 4
            ? "open"
            : "none";
    if (pose === "open") {
      const palm = 1 - points[9].x;
      if (this.lastPalm !== null && this.lastPalm !== undefined)
        this.onMove(Math.max(-0.12, Math.min(0.12, palm - this.lastPalm)));
      this.lastPalm =
        this.lastPalm === null || this.lastPalm === undefined
          ? palm
          : this.lastPalm * 0.55 + palm * 0.45;
    } else this.lastPalm = null;
    if (pose !== this.pending) {
      this.pending = pose;
      this.pendingAt = now;
      this.latched = null;
    }
    if (
      pose === "none" ||
      now - this.pendingAt < 350 ||
      this.latched === pose ||
      now < (this.cooldown ?? 0)
    )
      return;
    this.latched = pose;
    this.cooldown = now + 650;
    const labels = {
      fist: "握拳 · 恢复树形",
      open: "张掌 · 展开照片",
      pinch: "捏合 · 查看照片",
    };
    this.hint.textContent = labels[pose];
    this.onPose(pose);
  }
  stop() {
    this.session++;
    this.enabled = false;
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.model?.close();
    this.model = null;
    this.video.srcObject = null;
    this.preview.hidden = true;
    this.button.disabled = false;
    this.button.textContent = "开启手势互动";
    this.button.setAttribute("aria-pressed", "false");
    this.pending = null;
    this.latched = null;
    this.lastPalm = null;
  }
}
